"""Rostro, cabello, manos y calzado de la Velada. La cara y los dedos se miden en milímetros."""
import math
from mathutils import Vector
from comun import Mat, TAU, azar, mezcla, rango, suave
from esculpir import Masa
from persona import D, F, O, espejo
from telas_velada import curva_de, lineal
import materiales as m

ESCALA = 1.06  # el guante engorda un poco la mano
APOYO = Vector((19, 27, 87)) * ESCALA  # dónde descansa la anilla dentro de los dedos: pulgar, palma y punta


def pigmentos(M):
    mat = Mat('tez')
    grano = mat.ruido(mat.pos, 183, 4, .6)
    v = mat.mat('ADD', mat.ejes(mat.loc)[0], mat.mat('MULTIPLY', mat.mat('SUBTRACT', grano, .5), .05))
    M.agrega('tez', mat, mat.color((.120, .058, .044), (.68, .455, .345), v), .60, 0, grano, .0003, bisel=0)
    m.liso(M, 'marfil', (.38, .32, .25), (.80, .72, .60), .38, alto=0)
    m.liso(M, 'azabache', (.003, .002, .002), (.020, .013, .011), .47, alto=0)
    m.liso(M, 'labio', (.150, .050, .044), (.36, .150, .125), .50, alto=.0002)
    m.liso(M, 'iris', (.030, .020, .012), (.130, .092, .048), .3, alto=0)
    m.pelo(M, a=(.004, .003, .004), b=(.040, .029, .026))
    m.cuero(M, 'guante', (.007, .006, .007), (.022, .020, .022), (.088, .080, .078))
    m.cuero(M, 'calzado', (.055, .040, .030), (.165, .125, .092), (.34, .27, .20))


def punto(x, y, z):
    return Vector((x * .001, y * .001, 1.636 + z * .001))


# Altura desde el ojo, semiancho, frente y nuca. Óvalo largo, mentón fino y frente alta.
CORTES = [
    (-102, 3, 62, -52), (-99, 15, 79, -30), (-94, 26, 87, -10), (-86, 31, 89, 14), (-72, 41, 89, 42), (-58, 49, 89, 58),
    (-41, 57, 88, 76), (-21, 65, 87, 91), (-9, 68, 86, 98), (6, 68, 85, 100), (20, 69, 87, 102), (42, 70, 85, 101),
    (66, 64, 73, 90), (85, 52, 56, 71), (99, 31, 30, 44), (106, .4, -6, 7),
]


def perfil(z, k):
    for a, b in zip(CORTES, CORTES[1:]):
        if z <= b[0]:
            return mezcla(a[k], b[k], (z - a[0]) / (b[0] - a[0]))
    return CORTES[-1][k]


def cara(a, z):
    x = math.sin(a) * perfil(z, 1)
    u, co = abs(x), math.cos(a)
    y = mezcla(-perfil(z, 2), perfil(z, 3), (1 - co) / 2)

    def forma(cx, cz, w, h):
        return math.exp(-(((u - cx) / w) ** 2) - ((z - cz) / h) ** 2)
    # Pómulo alto, mejilla hundida y cuenca profunda: el cansancio se dibuja con volumen.
    orbita = forma(30, 1, 19, 12)
    arco = forma(31, 15 + 3 * math.sin((u - 20) / 12), 25, 6)
    pomulo = forma(43, -19 + (u - 42) * .36, 18, 12)
    sien, hueco = forma(60, 9, 12, 24), forma(43, -46, 14, 16)
    puente, ojera = forma(0, -19, 7, 25), forma(31, -12 + (u - 30) ** 2 * .015, 15, 3)
    surco = forma(20 - (z + 42) * .30, -50, 3, 12)
    volumen = -7.4 * orbita + 4.4 * arco + 7.2 * pomulo - 3 * sien - 3.4 * hueco - 1.0 * ojera - 1.0 * surco
    volumen += 15.5 * puente + 13.5 * forma(0, -35, 9, 8) + 7.5 * forma(9, -38, 5.5, 5)
    volumen += 4.5 * forma(0, -43, 6, 5) - 1.4 * forma(0, -51, 3, 5) + 4 * forma(0, -58, 20, 10) - 2.4 * forma(0, -74, 17, 4) + 5.2 * forma(0, -89, 15, 9)
    f = suave(0, .6, co)
    valor = .60 + f * (.20 * pomulo - .37 * orbita + .13 * arco - .10 * sien - .08 * hueco - .13 * ojera + .20 * puente - .07 * surco
                       - .22 * forma(8, -44, 13, 4) - .15 * forma(0, -74, 18, 4) + .08 * forma(0, -89, 14, 8) - .22 * suave(34, 64, z)) - .26 * suave(-86, -101, z)
    return punto(x, y - f * volumen, z), (valor, z * .001)


