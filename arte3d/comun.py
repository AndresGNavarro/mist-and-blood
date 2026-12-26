"""Herramientas para modelar héroes por código en Blender: superficies, placas de armadura, remaches y materiales."""
import json
import math
import os
import re
import bpy
import numpy as np
from mathutils import Vector, geometry, noise

TAU = math.tau


def suave(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mezcla(a, b, t):
    return a + (b - a) * t


def tramos(x, pares):
    """Interpolación suave por una lista de (x, valor)."""
    if x <= pares[0][0]:
        return pares[0][1]
    for (x0, y0), (x1, y1) in zip(pares, pares[1:]):
        if x <= x1:
            t = (x - x0) / (x1 - x0)
            t = t * t * (3 - 2 * t)
            return y0 + (y1 - y0) * t
    return pares[-1][1]


def rango(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def azar(x, y=0.0, z=0.0):
    return noise.noise(Vector((x, y, z)))


# ---------- dibujos planos: x a la derecha, y hacia arriba, en metros ----------
def _dentro(figuras, x, y):
    n = 0
    for f in figuras:
        for a, b in zip(f, f[1:] + f[:1]):
            if (a.y > y) != (b.y > y) and x < a.x + (y - a.y) / (b.y - a.y) * (b.x - a.x):
                n += 1
    return n % 2


def simbolo(nombre, alto, centro=(0, 0), curva=7):
    """El símbolo de un héroe, en triángulos. Sale del mismo archivo que usan las cartas y las pantallas."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/datos/simbolos.json'), encoding='utf-8') as f:
        d = json.load(f)[nombre]
    figuras = []
    for letra, nums in re.findall(r'([MLC])([^MLCZ]*)', d):
        v = [float(x) for x in re.findall(r'-?[\d.]+', nums)]
        q = [Vector(((x - 50) / 100 * alto + centro[0], (50 - y) / 100 * alto + centro[1])) for x, y in zip(v[::2], v[1::2])]
        if letra == 'M':
            figuras.append([q[0]])
        elif letra == 'L':
            figuras[-1].append(q[0])
        else:
            p = figuras[-1][-1]
            for i in range(1, curva + 1):
                t = i / curva
                figuras[-1].append(p * (1 - t) ** 3 + q[0] * 3 * t * (1 - t) ** 2 + q[1] * 3 * t * t * (1 - t) + q[2] * t ** 3)
    figuras = [f[:-1] if (f[0] - f[-1]).length < 1e-7 else f for f in figuras]
    V, A = [], []
    for f in figuras:
        A += [(len(V) + i, len(V) + (i + 1) % len(f)) for i in range(len(f))]
        V += f
    puntos, _, caras, *_ = geometry.delaunay_2d_cdt(V, A, [], 0, 1e-7)
    T = [[puntos[i] for i in c] for c in caras]
    return [t for t in T if _dentro(figuras, sum(p.x for p in t) / 3, sum(p.y for p in t) / 3)]


def linea(puntos, ancho=.0045, curva=0, punta=1.0):
    """Tira plana que sigue una línea, en triángulos. curva: tramos entre punto y punto, para que pase suave; punta: ancho relativo en los extremos."""
    P = [Vector(p) for p in puntos]
    if curva:
        E = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
        P = [E[i] * .5 * (-t ** 3 + 2 * t * t - t) + E[i + 1] * .5 * (3 * t ** 3 - 5 * t * t + 2) + E[i + 2] * .5 * (-3 * t ** 3 + 4 * t * t + t) + E[i + 3] * .5 * (t ** 3 - t * t)
             for i in range(len(E) - 3) for t in (k / curva for k in range(curva))] + [P[-1]]
    L = []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else (P[1] - p).normalized()
        b = (P[i + 1] - p).normalized() if i < len(P) - 1 else a
        n = Vector((-a.y - b.y, a.x + b.x)).normalized()
        k = i / (len(P) - 1)
        w = ancho / 2 * mezcla(punta, 1, min(1, min(k, 1 - k) * 4)) / max(.45, n.dot(Vector((-a.y, a.x))))
        L.append((p + n * w, p - n * w))
    return [t for (a, b), (d, e) in zip(L, L[1:]) for t in ([a, b, e], [a, e, d])]


def paralela(puntos, d):
    """La misma línea corrida d metros hacia su derecha, con las esquinas a la misma distancia."""
    P, S = [Vector(p) for p in puntos], []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else (P[1] - p).normalized()
        b = (P[i + 1] - p).normalized() if i < len(P) - 1 else a
        n = Vector((a.y + b.y, -a.x - b.x)).normalized()
        S.append(p + n * d / max(.45, n.dot(Vector((a.y, -a.x)))))
    return S


def rombo(x, y, r=.006, alto=1.35):
    p = [Vector(v) for v in ((x, y + r * alto), (x - r, y), (x, y - r * alto), (x + r, y))]
    return [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]


def volteado(T):
    """El mismo dibujo reflejado de izquierda a derecha."""
    return [[Vector((-p.x, p.y)) for p in t] for t in T]


def vista(centro, frente=(0, -1, 0), arriba=(0, 0, 1)):
    """Plano de un dibujo visto desde el lado `frente`, con su centro en `centro`."""
    o, n, y = Vector(centro), Vector(frente).normalized(), Vector(arriba)
    y = (y - n * y.dot(n)).normalized()
    x = y.cross(n)
    return {'plano': lambda p, l: ((p - o).dot(x), (p - o).dot(y)), 'frente': n}


class Cuerpo:
    """Junta las piezas del personaje. Cada pieza lleva material, medidas locales («loc», en metros) y pesos por hueso."""

    def __init__(self):
        self.piezas = []

    def malla(self, nombre, verts, caras, locs, material, pesos, grosor=0.0, solo_borde=True, angulo=38, espejo=False, canto=None, mira='fuera'):
        """mira: hacia dónde apunta la cara buena; 'fuera' de la pieza, 'eje' lejos del centro del cuerpo o None para dejarla como viene."""
        if mira:
            V = [Vector(v) for v in verts]
            medio = sum(V, Vector()) / len(V)
            suma = 0
            for cara in caras:
                p = [V[i] for i in cara]
                n = (p[1] - p[0]).cross(p[2] - p[0]) + ((p[2] - p[0]).cross(p[3] - p[0]) if len(p) == 4 else Vector())
                m = sum(p, Vector()) / len(p)
                suma += n.dot(m - (Vector((0, 0, m.z)) if mira == 'eje' else medio))
            if suma < 0:
                caras, locs = [c[::-1] for c in caras], [l[::-1] for l in locs]
        me = bpy.data.meshes.new(nombre)
        me.from_pydata([tuple(v) for v in verts], [], [tuple(c) for c in caras])
        uv = me.uv_layers.new(name='loc')
        i = 0
        for cara in locs:
            for l in cara:
                uv.data[i].uv = l
                i += 1
        ob = bpy.data.objects.new(nombre, me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(material)
        for idx, v in enumerate(verts):
            w = {pesos: 1.0} if isinstance(pesos, str) else pesos(Vector(v))
            for hueso, k in w.items():
                if k > 0.001:
                    (ob.vertex_groups.get(hueso) or ob.vertex_groups.new(name=hueso)).add([idx], k, 'REPLACE')
        if grosor:
            if canto:
                me.materials.append(canto)
            m = ob.modifiers.new('grosor', 'SOLIDIFY')
            m.thickness, m.offset, m.use_rim, m.use_rim_only = abs(grosor), -1 if grosor > 0 else 1, True, solo_borde
            m.material_offset_rim = 1 if canto else 0
            bpy.context.view_layer.objects.active = ob
            for o in bpy.context.selected_objects:
                o.select_set(False)
            ob.select_set(True)
            bpy.ops.object.modifier_apply(modifier='grosor')
        me = ob.data
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(angulo))
        self.piezas.append(ob)
        if espejo:
            self.piezas.append(self._espejo(ob))
        return ob

    def _espejo(self, ob):
        """Copia la pieza izquierda al lado derecho."""
        d = ob.copy()
        d.data = ob.data.copy()
        d.name = ob.name + '.der'
        bpy.context.scene.collection.objects.link(d)
        for v in d.data.vertices:
            v.co.x = -v.co.x
        d.data.flip_normals()
        for g in d.vertex_groups:
            if g.name.endswith('.L'):
                g.name = g.name[:-2] + '.R'
        return d

    def superficie(self, nombre, fn, us, vs, material, pesos, cu=False, saltar=None, invertir=False, **k):
        """Rejilla de fn(u, v) -> (posición, (a, b)). Con cu=True se cierra en u."""
        nu, nv = len(us), len(vs)
        P = [[fn(u, v) for u in us] for v in vs]
        ancho = nu - 1 if cu else nu
        verts = [P[j][i][0] for j in range(nv) for i in range(ancho)]
        caras, locs = [], []
        for j in range(nv - 1):
            for i in range(nu - 1):
                if saltar and saltar(i, j):
                    continue
                a, b = i, (i + 1) % ancho if cu else i + 1
                c = [j * ancho + a, j * ancho + b, (j + 1) * ancho + b, (j + 1) * ancho + a]
                l = [P[j][i][1], P[j][i + 1][1], P[j + 1][i + 1][1], P[j + 1][i][1]]
                if len({tuple(round(x, 6) for x in verts[q]) for q in c}) < 3:
                    continue
                if invertir:
                    c.reverse()
                    l.reverse()
                caras.append(c)
                locs.append(l)
        return self.malla(nombre, verts, caras, locs, material, pesos, **k)

    def tubo(self, nombre, puntos, radios, material, pesos, lados=8, **k):
        """Tubo a lo largo de una polilínea."""
        pts = [Vector(p) for p in puntos]
        marcos, n = [], None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if n is None:
                n = d.cross(Vector((0.13, 0.31, 0.94))).normalized()
            n = (n - d * n.dot(d)).normalized()
            marcos.append((p, n.copy(), d.cross(n)))
        largo = [0.0]
        for a, b in zip(pts, pts[1:]):
            largo.append(largo[-1] + (b - a).length)

        def fn(u, v):
            i = int(v)
            p, a, b = marcos[i]
            r = radios[i] if isinstance(radios, (list, tuple)) else radios
            g = -u * TAU
            return p + a * math.cos(g) * r + b * math.sin(g) * r, (u * TAU * r, largo[i])
        return self.superficie(nombre, fn, rango(0, 1, lados), list(range(len(pts))), material, pesos, cu=True, **k)

    def torno(self, nombre, perfil, origen, eje, material, pesos, lados=20, **k):
        """Pieza de torno: perfil de (radio, distancia sobre el eje)."""
        o, d = Vector(origen), Vector(eje).normalized()
        a = d.orthogonal().normalized()
        b = d.cross(a)
        largo = [0.0]
        for p, q in zip(perfil, perfil[1:]):
            largo.append(largo[-1] + math.dist(p, q))

        def fn(u, v):
            r, h = perfil[int(v)]
            g = u * TAU
            return o + d * h + (a * math.cos(g) + b * math.sin(g)) * r, (u * TAU * max(r, 0.01), largo[int(v)])
        return self.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, pesos, cu=True, **k)

    def caja(self, nombre, centro, ejes, medidas, material, pesos, **k):
        c, (x, y, z), (a, b, h) = Vector(centro), [Vector(e).normalized() for e in ejes], [m / 2 for m in medidas]
        v = [c + x * a * i + y * b * j + z * h * l for i in (-1, 1) for j in (-1, 1) for l in (-1, 1)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        l = [[(0, 0), (0.03, 0), (0.03, 0.03), (0, 0.03)]] * 6
        return self.malla(nombre, v, f, l, material, pesos, **k)

    def calco(self, nombre, piezas, dibujo, material, plano=None, frente=None, saca=.0018, corre=(0, 0)):
        """Borda un dibujo sobre piezas ya hechas: lo recorta con cada una de sus caras, así que sigue los pliegues y se mueve con ellas.
        Sin plano, el dibujo usa las medidas locales de la pieza: metros a lo ancho y metros hacia abajo, a partir de `corre`."""
        plano = plano or (lambda p, l: (l[0] - corre[0], corre[1] - l[1]))
        T = np.array([[(p.x, p.y) for p in t] for t in dibujo])
        area = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0])
        T, area = T[abs(area) > 1e-10], area[abs(area) > 1e-10]
        lo, hi = T.min(1), T.max(1)
        V, F, L, W, idx = [], [], [], [], {}
        for ob in piezas if isinstance(piezas, (list, tuple)) else [piezas]:
            me, uv, grupos = ob.data, ob.data.uv_layers['loc'].data, [g.name for g in ob.vertex_groups]
            for cara in me.polygons:
                N = cara.normal
                if N.dot(frente) < .12 if frente else N.x * cara.center.x + N.y * cara.center.y < 0:
                    continue
                lazos = list(cara.loop_indices)
                for k in range(1, len(lazos) - 1):
                    tri = [lazos[0], lazos[k], lazos[k + 1]]
                    vs = [me.vertices[me.loops[i].vertex_index] for i in tri]
                    q = np.array([plano(v.co, uv[i].uv) for v, i in zip(vs, tri)])
                    toca = np.nonzero(((hi > q.min(0)) & (lo < q.max(0))).all(1))[0]
                    if not len(toca):
                        continue
                    a, b, c = q
                    det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
                    if abs(det) < 1e-12:
                        continue
                    borde = [a, b, c] if det > 0 else [a, c, b]
                    for t in toca:
                        poli = [p for p in T[t]]
                        for e0, e1 in zip(borde, borde[1:] + borde[:1]):  # recorta contra cada lado de la cara
                            d = [(e1[0] - e0[0]) * (p[1] - e0[1]) - (e1[1] - e0[1]) * (p[0] - e0[0]) for p in poli]
                            sale = []
                            for i in range(len(poli)):
                                j = (i + 1) % len(poli)
                                if d[i] >= 0:
                                    sale.append(poli[i])
                                if (d[i] >= 0) != (d[j] >= 0):
                                    sale.append(poli[i] + (poli[j] - poli[i]) * (d[i] / (d[i] - d[j])))
                            poli = sale
                            if len(poli) < 3:
                                break
                        if len(poli) < 3:
                            continue
                        cara_, loc_ = [], []
                        for p in poli:
                            u = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / det
                            v = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / det
                            m = (1 - u - v, u, v)
                            pos = sum((x.co * w for x, w in zip(vs, m)), Vector()) + sum((x.normal * w for x, w in zip(vs, m)), Vector()).normalized() * saca
                            clave = tuple(round(x, 5) for x in pos)
                            if clave not in idx:
                                idx[clave] = len(V)
                                V.append(pos)
                                peso = {}
                                for x, w in zip(vs, m):
                                    for g in x.groups:
                                        peso[grupos[g.group]] = peso.get(grupos[g.group], 0) + g.weight * w
                                W.append(peso)
                            if idx[clave] not in cara_:
                                cara_.append(idx[clave])
                                loc_.append((p[0], p[1]))
                        if len(cara_) < 3:
                            continue
                        n = sum(((V[cara_[i]] - V[cara_[0]]).cross(V[cara_[i + 1]] - V[cara_[0]]) for i in range(1, len(cara_) - 1)), Vector())
                        if n.length < 1e-10:
                            continue
                        F.append(cara_ if n.dot(N) > 0 else cara_[::-1])
                        L.append(loc_ if n.dot(N) > 0 else loc_[::-1])
        assert F, f'el dibujo {nombre} no cae sobre ninguna pieza'
        turno = iter(W)
        return self.malla(nombre, V, F, L, material, lambda p: next(turno), angulo=75, mira=None)

    def fleco(self, nombre, orilla, abajo, material, pesos, n=60, largo=.03, semilla=1):
        """Hilachas desiguales a lo largo de la orilla de una tela. orilla: puntos del borde; abajo: hacia dónde cuelga cada uno."""
        P, D = [Vector(p) for p in orilla], [Vector(d).normalized() for d in abajo]
        V, F, L = [], [], []
        for i in range(n + 1):
            x = i / n * (len(P) - 1)
            j = min(int(x), len(P) - 2)
            base, baja = P[j].lerp(P[j + 1], x - j), D[j].lerp(D[j + 1], x - j)
            V.append(base - baja * .004)
            if i < n:
                a = abs(azar(i * .73, semilla * 3.1)) + .5 * abs(azar(i * 2.9, semilla * 1.7))
                sig = P[min(j + 1, len(P) - 1)] - P[j]
                V.append(base + baja * largo * (.18 + 1.5 * a * a + .5 * a) + sig.normalized() * (sig.length * (len(P) - 1) / n) * (.5 + 1.3 * azar(i * 1.7, semilla)))
        for i in range(n):
            F.append((i * 2, i * 2 + 1, i * 2 + 2))
            L.append([(i * .01, -.001), (i * .01 + .005, -.02), (i * .01 + .01, -.001)])
        return self.malla(nombre, V, F, L, material, pesos, angulo=80, mira='eje')

    def remaches(self, nombre, puntos, material, pesos, r=0.006, alto=0.55, **k):
        """Cabezas de remache: cada punto es (posición, normal)."""
        V, F, L = [], [], []
        for p, n in puntos:
            p, n = Vector(p), Vector(n).normalized()
            a = n.orthogonal().normalized()
            b = n.cross(a)
            o = len(V)
            for i in range(6):
                g = i / 6 * TAU
                V.append(p + (a * math.cos(g) + b * math.sin(g)) * r)
            V.append(p + n * r * alto)
            for i in range(6):
                F.append((o + i, o + (i + 1) % 6, o + 6))
                L.append([(0, 0), (0.01, 0), (0.005, 0.01)])
        return self.malla(nombre, V, F, L, material, pesos, angulo=80, mira=None, **k)


class Mat:
    """Atajo para armar un material con nodos. Guarda color, rugosidad y metal para hornearlos por separado."""

    def __init__(self, nombre):
        self.m = bpy.data.materials.new(nombre)
        self.m.use_nodes = True
        self.m.use_backface_culling = False
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.salida = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.canales = {}

    def nodo(self, tipo, entradas=None, sale=0, **attrs):
        n = self.t.nodes.new(tipo)
        for k, v in attrs.items():
            setattr(n, k, v)
        for k, v in (entradas or {}).items():
            self.pon(n.inputs[k], v)
        return n.outputs[sale]

    def pon(self, entrada, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, entrada)
        elif v is not None:
            entrada.default_value = (*v, 1.0) if isinstance(v, (tuple, list)) and len(v) == 3 and entrada.type == 'RGBA' else v

    def mat(self, op, a, b=0.0, c=None, limitar=False):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation, n.use_clamp = op, limitar
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.pon(n.inputs[i], v)
        return n.outputs[0]

    def rampa(self, x, a, b, sa=0.0, sb=1.0):
        return self.nodo('ShaderNodeMapRange', {'Value': x, 'From Min': a, 'From Max': b, 'To Min': sa, 'To Max': sb}, interpolation_type='SMOOTHSTEP')

    def color(self, a, b, f, modo='MIX'):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type, n.clamp_factor = 'RGBA', modo, True
        self.pon(n.inputs[0], f)
        self.pon(n.inputs[6], a)
        self.pon(n.inputs[7], b)
        return n.outputs[2]

    @property
    def pos(self):
        return self.nodo('ShaderNodeTexCoord', sale=3)

    @property
    def loc(self):
        return self.nodo('ShaderNodeUVMap', uv_map='loc')

    def escala(self, v, s):
        return self.nodo('ShaderNodeVectorMath', {0: v, 1: s}, operation='MULTIPLY')

    def ruido(self, v, escala, detalle=6.0, aspereza=0.6, torcer=0.0):
        return self.nodo('ShaderNodeTexNoise', {'Vector': v, 'Scale': escala, 'Detail': detalle, 'Roughness': aspereza, 'Distortion': torcer})

    def ejes(self, v):
        n = self.t.nodes.new('ShaderNodeSeparateXYZ')
        self.pon(n.inputs[0], v)
        return n.outputs

    def orilla(self, radio=0.006):
        """1 en los filos de la pieza, 0 en lo plano."""
        bisel = self.nodo('ShaderNodeBevel', {'Radius': radio}, samples=8)
        normal = self.nodo('ShaderNodeNewGeometry', sale=1)
        punto = self.nodo('ShaderNodeVectorMath', {0: bisel, 1: normal}, sale=1, operation='DOT_PRODUCT')
        return self.rampa(punto, 0.995, 0.86)

    def hueco(self, dist=0.05):
        """1 en los rincones donde se junta la mugre."""
        ao = self.nodo('ShaderNodeAmbientOcclusion', {'Distance': dist}, sale=1, samples=8)
        return self.rampa(ao, 0.95, 0.35)

    def cerrar(self, color, rugosidad, metal, altura=None, fuerza=1.0, bisel=0.004):
        self.canales = {'color': color, 'rugosidad': rugosidad, 'metal': metal}
        n = self.nodo('ShaderNodeBevel', {'Radius': bisel}, samples=6) if bisel else None
        if altura is not None:
            n = self.nodo('ShaderNodeBump', {'Strength': 1.0, 'Distance': fuerza, 'Height': altura, **({'Normal': n} if n else {})})
        self.bsdf = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        for k, v in (('Base Color', color), ('Roughness', rugosidad), ('Metallic', metal), ('Normal', n)):
            self.pon(self.bsdf.inputs[k], v)
        self.t.links.new(self.bsdf.outputs[0], self.salida.inputs[0])
        return self.m

    def emitir(self, canal):
        """Conecta un canal como luz propia, para hornearlo tal cual."""
        if canal is None:
            self.t.links.new(self.bsdf.outputs[0], self.salida.inputs[0])
            return
        e = self.t.nodes.new('ShaderNodeEmission')
        v = self.canales[canal]
        if isinstance(v, (int, float)):
            v = (v, v, v)
        self.pon(e.inputs[0], v)
        self.t.links.new(e.outputs[0], self.salida.inputs[0])
