"""Facciones, cabello y capucha de la Ballestera. Medidas de la cara en milímetros."""

import math
from mathutils import Vector
from comun import Mat, TAU, azar, mezcla, rango, suave
import materiales as m


def pigmentos(M):
    mat = Mat('tez')
    grano = mat.ruido(mat.pos, 183, 4, 0.6)
    v = mat.mat('ADD', mat.ejes(mat.loc)[0], mat.mat('MULTIPLY', mat.mat('SUBTRACT', grano, 0.5), 0.056))
    M.agrega('tez', mat, mat.color((0.098, 0.039, 0.025), (0.59, 0.315, 0.193), v), 0.61, 0, grano, 0.0004, bisel=0)
    m.liso(M, 'piel', (0.165, 0.067, 0.035), (0.395, 0.19, 0.102), 0.55, alto=0.0006)
    m.liso(M, 'marfil', (0.35, 0.252, 0.162), (0.77, 0.626, 0.39), 0.38, alto=0)
    m.liso(M, 'azabache', (0.003, 0.001, 0.002), (0.018, 0.009, 0.005), 0.47, alto=0)
    m.liso(M, 'labio', (0.126, 0.032, 0.020), (0.35, 0.102, 0.068), 0.49, alto=0.0002)
    m.liso(M, 'iris', (0.044, 0.017, 0.009), (0.172, 0.09, 0.035), 0.3, alto=0)
    m.pelo(M, a=(0.004, 0.003, 0.004), b=(0.043, 0.029, 0.025))


def punto(x, y, z):
    return Vector((x * 0.001, y * 0.001, 1.636 + z * 0.001))


