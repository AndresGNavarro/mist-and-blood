"""Las telas de la Velada: velo de encaje, vestido en capas, faja, estandarte y mangas."""
import math
from bisect import bisect_right
from mathutils import Vector
from comun import TAU, azar, linea, mezcla, paralela, rango, rombo, simbolo, suave, vista, volteado
from persona import F

Z = Vector((0, 0, 1))


def lineal(x, pares):
    """Interpolación recta por una lista de (x, valor) en orden."""
    if x <= pares[0][0]:
        return pares[0][1]
    if x >= pares[-1][0]:
        return pares[-1][1]
    i = bisect_right([p[0] for p in pares], x) - 1
    (a, u), (b, v) = pares[i], pares[i + 1]
    return mezcla(u, v, (x - a) / (b - a))


def curva_de(filas, x):
    """Catmull-Rom sobre una tabla de medidas; x cuenta filas."""
    i = max(0, min(len(filas) - 2, int(x)))
    t = x - i
    a, b, c, d = (filas[max(0, min(len(filas) - 1, j))] for j in (i - 1, i, i + 1, i + 2))
    return [q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))) for p, q, r, s in zip(a, b, c, d)]


def pliegue(x):
    """Lomo redondo y valle cerrado, como cae un paño pesado. Va de -1 a 1 y se repite cada pi."""
    return 2 * abs(math.sin(x)) ** .82 - 1


def desgarro(g, semilla, fino=1.0):
    """Orilla rasgada: ondas largas, piquitos y algún jirón. De 0 a 1."""
    diente = abs((g * 5.3 * fino + semilla * .37 + .6 * azar(g * 2, semilla)) % 1 - .5) * 2
    menudo = abs((g * 12.7 * fino + semilla * .71) % 1 - .5) * 2
    return min(1, .40 * diente ** 1.4 + .20 * menudo + .55 * abs(azar(g * 2.6 * fino, semilla * 2.7)))


# ---------- falda ----------
def radio(z):
    """Semiejes de la falda a cada altura: cintura ceñida, cadera suave y un ruedo que se derrama en el piso."""
    q = max(0, (1.08 - z) / 1.05)
    cadera = math.exp(-((z - .92) / .10) ** 2)
    return .128 + .272 * q ** 1.12 + .024 * cadera, .100 + .258 * q ** 1.10 + .022 * cadera


LOMOS = (24, 22, 20, 18)  # pliegues de cada capa, de abajo hacia arriba


def _onda(g, z, orden):
    """Cuánto sale cada capa. Ninguna se mete en la de abajo, aunque sus pliegues no coincidan."""
    s, co = math.sin(g), math.cos(g)
    d = suave(1.12, .03, z)
    semilla = 1.3 * orden
    fase = g * LOMOS[orden] / 2 + .55 * math.sin(2 * g + semilla) + .30 * math.sin(3 * g - 2.2 * d + semilla * 1.7)
    ancho = pliegue(fase * .5 + .4 * math.sin(g + 2 * d))  # lomos grandes con otros menudos encima
    n = (.003 + .020 * d) * (1 if orden else 1.12) * (.62 * ancho + .62 * pliegue(fase) + .16 * math.sin(2 * fase + 1.1 + semilla)) + .006 * d * azar(4 * s + semilla, 4 * co, z * 4)
    n += orden * (.0085 + .004 * d) * suave(1.12, .97, z)  # bajo la faja todas se juntan
    return max(n, _onda(g, z, orden - 1) + .0035 + .0035 * d) if orden else n


def en_falda(g, z, orden):
    s, co = math.sin(g), math.cos(g)
    d = suave(1.12, .03, z)
    rx, ry = radio(z)
    n = _onda(g, z, orden)
    # La cola se arrastra hacia atrás y hacia su derecha, como en la lámina.
    cola = suave(.55, .02, z) ** 2
    x = s * (rx + n + .050 * cola * max(0, -s)) - .012 * cola
    y = -co * (ry + n + .085 * cola * max(0, -co)) + .012 * d
    return Vector((x, y, z))