def rostro(c, M):
    angulos = rango(0, 1.17, 25) + rango(1.17, math.pi, 13)[1:]
    alturas = sorted({q[0] for q in CORTES} | set(range(-90, 32, 4)))
    c.superficie('rostro', cara, [-a for a in angulos[:0:-1]] + angulos, alturas, M['tez'], 'cabeza', cu=True, angulo=84)

    def sobre(x, z, sale=0):
        p = cara(math.asin(x / perfil(z, 1)), z)[0]
        return punto(x, p.y * 1000 - sale, z)

    def curva(nombre, puntos, radios, material):
        c.tubo(nombre, [sobre(*p) for p in puntos], [r * .001 for r in radios], M[material], 'cabeza', 7, espejo=True, angulo=83)

    # Párpado pesado. La mirada va hacia lo alto, como en la lámina.
    def ojo(u, v):
        x, h = 30 + u * 14, (1 - u * u) ** .78
        z = .5 * u + .5 + h * (-4.1 + v * 9.4)
        return sobre(x, z, 2.0 + h * (2.6 + 1.2 * math.sin(math.pi * v))), (u, v)
    c.superficie('ojo', ojo, rango(-1, 1, 12), rango(0, 1, 5), M['marfil'], 'cabeza', espejo=True, mira='eje', angulo=80)
    for v in (0, 1):
        c.tubo('párpado', [ojo(u, v)[0] for u in rango(-1, 1, 12)], [.0006 + (.0012 if v else .0006) * math.sin(math.pi * i / 12) for i in range(13)], M['azabache' if v else 'labio'], 'cabeza', 6, espejo=True, angulo=82)

    def tapa(u, t):  # el pliegue de piel sobre el ojo
        h = (1 - u * u) ** .7
        p = ojo(u, 1)[0].lerp(sobre(30 + u * 15, 6.5 + 4.6 * h + .4 * u, 1.4), t)
        p.y -= .0012 * math.sin(math.pi * t) * h
        return p, (.46 + .16 * math.sin(math.pi * t) * h, t)
    c.superficie('tapa', tapa, rango(-1, 1, 12), rango(0, 1, 4), M['tez'], 'cabeza', espejo=True, mira='eje', angulo=80)
    for lado in (-1, 1):
        centro = sobre(30 + 1.2 * lado, 2.2, 5.9)
        centro.x *= lado
        n = Vector((.30 * lado, -1, .16)).normalized()
        c.torno('iris', [(.0053, -.002), (.0050, 0), (.0028, .0008), (.0001, .0008)], centro, n, M['iris'], 'cabeza', 16)
        c.torno('pupila', [(.0027, 0), (.0018, .0006), (.0001, .0007)], centro + n * .0009, n, M['azabache'], 'cabeza', 12)
        c.torno('reflejo', [(.0012, 0), (.0001, .0004)], centro + n * .0017 + Vector((-.0010, 0, .0014)), n, M['marfil'], 'cabeza', 7)
    curva('ceja', [(10, 16.5, .4), (15, 18, 1.4), (25, 19.5, 1.8), (36, 20.5, 1.8), (44, 18, 1.7), (52, 12.5, 1.4), (56, 9, 0)], [.5, 1.7, 2.1, 2.1, 1.6, 1.0, .2], 'azabache')
    curva('aleta', [(3.6, -42, .5), (6.5, -41.5, 1.5), (10, -40, 1.8), (13, -39.5, 1.0), (14.6, -41, 0)], [.4, 1.0, 1.3, .9, .2], 'azabache')
    curva('pestaña', [(36, 5, 3), (41, 4, 2.4), (45, 1.6, 2), (48.5, 2.2, 1)], [.5, 1.0, .8, .1], 'azabache')

    def boca(u, t):
        x, b = u * 19.5, 1 - u * u
        z = -64.5 + 2.6 * b + b * (t * 7.4 + 1.6 * math.sin(7 * abs(u)) * max(0, t)) - 1.0 * (1 - b)
        return sobre(x, z, .9 + b * (2.4 + 3.2 * math.sin(math.pi * abs(t)))), (u, t)
    c.superficie('labios', boca, rango(-1, 1, 18), rango(-1, 1, 8), M['labio'], 'cabeza', mira='eje', angulo=78)
    c.tubo('boca', [boca(u, 0)[0] + Vector((0, -.0016, 0)) for u in rango(-1, 1, 18)], [.0004 + .0007 * (1 - u * u) for u in rango(-1, 1, 18)], M['azabache'], 'cabeza', 6, angulo=80)

    def garganta(g, z):
        """Cuello largo con los dos tendones que bajan a la clavícula y el principio del pecho."""
        s, co = math.sin(g), math.cos(g)
        abre = suave(1.475, 1.40, z)
        r = mezcla(.0470, .0515, suave(1.52, 1.60, z)) + .060 * abre
        x, frente = s * r, max(0, co)
        baja = (1.60 - z) / .16
        tendon = math.exp(-((abs(x) - mezcla(.036, .010, min(1, baja))) / .009) ** 2) * frente * suave(1.445, 1.48, z)
        clavicula = math.exp(-((z - (1.452 + .10 * abs(x))) / .008) ** 2) * suave(.012, .035, abs(x)) * frente
        y = -co * (r * (1.0 - .16 * abre)) + .012 - .004 * tendon - .005 * clavicula - .026 * abre * frente
        return Vector((x, y, z)), (.44 + .18 * tendon + .20 * clavicula - .10 * suave(1.545, 1.59, z), z)
    c.superficie('garganta', garganta, rango(-math.pi, math.pi, 36), [1.385, 1.405, 1.42, 1.432, 1.442, 1.452, 1.462, 1.475, 1.49, 1.51, 1.53, 1.55, 1.572, 1.595], M['tez'],
                 lambda p: {'pecho': 1 - suave(1.46, 1.56, p.z), 'cabeza': suave(1.46, 1.56, p.z)}, cu=True, mira='eje', angulo=80)