def rostro(c, M):
    # Cortes por mentón, mandíbula, arco cigomático, sien y coronilla.
    cortes = [
        (-96, 3, 66, -54),
        (-93, 18, 83, -30),
        (-88, 31, 89, -9),
        (-80, 41, 90, 18),
        (-66, 50, 90, 46),
        (-55, 56, 91, 60),
        (-39, 62, 89, 77),
        (-20, 68, 88, 91),
        (-9, 69, 87, 98),
        (6, 69, 86, 100),
        (19, 70, 89, 102),
        (41, 72, 86, 101),
        (65, 66, 74, 90),
        (84, 54, 57, 71),
        (99, 32, 31, 44),
        (106, 0.4, -6, 7),
    ]

    def perfil(z, k):
        for a, b in zip(cortes, cortes[1:]):
            if z <= b[0]:
                return mezcla(a[k], b[k], (z - a[0]) / (b[0] - a[0]))
        return cortes[-1][k]

    def cara(a, z):
        x = math.sin(a) * perfil(z, 1)
        u, co = abs(x), math.cos(a)
        y = mezcla(-perfil(z, 2), perfil(z, 3), (1 - co) / 2)

        def forma(cx, cz, w, h):
            return math.exp(-(((u - cx) / w) ** 2) - ((z - cz) / h) ** 2)

        orbita = forma(31, 1, 20, 13)
        arco = forma(31, 14 + 3 * math.sin((u - 20) / 12), 25, 7)
        pomulo = forma(41, -21 + (u - 42) * 0.34, 20, 14)
        sien = forma(61, 8, 12, 24)
        luz = forma(0, -21, 8, 23)
        volumen = -6 * orbita + 5 * arco + 7 * pomulo - 3 * sien - 2 * forma(44, -49, 15, 16)
        volumen += 16 * luz + 14 * forma(0, -34, 10, 8) + 9 * forma(10, -37, 6, 5)
        volumen += 5 * forma(0, -41, 6, 5) + 4 * forma(0, -55, 21, 10) + 3 * forma(0, -85, 18, 9)
        f = suave(0.0, 0.6, co)
        valor = 0.53 + f * (
            0.23 * pomulo
            - 0.35 * orbita
            + 0.16 * arco
            - 0.09 * sien
            + 0.26 * luz
            - 0.24 * forma(8, -42, 14, 4)
            - 0.18 * forma(0, -70, 19, 5)
            - 0.27 * suave(29, 61, z)
        )
        return punto(x, y - f * volumen, z), (valor, z * 0.001)

    angulos = rango(0, 1.17, 25) + rango(1.17, math.pi, 13)[1:]
    alturas = sorted({q[0] for q in cortes} | set(range(-86, 31, 4)))
    c.superficie('rostro', cara, [-a for a in angulos[:0:-1]] + angulos, alturas, M['tez'], 'cabeza', cu=True, angulo=84)

    def sobre(x, z, sale=0):
        p = cara(math.asin(x / perfil(z, 1)), z)[0]
        return punto(x, p.y * 1000 - sale, z)

    def curva(nombre, puntos, radios, material):
        c.tubo(nombre, [sobre(*p) for p in puntos], [r * 0.001 for r in radios], M[material], 'cabeza', 7, espejo=True, angulo=83)

    # La comisura exterior sube hacia la sien.
    def ojo(u, v):
        x = 30.5 + u * 14.5
        h = (1 - u * u) ** 0.78
        z = 1.9 * u + 0.5 + h * (-3.7 + v * 9.1)
        return sobre(x, z, 1.6 + h * (2.4 + 1.2 * math.sin(math.pi * v))), (u, v)

    c.superficie('ojo', ojo, rango(-1, 1, 12), rango(0, 1, 5), M['marfil'], 'cabeza', espejo=True, mira='eje', angulo=80)
    for v in (0, 1):
        pts = [ojo(u, v)[0] for u in rango(-1, 1, 12)]
        c.tubo(
            'párpado',
            pts,
            [0.0007 + 0.00085 * math.sin(math.pi * i / 12) for i in range(13)],
            M['azabache' if v else 'piel'],
            'cabeza',
            6,
            espejo=True,
            angulo=82,
        )
    for lado in (-1, 1):
        x = 30.5 + 1.8 * lado
        centro = sobre(x, 1.5, 5.65)
        centro.x *= lado
        n = Vector((0.35 * lado, -1, 0.06)).normalized()
        c.torno('iris', [(0.0057, -0.002), (0.0053, 0), (0.0029, 0.0008), (0.0001, 0.0008)], centro, n, M['iris'], 'cabeza', 16)
        c.torno('pupila', [(0.0031, 0), (0.002, 0.0006), (0.0001, 0.0007)], centro + n * 0.0009, n, M['azabache'], 'cabeza', 12)
        c.torno('reflejo', [(0.0012, 0), (0.0001, 0.0004)], centro + n * 0.0017 + Vector((-0.00095, 0, 0.00125)), n, M['marfil'], 'cabeza', 7)
    curva(
        'ceja',
        [(9, 10, 0.6), (15, 11, 1.6), (25, 15, 2), (36, 19, 2), (43, 17, 2), (51, 12, 1.8), (55, 9, 0)],
        [0.6, 2.1, 2.7, 2.9, 2.1, 1.3, 0.25],
        'azabache',
    )
    curva('aleta', [(4, -41, 0.6), (7, -40, 1.7), (11, -39, 2), (14, -39, 1.1), (16, -41, 0)], [0.5, 1.2, 1.6, 1.1, 0.3], 'azabache')
    curva('pestaña', [(37, 5, 3), (41, 4, 2), (45, 2, 2), (48, 3, 1)], [0.6, 1.1, 0.9, 0.1], 'azabache')

    def boca(u, t):
        x, b = u * 22.5, 1 - u * u
        z = -62 + 1.4 * b + b * (t * 6.2 + 1.8 * math.sin(7 * abs(u)) * max(0, t))
        return sobre(x, z, 1 + b * (2.6 + 3.2 * math.sin(math.pi * abs(t)))), (u, t)

    c.superficie('labios', boca, rango(-1, 1, 18), rango(-1, 1, 8), M['labio'], 'cabeza', mira='eje', angulo=78)
    c.tubo(
        'boca',
        [boca(u, 0)[0] + Vector((0, -0.0016, 0)) for u in rango(-1, 1, 18)],
        [0.00035 + 0.00068 * (1 - u * u) for u in rango(-1, 1, 18)],
        M['azabache'],
        'cabeza',
        6,
        angulo=80,
    )

    # El pabellón tiene hélix vuelto hacia dentro, concha, lóbulo y antihélix.
    def oreja(a, i):
        r, x, luz = [
            (0.02, 68, 0.08),
            (0.33, 72, 0.11),
            (0.52, 77, 0.42),
            (0.68, 75, 0.21),
            (0.83, 81, 0.58),
            (0.96, 80, 0.64),
            (1, 76, 0.48),
            (0.91, 72, 0.30),
            (0.46, 64, 0.2),
        ][i]
        y, z = 15 * math.cos(a) * r, 26 * math.sin(a) * r
        return punto(x + 0.32 * y + 0.09 * z, 3 + y + 0.25 * z, z - 19), (luz, a)

    c.superficie('oreja', oreja, rango(0, TAU, 20), range(9), M['tez'], 'cabeza', cu=True, espejo=True, angulo=72)


