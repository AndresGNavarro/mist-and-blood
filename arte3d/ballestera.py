"""La Ballestera: capucha verde, trenza, coraza de cuero y ballesta. Uso: npm run heroe -- ballestera"""

import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, linea, mezcla, rango, simbolo, suave, tramos, vista  # noqa: E402
from habilidades_ballestera import habilidades  # noqa: E402
from persona import Persona, claves, espejo  # noqa: E402
from sentarse import telas_de_persona, tender  # noqa: E402
from taller import exportar  # noqa: E402

from figura_ballestera import cabello, capucha, pigmentos, rostro  # noqa: E402
from equipo_ballestera import ARMA, VIROTE, CUERDA, agarres, equipo, manos  # noqa: E402

P = Persona(hombro=0.168, cadera=0.092)
AGARRE = agarres(P)
P.extras = [
    ('arma', ARMA, ARMA + Vector((0, 0, 0.12)), None),
    ('virote', VIROTE, VIROTE + Vector((0, 0, 0.08)), 'arma'),
    ('cuerda', CUERDA, CUERDA + Vector((0, 0, 0.05)), 'arma'),
]


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    m.cuero(M, 'cuero', (0.036, 0.025, 0.019), (0.105, 0.069, 0.048), (0.24, 0.17, 0.12))
    pigmentos(M)
    m.tela(M, 'capa', (0.012, 0.014, 0.009), (0.049, 0.047, 0.026), (0.115, 0.104, 0.048), lodo=0.58)
    m.tela(M, 'musgo', (0.011, 0.012, 0.007), (0.036, 0.038, 0.021), (0.091, 0.088, 0.040), lodo=0.45)
    m.liso(M, 'hilo', (0.104, 0.066, 0.034), (0.267, 0.197, 0.096), 0.79, alto=0.0004)
    m.cuero(M, 'tunica', (0.019, 0.013, 0.012), (0.058, 0.039, 0.033), (0.16, 0.112, 0.088))
    m.cuero(M, 'coraza', (0.028, 0.018, 0.014), (0.080, 0.052, 0.038), (0.22, 0.15, 0.105))
    m.madera(M, a=(0.022, 0.012, 0.008), b=(0.066, 0.036, 0.021))
    m.metal(M, 'oro', (0.16, 0.098, 0.034), (0.34, 0.22, 0.080), (0.60, 0.42, 0.18), rug=(0.25, 0.42))
    return M, M.mats


