"""Ropa, equipo y podón del bandido, desde su lámina (referencias/enemigos/ladron.png): capas rotas, cota al hombro derecho y la cuerda en la cadera izquierda."""
import math
from mathutils import Vector
from comun import TAU, azar, linea, mezcla, rango, suave, vista
from persona import D, F, O, dientes, espejo

TORSO = [(.96, .152, .118, 0), (1.03, .141, .110, 0), (1.09, .137, .108, 0), (1.16, .145, .116, -.002), (1.22, .158, .129, -.006), (1.28, .167, .134, -.007), (1.34, .171, .126, -.002), (1.40, .167, .108, .005), (1.455, .124, .094, .010), (1.49, .080, .076, .012)]
FALDA = [(.36, .238, .212, .004), (.44, .232, .206, .004), (.60, .216, .190, .002), (.78, .192, .164, 0), (.92, .168, .138, 0), (1.035, .143, .112, 0)]
MANTO = [(1.505, .102, .104, .012), (1.474, .196, .140, .010), (1.430, .256, .172, .006), (1.35, .296, .198, .004), (1.26, .318, .214, .004), (1.15, .332, .226, .004), (1.05, .340, .234, .004)]


def en(perfil, z):
    """Radios del perfil a la altura z, sin importar en qué orden venga."""
    q = sorted(perfil)
    z = min(max(z, q[0][0]), q[-1][0])
    for a, b in zip(q, q[1:]):
        if z <= b[0]:
            return [mezcla(i, j, (z - a[0]) / (b[0] - a[0])) for i, j in zip(a[1:], b[1:])]


def alrededor(perfil, g, z, sale=0.0, exp=2.2):
    rx, ry, dy = en(perfil, z)
    s, co = math.sin(g), math.cos(g)
    q = (abs(s) ** exp + abs(co) ** exp) ** (-1 / exp)
    return Vector((s * q * (rx + sale), -co * q * (ry + sale) + dy, z))


def arruga(x):
    """Pliegue de cuero: lomos angostos y valles anchos."""
    return (1 - abs(math.sin(x))) ** 1.6


def derecha(c, antes):
    """Pasa al lado derecho las piezas hechas desde `antes`, que se modelan a la izquierda."""
    import bpy
    for o in c.piezas[antes:]:
        c.piezas.append(c._espejo(o))
        c.piezas.remove(o)
        bpy.data.objects.remove(o)


def hebilla(c, M, p, l, z, n, an, al, peso, r=.0030):
    p, l, z, n = Vector(p), Vector(l).normalized(), Vector(z).normalized(), Vector(n).normalized()
    c.tubo('hebilla', [p + n * .004 + l * x * an + z * y * al for x, y in ((-1, -.8), (-1, .8), (-.8, 1), (.8, 1), (1, .8), (1, -.8), (.8, -1), (-.8, -1), (-1, -.8))], r, M['hierro'], peso, 6)
    c.tubo('hebilla', [p + n * .004 - l * an, p + n * .009 + l * an], r * .8, M['hierro'], peso, 5)


# ---------- ropa ----------
def jubon(c, M, P, TORSO=TORSO, FALDA=FALDA, n=68):
    """Gambesón cosido en rombos: cada costura cae justo en una hilera de vértices, así que n debe ser múltiplo de 4."""
    paso = .0132
    filas = 31

    def rombos(i, j):
        d = min((i + j) % 4, (-i - j) % 4, (i - j) % 4, (j - i) % 4)
        return (-.0030, .0020, .0042)[min(2, d)]

    def fn(i, j):
        z, g = .985 + j * paso, i / n * TAU
        abre = suave(.05, .14, abs((g + math.pi) % TAU - math.pi))
        return alrededor(TORSO, g, z, rombos(i, j) * abre + .003 * azar(math.sin(g) * 3, math.cos(g) * 3, z * 9)), (g * .15, z)
    c.superficie('gambeson', fn, range(n + 1), range(filas + 1), M['acolchado'], P.peso_torso, cu=True, mira='eje', angulo=50)

    def faldilla(i, j):  # las puntas del gambesón asoman bajo el cinto
        g = i / n * TAU
        pico = abs((i / n * 7 + .15) % 1 - .5) * 2
        z = 1.030 - j / 9 * (.070 + .105 * pico)
        return alrededor(FALDA, g, z, .005 + .026 * suave(0, 4, j) + rombos(i, j)), (g * .15, z)
    c.superficie('faldilla', faldilla, range(n + 1), range(10), M['acolchado'], P.peso_ropa, cu=True, mira='eje', angulo=50)
    for s in (-1, 1):
        c.tubo('vivo', [alrededor(TORSO, s * (.085 + .02 * math.sin(z * 14)), z, .004) for z in rango(1.02, 1.42, 18)], .0042, M['cuero'], P.peso_torso, 6)
    for k in range(6):
        z = 1.085 + k * .046
        for s in (-1, 1):
            c.tubo('cordon', [alrededor(TORSO, s * .125, z - .002, .005), alrededor(TORSO, s * .06, z + .010, .012), alrededor(TORSO, -s * .06, z + .026, .012), alrededor(TORSO, -s * .125, z + .038, .005)], .0030, M['cordel'], P.peso_torso, 5)
    c.remaches('ojete', [(alrededor(TORSO, s * .128, 1.085 + k * .046 - .002, .005), (s * .13, -1, 0)) for k in range(7) for s in (-1, 1)], M['hierro'], P.peso_torso, r=.0055)


