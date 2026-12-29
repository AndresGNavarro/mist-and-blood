"""La plazoleta de La Junquera: puestos con toldo, pozo, caldero, farol, banca y gallinas. Lo arma edificios.py."""
import math
from mathutils import Vector
from comun import azar, mezcla, rango
from obra import TAU

# Colores en luz lineal, apagados por la lluvia
CRUDO, VINO, INDIGO, OCRE, MUSGO = (.40, .34, .25), (.19, .050, .045), (.055, .070, .125), (.33, .20, .070), (.105, .135, .065)
BARRO, TIZA, HUMO = (.30, .125, .060), (.42, .37, .29), (.080, .066, .056)
LATON = (.86, .415, .115)


# ---------- piezas que se repiten ----------
def torno(o, x, y, z, perfil, lados=12, material='barro', tono=1.0):
    """Pieza redonda. perfil: (radio, altura) de abajo hacia arriba; empieza y termina en el centro si es cerrada."""
    P, T, s = [], [], 0
    for i, (r, h) in enumerate(perfil):
        s += math.dist(perfil[i - 1], (r, h)) if i else 0
        for j in range(lados + 1):
            a = j / lados * TAU
            P.append((x + math.sin(a) * max(r, .001), y + h, z + math.cos(a) * max(r, .001)))
            T.append((j / lados * TAU * max(p[0] for p in perfil), s))
    m = lados + 1
    caras = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(perfil) - 1) for j in range(lados)]
    o.pieza(P, [(caras, [[T[k] for k in c] for c in caras])], material, tono)


def bola(o, x, y, z, r, tono, alto=1.0, lados=8, material='barro'):
    torno(o, x, y, z, [(math.sin(a) * r, -math.cos(a) * r * alto) for a in rango(0, math.pi, 5)], lados, material, tono)


def cesto(o, x, y, z, r=.24, h=.24, asa=False, tono=.8):
    torno(o, x, y, z, [(0, .01), (r * .74, 0), (r * .92, h * .5), (r, h), (r * 1.05, h + .015), (r * .96, h + .02), (r * .86, h * .72), (0, h * .70)], 12, 'junco', tono)
    if asa:
        o.tubo([(x + math.cos(a) * r, y + h + math.sin(a) * r * 1.1, z) for a in rango(0, math.pi, 7)], .016, 4, 'junco', tono)


def huacal(o, x, y, z, w=.58, h=.24, f=.42, giro=0.0):
    """Caja de tablillas. Lo que lleva adentro llega a y + h * .8."""
    with o.en(x, y, z, giro):
        o.tabla((0, .02, 0), (w, .025, f), .7)
        for k in (-1, 1):
            for i in range(2):
                yy = h * (.26 + .50 * i)
                o.tabla((0, yy, k * f / 2), (w + .02, h * .40, .020), o.az(.8, 1.1))
                o.tabla((k * w / 2, yy, 0), (.020, h * .40, f), o.az(.8, 1.1))
            for q in (-1, 1):
                o.tabla((k * (w / 2 - .02), h * .5, q * (f / 2 - .02)), (.035, h, .035), .75)


def costal(o, x, y, z, r=.23, h=.52, grano=OCRE, tono=CRUDO):
    q = o.az(-.03, .03)
    torno(o, x, y, z, [(0, 0), (r * .92, .015), (r * 1.08, h * .28), (r * 1.02, h * .62), (r * .86 + q, h * .90), (r * .95, h), (r * .90, h + .035), (r * .74, h - .01), (r * .70, h - .05)], 12, 'lona', tono)
    torno(o, x, y, z, [(r * .76, h - .05), (r * .45, h + .015), (0, h + .045)], 10, 'barro', grano)


def rollo(o, x, y, z, R=.17, grueso=.020, vueltas=3, capas=2, parado=False, tono=.9):
    """Cuerda enrollada; parado = colgada de una estaca."""
    n = 13
    for c in range(capas):
        P = []
        for i in range(vueltas * n + 1):
            a = i / n * TAU + c
            r = R + (i / n if c % 2 else vueltas - i / n) * grueso * .9 - grueso * vueltas * .5
            u, v, w = math.cos(a) * r, math.sin(a) * r * (1.18 if parado else 1), (c + .5) * grueso * 1.8
            P.append((x + u, y + v, z + w) if parado else (x + u, y + w, z + v))
        o.tubo(P, grueso, 4, 'junco', tono * o.az(.92, 1.08))


