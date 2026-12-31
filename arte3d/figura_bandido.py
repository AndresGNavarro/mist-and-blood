"""Cabeza y manos del bandido. Su lámina: referencias/enemigos/ladron.png. La cara se mide en milímetros desde los ojos."""
import math
from mathutils import Vector
from comun import Mat, TAU, azar, linea, mezcla, rango, suave, vista
from esculpir import Masa
from persona import D, F, O, espejo
import materiales as m

OJOS = 1.636
# De la quijada a la coronilla: altura, semiancho, frente y nuca.
CORTES = [(-104, 30, 78, -20), (-88, 46, 90, 14), (-66, 58, 92, 44), (-50, 64, 91, 66), (-36, 68, 90, 82), (-20, 71, 89, 94), (-5, 72, 88, 100), (10, 73, 89, 103), (27, 75, 88, 103),
          (45, 75, 84, 98), (60, 71, 77, 91), (74, 63, 65, 79), (86, 49, 48, 63), (95, 32, 30, 46), (100, 17, 14, 30), (102, .4, -7, 8)]


def pigmentos(M):
    n = Mat('tez')
    grano = n.ruido(n.pos, 170, 4, .6)
    v = n.mat('ADD', n.ejes(n.loc)[0], n.mat('MULTIPLY', n.mat('SUBTRACT', grano, .5), .10))
    M.agrega('tez', n, n.color((.050, .018, .012), (.42, .215, .135), v), .58, 0, grano, .0004, bisel=0)
    m.liso(M, 'marfil', (.27, .21, .15), (.56, .48, .36), .38, alto=0)
    m.liso(M, 'azabache', (.003, .002, .002), (.016, .009, .007), .5, alto=0)
    m.liso(M, 'iris', (.030, .015, .009), (.120, .066, .032), .3, alto=0)
    m.tela(M, 'manto', (.013, .011, .011), (.044, .036, .033), (.120, .098, .082), lodo=.5)
    m.tela(M, 'jira', (.022, .015, .012), (.072, .050, .038), (.165, .124, .094), lodo=.7)
    m.tela(M, 'calza', (.020, .014, .012), (.066, .047, .037), (.150, .112, .086), lodo=.8)
    m.tela(M, 'trapo', (.110, .088, .068), (.260, .215, .170), (.42, .36, .30), lodo=.5)
    m.cuero(M, 'cordel', (.050, .032, .022), (.145, .096, .066), (.30, .21, .15))
    m.cuero(M, 'suela', (.012, .008, .006), (.040, .026, .019), (.12, .085, .06))
    m.liso(M, 'doblez', (.050, .026, .006), (.095, .050, .012), .9, alto=0)
    m.liso(M, 'fondo', (.008, .007, .007), (.026, .023, .022), .9, alto=0)
    m.metal(M, 'anilla', (.075, .070, .066), (.21, .20, .19), (.52, .49, .45), rug=(.34, .55))
    m.metal(M, 'corte', (.16, .15, .14), (.40, .385, .36), (.80, .77, .71), rug=(.25, .42))


def punto(x, y, z):
    return Vector((x * .001, y * .001, OJOS + z * .001))


def craneo(z):
    for a, b in zip(CORTES, CORTES[1:]):
        if z <= b[0]:
            t = max(0, (z - a[0]) / (b[0] - a[0]))
            return [mezcla(p, q, t) for p, q in zip(a[1:], b[1:])]
    return CORTES[-1][1:]


def anillo(g, z, sale=0):
    """La cabeza sin facciones, vista a la altura z y `sale` milímetros por fuera."""
    r, frente, nuca = craneo(z)
    return math.sin(g) * (r + sale), (nuca - frente) / 2 - ((nuca + frente) / 2 + sale) * math.cos(g)


def cara(g, z):
    """Entrecejo apretado: el arco de la ceja baja hacia la nariz y hunde los ojos."""
    x, y = anillo(g, z)
    u = abs(x)

    def bulto(cx, cz, w, h):
        return math.exp(-((u - cx) / w) ** 2 - ((z - cz) / h) ** 2)
    f = suave(0, .6, math.cos(g))
    cuenca, arco = bulto(31, 0, 19, 10), bulto(24, 11 + (u - 24) * .34, 24, 7)
    pomulo, sien, puente = bulto(43, -22, 19, 12), bulto(63, 6, 10, 20), bulto(0, -20, 9, 26)
    bolsa, ceno = bulto(32, -12, 15, 3), bulto(5.5, 13, 1.7, 9)
    y -= f * (7.5 * arco - 8.5 * cuenca + 7 * pomulo - 4 * sien + 15 * puente + 15 * bulto(0, -35, 11, 9) - 1.3 * bolsa - 2.6 * ceno + 3.5 * bulto(0, 9, 5, 6))
    luz = .55 + f * (.20 * pomulo + .16 * arco - .36 * cuenca - .12 * sien + .26 * puente - .22 * bolsa - .55 * ceno - .30 * bulto(46, 6, 14, 7)) - .30 * suave(16, 40, z)
    return punto(x, y, z), (luz, z * .001)