def mangas(c, M, P):
    S = [(-.045, .010), (-.034, .040), (-.012, .061), (.02, .068), (.10, .063), (.17, .057), (.23, .056), (.27, .058), (.31, .054), (.38, .047), (.46, .040), (.505, .036)]

    def radio(s):
        for a, b in zip(S, S[1:]):
            if s <= b[0]:
                return mezcla(a[1], b[1], (s - a[0]) / (b[0] - a[0]))
        return S[-1][1]

    def cuero(u, s):
        g = u * TAU
        codo = math.exp(-((s - .27) / .075) ** 2)
        r = radio(s) + .0065 * arruga(s * 62 + 1.1 * math.sin(g + s * 9) + azar(math.sin(g), math.cos(g), s * 12) * 2.2) * (.45 + .75 * codo) * suave(-.03, .03, s) + .0045 * azar(math.sin(g) * 2, math.cos(g) * 2, s * 24)
        return P.brazo(s, g, r), (g * .055 + 5, s)
    c.superficie('manga', cuero, rango(0, 1, 16), [-.045, -.034, -.012] + rango(.004, .505, 32), M['cuero'], P.peso_brazo, cu=True, espejo=True, angulo=62)

    def rota(u, i):  # la capa de tela que termina en jirones a medio brazo
        s, r = ((.015, .058), (.035, .070), (.06, .073), (.09, .076), (.13, .079), (.175, .084), (.225, .091))[i]
        g = u * TAU
        s -= .085 * dientes(g, 7, 1.0) * suave(3, 6, i)
        return P.brazo(s, g, r + .005 * math.sin(g * 5 + i * .7) * suave(1, 5, i)), (g * .07, s)
    c.superficie('sobremanga', rota, rango(0, 1, 34), range(7), M['jira'], P.peso_brazo, cu=True, espejo=True, angulo=70)

    def banda(sentido, fase, s0, s1, vueltas, ancho):
        def fn(v, t):
            g, s = fase + sentido * t * vueltas * TAU, mezcla(s0, s1, t)
            k = (v - .5) * ancho
            return P.brazo(s + k, g, radio(s) + .0055 + .0030 * (1 - (2 * v - 1) ** 2) + .0012 * math.sin(t * 40)), (k, t * vueltas * .3)
        c.superficie('venda', fn, [0, .5, 1], rango(0, 1, round(11 * vueltas)), M['cordel'], P.peso_brazo, espejo=True, grosor=.003, solo_borde=True, angulo=50)
    for sentido, fase in ((1, .4), (-1, 1.3), (1, 3.5), (-1, 4.4)):
        banda(sentido, fase, .300, .470, 1.5, .0135)
    for s, r in ((.478, .0085), (.500, .0095)):
        c.tubo('puño', [P.brazo(s + .003 * math.sin(a * 3 + s * 50), a, radio(s) + .002) for a in rango(0, TAU, 18)], r, M['cuero'], P.peso_brazo, 7, espejo=True, angulo=75)


COLGADO = Vector((.236, -.222, .750))  # de aquí pende el gancho; pose_bandido lo esconde encogiéndolo hacia este punto


def pierna(P, z, g, r):
    t = (z - P.TOBILLO.z) / (P.RODILLA.z - P.TOBILLO.z)
    ce = P.TOBILLO.lerp(P.RODILLA, t) if z < P.RODILLA.z else P.RODILLA.lerp(P.CADERA, (z - P.RODILLA.z) / (P.CADERA.z - P.RODILLA.z))
    return ce + Vector((math.sin(g) * r, -math.cos(g) * r * 1.06, 0))


