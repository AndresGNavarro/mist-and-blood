"""Ropa y armas del jefe de los bandidos: lo mismo que lleva su gente, mejor hecho, y encima la capa ocre, el asta y el collar.
No tiene lámina propia: su diseño está en output/Bandidos_mision_1.md y las piezas que comparte salen de ropa_bandido.py."""
import math
from mathutils import Vector
import ropa_bandido as ropa
from comun import TAU, azar, linea, mezcla, rango, suave, vista
from figura_jefe import Malla
from persona import D, F, O, dientes, espejo
from ropa_bandido import alrededor, arruga, en, hebilla, pierna, soga

K = 1.17  # qué tanto más ancho es que un bandido común
TORSO = [(z, x * K, y * K, d) for z, x, y, d in ropa.TORSO]
FALDA = [(z, x * K, y * K, d) for z, x, y, d in ropa.FALDA]
CAPA = [(1.488, .150, .114, .020), (1.430, .246, .158, .026), (1.280, .292, .208, .042), (1.040, .322, .252, .062), (.740, .352, .296, .086), (.250, .404, .366, .124)]
VUELO = [(1.514, .110, .108, .012), (1.496, .206, .150, .012), (1.466, .276, .180, .010), (1.400, .318, .208, .010), (1.300, .340, .230, .010), (1.120, .356, .250, .010)]
COTA = [(1.506, .108, .102, .012), (1.488, .206, .146, .012), (1.456, .280, .180, .010), (1.385, .322, .208, .010), (1.225, .342, .224, .010)]


def jubon(c, M, P):
    ropa.jubon(c, M, P, TORSO, FALDA, 76)


def sobre(tabla, d):
    """Altura a la que se llega bajando d metros sobre la tela, que en el hombro va casi acostada."""
    for a, b in zip(tabla, tabla[1:]):
        tramo = math.dist(a[:2], b[:2])
        if d <= tramo or b is tabla[-1]:
            return mezcla(a[0], b[0], min(1, d / tramo))
        d -= tramo


# ---------- brazos y piernas ----------
def mangas(c, M, P):
    S = [(-.045, .012), (-.034, .046), (-.010, .071), (.02, .079), (.09, .076), (.17, .068), (.25, .063), (.31, .059), (.36, .053)]
    n, paso = 32, .0133

    def tela(i, j):
        s, g = -.045 + j * paso, i / n * TAU
        r = next(mezcla(a[1], b[1], (s - a[0]) / (b[0] - a[0])) for a, b in zip(S, S[1:]) if s <= b[0] + 1e-6)
        d = min((i + j) % 4, (-i - j) % 4, (i - j) % 4, (j - i) % 4)
        cose = (-.0030, .0020, .0042)[min(2, d)] * suave(-.03, .01, s)
        codo = .0060 * arruga(s * 58 + math.sin(g)) * math.exp(-((s - .27) / .045) ** 2)
        return P.brazo(s, g, r + cose + codo + .003 * azar(math.sin(g) * 2, math.cos(g) * 2, s * 14)), (g * .07, s)
    c.superficie('manga', tela, range(n + 1), range(31), M['acolchado'], P.peso_brazo, cu=True, espejo=True, angulo=50)


def _lados(s):
    return (lambda v: Vector(v)) if s == 'L' else (lambda v: espejo(Vector(v)))