def vestir(c, M):
    tunica, cuero, laton, hierro = M['tunica'], M['cuero'], M['laton'], M['hierro']
    P.anillo(
        c,
        'cuello',
        [(1.424, 0.073, 0.068, 0.018), (1.474, 0.054, 0.054, 0.012), (1.541, 0.047, 0.048, 0.008), (1.583, 0.052, 0.053, 0.007)],
        M['piel'],
        lambda p: {'pecho': 1 - suave(1.47, 1.56, p.z), 'cabeza': suave(1.47, 1.56, p.z)},
        24,
    )
    P.anillo(
        c,
        'coraza',
        [
            (0.97, 0.152, 0.114, 0),
            (1.03, 0.139, 0.106, 0),
            (1.09, 0.130, 0.101, 0),
            (1.16, 0.136, 0.108, -0.002),
            (1.22, 0.151, 0.124, -0.008),
            (1.28, 0.159, 0.131, -0.010),
            (1.34, 0.163, 0.122, -0.003),
            (1.40, 0.162, 0.104, 0.005),
            (1.455, 0.118, 0.088, 0.010),
            (1.49, 0.070, 0.068, 0.012),
        ],
        M['coraza'],
        P.peso_torso,
        28,
    )
    for z in (1.135, 1.185, 1.235, 1.285):
        for s in (-1, 1):
            c.tubo(
                'cordon',
                [
                    (s * 0.062, -0.122 - 0.22 * (z - 1.135), z - 0.004),
                    (s * 0.030, -0.131 - 0.22 * (z - 1.135), z + 0.018),
                    (-s * 0.030, -0.131 - 0.22 * (z - 1.135), z + 0.032),
                    (-s * 0.062, -0.122 - 0.22 * (z - 1.135), z + 0.052),
                ],
                0.0036,
                cuero,
                P.peso_torso,
                5,
            )
    for z, rx, ry, hue in ((1.105, 0.134, 0.106, -0.22), (1.215, 0.152, 0.126, None)):
        P.cinturon(c, 'correa.c', z, rx, ry, 0.028, cuero, P.peso_torso, cae=0.012, lado=0.8, dy=-0.004, hebilla=hue, metal=hierro)
    P.paño(
        c,
        'faldon',
        [(1.03, 0.146, 0.112, 0), (0.93, 0.172, 0.136, 0), (0.80, 0.186, 0.156, 0), (0.744, 0.194, 0.158, 0)],
        -math.pi,
        math.pi,
        M['coraza'],
        P.peso_ropa,
        48,
        10,
        diente=-1.0,
        roto=0.18,
        semilla=4,
        onda=0.012,
        alza=0.23,
        ondas=9,
    )
    # Dos hojas de cuero cruzadas por debajo del cinturón.
    for lado in (-1, 1):

        def hoja(u, t):
            g = lado * (-0.65 + 1.76 * u + 0.47 * t)
            x = (0.158 + 0.052 * t) * math.sin(g)
            y = -(0.136 + 0.052 * t + 0.013 * lado) * math.cos(g)
            z = 0.996 - (0.215 + (0.088 if lado > 0 else 0.036) * (1 - u) + 0.018 * math.sin(6 * u)) * t
            return Vector((x, y, z)), (u * 0.292, t * 0.22)

        c.superficie('faldón cruzado', hoja, rango(0, 1, 18), rango(0, 1, 6), M['tunica'], P.peso_ropa, mira='eje')
        for t in (1, 0.948):
            c.tubo('dobladillo', [hoja(u, t)[0] for u in rango(0, 1, 18)], 0.0017, M['hilo'] if t < 1 else cuero, P.peso_ropa, 5)
    P.manga(
        c,
        'manga',
        [
            (-0.045, 0.008, 0),
            (-0.034, 0.036, 0),
            (-0.010, 0.056, 0),
            (0.02, 0.062, 0),
            (0.09, 0.060, 0),
            (0.17, 0.053, 0),
            (0.25, 0.049, 0),
            (0.31, 0.048, 0),
            (0.38, 0.043, 0),
            (0.46, 0.036, 0),
        ],
        tunica,
        onda=0.005,
    )
    P.manga(
        c,
        'brazal',
        [(0.315, 0.049, 0), (0.320, 0.055, 0), (0.37, 0.053, 0), (0.43, 0.046, 0), (0.490, 0.040, 0), (0.500, 0.035, 0)],
        cuero,
        14,
        onda=0.0015,
    )
    for s, r in ((0.345, 0.0565), (0.40, 0.052), (0.455, 0.0455)):
        P.manga(c, 'correa', [(s - 0.008, r - 0.003, 0), (s - 0.006, r, 0), (s + 0.006, r - 0.001, 0), (s + 0.008, r - 0.004, 0)], M['coraza'], 14, onda=0)
    P.manga(c, 'puño', [(0.476, 0.04, 0), (0.483, 0.044, 0), (0.494, 0.043, 0), (0.519, 0.034, 0), (0.531, 0.028, 0)], M['coraza'], 20, onda=0.0005)
    for d, r in ((0.322, 0.055), (0.482, 0.044), (0.506, 0.038)):
        P.manga(c, 'ribete', [(d - 0.002, r, 0), (d, r + 0.001, 0), (d + 0.003, r, 0)], M['hilo'], 20, onda=0)
    for z, rx, ry in [(1.104, 0.143, 0.115), (1.051, 0.155, 0.12), (0.99, 0.166, 0.136)]:
        for dz in (-0.012, 0.012):
            pts = [Vector((rx * math.sin(t), -ry * math.cos(t), z + dz)) for t in rango(-1.35, 1.35, 25)]
            c.tubo('pespunte', pts, 0.0014, M['hilo'], P.peso_torso, 4)
    for s in (-1, 1):
        c.remaches(
            'ojal', [(Vector((s * 0.061, -0.122 - 0.22 * (z - 1.135), z)), (0, -1, 0)) for z in (1.14, 1.19, 1.24, 1.29)], laton, P.peso_torso, 0.0055
        )
    for z, cae, hue in ((1.055, 0, 0.10), (1.005, 0.035, -0.35)):
        P.cinturon(c, 'cinto', z, 0.147 + (1.055 - z) * 0.22, 0.113 + (1.055 - z) * 0.22, 0.030, cuero, cae=cae, lado=1.2, hebilla=hue, metal=hierro)
    c.caja('bolsa', (0.105, -0.128, 0.965), ((0.8, 0.6, 0), (0, 0, 1), (0.6, -0.8, 0)), (0.070, 0.075, 0.040), cuero, 'tela1a')
    c.caja('tapa', (0.112, -0.139, 0.986), ((0.8, 0.6, 0), (0, 0, 1), (0.6, -0.8, 0)), (0.076, 0.040, 0.030), M['coraza'], 'tela1a')

    # Piernas
    rodilla = lambda p: {'pierna.L': 1 - suave(0.44, 0.53, p.z), 'muslo.L': suave(0.44, 0.53, p.z)}
    P.pierna(
        c,
        'calzas',
        [
            (0.43, 0.058),
            (0.466, 0.061),
            (0.481, 0.067),
            (0.495, 0.061),
            (0.505, 0.069),
            (0.52, 0.066),
            (0.545, 0.071),
            (0.562, 0.068),
            (0.584, 0.073),
            (0.60, 0.071),
            (0.626, 0.076),
            (0.66, 0.075),
            (0.72, 0.084),
            (0.76, 0.086),
            (0.86, 0.091),
            (0.95, 0.080),
        ],
        tunica,
        rodilla,
        22,
        onda=0.0035,
    )
    P.pierna(
        c,
        'caña',
        [(0.075, 0.044), (0.10, 0.042), (0.13, 0.0415), (0.18, 0.044), (0.25, 0.052), (0.32, 0.058), (0.39, 0.060), (0.44, 0.060)],
        cuero,
        'pierna.L',
        14,
        onda=0.0018,
    )
    P.pierna(
        c,
        'vuelta',
        [(0.375, 0.064), (0.372, 0.070), (0.385, 0.073), (0.43, 0.075), (0.468, 0.079), (0.472, 0.074), (0.46, 0.064)],
        M['coraza'],
        'pierna.L',
        14,
    )
    for z, r in ((0.16, 0.047), (0.235, 0.054), (0.31, 0.061)):
        P.pierna(
            c, 'correa.b', [(z - 0.010, r - 0.002), (z - 0.008, r + 0.003), (z + 0.008, r + 0.004), (z + 0.010, r - 0.001)], M['coraza'], 'pierna.L', 14
        )
    for lado in (-1, 1):
        for z0, z1 in ((0.155, 0.235), (0.235, 0.312), (0.312, 0.375)):
            pts = []
            for i in range(7):
                z, g = mezcla(z0, z1, i / 6), lado * mezcla(-1.1, 1.1, i / 6)
                t, r_ = (
                    (z - P.TOBILLO.z) / (P.RODILLA.z - P.TOBILLO.z),
                    tramos(z, [(0.13, 0.0415), (0.18, 0.044), (0.25, 0.052), (0.32, 0.058), (0.39, 0.060)]) + 0.003,
                )
                pts.append(P.TOBILLO.lerp(P.RODILLA, t) + Vector((math.sin(g) * r_, -math.cos(g) * r_ * 1.06, 0)))
            c.tubo('cruz', pts, 0.0036, M['coraza'], 'pierna.L', 4, espejo=True)
    P.bota(c, cuero, tunica, ancho=1.08)
    # Suela con canto visible y costuras transversales que siguen la horma.
    T = P.TOBILLO
    for lado in (-1, 1):
        borde = [
            Vector((T.x + 0.07 * a + lado * w, T.y - a, 0.013))
            for a, w in [(-0.069, 0), (-0.063, 0.031), (-0.013, 0.041), (0.067, 0.046), (0.114, 0.048), (0.155, 0.043), (0.18, 0.032), (0.199, 0)]
        ]
        c.tubo('cerco', borde, 0.006, M['tunica'], 'pie.L', 7, espejo=True)
        c.tubo('costura', [p + Vector((0, 0, 0.006)) for p in borde], 0.0016, M['hilo'], 'pie.L', 5, espejo=True)
    for a, w, h in [(0.032, 0.042, 0.105), (0.075, 0.045, 0.081), (0.132, 0.046, 0.060)]:
        c.tubo(
            'tira',
            [Vector((T.x + a * 0.07 + w * math.sin(t), T.y - a, 0.009 + (h - 0.009) * math.cos(t))) for t in rango(-1.55, 1.55, 13)],
            0.004,
            M['coraza'],
            'pie.L',
            6,
            espejo=True,
        )
    for z, r in [(0.17, 0.052), (0.235, 0.059), (0.31, 0.066), (0.46, 0.080)]:
        centro = T.lerp(P.RODILLA, (z - T.z) / (P.RODILLA.z - T.z))
        p = centro + Vector((r * 0.76, -r * 0.72, 0.0))
        a, b = Vector((0.70, 0.73, 0)), Vector((0, 0, 1))
        c.tubo(
            'hebilla',
            [p + a * x + b * y for x, y in [(-0.013, -0.012), (-0.013, 0.012), (0.013, 0.012), (0.013, -0.012), (-0.013, -0.012)]],
            0.0025,
            laton,
            'pierna.L',
            5,
            espejo=True,
        )
    P.pierna(c, 'orla', [(0.452, 0.079), (0.456, 0.081), (0.459, 0.080)], M['hilo'], 'pierna.L', 20)