def cabello(c, M):
    def mecha(pts, radios, peso='cabeza'):
        c.tubo('mechón', [Vector(q) * 0.001 for q in pts], [r * 0.001 for r in radios], M['pelo'], peso, 7, angulo=84)

    for lado in (-1, 1):
        for i in range(5):
            d = 8 * i
            mecha(
                [
                    (-12, -80 + d, 1704 + 6 * i),
                    (30 * lado, -86 + d, 1695 + 5 * i),
                    (57 * lado, -75 + d, 1665 + 6 * i),
                    (76 * lado, -53 + d, 1635 + i * 4),
                    (80 * lado, -33 + d, 1594),
                    (70 * lado, -8 + d, 1532),
                    (60 * lado, -4 + d, 1510),
                ],
                [8, 12, 14, 13, 12, 14, 9],
            )
        for i in range(3):
            a = 4 * i
            mecha(
                [
                    (lado * 24, -86, 1696 + a),
                    (lado * 47, -86, 1677 + a),
                    (lado * 61, -79, 1648 + a),
                    (lado * (74 + a), -81, 1637 - a),
                    (lado * (73 + 2 * a), -80, 1616 - a),
                    (lado * (71 + 2 * a), -86, 1603 - a),
                    (lado * (78 + 2 * a), -87, 1580 - a),
                ],
                [4, 4.5 - i, 4 - i, 3.7 - i, 2.7 - i, 1.8 - i * 0.6, 0.24],
            )
    mecha([(35, -77, 1692), (56, -86, 1666), (70, -91, 1642), (87, -93, 1628), (98, -89, 1609), (95, -94, 1592)], [4, 4.5, 3.9, 2.2, 1.4, 0.18])
    mecha([(-17, -85, 1689), (-41, -88, 1669), (-55, -83, 1642), (-64, -82, 1621), (-58, -87, 1600), (-61, -89, 1583)], [3, 3.5, 2.8, 1.9, 1.1, 0.18])

    # Trenza de tres cabos alternados por encima y por debajo del eje.
    def eje(t):
        return Vector((-0.074 - 0.039 * math.sin(t * 2.18), -0.018 - 0.192 * suave(-0.05, 0.58, t), 1.574 - 0.251 * t))

    def peso(p):
        h = suave(1.467, 1.567, p.z)
        return {'cabeza': h, 'pecho': 1 - h}

    for i in range(3):
        pts, radios = [], []
        for t in rango(0, 1, 60):
            a = t * TAU * 3.65 + TAU * i / 3
            w = 1 - 0.34 * t
            pts.append(eje(t) + w * Vector((0.016 * math.sin(a), -0.010 * math.sin(2 * a), 0.006 * math.sin(2 * a))))
            radios.append(0.013 * w)
        c.tubo('trenza', pts, radios, M['pelo'], peso, 7, angulo=82)
    for t in (0.27, 0.97):
        v = eje(t + 0.01) - eje(t - 0.01)
        r = 0.025 if t < 0.5 else 0.017
        c.torno(
            'abrazadera',
            [(r - 0.004, -0.008), (r, -0.007), (r + 0.001, -0.004), (r - 0.001, 0), (r + 0.001, 0.004), (r, 0.007), (r - 0.004, 0.008)],
            eje(t),
            v,
            M['laton'],
            peso,
            14,
        )
    for i in (-1, 0, 1):
        c.tubo(
            'punta',
            [
                eje(1),
                eje(1) + Vector((0.008 * i, -0.007, -0.021)),
                eje(1) + Vector((0.01 * i + 0.005, -0.005, -0.045)),
                eje(1) + Vector((0.017 * i, -0.012, -0.064)),
            ],
            [0.009, 0.009, 0.006, 0.0006],
            M['pelo'],
            'pecho',
            6,
        )


def capucha(c, M):
    filas = [
        (1.494, 0.136, 0.135, 0.017, 0.72),
        (1.525, 0.132, 0.136, 0.016, 0.84),
        (1.565, 0.120, 0.14, 0.018, 0.94),
        (1.604, 0.111, 0.14, 0.018, 0.97),
        (1.645, 0.107, 0.145, 0.016, 0.84),
        (1.681, 0.1, 0.144, 0.011, 0.63),
        (1.706, 0.091, 0.143, 0.009, 0.31),
        (1.716, 0.088, 0.142, 0.008, 0),
        (1.736, 0.080, 0.133, 0.014, 0),
        (1.752, 0.070, 0.11, 0.032, 0),
        (1.766, 0.057, 0.088, 0.047, 0),
        (1.778, 0.04, 0.054, 0.065, 0),
        (1.785, 0.018, 0.023, 0.08, 0),
        (1.786, 0.001, 0.001, 0.082, 0),
    ]

    def paño(t, i):
        z, rx, ry, dy, a = filas[i]
        g = a + t * (TAU - 2 * a)
        s, co = math.sin(g), math.cos(g)
        onda = suave(0.018, 0.10, rx) * (0.005 * math.sin(9 * g + z * 41) + 0.004 * azar(g * 3, z * 10))
        x, y = s * (rx + onda), dy - co * (ry + onda)
        cola = math.exp(-(((y - 0.145) / 0.063) ** 2) - ((z - 1.725) / 0.052) ** 2 - (x / 0.083) ** 2)
        return Vector((x - 0.035 * cola, y + 0.099 * cola, z - 0.145 * max(0, y) + 0.015 * cola)), (g * 0.13, z)

    def peso(p):
        h = suave(1.495, 1.583, p.z)
        return {'cabeza': h, 'pecho': 1 - h}

    c.superficie('capucha', paño, rango(0, 1, 44), range(len(filas)), M['capa'], peso, grosor=0.005, solo_borde=False, mira='eje', angulo=77)
    for t in (0, 1):
        for d, r, mat in [(0, 0.0038, 'musgo'), (0.021, 0.0015, 'hilo')]:
            pts = [paño(t + (1 - 2 * t) * d, i)[0] for i in range(8)]
            pts[-1].x = 0
            c.tubo('vivo', pts, r, M[mat], peso, 6)
    for t in (0.36, 0.64):
        c.tubo('costura', [paño(t, i)[0] for i in range(1, 13)], 0.002, M['musgo'], peso, 5)
