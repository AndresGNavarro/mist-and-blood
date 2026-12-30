"""Ballesta, carcaj de diapasones y manos ajustadas a la cureña."""

import math
from mathutils import Matrix, Vector
from comun import TAU, mezcla, rango, simbolo, vista
from persona import espejo
from esculpir import Masa

ARMA = Vector((0, -0.45, 1.15))
VIROTE = ARMA + Vector((0, -0.14, 0.034))
CUERDA = ARMA + Vector((0, 0.036, 0.032))
MUNECAS = {'R': (-0.057, 0.188, 0.021), 'L': (0.049, -0.060, -0.055)}


def agarres(P):
    ajustes = {}
    for lado, v in MUNECAS.items():
        if lado == 'R':
            R = P.en_mano(lado, ARMA, (-0.12, -1, 0.05), (0.34, -0.31, -0.93))
            mu = espejo(P.MUNECA)
        else:
            R = P.en_mano(lado, ARMA, (0.03, -1, 0.08), (-0.93, -0.42, 0.22))
            mu = P.MUNECA
        ajustes[lado] = Matrix.Translation(ARMA + Vector(v) - R @ mu) @ R
    return ajustes


def manos(c, M, P):
    # Construcción en coordenadas de la ballesta, en milímetros. El índice alcanza el gatillo.
    for lado, matriz in agarres(P).items():
        if lado == 'R':
            a = Masa((-92, 15, -73), (60, 230, 67), 2.3)
            a.pon(a.cordon([(-64, 199, 26), (-44, 163, 18), (-31, 129, 12)], [22, 24, 18]))
            a.pon(a.huevo((-30, 127, 13), (16, 41, 23)), 6)
            for i in range(4):
                y = 91 + i * 17
                pts = [(-32, y + 13, 19), (-32, y, 1), (-30, y - 6, -19), (-22, y - 7, -32), (3, y - 7, -34)]
                if i == 0:
                    pts = [(-31, 111, 16), (-31, 84, 4), (-29, 60, -10), (-24, 53, -32), (-6, 49, -39)]
                a.pon(a.cordon(pts, [11, 9.4, 8.3, 7.7, 6.5]), 4)
            a.pon(a.cordon([(-39, 158, 24), (-17, 133, 32), (7, 124, 32), (23, 104, 23), (25, 86, 14)], [17, 13, 10, 9, 8]), 6)
        else:
            a = Masa((-57, -193, -94), (90, -22, 42), 2.3)
            a.pon(a.cordon([(55, -50, -59), (32, -91, -45), (5, -124, -40)], [22, 21, 17]))
            a.pon(a.huevo((3, -123, -39), (32, 37, 15)), 5)
            for i in range(4):
                y = -153 + 17 * i
                a.pon(
                    a.cordon([(12, y + 15, -39), (-14, y, -35), (-26, y - 6, -25), (-29, y - 10, -7), (-25, y - 13, 7 - 4 * i)], [12, 10, 8.3, 7.7, 6.6]), 4
                )
            a.pon(a.cordon([(35, -90, -42), (30, -115, -23), (30, -138, -6), (28, -160, 3), (25, -176, 9)], [15, 12, 10, 8.8, 7.4]), 7)
        v, f = a.piel(2350)
        inv = matriz.inverted()
        c.malla(
            'mano.' + lado,
            [inv @ (ARMA + p * 0.001) for p in v],
            f,
            [[(v[i].x * 0.001, v[i].z * 0.001) for i in q] for q in f],
            M['piel'],
            'mano.' + lado,
            angulo=76,
            mira=None,
        )


def tenedor(c, nombre, base, eje, ancho, material, peso, largo=0.13, alto=0.06, r=0.0034):
    """Virote en forma de diapasón."""
    b, e, a = Vector(base), Vector(eje).normalized(), Vector(ancho).normalized()
    q = b + e * largo
    w = 0.012
    c.tubo(nombre, [b, b + e * largo * 0.5, q], r, material, peso, 5)
    c.tubo(
        nombre,
        [
            q + a * w + e * alto,
            q + a * w + e * 0.012,
            q + a * w * 0.55 + e * 0.002,
            q,
            q - a * w * 0.55 + e * 0.002,
            q - a * w + e * 0.012,
            q - a * w + e * alto,
        ],
        r * 0.95,
        material,
        peso,
        5,
    )