def rostro(c, M):
    """Solo lo que asoma entre la cofia y el pañuelo."""
    angulos = rango(0, 1.0, 20) + rango(1.0, 1.75, 6)[1:]
    c.superficie('rostro', cara, [-a for a in angulos[:0:-1]] + angulos, rango(-60, 44, 22), M['tez'], 'cabeza', mira='eje', angulo=84)
    c.torno('cuello', [(.100, 0), (.082, .04), (.074, .08), (.070, .115), (.060, .125)], (0, .010, 1.44), (0, -.05, 1), M['manto'], lambda p: {'pecho': 1 - suave(1.46, 1.55, p.z), 'cabeza': suave(1.46, 1.55, p.z)}, 14)

    def sobre(x, z, sale=0):
        p = cara(math.asin(min(1, x / craneo(z)[0])), z)[0]
        return punto(x, p.y * 1000 - sale, z)

    def raya(nombre, puntos, radios, material, lados=6):
        c.tubo(nombre, [sobre(*p) for p in puntos], [r * .001 for r in radios], M[material], 'cabeza', lados, espejo=True, angulo=83)

    def ojo(u, v):  # entornado: el párpado de arriba lo corta recto
        h = (1 - u * u) ** .7
        return sobre(31 + u * 14.5, 1.9 * u + .3 + h * (-3.0 + v * 6.0) - .7 * v * (1 - u), 1.7 + h * (2.3 + 1.2 * math.sin(math.pi * v))), (u, v)
    c.superficie('ojo', ojo, rango(-1, 1, 12), rango(0, 1, 4), M['marfil'], 'cabeza', espejo=True, mira='eje', angulo=80)
    c.tubo('párpado', [ojo(u, 1)[0] + Vector((0, -.0006, .0004)) for u in rango(-1.0, 1.0, 12)], [.0008 + .0013 * math.sin(math.pi * (i / 12) ** .8) for i in range(13)], M['azabache'], 'cabeza', 6, espejo=True, angulo=82)
    c.tubo('párpado.b', [ojo(u, 0)[0] for u in rango(-1, 1, 10)], [.0005 + .0005 * math.sin(math.pi * i / 10) for i in range(11)], M['azabache'], 'cabeza', 5, espejo=True, angulo=82)
    for lado in (-1, 1):
        p = sobre(30.5, .2, 5.5)
        p.x *= lado
        n = Vector((.30 * lado, -1, .02)).normalized()
        c.torno('iris', [(.0055, -.002), (.0052, 0), (.0030, .0008), (.0001, .0008)], p, n, M['iris'], 'cabeza', 14)
        c.torno('pupila', [(.0026, 0), (.0016, .0006), (.0001, .0007)], p + n * .0009, n, M['azabache'], 'cabeza', 10)
        c.torno('brillo', [(.0012, 0), (.0001, .0004)], p + n * .0017 + Vector((-.0012, 0, .0014)), n, M['marfil'], 'cabeza', 6)
    raya('ceja', [(8, 5.5, 1.2), (14, 7.5, 2.4), (23, 12, 2.8), (33, 17.5, 2.6), (43, 21.5, 2.2), (52, 22.5, 1.4), (58, 20, 0)], [1.0, 3.2, 3.9, 3.8, 3.2, 2.2, .3], 'azabache', 7)
    raya('ceño', [(5.5, 7, .1), (5, 14, .2), (7, 21, 0)], [.2, .75, .1], 'azabache', 5)
    raya('ojera', [(17, -7, .1), (25, -11.5, .3), (35, -12.5, .3), (45, -8.5, .1)], [.1, .55, .5, .1], 'azabache', 5)


