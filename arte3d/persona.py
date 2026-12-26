"""Un cuerpo humano modelado por código, con cabeza, manos, ropa y esqueleto. Mira hacia -Y y su izquierda es +X."""
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector
from comun import TAU, azar, mezcla, rango, suave, tramos
from taller import dos_huesos, giro

ABRE = math.radians(24)
D, O, F = Vector((math.sin(ABRE), 0, -math.cos(ABRE))), Vector((math.cos(ABRE), 0, math.sin(ABRE))), Vector((0, -1, 0))
OJOS = 1.628  # altura de los ojos
espejo = lambda v: Vector((-v.x, v.y, v.z))


def dientes(g, semilla, n=1.0):
    """Qué tanto se come el borde rasgado de una tela en el ángulo g; de 0 a 1."""
    if n < 0:  # orilla en ondas amplias; lo deshilachado lo ponen las hilachas
        return min(1, .50 * (.5 + .5 * math.sin(g * 3.3 * -n + semilla * 2.3)) + .85 * abs(azar(g * 2.4 * -n, semilla * 2.7)))
    a = abs((g * 2.9 * n + semilla * .37) % 1 - .5) * 2
    b = abs((g * 6.7 * n + semilla * .71) % 1 - .5) * 2
    return min(1, .46 * a ** 1.3 + .26 * b + .38 * abs(azar(g * 3.1 * n, semilla * 2.7)))