def vestido(c, M, P):
    lino, oro = M['lino'], M['bordado']
    capas = (
        # nombre, material, dobladillo según el rumbo, columnas, filas, qué tanto se rasga
        ('falda', 'lino_o', lambda g: .018 + .050 * math.exp(-((g + .36) / .20) ** 2) + .040 * math.exp(-((g - .42) / .20) ** 2), 112, 11, .045),
        ('capa.a', 'lino', lambda g: .245 + .125 * math.cos(g - .25) - .045 * math.sin(3 * g), 104, 9, .075),
        ('capa.b', 'lino', lambda g: .575 + .080 * math.cos(g - .10) - .050 * math.sin(3 * g + .3), 92, 7, .085),
        ('capa.c', 'lino', lambda g: .850 + .055 * math.cos(g + .3) - .035 * math.sin(3 * g + .2), 80, 5, .070),
    )
    for orden, (nombre, material, bajo, columnas, filas, roto) in enumerate(capas):
        def paño(g, t, orden=orden, bajo=bajo, roto=roto):
            fin = bajo(g) + roto * desgarro(g, 3 + orden * 4)
            z = mezcla(1.085, fin, t)
            p = en_falda(g, z, orden)
            labio = .010 * suave(.80, 1, t) * (orden > 0)  # la orilla se despega y deja sombra debajo
            return p + Vector((math.sin(g), -math.cos(g), 0)) * labio, (g * .28 + orden * 3, z - fin)
        gs = rango(-math.pi, math.pi, columnas)
        ob = c.superficie(nombre, paño, gs, rango(0, .92, filas) + [.965, 1], M[material], P.peso_ropa, cu=True, mira='eje', angulo=74)
        orilla = [paño(g, 1)[0] for g in gs]
        c.fleco('hilachas', orilla, [paño(g, 1)[0] - paño(g, .93)[0] - Z * .02 for g in gs], M[material], P.peso_ropa, int(columnas * 2.6), .012 if orden else .007, 3 + orden)
        if nombre == 'capa.a':  # dos cordones de oro sobre el dobladillo
            for h in (.048, .070):
                c.calco('cordón', ob, linea([(g * .28 + 3, -h) for g in rango(-2.6, -.18, 44)], .0042), oro)
                c.calco('cordón', ob, linea([(g * .28 + 3, -h) for g in rango(.75, 2.5, 34)], .0042), oro)

    # Paño que cae de los hombros por detrás de los brazos y se abre a los lados.
    def manto(u, t):
        semilla = 2.4
        bajo = .60 - .15 * math.sin(u * 1.7 + .3) + .06 * math.cos(u * 5) + .10 * desgarro(u * 1.9, 21)
        z = mezcla(1.425, bajo, t)
        g = math.pi + u * mezcla(1.12, 2.06, suave(1.32, .98, z))
        d, s, co = suave(1.36, .50, z), math.sin(g), math.cos(g)
        rx, ry = radio(min(z, 1.06))
        hombro = suave(1.06, 1.36, z)
        rx, ry = mezcla(rx + .052, .186, hombro), mezcla(ry + .056, .128, hombro)
        n = (.004 + .018 * d) * (pliegue(g * 5.5 + .5 * math.sin(3 * g) + semilla) + .3 * math.sin(g * 21))
        return Vector((s * (rx + n), -co * (ry + n) + .010, z)), (u * .62 + 14, z - bajo)
    us = rango(-1, 1, 52)
    c.superficie('manto', manto, us, rango(0, .93, 12) + [.97, 1], M['lino'], P.peso_ropa, mira='eje', angulo=76)
    c.fleco('hilachas', [manto(u, 1)[0] for u in us], [-Z] * len(us), M['lino'], P.peso_ropa, 130, .013, 9)


TORSO = [(1.02, .146, .112, .112, 0), (1.09, .128, .100, .100, 0), (1.15, .126, .104, .100, 0), (1.21, .136, .118, .108, 0), (1.27, .146, .128, .116, 0),
         (1.32, .152, .128, .120, 0), (1.37, .154, .116, .114, 0), (1.415, .148, .098, .104, .002), (1.445, .124, .080, .092, .006), (1.468, .096, .066, .080, .010),
         (1.490, .070, .058, .070, .012), (1.515, .061, .054, .062, .012), (1.55, .057, .052, .060, .012)]


def en_torso(g, z):
    """Punto y dirección hacia afuera sobre el cuerpo vestido, del talle al cuello."""
    def piel(g, z):
        rx, frente, nuca, dy = (lineal(z, [(f[0], f[k]) for f in TORSO]) for k in (1, 2, 3, 4))
        s, co = math.sin(g), math.cos(g)
        busto = .024 * math.exp(-((abs(s) * rx - .064) / .046) ** 2 - ((z - 1.285) / .058) ** 2) * suave(-.1, .5, co)
        return Vector((s * rx, -co * ((frente if co > 0 else nuca) + busto) + dy, z))
    p = piel(g, z)
    n = (piel(g + .06, z) - piel(g - .06, z)).cross(piel(g, z + .02) - piel(g, z - .02)).normalized()
    return p, n if n.x * p.x + n.y * (p.y - .01) > 0 else -n