def brazales(c, M, P):
    """Media caña de hierro con las orillas vueltas y un lomo al costado, cerrada con dos correas."""
    R = [(.292, .050), (.294, .0625), (.299, .0680), (.306, .0685), (.312, .0650), (.322, .0635), (.350, .0615), (.385, .0590), (.420, .0555), (.455, .0520), (.478, .0502), (.486, .0530), (.493, .0535), (.498, .0500), (.499, .040)]

    def radio(s, g):
        r = next(mezcla(a[1], b[1], (s - a[0]) / (b[0] - a[0])) for a, b in zip(R, R[1:]) if s <= b[0] + 1e-6)
        a = (g + .35 + math.pi) % TAU - math.pi  # el lomo mira hacia afuera y un poco al frente
        return r + .0050 * math.exp(-(a / .16) ** 2) * suave(.305, .325, s) * suave(.490, .470, s) - .0012 * abs(azar(math.sin(g) * 4, math.cos(g) * 4, s * 40))
    c.superficie('brazal', lambda u, i: (P.brazo(R[i][0], u * TAU, radio(R[i][0], u * TAU)), (u * .36, R[i][0])), rango(0, 1, 30), range(len(R)), M['hierro'], 'antebrazo.L', cu=True, espejo=True, angulo=48)
    for s0 in (.345, .440):
        def correa(v, t):
            g = t * TAU
            return P.brazo(s0 + (v - .5) * .021, g, radio(s0, g) + (.0042 if 0 < v < 1 else .0005)), (v * .021, t * .36)
        c.superficie('correa', correa, [0, .1, .9, 1], rango(0, 1, 20), M['cuero'], 'antebrazo.L', espejo=True, angulo=55)
        for l in 'LR':
            m, g = _lados(l), 1.15
            p, q = P.brazo(s0, g, radio(s0, g) + .0045), P.brazo(s0, g + .1, radio(s0, g + .1) + .0045)
            hebilla(c, M, m(p), m(q - p), m(D), m(O * math.cos(g) + F * math.sin(g)), .012, .0155, 'antebrazo.' + l, .0024)
    clavos = [(P.brazo(s, g, radio(s, g) + .0006), O * math.cos(g) + F * math.sin(g)) for s in (.326, .470) for g in rango(-1.9, 1.5, 6)]
    for l in 'LR':
        c.remaches('remache', [(_lados(l)(p), _lados(l)(n)) for p, n in clavos], M['hierro'], 'antebrazo.' + l, r=.0042)