def pez(o, x, y, z, largo=.34, giro=0.0, colgado=False, tono=(.20, .215, .215)):
    with o.en(x, y, z, giro):
        def p(t, lado, sube):  # t va de la boca a la cola
            return (sube, -t * largo, lado) if colgado else (t * largo - largo / 2, lado + .03, sube)
        T = [(0, .10), (.10, .55), (.32, 1.0), (.58, .78), (.82, .26), (.88, .22)]
        P, U = [], []
        for t, r in T:
            for j in range(9):
                a = j / 8 * TAU
                P.append(p(t, math.cos(a) * r * .034, math.sin(a) * r * .062))
                U.append((t * largo, j * .03))
        c = [(i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j) for i in range(5) for j in range(8)]
        o.pieza(P, [(c, [[U[k] for k in q] for q in c])], 'barro', tono)
        cola = [p(.84, .004, 0), p(1.0, .004, .058), p(.95, .004, 0), p(1.0, .004, -.058), p(.84, -.004, 0), p(1.0, -.004, .058), p(.95, -.004, 0), p(1.0, -.004, -.058)]
        u4 = [(0, 0), (.05, .05), (.04, 0), (.05, -.05)]
        o.pieza(cola, [([(0, 1, 2, 3), (7, 6, 5, 4)], [u4, u4[::-1]])], 'barro', tuple(v * .7 for v in tono))


def toldo(o, colores, sem, W=1.52, atras=2.66, frente=2.20):
    """Postes y lona a rayas, colgada entre las varas y con faldón de picos."""
    for x in (-1, 1):
        o.viga((x * 1.36, -.05, .92), (x * 1.38, frente + .02, .92), .095, .095, 2, chueca=.05)
        o.viga((x * 1.36, -.05, -.92), (x * 1.38, atras + .02, -.92), .095, .095, 2, chueca=.05)
        o.viga((x * 1.38, atras - .07, -.92), (x * 1.38, frente - .07, .92), .06, .06, 1, chueca=0, fina=True)
        o.viga((x * 1.37, .30, -.92), (x * 1.37, .30, .92), .055, .055, 1, fina=True)
    for z, y in ((.92, frente), (-.92, atras)):
        o.viga((-1.52, y, z), (1.52, y, z), .075, .075, 2, chueca=.03)

    def lona(x, v):
        u = x / W
        cae = (.13 * (1 - u * u) + .02) * math.sin(math.pi * v)
        return Vector((x, mezcla(atras, frente, v) + .055 - cae + .016 * azar(x * 2.3 + sem, v * 3), mezcla(-1.06, 1.10, v)))
    n = 8
    for i in range(n):
        x0, x1 = -W + 2 * W * i / n, -W + 2 * W * (i + 1) / n
        tono = tuple(c * o.az(.92, 1.06) for c in colores[i % len(colores)])
        o.rejilla(lambda u, v: (lona(mezcla(x0, x1, u), v), (mezcla(x0, x1, u), v * 2.2)), [0, .5, 1], rango(0, 1, 6), 'lona', (0, 1, .2), tono)
        for v, k in ((1, 1), (0, -1)):  # faldón
            def pico(u, j, v=v, k=k):
                p, baja = lona(mezcla(x0, x1, u), v), (.17 + .11 * math.sin(math.pi * u) + .02 * azar(x0 * 9 + u, sem)) * (1 if k > 0 else .7)
                return p + Vector((0, -baja * j, k * (.015 + .035 * j * (1 + azar(x0 + u, sem * 2))))), (mezcla(x0, x1, u), 3 + j * baja)
            o.rejilla(pico, [0, .25, .5, .75, 1], [0, 1], 'lona', (0, 0, k), tuple(c * .9 for c in tono))
    for k in (-1, 1):
        o.rejilla(lambda t, j: (lona(k * W, t) + Vector((k * .02 * j, -(.13 + .03 * math.sin(t * 19 + sem)) * j, 0)), (t * 2.2, j * .15)), rango(0, 1, 8), [0, 1], 'lona', (k, 0, 0), tuple(c * .9 for c in colores[0]))