def talle(c, M, P):
    """Cuerpo fruncido, con el busto apenas marcado bajo los pliegues y el escote en pico."""
    filas = TORSO[:10]

    def cuerpo(g, i):
        z, rx, frente, nuca, dy = curva_de(filas, i)
        s, co = math.sin(g), math.cos(g)
        q = (abs(s) ** 2.3 + abs(co) ** 2.3) ** (-1 / 2.3)
        f = suave(-.1, .5, co)
        n = -.007 * suave(1.215, 1.185, z) + .0052 * suave(1.17, 1.23, z) * pliegue(g * 9 + .5 * math.sin(3 * g) + 1.2 * math.sin(z * 14)) + .002 * math.sin(g * 31 + z * 20)
        busto = .024 * math.exp(-((abs(s) * rx - .064) / .046) ** 2 - ((z - 1.285) / .058) ** 2) * f
        return Vector((s * q * (rx + n), -co * q * ((frente if co > 0 else nuca) + n + busto) + dy, z - .085 * max(0, 1 - abs(math.atan2(s, co)) / 1.0) * suave(1.36, 1.468, z))), (g * .14 + 20, z)
    c.superficie('talle', cuerpo, rango(-math.pi, math.pi, 64), rango(0, 9, 18), M['lino'], P.peso_torso, cu=True, mira='eje', angulo=76)

    # Pañoleta que rodea el cuello y se cruza en pico bajo el sello: tres dobleces apoyados en el cuerpo.
    def vuelta(g, t):
        s, co = math.sin(g), math.cos(g)
        frente = max(0, 1 - abs(math.atan2(s, co)) / 1.35)
        dentro = 1.512 - .010 * co - .138 * frente ** 1.25
        fuera = 1.432 + .012 * s * s - .108 * frente ** 1.1 + .012 * desgarro(g * 1.6, 31) * suave(.8, 1, t)
        z = mezcla(dentro, fuera, t)
        p, n = en_torso(g, z)
        doblez = abs(math.sin(math.pi * (3 * t + .10 * math.sin(3 * g)))) ** .7
        grueso = .005 + .0085 * doblez * (1 - .35 * t) + .003 * math.sin(math.pi * t) + .0012 * math.sin(g * 13 + t * 5)
        return p + n * grueso * suave(-.02, .06, t), (g * .15 + 24, .13 - t * .11)

    def pesos(p):
        w = suave(.11, .22, abs(p.x)) * .5
        return {'pecho': 1 - w, 'hombro.L' if p.x > 0 else 'hombro.R': w}
    c.superficie('pañoleta', vuelta, rango(-math.pi, math.pi, 60), rango(0, 1, 18), M['lino'], pesos, cu=True, mira='eje', angulo=76)


def faja(c, M, P):
    """Vueltas de paño vino que se cruzan, un cinto delgado y el paño que se descuelga por la cadera."""
    vino = M['faja']

    def vuelta(g, t):
        z = mezcla(1.012, 1.222, t) + .010 * math.sin(g - .6)
        cintura = lineal(z, [(1.0, .058), (1.08, .034), (1.14, .015), (1.23, .020)])
        rx, ry = lineal(z, [(1.0, .140), (1.09, .128), (1.15, .126), (1.22, .138)]), lineal(z, [(1.0, .110), (1.09, .101), (1.15, .105), (1.22, .122)])
        fase = t * 11.5 + .85 * math.sin(g + .9) + .35 * math.sin(2 * g + 2.1)
        n = cintura * .72 + .0075 * pliegue(fase) * math.sin(math.pi * min(1, max(0, t))) ** .35 - .010 * (max(0, abs(t - .5) - .42) / .08) ** 2
        return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n) - .003 * suave(1.1, 1.2, z), z)), (g * .15, t * .22)
    c.superficie('faja', vuelta, rango(-math.pi, math.pi, 60), rango(0, 1, 24), vino, P.peso_torso, cu=True, mira='eje', angulo=70)

    def caido(u, t):
        g = mezcla(.42, -2.75, u)
        arco = math.sin(math.pi * min(1, u * 1.06)) ** .8
        alto, bajo = 1.176 - .060 * arco, 1.080 - .150 * arco
        z = mezcla(alto, bajo, t)
        rx, ry = radio(z)
        n = .048 + .0085 * pliegue(t * 6.6 + .5 * math.sin(u * 5)) + .010 * math.sin(math.pi * t)
        n *= suave(0, .10, u) * suave(1.0, .90, u) * .75 + .25
        return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n), z)), (u * .5, t * .13)
    c.superficie('caído', caido, rango(0, 1, 44), rango(0, 1, 14), vino, P.peso_ropa, mira='eje', angulo=70)
    P.cinturon(c, 'cinto', 1.142, .1455, .1255, .017, M['cuero'], P.peso_torso, cae=.016, lado=-.7, dy=-.003, hebilla=-.62, metal=M['laton'], grueso=.0045)