def manto(c, M):
    capa = M['capa']

    # El bajo posterior se prolonga en picos de distinta longitud.
    P.paño(
        c,
        'cola',
        [
            (1.425, 0.132, 0.095, 0.01),
            (1.35, 0.197, 0.131, 0.02),
            (1.23, 0.23, 0.157, 0.034),
            (0.98, 0.25, 0.19, 0.05),
            (0.72, 0.286, 0.235, 0.055),
            (0.45, 0.305, 0.272, 0.061),
            (0.217, 0.32, 0.296, 0.065),
        ],
        1.25,
        TAU - 1.2,
        M['musgo'],
        P.peso_ropa,
        87,
        19,
        flecos=158,
        hilacha=0.053,
        roto=0.245,
        semilla=2,
        ondas=11,
        onda=0.049,
        viento=(-0.055, 0.06),
        recto=0.5,
    )
    for lado in (-1, 1):
        # Dos paños abiertos dejan libres las rodillas. El bordado sigue la superficie.
        def ala(u, t):
            g = mezcla(1.36, 0.305, suave(0.225, 0.565, t)) + 0.40 * suave(0.61, 1, t)
            g += u * (3.18 - g)
            z = 1.368 - t * (0.837 + 0.072 * math.sin(3 * u + 0.12) + 0.026 * lado + 0.09 * u)
            z += suave(0.77, 1, t) * (0.042 * math.sin(20 * u + lado) + 0.017 * math.sin(107 * u) + 0.013 * math.sin(193 * u))
            r = 0.175 + 0.069 * suave(0.02, 0.20, t) + 0.082 * t * t
            d = 0.011 * math.sin(24 * u + t * 3) + 0.012 * math.sin(47 * u + t * 2) + 0.007 * math.sin(76 * u + lado)
            r += d * (0.47 + t) + 0.011 * math.sin(t * math.pi * 2) ** 2 + 0.019 * suave(0.26, 0.47, t)
            x = lado * r * math.sin(g) - 0.032 * t * t
            y = -0.8 * r * math.cos(g) + 0.024 * t * t + 0.038 * math.exp(-((t - 0.38) / 0.115) ** 2)
            return Vector((x, y, z)), (u * 0.68, 0.905 * (1 - t))

        panel = c.superficie('paño abierto', ala, rango(0, 1, 57), rango(0, 1, 19), capa, P.peso_ropa, mira='eje', angulo=68)
        orilla = [ala(0, t)[0] for t in rango(0, 1, 19)]
        c.tubo('orillo', orilla, 0.003, M['musgo'], P.peso_ropa, 5)
        c.fleco(
            'hilos',
            [ala(t, 1)[0] for t in rango(0, 1, 57)],
            [ala(t, 1)[0] - ala(t, 0.92)[0] for t in rango(0, 1, 57)],
            capa,
            P.peso_ropa,
            90,
            0.034,
            7 + lado,
        )
        for d in (0, 0.022):
            c.calco(
                'ráfaga',
                panel,
                linea([(0.024 + d, 0.313 - d), (0.033 + d, 0.236), (0.042 + d, 0.174), (0.029 + d, 0.097), (0.022 + d, 0.053 - d)], 0.0055, 6, 0.20),
                M['bordado'],
                plano=lambda p, l: l,
            )
    for lado in (-1, 1):
        a, b = (1.02, 1.88) if lado > 0 else (TAU - 1.88, TAU - 1.02)
        P.paño(
            c,
            'jirón',
            [(1.384, 0.193, 0.112, 0.01), (1.295, 0.235, 0.153, 0.02), (1.17, 0.276, 0.206, 0.026), (0.975, 0.305, 0.232, 0.03)],
            a,
            b,
            capa,
            P.peso_torso,
            27,
            7,
            flecos=30,
            hilacha=0.03,
            roto=0.36,
            semilla=4 + lado,
            onda=0.019,
        )

    # Esclavina con un vértice sobre el esternón y ondas más largas en los hombros.
    def hombros(p):
        # La orla sigue el brazo por fuera del deltoides y vuelve al torso hacia el bordado.
        lado = '.L' if p.x > 0 else '.R'
        w = suave(0.124, 0.258, abs(p.x)) * suave(0.144, -0.046, p.y) * suave(1.497, 1.346, p.z)
        return {'pecho': 1 - w, 'hombro' + lado: w * 0.32, 'brazo' + lado: w * 0.68}

    def canesu(g, t):
        sa, co = math.sin(g), math.cos(g)
        pico = math.exp(-((sa / 0.31) ** 2))
        z = 1.534 - 0.217 * t**1.49 - (0.063 * pico + 0.066 * sa**4 + 0.024 * math.sin(2*g)**2) * t**3 + 0.005 * math.sin(g * 19) * t**4
        v = 0.008 * math.sin(7 * g + 3 * t) + 0.004 * math.sin(g * 16 - 2 * t)
        return Vector(((0.098 + 0.229 * t**0.59 + v) * sa, 0.014 - (0.107 + 0.092 * t**0.61 + v) * co, z)), (g * 0.19, 1.525 - z)

    escl = c.superficie('esclavina', canesu, rango(-math.pi, math.pi, 72), rango(0, 1, 14), capa, hombros, cu=True, mira='eje', angulo=77)
    for t, r, mat in [(1, 0.004, 'musgo'), (0.966, 0.0016, 'hilo')]:
        c.tubo('orla', [canesu(g, t)[0] for g in rango(-math.pi, math.pi, 72)], r, M[mat], hombros, 5)
    c.fleco(
        'flecos',
        [canesu(g, 1)[0] for g in rango(0, TAU, 72)],
        [canesu(g, 1)[0] - canesu(g, 0.94)[0] for g in rango(0, TAU, 72)],
        capa,
        hombros,
        145,
        0.012,
        7,
    )
    frente = vista((0.031, 0, 1.359))
    c.calco('marca', escl, simbolo('ballestera', 0.158), M['bordado'], **frente)
    viento = [
        [(0.038, -0.051), (0.09, -0.036), (0.135, -0.01), (0.185, -0.023), (0.248, -0.077)],
        [(0.057, -0.035), (0.099, 0.001), (0.142, 0.028), (0.188, 0.011), (0.234, -0.042)],
        [(0.076, -0.006), (0.11, 0.036), (0.139, 0.057), (0.179, 0.043), (0.214, -0.01)],
    ]
    for t in viento:
        c.calco('viento', escl, linea(t, 0.0052, 6, 0.25), M['bordado'], **frente)
        c.calco('viento', escl, linea([(-x - 0.062, y) for x, y in t], 0.0052, 6, 0.25), M['bordado'], **frente)
    P.bufanda(
        c,
        'cuello.capa',
        [(1.508, 0.105, 0.024, 0.011, 0.019, 0.4), (1.485, 0.131, 0.028, 0.009, 0.027, 2.6), (1.458, 0.151, 0.020, 0.007, 0.028, 2.9)],
        capa,
    )


