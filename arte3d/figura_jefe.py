"""Cabeza y manos del jefe de los bandidos: cofia de malla, pañuelo largo, capucha caída y guantes. No tiene lámina propia: su diseño está en output/Bandidos_mision_1.md.
La cara es la del bandido y se mide igual, en milímetros desde los ojos."""
import math
from mathutils import Vector
from comun import TAU, azar, linea, mezcla, rango, suave, vista
from figura_bandido import OJOS, _piel, punto, puno
from ropa_bandido import arruga

# La cofia, de abajo hacia arriba: altura, semiancho, frente y nuca. Cae sobre los hombros.
COFIA = [(-176, 138, 126, 136), (-152, 114, 112, 128), (-128, 98, 105, 119), (-104, 87, 99, 112), (-78, 81, 99, 107), (-48, 80, 100, 107), (-18, 81, 98, 109), (10, 83, 98, 114), (28, 84, 97, 113),
         (46, 82, 92, 107), (61, 76, 83, 99), (75, 67, 70, 86), (87, 53, 53, 69), (97, 36, 35, 51), (105, 18, 16, 30), (109, .6, -7, 8)]
CLARO = [(-124, 0), (-106, 33), (-82, 51), (-50, 61), (-15, 64), (4, 59), (17, 45), (25, 26), (30, 0)]  # medio ancho de la abertura de la cara


def entre(tabla, z):
    z = min(max(z, tabla[0][0]), tabla[-1][0])
    for a, b in zip(tabla, tabla[1:]):
        if z <= b[0]:
            return [mezcla(p, q, (z - a[0]) / (b[0] - a[0])) for p, q in zip(a[1:], b[1:])]


def en_cofia(g, z, sale=0.0):
    r, frente, nuca = entre(COFIA, z)
    co = math.cos(g)
    cae = 3.5 * math.sin(g * 5 + z * .05) * suave(-70, -150, z)  # abajo hace olas sobre la ropa
    return punto(math.sin(g) * (r + sale + cae), (nuca - frente) / 2 - ((nuca + frente) / 2 + sale + cae) * co, z)


def peso_cofia(p):
    h = suave(1.500, 1.585, p.z)
    return {'cabeza': h, 'pecho': 1 - h}


class Malla:
    """Cota de anillos de verdad. Cada uno es una orilla de dos caras: por dentro nadie lo ve."""

    def __init__(self):
        self.V, self.C, self.L = [], [], []

    def anillo(self, p, n, x, r, grueso, lados=7):
        y, o = n.cross(x), len(self.V)
        for i in range(lados):
            a = i / lados * TAU
            rumbo = x * math.cos(a) + y * math.sin(a)
            self.V += [p + rumbo * (r + grueso), p + rumbo * r + n * grueso * 1.25, p + rumbo * (r - grueso)]
        for i in range(lados):
            j = (i + 1) % lados
            for k in (0, 1):
                self.C.append([o + i * 3 + k, o + j * 3 + k, o + j * 3 + k + 1, o + i * 3 + k + 1])
                self.L.append([(i * .008, k * .004), (i * .008 + .008, k * .004), (i * .008 + .008, k * .004 + .004), (i * .008, k * .004 + .004)])

    def sobre(self, fn, g, z, dg, dz, r, grueso, fila, k, lados=7):
        """Un anillo sobre la superficie fn(g, z), recargado en su vecino: cada hilera se ladea al revés que la anterior."""
        p = fn(g, z)
        x, abajo = (fn(g + dg, z) - p).normalized(), (fn(g, z - dz) - p).normalized()
        n = abajo.cross(x).normalized()
        n = (n + x * ((.50 if fila % 2 else -.50) + .30 * azar(k * 2.2, fila)) + abajo * .30 * azar(k, fila * 3.1)).normalized()
        self.anillo(p + n * grueso, n, (x - n * x.dot(n)).normalized(), r * (1 + .14 * azar(k * 3.1, fila * 1.7)), grueso, lados)

    def cierra(self, c, nombre, material, pesos):
        return c.malla(nombre, self.V, self.C, self.L, material, pesos, angulo=150, mira=None)