def cofia(c, M):
    """Gorro de lino ceñido: una banda doblada en la orilla y la costura al centro."""
    def borde(g):
        q = abs(g)
        return 25 + 3.5 * math.exp(-((g - .12) / .10) ** 2) - 26 * suave(.25, 1.45, q) - 34 * suave(1.5, 2.8, q)

    def paño(g, t):
        z0 = borde(g)
        z = z0 + (101.5 - z0) * math.sin(t * math.pi / 2) ** .95
        banda = suave(.115, .095, t)
        sale = 4.2 + 2.6 * banda * suave(-.02, .02, t) + 1.4 * azar(g * 4, z * .035, 3) - 1.2 * math.exp(-((t - .125) / .016) ** 2) - 1.6 * math.exp(-(math.sin(g) / .022) ** 2) * (math.cos(g) > 0) * suave(.1, .2, t)
        return punto(*anillo(g, z, sale), z + 3), (g * .08, z * .001)
    c.superficie('cofia', paño, rango(-math.pi, math.pi, 44), [0, .03, .06, .09, .115, .14, .2, .28, .38, .5, .62, .75, .88, 1], M['lino'], 'cabeza', cu=True, mira='eje', angulo=60)
    c.tubo('canto', [paño(g, 0)[0] for g in rango(-1.7, 1.7, 36)], .0021, M['lino'], 'cabeza', 6)
    c.tubo('costura.c', [paño(.012 * math.sin(t * 9), t)[0] + Vector((0, -.0012, .0004)) for t in rango(.125, .98, 18)], .0019, M['lino'], 'cabeza', 5)
    for s in (-1, 1):  # la cinta con que se ata baja por la sien
        c.tubo('cinta', [punto(s * 73, -34, 6), punto(s * 75, -30, -12), punto(s * 74, -27, -34)], .0022, M['lino'], 'cabeza', 5)


def en_panuelo(g, t):
    """Tenso sobre la nariz, con los dobleces saliendo de ella, y la punta suelta hacia el pecho."""
    q = abs(g)
    z0 = -15 - 9 * suave(.15, 1.1, q)
    z = z0 - t * mezcla(142, 52, min(1, q / 1.85) ** 1.15)
    R = mezcla(77, 66, suave(-45, -140, z))
    Y = 104 + 17 * suave(-14, -36, z) - 13 * suave(-52, -104, z) + 12 * suave(-104, -150, z)
    co = math.cos(g)
    y = -Y * co ** 1.25 if co > 0 else 40 * -co
    x = math.sin(g) * R
    rumbo, lejos = math.atan2(q * 74, 4 - (z + 18)), math.hypot(q * 74, z + 18)
    n = 9.0 * (1 - abs(math.sin(rumbo * 4.6 + (g > 0) * .9 + azar(g * 2, z * .02) * 1.2))) ** 1.7 * suave(6, 40, lejos) * suave(0, .22, q) * suave(1.5, .7, q) + 3.5 * azar(g * 3, z * .03, 8) * suave(.1, .5, t)
    n += 2.5 * math.sin(z * .16 + g * 4) * suave(-80, -120, z)
    return punto(x + math.sin(g) * n, y - max(0, co) * n, z), (g * .09, .14 * (1 - t))


def panuelo(c, M):
    pesos = lambda p: {'cabeza': suave(1.485, 1.555, p.z), 'pecho': 1 - suave(1.485, 1.555, p.z)}
    tela = c.superficie('pañuelo', en_panuelo, rango(-1.85, 1.85, 48), [0, .04] + rango(.09, 1, 14), M['ocre'], pesos, grosor=.003, angulo=66, mira='eje')
    c.tubo('orillo', [en_panuelo(g, 0)[0] for g in rango(-1.8, 1.8, 40)], .0024, M['ocre'], pesos, 6)
    # Los dobleces hondos van a tinta: nacen junto a la nariz y se abren hacia la mejilla y el pecho.
    dibujo = []
    for s in (-1, 1):
        for puntos, ancho in (([(10, -30), (30, -34), (56, -31)], 2.0), ([(12, -39), (32, -50), (58, -56)], 2.6), ([(22, -58), (40, -72), (60, -80)], 2.0), ([(9, -50), (20, -76), (38, -100)], 2.6), ([(5, -72), (11, -102), (20, -126)], 2.0), ([(34, -88), (46, -98), (56, -102)], 1.5)):
            corre = 3 if s < 0 else 0  # que no quede como espejo
            dibujo += linea([(s * x * .001, (z - corre + (x * .12 if s < 0 else 0)) * .001) for x, z in puntos], ancho * .001, curva=6, punta=.05)
    c.calco('doblez', tela, dibujo, M['doblez'], saca=.0009, **vista((0, 0, OJOS)))