def construir(c, M):
    rostro(c, M)
    cabello(c, M)
    capucha(c, M)
    vestir(c, M)
    manto(c, M)
    manos(c, M, P)
    equipo(c, M, P)


# ---------- posturas ----------
def sujeta(p, M):
    """La ballesta va anclada al pecho; las manos van a donde está la ballesta, salvo que alguna quede libre."""
    pos, fr, ar = M['pecho'] @ Vector(p['arma']), Vector(p['frente']).normalized(), Vector(p['arriba'])
    ar = (ar - fr * ar.dot(fr)).normalized()
    R = Matrix(((-fr).cross(ar), -fr, ar)).transposed().to_4x4()
    A = Matrix.Translation(pos) @ R @ Matrix.Translation(-ARMA)
    # Distribuir el límite de alcance entre ambos brazos manteniendo rígida la ballesta.
    for _ in range(3):
        for lado, reflejo in [('L', lambda x: x), ('R', espejo)]:
            if p.get('libre_' + lado, 0) > 0.001:
                continue
            d = A @ AGARRE[lado] @ reflejo(P.MUNECA) - M['pecho'] @ reflejo(P.HOMBRO)
            if d.length > 0.512:
                A = Matrix.Translation(d.normalized() * (0.512 - d.length)) @ A
    M['arma'] = A
    lejos, tam = p.get('virote', (0, 1))
    M['virote'] = A @ Matrix.Translation(VIROTE + Vector((0, -lejos, 0))) @ Matrix.Scale(max(tam, 0.001), 4) @ Matrix.Translation(-VIROTE)
    # La cuerda acompaña al virote hasta su posición de descanso entre las palas.
    suelta = min(0.182, lejos) if lejos else 0.182 * (1 - tam)
    M['cuerda'] = A @ Matrix.Translation(Vector((0, -suelta, -0.014 * suelta / 0.182)))
    manos = {lado: A @ R for lado, R in AGARRE.items()}
    for l in 'LR':
        libre = p.get('libre_' + l, 0)
        if libre > 0.001:
            mano, dedos, palma = p['mano_' + l]
            c3 = M['pecho'].to_3x3()
            d, q = c3 @ Vector(dedos).normalized(), c3 @ Vector(palma).normalized()
            manos[l] = manos[l].lerp(P.en_mano(l, M['pecho'] @ Vector(mano), d.cross(q) if l == 'R' else q.cross(d), d), libre)
    return manos