def cofia(c, M):
    def forro(t, z):  # la tela oscura bajo los anillos
        claro = next((mezcla(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(CLARO, CLARO[1:]) if a[0] <= z <= b[0]), 0)
        a = math.asin(min(.95, claro / entre(COFIA, z)[0]))
        g = a + t * (TAU - 2 * a)
        return en_cofia(g, z), (g * .09, z * .001)
    alturas = [-176, -152, -128, -124, -115, -106, -94, -82, -66, -50, -32, -15, 4, 11, 17, 21, 25, 28, 30, 46, 61, 75, 87, 97, 105, 109]
    c.superficie('cofia', forro, rango(0, 1, 34), alturas, M['fondo'], peso_cofia, mira='eje', angulo=70)
    borde = [forro(0, z)[0] for z in rango(-122, 24, 24) + [27, 29, 29.8]]
    borde += [forro(1, z)[0] for z in ([29.8, 29, 27] + rango(24, -122, 24))]
    c.tubo('ribete.c', [p + Vector((0, -.0015, 0)) for p in borde], .0044, M['cuero'], peso_cofia, 7, angulo=80)
    # Hileras a la misma distancia sobre la nuca, de la coronilla a los hombros.
    m, z, fila = Malla(), 106.0, 0
    while z > -114:  # más abajo la tapan el vuelo y la cota
        r, frente, nuca = entre(COFIA, z)
        vuelta = math.pi * (r + (frente + nuca) / 2)
        n = max(5, round(vuelta / 21.5))
        for k in range(n):
            g = (k + .5 * (fila % 2)) / n * TAU
            p = en_cofia(g, z)
            claro = next((mezcla(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(CLARO, CLARO[1:]) if a[0] <= z <= b[0]), -9)
            if math.cos(g) > 0 and (abs(p.x) * 1000 < claro + 5 or abs(p.x * 1000 - corre(z)) < tapado(z) - 9):
                continue
            m.sobre(lambda a, h: en_cofia(a, h, 2.0), g, z, .03, 3.0, .0118, .0022, fila, k)
        a, b = entre(COFIA, z), entre(COFIA, z - 2)
        z -= 2 * 15.0 / math.hypot(2, b[2] - a[2])  # lo que baja al recorrer 15 mm de tela
        fila += 1
    m.cierra(c, 'anillos.c', M['anilla'], peso_cofia)


def corre(z):
    """Lo que se va de lado el pañuelo al bajar."""
    return 20 * suave(-95, -225, z)


def ancho_panuelo(z):
    return mezcla(76, 60, suave(-45, -190, z))


def tapado(z):
    """Medio ancho de lo que tapa el pañuelo a esa altura."""
    q = 1.6 * min(1, max(0, (214 + z + 14) / 152)) ** (1 / .95)
    return math.sin(min(q, math.pi / 2)) * ancho_panuelo(z) if -228 < z < -20 else 0


def en_panuelo(g, t):
    """Más largo que el de su gente: cae hasta el pecho y la punta se le va hacia su izquierda."""
    q = abs(g)
    z0 = -14 - 9 * suave(.15, 1.1, q)
    z = z0 - t * mezcla(214, 62, min(1, q / 1.60) ** .95)
    R = ancho_panuelo(z) * (1 - .09 * suave(1.0, 1.5, q))  # las orillas se meten bajo la malla
    Y = 104 + 17 * suave(-14, -36, z) - 10 * suave(-52, -100, z) + 60 * suave(-100, -205, z)
    co = math.cos(g)
    y = -Y * co ** mezcla(1.25, .55, suave(-70, -135, z)) if co > 0 else 40 * -co
    x = math.sin(g) * R + corre(z)
    rumbo, lejos = math.atan2(q * 74, 4 - (z + 18)), math.hypot(q * 74, z + 18)
    n = 10.0 * (1 - abs(math.sin(rumbo * 4.4 + (g > 0) * .7 + azar(g * 2, z * .018, 4) * 1.3))) ** 1.7 * suave(6, 40, lejos) * suave(0, .22, q) * suave(1.5, .7, q) + 4.0 * azar(g * 3, z * .025, 6) * suave(.1, .5, t)
    n += 3.5 * math.sin(z * .10 + g * 3) * suave(-95, -150, z)
    return punto(x + math.sin(g) * n, y - max(0, co) * n, z), (g * .09, .22 * (1 - t))


def panuelo(c, M):
    pesos = lambda p: {'cabeza': suave(1.485, 1.565, p.z), 'pecho': 1 - suave(1.485, 1.565, p.z)}
    tela = c.superficie('pañuelo', en_panuelo, rango(-1.85, 1.85, 48), [0, .03] + rango(.07, 1, 18), M['ocre'], pesos, grosor=.003, angulo=66, mira='eje')
    c.tubo('orillo', [en_panuelo(g, 0)[0] for g in rango(-1.8, 1.8, 40)], .0025, M['ocre'], pesos, 6)
    dibujo = []
    for s in (-1, 1):
        for puntos, ancho in (([(9, -29), (30, -32), (57, -29)], 2.1), ([(13, -40), (34, -52), (60, -60)], 2.6), ([(20, -60), (40, -78), (60, -90)], 2.1), ([(8, -52), (20, -84), (42, -118)], 2.7), ([(5, -78), (13, -118), (30, -158)], 2.3), ([(3, -120), (12, -158), (22, -196)], 1.9)):
            baja = 4 if s < 0 else 0  # que no quede como espejo
            dibujo += linea([((s * x + corre(z)) * .001, (z - baja + (x * .14 if s < 0 else 0)) * .001) for x, z in puntos], ancho * .001, curva=6, punta=.05)
    c.calco('doblez', tela, dibujo, M['doblez'], saca=.0009, **vista((0, 0, OJOS)))


def capucha_caida(c, M):
    """La capucha echada atrás: dos vueltas en el cuello y la bolsa de tela colgando en la espalda."""
    for k, (z, rx, ry, gr, inc, corre) in enumerate(((1.488, .134, .130, .021, .026, .4), (1.462, .160, .146, .026, .040, 1.6))):
        pts, rad = [], []
        for a in rango(math.pi, math.pi + TAU, 40):
            atras = .5 - .5 * math.cos(a)
            pts.append(Vector((math.sin(a) * rx, .014 - math.cos(a) * ry, z - inc * math.cos(a + .10) + .007 * math.sin(a * 3 + k * 2 + corre))))
            rad.append(gr * (.72 + .45 * atras) * (1 + .18 * math.sin(a * 2 + k * 2.3 + corre) + .13 * math.sin(a * 5 + k) + .09 * math.sin(a * 9 + k * 4)))
        c.tubo(f'embozo{k}', pts, rad, M['manto'], 'pecho', 10, angulo=80)
    LOMO = [(.120, 1.512), (.158, 1.530), (.196, 1.520), (.224, 1.484), (.236, 1.436), (.230, 1.388), (.206, 1.352), (.176, 1.338), (.150, 1.346)]  # (hacia atrás, altura) al centro de la espalda

    def bolsa(u, i):
        y, z = LOMO[i]
        ancho = (.100, .122, .138, .144, .138, .116, .080, .046, .030)[i]
        cierra = math.cos(u * math.pi / 2) ** .55
        n = .011 * arruga(u * 3.6 + i * .42 + .5 * math.sin(i)) * suave(0, 2, i) + .006 * azar(u * 3, i * .6, 2)
        return Vector((u * ancho * (1.06 - .06 * cierra), mezcla(.112, y + n, cierra), mezcla(1.470, z, .35 + .65 * cierra) if i < 7 else z)), (u * ancho, i * .035)
    c.superficie('bolsa', bolsa, rango(-1, 1, 24), range(len(LOMO)), M['manto'], 'pecho', angulo=74, mira='eje')
    for u in (-.42, .05, .50):
        c.tubo('pliegue', [bolsa(u + .10 * math.sin(i * .5), i)[0] + Vector((0, .0012, 0)) for i in range(2, 8)], [.0003, .0017, .0021, .0019, .0012, .0002], M['fondo'], 'pecho', 4)


def manos(c, M, P):
    """Dos puños con guantes: el derecho en el asta y el izquierdo en la soga."""
    for lado in 'RL':
        _piel(c, M, P, puno(), lado, 1250, 'cuero')
    P.manga(c, 'guante', [(.470, .034, 0), (.476, .041, 0), (.498, .0425, 0), (.512, .039, 0), (.524, .0375, 0), (.531, .0415, 0), (.538, .0385, 0), (.540, .028, 0)], M['cuero'], 18, onda=.0012)