def estandarte(c, M, P):
    """Se ensancha al bajar y acaba en jirones. Sus medidas locales son metros desde el centro y desde arriba."""
    largo, centro = 1.0, .13
    ancho = lambda d: .148 + .082 * min(1, d / .62)

    def paño(u, t):
        punta = 1 - abs(u) * 2
        roto = .27 * (1 - punta) ** 1.1 + .085 * abs(azar(u * 9, 5.1)) + .055 * abs((u * 7.3 + .2) % 1 - .5) * 2
        d = t * largo * (1 - roto * suave(.45, 1, t))
        z = 1.105 - d
        rx, ry = radio(z)
        sale = .014 + .030 * suave(1.10, .98, z) + .024 * suave(1.0, .3, z)
        g = centro + u * ancho(d) / math.hypot((rx + sale) * math.cos(centro), (ry + sale) * math.sin(centro))
        n = sale + suave(0, .4, t) * (.0065 * math.sin(u * 7 + 1.2) + .0045 * math.sin(u * 15 + d * 6) + .004 * math.sin(d * 9 + u * 2))
        return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n) + .012 * suave(1.12, .03, z), z)), (u * ancho(d), d)
    us = rango(-.5, .5, 18)
    ob = c.superficie('estandarte', paño, us, rango(0, 1, 30), M['faja'], P.peso_ropa, mira='eje', angulo=76, grosor=.004)
    c.fleco('jirones', [paño(u, 1)[0] for u in us], [paño(u, 1)[0] - paño(u, .94)[0] - Z * .02 for u in us], M['faja'], P.peso_ropa, 54, .040, 4)
    oro = M['bordado']
    c.calco('marca', ob, simbolo('velada', .188, (0, -.285), curva=9), oro)
    trazos = [([(-.050, -.030), (-.058, -.070), (-.080, -.115), (-.092, -.160), (-.088, -.200)], .0040),
              ([(-.079, -.372), (-.091, -.360), (-.097, -.378), (-.100, -.420), (-.080, -.490), (-.040, -.565), (-.052, -.640), (-.080, -.705), (-.070, -.780), (-.044, -.845)], .0048),
              ([(-.096, -.395), (-.090, -.450), (-.060, -.520), (-.030, -.590), (-.044, -.665), (-.066, -.725), (-.054, -.790), (-.040, -.835)], .0030)]
    for pts, w in trazos:
        g = linea(pts, w, 7, .4)
        c.calco('trazo', ob, g + volteado(g), oro)
    flor = rombo(-.043, -.862, .0052, 1.7)
    c.calco('trazo', ob, flor + volteado(flor), oro)