TELAS = telas_de_persona()


def pose(p):
    M = P.pose(p)
    if p['cadera'][2] < -0.2 and p.get('en_banco'):
        tender(M, TELAS)
    # Doblar la cola del manto por encima del suelo al arrodillarse y en la taberna.
    for nombres, _, n in TELAS:
        extremo = M[nombres[-1]]
        z = min((extremo @ (r * n + Vector((0, 0, 0.153)))).z for r in (0.21, 0.475))
        holgura = max(0, 0.023 - z)
        for h, w in zip(nombres, (0.04, 0.41, 1)):
            M[h].translation += (Vector((0, 0, 1)) + n * 0.26) * holgura * w
    return M


def sentada(p):
    if p['cadera'][2] < -0.2:
        x, y, z = p['arma']
        p = dict(p, arma=(x, y - 0.015, z + 0.043))
    return pose(dict(p, en_banco=True))


P.sujeta = sujeta
REPOSO = dict(
    cadera=(0.012, 0, -0.022),
    yaw=4,
    torso=2,
    inclina=1,
    ladea=-1.5,
    cabeza=21,
    mira=-6,
    ladeo=0,
    respira=0,
    pie_i=((0.192, -0.155, 0.087), 0.0, 14.0),
    pie_d=((-0.161, 0.136, 0.087), 0.0, 24.0),
    arma=(-0.005, -0.277, 1.062),
    frente=(0.68, -0.51, -0.51),
    arriba=(0.245, -0.21, 0.95),
    codo_L=(0.75, 0.35, -0.55),
    codo_R=(-0.80, 0.50, -0.35),
    virote=(0.0, 1.0),
)


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - 0.9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=21 + 9 * math.sin(k * TAU + 0.6), mira=-6 + 1.5 * s2, viento=1.3)
    q['cadera'] = (0.012 + 0.006 * s2, 0, -0.022 + 0.003 * s)
    q['arma'] = (-0.005, -0.277, 1.061 + 0.005 * s)
    return q


