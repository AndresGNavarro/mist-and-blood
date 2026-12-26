"""El sauce y los árboles de La Junquera, según el mapa del juego: tronco trenzado con raíces, ramas nudosas y varas que cuelgan. Uso: npm run arboles"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
import superficies  # noqa: E402
from comun import TAU, azar, mezcla, rango, suave  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
MAPA = os.path.join(AQUI, '../src/datos/escenarios/junquera.json')
CORTEZA = 1.3  # metros que cubre la textura
ARRIBA = Vector((0, 1, 0))


def curva(puntos, n):
    """Pasa una línea suave por los puntos y la reparte en n tramos iguales."""
    Q = [Vector(p) for p in puntos]
    Q = [Q[0] * 2 - Q[1], *Q, Q[-1] * 2 - Q[-2]]
    fino = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):
        for t in rango(0, 1, 12)[:-1]:
            fino.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    fino.append(Q[-2])
    s = np.cumsum([0] + [(q - p).length for p, q in zip(fino, fino[1:])])
    sal = []
    for x in np.linspace(0, s[-1], n + 1):
        i = min(len(fino) - 2, max(0, int(np.searchsorted(s, x)) - 1))
        sal.append(fino[i].lerp(fino[i + 1], (x - s[i]) / max(1e-6, s[i + 1] - s[i])))
    return sal


class Arbol:
    def __init__(self, p, edificios):
        self.g = np.random.default_rng(p['semilla'] * 101 + 7)
        self.p, self.e, self.edificios = p, p.get('escala', 1), edificios
        self.partes = {'corteza': ([], [], [], []), 'ramitas': ([], [], [], [])}  # vértices, caras, coordenadas y tono

    def az(self, a=0.0, b=1.0):
        return float(self.g.uniform(a, b))

    def rumbo(self):
        a = self.az(0, TAU)
        return Vector((math.cos(a), 0, math.sin(a)))

    def choca(self, q, margen=.35):
        """¿Ese punto se mete en un edificio del mapa?"""
        x, y, z = q.x * self.e + self.p['x'], q.y * self.e, q.z * self.e + self.p['z']
        for b in self.edificios:
            a = math.radians(b.get('giro', 0))
            dx, dz = x - b['x'], z - b['z']
            u, v, L, A = abs(dx * math.cos(a) - dz * math.sin(a)), dx * math.sin(a) + dz * math.cos(a), b['largo'] / 2, b['ancho'] / 2
            if b['tipo'] == 'capilla':
                if u < L + margen + .2 and abs(v) < A + margen and y < 3.2 + 2.3 * (1 - u / L) + margen * 1.6:
                    return True
                if u < 1 + margen and abs(v - A + .3) < .5 + margen and y < 8.6:
                    return True
            elif u < L + .6 + margen and abs(v) < A + .8 + margen and y < 3.2 + 2.6 * (1 - abs(v) / A) + margen * 1.6:
                return True
        return False

    def barrer(self, P, R, lados, material='corteza', forma=None, v0=0.0, v1=1.0, tono=1.0, tapa=False):
        """Recorre la línea P con un anillo de radio R. `forma(t, angulo)` lo deforma."""
        V, C, U, K = self.partes[material]
        n, o = len(P), len(V)
        T = [(P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized() for i in range(n)]
        l = T[0].orthogonal().normalized()
        rep, u, us = max(1, round(TAU * max(R) / CORTEZA)), self.az(), []
        for i in range(n):
            if i:
                l = (T[i - 1].rotation_difference(T[i]) @ l)
                u += (P[i] - P[i - 1]).length * rep / (TAU * max(.012, (R[i] + R[i - 1]) / 2))
            l = (l - T[i] * l.dot(T[i])).normalized()
            m = T[i].cross(l)
            us.append(u)
            for k in range(lados):
                a = k / lados * TAU
                r = R[i] * (forma(i / (n - 1), a, P[i]) if forma else 1)
                V.append(P[i] + (l * math.cos(a) + m * math.sin(a)) * r)
        x0 = self.az()
        for i in range(n - 1):
            t0, t1 = mezcla(v0, v1, i / (n - 1)), mezcla(v0, v1, (i + 1) / (n - 1))
            for k in range(lados):
                C.append((o + i * lados + k, o + i * lados + (k + 1) % lados, o + (i + 1) * lados + (k + 1) % lados, o + (i + 1) * lados + k))
                a, b = k / lados, (k + 1) / lados
                U.append([(us[i], a * rep + x0), (us[i], b * rep + x0), (us[i + 1], b * rep + x0), (us[i + 1], a * rep + x0)] if material == 'corteza' else [(a, t0), (b, t0), (b, t1), (a, t1)])
                K.append(tono)
        if tapa:  # rama tronchada
            V.append(P[-1] - T[-1] * R[-1] * .5)
            for k in range(lados):
                C.append((o + (n - 1) * lados + k, o + (n - 1) * lados + (k + 1) % lados, len(V) - 1))
                U.append([(0, 0), (.1, 0), (.05, .1)])
                K.append(tono * 1.25)

    def crecer(self, o, d, largo, n, nudo, afuera, sube, cae):
        """Línea de una rama: arranca hacia d, se quiebra en los nudos, sube al principio y al final se rinde."""
        for intento in range(14):
            P, q, v = [o.copy()], o.copy(), d.normalized()
            for i in range(1, n + 1):
                t = i / n
                v = (v + Vector((self.az(-1, 1), self.az(-1, 1), self.az(-1, 1))) * nudo + afuera * .10 + ARRIBA * (sube * (1 - t) - cae * t * t)).normalized()
                q = q + v * largo / n
                P.append(q.copy())
            if not any(self.choca(p) for p in P[2:]):
                return P
            d = (d + self.rumbo() * .5).normalized()
        return None

    def vara(self, o, d, largo, n=5, r=.011, v0=0.0, hijas=0, piso=1.25):
        """Vara delgada: sale de la rama, hace un arco y cuelga."""
        P, q, v = [o.copy()], o.copy(), (d * .8 + ARRIBA * .25).normalized()
        largo = min(largo, max(.25, (o.y - piso) * self.az(.75, 1.05)))
        cae = .75 if self.sauce else self.caida * .42
        for i in range(n):
            v = (v + Vector((self.az(-.12, .12), -cae * (1 if i else .4), self.az(-.12, .12)))).normalized()
            q = q + v * largo / n
            if self.choca(q, .12):
                break
            P.append(q.copy())
        if len(P) < 3:
            return
        self.barrer(P, [mezcla(r, r * .32, i / (len(P) - 1)) for i in range(len(P))], 3, 'ramitas', v0=v0, v1=min(1, v0 + largo / 1.6), tono=self.az(.62, 1.1))
        for _ in range(hijas):
            i = int(self.az(1, len(P) - 1))
            t = v0 + (min(1, v0 + largo / 1.6) - v0) * i / (len(P) - 1)
            self.vara(P[i], (self.rumbo() + (P[i] - P[i - 1]).normalized() * .6).normalized(), largo * self.az(.25, .5), 3, r * .7, t, 0, piso)

    def hacer(self):
        self.sauce = self.p['tipo'] == 'sauce'
        cerca = self.sauce or self.e > 1.5  # los que se ven de cerca llevan más detalle
        s = self.sauce
        self.caida = 1.0 if s else self.az(.55, .9)
        R0, gira = (.30 if s else .25), self.az(0, TAU)
        # Tronco: se inclina, da vuelta y se abre en las raíces
        if s:
            eje = [(-.10, -.40, .06), (-.06, .0, .04), (.02, .45, .02), (.24, 1.0, -.02), (.34, 1.55, -.08), (.14, 2.2, -.06), (-.04, 2.8, .02), (.06, 3.3, .04)]
        else:
            a, b = self.rumbo(), self.rumbo()
            eje = [Vector((0, -.4, 0)), Vector((0, 0, 0)), a * .10 + ARRIBA * .5, a * .26 + b * .06 + ARRIBA * 1.05, a * .20 + b * .26 + ARRIBA * 1.6, a * .30 + b * .36 + ARRIBA * 2.15]
        P = curva(eje, 34 if cerca else 20)
        raices = [(gira + (i + self.az(-.25, .25)) * TAU / 6, self.az(.7, 1.25)) for i in range(6)]
        bultos = [(self.az(.25, .95), self.az(0, TAU), self.az(.10, .17), self.az(.35, .6), self.az(.14, .32)) for _ in range(7 if cerca else 3)]
        hueco = (.42, 2.5) if cerca else None
        sem = self.p['semilla'] * 3.7

        def tronco(t, a, p):
            alto = max(0, p.y)
            k = a - alto * 1.1  # las costillas suben girando
            abre = math.exp(-alto / .22) * .62 + math.exp(-alto / .75) * .30
            f = 1 + sum(abre * w * max(0, math.cos(k - r)) ** 5 for r, w in raices)
            f += .24 * max(0, math.cos(k * 3 + sem)) ** 2 * (1 - .4 * t) - .10 * max(0, -math.cos(k * 3 + sem)) ** 3 + .19 * azar(math.cos(k) * 1.4 + sem, math.sin(k) * 1.4, alto * 1.3) + .06 * azar(math.cos(a) * 4, math.sin(a) * 4 + sem, alto * 4.5)
            for bt, ba, at, aa, h in bultos:
                da = (a - ba + math.pi) % TAU - math.pi
                f += h * math.exp(-((t - bt) / at) ** 2 * 3 - (da / aa) ** 2)
            if hueco:
                da = (a - hueco[1] + math.pi) % TAU - math.pi
                q = math.hypot((t - hueco[0]) / .10, da / .34)
                f += -.62 * suave(1.0, .55, q) + .20 * math.exp(-((q - 1.25) / .28) ** 2)
            return f
        R = [R0 * mezcla(1.06, .74, suave(0, .9, i / (len(P) - 1))) for i in range(len(P))]
        self.barrer(P, R, 36 if cerca else 18, forma=tronco)
        for r, w in raices:  # raíces que se asoman y se hunden
            d = Vector((math.cos(r), 0, math.sin(r)))
            l = d.cross(ARRIBA) * self.az(-.35, .35)
            q = curva([d * R0 * .5 + ARRIBA * .16, d * R0 * 1.7 + ARRIBA * .07 + l * .2, d * R0 * 2.9 * w + ARRIBA * .03 + l * .7, d * R0 * 4.3 * w - ARRIBA * .16 + l * 1.2], 9)
            self.barrer(q, [R0 * mezcla(.40, .10, i / 9) * (1 + .2 * azar(i * .8, r * 3)) for i in range(10)], 8 if cerca else 5)
        # Ramas mayores
        cruz, alcance = P[-1], (3.1 if s else 2.0)
        n1 = 6 if s else 5
        ramas = []
        for i in range(n1):
            a = gira + (i + self.az(-.22, .22)) * TAU / n1
            f = Vector((math.cos(a), 0, math.sin(a)))
            j = len(P) - 1 - int(self.az(0, len(P) * .16)) if i else len(P) - 1
            L = alcance * self.az(.78, 1.1)
            q = self.crecer(P[j] - (P[j] - P[j - 1]).normalized() * .05, f * self.az(.5, .9) + ARRIBA * self.az(.8, 1.2), L, 13 if cerca else 9, .20, f, .24 if s else .16, (.40 if s else .46) * self.caida)
            if q:
                r = R0 * self.az(.46, .62)
                ramas.append((self.tallo(q, r, r * .26, 11 if cerca else 7), f, L))
        for _ in range(3 if cerca else 1):  # muñones de ramas caídas
            i = int(self.az(.45, .9) * len(P))
            f = self.rumbo()
            q = self.crecer(P[i] + f * R[i] * .5, f + ARRIBA * .5, self.az(.28, .5), 3, .1, f, 0, 0)
            if q:
                self.barrer(q, [R0 * x for x in (.34, .24, .21, .19)], 7, tapa=True)
        # Ramas menores y varas
        n2, n3, nv = ((6, 4, 4) if s else (5, 3, 3)) if cerca else (4, 3, 2)
        for (q, r1), f, L in ramas:
            for k in range(n2):
                i = min(len(q) - 1, int(mezcla(.28, 1.0, (k + self.az(0, .8)) / n2) * len(q)))
                t = (q[i] - q[i - 1]).normalized()
                f2 = (self.rumbo() * .9 + f * .5).normalized()
                L2 = L * self.az(.40, .62)
                w = self.crecer(q[i], t * .55 + f2 * .8 + ARRIBA * .35, L2, 8 if cerca else 6, .24, f2, .12, .62 * self.caida)
                if not w:
                    continue
                w, r2 = self.tallo(w, r1[i] * self.az(.5, .72), .012, 6 if cerca else 4)
                for h in range(n3):
                    i3 = min(len(w) - 1, int(mezcla(.3, 1.0, (h + self.az(0, .9)) / n3) * len(w)))
                    f3 = (self.rumbo() + f2 * .5).normalized()
                    x = self.crecer(w[i3], (w[i3] - w[i3 - 1]).normalized() * .6 + f3 * .7 + ARRIBA * .3, L2 * self.az(.35, .6), 5, .22, f3, .10, .60 * self.caida)
                    if not x:
                        continue
                    x, _ = self.tallo(x, max(.013, r2[i3] * .6), .006, 4 if cerca else 3)
                    for z in range(nv):
                        i4 = min(len(x) - 1, 1 + int(self.az(0, 1) * (len(x) - 1)))
                        self.vara(x[i4], (f3 * .5 + self.rumbo()).normalized(), self.az(.8, 2.4) if s else self.az(.28, .75), 5 if s else 3, .0095 if s else .0085, hijas=1 if s and self.az() < .5 else 0)
                for z in range(nv - 1):
                    i4 = min(len(w) - 1, 2 + int(self.az(0, 1) * (len(w) - 2)))
                    self.vara(w[i4], (f2 * .4 + self.rumbo()).normalized(), self.az(.8, 2.2) if s else self.az(.25, .6), 5 if s else 3, .0095 if s else .0085)
        return self

    def tallo(self, P, r0, r1, lados):
        """Rama con nudos, engrosada donde nace."""
        sem, n = self.az(0, 90), len(P) - 1
        R = [mezcla(r0, r1, (i / n) ** .8) * (1 + .55 * math.exp(-i * 1.6) + .16 * azar(i * .9 + sem, 1)) for i in range(n + 1)]
        self.barrer(P, R, lados, forma=lambda t, a, p: 1 + .22 * azar(math.cos(a) * 1.3 + sem, math.sin(a) * 1.3, t * 5) if lados > 4 else 1)
        return P, R

    def malla(self, nombre):
        obs = []
        for m, (V, C, U, K) in self.partes.items():
            me = bpy.data.meshes.new(f'{nombre}_{m}')
            me.from_pydata([(v.x, -v.z, v.y) for v in V], [], C)
            me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', [c for u in U for q in u for c in q])
            col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            base = (.80, .75, .68) if m == 'corteza' else (.62, .53, .37)
            col.data.foreach_set('color', [c for t, f in zip(K, C) for _ in f for c in (*(b * t for b in base), 1.0)])
            me.color_attributes.active_color = col
            me.shade_smooth()
            ob = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(ob)
            obs.append(ob)
        return obs


def sombrear(obs, muestras=64):
    """Oscurece surcos, axilas de las ramas y raíces según la luz del cielo que les llega. Queda guardado en el color de cada vértice."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = muestras
    w = bpy.data.worlds.new('cielo')
    sc.world = w
    w.light_settings.distance = .9
    me = bpy.data.meshes.new('piso')
    me.from_pydata([(-9, -9, -.02), (9, -9, -.02), (9, 9, -.02), (-9, 9, -.02)], [], [(0, 1, 2, 3)])
    piso = bpy.data.objects.new('piso', me)
    sc.collection.objects.link(piso)
    for o in bpy.data.objects:
        o.hide_render = True
    for o in obs:
        o.hide_render = piso.hide_render = False
        antes = np.empty(len(o.data.loops) * 4, np.float32)
        col = o.data.color_attributes['Color']
        col.data.foreach_get('color', antes)
        for q in bpy.context.selected_objects:
            q.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        ao = np.empty_like(antes)
        col.data.foreach_get('color', ao)
        k = .22 + .78 * np.clip(ao * 1.15, 0, 1) ** 1.2
        antes *= k
        antes[3::4] = 1
        col.data.foreach_set('color', antes)
        o.hide_render = True
    bpy.data.objects.remove(piso)
    for o in bpy.data.objects:
        o.hide_render = False