def equipo(c, M, P):
    cuero, laton, hierro = M['cuero'], M['laton'], M['hierro']
    # Carcaj: cuatro estuches en fila sobre la cadera derecha, con un diapasón en cada uno
    q0, l_, e = Vector((-0.217, -0.193, 0.808)), Vector((0.80, -0.60, 0)).normalized(), Vector((0.12, 0.0, 1)).normalized()
    n_ = l_.cross(e).normalized()
    for k in range(4):
        q = q0 + l_ * (k - 1.5) * 0.043 + e * (0.006 * (k % 2))
        c.torno(
            'carcaj',
            [
                (0.001, 0),
                (0.0205, 0.001),
                (0.0225, 0.006),
                (0.0225, 0.150),
                (0.0245, 0.152),
                (0.0245, 0.172),
                (0.0215, 0.173),
                (0.018, 0.168),
                (0.001, 0.150),
            ],
            q,
            e,
            cuero,
            'tela7a',
            10,
        )
        c.torno('anillo.c', [(0.0225, 0.018), (0.0245, 0.020), (0.0245, 0.032), (0.0225, 0.034)], q, e, M['coraza'], 'tela7a', 10)
        for z in (0.012, 0.142, 0.17):
            c.torno('borde', [(0.022, -0.002), (0.024, -0.001), (0.024, 0.001), (0.022, 0.002)], q + e * z, e, laton, 'tela7a', 12)
        c.tubo('costura', [q + e * z + n_ * 0.0226 for z in (0.02, 0.14)], 0.0016, M['hilo'], 'tela7a', 5)
        tenedor(c, 'virote.c', q + e * 0.12, e + l_ * 0.03 * (k - 1.5), l_, M['oro'], 'tela7a', largo=0.085 + 0.010 * (k % 2), alto=0.072, r=0.0044)
    for h in (0.060, 0.125):
        c.caja('fleje', q0 + e * h, (l_, e, n_), (0.180, 0.014, 0.050), M['coraza'], 'tela7a')
        c.remaches('tachuela', [(q0 + l_ * x + e * h + n_ * 0.026, n_) for x in (-0.073, -0.027, 0.027, 0.073)], laton, 'tela7a', 0.0036)
    c.caja('trabilla', q0 + e * 0.185 + Vector((0.037, 0.044, 0.014)), (l_, e, n_), (0.043, 0.102, 0.017), cuero, 'tela7a')
    for t in (-0.05, 0.05):
        c.tubo(
            'presilla',
            [q0 + l_ * t + Vector(v) for v in [(0, 0, 0.129), (0.008, 0.013, 0.18), (0.047, 0.06, 0.214), (0.078, 0.085, 0.222)]],
            0.011,
            cuero,
            'tela7a',
            7,
        )
    # Ballesta
    A = ARMA

    def cureña(u, i):
        y, w, h, z = [
            (0.300, 0.010, 0.020, -0.012),
            (0.292, 0.017, 0.031, -0.012),
            (0.20, 0.017, 0.027, -0.006),
            (0.08, 0.019, 0.024, 0),
            (-0.10, 0.020, 0.023, 0),
            (-0.26, 0.018, 0.021, 0),
            (-0.292, 0.013, 0.015, 0),
        ][i]
        g = u * TAU
        q = (abs(math.cos(g)) ** 4 + abs(math.sin(g)) ** 4) ** (-1 / 4)
        return A + Vector((math.cos(g) * q * w, y, z + math.sin(g) * q * h)), (g * 0.02, y)

    c.superficie('cureña', cureña, rango(0, 1, 12), list(range(7)), M['madera'], 'arma', cu=True, angulo=40)
    c.caja('riel', A + Vector((0, -0.09, 0.024)), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (0.018, 0.36, 0.008), hierro, 'arma')
    c.caja('gatillo', A + Vector((0, 0.06, -0.034)), ((1, 0, 0), (0, 1, 0.25), (0, -0.25, 1)), (0.008, 0.11, 0.008), hierro, 'arma')
    c.torno('nuez', [(0.001, -0.012), (0.013, -0.012), (0.013, 0.012), (0.001, 0.012)], A + Vector((0, 0.045, 0.026)), (1, 0, 0), hierro, 'arma', 10)
    pala = lambda x: A + Vector((x, -0.262 + 0.115 * (abs(x) / 0.305) ** 1.8, 0.002 + 0.014 * (abs(x) / 0.305) ** 2))
    xs = rango(-0.305, 0.305, 30)

    def tabla(u, i):
        x = xs[i]
        k = abs(x) / 0.33
        g, al, gr = u * TAU, mezcla(0.030, 0.0095, k**1.5) * (1 + 0.22 * math.exp(-(((k - 0.30) / 0.16) ** 2))), mezcla(0.0115, 0.0065, k)
        q = (abs(math.cos(g)) ** 4 + abs(math.sin(g)) ** 4) ** (-1 / 4)
        d = (pala(x + 0.004) - pala(x - 0.004)).normalized()
        return pala(x) + Vector((d.y, -d.x, 0)) * math.cos(g) * q * gr + Vector((0, 0, 1)) * math.sin(g) * q * al, (g * 0.02, x)

    arco = c.superficie('pala', tabla, rango(0, 1, 12), list(range(31)), M['madera'], 'arma', cu=True, angulo=40)
    c.calco(
        'marca.arco', arco, simbolo('ballestera', 0.055, curva=6), M['bordado'], saca=0.0024, **vista(A + Vector((-0.138, -0.26, 0.004)), (-0.12, -1, 0))
    )
    c.caja('testera', A + Vector((0, -0.276, 0.002)), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (0.052, 0.046, 0.062), hierro, 'arma', angulo=30)
    for s in (-1, 1):
        c.torno(
            'puntera', [(0.001, -0.020), (0.0145, -0.018), (0.0165, 0), (0.0145, 0.016), (0.001, 0.019)], pala(s * 0.299), (s, 0.6, 0), hierro, 'arma', 8
        )
        c.torno('atadura', [(0.036, -0.009), (0.039, -0.007), (0.039, 0.007), (0.036, 0.009)], pala(s * 0.046), (1, 0, 0), cuero, 'arma', 10)

    def peso(p):
        t = max(0, 1 - abs(p.x) / 0.299)
        return {'arma': 1 - t, 'cuerda': t}

    for s in (-1, 1):
        punta = pala(s * 0.299)
        centro = A + Vector((0, 0.036, 0.032))
        c.tubo('cuerda', [centro.lerp(punta, t) for t in rango(0, 1, 12)], 0.0024, M['pergamino'], peso, 6)
        c.tubo('refuerzo', [centro.lerp(punta, t) for t in (0.025, 0.10)], 0.0034, cuero, peso, 7)
        # Carril, virolas, pasadores y placas de la caja.
        c.tubo('guía', [A + Vector((s * 0.011, y, 0.025)) for y in (-0.275, 0.042)], 0.0038, hierro, 'arma', 6)
        c.tubo('filete', [A + Vector((s * 0.019, y, 0.011)) for y in (-0.224, 0.11)], 0.0017, laton, 'arma', 5)
        c.remaches('pasador', [(A + Vector((s * 0.020, y, 0)), (s, 0, 0)) for y in (-0.239, -0.201, 0.047, 0.09, 0.254)], laton, 'arma', 0.005)
        for i in (-1, 1):
            c.tubo(
                'nervio',
                [pala(s * x) + Vector((0.002, -0.011 + 0.005 * x / 0.3, 0.022 * i * (1 - x / 0.31))) for x in rango(0.043, 0.294, 16)],
                0.0011,
                M['cuero'],
                'arma',
                5,
            )
        for x in (0.067, 0.269, 0.281):
            p = pala(s * x)
            z = 0.034 if x < 0.1 else 0.016
            c.tubo(
                'brida', [p + Vector((0, y, h)) for y, h in [(-0.012, -z), (-0.013, z), (0.012, z), (0.012, -z), (-0.012, -z)]], 0.0028, laton, 'arma', 6
            )
        c.torno('clavo', [(0.009, -0.008), (0.010, 0.005), (0.007, 0.009), (0.0002, 0.010)], punta, (0, -1, 0.12), laton, 'arma', 12)
    for y in (0.263, 0.283, -0.236):
        c.caja(
            'guarnición',
            A + Vector((0, y, -0.009 if y > 0 else 0)),
            ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
            (0.040, 0.009, 0.065 if y > 0 else 0.05),
            hierro,
            'arma',
        )
    for i in range(6):
        y = 0.105 + i * 0.013
        c.tubo(
            'empuñadura',
            [
                A + Vector((x, y + 0.003 * j, z))
                for j, (x, z) in enumerate([(-0.018, -0.023), (-0.018, 0.021), (0.018, 0.021), (0.018, -0.023), (-0.018, -0.023)])
            ],
            0.0058,
            cuero,
            'arma',
            7,
        )
    c.tubo(
        'guardamonte',
        [A + Vector(v) for v in [(0, 0.015, -0.02), (0, 0.021, -0.047), (0, 0.042, -0.056), (0, 0.092, -0.053), (0, 0.111, -0.02)]],
        0.004,
        hierro,
        'arma',
        7,
    )
    c.tubo(
        'estribo',
        [
            A + Vector(v)
            for v in (
                (0.017, -0.27, 0),
                (0.022, -0.31, 0),
                (0.040, -0.344, 0),
                (0.032, -0.356, 0),
                (-0.032, -0.356, 0),
                (-0.040, -0.344, 0),
                (-0.022, -0.31, 0),
                (-0.017, -0.27, 0),
            )
        ],
        0.0052,
        hierro,
        'arma',
        6,
    )
    tenedor(c, 'virote', A + Vector((0, 0.030, 0.036)), (0, -1, 0), (1, 0, 0), M['oro'], 'virote', largo=0.30, alto=0.075, r=0.0042)
