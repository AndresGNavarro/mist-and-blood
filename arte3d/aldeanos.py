"""La gente de La Junquera: seis habitantes ligeros que comparten esqueleto, animaciones e imágenes. Uso: npm run gente"""
import math
import os
import sys
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
import taller  # noqa: E402
from comun import TAU, Cuerpo, azar, mezcla, rango, suave  # noqa: E402
from persona import OJOS, D, Persona, claves  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
P = Persona(hombro=.166, cadera=.094)
UTIL = Vector((0, -.60, 1.0))  # donde se modela lo que cargan: cesto, bastón o atado
P.extras = [('util', UTIL, UTIL + Vector((0, 0, .1)), None)]
TODO = (-math.pi, math.pi)
CARAS = {  # piel, qué tan vieja, barba, cejas y labios, en sRGB
    'joven': dict(piel=(186, 138, 110), edad=.10, barba=0, ceja=(74, 50, 36), labio=(158, 88, 78)),
    'mujer': dict(piel=(176, 126, 98), edad=.35, barba=0, ceja=(62, 42, 32), labio=(150, 80, 70)),
    'vieja': dict(piel=(172, 128, 104), edad=1.0, barba=0, ceja=(140, 130, 120), labio=(140, 86, 78)),
    'pescador': dict(piel=(156, 106, 80), edad=.75, barba=.5, ceja=(92, 80, 70), labio=(128, 74, 62)),
    'mozo': dict(piel=(178, 130, 100), edad=.05, barba=.16, ceja=(84, 56, 34), labio=(150, 88, 74)),
    'alfarero': dict(piel=(166, 116, 88), edad=.55, barba=.45, ceja=(48, 36, 30), labio=(136, 78, 66)),
}
LINEAL = lambda c, k=1.0: tuple((x / 255) ** 2.2 * k for x in c)