def mangas(c, M, P):
    """Dos mangas, una sobre otra. La larga cuelga del antebrazo; la corta se dobla en el codo."""
    def hecha(nombre, material, perfil, lados, roto, semilla, lomos):
        fin = perfil[-1][0]
        codo = fin - .175

        def manga(g, i):
            s, r, suelto = perfil[i]
            q = max(0, -math.sin(g))
            abre = suave(0, .30, s)
            r += (.0025 + .0060 * abre) * pliegue(g * lomos / 2 + s * 5 + semilla) + .003 * azar(g * 2, s * 14, semilla)
            corta = roto * desgarro(g * 1.3, semilla) / (fin - codo)  # el rasgado encoge la boca sin doblarla sobre sí misma
            v = P.brazo(s - max(0, s - codo) * corta + .30 * q * suelto, g, r) - F * (suelto * q ** 1.25 * (1.22 + .10 * math.sin(5 * g + semilla)))
            return v, (g * .10 + semilla * 3, fin - s)
        gs = rango(0, TAU, lados)
        c.superficie(nombre, manga, gs, range(len(perfil)), M[material], P.peso_manga, cu=True, espejo=True, angulo=78, grosor=.003, solo_borde=False)
        n = len(perfil) - 1
        antes = len(c.piezas)
        c.fleco('hilachas', [manga(g, n)[0] for g in gs], [manga(g, n)[0] - manga(g, n - 1)[0] for g in gs], M[material], P.peso_manga, lados * 4, .009, semilla)
        c.piezas.append(c._espejo(c.piezas[antes]))
    hecha('manga', 'lino_o', [(-.045, .014, 0), (-.028, .034, 0), (.005, .050, 0), (.06, .061, .004), (.13, .070, .014), (.20, .079, .040), (.26, .085, .080), (.31, .091, .125), (.360, .098, .168), (.402, .103, .200), (.428, .107, .218)], 34, .070, 5, 10)
    hecha('sobremanga', 'lino', [(-.050, .018, 0), (-.030, .044, 0), (.005, .060, 0), (.055, .072, .004), (.11, .083, .018), (.165, .088, .044), (.215, .091, .085), (.255, .094, .122), (.290, .096, .150)], 32, .085, 8, 9)


# ---------- velo ----------
CORONA = [  # z, semiancho, semifondo, corrimiento atrás, abertura al frente
    (1.7745, .003, .003, .014, .0), (1.7715, .030, .036, .012, .0), (1.760, .057, .072, .007, .0), (1.741, .079, .100, .004, .14), (1.712, .097, .119, .006, .48),
    (1.676, .109, .129, .010, .72), (1.634, .121, .136, .016, .85), (1.590, .134, .143, .021, .88), (1.548, .149, .150, .025, .83), (1.508, .169, .157, .026, .75),
    (1.470, .203, .166, .025, .66), (1.432, .244, .178, .023, .58), (1.390, .279, .192, .021, .52)]
FILAS_CORONA = 20
RUMBOS = [.62, 1.20, 1.95, math.pi, -1.95, -1.20, -.62]  # dónde cae cada pliegue con hueso propio
HOMBRO, CODO, ORILLA = 1.405, 1.275, 1.125  # alturas donde el velo dobla


def ruedo(g):
    """Altura de la orilla. Picos al frente, largo sobre el brazo derecho y punta en la espalda. g de -pi a pi."""
    a = abs(g)
    lado = 1.145 if g > 0 else 1.075
    z = lineal(a, [(.40, 1.275), (.62, 1.245), (.95, lado + .055), (1.25, lado), (1.60, lado + .010), (2.10, 1.105), (2.60, 1.035), (math.pi, .965)])
    return z + .012 * math.sin(6 * g + .8)


def ancho_velo(z):
    """Semiejes por debajo del hombro: pasa por fuera de la manga."""
    return lineal(z, [(.95, .455), (1.12, .418), (1.20, .388), (1.28, .350), (1.34, .314), (1.39, .279)]), lineal(z, [(.95, .272), (1.12, .246), (1.20, .232), (1.28, .218), (1.34, .206), (1.39, .192)])


def en_velo(u, v):
    """u recorre el paño de un borde de la cara al otro; v baja de la coronilla (0) al hombro (1) y a la orilla (2)."""
    if v <= 1:
        z, rx, ry, dy, a = curva_de(CORONA, v * (len(CORONA) - 1))
        a = max(0, a)
    else:
        dy, a = .021, .52 - .10 * (v - 1)
    g = a + u * (TAU - 2 * a)
    corrido, g = g, g if g <= math.pi else g - TAU
    s, co = math.sin(g), math.cos(g)
    if v > 1:
        t = v - 1
        z = mezcla(CORONA[-1][0], ruedo(g) + .050 * desgarro(g * 1.25, 12) * suave(.55, 1, t), t)
        rx, ry = ancho_velo(z)
    baja = suave(1.60, 1.12, z)
    n = (.0022 + .0120 * baja) * (pliegue(g * 6.5 + .5 * math.sin(2 * g + .4)) + .35 * math.sin(g * 17 + z * 9)) * suave(1.765, 1.70, z)
    n += .004 * azar(s * 4, co * 4, z * 9) * suave(1.77, 1.66, z)
    y = -co * (ry + n) + dy
    p = Vector((s * (rx + n), y, z - .115 * max(0, y) * suave(1.48, 1.72, z)))
    if v <= 1:  # el borde se dobla un poco hacia la cara
        borde = suave(.055, 0, min(u, 1 - u)) * suave(1.750, 1.70, z)
        p += Vector((-s * .010, -.006, 0)) * borde
    return p, (corrido * .24, z)