class Persona:
    def __init__(self, hombro=.175, cadera=.095, mandibula=1.0, barba=0.0, craneo=1.0):
        self.HOMBRO = Vector((hombro, .012, 1.42))
        self.CODO = self.HOMBRO + D * .27
        self.MUNECA = self.CODO + D * .245
        self.PUNO = self.MUNECA + D * .078 - O * .012
        self.CADERA, self.RODILLA, self.TOBILLO = Vector((cadera, 0, .90)), Vector((cadera + .010, -.012, .485)), Vector((cadera + .014, .022, .085))
        self.mandibula, self.barba, self.craneo = mandibula, barba, craneo
        self.extras = []  # huesos propios de cada quien: (nombre, base, punta, padre)
        self.sujeta = None  # función que coloca manos y utilería según la postura

    # ---------- pesos ----------
    def peso_torso(self, p):
        a, b = suave(1.0, 1.10, p.z), suave(1.13, 1.27, p.z)
        w = {'cadera': 1 - a, 'columna': a * (1 - b), 'pecho': a * b}
        lado = suave(self.HOMBRO.x * .72, self.HOMBRO.x * 1.15, abs(p.x)) * suave(1.20, 1.34, p.z) * .55
        if lado > 0:
            w = {k: v * (1 - lado) for k, v in w.items()}
            w['hombro.L' if p.x > 0 else 'hombro.R'] = lado
        return w

    def peso_ropa(self, p):
        """Arriba sigue al torso; de la cadera para abajo cuelga de las cadenas de tela."""
        baja = suave(1.02, .86, p.z)
        w = {k: v * (1 - baja) for k, v in self.peso_torso(p).items()}
        k = (math.atan2(p.x, -p.y) % TAU) / TAU * 8
        i, f = int(k) % 8, k - int(k)
        f = f * f * (3 - 2 * f)
        m, h = suave(.76, .52, p.z), suave(.44, .18, p.z)
        for j, q in ((i, 1 - f), ((i + 1) % 8, f)):
            w[f'tela{j}a'], w[f'tela{j}b'], w[f'tela{j}c'] = baja * (1 - m) * q, baja * m * (1 - h) * q, baja * m * h * q
        return w

    def peso_brazo(self, p):
        s = (Vector((abs(p.x), p.y, p.z)) - self.HOMBRO).dot(D)
        t, h = suave(.23, .31, s), suave(.06, -.02, s)
        return {'hombro.L': h * .7, 'pecho': h * .3, 'brazo.L': (1 - h) * (1 - t), 'antebrazo.L': (1 - h) * t}

    def peso_manga(self, p):
        """Como el brazo, pero lo ancho de la manga cuelga aparte."""
        q = Vector((abs(p.x), p.y, p.z)) - self.HOMBRO
        w, s = self.peso_brazo(p), q.dot(D)
        a = w.pop('antebrazo.L')
        t = suave(.20, .36, s)
        b = suave(.075, .165, q.y) * suave(.12, .30, s)
        w = {k: v * (1 - b) for k, v in w.items()}
        w.update({'antebrazo.L': a * (1 - t) * (1 - b), 'manga.L': a * t * (1 - b), 'caida.L': b})
        return w

    def brazo(self, s, g, r, aplanar=1.0):
        return self.HOMBRO + D * s + O * (math.cos(g) * r) + F * (math.sin(g) * r * aplanar)

    # ---------- cabeza ----------
    def perfil(self, X, Z, th):
        """Punto de la cara: X y Z en metros desde los ojos, th la dirección."""
        f = suave(.05, .75, math.cos(th))  # solo el frente lleva facciones
        ga = lambda x, sx, z, sz: math.exp(-((abs(X) - x) / sx) ** 2 - ((Z - z) / sz) ** 2)
        ancho_nariz = mezcla(.0065, .0115, suave(-.01, -.042, Z))
        nariz = .025 * suave(.014, -.040, Z) * suave(-.056, -.044, Z) * math.exp(-(X / ancho_nariz) ** 2)
        sale = nariz - .0105 * ga(.031, .015, -.001, .010) + .0045 * ga(.031, .010, -.001, .006) + .0055 * ga(.024, .022, .019, .008) + .0050 * ga(.046, .015, -.026, .014)
        sale += .0062 * ga(0, .019, -.066, .0055) - .0030 * ga(0, .022, -.0715, .0022) + .0058 * ga(0, .016, -.077, .0048) - .0040 * ga(0, .02, -.086, .005) + .0085 * self.mandibula * ga(0, .016, -.100, .012)
        return sale * f

    def cara(self, th, Z):
        e = max(-1, min(1, (Z - .005) / .115))
        c = math.sqrt(max(0, 1 - e * e))
        c = c ** (.8 if Z < 0 else self.craneo)
        w = tramos(-Z, [(-.12, 1.0), (.02, 1.0), (.06, .90), (.090, .72 * self.mandibula), (.112, .60)])
        X = .0735 * math.sin(th) * c * w
        co = math.cos(th)
        y = -co * c * (.090 if co > 0 else .100) * (mezcla(1, .96, abs(math.sin(th))))
        y += -.034 * suave(-.03, -.105, Z) * (1 if co > 0 else .25)
        y -= self.perfil(X, Z, th)
        p = Vector((X, y, OJOS + Z))
        if self.barba:
            m = suave(-.050, -.072, Z - .035 * suave(.02, .055, abs(X))) * suave(-.15, .25, co) * (1 - .8 * math.exp(-(X / .02) ** 2 - ((Z + .070) / .012) ** 2))
            p += Vector((math.sin(th) * .4, -co * .9, -.9 * suave(-.075, -.11, Z))) * m * self.barba * (1 + .3 * azar(X * 90, Z * 90))
        return p

    def cabeza(self, c, M, marcas, detras=True, reflejar=0, caja=200.0, piel='piel', orejas=False):
        """marcas: punto de la cara (X, Z) -> píxel del recorte. reflejar: lado que se ve en la ilustración (+1 izquierda, -1 derecha); el otro lo copia."""
        medios = [0, .07, .14, .22, .30, .38, .47, .57, .68, .80, .95, 1.15, 1.4, 1.7] + ([2.1, 2.6] if detras else [])
        ths = [-t for t in reversed(medios[1:])] + medios
        Zs = [-.1098, -.107, -.101, -.094, -.087, -.081, -.0765, -.0715, -.067, -.061, -.0555, -.050, -.045, -.039, -.032, -.024, -.016, -.008, -.002, .004, .011, .019, .029, .042, .056, .071, .086, .1, .111, .1185, .1199]

        def th_de(X, Z):
            return min(rango(0, 1.5, 300), key=lambda t: abs(self.cara(t, Z).x - abs(X))) * (1 if X >= 0 else -1)
        P3 = [self.cara(m[2] if len(m) > 2 else th_de(m[0], m[1]), m[1]) for m in marcas]
        A = np.array([[p.x, p.y, p.z - OJOS, 1] for p in P3])
        B = np.array(list(marcas.values()), float)
        R, *_ = np.linalg.lstsq(np.vstack([A, np.eye(4) * .01]), np.vstack([B, np.zeros((4, 2))]), rcond=None)
        resto = B - A @ R

        def foto(p):
            x = abs(p.x) * reflejar if reflejar else p.x
            q = np.array([x, p.y, p.z - OJOS, 1])
            d = np.exp(-((A[:, :3] - q[:3]) ** 2).sum(1) / .022 ** 2)
            w = q @ R + (d[:, None] * resto).sum(0) / (d.sum() + .25)
            return w[0] / caja, 1 - w[1] / caja
        if detras:
            ths = ths + [ths[0] + TAU]
        c.superficie('rostro', lambda th, Z: ((p := self.cara(th, Z)), foto(p)), ths, Zs, M['rostro'], 'cabeza', angulo=80)
        cuello = [(1.44, .066, .064, .012), (1.48, .056, .058, .012), (1.52, .053, .056, .010), (1.565, .055, .056, .004)]
        self.anillo(c, 'cuello', cuello, M[piel], lambda p: {'pecho': 1 - suave(1.46, 1.55, p.z), 'cabeza': suave(1.46, 1.55, p.z)}, 16)
        if orejas:
            def oreja(u, t):
                a, r = u * TAU, t
                q = Vector((0, math.cos(a) * .0145 * r, math.sin(a) * .027 * r + .005 * r * math.cos(a)))
                p = Vector((.068 + .011 * r * r - .005 * math.sin(t * 3) + .30 * q.y, .008, OJOS - .020)) + q
                return p, foto(p)
            c.superficie('oreja', oreja, rango(0, 1, 12), [0, .35, .7, .9, 1.0], M['rostro'], 'cabeza', cu=True, espejo=True, grosor=.004)

    # ---------- telas ----------
    def anillo(self, c, nombre, perfil, material, pesos, lados=28, pliegue=0.0, ondas=9, exp=2.2, **k):
        """Superficie cerrada alrededor del cuerpo. perfil: (z, radio x, radio y, corrimiento y)."""
        medio = sum(p[1] + p[2] for p in perfil) / len(perfil) / 2

        def fn(u, i):
            z, rx, ry, dy = perfil[i]
            g = u * TAU
            s, co = math.sin(g), math.cos(g)
            q = (abs(s) ** exp + abs(co) ** exp) ** (-1 / exp)
            n = pliegue * (.6 * math.sin(g * ondas + z * 9) + azar(s * 3 + 4, co * 3, z * 3))
            return Vector((s * q * (rx + n), -co * q * (ry + n) + dy, z)), (g * medio, z + 5)
        return c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, pesos, cu=True, **k)

    def paño(self, c, nombre, perfil, g0, g1, material, pesos, columnas=22, filas=7, roto=.18, semilla=1, ondas=8, onda=.02, saca=0.0, viento=(0, 0), recto=.45, alza=0.0, caida=0.0, flecos=0, hilacha=.035, diente=1.0, **k):
        """Tela que cuelga alrededor del cuerpo entre los ángulos g0 y g1, con orilla rasgada y pliegues que crecen hacia abajo."""
        zs = [p[0] for p in perfil]
        largo = abs(zs[0] - zs[-1])

        def en(q):
            x = q * (len(perfil) - 1)
            i = min(int(x), len(perfil) - 2)
            return [mezcla(a, b, x - i) for a, b in zip(perfil[i], perfil[i + 1])]

        def fn(g, t):
            q = t * (1 - roto * dientes(g, semilla, diente) * suave(recto, 1, t)) * (1 - caida * (.5 + .5 * math.sin(g * 2.5 + semilla * 2.1)) * t) * (1 - alza * math.exp(-(math.sin(g / 2) / .30) ** 2) * t)
            z, rx, ry, dy = en(q)
            s, co = math.sin(g), math.cos(g)
            n = saca + onda * q ** .8 * (.62 * math.sin(g * ondas + semilla * 1.7 + 1.2 * q) + .38 * math.sin(g * ondas * 2.1 + semilla) + .5 * azar(g * 2, q * 3, semilla))
            return Vector((s * (rx + n) + viento[0] * q * q, -co * (ry + n) + dy + viento[1] * q * q, z)), (g * .22 + semilla * .31, (1 - t) * largo)
        self.sobre_tela = fn  # para poner adornos encima
        if flecos:
            gs = rango(g0, g1, columnas)
            c.fleco('fleco', [fn(g, 1)[0] for g in gs], [fn(g, 1)[0] - fn(g, .93)[0] for g in gs], material, pesos, flecos, hilacha, semilla)
        return c.superficie(nombre, fn, rango(g0, g1, columnas), rango(0, 1, filas), material, pesos, angulo=75, mira='eje', **k)

    def estandarte(self, c, nombre, perfil, centro, ancho, largo, material, pesos, filas=16, columnas=8, roto=.10, semilla=1, onda=.006, saca=0.0, pico=0.0, sesgo=0.0, flecos=26, hilacha=.03, **k):
        """Tela angosta de ancho parejo que cuelga sobre la ropa; centro es su ángulo. Sus medidas locales son metros desde el centro y metros desde arriba."""
        zs = [p[0] for p in perfil]

        def fn(u, t):
            d = t * largo * (1 - roto * dientes(u * 2.2, semilla, -1.0) * suave(.5, 1, t) - (pico * abs(u) * 2 + abs(sesgo) * (.5 - u * (1 if sesgo > 0 else -1))) * suave(.75, 1, t))
            z = zs[0] - d
            i = max(0, min(len(zs) - 2, next((j for j in range(len(zs) - 1) if z >= zs[j + 1]), len(zs) - 2)))
            x = (zs[i] - z) / (zs[i] - zs[i + 1])
            rx, ry, dy = (mezcla(a, b, x) for a, b in zip(perfil[i][1:], perfil[i + 1][1:]))
            g = centro + u * ancho / math.hypot(rx * math.cos(centro), ry * math.sin(centro))
            n = saca + onda * suave(0, .5, t) * (math.sin(u * 6.5 + semilla) + .7 * math.sin(u * 13 + d * 7 + semilla * 2))
            return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n) + dy, z)), (u * ancho, d)
        us = rango(-.5, .5, columnas)
        self.sobre_tela = fn
        if flecos:
            c.fleco('fleco', [fn(u, 1)[0] for u in us], [fn(u, 1)[0] - fn(u, .95)[0] for u in us], material, pesos, flecos, hilacha, semilla)
        return c.superficie(nombre, fn, us, rango(0, 1, filas), material, pesos, angulo=75, mira='eje', **k)

    def capucha(self, c, nombre, filas, material, pesos, columnas=26, pico=None, roto=0.0, semilla=3, onda=.004, grosor=.006, cae=0.0):
        """Tela sobre la cabeza, abierta al frente. filas: (z, radio x, radio y, corrimiento y, abertura en radianes)."""
        def fn(u, i):
            z, rx, ry, dy, a = filas[i]
            g = a + u * (TAU - 2 * a)
            s, co = math.sin(g), math.cos(g)
            ult = i == len(filas) - 1
            n = onda * (math.sin(g * 11 + z * 40) + 1.5 * azar(g * 2, z * 14, semilla)) * suave(.02, .08, rx)
            p = Vector((s * (rx + n), -co * (ry + n) + dy, z + (roto * dientes(g, semilla) if ult else 0)))
            p.z -= cae * max(0, p.y) * suave(1.56, 1.74, z)
            if pico:
                d = (p - Vector(pico[0])).length
                p += Vector(pico[1]) * math.exp(-(d / pico[2]) ** 2)
            return p, (g * .13, z)
        return c.superficie(nombre, fn, rango(0, 1, columnas), list(range(len(filas))), material, pesos, grosor=grosor, solo_borde=False if grosor else True, mira='eje', angulo=75)

    def bufanda(self, c, nombre, vueltas, material, pesos='pecho'):
        """Vueltas de tela al cuello: (z, radio, grueso, corrimiento y, inclinación, giro)."""
        for k, (z, r, gr, dy, inc, gi) in enumerate(vueltas):
            pts, rad = [], []
            for a in rango(math.pi, math.pi + TAU, 22):
                pts.append(Vector((math.sin(a) * r, -math.cos(a) * r * .94 + dy, z - inc * math.cos(a - gi) + .006 * math.sin(a * 3 + k))))
                rad.append(gr * (1 + .22 * math.sin(a * 2 + k * 2) + .12 * math.sin(a * 5 + k)))
            c.tubo(f'{nombre}{k}', pts, rad, material, pesos, 9, angulo=80)

    def manga(self, c, nombre, perfil, material, lados=16, roto=0.0, semilla=5, onda=.004, pesos=None, espejo=True, **k):
        """Manga: (distancia desde el hombro, radio, cuánto cuelga)."""
        fin = perfil[-1][0]

        def fn(u, i):
            s, r, cae = perfil[i]
            g = u * TAU
            atras = max(0, -math.sin(g))  # lo que queda abajo al levantar el antebrazo
            r2 = r + onda * math.sin(g * 5 + s * 40) + onda * azar(g * 2, s * 20, semilla)
            sube = roto * dientes(g, semilla, .8) if i == len(perfil) - 1 else 0
            return self.brazo(s - sube + cae * .55 * atras, g, r2) - F * (cae * atras), (g * .06 + semilla, fin - s)
        return c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, pesos or self.peso_brazo, cu=True, espejo=espejo, angulo=75, **k)

    # ---------- manos y pies ----------
    def mano(self, c, material, lado, abierta=False, k=.86, curva=.16):
        antes = len(c.piezas)
        S, MU, PU = self.HOMBRO, self.MUNECA, self.PUNO
        filas = [(-.012, .024, .027, .000), (.010, .025, .032, .003), (.045, .025, .040, .005), (.074, .021, .041, .003), (.086, .010, .036, 0)]

        def palma(u, i):
            s, a, b, o = filas[i]
            g = u * TAU
            q = (abs(math.cos(g)) ** 2.7 + abs(math.sin(g)) ** 2.7) ** (-1 / 2.7)
            return MU + D * s * 1.02 + O * (o + math.cos(g) * q * a * k) + F * math.sin(g) * q * b * k, (g * .04, s)
        c.superficie('palma', palma, rango(0, 1, 12), list(range(5)), material, 'mano.L', cu=True)
        for j, (f, r, l) in enumerate([(-.029, .0082, .8), (-.0098, .0092, .96), (.0098, .0094, 1.0), (.029, .0088, .92)]):
            if abierta:
                p, a, pts = MU + D * .076 + F * f * k, .06 + .5 * (1 - l), []
                for t in range(6):
                    pts.append(p.copy())
                    a += curva
                    p += (D * math.cos(a) - O * math.sin(a) + F * f * 1.6) * .0165 * l
            else:
                pts = [PU + F * f * k + (O * math.cos(a) + D * math.sin(a)) * .029 for a in rango(.35, 3.9, 6)]
            c.tubo(f'dedo{j}', pts, [r * 1.05, r * 1.12, r, r * 1.03, r * .92, r * .8, r * .4][:len(pts)], material, 'mano.L', 6)
        if abierta:
            pul = [MU + D * a + F * f - O * o for a, f, o in ((.018, .026, .006), (.045, .044, .016), (.068, .054, .020), (.086, .057, .020))]
        else:
            pul = [PU + F * f * k + O * a + D * b for f, a, b in ((.026, .004, -.044), (.044, -.013, -.032), (.047, -.030, -.012), (.040, -.036, .008))]
        c.tubo('pulgar', pul, [.0115, .0112, .0100, .006], material, 'mano.L', 6)
        if lado == 'R':
            nuevas = c.piezas[antes:]
            for o in nuevas:
                c.piezas.append(c._espejo(o))
                c.piezas.remove(o)
                bpy.data.objects.remove(o)

    def pierna(self, c, nombre, perfil, material, pesos, lados=14, onda=0.0, **k):
        def fn(u, i):
            z, r = perfil[i][:2]
            dy = perfil[i][2] if len(perfil[i]) > 2 else 0
            t = (z - self.TOBILLO.z) / (self.RODILLA.z - self.TOBILLO.z)
            ce = self.TOBILLO.lerp(self.RODILLA, t) if z < self.RODILLA.z else self.RODILLA.lerp(self.CADERA, (z - self.RODILLA.z) / (self.CADERA.z - self.RODILLA.z))
            g = u * TAU
            r += onda * (math.sin(g * 3 + z * 60) + azar(g, z * 25))
            return ce + Vector((math.sin(g) * r, -math.cos(g) * r * 1.06 + dy, 0)), (g * .07, z)
        return c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, pesos, cu=True, espejo=True, angulo=60, **k)

    def bota(self, c, material, suela, ancho=1.0):
        pie = [(-.072, .004, .030), (-.068, .026, .060), (-.045, .034, .098), (-.010, .037, .112), (.030, .038, .100), (.070, .041, .078), (.110, .043, .062), (.150, .040, .050), (.180, .030, .038), (.194, .014, .024), (.198, .002, .012)]
        T = self.TOBILLO

        def fn(u, i):
            a, w, h = pie[i]
            g = mezcla(-1.95, 1.95, u)
            x, z = math.sin(g), math.cos(g)
            q = (abs(x) ** 2.3 + abs(z) ** 2.3) ** (-1 / 2.3)
            return Vector((T.x + x * q * w * ancho + a * .07, T.y - a, max(.004, (z * q * .72 + .28) * h))), (g * .045, a)
        c.superficie('pie', fn, rango(0, 1, 12), list(range(len(pie))), material, 'pie.L', espejo=True, angulo=50)
        c.superficie('suela', lambda u, i: (Vector((T.x + u * pie[i][1] * ancho * 1.05 + pie[i][0] * .07, T.y - pie[i][0] * 1.01, .003)), (u * .05, pie[i][0])), [-1, 1], list(range(len(pie))), suela, 'pie.L', espejo=True, mira=None)

    # ---------- adornos ----------
    def cinturon(self, c, nombre, z, rx, ry, alto, material, pesos='cadera', cae=0.0, lado=0.0, dy=0.0, hebilla=None, metal=None, grueso=.006):
        sec = [(-.5, 0), (-.5, 1), (.5, 1), (.5, 0)]

        def fn(u, k):
            g = u * TAU
            a, b = sec[k]
            return Vector((math.sin(g) * (rx + b * grueso), -math.cos(g) * (ry + b * grueso) + dy, z + a * alto - cae * (.5 + .5 * math.cos(g - lado)))), (g * rx, a * alto + 5)
        c.superficie(nombre, fn, rango(0, 1, 28), [0, 1, 2, 3], material, pesos, cu=True, mira='eje')
        if hebilla is not None:
            p, n, l = fn(hebilla / TAU, 1)[0].lerp(fn(hebilla / TAU, 2)[0], .5), Vector((math.sin(hebilla), -math.cos(hebilla), 0)), Vector((math.cos(hebilla), math.sin(hebilla), 0))
            an, al = alto * 1.0, alto * 1.35
            for a, b, w, h in ((-.5, 0, .005, al), (.5, 0, .005, al), (0, .5, an, .005), (0, -.5, an, .005), (0, 0, .004, al)):
                c.caja('hebilla', p + l * a * an + Vector((0, 0, b * al)) + n * .004, (l, (0, 0, 1), n), (w, h, .006), metal, pesos)

    def sello(self, c, M, p, n, pesos, r=.021, largo=.10, ancho=.034, tela=None):
        """Sello de lacre con tira de pergamino rasgada. tela=(ángulo, altura, largo del paño) hace que la tira siga la tela."""
        p, n = Vector(p), Vector(n).normalized()
        l = Vector((0, 0, 1)).cross(n).normalized()
        c.torno('sello', [(.001, .006), (r * .5, .006), (r * .56, .009), (r * .86, .008), (r, .004), (r * .97, -.002), (.001, -.003)], p + n * .004, n, M['lacre'], pesos, 14)
        if tela:
            g, t0, alto = tela
            c.superficie('cinta', lambda u, t: (self.en_tela(g + u * ancho / .16, t0 + (.012 + t * largo - (.020 * abs(math.sin(u * 9)) if t == 1 else 0)) / alto, .007)[0], (u * ancho, t * largo)), rango(-.5, .5, 4), rango(0, 1, 5), M['pergamino'], pesos, mira='eje')
            return
        c.superficie('cinta', lambda u, t: (p + l * (u * ancho * (1 - .1 * t) + .004 * math.sin(t * 5)) + n * (.005 + .022 * t + .004 * math.sin(t * 6 + u)) - Vector((0, 0, .010 + t * largo - (.020 * abs(math.sin(u * 9)) if t == 1 else 0))), (u * ancho, t * largo)), rango(-.5, .5, 4), rango(0, 1, 4), M['pergamino'], pesos, mira='eje')

    def en_tela(self, g, t, saca=.004):
        """Punto y dirección hacia afuera sobre el último paño hecho."""
        f = self.sobre_tela
        p = f(g, t)[0]
        n = (f(g + .03, t)[0] - f(g - .03, t)[0]).cross(f(g, min(1, t + .03))[0] - f(g, t - .03)[0]).normalized()
        if n.x * p.x + n.y * p.y < 0:
            n = -n
        return p + n * saca, n

    # ---------- esqueleto ----------
    def huesos(self):
        B = [('cadera', Vector((0, 0, .95)), Vector((0, 0, 1.04)), None), ('columna', Vector((0, 0, 1.05)), Vector((0, 0, 1.19)), 'cadera'), ('pecho', Vector((0, 0, 1.20)), Vector((0, .01, 1.48)), 'columna'), ('cabeza', Vector((0, .01, 1.50)), Vector((0, .01, 1.76)), 'pecho')]
        for l, m in (('.L', lambda v: v), ('.R', espejo)):
            B += [('hombro' + l, m(self.HOMBRO), m(self.HOMBRO + O * .1), 'pecho'), ('brazo' + l, m(self.HOMBRO), m(self.CODO), 'pecho'), ('antebrazo' + l, m(self.CODO), m(self.MUNECA), 'brazo' + l), ('mano' + l, m(self.MUNECA), m(self.MUNECA + D * .09), 'antebrazo' + l), ('manga' + l, m(self.CODO), m(self.MUNECA), 'antebrazo' + l), ('caida' + l, m(self.CODO + D * .10), m(self.CODO + D * .10 - F * .12), 'manga' + l)]
            B += [('muslo' + l, m(self.CADERA), m(self.RODILLA), 'cadera'), ('pierna' + l, m(self.RODILLA), m(self.TOBILLO), 'muslo' + l), ('pie' + l, m(self.TOBILLO), m(self.TOBILLO + Vector((0, -.18, -.05))), 'pierna' + l)]
        for i in range(8):
            n = Vector((math.sin(i * TAU / 8), -math.cos(i * TAU / 8), 0))
            q = [Vector((n.x * r, n.y * r * .85, z)) for r, z in ((.17, .97), (.21, .64), (.25, .31), (.28, .02))]
            B += [(f'tela{i}a', q[0], q[1], 'cadera'), (f'tela{i}b', q[1], q[2], f'tela{i}a'), (f'tela{i}c', q[2], q[3], f'tela{i}b')]
        return B + self.extras

    def en_mano(self, lado, pos, agarre, dedos):
        """Movimiento de la mano para que su puño quede en pos, con el agarre y los dedos en esas direcciones."""
        d = D if lado == 'L' else espejo(D)
        pu = self.PUNO if lado == 'L' else espejo(self.PUNO)
        a, b = Vector(agarre).normalized(), Vector(dedos)
        b = (b - a * b.dot(a)).normalized()
        R = Matrix((a.cross(b), a, b)).transposed() @ Matrix((F.cross(d), F, d))
        return Matrix.Translation(Vector(pos)) @ R.to_4x4() @ Matrix.Translation(-pu)

    def pose(self, p):
        """Convierte una descripción corta de la postura en el movimiento de cada hueso."""
        M, g = {}, p.get
        b0, b1, b2, nuca = Vector((0, 0, .95)), Vector((0, 0, 1.05)), Vector((0, 0, 1.20)), Vector((0, .01, 1.50))
        M['cadera'] = Matrix.Translation(Vector(g('cadera', (0, 0, 0)))) @ giro((0, 0, 1), g('yaw', 0), b0) @ giro((1, 0, 0), g('inclina', 0) * .3, b0) @ giro((0, 1, 0), g('ladea', 0), b0)
        M['columna'] = M['cadera'] @ giro((0, 0, 1), g('torso', 0) * .45, b1) @ giro((1, 0, 0), g('inclina', 0) * .3, b1) @ giro((0, 1, 0), -g('ladea', 0) * .6, b1)
        M['pecho'] = M['columna'] @ giro((0, 0, 1), g('torso', 0) * .55, b2) @ giro((1, 0, 0), g('inclina', 0) * .4 - g('respira', 0), b2) @ giro((0, 1, 0), -g('ladea', 0) * .6, b2)
        M['cabeza'] = M['pecho'] @ giro((0, 0, 1), g('cabeza', 0), nuca) @ giro((1, 0, 0), g('mira', 0), nuca) @ giro((0, 1, 0), g('ladeo', 0), nuca)
        rodillas = {}
        for l, m, s, (meta, paso, abre) in (('.L', lambda v: v, 1, p['pie_i']), ('.R', espejo, -1, p['pie_d'])):
            M['muslo' + l], M['pierna' + l] = dos_huesos(M['cadera'], m(self.CADERA), m(self.RODILLA), m(self.TOBILLO), Vector(meta), (s * (math.sin(math.radians(abre)) + .10), -1, 0), (0, -1, 0))
            t = m(self.TOBILLO)
            M['pie' + l] = Matrix.Translation(M['pierna' + l] @ t) @ Matrix.Rotation(math.radians(s * abre), 4, 'Z') @ Matrix.Rotation(math.radians(paso), 4, 'X') @ Matrix.Translation(-t)
            rodillas[s] = (M['muslo' + l] @ m(self.RODILLA)) - (M['cadera'] @ m(self.CADERA))
        manos = self.sujeta(p, M)  # {'L': movimiento, 'R': movimiento}, en el espacio del personaje
        for l, m, s in (('L', lambda v: v, 1), ('R', espejo, -1)):
            h, co, mu = m(self.HOMBRO), m(self.CODO), m(self.MUNECA)
            polo = M['pecho'].to_3x3() @ Vector(g('codo_' + l, (s * .55, .55, -.6)))
            M['brazo.' + l], M['antebrazo.' + l] = dos_huesos(M['pecho'], h, co, mu, manos[l] @ mu, polo, (0, 1, 0))
            M['mano.' + l] = Matrix.Translation(M['antebrazo.' + l] @ mu) @ manos[l].to_3x3().to_4x4() @ Matrix.Translation(-mu)
            # La manga gira alrededor del antebrazo para que lo ancho quede hacia abajo, y su punta cae a plomo
            A, abajo = M['antebrazo.' + l], Vector((0, 0, -1))
            d, atras = A.to_3x3() @ m(D), A.to_3x3() @ (-F)
            plomo = abajo - d * abajo.dot(d)
            ang = math.atan2(d.dot(atras.cross(plomo)), atras.dot(plomo)) * suave(.15, .60, plomo.length)
            M['manga.' + l] = Matrix.Translation(A @ mu) @ Matrix.Rotation(ang, 4, d) @ Matrix.Translation(-(A @ mu)) @ A
            q = M['manga.' + l] @ m(self.CODO + D * .10)
            v = M['manga.' + l].to_3x3() @ m(D * .45 - F * .9)
            cae = Matrix().to_quaternion().slerp(v.rotation_difference(abajo), .8).to_matrix().to_4x4()
            M['caida.' + l] = Matrix.Translation(q) @ cae @ Matrix.Translation(-q) @ M['manga.' + l]
            rel = (M['pecho'].to_3x3().transposed() @ M['brazo.' + l].to_3x3()).to_quaternion()
            M['hombro.' + l] = M['pecho'] @ Matrix.Translation(h) @ Matrix().to_quaternion().slerp(rel, .40).to_matrix().to_4x4() @ Matrix.Translation(-h)
        # La tela se abre donde empuja cada muslo, ondea con el viento y se queda atrás al caminar
        t, viento = g('t', 0) * TAU, g('viento', 1.0)
        for i in range(8):
            a = i * TAU / 8
            n = Vector((math.sin(a), -math.cos(a), 0))
            empuje = max([0] + [suave(-.75, .35, n.x * s) * max(0, h.x * n.x + h.y * n.y) for s, h in rodillas.items()])
            r0 = math.degrees(math.atan2(empuje, .41)) * .92 + viento * (1.8 * math.sin(t - a) + .8)
            r1 = -r0 * .35 + viento * (3.2 * math.sin(t - a - 1.0) + .8) + g('arrastre', 0) * n.y * .5
            r2 = -r0 * .20 + viento * (4.2 * math.sin(t - a - 2.0) + .5) + g('arrastre', 0) * n.y * .6
            eje = Vector((0, 0, -1)).cross(n)
            w = [Vector((n.x * r, n.y * r * .85, z)) for r, z in ((.17, .97), (.21, .64), (.25, .31))]
            M[f'tela{i}a'] = M['cadera'] @ giro(eje, r0, w[0])
            M[f'tela{i}b'] = M[f'tela{i}a'] @ giro(eje, r1, w[1])
            M[f'tela{i}c'] = M[f'tela{i}b'] @ giro(eje, r2, w[2])
        return M

    def paso(self, f, s, largo, x=None, sube=.09, abre=6):
        """Trayectoria de un pie al caminar; f es la fase de 0 a 1."""
        f %= 1.0
        x = s * (x or self.TOBILLO.x * .92)
        if f < .58:
            q = f / .58
            talon = suave(.62, 1.0, q)
            return (x, -largo * .56 + largo * 1.16 * q, .087 + .075 * talon), -18 * suave(.16, 0, q) + 36 * talon, abre
        q = (f - .58) / .42
        e = q * q * (3 - 2 * q)
        return (x, largo * .60 - largo * 1.16 * e, .087 + .075 * (1 - q) ** 2 + sube * math.sin(math.pi * q)), 36 * (1 - suave(0, .55, q)) - 18 * suave(.55, 1, q), abre


def claves(C, k, dura, base, facil=None):
    """Mezcla posturas clave: C es una lista de (segundo, cambios sobre la postura base)."""
    s = k * dura
    i = min(len(C) - 2, max(j for j, c in enumerate(C) if c[0] <= s + 1e-6))
    t = (s - C[i][0]) / (C[i + 1][0] - C[i][0])
    t = (facil or {}).get(i, lambda x: x * x * (3 - 2 * x))(t)
    A, B = {**base, **C[i][1]}, {**base, **C[i + 1][1]}

    def mix(a, b):
        return tuple(mix(x, y) for x, y in zip(a, b)) if isinstance(a, tuple) else mezcla(a, b, t)
    return {c: mix(A[c], B.get(c, A[c])) for c in A}