# ---------- rostros pintados por código ----------
def pintar_cara(nombre, piel, edad, barba, ceja, labio, N=640):
    """Un rostro visto de frente. La imagen mide 200 unidades por lado y cada una equivale a 1/780 m."""
    g = np.random.default_rng(sum(map(ord, nombre)))
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N * 200
    X, Z = (x - 100) / 780, (100 - y) / 780
    ax = abs(X)

    def nube(n):
        q = g.normal(size=(n, n))
        i = np.linspace(0, n - 1.001, N)
        a, f = i.astype(int), (i % 1)[:, None]
        fila = q[a] * (1 - f) + q[a + 1] * f
        return (fila[:, a] * (1 - f.T) + fila[:, a + 1] * f.T).astype(np.float32)
    mancha = lambda cx, sx, cz, sz: np.exp(-((ax - cx) / sx) ** 2 - ((Z - cz) / sz) ** 2)
    c = np.ones((N, N, 3), np.float32) * np.array(piel, np.float32)

    def tinte(color, f):
        nonlocal c
        f = np.clip(f, 0, 1)[..., None]
        c = c * (1 - f) + np.array(color, np.float32) * f
    c *= (1 + .035 * nube(24) + .030 * nube(90) + .02 * nube(300))[..., None]
    oscuro = tuple(v * .50 for v in piel)
    tinte((178, 84, 66), .30 * mancha(.040, .018, -.034, .018) + .32 * mancha(0, .012, -.036, .012))
    tinte(oscuro, .55 * mancha(.031, .019, .002, .012) + .35 * mancha(.013, .005, -.002, .012) + .35 * mancha(0, .020, -.053, .004))
    tinte(oscuro, .55 * mancha(.062, .016, -.045, .040))
    if edad:
        for x0, z0, x1, z1, k in ((.019, -.036, .031, -.066, .75), (.020, -.013, .042, -.018, .6), (.047, .004, .060, .010, .5), (.047, -.002, .060, -.006, .5), (0, .046, .042, .050, .5), (0, .060, .036, .064, .45), (0, .032, .003, .018, .4), (.036, -.074, .040, -.096, .5)):
            t = np.clip(((ax - x0) * (x1 - x0) + (Z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1)
            tinte(oscuro, edad * k * np.exp(-(np.hypot(ax - x0 - t * (x1 - x0), Z - z0 - t * (z1 - z0)) / .0016) ** 2))
    if barba:
        zona = np.clip((-.050 - Z + .038 * np.clip((ax - .018) / .04, 0, 1)) / .012, 0, 1) * np.clip(1 - mancha(0, .017, -.072, .009) * 1.4, 0, 1)
        tinte(tuple(v * .8 for v in ceja), zona * barba * (1.25 + .35 * nube(300)))
    # Ojos: blanco apagado, iris, párpado y pestañas
    ex, ez = ax - .031, Z - .0005
    abre = np.clip(1 - (ex / .0128) ** 2, 0, 1)
    ojo = np.clip((.0052 * abre - abs(ez + .0004)) / .0010, 0, 1)
    tinte((176, 164, 150), ojo)
    tinte((58, 46, 36), ojo * np.clip((.0054 - np.hypot(ex, ez - .0006)) / .0010, 0, 1))
    tinte((14, 11, 10), ojo * np.clip((.0024 - np.hypot(ex, ez - .0006)) / .0008, 0, 1))
    tinte((34, 22, 18), np.exp(-((ez - .0052 * abre) / .0011) ** 2) * (abs(ex) < .0132) * .95)
    tinte(oscuro, np.exp(-((ez + .0062 * abre) / .0012) ** 2) * (abs(ex) < .0125) * .6)
    arco = Z - (.0170 - ((ax - .034) / .024) ** 2 * .0050)
    tinte(ceja, np.exp(-(arco / .0026) ** 2) * np.clip((.021 - abs(ax - .032)) / .005, 0, 1) * (.85 + .2 * nube(300)))
    # Nariz y boca
    tinte((46, 26, 20), .85 * np.exp(-((ax - .0062) / .0034) ** 2 - ((Z + .0505) / .0020) ** 2))
    boca = np.clip((.0215 - ax) / .004, 0, 1)
    tinte(labio, .85 * boca * np.exp(-((Z + .0665) / .0040) ** 2) + .85 * boca * np.exp(-((Z + .0762) / .0046) ** 2))
    tinte((58, 28, 24), .95 * boca * np.exp(-((Z + .0712 + .0012 * np.cos(ax * 260)) / .0011) ** 2))
    im = bpy.data.images.new(f'cara_{nombre}', N, N, alpha=False)
    q = np.ones((N, N, 4), np.float32)
    q[..., :3] = np.clip(c / 255, 0, 1)[::-1]
    im.pixels.foreach_set(q.ravel())
    im.filepath_raw, im.file_format = os.path.join(AQUI, 'texturas', f'gente_{nombre}.png'), 'PNG'
    im.save()


def marcas():
    """Puntos de la cara -> píxel, para la misma vista de frente con la que se pintó."""
    R = {}
    for th, Z in ((0, .1185), (0, .06), (0, .017), (0, -.040), (0, -.052), (0, -.068), (0, -.107), (.45, 0), (-.45, 0), (.38, -.067), (-.38, -.067), (1.0, -.02), (-1.0, -.02), (1.5, 0), (-1.5, 0), (.9, .07), (-.9, .07)):
        p = P.cara(th, Z)
        R[(p.x, Z, th)] = (100 + p.x * 780, 100 - Z * 780)
    return R


def materiales():
    M = m.Muestrario()
    m.cuero(M, 'cuero')
    m.cuero(M, 'peto', (.062, .040, .025), (.098, .064, .039), (.20, .14, .09))
    for n, c in CARAS.items():
        pintar_cara(n, **c)
        m.rostro(M, f'gente_{n}.png', f'rostro_{n}', fuerza=.0012, nuca=(LINEAL(c['piel'], .55), LINEAL(c['piel'], .85)))
    m.liso(M, 'piel', LINEAL(CARAS['mujer']['piel'], .62), LINEAL(CARAS['mujer']['piel'], .95), .58, alto=.001)
    m.liso(M, 'piel_c', LINEAL(CARAS['pescador']['piel'], .62), LINEAL(CARAS['pescador']['piel'], .95), .58, alto=.001)
    m.pelo(M, 'pelo', (.020, .012, .008), (.075, .046, .028))
    m.pelo(M, 'canas', (.13, .12, .11), (.36, .34, .31))
    for n in ('pelo', 'canas'):  # opaco: aquí el brillo se veía como manchas
        M.mats[n].canales['rugosidad'] = .8
        M.mats[n].pon(M.mats[n].bsdf.inputs['Roughness'], .8)
        for e in list(M.mats[n].bsdf.inputs['Roughness'].links):
            M.mats[n].t.links.remove(e)
    t = lambda n, c, **k: m.tela(M, n, tuple(x * .42 for x in c), c, tuple(min(1, x * 1.7 + .02) for x in c), **{'lodo': .75, 'polvo': .5, **k})
    t('lino', (.330, .285, .215))
    t('cofia', (.460, .420, .345), lodo=.2)
    t('pardo', (.105, .070, .045))
    t('gris', (.110, .108, .105))
    t('verde', (.085, .105, .060))
    t('vino', (.150, .045, .040))
    t('azul', (.060, .080, .115))
    t('ocre', (.235, .150, .062))
    t('negro', (.038, .034, .036))
    m.madera(M)
    m.liso(M, 'junco', (.110, .078, .036), (.340, .255, .125), .85, alto=.004, escala=70)
    return M, M.mats


# ---------- prendas ----------
CABEZA = lambda p: {'cabeza': suave(1.50, 1.58, p.z), 'pecho': 1 - suave(1.50, 1.58, p.z)}


def base(c, M, rostro, piel, orejas=False):
    P.mandibula, P.barba = (1.0, .012) if CARAS[rostro]['barba'] > .3 else (.92, 0)
    P.cabeza(c, {**M, 'rostro': M[f'rostro_{rostro}']}, marcas(), detras=orejas, orejas=orejas)
    P.manga(c, 'muñeca', [(.44, .029, 0), (.525, .0245, 0)], M[piel], 8, onda=0)
    for lado in 'LR':
        P.mano(c, M[piel], lado, abierta=True, k=.92, curva=.30)


def talle(c, tela, gordo=1.0, n=22):
    g = gordo
    P.anillo(c, 'cuerpo', [(1.00, .150 * g, .118 * g, 0), (1.10, .146 * g, .116 * g, 0), (1.20, .156 * g, .130 * g, -.006), (1.30, .166, .132 * g, -.006), (1.39, .168, .112, .004), (1.45, .118, .090, .010), (1.485, .070, .070, .012)], tela, P.peso_torso, n, pliegue=.006, ondas=9)


def falda(c, nombre, tela, orilla=.050, vuelo=1.0, sem=3, roto=.05, n=36, saca=0.0, arriba=1.06):
    caida = [(arriba, .152, .120, 0), (.82, .208 * vuelo, .178 * vuelo, 0), (.45, .262 * vuelo, .240 * vuelo, .008), (.05, .318 * vuelo, .300 * vuelo, .020)]
    i = next(j for j in range(1, 4) if caida[j][0] <= orilla + 1e-6)
    a, b = caida[i - 1], caida[i]
    P.paño(c, nombre, caida[:i] + [tuple(mezcla(u, v, (a[0] - orilla) / (a[0] - b[0])) for u, v in zip(a, b))], *TODO, tela, P.peso_ropa, n, 8, roto=roto, semilla=sem, ondas=11, onda=.042, saca=saca, alza=.05)


def delantal(c, tela, peto=True, largo=.66, sem=5):
    P.paño(c, 'delantal', [(1.07, .160, .130, 0), (.82, .222, .196, 0), (1.07 - largo, .275, .258, .008)], -.95, .95, tela, P.peso_ropa, 18, 7, roto=.05, semilla=sem, ondas=7, onda=.020, saca=.022)
    if peto:
        P.paño(c, 'peto', [(1.36, .172, .142, .000), (1.20, .168, .146, -.006), (1.05, .160, .130, 0)], -.62, .62, tela, P.peso_torso, 10, 5, roto=0, semilla=sem, onda=.004, saca=.010)
    P.cinturon(c, 'atadura', 1.065, .163, .133, .026, tela, P.peso_torso, grueso=.012)


def manga(c, tela, corta=False, holgada=1.0):
    k = holgada
    perfil = [(-.045, .008, 0), (-.034, .038, 0), (-.010, .056, 0), (.03, .061 * k, 0), (.12, .057 * k, 0), (.22, .054 * k, 0)]
    perfil += [(.27, .060 * k, 0), (.285, .064 * k, 0), (.295, .050, 0)] if corta else [(.32, .054 * k, 0), (.42, .046 * k, 0), (.478, .040, 0), (.486, .030, 0)]
    P.manga(c, 'manga', perfil, tela, 12, onda=.005)


def antebrazos(c, piel):
    P.manga(c, 'antebrazo', [(.26, .040, 0), (.33, .041, 0), (.42, .032, 0), (.52, .025, 0)], piel, 10, onda=0)


def piernas(c, tela, cuero, bota=.40):
    P.pierna(c, 'calzas', [(bota - .02, .052), (.50, .066), (.62, .074), (.80, .086), (.95, .082)], tela, lambda p: {'muslo.L': suave(.44, .53, p.z), 'pierna.L': 1 - suave(.44, .53, p.z)}, 11, onda=.006)
    P.pierna(c, 'caña', [(.075, .046), (.13, .044), (.22, .052), (bota, .062), (bota + .015, .064), (bota + .012, .050)], cuero, 'pierna.L', 11, onda=.002)
    P.bota(c, cuero, cuero)


def zapatos(c, cuero):
    P.pierna(c, 'media', [(.075, .046), (.14, .043), (.26, .050), (.40, .054)], cuero, 'pierna.L', 9)
    P.bota(c, cuero, cuero)


def cabello(c, pelo, largo=1.50, chongo=False):
    F = [(1.762, .006, .006, .012, 0), (1.757, .040, .050, .010, 0), (1.738, .066, .088, .006, .10), (1.706, .080, .103, .008, .58), (1.680, .083, .106, .012, .88), (1.645, .084, .108, .018, 1.12), (1.595, .081, .104, .022, 1.32)]
    P.capucha(c, 'cabello', [f for f in F if f[0] >= largo] + ([(largo, .074, .094, .026, 1.45)] if largo < 1.59 else []), pelo, 'cabeza', 18, onda=.003, grosor=0)
    if chongo:
        c.torno('chongo', [(.001, -.034), (.026, -.024), (.036, 0), (.026, .024), (.001, .034)], (0, .125, 1.655), (0, .4, 1), pelo, 'cabeza', 9)


def barba(c, pelo, largo=.05):
    """Sigue la quijada y deja libre la boca; aparte, el bigote."""
    def mata(th, t):
        a = suave(.30, 1.25, abs(th))
        Z = mezcla(mezcla(-.084, -.012, a), -.1085, min(1, t / .6))
        p = P.cara(th, Z)
        fuera = Vector((math.sin(th), -math.cos(th), 0))
        p += fuera * (.003 + .012 * suave(0, .5, t)) + Vector((0, -.004, 0)) * t
        if t > .6:
            q = (t - .6) / .4
            p += Vector((-p.x * .55 * q, .012 * q, -(largo * (1 - .55 * a) + .010 * azar(th * 9, 2)) * q))
        return p, (th * .08, t * .1)
    c.superficie('barba', mata, rango(-1.62, 1.62, 20), [0, .2, .4, .6, .8, 1], pelo, 'cabeza', angulo=80)
    def bigote(th, t):
        p = P.cara(th, mezcla(-.0535, -.0665 - .030 * suave(.12, .45, abs(th)), t))
        return p + Vector((math.sin(th), -math.cos(th), 0)) * (.002 + .007 * math.sin(math.pi * min(.8, t + .1))), (th * .08, t * .03)
    c.superficie('bigote', bigote, rango(-.50, .50, 10), [0, .5, 1], pelo, 'cabeza', angulo=80)


def hombro_de_tela(c, tela, orilla=1.24, sem=6, ancho=1.0, abre=.0):
    P.paño(c, 'esclavina', [(1.490, .092, .088, .010), (1.462, .172, .124, .010), (1.41, .226 * ancho, .158, .010), (orilla, .262 * ancho, .190, .008)], -math.pi + abre, math.pi - abre, tela, P.peso_torso, 30, 6, roto=.12, semilla=sem, ondas=7, onda=.012, recto=.5)


# ---------- habitantes ----------
def tejedora(c, M):
    """Cofia clara hasta los hombros, vestido ocre y delantal."""
    base(c, M, 'joven', 'piel')
    talle(c, M['ocre'])
    falda(c, 'falda', M['ocre'], sem=3)
    delantal(c, M['lino'], sem=5)
    manga(c, M['ocre'])
    cabello(c, M['pelo'])
    P.capucha(c, 'cofia', [(1.772, .006, .006, .018, 0), (1.766, .040, .052, .014, 0), (1.744, .074, .096, .010, .04), (1.70, .092, .116, .012, .50), (1.645, .098, .120, .020, .80), (1.58, .099, .116, .026, .92), (1.52, .112, .116, .024, .86), (1.475, .192, .148, .016, .60), (1.42, .256, .184, .012, .42), (1.34, .282, .204, .012, .40)], M['cofia'], lambda p: {'cabeza': suave(1.46, 1.58, p.z), **{k: v * (1 - suave(1.46, 1.58, p.z)) for k, v in P.peso_torso(p).items()}}, 24, roto=.03, onda=.006, grosor=.005, cae=.10)
    zapatos(c, M['cuero'])


def vendedora(c, M):
    """Pañuelo vino, mangas recogidas y corpiño."""
    base(c, M, 'mujer', 'piel')
    talle(c, M['lino'], 1.06)
    P.anillo(c, 'corpiño', [(1.03, .164, .132, 0), (1.10, .158, .128, 0), (1.20, .170, .144, -.008), (1.275, .176, .148, -.008), (1.285, .170, .142, -.008)], M['verde'], P.peso_torso, 22, pliegue=.003)
    falda(c, 'falda', M['verde'], sem=8, vuelo=1.05)
    delantal(c, M['lino'], peto=False, sem=9)
    manga(c, M['lino'], corta=True, holgada=1.15)
    antebrazos(c, M['piel'])
    cabello(c, M['pelo'], 1.56)
    P.capucha(c, 'pañuelo', [(1.774, .006, .006, .016, 0), (1.768, .042, .054, .014, 0), (1.744, .073, .097, .010, .05), (1.700, .087, .112, .012, .60), (1.650, .092, .116, .020, .98), (1.600, .088, .112, .028, 1.35), (1.560, .070, .100, .040, 1.75)], M['vino'], 'cabeza', 22, onda=.004, grosor=.004)
    c.tubo('nudo', [(-.030, .135, 1.590), (0, .150, 1.596), (.030, .135, 1.590)], [.010, .020, .010], M['vino'], 'cabeza', 7)
    for s in (-1, 1):
        c.superficie('punta', lambda u, t, s=s: (Vector((s * (.012 + .030 * t) + u * (.018 + .014 * t), .148 + .010 * math.sin(t * 3), 1.588 - .115 * t)), (u * .04, t * .12)), [-1, 1], [0, .5, 1], M['vino'], 'cabeza', mira=None)
    zapatos(c, M['cuero'])


def anciana(c, M):
    """Mantón oscuro sobre la cabeza y los hombros."""
    base(c, M, 'vieja', 'piel')
    talle(c, M['pardo'], 1.08)
    falda(c, 'falda', M['pardo'], sem=11, vuelo=1.04)
    falda(c, 'sobrefalda', M['gris'], orilla=.34, sem=11, vuelo=1.06, roto=.14, saca=.030, n=36)
    manga(c, M['pardo'])
    cabello(c, M['canas'], 1.60)
    P.capucha(c, 'mantón', [(1.774, .006, .006, .022, 0), (1.768, .038, .050, .018, 0), (1.748, .074, .098, .012, .03), (1.705, .095, .122, .012, .52), (1.645, .102, .126, .020, .72), (1.58, .104, .120, .024, .74), (1.52, .122, .122, .020, .56), (1.465, .214, .158, .012, .32), (1.38, .288, .204, .008, .22), (1.26, .318, .238, .010, .26), (1.12, .326, .256, .016, .40), (1.00, .318, .262, .022, .62)], M['negro'], lambda p: {'cabeza': suave(1.46, 1.58, p.z), **{k: v * (1 - suave(1.46, 1.58, p.z)) for k, v in P.peso_torso(p).items()}}, 28, roto=.09, onda=.009, grosor=.005, cae=.08)
    zapatos(c, M['cuero'])


def pescador(c, M):
    """Gorro de lana, barba, chaleco de cuero y botas altas."""
    base(c, M, 'pescador', 'piel_c', orejas=True)
    talle(c, M['azul'], 1.14)
    falda(c, 'faldón', M['azul'], orilla=.56, sem=15, vuelo=.98, roto=.08, n=26)
    P.paño(c, 'chaleco', [(1.460, .150, .110, .010), (1.40, .186, .134, .006), (1.24, .188, .156, -.002), (1.06, .176, .146, 0), (.84, .218, .196, 0)], .20, TAU - .20, M['peto'], P.peso_ropa, 26, 7, roto=.04, semilla=4, onda=.004, saca=.024)
    P.cinturon(c, 'cinto', 1.045, .206, .176, .040, M['cuero'], P.peso_torso)
    manga(c, M['azul'], holgada=1.08)
    piernas(c, M['pardo'], M['cuero'], .44)
    cabello(c, M['canas'], 1.56)
    barba(c, M['canas'], .085)
    P.capucha(c, 'gorro', [(1.800, .004, .004, .040, 0), (1.794, .030, .038, .034, 0), (1.770, .064, .080, .020, 0), (1.730, .084, .108, .012, 0), (1.690, .090, .115, .010, 0), (1.668, .093, .118, .008, 0), (1.664, .101, .126, .008, 0), (1.692, .104, .129, .010, 0), (1.700, .092, .117, .010, 0)], M['gris'], 'cabeza', 20, onda=.003, grosor=0)


def mozo(c, M):
    """Sombrero de junco, capuz caído, jubón corto y calzas."""
    base(c, M, 'mozo', 'piel', orejas=True)
    talle(c, M['pardo'])
    falda(c, 'faldón', M['pardo'], orilla=.62, sem=17, vuelo=.94, roto=.10, n=26)
    P.cinturon(c, 'cinto', 1.040, .164, .132, .034, M['cuero'], P.peso_torso)
    hombro_de_tela(c, M['ocre'], 1.25, 7)
    P.bufanda(c, 'capuz', [(1.486, .088, .022, .014, .010, .3), (1.464, .112, .030, .018, .020, 2.6)], M['ocre'])
    manga(c, M['pardo'], corta=True)
    antebrazos(c, M['piel'])
    piernas(c, M['gris'], M['cuero'], .30)
    cabello(c, M['pelo'], 1.55)
    ala = [(.001, .100), (.040, .098), (.074, .084), (.094, .052), (.100, .010), (.125, .000), (.190, -.018), (.236, -.036), (.232, -.042), (.120, -.010), (.096, -.004)]
    c.torno('sombrero', ala, (0, .014, 1.700), (0, .10, 1), M['junco'], 'cabeza', 22)
    c.torno('cinta', [(.099, .006), (.1025, .010), (.100, .034), (.096, .036)], (0, .014, 1.700), (0, .10, 1), M['cuero'], 'cabeza', 22)


def alfarero(c, M):
    """Sin sombrero, mandil de cuero largo y mangas recogidas."""
    base(c, M, 'alfarero', 'piel_c', orejas=True)
    talle(c, M['gris'], 1.10)
    falda(c, 'faldón', M['gris'], orilla=.50, sem=21, vuelo=.98, roto=.08, n=26)
    delantal(c, M['peto'], largo=.72, sem=23)
    P.bufanda(c, 'pañuelo', [(1.478, .090, .020, .008, .012, .4)], M['vino'])
    manga(c, M['gris'], corta=True, holgada=1.12)
    antebrazos(c, M['piel_c'])
    piernas(c, M['pardo'], M['cuero'], .36)
    cabello(c, M['pelo'], 1.54)
    barba(c, M['pelo'], .018)


# ---------- lo que cargan ----------
def cesto(c, M):
    c.torno('cesto', [(.001, .004), (.120, 0), (.158, .09), (.175, .17), (.186, .175), (.186, .192), (.166, .190), (.150, .120), (.001, .112)], UTIL - Vector((0, 0, .30)), (0, 0, 1), M['junco'], 'util', 16)
    c.tubo('asa', [UTIL + Vector((math.cos(a) * .176, 0, -.115 + math.sin(a) * .125)) for a in rango(0, math.pi, 9)], .011, M['junco'], 'util', 6)
    for i in range(7):
        a = i * 2.4
        c.torno('pan', [(.001, -.030), (.038, -.018), (.046, .004), (.034, .026), (.001, .034)], UTIL + Vector((math.cos(a) * .088 * (i > 0), math.sin(a) * .088 * (i > 0), -.155 + .012 * (i % 2))), (math.cos(a) * .4, math.sin(a) * .4, 1), M['ocre' if i % 3 else 'lino'], 'util', 8)


def baston(c, M):
    c.tubo('baston', [UTIL + Vector((.010 * math.sin(z * 9), .008 * math.sin(z * 6), z)) for z in (-.90, -.6, -.3, 0, .12)] + [UTIL + Vector((.02, -.02, .20))], [.013, .015, .016, .018, .022, .014], M['madera'], 'util', 7)


def atado(c, M):
    """Juncos al hombro: el atado va a lo largo de y."""
    g = np.random.default_rng(5)
    for i in range(26):
        a, r = g.uniform(0, TAU), .085 * math.sqrt(g.uniform())
        q = Vector((math.cos(a) * r, 0, math.sin(a) * r))
        l0, l1 = -.95 - g.uniform(0, .18), .85 + g.uniform(0, .25)
        c.tubo('junco', [UTIL + q * 1.7 + Vector((0, l0, 0)), UTIL + q + Vector((0, -.35, 0)), UTIL + q + Vector((0, .35, 0)), UTIL + q * 1.9 + Vector((0, l1, 0))], .013, M['junco'], 'util', 4)
    for y in (-.36, .36):
        c.torno('amarre', [(.088, -.020), (.104, -.016), (.104, .016), (.088, .020)], UTIL + Vector((0, y, 0)), (0, 1, 0), M['cuero'], 'util', 10)


def cuerda(c, M):
    """Trenza a medio hacer, entre las dos manos y cayendo al frente."""
    c.tubo('trenza', [UTIL + Vector(p) for p in ((-.17, 0, .01), (-.08, -.012, -.02), (0, -.016, -.028), (.08, -.012, -.02), (.16, 0, .01), (.21, -.05, -.06), (.22, -.09, -.22), (.16, -.12, -.42), (.05, -.13, -.44), (-.05, -.10, -.43))], .013, M['junco'], 'util', 5)
    for i in range(5):
        c.tubo('cabo', [UTIL + Vector((-.16, 0, .01)), UTIL + Vector((-.26 - .02 * i, -.05 + .02 * i, -.03 - .025 * i)), UTIL + Vector((-.36 - .03 * i, -.10 + .05 * i, -.20 - .03 * i))], [.007, .006, .003], M['junco'], 'util', 4)


GENTE = {'tejedora': tejedora, 'vendedora': vendedora, 'anciana': anciana, 'pescador': pescador, 'mozo': mozo, 'alfarero': alfarero}
UTILES = {'cesto': cesto, 'baston': baston, 'atado': atado, 'cuerda': cuerda}
TOPE = {**{n: 5200 for n in GENTE}, 'cesto': 700, 'baston': 200, 'atado': 700, 'cuerda': 300}  # triángulos

# ---------- posturas ----------
izq = lambda t: tuple((-v[0], v[1], v[2]) for v in t)
CAE = ((-.285, -.075, .975), (-.10, -.22, -.95), (.93, -.12, -.10))  # mano derecha suelta
BASE = dict(cadera=(0.0, 0.0, -.014), yaw=0.0, torso=0.0, inclina=2.0, ladea=1.2, cabeza=0.0, mira=4.0, ladeo=0.0, respira=0.0, pie_i=((.125, .025, .087), 0.0, 14.0), pie_d=((-.125, -.035, .087), 0.0, 12.0),
            mano_i=izq(CAE), mano_d=CAE, codo_L=(.55, .60, -.55), codo_R=(-.55, .60, -.55))


def sujeta(p, M):
    C, r3 = M['pecho'], M['pecho'].to_3x3()

    def mano(lado, datos):
        pos, dedos, palma = datos
        if p.get('fijas'):  # manos apoyadas en algo que no se mueve con el cuerpo
            d, q, donde = Vector(dedos), Vector(palma), Vector(pos)
        else:
            d, q, donde = r3 @ Vector(dedos), r3 @ Vector(palma), C @ Vector(pos)
        return P.en_mano(lado, donde, d.cross(q) if lado == 'R' else q.cross(d), d)
    return {'R': mano('R', p['mano_d']), 'L': mano('L', p['mano_i'])}


P.sujeta = sujeta


def pose(p):
    M = P.pose(p)
    lugar, (a, b, g) = p.get('util', ('', (0, 0, 0)))
    giros = Matrix.Rotation(math.radians(g), 4, 'Z') @ Matrix.Rotation(math.radians(a), 4, 'X') @ Matrix.Rotation(math.radians(b), 4, 'Y')
    if lugar == 'brazo':  # el asa cuelga del antebrazo izquierdo, a plomo
        q = M['antebrazo.L'] @ (P.CODO + D * .125) - Vector((0, 0, .022))
    elif lugar == 'mano':
        q = M['mano.R'] @ Vector((-P.PUNO.x, P.PUNO.y, P.PUNO.z))
    elif lugar == 'hombro':
        q = M['pecho'] @ Vector((-.155, .02, 1.585))
        giros = M['pecho'].to_3x3().to_4x4() @ giros
    elif lugar == 'manos':
        q = (M['mano.R'] @ Vector((-P.PUNO.x, P.PUNO.y, P.PUNO.z)) + M['mano.L'] @ P.PUNO) / 2
    else:
        q = UTIL
    M['util'] = Matrix.Translation(q) @ giros @ Matrix.Translation(-UTIL)
    return M


def vaiven(k, q, cabeza=6, fase=.5):
    """Respira, cambia el peso y mira alrededor."""
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    x, y, z = q['cadera']
    q.update(t=k, respira=1.1 * s, cabeza=q['cabeza'] + cabeza * math.sin(k * TAU + fase), mira=q['mira'] + 2 * s2, cadera=(x + .007 * s2, y, z + .003 * s))
    return q


APOYA_D = ((-.215, -.385, .925), (.10, -.99, -.06), (0, -.05, -1))
MOSTRADOR = dict(BASE, fijas=True, cadera=(0.0, -.03, -.020), inclina=11.0, mira=-4.0, mano_d=APOYA_D, mano_i=izq(APOYA_D), codo_L=(.75, .45, -.45), codo_R=(-.75, .45, -.45))


def atender(k):
    """Apoya las manos en el mostrador; a ratos levanta una para ofrecer."""
    ofrece = dict(mano_d=((-.225, -.440, 1.130), (-.10, -.92, .30), (.15, .30, .94)), cabeza=8.0, torso=6.0, inclina=8.0)
    return vaiven(k, claves([(0, {}), (1.6, {}), (2.2, ofrece), (3.1, dict(ofrece, mano_d=((-.150, -.455, 1.105), (.05, -.94, .26), (.10, .28, .95)))), (3.8, {}), (5.0, {})], k, 5.0, MOSTRADOR), 9)


def acomodar(k):
    """Pasa las cosas de un lado a otro del mostrador."""
    toma = lambda x, y, z: ((x, y, z), (.05, -.80, -.58), (.10, -.55, -.80))
    A = dict(inclina=17.0, mira=12.0, torso=-12.0, cabeza=-6.0, mano_d=toma(-.310, -.450, .960))
    B = dict(inclina=13.0, mira=10.0, torso=2.0, mano_d=toma(-.170, -.420, 1.060))
    C = dict(inclina=17.0, mira=12.0, torso=12.0, cabeza=8.0, mano_d=toma(-.010, -.450, .970))
    return vaiven(k, claves([(0, {}), (.6, A), (.95, A), (1.5, B), (2.0, C), (2.4, C), (3.2, dict(inclina=9.0, mira=2.0)), (4.4, {})], k, 4.4, dict(MOSTRADOR, inclina=12.0, mira=6.0)), 3)


def conversar(k):
    """Habla moviendo una mano."""
    alza = lambda x, z, g: ((x, -.315, z), (-.10 + g, -.80, .55), (.35, .45, .80))
    q = claves([(0, {}), (.7, dict(mano_d=alza(-.215, 1.190, 0), torso=5.0)), (1.2, dict(mano_d=alza(-.300, 1.230, -.35), torso=2.0, mira=0.0)), (1.8, dict(mano_d=alza(-.190, 1.170, .1), torso=6.0, mira=6.0)), (2.4, dict(mano_d=alza(-.270, 1.210, -.2), torso=3.0)), (3.2, {}), (5.0, {})], k, 5.0, dict(BASE, ladea=2.2, mira=2.0))
    return vaiven(k, q, 5)


CINTURA = dict(BASE, mano_d=((-.045, -.225, 1.040), (.90, -.25, -.30), (.20, .95, .10)), mano_i=((.055, -.245, 1.030), (-.90, -.25, -.30), (-.20, .95, .10)), codo_L=(.90, .30, -.45), codo_R=(-.90, .30, -.45))


def escuchar(k):
    """Manos juntas al frente; asiente."""
    q = vaiven(k, dict(CINTURA), 4)
    q['mira'] += 6 * max(0, math.sin(k * TAU * 2)) ** 3 * (k < .5)
    return q


CARGA = dict(BASE, util=('brazo', (0, 0, 80)), ladea=-1.6, mano_i=((.110, -.300, 1.120), (-.85, -.50, .10), (-.10, .20, -.95)), codo_L=(.80, .45, -.50))


def cargar_cesto(k):
    """Cesto colgado del brazo, la otra mano encima."""
    return vaiven(k, dict(CARGA, mano_d=((-.020, -.300, 1.075), (.80, -.50, -.30), (.10, .30, -.95)), codo_R=(-.85, .30, -.45)), 8)


def calentar(k):
    """Manos hacia el fuego; se las frota."""
    abre = ((-.135, -.420, 1.080), (.10, -.93, -.10), (.10, -.12, -.98))
    frota = lambda y: ((-.028, -.360 + y, 1.120), (.25, -.90, .25), (.95, .25, 0))
    sigue = [(3.0 + .22 * i, dict(mano_d=frota(.022 * (-1) ** i), mano_i=izq(frota(-.022 * (-1) ** i)))) for i in range(7)]
    q = claves([(0, {}), (2.5, {}), *sigue, (5.0, {})], k, 5.0, dict(BASE, inclina=10.0, mira=10.0, cadera=(0.0, .02, -.040), mano_d=abre, mano_i=izq(abre), codo_L=(.70, .30, -.60), codo_R=(-.70, .30, -.60)))
    return vaiven(k, q, 4)


def apoyarse(k):
    """Encorvada sobre su bastón."""
    q = dict(BASE, util=('mano', (-7, 0, 0)), cadera=(-.01, .035, -.055), inclina=24.0, mira=-14.0, torso=-4.0, mano_d=((-.165, -.450, 1.085), (.12, -.86, -.50), (.20, -.45, -.87)), codo_R=(-.70, .50, -.40), pie_i=((.110, .050, .087), 0.0, 16.0), pie_d=((-.115, -.030, .087), 0.0, 10.0), mano_i=((.200, -.170, .960), (-.25, -.50, -.80), (-.85, .10, -.20)))
    return vaiven(k, q, 9)


def trenzar(k):
    """Sentado, trenzando una cuerda."""
    s, co = math.sin(k * TAU * 3), math.cos(k * TAU * 3)
    pinza = lambda x, z, g: ((x, -.300, z), (.62, -.70, g), (.45, .55, .35))
    q = dict(BASE, util=('manos', (0, 0, 0)), cadera=(0.0, .10, -.420), inclina=14.0, mira=16.0, pie_i=((.170, -.330, .087), 0.0, 16.0), pie_d=((-.165, -.385, .087), 0.0, 12.0), mano_d=pinza(-.130 - .020 * s, 1.060 + .025 * co, .10 + .2 * s), mano_i=izq(pinza(-.130 + .020 * co, 1.055 + .025 * s, .10 + .2 * co)), codo_L=(.80, .40, -.50), codo_R=(-.80, .40, -.50), viento=.2)
    return vaiven(k, q, 3)


LARGO = .56


def andar(k, **cambios):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    brazo = lambda v: ((-.280, -.075 - .125 * v, .980 + .02 * abs(v)), (-.08, -.28 - .24 * v, -.92), (.93, -.10, -.05))
    return {**BASE, **dict(t=k, cadera=(.011 * co, -.012, -.024 + .011 * math.cos(2 * a + .6)), yaw=5.0 * co, torso=-7.0 * co, inclina=5.0, ladea=1.8 * s, cabeza=2.0 * co, mira=0.0, pie_i=P.paso(k, 1, LARGO, sube=.07), pie_d=P.paso(k + .5, -1, LARGO, sube=.07), mano_d=brazo(co), mano_i=izq(brazo(-co)), viento=1.2, arrastre=13), **cambios}


def andar_cesto(k):
    return andar(k, util=('brazo', (0, 3 * math.sin(k * TAU), 80)), mano_i=CARGA['mano_i'], codo_L=CARGA['codo_L'])


def andar_atado(k):
    b = 1.5 * math.sin(k * TAU * 2)
    return andar(k, util=('hombro', (-7 + b, 0, -4)), inclina=8.0, ladeo=-6.0, cabeza=4.0, mano_d=((-.170, -.300, 1.500), (.35, -.10, .93), (.40, .80, -.20)), codo_R=(-.60, -.10, -.80))


def esperar_atado(k):
    q = vaiven(k, dict(BASE, util=('hombro', (-7, 0, -4)), inclina=6.0, ladeo=-6.0), 6)
    return dict(q, mano_d=((-.170, -.300, 1.500), (.35, -.10, .93), (.40, .80, -.20)), codo_R=(-.60, -.10, -.80))


ANIMACIONES = {'atender': (atender, 5.0), 'acomodar': (acomodar, 4.4), 'conversar': (conversar, 5.0), 'escuchar': (escuchar, 4.8), 'cesto': (cargar_cesto, 5.2), 'calentar': (calentar, 5.0), 'apoyarse': (apoyarse, 5.6), 'trenzar': (trenzar, 4.0),
               'andar': (andar, 1.08), 'andar_cesto': (andar_cesto, 1.08), 'andar_atado': (andar_atado, 1.08), 'esperar_atado': (esperar_atado, 5.0)}
UTIL_DE = {'cesto': 'cesto', 'andar_cesto': 'cesto', 'apoyarse': 'baston', 'trenzar': 'cuerda', 'andar_atado': 'atado', 'esperar_atado': 'atado'}


# ---------- salida ----------
def unir(piezas, como):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in piezas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = piezas[0]
    if len(piezas) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = como
    return ob


def modelar(quienes=None):
    """Hace cada habitante y cada útil, ya aligerados."""
    M, mats = materiales()
    hechos = {}
    for n, f in {**GENTE, **UTILES}.items():
        if quienes and n not in quienes:
            continue
        c = Cuerpo()
        f(c, M)
        ob = unir(c.piezas, n)
        antes = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        if antes > TOPE[n]:
            d = ob.modifiers.new('ligero', 'DECIMATE')
            d.ratio = TOPE[n] / antes
            bpy.ops.object.modifier_apply(modifier='ligero')
        hechos[n] = ob
    return hechos, mats


def exportar(nombre='gente', calidad=88):
    """Hornea y guarda a todos los de GENTE en public/heroes/<nombre>.glb."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    hechos, mats = modelar()
    cuenta = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in hechos.items()}
    # Se hornean juntos, separados tres metros, y luego cada quien vuelve a su sitio
    for i, (n, o) in enumerate(hechos.items()):
        for v in o.data.vertices:
            v.co.x += i * 3
        q = o.data.attributes.new('quien', 'INT', 'FACE')
        q.data.foreach_set('value', [i] * len(o.data.polygons))
    ob = unir(list(hechos.values()), 'gente')
    # Los rostros se agrandan mientras se reparte la imagen, para que les toque más detalle
    me, real = ob.data, [v.co.copy() for v in ob.data.vertices]
    caras = {i for i, s in enumerate(me.materials) if s.name.startswith('rostro_')}
    for v in {v for p in me.polygons if p.material_index in caras for v in p.vertices}:
        me.vertices[v].co *= 2.1
    volver = lambda: [setattr(v, 'co', q) for v, q in zip(me.vertices, real)]
    imagenes = taller.hornear(ob, mats, nombre, al_repartir=volver)
    ob.data.materials.clear()
    ob.data.materials.append(taller.material_final(nombre, *imagenes))
    ob.data.uv_layers.remove(ob.data.uv_layers['loc'])
    partes = []
    for i, n in enumerate(cuenta):
        o = ob.copy()
        o.data = ob.data.copy()
        o.name = o.data.name = n
        bpy.context.scene.collection.objects.link(o)
        b = bmesh.new()
        b.from_mesh(o.data)
        capa = b.faces.layers.int['quien']
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[capa] != i], context='FACES')
        b.to_mesh(o.data)
        b.free()
        for v in o.data.vertices:
            v.co.x -= i * 3
        o.data.attributes.remove(o.data.attributes['quien'])
        partes.append(o)
    bpy.data.objects.remove(ob)
    arm = taller.esqueleto(P.huesos(), 'Gente')
    arm['zancada'] = LARGO * 2
    arm['utiles'] = ','.join(f'{a}:{u}' for a, u in UTIL_DE.items())
    taller.vestir(arm, partes)
    taller.animar(arm, pose, ANIMACIONES, paso=2)
    salida = os.path.abspath(os.path.join(AQUI, f'../public/heroes/{nombre}.glb'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, f'{nombre}.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_yup=True, export_apply=False, export_animations=True, export_animation_mode='NLA_TRACKS', export_extras=True,
                              export_force_sampling=False, export_optimize_animation_size=True, export_image_format='WEBP', export_image_quality=calidad, export_skins=True, export_tangents=False)
    print('LISTO', salida, round(os.path.getsize(salida) / 1e6, 2), 'MB,', cuenta, 'triángulos')


if __name__ == '__main__':
    exportar()