def peso_velo(P):
    def pesos(p):
        cabeza = suave(1.445, 1.625, p.z)
        w = {'cabeza': cabeza}
        baja = suave(HOMBRO + .055, HOMBRO - .055, p.z)
        alto = (1 - cabeza) * (1 - baja)
        lado = .42 * suave(.11, .24, abs(p.x))
        w['pecho'] = alto * (1 - lado)
        w['hombro.L' if p.x > 0 else 'hombro.R'] = alto * lado
        g = math.atan2(p.x, -(p.y - .021))
        a = g if g >= RUMBOS[0] else g + TAU if g < RUMBOS[-1] else None
        lista = [r if r > 0 else r + TAU for r in RUMBOS]
        if a is None:
            i, f = (0, 0.0) if g >= 0 else (len(lista) - 2, 1.0)
        else:
            i = min(len(lista) - 2, max(0, bisect_right(lista, a) - 1))
            f = suave(0, 1, (a - lista[i]) / (lista[i + 1] - lista[i]))
        h = suave(CODO + .05, CODO - .05, p.z)
        for j, q in ((i, 1 - f), (i + 1, f)):
            w[f'velo{j}a'] = (1 - cabeza) * baja * (1 - h) * q
            w[f'velo{j}b'] = (1 - cabeza) * baja * h * q
        return w
    return pesos


def velo(c, M, P):
    oro, pesos = M['bordado'], peso_velo(P)
    us, vs = rango(0, 1, 68), rango(0, 1, FILAS_CORONA) + [1 + x for x in rango(0, .92, 8)[1:] + [1]]
    ob = c.superficie('velo', en_velo, us, vs, M['encaje'], pesos, grosor=.0042, solo_borde=False, mira='eje', angulo=80)
    c.fleco('hilachas', [en_velo(u, 2)[0] for u in us], [en_velo(u, 2)[0] - en_velo(u, 1.92)[0] for u in us], M['encaje'], pesos, 250, .011, 6)
    # Un cordón cose todo el borde de la cara: separa el encaje del cabello a cualquier distancia.
    for u in (0, 1):
        c.tubo('vivo', [en_velo(u, v)[0] for v in vs[3:-1]], [.0034] * len(vs[3:-1]), M['encaje'], pesos, 6, angulo=85)
    # Hilos de oro que serpentean del cuello a la orilla, a los dos lados.
    ondas = [([(.088, .108), (.066, .068), (.012, .044), (-.004, .008), (.024, -.036), (.014, -.066), (-.046, -.098), (-.080, -.132)], .0074),
             ([(.064, .098), (.010, .070), (-.024, .030), (-.026, -.010), (-.044, -.040), (-.076, -.064)], .0056)]
    for lado in (-1, 1):
        plano = vista((lado * .215, -.12, 1.325), (lado * .70, -.70, .16))
        for pts, w in ondas:
            q = [(x * -lado, y) for x, y in pts]
            dibujo = linea(q, w, 7, .35)
            if w > .007:
                dibujo += linea(paralela(q, .0125 * lado), .0040, 7, .3)
            c.calco('hilo.v', ob, dibujo, oro, saca=.0022, **plano)
        # Una hebra larga baja desde la sien.
        c.calco('hebra', ob, linea([(lado * .012, .150), (lado * .004, .085), (lado * .020, .030), (lado * .010, -.040), (lado * .034, -.095)], .0040, 7, .3), oro, saca=.0022, **vista((lado * .13, -.10, 1.50), (lado * .55, -.83, .10)))
    # La espalda lleva su marca: es lo que más se ve desde el tablero cuando camina de espaldas.
    atras = vista((0, .20, 1.265), (0, 1, .22))
    c.calco('divisa', ob, simbolo('velada', .150, curva=8), oro, saca=.0022, **atras)
    ramas = []
    for pts, w in (([(.060, .092), (.104, .060), (.112, .012), (.082, -.040), (.090, -.088), (.050, -.140), (.012, -.190)], .0056), ([(.092, .098), (.130, .058), (.134, .004), (.106, -.044), (.112, -.090)], .0038)):
        ramas += linea(pts, w, 7, .35)
    c.calco('divisa', ob, ramas + volteado(ramas) + rombo(0, -.205, .0065, 1.7), oro, saca=.0022, **atras)