def cabello(c, M):
    # Casquete partido al centro; debajo del velo nunca asoma el cráneo.
    def casco(u, z):
        a0 = lineal(z, [(-105, 1.45), (-50, 1.28), (-20, 1.10), (8, .96), (30, .82), (45, .66), (60, .36), (70, .10), (76, 0), (106, 0)])
        a = mezcla(a0, TAU - a0, u)
        p = cara(a, max(-60, min(105, z)))[0]
        n = Vector((math.sin(a), -math.cos(a), 0))
        raya = math.exp(-(math.sin(a) / .10) ** 2) * suave(20, 90, z)
        p += n * (.0085 + .0018 * math.sin(a * 23 + z * .03) - .005 * raya)
        p.z = 1.636 + z * .001 + .006 * suave(60, 106, z)
        return p, (a * .09, z * .001)
    c.superficie('casco', casco, rango(0, 1, 40), [-105, -80, -50, -20, 8, 30, 45, 60, 74, 86, 95, 101, 105.5], M['pelo'], 'cabeza', mira='eje', angulo=80)

    def baja(p):
        h = suave(1.47, 1.57, p.z)
        return {'cabeza': h, 'pecho': 1 - h}

    def mecha(pts, radios, pasos=2, onda=0, fase=0):
        n = (len(pts) - 1) * pasos
        V = []
        for i in range(n + 1):
            x = i / pasos
            p = Vector(curva_de([(*q, r) for q, r in zip(pts, radios)], x)[:3])
            k = onda * suave(1.5, 4, x)
            V.append((p + Vector((k * math.sin(x * 2.3 + fase), k * .6 * math.cos(x * 2.3 + fase), 0))) * .001)
        R = [max(.0002, curva_de([(r,) for r in radios], i / pasos)[0] * .001) for i in range(n + 1)]
        c.tubo('mechón', V, R, M['pelo'], baja, 5, angulo=84)
    for lado in (-1, 1):
        for i in range(6):
            d, w = 7 * i, lambda k: 4 * math.sin(k * 1.9 + i * 1.3 + lado)
            mecha([(2 * lado, -84 + d, 1712 + 5 * i), (24 * lado, -92 + d, 1706 + 5 * i), (47 * lado, -88 + d, 1682 + 5 * i), (63 * lado, -74 + d, 1650 + 4 * i), ((71 + w(1)) * lado, -60 + d, 1618), ((72 + w(2)) * lado, -50 + d, 1584), ((68 + w(3)) * lado, -45 + d, 1552 - 3 * i), ((66 + w(4)) * lado, -46 + d, 1518 - 5 * i)],
                  [4, 8, 9.5, 9, 8.5, 8, 6.5, .6], 2, 3.5, i * 1.1)
        for i in range(4):  # la melena de atrás tapa la nuca
            mecha([((66 - 5 * i) * lado, 6 + 24 * i, 1640), ((71 - 5 * i) * lado, 12 + 24 * i, 1600), ((69 - 7 * i) * lado, 16 + 22 * i, 1560), ((66 - 8 * i) * lado, 14 + 20 * i, 1520), ((68 - 9 * i) * lado, 12 + 19 * i, 1484)], [9, 13, 13, 11, 6], 2, 2.5, i)
        # Los cabellos sueltos que se escapan junto a la cara.
        for i, largo in enumerate((0, 26, 50)):
            f = 3 * i
            mecha([(lado * 30, -95 + f, 1700), (lado * (50 + f), -91 + f, 1672), (lado * (61 + f), -80 + f, 1640), (lado * (59 + f), -80 + f, 1606), (lado * (66 + f), -76 + f, 1574), (lado * (59 + f), -78, 1546 - largo * .5), (lado * (68 + f), -82, 1520 - largo)],
                  [2, 3.4, 3.6, 3.2, 2.6, 1.8, .2], 2, 4.5, i * 1.7 + lado)