def mostrador(o, mantel=None, L=2.46, y=.84, z=.44):
    for x in (-.95, .95):
        for k in (-1, 1):
            o.viga((x, -.03, z + k * .30), (x, y - .03, z - k * .10), .065, .065, 1, fina=True)
        o.viga((x, .42, z - .24), (x, .42, z + .24), .05, .05, 1, fina=True)
    for i in range(4):
        o.tabla((o.az(-.03, .03), y, z - .285 + i * .19), (L, .045, .18), o.az(.8, 1.1))
    if mantel:
        def tela(u, j):
            onda = .022 * math.sin(u * 17 + z) + .02 * azar(u * 5, 3)
            return [(u * L * .40, y + .029, z - .20), (u * L * .40, y + .030, z + .37), (u * L * .40, y + .012, z + .40), (u * L * .405, y - .20, z + .41 + onda * .6), (u * L * .41, y - .46 - .04 * azar(u * 4, 7), z + .42 + onda)][j], (u * L * .4, j * .22)
        o.rejilla(tela, rango(-1, 1, 14), [0, 1, 2, 3, 4], 'lona', (0, .5, 1), mantel)


# ---------- puestos ----------
def cuerdas(o):
    toldo(o, [CRUDO, INDIGO], 3)
    mostrador(o, INDIGO)
    for i, (x, z) in enumerate(((-.92, .50), (-.45, .36), (-.02, .55), (.42, .36))):
        for k in range(2 if i % 2 else 1):
            rollo(o, x, .87 + k * .075, z, .17 - .02 * k, .019, 3, 2, tono=[.95, .75, 1.05, .85][i])
    cesto(o, .90, .865, .46, .22, .20)
    for i in range(6):
        rollo(o, .90 + o.az(-.08, .08), 1.05 + i * .012, .46 + o.az(-.08, .08), .07, .012, 2, 1, tono=o.az(.7, 1.1))
    for i in range(5):  # colgadas de la vara de atrás
        x = -1.05 + i * .52
        o.tubo([(x, 2.62, -.90), (x, 2.42, -.88)], .010, 4, 'junco', .7, tapas=False)
        rollo(o, x, 2.18, -.90, .16, .018, 3, 2, True, tono=o.az(.75, 1.05))
    for i in range(24):  # juncos por trenzar
        x = 1.05 + o.az(-.13, .13)
        o.tubo([(x, .02, -.45 + o.az(-.1, .1)), (x + o.az(-.05, .05), 1.55 + o.az(-.2, .2), -.74 + o.az(-.08, .08))], .016, 4, 'junco', o.az(.7, 1.05))
    rollo(o, 1.05, .75, -.60, .15, .018, 2, 1, tono=.7)
    for x in (-.75, .1):
        rollo(o, x, .03, .55, .25, .028, 3, 3, tono=o.az(.7, .95))


