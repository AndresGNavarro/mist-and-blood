"""Piezas de construcción para modelar edificios por código. Coordenadas del juego: x a la derecha, y arriba, z al frente."""
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector
from comun import azar, mezcla, rango, suave

TAU = math.tau
# Metros que cubre cada repetición de la textura; los mismos que usa src/mundo/taller.ts
METROS = {'paja': 2.4, 'madera': 1.7, 'yeso': 2.6, 'piedra': 2.3, 'roca': 1.6, 'fleco': 1.0, 'ventana': 1.0, 'lona': 1.3, 'junco': 1.4}
SIN_SOMBRA = ('fleco', 'hoja', 'ventana', 'brasa')  # no reciben sombra de contacto


class Obra:
    """Reúne las piezas de un edificio. Cada cara lleva dos juegos de coordenadas: la textura repetida y su lugar en el mapa de sombras."""

    def __init__(self, semilla=1):
        self.g = np.random.default_rng(semilla)
        self.M = Matrix()
        self.v, self.caras, self.mat, self.uv, self.carta, self.uv2, self.color, self.cartas = [], [], [], [], [], [], [], []
        self.puntos = {}

    def az(self, a=0.0, b=1.0):
        return float(self.g.uniform(a, b))

    def en(self, x=0, y=0, z=0, giro=0.0, inclina=0.0):
        """with obra.en(...): lo que se haga adentro queda respecto a ese lugar. giro en radianes alrededor de y."""
        return _Lugar(self, Matrix.Translation((x, y, z)) @ Matrix.Rotation(giro, 4, 'Y') @ Matrix.Rotation(inclina, 4, 'X'))

    def punto(self, nombre, x, y, z):
        self.puntos.setdefault(nombre, []).append([round(c, 3) for c in self.M @ Vector((x, y, z))])

    def pieza(self, verts, grupos, material, tono=1.0, hacia=None, sentido=0):
        """grupos: [(caras, coordenadas en metros por esquina)]. Sin `hacia`, la pieza es cerrada y se orienta sola hacia afuera.
        sentido: 1 si las caras ya vienen bien orientadas, -1 si vienen al revés."""
        P = [Vector(p) for p in verts]
        if sentido:
            s = sentido
        elif hacia is None:
            c = sum(P, Vector()) / len(P)
            s = sum((P[f[0]] - c).dot((P[f[1]] - c).cross(P[f[2]] - c)) for caras, _ in grupos for f in caras)
        else:
            h = Vector(hacia)
            s = sum((P[f[1]] - P[f[0]]).cross(P[f[2]] - P[f[0]]).dot(h) for caras, _ in grupos for f in caras)
        o, k = len(self.v), METROS.get(material, 1.0)
        self.v += [self.M @ p for p in P]
        n = self.az(.9, 1.1)
        t = tuple(x * n for x in tono) if isinstance(tono, tuple) else (tono * n,) * 3
        ou, ov = (self.az(), self.az()) if material not in ('fleco', 'ventana') else (0, 0)
        for caras, uvs in grupos:
            q = np.array([c for u in uvs for c in u], np.float32)
            lo, hi = q.min(0), q.max(0)
            num = len(self.cartas)
            self.cartas.append((float(hi[0] - lo[0]), float(hi[1] - lo[1]), material in SIN_SOMBRA))
            for f, u in zip(caras, uvs):
                par = list(zip(f, u))
                if s < 0:
                    par.reverse()
                self.caras.append([o + i for i, _ in par])
                self.mat.append(material)
                self.carta.append(num)
                self.uv.append([(a / k + ou, b / k + ov) for _, (a, b) in par])
                self.uv2.append([(a - lo[0], b - lo[1]) for _, (a, b) in par])
                self.color.append(t)

    # ---------- piezas básicas ----------
    def rejilla(self, fn, us, vs, material, hacia, tono=1.0):
        """Superficie: fn(u, v) devuelve (posición, coordenadas en metros)."""
        P, T, n = [], [], len(vs)
        for u in us:
            for v in vs:
                p, t = fn(u, v)
                P.append(p)
                T.append(t)
        caras = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(len(us) - 1) for j in range(n - 1)]
        self.pieza(P, [(caras, [[T[i] for i in f] for f in caras])], material, tono, hacia)

    def viga(self, a, b, ancho, alto=None, tramos=2, material='madera', tono=1.0, chueca=.02, fina=False):
        """Madero labrado a mano: esquinas matadas y un poco torcido."""
        a, b, alto = Vector(a), Vector(b), alto or ancho
        d = b - a
        L = d.length
        d.normalize()
        l = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((0, 0, 1))).normalized()
        n = l.cross(d)
        k = .5 - .16
        sec = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)] if fina else [(-k, -.5), (k, -.5), (.5, -k), (.5, k), (k, .5), (-k, .5), (-.5, k), (-.5, -k)]
        m = len(sec)
        per, acc = [0.0], 0
        for i in range(m):
            q, r = sec[i], sec[(i + 1) % m]
            acc += math.hypot((r[0] - q[0]) * ancho, (r[1] - q[1]) * alto)
            per.append(acc)
        cu, cv, P = self.az(-1, 1) * chueca * min(1, L / 2), self.az(-1, 1) * chueca * min(1, L / 2), []
        for i in range(tramos + 1):
            t = i / tramos
            c = a + d * L * t + (l * cu + n * cv) * math.sin(math.pi * t)
            e = 1 + self.az(-.05, .05)
            P += [c + l * x * ancho * e + n * y * alto * e for x, y in sec]
        caras, uvs = [], []
        for i in range(tramos):
            for j in range(m):
                caras.append((i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m))
                s0, s1 = L * i / tramos, L * (i + 1) / tramos
                uvs.append([(s0, per[j]), (s1, per[j]), (s1, per[j + 1]), (s0, per[j + 1])])
        tapas = [(tuple(range(m)), [(x * ancho * .3, y * alto) for x, y in sec]), (tuple(tramos * m + j for j in reversed(range(m))), [(x * ancho * .3, y * alto) for x, y in reversed(sec)])]
        self.pieza(P, [(caras, uvs)] + [([f], [u]) for f, u in tapas], material, tono, sentido=1)

    def bloque(self, centro, medidas, material='roca', tono=1.0, giro=0.0, eje=(0, 0, 1), rudo=.10, liso=False, redondo=.55):
        """Piedra labrada: caja de cantos gastados. `liso` la deja como caja simple."""
        R = Matrix.Rotation(giro, 3, Vector(eje))
        c, (w, h, f) = Vector(centro), medidas
        cortes = (-1, 1) if liso else (-1, 0, 1)
        n, P, donde, grupos = len(cortes), [], {}, []
        sem = self.az(0, 90)
        veta = int(np.argmax(medidas))
        for ax in range(3):
            for s in (-1, 1):
                caras, uvs = [], []
                a, b = [i for i in range(3) if i != ax]
                ua, ub = (a, b) if (material != 'madera' or a == veta) else (b, a)

                def ver(i, j):
                    q = [0, 0, 0]
                    q[ax], q[a], q[b] = s, cortes[i], cortes[j]
                    k = tuple(q)
                    if k not in donde:
                        donde[k] = len(P)
                        v = Vector(k)
                        if not liso:
                            esf = v.normalized() * 1.18
                            v = v.lerp(Vector((max(-1, min(1, esf.x)), max(-1, min(1, esf.y)), max(-1, min(1, esf.z)))), redondo * (v.length > 1.2))
                            v *= 1 + rudo * azar(k[0] * 1.7 + sem, k[1] * 1.7, k[2] * 1.7 + sem) * 1.6
                        P.append(c + R @ Vector((v.x * w / 2, v.y * h / 2, v.z * f / 2)))
                    return donde[k]
                for i in range(n - 1):
                    for j in range(n - 1):
                        q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                        if (s > 0) == (ax == 1):
                            q.reverse()
                        caras.append(tuple(ver(*k) for k in q))
                        m_ = {a: 0, b: 1}
                        uvs.append([(cortes[k[m_[ua]]] * medidas[ua] / 2, cortes[k[m_[ub]]] * medidas[ub] / 2) for k in q])
                grupos.append((caras, uvs))
        self.pieza(P, grupos, material, tono)

    def tabla(self, centro, medidas, tono=1.0, giro=0.0, eje=(0, 0, 1), material='madera'):
        self.bloque(centro, medidas, material, tono, giro, eje, liso=True)

    def tubo(self, puntos, radio, lados=5, material='madera', tono=1.0, tapas=True):
        """Vara, cadena o aro que sigue una lista de puntos."""
        Q = [Vector(p) for p in puntos]
        P, s, S = [], 0, [0]
        ref = Vector((.31, .9, .2))
        for i, q in enumerate(Q):
            d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized()
            l = d.cross(ref).normalized()
            n = l.cross(d)
            r = radio[i] if isinstance(radio, (list, tuple)) else radio
            P += [q + (l * math.cos(a) + n * math.sin(a)) * r for a in rango(0, TAU, lados)[:-1]]
            if i:
                s += (q - Q[i - 1]).length
                S.append(s)
        k = TAU / lados * (radio[0] if isinstance(radio, (list, tuple)) else radio)
        caras = [(i * lados + j, (i + 1) * lados + j, (i + 1) * lados + (j + 1) % lados, i * lados + (j + 1) % lados) for i in range(len(Q) - 1) for j in range(lados)]
        uvs = [[(S[i], j * k), (S[i + 1], j * k), (S[i + 1], (j + 1) * k), (S[i], (j + 1) * k)] for i in range(len(Q) - 1) for j in range(lados)]
        grupos = [(caras, uvs)]
        if tapas:
            for f in (tuple(range(lados)), tuple((len(Q) - 1) * lados + j for j in reversed(range(lados)))):
                grupos.append(([f], [[(math.cos(j) * k, math.sin(j) * k) for j in range(lados)]]))
        self.pieza(P, grupos, material, tono, sentido=1)

    def losa(self, contorno, huecos, z0, z1, material, tono=1.0):
        """Muro plano con huecos: contorno y huecos son listas de (x, y); va de z0 (atrás) a z1 (frente)."""
        from mathutils.geometry import tessellate_polygon
        aros = [contorno] + huecos
        plano = [p for a in aros for p in a]
        tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in a] for a in aros])
        for z, h in ((z1, (0, 0, 1)), (z0, (0, 0, -1))):
            self.pieza([(x, y, z) for x, y in plano], [([tuple(t) for t in tri], [[plano[i] for i in t] for t in tri])], material, tono, h)
        for q, a in enumerate(aros):
            s, P, T, n = 0, [], [], len(a)
            for i in range(n + 1):
                x, y = a[i % n]
                if i:
                    s += math.dist(a[i % n], a[i - 1])
                P += [(x, y, z0), (x, y, z1)]
                T += [(s, 0), (s, z1 - z0)]
            caras = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
            area = sum(a[i][0] * a[(i + 1) % n][1] - a[(i + 1) % n][0] * a[i][1] for i in range(n))
            e = Vector((a[1][1] - a[0][1], a[0][0] - a[1][0], 0)) * (1 if area > 0 else -1) * (1 if q == 0 else -1)
            f = caras[0]
            V = [Vector(p) for p in P]
            n0 = (V[f[1]] - V[f[0]]).cross(V[f[2]] - V[f[0]])
            self.pieza(P, [(caras, [[T[i] for i in f] for f in caras])], material, tono, sentido=1 if n0.dot(e) > 0 else -1)

    # ---------- techo de paja ----------
    def techo(self, largo, medio, base, cumbre, vuelo=.62, vuelo_x=.42, caida=.22, hiladas=5, paso=.22, varas=True, sem=0.0, tono=1.0, flecos=True):
        """Techo de dos aguas con la cumbrera a lo largo de x, hecho de capas de paja que se enciman."""
        pend = cumbre / medio
        m, L = medio + vuelo, largo / 2 + vuelo_x
        S = m * math.hypot(1, pend)
        nx = max(6, round(2 * L / paso))
        us = rango(-1, 1, nx)
        ny, nz = 1 / math.hypot(1, pend), pend / math.hypot(1, pend)
        fin = [.10 * azar(sem + 3, i * 2.3) for i in range(40)]

        def sup(u, s, alza, k):
            """Punto del techo a s metros de la cumbrera (sobre la pendiente), separado `alza` metros."""
            x = u * L
            h = s / S
            z = m * h
            y = base + cumbre - z * pend - caida * (1 - u * u) * (1 - h) + .06 * math.sin(math.pi * h)
            b = .05 * azar(x * .9 + sem, s * .8 + k * 9) + .022 * azar(x * 3.1 + sem, s * 2.4 + k * 5)
            x += (abs(u) > .999) * u * (.09 * azar(s * 2.7 + sem, u + k))
            return Vector((x, y + (alza + b) * ny, k * (z + (alza + b) * nz)))

        for k in (-1, 1):
            for i in range(hiladas):
                ult = i == hiladas - 1
                s0, s1 = S * max(0, i / hiladas - .05), S * (i + 1) / hiladas + (0 if ult else .05)
                a0, a1 = .10, .10 + (.10 if not ult else .10)
                filas = [(0, a0, 0), (.55, mezcla(a0, a1, .6), 0), (1, a1, 1), (.985, a1 - (.10 if not ult else .20), .8)] + ([(.93, -.16, .6), (.55, -.14, 0)] if ult else [])
                tj = .98 + .12 * azar(i * 3.3 + sem, k)

                def capa(u, j, i=i, s0=s0, s1=s1, filas=filas, k=k):
                    q, al, r = filas[j]
                    dientes = r * (.13 * azar(u * L * 1.7 + sem, i * 4 + k) + .10 * azar(u * L * 5.3, i + sem))
                    s = mezcla(s0, s1, q) + dientes
                    s_uv = mezcla(s0, s1, q) + (.0 if j < 3 else (.14 if j == 3 else .3 + .5 * (j - 4)))
                    return sup(u, s, al, k), (u * L + i * .77, -s_uv)
                self.rejilla(capa, us, list(range(len(filas))), 'paja', (0, 1 if not ult else .6, k * .8), tono * tj)
                if flecos and not ult:  # puntas sueltas que caen sobre la capa de abajo
                    def puntas(u, j, i=i, s1=s1, a1=a1, k=k):
                        s = s1 + .10 * azar(u * L * 1.7 + sem, i * 4 + k) + (-.05, .13 + .07 * azar(u * L * 2.3, i + sem))[j]
                        return sup(u * .995, s, (a1 + .015, .10 + .10 * s / S + .02)[j], k), (u * L / 1.7 + i * .31, 1 - j)
                    self.rejilla(puntas, rango(-1, 1, max(5, nx // 3)), [0, 1], 'fleco', (0, 1, k * .8), tono * tj * 1.15)
            # Costado del techo, visto desde el hastial
            for e in (-1, 1):
                def costado(s, j, e=e, k=k):
                    p = sup(e, s, (.20, .02, -.17)[j], k)
                    return p + Vector((e * (.0, .05, -.02)[j], 0, 0)), (.14 * j, -s)
                self.rejilla(costado, rango(0, S * .995, hiladas * 2), [0, 1, 2], 'paja', (e, 0, 0), tono * .86)
                self.rejilla(lambda s, j, e=e, k=k: (sup(e, s, -.17, k) - Vector((e * .5 * j, 0, 0)), (.5 * j, -s)), rango(0, S * .995, 4), [0, 1], 'paja', (0, -1, 0), tono * .6)
            if flecos:
                for cap, (al, atras, lar) in enumerate(((.215, .07, .60), (.03, .07, .50), (-.10, .16, .42))):  # la primera capa nace arriba del borde y lo tapa
                    def fl(u, j, k=k, al=al, atras=atras, lar=lar, cap=cap):
                        i = hiladas - 1
                        borde = .13 * azar(u * L * 1.7 + sem, i * 4 + k) + .10 * azar(u * L * 5.3, i + sem)
                        p = sup(u * .995, S - atras + borde, al, k)
                        sale, baja = ((0, 0), (.13 - cap * .02, .10), (.16 - cap * .02, lar))[j]
                        return p + Vector((0, -baja, k * sale)), (u * L / 1.7 + cap * .37 + k * .2, 1 - (0, .22, 1)[j])
                    self.rejilla(fl, us if cap < 2 else us[::2] + ([us[-1]] if len(us) % 2 == 0 else []), [0, 1, 2], 'fleco', (0, .3, k), tono * (.80 - cap * .17))
                for e in (-1, 1):
                    self.rejilla(lambda s, j, e=e, k=k: (sup(e, s, .06, k) + Vector((e * (.05 + .05 * j), -.30 * j, 0)), (s / 1.7 + e * .3, 1 - j)), rango(.25, S * .99, 5), [0, 1], 'fleco', (e, .2, 0), tono * .62)
        # Caballete: un rollo de paja que monta la cumbrera
        def caballete(u, q):
            lado = 1 if q >= 0 else -1
            a = abs(q)
            dientes = (.12 * azar(u * L * 2.9 + sem, lado * 3) + .05 * azar(u * L * 7, lado)) * (a > .99)
            p = sup(u, max(.0, .52 * a + dientes), .24 - .02 * a - (.12 if a > 1.05 else 0), lado)
            if a < .3:
                p.z *= a / .3
                p.y += .03
            return p, (u * L + .4, q * .55)
        self.rejilla(caballete, us, [-1.08, -1, -.6, -.28, 0, .28, .6, 1, 1.08], 'paja', (0, 1, 0), tono * .88)
        for e in (-1, 1):
            self.pieza([caballete(e, q)[0] for q in (-1, -.28, 0, .28, 1)], [([(0, 1, 2, 3, 4)], [[(q * .5, abs(q) * -.3) for q in (-1, -.28, 0, .28, 1)]])], 'paja', tono * .7, (e, 0, 0))
        if varas:
            n = max(2, round(2 * L / .82))
            for i in range(n + 1):
                x = -L * .97 + 2 * L * .97 * i / n
                for k in (-1, 1):
                    a, b = sup(x / L, .62 + self.az(-.05, .05), .27, k), sup(x / L, .02, .33, k)
                    d = (b - a).normalized()
                    q = Vector((self.az(-.07, .07) + k * .05, 0, 0))
                    self.tubo([a - q, b + d * self.az(.20, .34) + q], [.036, .026], 5, tono=.95)
            for k in (-1, 1):
                for s in (.34,):
                    self.tubo([sup(u, s, .28, k) for u in rango(-1.01, 1.01, max(4, nx // 5))], .028, 5, tono=1.0)

    # ---------- huecos ----------
    def ventana(self, x, y, z=0.0, w=.72, h=.86, postigos=True, encendida=True, fina=False):
        """Ventana mirando a +z, sobre la cara del muro."""
        with self.en(x, y, z):
            self.rejilla(lambda u, v: ((u * w / 2, v * h / 2, .03), (u * .5 + .5, v * .5 + .5)), [-1, 1], [-1, 1], 'ventana', (0, 0, 1), 1.0 if encendida else .10)
            for k in (-1, 1):
                self.viga((k * (w / 2 + .05), -h / 2 - .06, .07), (k * (w / 2 + .05), h / 2 + .06, .07), .12, .15, 1, chueca=0, fina=fina)
            self.viga((-w / 2 - .17, h / 2 + .09, .08), (w / 2 + .17, h / 2 + .09, .08), .14, .18, 1, chueca=0, fina=fina)
            self.viga((-w / 2 - .20, -h / 2 - .08, .10), (w / 2 + .20, -h / 2 - .08, .10), .12, .24, 1, chueca=0, fina=fina)
            self.tabla((0, 0, .06), (.045, h, .045))
            if postigos:
                for k in (-1, 1):
                    if self.az() < .82:
                        g = k * self.az(.12, .5)
                        with self.en(k * (w / 2 + .12), 0, .12, -g):
                            ww = w * .5
                            for i in range(3):
                                self.tabla((k * ww * (i + .5) / 3, self.az(-.012, .012), 0), (ww / 3 - .012, h + .06, .035), self.az(.8, 1.1))
                            for yy in (-.28, .28):
                                self.tabla((k * ww * .5, yy * h, .028), (ww * .94, .07, .025), .85)

    def puerta(self, x, z=0.0, alto=1.95, ancho=1.05, lado=1, argolla=True, escalon=True):
        with self.en(x, 0, z):
            n = 5
            for i in range(n):
                self.tabla(((i - (n - 1) / 2) * ancho / n, alto / 2 + .12, .05 + self.az(-.008, .008)), (ancho / n - .012, alto, .07), self.az(.72, .98))
            self.rejilla(lambda u, v: ((u * ancho / 2, .1 + v * alto, .015), (u, v)), [-1, 1], [0, 1], 'oscuro', (0, 0, 1))
            for k in (-1, 1):
                self.viga((k * (ancho / 2 + .10), -.05, .05), (k * (ancho / 2 + .10), alto + .16, .05), .20, .22, 2, chueca=.01)
            self.viga((-ancho / 2 - .34, alto + .25, .06), (ancho / 2 + .34, alto + .25, .06), .24, .25, 2)
            for y in (.5, 1.62):
                self.tabla((-.05 * lado, y, .10), (ancho * .84, .075, .018), material='hierro')
                for i in range(4):
                    self.bloque(((-.38 + i * .22) * ancho * lado, y, .115), (.035, .035, .02), 'hierro', liso=True)
            if argolla:
                self.tubo([(lado * ancho * .30 + math.sin(a) * .07, 1.05 + math.cos(a) * .07, .13) for a in rango(0, TAU, 10)], .012, 5, 'hierro', tapas=False)
            if escalon:
                self.bloque((0, .03, .42), (ancho + .5, .22, .62), rudo=.06)
                self.bloque((.06, -.09, .86), (ancho + .8, .18, .5), rudo=.07)

    # ---------- salida ----------
    def malla(self, nombre, celda):
        """Convierte la obra en objetos de Blender. celda=(x, y, lado): su lugar en el mapa de sombras. Devuelve [cuerpo, sin sombra]."""
        orden = sorted((i for i, c in enumerate(self.cartas) if not c[2]), key=lambda i: -min(self.cartas[i][:2]))
        px = 1 / 1024  # un pixel de la celda

        def acomodar(k):
            lugar, x, y, fila = {}, 8 * px, 2 * px, 0
            for i in orden:
                w, h = self.cartas[i][0] * k, self.cartas[i][1] * k
                gira = h > w
                if gira:
                    w, h = h, w
                w, h = w + 4 * px, h + 4 * px
                if x + w > 1 - 2 * px:
                    x, y, fila = 2 * px, y + fila, 0
                if w > 1 - 4 * px or y + h > 1 - 2 * px:
                    return None
                lugar[i] = (x + 2 * px, y + 2 * px, gira)
                x += w
                fila = max(fila, h)
            return lugar
        lo, hi = .002, .5
        for _ in range(14):
            k = (lo + hi) / 2
            if acomodar(k):
                lo = k
            else:
                hi = k
        lugar = acomodar(lo)
        self.densidad = lo * 1024
        cx, cy, lado = celda
        obs = []
        for grupo, es in (('', False), ('_ligero', True)):
            idx = [i for i, m in enumerate(self.mat) if (m in SIN_SOMBRA) == es]
            if not idx:
                continue
            usa = sorted({v for i in idx for v in self.caras[i]})
            nuevo = {v: j for j, v in enumerate(usa)}
            me = bpy.data.meshes.new(nombre + grupo)
            me.from_pydata([(p.x, -p.z, p.y) for p in (self.v[v] for v in usa)], [], [[nuevo[v] for v in self.caras[i]] for i in idx])
            nombres = sorted({self.mat[i] for i in idx})
            for m in nombres:
                me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
            me.polygons.foreach_set('material_index', [nombres.index(self.mat[i]) for i in idx])
            a, b = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='ao')
            col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            A, B, C = [], [], []
            for i in idx:
                A += [c for q in self.uv[i] for c in q]
                L = lugar.get(self.carta[i])
                for u, v in self.uv2[i]:
                    if L:
                        if L[2]:
                            u, v = v, u
                        B += [cx + (L[0] + u * lo) * lado, cy + (L[1] + v * lo) * lado]
                    else:
                        B += [.0008, .0008]
                C += [*self.color[i], 1.0] * len(self.caras[i])
            a.data.foreach_set('uv', A)
            b.data.foreach_set('uv', B)
            col.data.foreach_set('color', C)
            me.color_attributes.active_color = col
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(42))
            me.validate()
            ob = bpy.data.objects.new(nombre + grupo, me)
            bpy.context.scene.collection.objects.link(ob)
            obs.append(ob)
        return obs


class _Lugar:
    def __init__(self, o, M):
        self.o, self.M = o, M

    def __enter__(self):
        self.antes = self.o.M
        self.o.M = self.antes @ self.M

    def __exit__(self, *_):
        self.o.M = self.antes