def al_modelo(P, v, lado='R'):
    """De la mano en milímetros (pulgar, palma, dedos) al cuerpo con los brazos en su postura de modelado."""
    p = P.MUNECA + F * (v[0] * .001) - O * (v[1] * .001) + D * (v[2] * .001)
    return p if lado == 'L' else espejo(p)


def manos(c, M, P):
    def piel(masa, lado, caras):
        v, f = masa.piel(caras)
        pts = [al_modelo(P, p * ESCALA, lado) for p in v]
        # La malla sale con el frente hacia afuera en la mano derecha; la izquierda es su reflejo.
        f = [q[::-1] for q in f] if lado == 'L' else f
        c.malla('mano.' + lado, pts, f, [[(v[i].x * .001, v[i].z * .001) for i in q] for q in f], M['guante'], 'mano.' + lado, angulo=76, mira='fuera')

    # Derecha: los dedos hacen gancho y la anilla queda alrededor del índice y el medio, con el pulgar encima.
    A = Masa((-52, -36, -30), (74, 74, 134), 2.3)
    A.pon(A.huevo((0, 0, 6), (25, 19, 36)))
    A.pon(A.huevo((0, -1, 46), (38, 16, 40)), 10)
    A.pon(A.huevo((22, 9, 36), (17, 15, 28)), 8)
    for x, z, r, largo in ((-28, 66, 7.8, .84), (-9.5, 73, 8.7, .97), (9.5, 76, 9.1, 1.0), (28.5, 72, 8.7, .94)):
        pts, a = [(x * .85, -4, 42), (x, -7, z)], .62
        for l, dobla in ((38, 0), (25, 1.42), (20, 1.02)):
            a += dobla
            u, v, h = pts[-1]
            pts.append((u - x * .012 * l * .1, v + l * largo * math.sin(a), h + l * largo * math.cos(a)))
        A.pon(A.cordon(pts, [11, r * 1.22, r * 1.08, r * .98, r * .84]), 4)
    A.pon(A.cordon([(22, 8, 22), (38, 19, 44), (47, 31, 66), (47, 39, 84), (43, 44, 98)], [15, 13, 11, 9.8, 8.2]), 6)
    piel(A, 'R', 2700)

    # Izquierda: descansa sobre la faja, con los dedos juntos y apenas vencidos.
    B = Masa((-58, -34, -30), (78, 84, 172), 2.4)
    B.pon(B.huevo((0, 0, 8), (25, 19, 36)))
    B.pon(B.huevo((0, 0, 48), (38, 16, 42)), 10)
    B.pon(B.huevo((22, 9, 38), (17, 14, 28)), 7)
    for x, z, r, largo, vence in ((-28, 70, 7.6, 60, .50), (-9.5, 79, 8.5, 76, .40), (9.5, 82, 8.9, 81, .30), (28.5, 78, 8.6, 74, .22)):
        pts, a = [(x * .85, -1, 44), (x, -3, z)], vence
        for parte, dobla in ((.45, 0), (.31, .30), (.24, .24)):
            a += dobla
            u, v, h = pts[-1]
            pts.append((u - x * .10 * parte, v + largo * parte * math.sin(a), h + largo * parte * math.cos(a)))
        B.pon(B.cordon(pts, [11, r * 1.16, r * 1.02, r * .94, r * .78]), 4)
    B.pon(B.cordon([(22, 8, 22), (39, 16, 44), (49, 23, 66), (51, 31, 83), (49, 38, 96)], [15, 13, 10.8, 9.4, 7.8]), 7)
    piel(B, 'L', 2300)

    # El guante sube arrugado por el antebrazo y termina en un borde vuelto. Arriba queda un poco de piel.
    largo = []
    for i, s in enumerate(rango(.372, .512, 28)):
        r = mezcla(.0425, .0298, suave(.37, .50, s))
        largo.append((s, r + .0024 * abs(math.sin(i * 1.12)) + (.0030 if i < 2 else 0), 0))
    P.manga(c, 'guante', [(.374, .037, 0), *largo, (.522, .0275, 0)], M['guante'], 18, onda=.0016)
    P.manga(c, 'antebrazo', [(.27, .043, 0), (.33, .041, 0), (.385, .0375, 0)], M['tez'], 14, onda=.0006)