# Altura, radio a lo ancho, frente, nuca y medio claro de la abertura. La orilla cae detrás de la frente: se ve casi toda la cofia.
CAPUCHA = [(1.462, .150, .126, .150, .052), (1.492, .136, .124, .146, .072), (1.525, .126, .122, .146, .088), (1.562, .120, .121, .148, .098), (1.602, .1175, .120, .151, .1035), (1.645, .1165, .117, .154, .1030), (1.682, .1140, .112, .156, .096),
           (1.710, .1080, .104, .154, .083), (1.730, .1000, .096, .149, .064), (1.744, .0915, .0885, .142, .038), (1.753, .0830, .081, .133, 0), (1.764, .0680, .066, .118, 0), (1.773, .0480, .046, .094, 0), (1.779, .0240, .022, .066, 0), (1.780, .0010, .001, .040, 0)]
JUNTA = 10  # la fila donde se cierra la abertura


def en_capucha(t, i):
    """t va de una orilla a la otra por detrás; i es la fila, de abajo hacia arriba, y admite fracciones."""
    j = min(int(i), len(CAPUCHA) - 2)
    z, rx, frente, nuca, claro = (mezcla(p, q, i - j) for p, q in zip(CAPUCHA[j], CAPUCHA[j + 1]))
    if j == JUNTA - 1:
        claro = CAPUCHA[j][4] * math.sqrt(max(0, 1 - (i - j) ** 2))  # arriba la abertura es redonda
    a = math.asin(min(.93, claro / rx))
    g = a + t * (TAU - 2 * a)
    s, co = math.sin(g), math.cos(g)
    grande = suave(.02, .10, rx)
    # Los dobleces nacen en la punta y bajan en diagonal hacia la quijada.
    atras = max(0, -co)
    n = grande * (.0075 * (1 - abs(math.sin(3.4 * g * (1 if s > 0 else -1) + (z - 1.6) * 24))) ** 1.6 * suave(-.75, .15, -co) + .0060 * azar(g * 2.4, z * 11, 5) + .0035 * math.sin(17 * g + z * 30) * suave(1.60, 1.48, z))
    n += .0040 * grande * math.exp(-(min(t, 1 - t) / .035) ** 2)  # el dobladillo abulta la orilla
    x, y = s * (rx + n), -co * ((frente if co > 0 else nuca) + n)
    cola = math.exp(-((y - .150) / .060) ** 2 - ((z - 1.712) / .044) ** 2 - (x / .070) ** 2)
    p = Vector((x - .030 * cola, y + .105 * cola, z - .150 * max(0, y) ** 1.05 - .026 * cola - .060 * cola ** 4))
    p.z -= .012 * suave(.6, 0, abs(t - .5) * 2) * suave(1.70, 1.60, z) * atras
    return p, (g * .13, z)


def peso_capucha(p):
    h = suave(1.495, 1.583, p.z)
    return {'cabeza': h, 'pecho': 1 - h}


def capucha(c, M):
    filas = [i / 2 for i in range(2 * JUNTA + 1)] + list(range(JUNTA + 1, len(CAPUCHA)))
    c.superficie('capucha', en_capucha, [0, .02, .05] + rango(.09, .91, 30) + [.95, .98, 1], filas, M['manto'], peso_capucha, grosor=.005, solo_borde=False, mira='eje', angulo=74)
    filo = [JUNTA - 1 + q for q in (.3, .55, .75, .88, .96, 1)]
    lado, otro = ([en_capucha(q, i)[0] for i in rango(0, JUNTA - 1, 24) + filo] for q in (0, 1))
    n = len(lado) * 2 - 1
    c.tubo('orilla', [p + Vector((0, -.001, 0)) for p in lado + otro[-2::-1]], [.0058 + .0030 * azar(i * .55, 2) + .0012 * math.sin(i * 1.9) for i in range(n)], M['manto'], peso_capucha, 8, angulo=80)
    centro = [en_capucha(0, i)[0].lerp(en_capucha(1, i)[0], .5) for i in rango(JUNTA, 13.9, 10)] + [en_capucha(.5, i)[0] for i in rango(13.6, 3, 28)]
    for d in (-.0045, .0045):  # la costura corre de la frente a la punta, con un lomo de cada lado
        c.tubo('costura', [p + Vector((d, 0, .0010)) for p in centro], .0026, M['manto'], peso_capucha, 5)