def huerta(o):
    toldo(o, [CRUDO, MUSGO], 7)
    mostrador(o)
    with o.en(0, .87, .44):
        huacal(o, -.86, 0, 0, giro=.05)
        for i in range(9):
            r = o.az(.085, .105)
            bola(o, -1.05 + (i % 3) * .19, .14 + (i // 6) * .11, -.12 + (i // 3 % 2) * .20 + (i // 6) * .08, r, (.115 + o.az(0, .05), .19 + o.az(0, .05), .065), .86, 9)
        huacal(o, -.18, 0, 0, giro=-.04)
        for i in range(22):
            bola(o, -.18 + o.az(-.22, .22), .15 + o.az(0, .07), o.az(-.15, .15), .047, [(.26, .040, .025), (.31, .085, .030), (.24, .16, .045)][i % 3], .95, 7)
        huacal(o, .50, 0, 0, giro=.03)
        for i in range(12):
            x, z = .50 + o.az(-.2, .2), o.az(-.14, .14)
            torno(o, x, .10, z, [(0, 0), (.040, .03), (.056, .075), (.040, .115), (0, .125)], 7, 'barro', (.40, .33, .34) if i % 3 else (.34, .15, .24))
            for k in range(3):
                a = o.az(0, TAU)
                o.pieza([(x - .012, .22, z), (x + .012, .22, z), (x + math.cos(a) * .09, .33, z + math.sin(a) * .09)], [([(0, 1, 2), (2, 1, 0)], [[(0, 0), (.02, 0), (.01, .1)], [(.01, .1), (.02, 0), (0, 0)]])], 'barro', (.075, .125, .035), (0, 0, 1), 1)
        cesto(o, 1.00, 0, 0, .19, .17)
        for i in range(7):
            torno(o, 1.00 + o.az(-.09, .09), .125, o.az(-.09, .09), [(0, 0), (.030, .02), (.036, .045), (.018, .080), (0, .088)], 7, 'barro', (.45, .36, .26))
    for i, x in enumerate((-1.0, -.62, .75, 1.05)):  # ristras de ajo y cebolla
        o.tubo([(x, 2.20, .88), (x, 1.55, .86)], .012, 4, 'junco', .7, tapas=False)
        for k in range(9):
            a = k * 2.4
            bola(o, x + math.cos(a) * .045, 1.58 + k * .062, .86 + math.sin(a) * .045, .038, (.42, .36, .28) if i % 2 else (.30, .125, .045), 1, 6)
    costal(o, -.82, 0, .62, .22, .46, (.36, .25, .11))
    costal(o, -.30, 0, .66, .20, .40, (.20, .10, .045))
    costal(o, .86, 0, -.50, .24, .56, (.40, .31, .16))
    with o.en(.35, 0, .70):
        huacal(o, 0, 0, 0, .62, .28, .40)
        for i in range(8):
            bola(o, -.20 + (i % 4) * .135, .20, -.09 + (i // 4) * .18, .085, (.36, .15, .030), .74, 9)


def pescado(o):
    toldo(o, [CRUDO, (.17, .19, .20)], 11)
    mostrador(o)
    with o.en(0, .87, .44):
        for i, (x, n) in enumerate(((-.80, 7), (0, 6), (.76, 7))):
            huacal(o, x, 0, 0, .66, .13, .50)
            o.tabla((x, .055, 0), (.62, .03, .46), (.10, .115, .06), material='barro')  # cama de hierba mojada
            for k in range(n):
                pez(o, x + o.az(-.03, .03), .075 + .012 * (k % 2), -.19 + k * .40 / (n - 1), .46 if i != 1 else .54, o.az(-.10, .10) + (math.pi if k % 2 else 0), tono=[(.22, .24, .24), (.25, .215, .15), (.17, .20, .195)][i])
    o.viga((-1.36, 1.98, .55), (1.36, 1.98, .55), .045, .045, 2, chueca=.02, fina=True)
    for i in range(11):
        x = -1.12 + i * .224
        o.tubo([(x, 1.98, .55), (x, 1.88, .55)], .006, 3, 'junco', .6, tapas=False)
        pez(o, x, 1.90, .55, o.az(.32, .42), o.az(-.5, .5), True, (.30, .20, .095))
    torno(o, .92, 0, -.50, [(0, .02), (.25, 0), (.31, .36), (.26, .72), (.235, .72), (.24, .62), (0, .62)], 14, 'madera', .85)
    for y in (.12, .58):
        torno(o, .92, y, -.50, [(.275 + .015 * (y < .3), 0), (.300, .005), (.300, .055), (.275, .06)], 14, 'hierro')
    torno(o, .92, .63, -.50, [(.24, 0), (0, .001)], 14, 'oscuro')
    cesto(o, -.75, 0, .72, .27, .26, True)
    for i in range(4):
        pez(o, -.75 + o.az(-.05, .05), .20 + i * .025, .72 + o.az(-.08, .08), .40, o.az(0, 3), tono=(.21, .225, .22))
    cesto(o, .25, 0, .74, .23, .20)


def loza(o):
    toldo(o, [CRUDO, VINO], 17)
    mostrador(o, VINO)
    jarra = [(0, 0), (.075, 0), (.115, .07), (.110, .14), (.060, .21), (.055, .25), (.070, .275), (.055, .272), (.045, .24), (0, .20)]
    olla = [(0, 0), (.09, 0), (.155, .07), (.160, .13), (.120, .19), (.135, .215), (.118, .213), (.105, .185), (0, .10)]
    plato = [(0, 0), (.06, 0), (.13, .035), (.135, .040), (.06, .014), (0, .012)]
    colores = [BARRO, (.36, .19, .095), TIZA, HUMO, (.13, .16, .13)]
    with o.en(0, .872, .44):
        for i, x in enumerate((-1.05, -.76, -.40, .52, .84, 1.08)):
            forma, z = (jarra, .14) if i % 2 == 0 else (olla, .12)
            torno(o, x, 0, z, forma, 12, 'barro', colores[i % 5])
            if forma is jarra:
                o.tubo([(x + .060 + .055 * math.sin(a), .165 + .075 * math.cos(a), z) for a in rango(0, math.pi, 6)], .012, 4, 'barro', colores[i % 5])
        for i, x in enumerate((-.95, -.55, .70, 1.02)):
            torno(o, x, 0, -.16, olla if i % 2 else jarra, 11, 'barro', colores[(i * 2 + 1) % 5])
        for q, (x, z, n) in enumerate(((-.05, .10, 7), (.24, .02, 5), (-.16, -.17, 4))):
            for i in range(n):
                torno(o, x + o.az(-.006, .006), i * .019, z, plato, 10, 'barro', colores[(q * 2) % 5])
    # Repisa de atrás
    for y in (1.25, 1.75):
        o.tabla((0, y, -.80), (2.62, .035, .24), .85)
        for i in range(8):
            x = -1.12 + i * .32 + o.az(-.03, .03)
            f = [jarra, olla, plato][int(o.az(0, 2.99))]
            for k in range(4 if f is plato else 1):
                torno(o, x, y + .018 + k * .019, -.80, f, 9, 'barro', colores[int(o.az(0, 4.99))])
    grande = [(0, 0), (.13, 0), (.235, .20), (.245, .36), (.150, .56), (.140, .62), (.170, .655), (.145, .65), (.120, .60), (0, .50)]
    for x, z, t in ((-1.02, .72, BARRO), (1.03, .70, (.34, .20, .11))):
        torno(o, x, 0, z, grande, 16, 'barro', t)
    with o.en(.42, 0, .74):
        huacal(o, 0, 0, 0, .60, .26, .40)
        for i in range(16):
            o.tubo([(o.az(-.27, .1), .18 + o.az(0, .10), o.az(-.16, .16)), (o.az(-.05, .28), .20 + o.az(0, .10), o.az(-.16, .16))], .010, 3, 'junco', o.az(.8, 1.1))
        for i in range(3):
            torno(o, -.16 + i * .16, .16, 0, olla, 12, 'barro', colores[i])


# ---------- lo demás de la plazoleta ----------
def pozo(o):
    for i in range(3):
        n = 12
        for j in range(n):
            a = (j + .5 * (i % 2)) / n * TAU
            with o.en(math.sin(a) * .83, .10 + i * .27, math.cos(a) * .83, a):
                o.bloque((0, 0, 0), (.45, .27, .30), 'roca', o.az(.72, 1.05), rudo=.06)
    for j in range(10):
        a = j / 10 * TAU
        with o.en(math.sin(a) * .83, .84, math.cos(a) * .83, a):
            o.bloque((0, 0, 0), (.55, .13, .42), 'roca', o.az(.95, 1.2), rudo=.05, redondo=.35)
    torno(o, 0, .36, 0, [(.72, 0), (0, .001)], 16, 'oscuro')
    for k in (-1, 1):
        o.viga((k * .86, .20, 0), (k * .84, 2.42, 0), .15, .15, 2, chueca=.02)
        o.viga((k * .84, 1.95, 0), (k * .84, 2.40, .40), .07, .07, 1, fina=True)
        o.viga((k * .84, 1.95, 0), (k * .84, 2.40, -.40), .07, .07, 1, fina=True)
        o.viga((k * .84, 2.40, -.56), (k * .84, 2.40, .56), .09, .09, 1, fina=True)
    o.techo(1.72, .54, 2.42, .50, vuelo=.26, vuelo_x=.20, caida=.05, hiladas=3, paso=.18, varas=False, sem=5, tono=.86)
    # Torno, manivela, cuerda y cubeta
    o.tubo([(-.98, 1.62, 0), (1.06, 1.62, 0)], .065, 8, tono=.9)
    for i in range(9):
        o.tubo([(-.16 + i * .038, 1.62 + math.sin(a) * .082, math.cos(a) * .082) for a in rango(0, TAU, 8)], .019, 4, 'junco', .85, tapas=False)
    o.tubo([(1.02, 1.62, 0), (1.10, 1.62, 0), (1.10, 1.36, .10), (1.28, 1.35, .10)], .017, 5, 'hierro')
    o.tubo([(.10, 1.60, .08), (.10, 1.20, .085)], .015, 4, 'junco', .85, tapas=False)
    cubeta(o, .10, .82, .08)
    cubeta(o, .62, 0, 1.12)


def cubeta(o, x, y, z):
    torno(o, x, y, z, [(0, .01), (.115, 0), (.150, .27), (.135, .27), (.130, .20), (0, .20)], 12, 'madera', .9)
    for h, r in ((.05, .124), (.20, .146)):
        torno(o, x, y + h, z, [(r - .01, 0), (r + .004, 0), (r + .008, .028), (r - .01, .028)], 12, 'hierro')
    o.tubo([(x + math.cos(a) * .145, y + .25 + math.sin(a) * .15, z) for a in rango(0, math.pi, 8)], .008, 4, 'hierro', tapas=False)


def brasero(o):
    """Fuego en el suelo con su caldero, para calentarse las manos."""
    for j in range(11):
        a = j / 11 * TAU + o.az(-.06, .06)
        with o.en(math.sin(a) * .56, .06, math.cos(a) * .56, a):
            o.bloque((0, 0, 0), (.30, .22, .24), 'roca', o.az(.55, .85), rudo=.10, redondo=.8)
    torno(o, 0, .02, 0, [(.50, 0), (.30, .05), (0, .07)], 14, 'barro', (.030, .026, .024))
    for j in range(7):
        a = j / 7 * TAU + .3
        o.tubo([(math.sin(a) * .44, .07, math.cos(a) * .44), (math.sin(a + .3) * .05, .17 + .03 * (j % 2), math.cos(a + .3) * .05)], [.050, .036], 6, tono=.32)
    for j in range(26):
        a, r = o.az(0, TAU), o.az(.02, .33)
        o.bloque((math.sin(a) * r, .085 + (.33 - r) * .20, math.cos(a) * r), (o.az(.05, .09),) * 3, 'brasa' if j % 4 else 'barro', (.035, .030, .028) if j % 4 == 0 else 1.0, giro=o.az(0, 3), rudo=.2)
    for j in range(3):
        a = j / 3 * TAU + .5
        o.tubo([(math.sin(a) * .74, -.02, math.cos(a) * .74), (-math.sin(a) * .07, 1.86, -math.cos(a) * .07)], .030, 6, tono=.7)
    for i in range(3):
        o.tubo([(math.cos(a) * .075, 1.66 + i * .03, math.sin(a) * .075) for a in rango(0, TAU, 8)], .012, 4, 'junco', .7, tapas=False)
    o.tubo([(0, 1.66, 0), (0, 1.02, 0)], .010, 4, 'hierro', tapas=False)
    o.tubo([(math.cos(a) * .235, .80 + math.sin(a) * .24, 0) for a in rango(0, math.pi, 9)], .011, 4, 'hierro', tapas=False)
    torno(o, 0, .46, 0, [(0, 0), (.13, .015), (.245, .12), (.262, .23), (.225, .33), (.245, .355), (.225, .355), (.205, .32), (.215, .27)], 16, 'hierro')
    torno(o, 0, .46, 0, [(.215, .27), (0, .275)], 16, 'barro', (.115, .070, .030))
    o.tubo([(.05, .72, .05), (.27, 1.04, .12)], .013, 5, tono=1.0)
    o.punto('fuego', 0, .32, 0)
    o.punto('vapor', 0, .82, 0)


def linterna(o):
    """Farol de mano. Cuelga de (0, .52, 0) y su base queda en el origen."""
    o.tubo([(0, .52, 0), (0, .38, 0)], .008, 4, 'hierro', tapas=False)
    torno(o, 0, .27, 0, [(.135, 0), (.140, .015), (.045, .10), (.020, .125), (0, .126)], 4, 'hierro')
    torno(o, 0, 0, 0, [(0, 0), (.120, 0), (.120, .025), (0, .026)], 4, 'hierro')
    # Filetes de latón y rombo de hierro delante de cada cristal.
    for y, r in ((.016, .123), (.27, .144)):
        torno(o, 0, y, 0, [(r, 0), (r, .012)], 4, 'barro', LATON)
    for j in range(4):
        with o.en(0, 0, 0, j / 4 * TAU + TAU / 8):
            o.tabla((.0, .15, .110), (.014, .26, .014), material='hierro')
        with o.en(0, 0, 0, j / 4 * TAU):
            o.rejilla(lambda u, v: ((u * .070, .025 + v * .245, .074), (u * .22 + .27, v * .4 + .05)), [-1, 1], [0, 1], 'ventana', (0, 0, 1))
            o.tubo([(0, .244, .083), (.054, .15, .083), (0, .056, .083), (-.054, .15, .083), (0, .244, .083)], .007, 4, 'hierro', tapas=False)
            for y in (.043, .257):
                o.tubo([(-.078, y, .081), (.078, y, .081)], .006, 4, 'hierro', tapas=False)


def farol(o):
    o.viga((0, -.25, 0), (.02, 2.72, 0), .14, .14, 3, chueca=.05)
    o.viga((-.05, 2.52, 0), (.62, 2.58, 0), .085, .085, 1, fina=True)
    o.viga((.02, 2.12, 0), (.40, 2.54, 0), .06, .06, 1, fina=True)
    for j in range(4):
        a = j / 4 * TAU + .4
        with o.en(math.sin(a) * .17, .03, math.cos(a) * .17, a):
            o.bloque((0, 0, 0), (.26, .22, .20), 'roca', o.az(.7, 1.0), rudo=.1, redondo=.8)
    with o.en(.54, 2.02, 0):
        linterna(o)
        o.punto('farol', 0, .15, 0)


def banca(o):
    for x in (-.55, .55):
        o.bloque((x, .17, 0), (.24, .42, .38), 'roca', o.az(.75, 1.0), rudo=.07)
    for k in (-1, 1):
        o.tabla((0, .415, k * .105), (1.62, .065, .20), o.az(.85, 1.05), giro=k * .006)


def gallina(o):
    """El cuerpo; la cabeza va aparte para que picotee. Mira hacia +z."""
    sec = [(-.17, .245, .012, .035), (-.12, .215, .045, .070), (-.05, .175, .075, .078), (.03, .165, .078, .075), (.09, .185, .058, .062), (.125, .225, .035, .042)]
    P, T = [], []
    for i, (z, y, rx, ry) in enumerate(sec):
        for j in range(9):
            a = j / 8 * TAU
            P.append((math.sin(a) * rx, y + math.cos(a) * ry, z))
            T.append((j * .05, z))
    c = [(i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j) for i in range(len(sec) - 1) for j in range(8)]
    o.pieza(P, [(c, [[T[k] for k in q] for q in c])], 'barro', 1.0)
    for i in range(5):  # cola
        x = (i - 2) * .013
        o.pieza([(x, .20, -.13), (x * 1.5, .27, -.12), (x * 3, .37 - abs(i - 2) * .02, -.22), (x * 3, .30, -.25)], [([(0, 1, 2, 3), (3, 2, 1, 0)], [[(0, 0), (.1, 0), (.1, .1), (0, .1)], [(0, .1), (.1, .1), (.1, 0), (0, 0)]])], 'barro', .45, (1, 0, 0), 1)
    for k in (-1, 1):
        o.pieza([(k * .076, .215, .05), (k * .086, .165, .03), (k * .070, .150, -.09), (k * .066, .205, -.10)], [([(0, 1, 2, 3), (3, 2, 1, 0)], [[(0, 0), (.1, 0), (.1, .1), (0, .1)], [(0, .1), (.1, .1), (.1, 0), (0, 0)]])], 'barro', .70, (k, 0, 0), 1)
        o.tubo([(k * .034, .11, .0), (k * .036, .015, .012), (k * .036, .006, .055)], .007, 4, 'barro', (.42, .24, .06))


def gallina_cabeza(o):
    """Con el origen en la base del cuello."""
    o.tubo([(0, -.03, -.02), (0, .045, .015), (0, .100, .030), (0, .135, .034), (0, .158, .030)], [.045, .032, .025, .027, .010], 7, 'barro', 1.0)
    o.tubo([(0, .128, .052), (0, .118, .092)], [.011, .002], 4, 'barro', (.45, .27, .07))
    for z, h in ((.012, .178), (.030, .190), (.048, .172)):
        o.pieza([(0, .145, z - .012), (0, .145, z + .012), (0, h, z)], [([(0, 1, 2), (2, 1, 0)], [[(0, 0), (.02, 0), (.01, .03)], [(.01, .03), (.02, 0), (0, 0)]])], 'barro', (.38, .022, .018), (1, 0, 0), 1)
    o.bloque((0, .098, .062), (.012, .034, .014), 'barro', (.36, .022, .018), liso=True)


PUESTOS = {'cuerdas': cuerdas, 'huerta': huerta, 'pescado': pescado, 'loza': loza}
MENORES = {'farol': farol, 'banca': banca, 'gallina': gallina, 'gallina_cabeza': gallina_cabeza}