def zapatos(c, M, P):
    horma = [(-.070, .004, .040), (-.062, .030, .066), (-.036, .040, .088), (-.004, .042, .098), (.026, .042, .090), (.058, .042, .074),
             (.092, .043, .062), (.122, .044, .055), (.148, .041, .049), (.170, .031, .042), (.184, .016, .034), (.189, .003, .024)]

    def pie(g, i):
        a, ancho, alto = horma[i]
        return Vector((P.TOBILLO.x + ancho * math.sin(g) + a * .06, P.TOBILLO.y - a, .012 + (alto - .012) * max(0, math.cos(g)) ** .78)), (.05 * g, a)

    def suela(u, i):
        a, ancho, _ = horma[i]
        x, z = ((-1, .013), (-1.05, .011), (-1.05, .002), (1.05, .002), (1.05, .011), (1, .013))[int(u)]
        return Vector((P.TOBILLO.x + x * (ancho + .001) + a * .06, P.TOBILLO.y - a * 1.012, z)), (.01 * u, a)
    c.superficie('zapato', pie, rango(-math.pi / 2, math.pi / 2, 16), range(len(horma)), M['calzado'], 'pie.L', espejo=True, angulo=68)
    c.superficie('suela', suela, range(6), range(len(horma)), M['cuero'], 'pie.L', espejo=True, angulo=35)
    for i in (4, 7):
        c.tubo('costura', [pie(g, i)[0] + Vector((0, 0, .001)) for g in rango(-1.45, 1.45, 14)], .0022, M['cuero'], 'pie.L', 5, espejo=True, angulo=85)
    P.pierna(c, 'media', [(.070, .040), (.11, .038), (.16, .039), (.25, .047), (.36, .054), (.45, .056)], M['lino_o'], 'pierna.L', 12, onda=.002)