def piernas(c, M, P):
    rodilla = lambda p: {'pierna.L': 1 - suave(.44, .53, p.z), 'muslo.L': suave(.44, .53, p.z)}
    ANCHO = [(.42, .088), (.50, .092), (.58, .093), (.68, .099), (.80, .103), (.88, .100), (.96, .086)]
    CANA = [(.085, .050), (.13, .047), (.18, .050), (.26, .058), (.34, .064), (.42, .063), (.47, .060)]

    def ancho(L, z):
        z = min(max(z, L[0][0]), L[-1][0])
        return next(mezcla(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(L, L[1:]) if z <= b[0])

    def calza(u, z):
        g = u * TAU
        r = ancho(ANCHO, z) + .0085 * arruga(z * 48 + 1.4 * math.sin(g * 1 + z * 7) + 2 * azar(math.sin(g), math.cos(g), z * 8)) * (.35 + .8 * math.exp(-((z - .52) / .10) ** 2)) + .008 * azar(math.sin(g) * 1.6, math.cos(g) * 1.6, z * 13)
        return pierna(P, z, g, r), (g * .09, z)
    c.superficie('calzas', calza, rango(0, 1, 16), rango(.43, .96, 21), M['calza'], rodilla, cu=True, espejo=True, angulo=62)

    def vuelo(u, i):  # orilla rota que cae sobre las vendas
        g = u * TAU
        q = i / 6
        z = .565 - q * (.215 - .150 * dientes(g, 3, 1.15) * suave(.2, 1, q))
        return pierna(P, z, g, .098 + .024 * q + .008 * math.sin(g * 6 + q * 3) * q), (g * .1, z)
    c.superficie('orilla.calza', vuelo, rango(0, 1, 32), range(7), M['calza'], rodilla, cu=True, espejo=True, angulo=70)

    def caña(u, z):
        g = u * TAU
        return pierna(P, z, g, ancho(CANA, z) + .003 * azar(math.sin(g) * 2, math.cos(g) * 2, z * 30)), (g * .06, z)
    c.superficie('caña', caña, rango(0, 1, 16), rango(.10, .48, 16), M['cuero'], 'pierna.L', cu=True, espejo=True)

    def banda(sentido, fase, z0, z1, vueltas, w, sale):
        def fn(v, t):
            z = mezcla(z0, z1, t)
            k = (v - .5) * w * (1 + .22 * math.sin(t * 23 + fase * 3))
            return pierna(P, z + k, fase + sentido * t * vueltas * TAU, ancho(CANA, z) + sale + .0035 * (1 - (2 * v - 1) ** 2) + .0016 * azar(t * 30, fase, v * 3)), (k, t * vueltas * .4)
        c.superficie('venda.p', fn, [0, .5, 1], rango(0, 1, round(12 * vueltas)), M['venda'], 'pierna.L', espejo=True, grosor=.0035, solo_borde=True, angulo=46)
    for sentido, fase, sale in ((1, 0, .004), (1, 2.1, .005), (1, 4.2, .004), (-1, .9, .0085), (-1, 3.0, .0095), (-1, 5.1, .0085)):
        banda(sentido, fase, .135, .455, 1.75, .036, sale)

    antes = len(c.piezas)  # el remiendo va solo en el muslo derecho
    Z, G = (.580, .685), (-.42, .40)

    def parche(u, v):
        g, z = mezcla(*G, u) + .05 * (v - .5), mezcla(*Z, v) + .008 * math.sin(u * 5)
        return pierna(P, z, g, ancho(ANCHO, z) + .0115 + .002 * azar(u * 3, v * 3)), (u * .08, v * .1)
    c.superficie('parche', parche, rango(0, 1, 6), rango(0, 1, 7), M['cuero'], 'muslo.L', grosor=.004, solo_borde=True, angulo=60)
    for u0, v0, u1, v1, k in ((0, 0, 0, 1, 6), (1, 0, 1, 1, 6), (0, 0, 1, 0, 5), (0, 1, 1, 1, 5)):
        for i in range(k):
            t = (i + .5) / k
            u, v = mezcla(u0, u1, t), mezcla(v0, v1, t)
            du, dv = (.07 if u0 == u1 else .02), (.06 if v0 == v1 else .02)
            a, b = parche(u - du, v - dv)[0], parche(u + du, v + dv)[0]
            fuera = (a - Vector((P.CADERA.x, 0, a.z))).normalized() * .003
            c.tubo('puntada.p', [a, (a + b) / 2 + fuera, b], .0018, M['cordel'], 'muslo.L', 4)
    derecha(c, antes)


def botas(c, M, P):
    PIE = [(-.072, .006, .040), (-.066, .026, .072), (-.045, .034, .106), (-.010, .037, .120), (.030, .037, .104), (.070, .040, .080), (.110, .042, .064), (.150, .038, .053), (.180, .028, .042), (.196, .015, .030), (.202, .003, .018)]
    T = P.TOBILLO

    def en_pie(a):
        for p, q in zip(PIE, PIE[1:]):
            if a <= q[0]:
                t = max(0, (a - p[0]) / (q[0] - p[0]))
                return mezcla(p[1], q[1], t), mezcla(p[2], q[2], t)
        return PIE[-1][1:]

    def cuero(u, a):
        w, h = en_pie(a)
        g = mezcla(-1.95, 1.95, u)
        x, z = math.sin(g), math.cos(g)
        q = (abs(x) ** 2.3 + abs(z) ** 2.3) ** (-1 / 2.3)
        n = .0070 * arruga(a * 88 + 1.3 * math.cos(g)) * math.exp(-((a - .050) / .055) ** 2) + .003 * azar(a * 30, u * 3)
        return Vector((T.x + x * q * (w + n) + a * .07, T.y - a, max(.012, (z * q * .72 + .28) * (h + n * 1.6) + .010))), (g * .045, a)
    c.superficie('pie', cuero, rango(0, 1, 14), [-.072, -.070, -.066] + rango(-.055, .17, 22) + [.180, .189, .196, .200, .202], M['cuero'], 'pie.L', espejo=True, angulo=55)
    izq = [Vector((T.x - en_pie(a)[0] * 1.03 + a * .07, T.y - a * 1.005, 0)) for a in rango(-.072, .202, 18)]
    der = [Vector((T.x + en_pie(a)[0] * 1.03 + a * .07, T.y - a * 1.005, 0)) for a in rango(-.072, .202, 18)]
    borde = izq + der[::-1] + izq[:1]
    c.superficie('suela', lambda i, z: (borde[i] + Vector((0, 0, z)), (i * .01, z)), range(len(borde)), [.001, .017], M['suela'], 'pie.L', espejo=True, angulo=50)
    c.superficie('suela', lambda k, i: (izq[i].lerp(der[i], k) + Vector((0, 0, .001)), (k * .08, i * .01)), [0, 1], range(19), M['suela'], 'pie.L', espejo=True, mira=None)
    c.tubo('cerco', [p + Vector((0, 0, .018)) for p in borde], .0030, M['cuero'], 'pie.L', 6, espejo=True)
    tacon = [p for p in borde if p.y > T.y + .012]
    c.tubo('tacon', [p + Vector((0, 0, .010)) for p in sorted(tacon, key=lambda p: math.atan2(p.x - T.x, p.y - T.y))], .0085, M['suela'], 'pie.L', 6, espejo=True)
    c.tubo('puntera', [cuero(u, .118 + .018 * math.sin(u * math.pi))[0] + Vector((0, 0, .0012)) for u in rango(.04, .96, 14)], .0030, M['cuero'], 'pie.L', 5, espejo=True)

    def caña(u, i):
        g = u * TAU
        z, r = ((.075, .050), (.094, .056), (.110, .050), (.130, .057), (.146, .051), (.168, .060), (.184, .066), (.176, .054))[i]
        return pierna(P, z + .008 * math.sin(g + 1) + .004 * math.sin(g * 4), g, r + .003 * azar(g * 2, i)), (g * .06, z)
    c.superficie('bota', caña, rango(0, 1, 18), range(8), M['cuero'], 'pierna.L', cu=True, espejo=True, angulo=60)


def tira(c, M, P, g0, ancho, z0, z1, saca, k, FALDA=FALDA, roe=1.0):
    """Una tira de tela rota que cuelga del cinto en el ángulo g0, de z0 a z1. roe es qué tan comidas están sus orillas."""
    def fn(u, t):
        z = mezcla(z0, z1, t)
        lado = 1 if u > 0 else -1
        muerde = 1 - .42 * roe * abs((t * 5.3 + k * .37 + lado * .2) % 1 - .5) * 2 * suave(.10, .5, t) - .60 * roe * abs(azar(t * 9, k * 2.3, lado * 4))
        w = ancho * (1 - .20 * t) * max(.02, muerde) * suave(1.0, .66, t) ** .75
        rx = en(FALDA, z)[0]
        g = g0 + .10 * math.sin(k * 2.7) * t + u * w / rx
        sale = saca * suave(0, .22, t) + .020 * t * math.sin(k * 1.9 + t * 2.4) + .010 * math.cos(u * 3) + .013 * math.sin(u * 5 + k + t * 5) * suave(0, .4, t)
        return alrededor(FALDA, g, z, sale), (u * ancho + k * .21, z)
    c.superficie('tira', fn, [-.5, -.18, .18, .5], rango(0, 1, 15), M['jira'], P.peso_ropa, mira='eje', angulo=62)


def jirones(c, M, P):
    """Faldón hecho de tiras: largas adentro, cortas y anchas afuera."""
    P.paño(c, 'faldon', [(1.040, .150, .118, 0), (.92, .172, .142, 0), (.78, .192, .164, 0), (.72, .198, .172, .002)], -math.pi, math.pi, M['calza'], P.peso_ropa, 52, 8, roto=.55, semilla=4, ondas=9, onda=.012, recto=.2)

    for k in range(22):
        g = k / 22 * TAU + .10 * math.sin(k * 5.1)
        abre = math.exp(-((g - TAU + .72) / .42) ** 2)  # sobre el muslo derecho se ve la calza con su remiendo
        tira(c, M, P, g, .066 + .020 * math.sin(k * 3.3), 1.018, .470 + .080 * math.sin(k * 2.2 + 1.2) + .022 * (k % 3) + .27 * abre, .010, k)
    for k in range(15):
        g = (k + .5) / 15 * TAU + .14 * math.sin(k * 3.7)
        tira(c, M, P, g, .074 + .024 * math.sin(k * 2.1), 1.022, .640 + .110 * math.sin(k * 1.7 + .4) + .12 * math.exp(-((g - TAU + .72) / .42) ** 2), .020, k + 40)


# ---------- hombros ----------
def en_manto(g, t, saca=0.0, mas=0.0, semilla=9):
    """Del cuello hacia abajo: corto sobre el pecho derecho, largo sobre el hombro izquierdo y la espalda."""
    largo = mezcla(.205, .400, suave(-.40, 1.05, g)) - .13 * suave(TAU - 3.1, TAU - 2.0, g) + mas
    q = t * largo * (1 - mezcla(.30, .46, suave(0, .8, g)) * dientes(g, semilla, 1.15) * suave(.42, 1, t))
    z = 1.505
    for a, b in zip(MANTO, MANTO[1:]):  # q se mide sobre la tela, que en el hombro va casi acostada
        tramo = math.dist(a[:2], b[:2])
        if q <= tramo or b is MANTO[-1]:
            z = mezcla(a[0], b[0], min(1, q / tramo))
            break
        q -= tramo
    onda = .013 * suave(.15, 1, t) * (math.sin(g * 7 + 1.2 * t + semilla) + .6 * math.sin(g * 13.5 + semilla * 2)) + .010 * arruga((g * 2.3 + t * 2.1) + semilla) * suave(0, .5, t)
    p = alrededor(MANTO, g, z, saca + onda, 2.0)
    return p, (g * .24, z)


def peso_hombro(P):
    """Lo que cuelga del hombro también sigue al brazo: si no, la manga lo atraviesa al levantarlo."""
    def fn(p):
        b = .68 * suave(.150, .285, abs(p.x)) * suave(1.05, 1.20, p.z)
        w = {k: v * (1 - b) for k, v in P.peso_torso(p).items()}
        w['brazo.L' if p.x > 0 else 'brazo.R'] = b
        return w
    return fn


def esclavina(c, M, P):
    sigue = peso_hombro(P)
    a, b = -.52, TAU - 2.15
    for nombre, mas, saca, sem, n in (('jiron', .085, -.012, 5, 52), ('esclavina', 0, 0, 9, 84)):
        fn = lambda g, t: en_manto(g, t, saca, mas, sem)
        gs = rango(a + (.75 if mas else 0), b, n)
        ob = c.superficie(nombre, fn, gs, rango(0, 1, 8 if mas else 12), M['manto'], sigue, mira='eje', angulo=66)
        c.fleco('fleco', [fn(g, 1)[0] for g in gs], [fn(g, 1)[0] - fn(g, .95)[0] for g in gs], M['manto'], sigue, 130, .040, sem)
    frente = vista((.165, 0, 1.352), (.42, -1, .25))
    from bandidos import marca
    c.calco('marca', ob, marca(.108), M['hilo'], saca=.0024, **frente)
    for puntos in ([(-.165, .020), (-.082, -.034)], [(-.158, .002), (-.080, -.050)]):
        c.calco('raya', ob, linea(puntos, .0062), M['hilo'], saca=.0024, **frente)
    hombro = vista((.270, -.075, 1.375), (.82, -.66, .34))  # el ángulo doble abraza el hombro: necesita su propio plano
    for baja in (0, -.021):
        c.calco('raya', ob, linea([(-.030, -.046 + baja), (.032, .020 + baja), (.098, -.022 + baja)], .0062), M['hilo'], saca=.0024, **hombro)
    # Dobleces a tinta: salen del cuello y se pierden antes de la orilla.
    for g, largo, tuerce in ((-.36, .50, .05), (.02, .40, -.05), (.30, .30, .06), (.95, .52, .10), (1.25, .40, -.06), (1.75, .55, .08), (2.4, .50, -.08), (2.95, .58, .06), (3.5, .46, -.05), (4.0, .52, .07)):
        c.tubo('pliegue', [en_manto(g + tuerce * math.sin(q * 2.2), .10 + largo * q)[0] for q in rango(0, 1, 12)], [.0002 + .0019 * math.sin(math.pi * q) for q in rango(0, 1, 12)], M['fondo'], sigue, 4)
    c.tubo('ribete', [en_manto(a, t)[0] for t in rango(0, .94, 10)], .0042, M['manto'], P.peso_torso, 6)


def cota(c, M, P):
    """Los anillos son de verdad: grandes, disparejos y con huecos en la orilla."""
    MALLA = [(1.490, .100, .098, .012), (1.462, .192, .132, .010), (1.418, .250, .160, .006), (1.34, .286, .180, .004), (1.255, .302, .190, .004)]
    P.paño(c, 'malla', MALLA, -2.40, -.36, M['fondo'], peso_hombro(P), 26, 8, roto=.30, semilla=4, onda=.006, ondas=6)
    V, C, L = [], [], []

    def anillo(p, n, x, r, grueso):
        y = n.cross(x)
        o = len(V)
        for i in range(7):  # tres lados bastan: a esta escala solo se lee su orilla
            a = i / 7 * TAU
            rumbo = x * math.cos(a) + y * math.sin(a)
            for k in range(3):
                b = k / 3 * TAU + .5
                V.append(p + rumbo * (r + grueso * math.cos(b)) + n * grueso * math.sin(b))
        for i in range(7):
            for k in range(3):
                C.append([o + i * 3 + k, o + ((i + 1) % 7) * 3 + k, o + ((i + 1) % 7) * 3 + (k + 1) % 3, o + i * 3 + (k + 1) % 3])
                L.append([(i * .008, k * .003), (i * .008 + .008, k * .003), (i * .008 + .008, k * .003 + .003), (i * .008, k * .003 + .003)])
    for fila in range(2, 15):  # las dos primeras quedan bajo la capucha
        d, z = .026 + fila * .0185, 0
        q = d
        for a, b in zip(MALLA, MALLA[1:]):
            tramo = math.dist(a[:2], b[:2])
            if q <= tramo or b is MALLA[-1]:
                z = mezcla(a[0], b[0], min(1, q / tramo))
                break
            q -= tramo
        rx = en(MALLA, z)[0]
        m = int(2.0 * (rx + .02) / .0265)
        for k in range(m + 1):
            g = -2.38 + (k + .5 * (fila % 2)) * 2.0 / m
            if fila > 11 and azar(k * 1.3, fila * 2.1) > .28 - .22 * (fila - 11):
                continue
            p, p2 = alrededor(MALLA, g, z, .012, 2.0), alrededor(MALLA, g + .03, z, .012, 2.0)
            abajo = (alrededor(MALLA, g, z - .012, .012, 2.0) - p).normalized()
            x = (p2 - p).normalized()
            n = abajo.cross(x).normalized()
            if n.x * p.x + n.y * p.y < 0:
                n = -n
            ladea = (.55 if fila % 2 else -.55) + .5 * azar(k * 2.2, fila)
            n = (n + x * ladea + abajo * .35 * azar(k, fila * 3.1)).normalized()
            x = (x - n * x.dot(n)).normalized()
            anillo(p, n, x, .0142 * (1 + .18 * azar(k * 3.1, fila * 1.7)), .0030)
    c.malla('anillos', V, C, L, M['anilla'], peso_hombro(P), angulo=80, mira=None)
    # Broche de aro con su correa colgando, donde se juntan la cota y la esclavina.
    o = Vector((-.066, -.192, 1.392))
    n = Vector((-.22, -1, .30)).normalized()
    x = Vector((1, -.22, 0)).normalized()
    y = n.cross(x)
    c.tubo('broche', [o + n * .012 + (x * math.cos(a) + y * math.sin(a)) * .026 for a in rango(0, TAU, 16)], .0044, M['hierro'], 'pecho', 7)
    c.tubo('broche', [o + n * .017 - x * .034 - y * .012, o + n * .021 + x * .034 + y * .010], .0034, M['hierro'], 'pecho', 6)

    def correa(u, t):
        return o + n * (.006 + .010 * math.sin(t * 3)) + x * (u * .017 * (1 - .4 * suave(.8, 1, t)) + .010 * math.sin(t * 4)) - Vector((0, 0, .008 + t * .115)), (u * .017, t * .1)
    c.superficie('correa', correa, [-.5, .5], rango(0, 1, 7), M['cuero'], 'pecho', grosor=.004, solo_borde=False, mira='eje')


# ---------- lo que lleva al cinto ----------
def cinto(c, M, P, rx=.153, ry=.122, G=.42):
    """rx y ry son sus radios; G, el ángulo de la hebilla."""
    P.cinturon(c, 'cinto', 1.034, rx, ry, .042, M['cuero'], cae=.020, lado=.9, hebilla=None, grueso=.009)
    en_cinto = lambda g, h, s=.010: Vector((math.sin(g) * (rx + s), -math.cos(g) * (ry + s), 1.034 + h - .020 * (.5 + .5 * math.cos(g - .9))))
    for h in (-.0165, .0165):
        c.tubo('vivo.c', [en_cinto(g, h) for g in rango(0, TAU, 44)], .0024, M['cuero'], 'cadera', 5)
    p, l = en_cinto(G, 0), en_cinto(G + .03, 0) - en_cinto(G - .03, 0)
    hebilla(c, M, p, l, (0, 0, 1), (math.sin(G), -math.cos(G), 0), .023, .029, 'cadera', .0038)
    for g in (G + .20, G + .32, G + .44, G - .84, G - .97):
        c.remaches('ojal', [(en_cinto(g, 0), (math.sin(g), -math.cos(g), 0))], M['hierro'], 'cadera', r=.0045)

    def lengua(u, t):
        q = en_cinto(G - .22 - .16 * t, 0, .016 + .034 * t)
        return q + Vector((u * .026 * (1 - .5 * suave(.85, 1, t)), -.012 * t, -.010 - t * .150)), (u * .026, t * .15)
    c.superficie('lengua', lengua, [-.5, .5], rango(0, 1, 8), M['cuero'], lambda p: {'cadera': suave(.93, 1.0, p.z), 'tela0a': 1 - suave(.93, 1.0, p.z)}, grosor=.004, solo_borde=False, mira='eje')


CAMPANA = [(.001, 1.72), (.30, 1.70), (.46, 1.60), (.54, 1.42), (.60, 1.05), (.66, .70), (.74, .44), (.86, .30), (.92, .27), (.90, .22), (.98, .14), (1.04, .06), (1.04, 0), (.97, -.02), (.90, .05), (.74, .28), (.60, .60), (.52, 1.10), (.40, 1.50), (.001, 1.58)]


def campanillas(c, M, P, lugares=((-.112, -.158, 'tela7a', (-.12, .10)), (-.022, -.182, 'tela0a', (.05, .10)))):
    """Robadas y envueltas en trapo para que no suenen."""
    for k, (x, y, hueso, inc) in enumerate(lugares):
        r = .050
        arriba = Vector((x, y, 1.006))
        e = Vector((-inc[0], -inc[1], 1)).normalized()
        base = arriba - e * (r * 1.72 + .050)
        frente = Vector((.10 * (1 - 2 * k), -1, 0))
        fy = (frente - e * frente.dot(e)).normalized()
        fx = fy.cross(e).normalized()
        vuelta = lambda a: fx * math.sin(a) + fy * math.cos(a)
        c.torno('campanilla', [(q * r, h * r) for q, h in CAMPANA], base, e, M['bronce'], hueso, 26, angulo=50)
        c.torno('badajo', [(.001, -.10 * r), (.15 * r, -.02 * r), (.17 * r, .12 * r), (.05 * r, .30 * r), (.04 * r, 1.4 * r)], base, e, M['hierro'], hueso, 8)

        def trapo(u, t):
            a = u * TAU
            q, h = ((.001, 1.90), (.34, 1.86), (.56, 1.70), (.72, 1.42), (.76, 1.15), (.72, .98), (.66, 1.00))[t]
            rr = r * (q + (.045 * arruga(a * 2.5 + t * .9) + .03 * azar(math.sin(a) * 2, math.cos(a) * 2, t * .7 + k * 3)) * min(1, q * 2))
            return base + e * r * (h + .05 * math.sin(a * 2 + k) * (t > 2)) + vuelta(a) * rr, (a * .03, t * .01)
        c.superficie('trapo', trapo, rango(0, 1, 26), range(7), M['trapo'], hueso, cu=True, angulo=62)
        for s, sube in ((1, 0), (-1, .10)):  # las dos vueltas cruzadas al frente
            def cinta(v, a):
                h = 1.20 + sube * .4 + s * .30 * math.sin(a) + (v - .5) * .24
                return base + e * r * h + vuelta(a) * r * (.80 + .05 * (1 - (2 * v - 1) ** 2) + sube * .35), (v * .012, a * .04)
            c.superficie('cinta.t', cinta, [0, .5, 1], rango(-math.pi, math.pi, 26), M['trapo'], hueso, angulo=50, mira='fuera')

        def cabo(v, t):  # la punta suelta del nudo
            return base + e * r * (1.15 - t * .85) + vuelta(1.15 + t * .1) * r * (.86 + .10 * math.sin(t * 3)) + fx * (v - .5) * r * .30 * (1 - .5 * t), (v * .012, t * .05)
        c.superficie('cabo.t', cabo, [0, 1], rango(0, 1, 5), M['trapo'], hueso, angulo=60, mira='fuera')
        cima = base + e * r * 1.88
        c.tubo('asa', [cima + (fx * math.cos(a) * .30 + e * (math.sin(a) * .42 + .10)) * r for a in rango(0, TAU, 14)], r * .075, M['bronce'], hueso, 6)
        g = cima + e * r * .52
        c.tubo('gancho.c', [g + fy * .004 - e * .010 + fx * .010, g - e * .012, g + fx * -.008, g + e * .016 + fx * .004, g + e * .034 + fx * .010, g + e * .048 + fx * .002, g + e * .046 - fx * .010, g + e * .036 - fx * .012], .0030, M['hierro'], hueso, 6)


def soga(c, nombre, puntos, r, material, peso, paso=.0118, trenza=.066):
    """Cuerda de tres cabos: seis lados que giran a lo largo, uno alto y uno hondo."""
    P = [Vector(p) for p in puntos]
    L = [0.0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    n = max(3, round(L[-1] / paso))
    Q, j = [], 0
    for i in range(n + 1):
        s = L[-1] * i / n
        while j < len(L) - 2 and s > L[j + 1]:
            j += 1
        Q.append(P[j].lerp(P[j + 1], (s - L[j]) / max(1e-9, L[j + 1] - L[j])))
    marcos, m = [], None
    for i, p in enumerate(Q):
        d = (Q[min(i + 1, n)] - Q[max(i - 1, 0)]).normalized()
        m = d.cross(Vector((.13, .31, .94))).normalized() if m is None else (m - d * m.dot(d)).normalized()
        marcos.append((p, m.copy(), d.cross(m)))

    def fn(k, i):
        p, a, b = marcos[i]
        g = -k / 6 * TAU + i * paso / trenza * TAU
        return p + (a * math.cos(g) + b * math.sin(g)) * r * (1.12 if k % 2 else .80), (k * r, i * paso)
    return c.superficie(nombre, fn, range(7), range(n + 1), material, peso, cu=True, angulo=180, mira='fuera')


def cuerda(c, M, P):
    """Cinco vueltas de largo distinto colgadas de un lazo de cuero; el gancho cuelga aparte y se esconde al lanzarlo."""
    o, n, z = Vector((.172, -.128, 1.024)), Vector((.70, -.72, 0)).normalized(), Vector((0, 0, 1))
    x = z.cross(n).normalized()
    pts = []
    for a in rango(0, TAU * 5.0, 26 * 5):  # vueltas casi en un plano, cada una más larga y abierta que la anterior
        k, b = a / TAU, a % TAU
        q = .5 + .5 * math.sin(k * 1.9 + .5)
        alto, ancho = .150 + .055 * q, .066 + .042 * q
        baja = (1 - math.cos(b)) / 2
        pts.append(o + x * (math.sin(b) * ancho * (.52 + .55 * baja) + .010 * math.sin(k * 3.1)) - z * (baja * 2 * alto) + n * (.024 + .020 * (1 - q) + .034 * baja + .006 * math.sin(b * 2 + k)))
    soga(c, 'rollo', pts, .0124, M['soga'], 'tela1a')

    def lazo(v, a):
        return o + n * (.024 + .036 * math.cos(a)) + z * (.044 * math.sin(a) - .006) + x * (v - .5) * .030, (v * .03, a * .04)
    c.superficie('lazo', lazo, [0, .5, 1], rango(0, TAU, 18), M['cuero'], 'tela1a', grosor=.004, solo_borde=False, mira='fuera')
    q = COLGADO
    soga(c, 'cabo', [q + Vector((-.012, .008, .03)), q + Vector((.004, -.012, -.04)), q + Vector((.010, -.016, -.100))], .0105, M['soga'], 'colgado')
    garfio(c, M, q + Vector((.010, -.016, -.092)), 'colgado', 1.55, (.75, .66, 0))
    q = P.PUNO  # el mismo gancho, para cuando lo gira en la mano
    soga(c, 'cabo', [q + Vector((0, 0, h)) for h in (.10, .02, -.10, -.22, -.33)], .0105, M['soga'], 'garfio')
    garfio(c, M, q - Vector((0, 0, .325)), 'garfio', 1.7, (1, 0, 0))


def garfio(c, M, p, peso, k, lado):
    """Gancho de hierro forjado: ojo para la cuerda, caña gruesa, vuelta ancha y punta afilada."""
    p, x, z = Vector(p), Vector(lado).normalized(), Vector((0, 0, 1))
    y = z.cross(x)
    c.tubo('ojo.g', [p - z * .008 * k + (y * math.cos(a) + z * math.sin(a)) * .013 * k for a in rango(0, TAU, 12)], .0042 * k, M['hierro'], peso, 6)
    pts = [p - z * .018 * k, p - z * .040 * k, p - z * .066 * k] + [p - z * (.078 + .034 * math.sin(a)) * k + x * (.034 - .034 * math.cos(a)) * k for a in rango(.15, math.pi * 1.10, 13)] + [p - z * .052 * k + x * .078 * k]
    c.tubo('garfio', pts, [r * k for r in (.0062, .0066, .0070, .0074, .0077, .0079, .0080, .0079, .0077, .0073, .0069, .0064, .0058, .0051, .0043, .0034, .0024, .0004)], M['hierro'], peso, 9, angulo=50)


# ---------- podón ----------
LOMO = [(.082, -.018), (.112, -.026), (.126, -.052), (.150, -.043), (.200, -.056), (.262, -.046), (.316, -.006), (.348, .060), (.352, .130), (.324, .215)]
FILO = [(.082, .018), (.108, .020), (.126, .036), (.148, .022), (.184, .018), (.222, .026), (.258, .052), (.282, .096), (.296, .146), (.320, .217)]


def podon(c, M, P):
    """Hoz de mango corto: la hoja sale ancha, con una muesca en la base, y se cierra en media luna hasta la punta."""
    from bandidos import hoja, marca
    o, e1, e2 = espejo(P.PUNO), F, espejo(D)
    n = e1.cross(e2)
    lomo_m = [(-.108, .0150), (-.100, .0175), (-.070, .0160), (-.030, .0142), (.010, .0150), (.045, .0140), (.075, .0155)]
    c.tubo('mango', [o + e1 * a + e2 * .003 * math.sin(a * 30) for a, _ in lomo_m], [r for _, r in lomo_m], M['madera'], 'mano.R', 10, angulo=60)
    c.torno('pomo', [(.001, -.026), (.014, -.024), (.0205, -.014), (.0215, -.002), (.0175, .008), (.0155, .010)], o - e1 * .108, e1, M['hierro'], 'mano.R', 12)
    c.torno('casquillo', [(.0165, -.022), (.0200, -.020), (.0200, -.008), (.0185, -.006), (.0185, .010), (.0215, .012), (.0215, .022), (.0150, .026)], o + e1 * .070, e1, M['hierro'], 'mano.R', 12)
    h = hoja(c, 'hoja', LOMO, FILO, o, e1, e2, .0052, M['filo'], 'mano.R')
    dentro = [Vector(a).lerp(Vector(b), .80) for a, b in zip(LOMO, FILO)]
    hoja(c, 'corte', dentro[3:], FILO[3:], o, e1, e2, .0042, M['corte'], 'mano.R')
    fuera = [Vector(a).lerp(Vector(b), .13) for a, b in zip(LOMO, FILO)]
    hoja(c, 'corte', fuera[4:], LOMO[4:], o, e1, e2, .0058, M['corte'], 'mano.R')
    for s in (-1, 1):
        c.calco('marca.h', h, marca(.050, .13), M['bronce'], saca=.0012, **vista(o + e1 * .212 - e2 * .010, n * s, -e2))