def piernas(c, M, P):
    rodilla = lambda p: {'pierna.L': 1 - suave(.44, .53, p.z), 'muslo.L': suave(.44, .53, p.z)}
    ANCHO = [(.36, .074), (.42, .092), (.47, .101), (.53, .100), (.60, .099), (.70, .104), (.82, .108), (.90, .104), (.97, .090)]

    def calza(u, z):
        g = u * TAU
        r = next(mezcla(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(ANCHO, ANCHO[1:]) if z <= b[0] + 1e-6)
        r += .0100 * arruga(z * 44 + 1.4 * math.sin(g + z * 7) + 2 * azar(math.sin(g), math.cos(g), z * 8, )) * (.35 + .9 * math.exp(-((z - .49) / .09) ** 2)) + .008 * azar(math.sin(g) * 1.6, math.cos(g) * 1.6, z * 12)
        return pierna(P, z, g, r), (g * .09, z)
    c.superficie('calzas', calza, rango(0, 1, 18), rango(.36, .97, 25), M['calza'], rodilla, cu=True, espejo=True, angulo=62)
    CANA = [(.075, .052), (.094, .058), (.110, .052), (.130, .058), (.150, .053), (.22, .057), (.30, .063), (.40, .066)]
    c.superficie('caña', lambda u, i: (pierna(P, CANA[i][0] + .005 * math.sin(u * TAU + 1), u * TAU, CANA[i][1]), (u * .36, CANA[i][0])), rango(0, 1, 18), range(len(CANA)), M['cuero'], 'pierna.L', cu=True, espejo=True, angulo=60)


def grebas(c, M, P):
    """Una lámina de hierro con lomo al frente, orillas vueltas y el borde de arriba en pico. Atrás la cierran tres correas."""
    R = [(.128, .050), (.126, .0590), (.130, .0640), (.138, .0645), (.146, .0610), (.170, .0610), (.21, .0645), (.26, .0700), (.31, .0745), (.355, .0770), (.385, .0775), (.396, .0815), (.404, .0830), (.410, .0805), (.408, .070)]
    A = 2.05  # hasta dónde abraza la pantorrilla

    def radio(z, g):
        r = next((mezcla(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(R[4:11], R[5:11]) if a[0] <= z <= b[0]), R[4][1] if z < .2 else R[10][1])
        return r + .0095 * math.exp(-(g / .15) ** 2) + .0025 * math.exp(-(g / .5) ** 2)

    def lamina(g, i):
        z, r = R[i]
        lomo = .0095 * math.exp(-(g / .15) ** 2) + .0025 * math.exp(-(g / .5) ** 2)
        alto = .034 * math.exp(-(g / .42) ** 2) * suave(.33, .40, z) - .014 * suave(1.0, 2.0, abs(g)) * suave(.33, .40, z)
        return pierna(P, z + alto, g, r + lomo * (.6 if i in (0, 14) else 1) - .0012 * abs(azar(g * 4, z * 40))), (g * .07, z)
    gs = rango(-A, -.35, 7) + [-.22, -.13, -.06, 0, .06, .13, .22] + rango(.35, A, 7)
    c.superficie('greba', lamina, gs, range(len(R)), M['hierro'], 'pierna.L', espejo=True, grosor=.0035, solo_borde=True, angulo=46)
    for z0 in (.180, .272, .358):
        def correa(v, t):
            g = t * TAU
            return pierna(P, z0 + (v - .5) * .024, g, radio(z0, (g + math.pi) % TAU - math.pi) + (.0050 if 0 < v < 1 else .0008)), (v * .024, t * .44)
        c.superficie('correa.p', correa, [0, .1, .9, 1], rango(0, 1, 26), M['cuero'], 'pierna.L', espejo=True, angulo=55)
        for l in 'LR':
            m, g = _lados(l), .95
            p, q = pierna(P, z0, g, radio(z0, g) + .0055), pierna(P, z0, g + .1, radio(z0, g + .1) + .0055)
            hebilla(c, M, m(p), m(q - p), (0, 0, 1), m((math.sin(g), -math.cos(g), 0)), .013, .0175, 'pierna.' + l, .0026)
    clavos = [(pierna(P, z, g, radio(z, g) + .0008), Vector((math.sin(g), -math.cos(g), 0))) for z in (.158, .376) for g in (-1.5, -1.0, -.5, .5, 1.0, 1.5)]
    for l in 'LR':
        c.remaches('remache', [(_lados(l)(p), _lados(l)(n)) for p, n in clavos], M['hierro'], 'pierna.' + l, r=.0045)


def faldon(c, M, P):
    """Tiras anchas en dos capas, más enteras que las de su gente."""
    P.paño(c, 'faldon', [(1.040, .176, .138, 0), (.92, .204, .168, 0), (.78, .226, .194, 0), (.66, .240, .206, .002)], -math.pi, math.pi, M['calza'], P.peso_ropa, 52, 8, roto=.42, semilla=4, ondas=9, onda=.014, recto=.3)
    for k in range(17):
        ropa.tira(c, M, P, k / 17 * TAU + .10 * math.sin(k * 5.1), .100 + .022 * math.sin(k * 3.3), 1.018, .480 + .055 * math.sin(k * 2.2 + 1.2) + .020 * (k % 3), .012, k, FALDA, .45)
    for k in range(13):
        ropa.tira(c, M, P, (k + .5) / 13 * TAU + .12 * math.sin(k * 3.7), .112 + .026 * math.sin(k * 2.1), 1.022, .640 + .070 * math.sin(k * 1.7 + .4), .024, k + 40, FALDA, .40)


# ---------- la capa, el vuelo y la cota ----------
def en_capa(g, t, saca=0.0):
    """Del hombro a la pantorrilla, con pliegues hondos que se abren al bajar."""
    q = t * (1 - .26 * dientes(g, 3, 1.0) * suave(.50, 1, t))
    x = q * (len(CAPA) - 1)
    i = min(int(x), len(CAPA) - 2)
    z, rx, ry, dy = (mezcla(a, b, x - i) for a, b in zip(CAPA[i], CAPA[i + 1]))
    hondo = suave(.04, .75, q)
    n = saca + hondo * (.075 * (1 - abs(math.sin(g * 5.6 + .55 * math.sin(q * 3 + g) + .9))) ** 1.15 - .026 + .018 * math.sin(g * 3.1 + 1.7 * q)) + .012 * azar(g * 2.2, q * 4, 3) * suave(0, .2, q)
    return Vector((math.sin(g) * (rx + n) - .04 * q * q, -math.cos(g) * (ry + n) + dy + .07 * q * q, z)), (g * .24 + .9, (1 - t) * 1.24)


def capa(c, M, P):
    from bandidos import marca
    a, b = .78, TAU - .60
    gs = rango(a, b, 92)
    tela = c.superficie('capa', en_capa, gs, [0, .03, .07, .12] + rango(.19, 1, 13), M['ocre'], P.peso_ropa, mira='eje', angulo=72)
    c.fleco('fleco', [en_capa(g, 1)[0] for g in gs], [en_capa(g, 1)[0] - en_capa(g, .95)[0] for g in gs], M['ocre'], P.peso_ropa, 170, .050, 3)
    for g in (a, b):
        c.tubo('dobladillo', [en_capa(g, t)[0] for t in rango(.02, .97, 20)], .0055, M['ocre'], P.peso_ropa, 6, angulo=80)
    c.calco('marca.e', tela, marca(.36, .105), M['parda'], saca=.0040, **vista((0, .3, 1.02), (0, 1, .12)))
    # Los valles hondos van a tinta: nacen bajo el hombro y se pierden antes de la orilla.
    for k in range(9):
        g = ((k + .5) * math.pi - .9) / 5.6 + math.pi / 5.6
        if a + .12 < g < b - .12:
            t0, largo = .16 + .07 * math.sin(k * 2.3), .50 + .13 * math.sin(k * 1.7 + 1)
            c.tubo('pliegue', [en_capa(g - .55 * math.sin((t0 + largo * q) * 3 + g) / 5.6, t0 + largo * q, .0016)[0] for q in rango(0, 1, 14)], [.0003 + .0034 * math.sin(math.pi * q) for q in rango(0, 1, 14)], M['doblez'], P.peso_ropa, 4)


def en_vuelo(g, t):
    largo = .440 + .030 * math.sin(g * 1.7 + 1)
    q = t * largo * (1 - .30 * dientes(g, 8, 1.2) * suave(.50, 1, t))
    onda = suave(.12, 1, t) * (.030 * (1 - abs(math.sin(g * 4.2 + .5 * math.sin(t * 3) + .3))) ** 1.3 - .008) + .007 * azar(g * 2.6, t * 3, 9)
    return alrededor(VUELO, g, sobre(VUELO, q), onda, 2.0), (g * .26, 1.5 - q)


def vuelo(c, M, P):
    """El paño corto que cubre el hombro derecho, con la marca al frente."""
    from bandidos import marca
    sigue = ropa.peso_hombro(P)
    gs = rango(-2.85, -.16, 58)
    tela = c.superficie('vuelo', en_vuelo, gs, rango(0, 1, 13), M['ocre'], sigue, mira='eje', angulo=70)
    c.fleco('fleco', [en_vuelo(g, 1)[0] for g in gs], [en_vuelo(g, 1)[0] - en_vuelo(g, .95)[0] for g in gs], M['ocre'], sigue, 90, .042, 8)
    c.tubo('dobladillo', [en_vuelo(-.16, t)[0] for t in rango(0, .96, 12)], .0050, M['ocre'], sigue, 6, angulo=80)
    c.calco('marca', tela, marca(.120), M['parda'], saca=.0032, **vista((-.168, 0, 1.352), (-.40, -1, .28)))
    for g, largo, tuerce in ((-.34, .52, .05), (-.80, .34, -.05), (-1.42, .56, .07), (-1.90, .46, -.06), (-2.45, .54, .06)):
        c.tubo('pliegue', [en_vuelo(g + tuerce * math.sin(q * 2.2), .10 + largo * q)[0] for q in rango(0, 1, 12)], [.0002 + .0022 * math.sin(math.pi * q) for q in rango(0, 1, 12)], M['doblez'], sigue, 4)


def cota(c, M, P):
    """La misma cota de su gente, del otro hombro, más larga y entera. Va sin forro: al cruzar el brazo, se asomaba por delante de los anillos."""
    sigue = ropa.peso_hombro(P)
    piel = lambda g, z: alrededor(COTA, g, z, .010, 2.0)
    m, largo = Malla(), sum(math.dist(a[:2], b[:2]) for a, b in zip(COTA, COTA[1:]))
    filas = int((largo - .02) / .0192)
    for fila in range(1, filas + 1):
        z = sobre(COTA, .012 + fila * .0192)
        n = int(2.02 * (en(COTA, z)[0] + .02) / .0272)
        for k in range(n + 1):
            if fila >= filas - 1 and azar(k * 1.3, fila * 2.1) > .22 - .20 * (fila - filas + 1):
                continue
            m.sobre(piel, .33 + (k + .5 * (fila % 2)) * 2.0 / n, z, .03, .010, .0152, .0028, fila, k, 6)
    m.cierra(c, 'anillos', M['anilla'], sigue)


# ---------- lo que lleva encima ----------
def bandolera(c, M, P):
    """Tres vueltas de cuerda cruzadas al pecho, del hombro derecho a la cadera izquierda."""
    for k in range(3):
        pts = []
        for a in rango(-.18, math.pi + .30, 30):  # por detrás la tapa la capa
            x, s = -math.cos(a), math.sin(a)
            z = 1.200 - x * .215 + .0215 * (k - 1)
            p = alrededor(TORSO, math.atan2(x, s), z, .013 + .004 * math.sin(a * 5 + k * 2))
            pts.append(p + Vector((0, 0, .006 * math.sin(a * 2 + k))))
        soga(c, 'bandolera', pts, .0112, M['soga'], P.peso_torso, .0140)


def cinto(c, M, P):
    ropa.cinto(c, M, P, .186, .150, .16)


def campanillas(c, M, P):
    ropa.campanillas(c, M, P, ((-.156, -.186, 'tela7a', (-.12, .10)), (-.062, -.222, 'tela0a', (.03, .10))))


def collar(c, M, P):
    """Cordón de cuero con un cascabel de bronce a la altura del pecho."""
    from bandidos import cascabel
    for s in (-1, 1):
        pts = [alrededor(VUELO, s * mezcla(.66, .10, t), mezcla(1.508, 1.312, t ** 1.25), .024, 2.0) for t in rango(0, 1, 7)] + [Vector((0, -.248, 1.302))]  # encima del vuelo y de la cota
        for d in (-1, 1):  # dos tiras torcidas
            c.tubo('collar', [Vector(p).lerp(Vector(q), t) + Vector((math.cos(5 * (i + t)) * d, 0, math.sin(5 * (i + t)) * d)) * .0032 for i, (p, q) in enumerate(zip(pts, pts[1:])) for t in (0, .25, .5, .75)] + [Vector(pts[-1])], .0038, M['cordel'], 'pecho', 6)
    cascabel(c, M, (0, -.250, 1.306), .040, 'pecho')


# ---------- el podón de asta ----------
LOMO = [(.72, -.030), (.80, -.052), (.86, -.082), (.93, -.092), (1.03, -.086), (1.15, -.030), (1.235, .075), (1.262, .225)]
FILO = [(.72, .026), (.80, .040), (.845, .060), (.90, .050), (.975, .060), (1.055, .092), (1.135, .148), (1.252, .230)]


def asta(c, M, P):
    """La misma hoja de su gente, tres veces más grande, sobre un asta de dos metros."""
    from bandidos import hoja, marca
    o, e1, e2 = espejo(P.PUNO), F, espejo(D)
    n0 = e1.cross(e2)
    nudo = lambda x: .0014 * math.sin(x * 23) + .0022 * math.exp(-((x + .55) / .02) ** 2) + .0024 * math.exp(-((x - .33) / .018) ** 2)
    c.tubo('asta', [o + e1 * x + e2 * .0022 * math.sin(x * 9) for x in rango(-1.08, .74, 40)], [.0172 + nudo(x) for x in rango(-1.08, .74, 40)], M['madera'], 'mano.R', 12, angulo=70)
    c.torno('regaton', [(.001, -.062), (.007, -.050), (.0150, -.022), (.0205, 0), (.0225, .010), (.0225, .058), (.0245, .061), (.0245, .070), (.0180, .074)], o - e1 * 1.08, e1, M['hierro'], 'mano.R', 14)
    for x in (.50, .60):
        c.torno('casquillo', [(.0180, -.014), (.0232, -.012), (.0232, -.007), (.0218, -.005), (.0218, .005), (.0232, .007), (.0232, .012), (.0180, .014)], o + e1 * x, e1, M['hierro'], 'mano.R', 14)
    c.torno('cubo', [(.0180, -.004), (.0245, 0), (.0245, .010), (.0225, .013), (.0240, .080), (.0265, .084), (.0265, .096), (.0200, .100)], o + e1 * .655, e1, M['hierro'], 'mano.R', 14)
    e2 = e2 * .63 - n0 * .78  # el gancho mira hacia afuera
    n = e1.cross(e2)
    for s in (-1, 1):  # las dos solapas que abrazan el asta, con sus clavos
        c.superficie('solapa', lambda u, x: (o + e1 * x + n * s * (.0185 + .0015 * (1 - (2 * u) ** 2)) + e2 * u * .020 * (1 if x > .45 else .4), (u * .02, x)), [-.5, -.2, .2, .5], [.425, .45, .52, .60, .655], M['hierro'], 'mano.R', mira=None, grosor=.002, solo_borde=False)
        c.remaches('clavo', [(o + e1 * x + n * s * .0205, n * s) for x in (.465, .550, .632)], M['hierro'], 'mano.R', r=.0048)
    pts = [o + e1 * (-.215 + .0088 * a / TAU) + (e2 * math.cos(a) + n * math.sin(a)) * .0200 for a in rango(0, TAU * 14, 14 * 8)]
    c.tubo('vuelta', pts, .0046, M['cordel'], 'mano.R', 5, angulo=80)
    h = hoja(c, 'hoja', LOMO, FILO, o, e1, e2, .0085, M['filo'], 'mano.R')
    dentro, fuera = ([Vector(a).lerp(Vector(b), q) for a, b in zip(LOMO, FILO)] for q in (.82, .10))
    hoja(c, 'corte', dentro[2:], FILO[2:], o, e1, e2, .0064, M['corte'], 'mano.R')
    hoja(c, 'corte', fuera[2:], LOMO[2:], o, e1, e2, .0092, M['corte'], 'mano.R')
    hoja(c, 'pua', [(.895, -.070), (.925, -.115), (.945, -.185)], [(.985, -.075), (.968, -.120), (.948, -.188)], o, e1, e2, .0062, M['filo'], 'mano.R')
    for s in (-1, 1):
        c.calco('marca.h', h, marca(.100, .12), M['bronce'], saca=.0016, **vista(o + e1 * .950 - e2 * .012, n * s, -e2))


def lazo(c, M, P):
    """La soga en la mano izquierda: cuatro vueltas y un lazo corredizo que cuelga aparte."""
    q, baja, lado = P.PUNO, D, F
    x = baja.cross(lado).normalized()
    pts = []
    for a in rango(0, TAU * 4, 26 * 4):
        k, b = a / TAU, a % TAU
        rx, rz = .066 + .020 * math.sin(k * 1.9 + .4), .148 + .030 * math.sin(k * 2.6 + 1)
        pts.append(q + x * (.013 * (k - 2) + .006 * math.sin(b * 2 + k)) + lado * math.sin(b) * rx + baja * (1 - math.cos(b)) * rz)
    soga(c, 'lazada', pts, .0112, M['soga'], 'soga', .0150)
    c.tubo('amarre', [q + baja * .012 + (lado * math.cos(a) * .024 + x * math.sin(a) * .034) + baja * .010 * a / TAU for a in rango(0, TAU * 2, 24)], .0068, M['soga'], 'soga', 6, angulo=80)
    o = q + lado * .030 + x * .034
    soga(c, 'lazo', [o + lado * .102 * math.sin(a) + baja * (.452 - math.cos(a) * .126) + x * .006 * math.sin(a * 2) for a in rango(0, TAU, 40)], .0112, M['soga'], 'lazo')
    soga(c, 'cabo', [q + x * .012, q + lado * .024 + x * .028 + baja * .10, q + lado * .030 + x * .034 + baja * .20, o + baja * .335], .0112, M['soga'], 'lazo')
    for i in range(5):  # el nudo corredizo
        p = o + baja * (.256 + i * .0165)
        c.tubo('nudo', [p + (lado * math.cos(a) + x * math.sin(a)) * .0180 + baja * .006 * math.sin(a) for a in rango(0, TAU, 12)], .0088, M['soga'], 'lazo', 7, angulo=80)
    soga(c, 'punta', [o + baja * .335 + lado * .012, o + baja * .362 - lado * .020 + x * .012, o + baja * .395 - lado * .030 + x * .014], .0100, M['soga'], 'lazo')