def exportar():
    t = time.time()
    datos = json.load(open(MAPA, encoding='utf-8'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    edificios = [p for p in datos['piezas'] if p['tipo'] in ('casa', 'casona', 'molino', 'capilla', 'cordeleria', 'ahumadero', 'atalaya', 'palafito')]
    cuenta, cortezas = {}, []
    for p in datos['piezas']:
        if p['tipo'] in ('sauce', 'arbol'):
            nombre = f"{p['tipo']}_{p['semilla']}"
            obs = Arbol(p, edificios).hacer().malla(nombre)
            raiz = bpy.data.objects.new(nombre, None)
            bpy.context.scene.collection.objects.link(raiz)
            for o in obs:
                o.parent = raiz
            cortezas.append(obs[0])
            cuenta[nombre] = [sum(len(f.vertices) - 2 for f in o.data.polygons) for o in obs]
    sombrear(cortezas)
    for m in bpy.data.materials:
        m.use_nodes = False
    ruta = os.path.join(superficies.SALIDA, 'arboles.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'arboles.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_yup=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_tangents=False, export_image_format='NONE',
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14, export_draco_normal_quantization=9, export_draco_texcoord_quantization=14, export_draco_color_quantization=8)
    print('LISTO', os.path.abspath(ruta), round(os.path.getsize(ruta) / 1e6, 2), 'MB,', cuenta, 'en', round(time.time() - t, 1), 's')


if __name__ == '__main__':
    exportar()