LARGO = 0.66


def caminar(k):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(
        REPOSO,
        t=k,
        cadera=(0.014 * co, -0.02, -0.040 + 0.018 * math.cos(2 * a + 0.6)),
        yaw=6 * co,
        torso=-9 * co,
        inclina=9,
        ladea=2.4 * s,
        cabeza=4 * co,
        mira=-6,
        pie_i=P.paso(k, 1, LARGO),
        pie_d=P.paso(k + 0.5, -1, LARGO),
        arma=(-0.005 + 0.012 * co, -0.285, 1.090 + 0.010 * math.cos(2 * a)),
        frente=(0.66, -0.52, -0.34 + 0.04 * s),
        viento=1.6,
        arrastre=16,
    )


APUNTA = dict(
    cadera=(0, -0.02, -0.055),
    yaw=-20,
    torso=-14,
    inclina=5,
    cabeza=30,
    mira=3,
    ladeo=9,
    arma=(-0.115, -0.400, 1.445),
    frente=(0.0, -1, 0.0),
    arriba=(0, 0, 1),
    codo_L=(0.35, 0.1, -0.95),
    codo_R=(-0.95, 0.25, -0.25),
)


def golpe(k):
    q = claves(
        [
            (0, {}),
            (0.45, APUNTA),
            (0.70, APUNTA),
            (0.76, dict(APUNTA, arma=(-0.120, -0.345, 1.460), frente=(0, -1, 0.13), inclina=1, torso=-17)),
            (0.98, dict(APUNTA, frente=(0, -1, 0.02))),
            (1.15, APUNTA),
            (1.7, {}),
        ],
        k,
        1.7,
        REPOSO,
        {2: lambda t: 1 - (1 - t) ** 2},
    )
    s = k * 1.7
    # El virote sale disparado y uno nuevo aparece al bajar el arma
    q['virote'] = (0.0, 1.0) if s < 0.70 else ((s - 0.70) * 14, 1.0 if s < 0.98 else 0.0) if s < 1.02 else (0.0, suave(1.35, 1.6, s))
    q.update(t=k, viento=1.2)
    return q


ANIMACIONES = {'reposo': (reposo, 4.0), 'caminar': (caminar, 1.0), 'golpe': (golpe, 1.7), **habilidades(P, REPOSO)}

if __name__ == '__main__':
    exportar(
        'ballestera',
        materiales,
        construir,
        P.huesos(),
        pose,
        ANIMACIONES,
        LARGO * 2,
        crecen=('virote',),
        detalle={'tez': 3.6, 'labio': 3, 'marfil': 4, 'iris': 4, 'azabache': 3, 'piel': 1.8, 'pelo': 1.35, 'bordado': 1.6, 'madera': 1.8, 'capa': 1.2},
    )