def embozo(c, M):
    """Las vueltas de tela que se juntan en el cuello y bajan hacia el broche."""
    for k, (z, rx, ry, gr, inc, corre) in enumerate(((1.500, .112, .112, .019, .022, .2), (1.478, .134, .124, .023, .034, .5), (1.455, .156, .134, .021, .040, .1), (1.437, .176, .142, .016, .036, .8))):
        pts, rad = [], []
        for a in rango(math.pi, math.pi + TAU, 40):
            pts.append(Vector((math.sin(a) * rx - .010 * math.cos(a), .012 - math.cos(a) * ry, z - inc * math.cos(a + .28) + .007 * math.sin(a * 3 + k * 2 + corre))))
            rad.append(gr * (1 + .20 * math.sin(a * 2 + k * 2.3) + .13 * math.sin(a * 5 + k) + .10 * math.sin(a * 9 + k * 4)))
        c.tubo(f'embozo{k}', pts, rad, M['manto'], lambda p: {'pecho': 1}, 9, angulo=80)


def _piel(c, M, P, masa, lado, caras, material='tez'):
    """La mano se esculpe en milímetros desde la muñeca: X hacia el pulgar, Y hacia la palma y Z hacia los dedos."""
    v, f = masa.piel(caras)
    pts = [P.MUNECA + F * p.x * .001 - O * p.y * .001 + D * p.z * .001 for p in v]
    if lado == 'R':
        pts, f = [espejo(p) for p in pts], [q[::-1] for q in f]
    c.malla('mano.' + lado, pts, f, [[(.52 + .0022 * (v[i].z % 7) - .12 * suave(8, -14, v[i].y) * 0, v[i].z * .001) for i in q] for q in f], M[material], 'mano.' + lado, angulo=74, mira=None)


def puno():
    """Un puño cerrado sobre un mango, que pasa por (12, 78) a lo largo de X."""
    A = Masa((-54, -34, -26), (62, 58, 122), 2.5)
    A.pon(A.cordon([(0, -4, -22), (0, -5, 14)], [23, 25], aplasta=((0, 1, 0), .74)))
    A.pon(A.huevo((1, -8, 46), (39, 14, 44)), 10)
    A.pon(A.huevo((27, 6, 34), (17, 16, 26)), 9)
    for i, (x, r) in enumerate(((-29, 7.8), (-10, 8.9), (9.5, 9.3), (28.5, 9.1))):
        k = (.90, .98, 1.0, .97)[i]
        pts = [(x * .9, -9, 62), (x, -15, 84)] + [(x, 12 - 26 * k * math.cos(a), 78 + 26 * k * math.sin(a)) for a in (.62, 1.45, 2.3, 3.2, 3.95)]
        A.pon(A.cordon(pts, [10, r * 1.18, r, r * 1.06, r * .95, r * .92, r * .80]), 3.5)
    A.pon(A.cordon([(26, 2, 22), (42, 12, 40), (45, 28, 57), (35, 40, 71), (22, 43, 80)], [15, 12.5, 10.5, 9.8, 8.2]), 5)
    return A


def manos(c, M, P):
    _piel(c, M, P, puno(), 'R', 1800)
    # La izquierda va abierta, tanteando: dedos separados y a medio doblar.
    B = Masa((-62, -40, -26), (86, 80, 178), 2.6)
    B.pon(B.cordon([(0, 0, -22), (0, -1, 14)], [23, 25], aplasta=((0, 1, 0), .74)))
    B.pon(B.huevo((0, 0, 46), (39, 15, 45)), 10)
    B.pon(B.huevo((25, 9, 34), (17, 15, 27)), 8)
    for x, z, largo, abre, dobla, r in ((-29, 74, 58, -17, .62, 7.4), (-10, 82, 74, -7, .44, 8.4), (10, 85, 79, 5, .36, 8.8), (29, 82, 71, 17, .28, 8.5)):
        pts, a = [(x * .85, -2, 52), (x, -6, z)], dobla
        for tramo, mas in ((.44, .42), (.32, .46), (.24, .30)):
            u, v, h = pts[-1]
            pts.append((u + abre * tramo, v + largo * tramo * math.sin(a), h + largo * tramo * math.cos(a)))
            a += mas
        B.pon(B.cordon(pts, [11, r * 1.22, r * 1.04, r * .96, r * .76]), 5)
    B.pon(B.cordon([(24, 6, 20), (42, 15, 40), (58, 25, 57), (67, 36, 74), (68, 46, 87)], [15, 13, 10.6, 9.4, 7.8]), 7)
    _piel(c, M, P, B, 'L', 1700)
