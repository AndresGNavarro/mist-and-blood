"""El interior de La Barcaza, abierto como casa de muñecas para la cámara de juego. Uso: npm run interior
Los lugares salen de src/datos/escenarios/taberna.json. y = 0 es el piso, la pared del muelle queda en -z y la barra en -x."""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import superficies  # noqa: E402
import taberna as barcaza  # noqa: E402
from comun import azar, mezcla, rango  # noqa: E402
from mercado import BARRO, CRUDO, HUMO, INDIGO, MUSGO, OCRE, TIZA, VINO, bola, cesto, costal, cubeta, huacal, linterna, pez, rollo, torno  # noqa: E402
from obra import TAU, Obra  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
MAPA = json.load(open(os.path.join(AQUI, '../src/datos/escenarios/taberna.json'), encoding='utf-8'))
LADO = 4096
X, Z, ALTO = MAPA['cuarto']['ancho'] / 2, MAPA['cuarto']['fondo'] / 2, MAPA['cuarto']['alto']
AGUA, ORILLA = -.95, .78  # nivel del agua y ancho de la cubierta que rodea el cuarto
NOGAL, MIEL, CAL = (.62, .52, .46), (1.02, .86, .70), (.92, .86, .76)
ASIENTO, ALZADO = .40, .30  # alto de un asiento y lo que sube el de la barra

JARRA = [(0, 0), (.075, 0), (.115, .07), (.110, .14), (.060, .21), (.055, .25), (.070, .275), (.055, .272), (.045, .24), (0, .20)]
OLLA = [(0, 0), (.09, 0), (.155, .07), (.160, .13), (.120, .19), (.135, .215), (.118, .213), (.105, .185), (0, .10)]
PLATO = [(0, 0), (.06, 0), (.13, .035), (.135, .040), (.06, .014), (0, .012)]
TAZON = [(0, 0), (.055, 0), (.105, .055), (.112, .075), (.100, .073), (.085, .052), (0, .050)]
BOTELLA = [(0, 0), (.052, 0), (.058, .10), (.050, .17), (.020, .22), (.022, .29), (0, .29)]
BARROS = [BARRO, (.36, .19, .095), TIZA, HUMO, (.13, .16, .13)]


# ---------- lo chico ----------
def tarro(o, x, y, z, giro=0.0, tono=(.80, .62, .44)):
    """Tarro de duelas con espuma."""
    with o.en(x, y, z, giro):
        torno(o, 0, 0, 0, [(0, 0), (.056, 0), (.050, .13), (.043, .13), (.043, .11), (0, .11)], 9, 'madera', tono)
        for h in (.022, .092):
            torno(o, 0, h, 0, [(.050, 0), (.058, .002), (.057, .016), (.049, .016)], 9, 'hierro')
        torno(o, 0, .108, 0, [(.046, 0), (.040, .022), (0, .030)], 8, 'barro', (.62, .54, .40))
        o.tubo([(.050, .108, 0), (.092, .098, 0), (.094, .045, 0), (.052, .030, 0)], .010, 4, 'madera', tono)


def vela(o, x, y, z, alto=.13, plato=True):
    if plato:
        torno(o, x, y, z, [(0, 0), (.060, 0), (.074, .018), (.066, .018), (.052, .008), (0, .008)], 10, 'hierro')
    torno(o, x, y, z, [(0, .004), (.030, .004), (.026, alto * .5), (.027, alto), (.020, alto + .006), (0, alto - .006)], 8, 'cera')
    for i in range(2):
        a = o.az(0, TAU)
        o.tubo([(x + math.sin(a) * .026, y + alto, z + math.cos(a) * .026), (x + math.sin(a) * .030, y + alto * o.az(.45, .7), z + math.cos(a) * .030)], [.008, .011], 4, 'cera')
    o.punto('vela', x, y + alto + .012, z)


def pan(o, x, y, z, r=.085, giro=0.0):
    with o.en(x, y, z, giro):
        torno(o, 0, 0, 0, [(0, 0), (r * .8, 0), (r, r * .30), (r * .82, r * .62), (r * .4, r * .82), (0, r * .86)], 10, 'barro', (.46, .235, .085))
        for i in (-1, 0, 1):
            o.tubo([(-r * .45, r * .70, i * r * .34), (0, r * .90 - abs(i) * .012, i * r * .36), (r * .45, r * .70, i * r * .34)], .006, 3, 'barro', (.62, .42, .20))


def servicio(o, y, sem=0):
    """Un plato servido, pan y tarro, para quien come mirando a +z desde -z."""
    torno(o, .02, y, -.17, TAZON, 12, 'barro', BARROS[(sem + 2) % 5])
    torno(o, .02, y + .050, -.17, [(.088, 0), (.05, .006), (0, .008)], 10, 'barro', (.42, .17, .045))
    for i in range(4):
        bola(o, .02 + .045 * math.sin(i * 1.9), y + .055, -.17 + .045 * math.cos(i * 1.9), .014, (.50, .26, .08), .7, 5)
    o.tubo([(.105, y + .075, -.20), (.19, y + .10, -.24)], [.007, .010], 4, tono=.9)
    pan(o, -.20, y, -.06, .072, sem)
    tarro(o, .24, y, -.02, sem * 1.7)


def torcida(o, a, b, r, tono=1.0):
    """Pata redonda, un poco chueca."""
    m = tuple((p + q) / 2 + o.az(-.012, .012) for p, q in zip(a, b))
    o.tubo([a, m, b], [r, r * 1.12, r * .92], 6, 'madera', tono)


def tablero(o, r, y, tablas=4, grueso=.055, tono=MIEL):
    """Tapa redonda hecha de tablas."""
    for i in range(tablas):
        z0, z1 = -r + 2 * r * i / tablas + .004, -r + 2 * r * (i + 1) / tablas - .004
        arco = lambda s: [(s * math.sqrt(max(0, r * r - t * t)), t) for t in rango(z0, z1, 5)]
        P = arco(1) + arco(-1)[::-1]
        if i in (0, tablas - 1):  # la orilla se cierra en punta
            P = [p for j, p in enumerate(P) if abs(p[0]) > 1e-3 or j == 0]
        with o.en(0, y, 0, 0, -math.pi / 2):
            o.losa(P, [], -grueso, o.az(-.003, .003), 'madera', tuple(c * o.az(.88, 1.08) for c in tono))
    torno(o, 0, y - grueso * .5 - .02, 0, [(r - .004, 0), (r + .012, 0), (r + .012, .030), (r - .004, .030)], 20, 'hierro')


def taburete(o, alto=ASIENTO):
    tablero(o, .185, alto, 2, .045, NOGAL)
    for i in range(3):
        a = i / 3 * TAU + .4
        torcida(o, (math.sin(a) * .20, 0, math.cos(a) * .20), (math.sin(a) * .11, alto - .04, math.cos(a) * .11), .022, .85)
    y = alto * .42 if alto < .6 else ALZADO - .02
    f = mezcla(.20, .11, y / alto)
    for i in range(3):
        a, b = i / 3 * TAU + .4, (i + 1) / 3 * TAU + .4
        o.tubo([(math.sin(a) * f, y, math.cos(a) * f), (math.sin(b) * f, y, math.cos(b) * f)], .014, 5, tono=.9)


def mesa(o, r, alto=.74):
    tablero(o, r, alto)
    for k in (-1, 1):
        o.viga((-r * .62, alto - .085, k * r * .42), (r * .62, alto - .085, k * r * .42), .06, .06, 1, fina=True, tono=NOGAL)
    for i in range(4):
        a = i / 4 * TAU + TAU / 8
        torcida(o, (math.sin(a) * r * .80, 0, math.cos(a) * r * .80), (math.sin(a) * r * .55, alto - .05, math.cos(a) * r * .55), .032, .8)
    for i in range(2):
        a = i / 2 * math.pi + TAU / 8
        o.viga((math.sin(a) * r * .74, .20, math.cos(a) * r * .74), (-math.sin(a) * r * .74, .20, -math.cos(a) * r * .74), .035, .05, 1, fina=True, tono=.8)


# ---------- el cuarto ----------
def piso(o):
    ancho = .285
    n = round(2 * Z / ancho)
    for i in range(n):
        z, x = -Z + (i + .5) * 2 * Z / n, -X - o.az(0, 2.4)
        while x < X:
            largo = o.az(2.6, 4.4)
            a, b = max(-X, x), min(X, x + largo)
            if b - a > .05:
                t = o.az(.66, 1.0)
                o.tabla(((a + b) / 2, -.035 + o.az(-.004, .004), z), (b - a - .010, .07, 2 * Z / n - .012), (t * .98, t * .84, t * .74))
                for e in (a + .08, b - .08):
                    if b - a > .5:
                        for k in (-1, 1):
                            o.bloque((e, .002, z + k * .075), (.022, .012, .022), 'hierro', liso=True)
            x += largo
    o.rejilla(lambda u, v: ((u * (X + ORILLA * .9), -.085, v * (Z + ORILLA * .9)), (u, v)), [-1, 1], [-1, 1], 'oscuro', (0, 1, 0))


def pared(o, largo, postes, vanos, sem):
    """Una pared vista desde adentro, mirando a +z: tablas abajo, cal arriba y madera a la vista. vanos: (centro, ancho) de puertas."""
    abre = lambda x: any(abs(x - c) < w / 2 for c, w in vanos)
    n = round(2 * largo / .24)
    for i in range(n):
        x = -largo + (i + .5) * 2 * largo / n
        if not abre(x):
            t = o.az(.58, .86)
            o.tabla((x, .50, -.03 + o.az(-.006, .006)), (.94, 2 * largo / n - .010, .05), (t, t * .86, t * .78), giro=math.pi / 2)
    o.rejilla(lambda u, v: ((u * largo, mezcla(.96, ALTO, v), -.05 + .022 * azar(u * largo * 1.3 + sem, v * 3)), (u * largo, v * (ALTO - .96))), rango(-1, 1, 22), rango(0, 1, 5), 'yeso', (0, 0, 1), CAL)
    for x in postes:
        o.viga((x, -.02, .02), (x, ALTO, .02), .20, .16, 3, tono=NOGAL)
    bordes = sorted([-largo, largo] + [c + s * w / 2 for c, w in vanos for s in (-1, 1)])
    for a, b in zip(bordes[::2], bordes[1::2]):
        o.viga((a, 1.0, .03), (b, 1.0, .03), .10, .13, 4, tono=.80, chueca=.01)
        o.viga((a, .07, .02), (b, .07, .02), .08, .14, 4, tono=.62, chueca=.01)
    o.viga((-largo - .1, ALTO - .02, .02), (largo + .1, ALTO - .02, .02), .26, .24, 6, tono=NOGAL, chueca=.01)


def ventana(o, x, y=1.86, w=1.0, h=1.0):
    """Ventana emplomada; el vidrio lo pinta el juego de noche."""
    with o.en(x, y, .0):
        o.rejilla(lambda u, v: ((u * w / 2, v * h / 2, .012), (u * .5 + .5, v * .5 + .5)), [-1, 1], [-1, 1], 'ventana', (0, 0, 1), (.05, .5, .6))  # azul: el juego la pinta de noche
        for k in (-1, 1):
            o.viga((k * (w / 2 + .05), -h / 2 - .06, .06), (k * (w / 2 + .05), h / 2 + .06, .06), .12, .15, 1, chueca=0, tono=.9)
        o.viga((-w / 2 - .16, h / 2 + .08, .07), (w / 2 + .16, h / 2 + .08, .07), .14, .17, 1, chueca=0, tono=.9)
        o.viga((-w / 2 - .20, -h / 2 - .08, .12), (w / 2 + .20, -h / 2 - .08, .12), .30, .08, 1, chueca=0, tono=.95)
        o.tabla((0, 0, .05), (.05, h, .05), .9)
        o.tabla((0, .06, .05), (h * .05, w, .04), .9, giro=math.pi / 2)
        for i in range(1, 4):  # plomos en rombo
            for k in (-1, 1):
                d = -1 + i * .5
                o.tubo([(max(-1, d - 1) * w / 2 * k, (-1 + max(0, -(d - 1) - 1)) * h / 2, .024), (min(1, d + 1) * w / 2 * k, (1 - max(0, d + 1 - 1)) * h / 2, .024)], .007, 3, 'hierro', tapas=False)
        for k in (-1, 1):  # contraventanas abiertas
            with o.en(k * (w / 2 + .11), 0, .10, k * -.22):
                for i in range(3):
                    o.tabla((k * w * .42 * (i + .5) / 3, o.az(-.01, .01), 0), (h + .04, w * .14 - .010, .035), o.az(.62, .86), giro=math.pi / 2)
                for yy in (-.30, .30):
                    o.tabla((k * w * .21, yy * h, .028), (w * .40, .06, .022), .7)
    o.punto('noche', x, y, .25)


def costilla(o, x, sale=1.45, farol=True):
    """Trabe cortada y su tornapunta, como las costillas de un barco."""
    o.viga((x, ALTO + .06, -.10), (x, ALTO + .10, sale), .19, .22, 3, tono=NOGAL)
    P = [(x, ALTO - 1.05 + .86 * t ** 1.7, .10 + .92 * t) for t in rango(0, 1, 5)]
    for a, b in zip(P, P[1:]):
        o.viga(a, b, .13, .15, 1, tono=.72, chueca=0)
    if farol:
        o.tubo([(x, ALTO + .02, sale - .16), (x, ALTO - .20, sale - .16)], .010, 4, 'hierro', tapas=False)
        with o.en(x, ALTO - .72, sale - .16, .5):
            linterna(o)
        o.punto('farol', x, ALTO - .57, sale - .16)


def corte(o, largo, sem):
    """Pared del lado de la cámara, aserrada abajo para poder mirar adentro. Mira a +z por fuera."""
    alto = .46
    for lado, z in ((-1, -.10), (1, .10)):
        o.rejilla(lambda u, v, z=z: ((u * largo, v * alto - .02, z), (u * largo, v * alto)), rango(-1, 1, 10), [0, 1], 'madera', (0, 0, lado), .62)
    o.viga((-largo - .1, alto + .02, 0), (largo + .1, alto + .02, 0), .28, .11, 8, tono=.92, chueca=.012)
    n = round(2 * largo / 2.1)
    for i in range(n + 1):
        x = -largo + 2 * largo * i / n
        o.viga((x, -.05, 0), (x, alto + .20 + .10 * azar(i * 3.1, sem), 0), .21, .24, 1, tono=NOGAL)


def casco(o):
    """La orilla de la barcaza: cubierta, regala y tracas que bajan al agua."""
    for giro, largo, fondo in ((0, X, Z), (math.pi / 2, Z, X)):
        with o.en(0, 0, 0, giro):
            L, F = largo + ORILLA, fondo + ORILLA
            for i in range(3):
                z = fondo + .12 + (i + .5) * (ORILLA - .12) / 3
                o.tabla((0, -.07 + o.az(-.004, .004), z), (2 * L - .1, .06, (ORILLA - .12) / 3 - .012), o.az(.50, .72))
            o.viga((-L, .04, F), (L, .04, F), .24, .17, 10, tono=.86, chueca=.012)
            m = 6
            for i in range(m):
                y0, y1 = mezcla(-1.75, -.02, i / m), mezcla(-1.75, -.02, (i + 1) / m)
                filas = ((y0, .01), (y0, .065), (y1 + .03, .012))
                mete = lambda y: -.16 * max(0, -y) ** 1.5
                tono = barcaza.VERDIN if y0 < AGUA + .12 else tuple(c * mezcla(.72, 1.10, i / m) for c in barcaza.BREA)
                cortes = [-1, -.36 + .22 * (i % 2), .30 + .20 * (i % 2), 1]
                for a, b in zip(cortes, cortes[1:]):
                    o.rejilla(lambda s, j: ((s * L, filas[j][0], F + filas[j][1] + mete(filas[j][0])), (s * L, filas[j][0] + j * .05)), rango(a, b, 5), [0, 1, 2], 'madera', (0, 0, 1), tono)
            for s in rango(-.88, .88, 5):  # defensas de cuerda
                o.tubo([(s * L, .02, F + .13), (s * L, -.42, F + .15)], .016, 4, 'junco', .7, tapas=False)
                rollo(o, s * L, -.62, F + .06, .20, .042, 2, 2, True, tono=.62)
    for x, z in ((X + ORILLA, Z + ORILLA), (-X - ORILLA, Z + ORILLA), (X + ORILLA, -Z - ORILLA)):
        o.viga((x, -1.8, z), (x, .42, z), .26, .26, 3, tono=.62)
    # Lo que hay en la orilla: norays, cabos y un cubo
    for x, z in ((-5.6, Z + .46), (3.4, Z + .46)):
        with o.en(x, -.05, z):
            for d in (-.14, .14):
                o.viga((d, -.05, 0), (d, .40, 0), .12, .12, 1, tono=.7)
            o.viga((-.30, .25, 0), (.30, .25, 0), .08, .08, 1, tono=.75)
            for i in range(3):
                o.tubo([(math.cos(a) * .235, .08 + i * .05, math.sin(a) * .11) for a in rango(0, TAU, 9)], .024, 4, 'junco', barcaza.CABO, tapas=False)
    barcaza.cuerda(o, (-5.6, .10, Z + .5), (-7.8, AGUA - .1, Z + 2.6), .20, .028, 9)
    barcaza.cuerda(o, (3.4, .10, Z + .5), (5.4, AGUA - .1, Z + 2.8), .20, .028, 9)
    rollo(o, .6, -.03, Z + .46, .25, .030, 3, 3, tono=.8)
    cubeta(o, X + .42, -.04, 2.6)
    rollo(o, X + .44, -.03, -1.6, .24, .030, 3, 3, tono=.75)


# ---------- muebles, cada uno en su lugar del mapa ----------
def barra(o, m):
    L, A, y = m['largo'] / 2, m['ancho'] / 2, 1.07
    for i in range(3):
        o.tabla((o.az(-.02, .02), y, -A + (i + .5) * (2 * A + .12) / 3), (2 * L + .16, .075, (2 * A + .12) / 3 - .008), tuple(c * o.az(.92, 1.08) for c in MIEL))
    n = round(2 * L / .21)
    for i in range(n):
        t = o.az(.62, .92)
        o.tabla((-L + (i + .5) * 2 * L / n, .53, A - .10 + o.az(-.004, .004)), (1.0, 2 * L / n - .010, .05), (t, t * .82, t * .70), giro=math.pi / 2)
    for k in (-1, 1):
        o.tabla((k * (L - .03), .53, -.04), (.05, 1.0, 2 * A - .16), .75)
    for x in rango(-L + .06, L - .06, 4):
        o.viga((x, 0, A - .05), (x, y - .03, A - .05), .13, .11, 2, tono=NOGAL)
    o.viga((-L, .10, A - .04), (L, .10, A - .04), .09, .16, 4, tono=.66)
    # Un cabo grueso corre bajo la tapa y otro sirve para apoyar los pies
    tramos = rango(-L + .06, L - .06, 4)
    for a, b in zip(tramos, tramos[1:]):
        barcaza.cuerda(o, (a, y - .10, A + .03), (b, y - .10, A + .03), .09, .022, 7)
        o.tubo([(a, .24, A + .16), (b, .24, A + .16)], .026, 6, 'hierro')
    for x in tramos:
        o.tubo([(x, .24, A + .16), (x, .24, A - .02)], .016, 4, 'hierro')
    o.rejilla(lambda u, v: ((u * L * .98, .45, mezcla(-A + .05, A - .15, v)), (u * L, v)), [-1, 1], [0, 1], 'madera', (0, 1, 0), .5)
    # Encima: barrilito con llave, jarras, cuencos servidos, trapo, queso, velas
    y += .038
    with o.en(-1.95, y, -.05):
        for k in (-1, 1):
            o.viga((k * .16, .04, -.22), (k * .16, .04, .22), .06, .08, 1, tono=.7)
        with o.en(0, .26, -.26, 0, math.pi / 2):
            barcaza.barril(o, 0, 0, 0, .20, .50, .95)
        o.tubo([(0, .16, .24), (0, .16, .34), (0, .11, .35)], .016, 6, 'hierro')
        o.tubo([(-.05, .19, .31), (.05, .19, .31)], .010, 4, 'hierro')
    tarro(o, -1.95, y, .36, .6)
    vela(o, -1.40, y, -.12, .17)
    for x, z, f, t in ((-1.12, .16, JARRA, 0), (-.92, -.10, JARRA, 3), (2.36, -.10, OLLA, 1), (2.52, .22, JARRA, 2)):
        torno(o, x, y, z, f, 14, 'barro', BARROS[t])
        if f is JARRA:
            o.tubo([(x + .060 + .055 * math.sin(a), y + .165 + .075 * math.cos(a), z) for a in rango(0, math.pi, 6)], .012, 4, 'barro', BARROS[t])
    for i in range(6):
        torno(o, -.52, y + i * .021, -.18, PLATO, 12, 'barro', TIZA)
    for i, x in enumerate((-.42, -.18)):
        torno(o, x, y, .16 - i * .06, TAZON, 12, 'barro', BARROS[i])
        torno(o, x, y + .05, .16 - i * .06, [(.088, 0), (0, .008)], 10, 'barro', (.42, .17, .045))
    o.rejilla(lambda u, v: ((.62 + u * .20 + .02 * math.sin(v * 5), y + .012 + .014 * azar(u * 4, v * 5), -.16 + v * .15), (u * .2, v * .15)), rango(-1, 1, 5), rango(-1, 1, 5), 'lona', (0, 1, 0), VINO)
    tarro(o, .30, y, .28, 2.2)
    tarro(o, 1.48, y, .26, 1.1)
    torno(o, 1.02, y, .04, [(0, 0), (.20, 0), (.21, .03), (0, .032)], 14, 'madera', 1.0)
    torno(o, 1.02, y + .03, .04, [(0, 0), (.13, 0), (.135, .05), (.12, .10), (0, .105)], 12, 'barro', (.62, .42, .13))
    pan(o, 1.80, y, -.12, .10, .4)
    pan(o, 1.98, y, .02, .085, 1.4)
    vela(o, 2.08, y, -.24, .14)


def alacena(o, m):
    L, F = m['largo'] / 2, m['ancho'] / 2
    o.tabla((0, .92, 0), (2 * L + .06, .06, 2 * F + .04), .95)
    n = 6
    for i in range(n):  # puertas de abajo
        x, w = -L + (i + .5) * 2 * L / n, 2 * L / n
        for j in range(3):
            t = o.az(.60, .84)
            o.tabla((x - w / 2 + (j + .5) * w / 3, .46, F - .03), (.84, w / 3 - .012, .04), (t, t * .85, t * .74), giro=math.pi / 2)
        for yy in (.18, .74):
            o.tabla((x, yy, F - .002), (w - .06, .055, .02), .66)
        bola(o, x + (.5 - i % 2) * (w - .16), .50, F + .015, .022, (.10, .09, .08), 1, 6, 'hierro')
    for x in rango(-L, L, 3):
        o.viga((x, 0, F - .02), (x, .92, F - .02), .09, .08, 1, fina=True, tono=NOGAL)
        o.viga((x, .92, -F + .26), (x, 2.86, -F + .26), .075, .075, 2, fina=True, tono=NOGAL)
        o.viga((x, .92, -F + .02), (x, 2.86, -F + .02), .075, .075, 2, fina=True, tono=NOGAL)
    alturas = (1.36, 1.80, 2.24, 2.68)
    for y in alturas:
        o.tabla((0, y, -F + .15), (2 * L + .08, .04, .34), .95)
    for e, y in enumerate((.93,) + alturas):
        x = -L + .16
        while x < L - .12:
            que = int(o.az(0, 5.99))
            z, y0 = -F + .15 + o.az(-.02, .03), y + .022 + (.01 if e == 0 else 0)
            t = BARROS[int(o.az(0, 4.99))]
            if que == 0:
                torno(o, x, y0, z, JARRA, 10, 'barro', t)
                x += .27
            elif que == 1 and e < 4:
                torno(o, x + .02, y0, z, OLLA, 11, 'barro', t)
                x += .35
            elif que == 2:
                for k in range(int(o.az(3, 7))):
                    torno(o, x + o.az(-.006, .006), y0 + k * .021, z, PLATO, 9, 'barro', t)
                x += .30
            elif que == 3:
                for k in range(3):
                    torno(o, x + k * .125 - .02, y0, z + o.az(-.04, .04), BOTELLA, 7, 'barro', [(.045, .10, .075), (.13, .065, .030), (.05, .08, .13)][int(o.az(0, 2.99))])
                x += .42
            elif que == 4:
                for k in range(int(o.az(2, 4))):
                    barcaza.cuenco(o, x, y0 + k * .030, z, t, .10)
                x += .26
            else:
                with o.en(x + .04, y0 + .14, z - .10, 0, math.pi / 2):
                    barcaza.barril(o, 0, 0, 0, .125, .28, .95)
                x += .34
    # Cucharones y manojos colgados de la repisa de arriba
    for i, x in enumerate(rango(-L + .5, L - .5, 7)):
        z = F + .02
        o.tubo([(x, 2.70, -F + .30), (x, 2.70, z)], .010, 4, 'hierro')
        if i % 2:
            o.tubo([(x, 2.70, z), (x, 2.34, z)], .009, 4, 'hierro')
            torno(o, x, 2.27, z, [(0, 0), (.045, .012), (.060, .05), (.050, .05), (0, .02)], 8, 'hierro')
        else:
            for k in range(6):
                a = k * 2.4
                bola(o, x + math.sin(a) * .040, 2.62 - k * .058, z + math.cos(a) * .040, .040, (.62, .52, .40) if i % 4 else (.44, .13, .05), .9, 6)


def toneles(o, m):
    """Dos toneles acostados y uno encima, con llave de madera."""
    for x, y, r in ((-.62, .47, .43), (.36, .47, .43), (-.13, 1.22, .43)):
        with o.en(x, y, -.50, 0, math.pi / 2):
            barcaza.barril(o, 0, 0, 0, r, 1.05, .82)
        torno_tapa(o, x, y, .55, r * .78)
    for k in (-.62, .36):
        for z in (-.32, .32):
            for s in (-1, 1):
                o.bloque((k + s * .30, .09, z), (.20, .18, .16), 'madera', .6, liso=True)
    cubeta(o, -.62, 0, .82)


def torno_tapa(o, x, y, z, r):
    """La cara del tonel: tablas, cruz y llave."""
    with o.en(x, y, z, 0, math.pi / 2):
        for i in range(4):
            a, b = -r + 2 * r * i / 4 + .004, -r + 2 * r * (i + 1) / 4 - .004
            P = [(math.sqrt(max(0, r * r - t * t)), t) for t in rango(a, b, 4)] + [(-math.sqrt(max(0, r * r - t * t)), t) for t in rango(b, a, 4)]
            P = [p for j, p in enumerate(P) if abs(p[0]) > 1e-3 or j in (0, 4)]
            with o.en(0, 0, 0, 0, -math.pi / 2):
                o.losa(P, [], -.01, .008, 'madera', o.az(.80, 1.05))
    o.tabla((x, y, z + .025), (r * 1.7, .09, .03), .7)
    o.tubo([(x, y - r * .55, z), (x, y - r * .55, z + .14)], .024, 6, tono=1.0)
    o.tubo([(x, y - r * .55 + .06, z + .10), (x, y - r * .55 - .05, z + .10)], .013, 5, tono=1.0)


def hogar(o, m):
    """Chimenea de piedra con lumbre, caldero y repisa."""
    W, F, boca, alto = m['largo'] / 2, m['ancho'] / 2, .92, 1.30
    frente = F
    for k in (-1, 1):  # jambas de sillares
        for i in range(5):
            w = W - boca + (.06 if i % 2 else -.02)
            o.bloque((k * (W - w / 2), .14 + i * .285, frente - .28), (w, .28, .62 + .05 * (i % 2)), rudo=.06, tono=o.az(.80, 1.08))
        o.rejilla(lambda u, v, k=k: ((k * (W - .03), v * alto, mezcla(-F, frente - .5, u)), (u * 1.4, v * alto)), rango(0, 1, 3), rango(0, 1, 3), 'piedra', (k, 0, 0), .95)
        o.rejilla(lambda u, v, k=k: ((k * boca, v * 1.5, mezcla(-F + .10, frente - .1, u)), (u * 1.4, v * 1.5)), rango(0, 1, 3), rango(0, 1, 3), 'piedra', (-k, 0, 0), (.34, .28, .26))
    n = 9
    for i in range(n):  # arco rebajado
        a = mezcla(-.62, .62, (i + .5) / n)
        R = boca / math.sin(.66)
        o.bloque((math.sin(a) * (R + .17), alto - R * math.cos(.66) + (R + .17) * math.cos(a) - .16, frente - .22), (.235, .36, .56), rudo=.05, tono=o.az(.82, 1.10), giro=-a)
    o.rejilla(lambda u, v: ((u * boca, v * 1.62, -F + .10), (u * boca, v * 1.62)), rango(-1, 1, 4), rango(0, 1, 4), 'piedra', (0, 0, 1), (.30, .24, .22))
    # Campana que se angosta hasta la trabe
    y0, y1 = 1.74, ALTO + .42
    ancho, sale = lambda v: mezcla(W + .02, W * .62, v ** .8), lambda v: mezcla(frente - .02, frente - .62, v ** .8)
    o.rejilla(lambda u, v: ((u * ancho(v), mezcla(y0, y1, v), sale(v) + .02 * azar(u * 5, v * 7)), (u * W, v * (y1 - y0))), rango(-1, 1, 8), rango(0, 1, 6), 'piedra', (0, .3, 1))
    for k in (-1, 1):
        o.rejilla(lambda u, v, k=k: ((k * ancho(v), mezcla(y0, y1, v), mezcla(-F, sale(v), u)), (u * 1.4, v * (y1 - y0))), rango(0, 1, 3), rango(0, 1, 6), 'piedra', (k, 0, 0), .9)
        for i in range(5):
            v = (i + .5) / 5
            o.bloque((k * (ancho(v) - .10), mezcla(y0, y1, v), sale(v) - .08), (.30 if i % 2 else .22, (y1 - y0) / 5 - .01, .26), rudo=.07, tono=o.az(.85, 1.05))
    o.rejilla(lambda u, v: ((u * ancho(1), y1 - .02, mezcla(-F, sale(1), v)), (u, v)), [-1, 1], [0, 1], 'oscuro', (0, 1, 0))
    n = 5
    for i in range(n):  # el tiro se ve cortado, con su borde de piedra
        x, w = ancho(1) * (2 * (i + .5) / n - 1), 2 * ancho(1) / n
        for z in (sale(1) - .10, -F + .12):
            o.bloque((x, y1, z), (w - .02, .16, .26), rudo=.05, tono=o.az(.55, .75))
    for k in (-1, 1):
        o.bloque((k * (ancho(1) - .12), y1, (sale(1) - F) / 2), (.26, .15, sale(1) + F - .46), rudo=.05, tono=.62)
    # Repisa con cuencos, una barquita y velas
    o.viga((-W - .16, 1.70, frente - .06), (W + .16, 1.70, frente - .06), .42, .16, 5, tono=.86, chueca=.012)
    y, z = 1.785, frente + .00
    vela(o, -1.34, y, z, .18)
    vela(o, -1.18, y, z + .05, .11)
    vela(o, 1.30, y, z, .15)
    torno(o, .98, y, z, JARRA, 12, 'barro', BARROS[1])
    for i in range(3):
        barcaza.cuenco(o, .62 + (i % 2) * .02, y + i * .030, z, BARROS[(i + 2) % 5], .10)
    with o.en(-.28, y + .05, z + .02, .12):  # barquita tallada
        P = lambda s, j: ((s * .26, (.10 + .05 * s * s, .0)[j] - .03, (.075 * (1 - s * s) ** .6, .02 * (1 - s * s))[j]), (s * .26, j * .1))
        for k in (-1, 1):
            o.rejilla(lambda s, j, k=k: ((P(s, j)[0][0], P(s, j)[0][1], k * P(s, j)[0][2]), P(s, j)[1]), rango(-1, 1, 8), [0, 1], 'madera', (0, 0, k), MIEL)
        o.rejilla(lambda s, j: ((s * .25, .075 + .05 * s * s, (j * 2 - 1) * .07 * (1 - s * s) ** .6), (s * .25, j * .1)), rango(-1, 1, 8), [0, 1], 'madera', (0, 1, 0), .8)
        o.tubo([(0, .05, 0), (0, .42, 0)], .008, 5)
        o.rejilla(lambda u, v: ((u * mezcla(.11, .08, v), .14 + v * .22, .012 + .035 * math.sin(math.pi * v) * (1 - u * u)), (u * .1, v * .2)), rango(-1, 1, 4), rango(0, 1, 4), 'lona', (0, 0, 1), VINO)
    # Losa del frente, lumbre y leña
    for i in range(4):
        o.bloque((-W + .38 + i * (2 * W - .76) / 3, .035, frente + .20), ((2 * W) / 4 - .02, .12, .52), rudo=.04, tono=o.az(.75, 1.0))
    o.rejilla(lambda u, v: ((u * boca, .055 + .02 * azar(u * 6, v * 6), mezcla(-F + .1, frente, v)), (u * boca, v * 1.4)), rango(-1, 1, 6), rango(0, 1, 5), 'piedra', (0, 1, 0), (.42, .36, .36))
    c = -.10
    for k in (-1, 1):  # morillos
        o.tubo([(k * .42, .05, c + .42), (k * .42, .20, c + .42), (k * .42, .20, c - .36)], .022, 5, 'hierro')
        bola(o, k * .42, .34, c + .42, .045, (.10, .10, .11), 1, 7, 'hierro')
        o.tubo([(k * .42, .18, c + .42), (k * .42, .32, c + .42)], .018, 5, 'hierro')
    for x, y_, z_, g, r in ((0, .27, .16, .04, .085), (.03, .28, -.10, -.10, .090), (-.04, .43, .04, .14, .075), (.20, .16, .26, .5, .055)):
        d = .62 if r > .06 else .34
        o.tubo([(x - d * math.cos(g), y_ - .02, c + z_ + d * math.sin(g)), (x, y_, c + z_), (x + d * math.cos(g), y_ + .01, c + z_ - d * math.sin(g))], [r, r * 1.06, r * .94], 8, 'corteza', .42)
    o.rejilla(lambda u, v: ((math.sin(u) * v * .66, .075 + .10 * (1 - v * v) + .012 * azar(u * 2, v * 5), c + .10 + math.cos(u) * v * .48), (u, v)), rango(0, TAU, 18), rango(0, 1, 4), 'barro', (0, 1, 0), (.13, .12, .125))  # ceniza
    for i in range(46):
        a, r = o.az(0, TAU), o.az(.04, .58)
        o.bloque((math.sin(a) * r, .115 + (.58 - r) * .12, c + .06 + math.cos(a) * r * .74), (o.az(.05, .10),) * 3, 'brasa' if i % 4 else 'barro', (.035, .030, .028) if i % 4 == 0 else 1.0, giro=o.az(0, 3), rudo=.2)
    o.punto('fuego', 0, .22, c + .06)
    # Caldero en su brazo de hierro
    o.tubo([(-boca + .04, .10, -.05), (-boca + .04, 1.24, -.05), (.18, 1.20, .10)], .020, 5, 'hierro')
    o.tubo([(.10, 1.20, .09), (.10, 1.05, .09)], .010, 4, 'hierro', tapas=False)
    o.tubo([(.10 + math.cos(a) * .215, .88 + math.sin(a) * .18, .09) for a in rango(0, math.pi, 9)], .010, 4, 'hierro', tapas=False)
    torno(o, .10, .60, .09, [(0, 0), (.13, .015), (.225, .11), (.235, .20), (.205, .28), (.225, .305), (.200, .300), (.185, .25), (0, .25)], 16, 'hierro')
    torno(o, .10, .85, .09, [(.19, 0), (.10, .008), (0, .010)], 12, 'barro', (.40, .16, .045))
    o.punto('vapor', .10, .92, .09)
    # Leña a un lado y atizador
    for i in range(12):
        f = 0 if i < 5 else (1 if i < 9 else 2)
        k = i - (0, 5, 9)[f]
        x, r = W + .16 + f * .06 + k * .150, o.az(.060, .078)
        o.tubo([(x, .075 + f * .130, -F + .10), (x + o.az(-.02, .02), .075 + f * .130, -F + .62 + o.az(-.05, .05))], r, 7, 'corteza', o.az(.55, .85))
    o.tubo([(-W - .10, .02, frente + .05), (-W - .02, 1.15, frente - .30)], .012, 5, 'hierro')


def mesa_larga(o, m):
    """La mesa que espera: nueve cuencos boca abajo, uno por cada vecino que está fuera."""
    L, y = m['largo'] / 2 - .12, .76
    for i in range(4):
        o.tabla((o.az(-.03, .03), y + o.az(-.003, .003), -.50 + (i + .5) * .25), (2 * L, .07, .242), tuple(c * o.az(.92, 1.10) for c in MIEL))
    for x in (-L + .55, 0, L - .55):
        for k in (-1, 1):
            o.viga((x, 0, k * .44), (x, y - .06, k * .26), .10, .10, 2, tono=NOGAL)
        o.viga((x, y - .075, -.46), (x, y - .075, .46), .10, .09, 1, tono=NOGAL)
        o.viga((x, .24, -.38), (x, .24, .38), .08, .08, 1, tono=.72)
    o.viga((-L + .55, .30, 0), (L - .55, .30, 0), .08, .11, 3, tono=.72)
    for k in (-1, 1):  # bancas
        for i in range(2):
            o.tabla((o.az(-.02, .02), ASIENTO + .02, k * (.80 + i * .155)), (2 * L - .2, .05, .148), (.80 * o.az(.9, 1.1), .66, .56))
        for x in (-L + .5, 0, L - .5):
            for s in (-1, 1):
                o.viga((x, 0, k * .878 + s * .14), (x, ASIENTO - .01, k * .878 + s * .08), .06, .06, 1, fina=True, tono=.7)
    y += .036
    # Un paño angosto corre por el centro
    o.rejilla(lambda u, v: ((u * (L - .25), y + .004 + .004 * azar(u * 9, v * 3), v * .155), (u * L, v * .155)), rango(-1, 1, 12), [-1, 0, 1], 'lona', (0, 1, 0), VINO)
    # Bordado ocre del paño, separado de la vajilla y de las tres velas.
    hilo = (.76, .40, .12)
    for z in (-.13, .13):
        o.tubo([(-L + .25, y + .01, z), (L - .25, y + .01, z)], .007, 4, 'barro', hilo)
    for x in rango(-L + .42, L - .42, 12):
        o.tubo([(x + dx, y + .01, z) for dx, z in ((0, .09), (.115, 0), (0, -.09), (-.115, 0), (0, .09))],
               .006, 4, 'barro', hilo, tapas=False)
    sitios = [(x, -.33) for x in rango(-1.75, 1.75, 3)] + [(x, .33) for x in rango(-2.05, 2.05, 4)]
    for i, (x, z) in enumerate(sitios):
        x, z = x + o.az(-.03, .03), z + o.az(-.02, .02)
        torno(o, x, y, z, [(0, 0), (.165, 0), (.180, .014), (.165, .016), (0, .012)], 14, 'madera', .62)
        barcaza.cuenco(o, x, y + .012, z, [TIZA, (.40, .30, .20), TIZA, (.36, .19, .095), (.42, .37, .29)][i % 5], .118)
        o.tubo([(x + .215, y + .010, z - .07), (x + .220, y + .012, z + .05)], [.009, .008], 4, tono=1.05)
        bola(o, x + .222, y + .014, z + .075, .022, (.42, .28, .17), .5, 6)
    for x, h in ((-.95, .15), (.10, .20), (1.10, .13)):
        vela(o, x, y + .004, 0, h)
    torno(o, -.42, y, .02, JARRA, 12, 'barro', BARROS[0])
    pan(o, .62, y + .004, .01, .11, .7)


def mesa_chica(o, m):
    mesa(o, m['radio'])
    y, sem = .742, {'ballestera': 0, 'baluarte': 1, 'cronista': 2, 'velada': 3}[m['de']]
    servicio(o, y, sem)
    vela(o, -.04, y, .24, .12 + .02 * sem)


def mesa_dados(o, m):
    r, y = m['radio'], .742
    mesa(o, r)
    vela(o, .05, y, .06, .10)
    for i, (x, z) in enumerate(((.30, -.22), (-.38, .06), (.10, .38), (.40, .16))):
        tarro(o, x, y, z, i * 1.9)
    for x, z, g in ((-.10, -.16, .3), (-.02, -.23, 1.1), (.09, -.12, .8)):  # dados de hueso
        with o.en(x, y + .021, z, g):
            o.bloque((0, 0, 0), (.042,) * 3, 'barro', (.72, .66, .54), rudo=0, redondo=.12)
    for i in range(9):
        x, z = -.22 + .05 * (i % 3) + o.az(-.01, .01), .22 + .045 * (i // 3)
        torno(o, x, y, z, [(0, 0), (.018, 0), (.018, .006), (0, .006)], 7, 'hierro')
    # Una jarra volcada
    with o.en(-.28, y + .10, -.26, .8, math.pi / 2):
        torno(o, 0, 0, 0, JARRA, 12, 'barro', BARROS[3])


def barril_mesa(o, m):
    barcaza.barril(o, 0, 0, 0, .36, .80, .92)
    tablero(o, m['radio'], .84, 4, .04)
    tarro(o, .28, .842, .12, .4)
    with o.en(.10, .842 + .055, .30, 1.2, math.pi / 2):
        torno(o, 0, 0, 0, [(0, 0), (.056, 0), (.050, .13), (.043, .13), (.043, .02), (0, .02)], 9, 'madera', (.80, .62, .44))


def banca(o, m):
    L = m['largo'] / 2
    for i in range(2):
        o.tabla((0, ASIENTO - .02, -.10 + i * .20), (2 * L, .05, .19), .95)
    for x in (-L + .18, L - .18):
        for k in (-1, 1):
            torcida(o, (x, 0, k * .19), (x * .96, ASIENTO - .04, k * .11), .028, .8)
    o.rejilla(lambda u, v: ((-.12 + u * .34, ASIENTO + .012 + (0 if abs(v) < .8 else -.16), v * .215), (u * .3, v * .25)), rango(-1, 1, 5), [-1.02, -.98, -.75, .75, .98, 1.02], 'lona', (0, 1, 0), INDIGO)


def cajas(o, m):
    huacal(o, -.25, 0, 0, .70, .36, .50, .1)
    huacal(o, -.20, .37, .02, .62, .30, .46, -.15)
    costal(o, .42, 0, .05, .23, .50, OCRE)
    costal(o, .30, 0, -.36, .21, .46, (.42, .36, .25), (.30, .27, .22))
    for i in range(6):
        torno(o, -.40 + (i % 3) * .15, .45, -.08 + (i // 3) * .19, BOTELLA, 7, 'barro', [(.045, .10, .075), (.13, .065, .030)][i % 2])


MUEBLES = {'barra': barra, 'alacena': alacena, 'toneles': toneles, 'hogar': hogar, 'mesa_larga': mesa_larga, 'mesa': mesa_chica, 'mesa_dados': mesa_dados, 'barril': barril_mesa, 'banca': banca, 'cajas': cajas}


# ---------- lo que cuelga de las paredes ----------
def capa(o, x, y, z, largo, tono, sem):
    """Una capa colgada de su estaca."""
    o.tubo([(x, y, z - .14), (x, y + .03, z + .03)], .017, 5, tono=.9)
    def tela(u, v):
        a = u * math.pi / 2
        r = mezcla(.045, .20, v ** .7) * (1 + .16 * math.sin(u * 9 + sem) * v)
        return (x + math.sin(a) * r * 1.15, y + .02 - v * largo - .05 * azar(u * 4, sem) * v, z - .10 + math.cos(a) * r * .75), (u * .4, v * largo)
    o.rejilla(tela, rango(-1, 1, 12), rango(0, 1, 6), 'lona', (0, 0, 1), tono)


def red(o, x, y, z, w, h):
    """Red de pesca con corchos, colgada de tres estacas."""
    cae = lambda u, v: (x + u * w / 2 * (1 - .10 * v), y - .16 * (1 - abs(2 * abs(u) - 1)) * (1 - v) - v * h * (.72 + .28 * math.cos(u * 1.5)), z + .02 + .06 * math.sin(v * 3 + u * 2) * v)
    n, m = 14, 8
    for i in range(n + 1):
        for s in (-1, 1):
            P = []
            for j in range(m + 1):
                u = -1 + 2 * (i + s * j * .5) / n
                if -1.001 <= u <= 1.001:
                    P.append(cae(max(-1, min(1, u)), j / m))
            if len(P) > 1:
                o.tubo(P, .007, 3, 'junco', .75, tapas=False)
    o.tubo([cae(u, 0) for u in rango(-1, 1, 16)], .014, 4, 'junco', .85)
    for i in range(7):
        p = cae(-1 + 2 * (i + .5) / 7, 0)
        torno(o, p[0], p[1] - .035, p[2], [(0, 0), (.032, .008), (.036, .035), (.032, .062), (0, .07)], 7, 'barro', (.50, .26, .11))
    for u in (-1, 0, 1):
        p = cae(u, 0)
        o.tubo([(p[0], p[1], z - .08), (p[0], p[1] + .02, z + .05)], .018, 5, tono=.9)


def remos(o, x, y, z):
    for k in (-1, 1):
        a, b = (x - k * .95, y - .34, z + .02 * k), (x + k * .95, y + .34, z + .02 * k)
        o.tubo([a, tuple((p + q) / 2 for p, q in zip(a, b)), b], [.026, .030, .026], 6, tono=(1.0, .85, .72))
        with o.en(b[0] + k * .17, b[1] + .062, b[2]):
            o.tabla((0, 0, 0), (.46, .15, .028), (1.0, .80, .66), giro=k * .343)


def escalera(o, z0):
    """Sube al tapanco, pegada a la pared de la barra."""
    for k in (-1, 1):
        o.viga((-X + .95, 0, z0 + k * .27), (-X + .22, ALTO + .25, z0 + k * .27), .08, .11, 2, tono=.86)
    for i in range(9):
        t = (i + .7) / 9.6
        x, y = mezcla(-X + .95, -X + .22, t), t * (ALTO + .25)
        o.tubo([(x, y, z0 - .30), (x, y, z0 + .30)], .022, 5, tono=1.0)


def decorar(o):
    with o.en(0, 0, -Z):  # pared del muelle
        d = MAPA['puerta']['x']
        for k in (-1, 1):
            o.viga((d + k * .78, 0, .05), (d + k * .78, ALTO, .05), .20, .20, 3, tono=NOGAL)
        o.puerta(d, .02, 1.98, 1.12, escalon=False)
        o.punto('puerta', d, 1.2, .3)
        barcaza.rotulo(o, d, 2.74, .25, 2.10, .42, 'nombre', 1.55, .0035)
        remos(o, .3, 2.86, .08)
        for i, (x, t) in enumerate(((-1.10, (.12, .10, .085)), (-.72, INDIGO))):
            capa(o, x, 1.82, .16, .92 - i * .10, t, i * 2)
        with o.en(7.55, 0, 0):  # repisa junto al hogar
            o.tabla((0, 2.02, .16), (1.24, .04, .28), .95)
            for x in (-.45, .45):
                o.viga((x, 1.78, .04), (x, 2.0, .24), .05, .05, 1, fina=True)
            for i, x in enumerate((-.45, -.16, .16)):
                torno(o, x, 2.04, .16, [JARRA, OLLA, JARRA][i], 11, 'barro', BARROS[i + 1])
            vela(o, .44, 2.04, .16, .12)
            for i in range(3):  # pescado seco
                pez(o, -.40 + i * .22, 1.72 - .03 * i, .10, .36, .2, True, (.30, .22, .15))
            o.tubo([(-.55, 1.74, .10), (.20, 1.70, .10)], .008, 4, 'junco', .8)
        with o.en(-5.35, 0, 0):  # manojos sobre los toneles
            o.viga((-.85, 2.52, .24), (.55, 2.50, .24), .05, .05, 1, fina=True)
            for i in range(6):
                x = -.75 + i * .22
                for k in range(7):
                    a = k * .9
                    o.tubo([(x, 2.50, .24), (x + math.sin(a) * .05, 2.36, .24 + math.cos(a) * .05), (x + math.sin(a) * .085, 2.14 - .04 * (k % 3), .24 + math.cos(a) * .085)], [.006, .012, .004], 3, 'junco', [(.42, .62, .30), (.80, .52, .30), (.55, .50, .70)][i % 3])
    with o.en(-X, 0, 0, math.pi / 2):  # pared de la barra: x va hacia -z
        red(o, -2.95, 2.95, .07, 1.7, 1.0)
        rollo(o, 4.72, 1.75, .10, .24, .030, 3, 2, True, tono=.85)
        with o.en(-4.1, 1.55, .20):  # farol de pared
            o.tubo([(0, .52, -.20), (0, .60, .04), (0, .52, .06)], .014, 5, 'hierro')
            with o.en(0, 0, .06, .4):
                linterna(o)
            o.punto('farol', 0, .15, .06)
    escalera(o, 4.62)
    # Tapetes de junco y de lana
    for x, z, a, b, colores in ((2.62, 3.88, 1.36, 1.36, [(.62, .50, .34), (.42, .34, .24)]), (2.55, -3.55, .95, .62, [VINO, (.40, .30, .18), INDIGO])):
        k = 6
        for i in range(k):
            f0, f1 = i / k, (i + 1) / k
            o.rejilla(lambda u, v: ((x + math.sin(u) * a * mezcla(f0, f1, v), .010 + .003 * azar(u * 3, i), z + math.cos(u) * b * mezcla(f0, f1, v)), (u * a * f1, v * a / k)), rango(0, TAU, 26), [0, 1], 'lona', (0, 1, 0), colores[i % len(colores)])
    # Escoba junto a la puerta y cesto de pan junto a la barra
    o.tubo([(-3.35, .30, -Z + .34), (-3.42, 1.55, -Z + .14)], .016, 5, tono=1.0)
    for i in range(12):
        a = i * 2.4
        o.tubo([(-3.35, .36, -Z + .34), (-3.33 + math.sin(a) * .085, .01, -Z + .38 + math.cos(a) * .06)], [.012, .007], 3, 'junco', .9)
    cesto(o, -5.55, 0, 1.75, .26, .26, True)
    for i in range(5):
        pan(o, -5.55 + math.sin(i * 1.3) * .12, .20, 1.75 + math.cos(i * 1.3) * .12, .085, i)
    barcaza.barril(o, -5.25, 0, 5.05, .34, .82, .80)
    vela(o, -5.25, .82, 5.05, .14)
    barcaza.barril(o, 8.05, 0, -2.30, .30, .76, .85)
    torno(o, 8.05, .76, -2.30, OLLA, 12, 'barro', BARROS[3])


def asientos(o):
    lista = [dict(h, asiento='taburete') for h in MAPA['heroes']] + [g for g in MAPA['gente'] if 'asiento' in g]
    for g in lista:
        a = math.radians(g['giro'])
        with o.en(g['x'] - math.sin(a) * .12, 0, g['z'] - math.cos(a) * .12, a):
            if g['asiento'] == 'taburete':
                taburete(o)
            elif g['asiento'] == 'alto':
                taburete(o, ASIENTO + ALZADO)
            elif g['asiento'] == 'cajon':
                huacal(o, 0, 0, 0, .52, ASIENTO - .03, .42)
                o.tabla((0, ASIENTO - .02, 0), (.56, .035, .46), .9)


def gato(o):
    """Hecho rosca junto al fuego: gris atigrado, con el pecho y las patas claras."""
    pelo, raya, claro = (.060, .058, .070), (.016, .015, .020), (.62, .55, .46)
    giro = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
    # El cuerpo da casi toda la vuelta: grupa ancha atrás y hombros que se angostan hacia la cabeza
    A = rango(-2.5, 1.35, 14)
    gordo = lambda t: .092 + .034 * math.sin(math.pi * min(1, .25 + .85 * (1 - t))) - .030 * t ** 3
    o.tubo([giro(a, .125, gordo(i / 14) * .86) for i, a in enumerate(A)], [gordo(i / 14) for i in range(15)], 12, 'barro', pelo)
    bola(o, 0, .060, 0, .105, pelo, .62, 10)
    for i in range(7):  # rayas del lomo
        t = .10 + i * .115
        a, r = mezcla(-2.5, 1.35, t), gordo(t) + .003
        o.tubo([giro(a, .125 + math.cos(b) * r, gordo(t) * .86 + math.sin(b) * r) for b in rango(.05, 2.5, 5)], [.004, .010, .012, .012, .010, .004], 4, 'barro', raya)
    # Cabeza apoyada en las patas
    x, y, z = giro(1.72, .165, .088)
    bola(o, x, y, z, .074, pelo, .88, 12)
    ox, oz = math.sin(2.35), math.cos(2.35)  # hacia dónde mira
    bola(o, x + ox * .055, y - .020, z + oz * .055, .036, claro, .75, 9)
    bola(o, x + ox * .088, y - .008, z + oz * .088, .010, (.50, .20, .17), .8, 6)
    for k in (-1, 1):
        ex, ez = x + oz * k * .042 - ox * .006, z - ox * k * .042 - oz * .006
        base = [(ex + oz * .030, y + .044, ez - ox * .030), (ex - oz * .030, y + .044, ez + ox * .030), (ex - ox * .030, y + .040, ez - oz * .030), (ex + oz * k * .012, y + .118, ez - ox * k * .012)]
        o.pieza(base, [([(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], [[(0, 0)] * 3] * 4)], 'barro', pelo)
        o.tubo([(x + ox * .062 + oz * k * .022, y + .020, z + oz * .062 - ox * k * .022), (x + ox * .054 + oz * k * .046, y + .024, z + oz * .054 - ox * k * .046)], .005, 4, 'barro', raya)  # ojos cerrados
        o.tubo([(x - ox * .01 + oz * k * .03, .026, z - oz * .01 - ox * k * .03), (x + ox * .10 + oz * k * .026, .020, z + oz * .10 - ox * k * .026)], [.026, .022], 7, 'barro', claro)
    # La cola rodea todo por fuera
    P = [giro(a, .235 - .02 * i / 12, .034) for i, a in enumerate(rango(-2.75, .85, 12))]
    o.tubo(P[:11], [.030 - .0006 * i for i in range(11)], 8, 'barro', pelo)
    o.tubo(P[10:], [.0245, .022, .012], 8, 'barro', raya)


# ---------- armado ----------
def levantar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = Obra(41)
    piso(o)
    casco(o)
    d = MAPA['puerta']['x']
    with o.en(0, 0, -Z):
        pared(o, X, [-X + .06, -5.95, -3.62, 1.55, 3.62, 6.85, X - .06], [(d, 1.36)], 2)
        for x, w in ((-4.72, 1.0), (.30, 1.12), (2.60, .92)):
            ventana(o, x, w=w)
        for x, f in ((-6.6, False), (-3.62, True), (1.55, True), (3.62, False)):
            costilla(o, x, farol=f)
    with o.en(-X, 0, 0, math.pi / 2):
        pared(o, Z, [-Z + .06, -3.95, -1.55, 1.25, 4.35, Z - .06], [], 7)
        ventana(o, -2.95, 1.62, w=1.05, h=.80)
        for x in (-1.55, 1.25):
            costilla(o, x, 1.10, farol=x < 0)
    with o.en(0, 0, Z):
        corte(o, X, 3)
    with o.en(X, 0, 0, math.pi / 2):
        corte(o, Z, 8)
    for m in MAPA['muebles']:
        with o.en(m['x'], 0, m['z'], math.radians(m.get('giro', 0))):
            MUEBLES[m['tipo']](o, m)
    asientos(o)
    decorar(o)
    g = Obra(7)
    gato(g)
    hechos = []
    for nombre, q, celda in (('taberna', o, (0, 0, .9375)), ('gato', g, (.9375, .9375, .0625))):
        obs = q.malla(nombre, celda)
        obs[0]['puntos'] = json.dumps(q.puntos)
        hechos.append((nombre, q, obs))
    return hechos


def sombras(hechos, muestras):
    """Cuánta luz llega a cada rincón, en una sola imagen."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            pr.compute_device_type = tipo
            pr.get_devices()
            if any(d.type == tipo for d in pr.devices):
                for d in pr.devices:
                    d.use = d.type == tipo
                sc.cycles.device = 'GPU'
                break
        except TypeError:
            continue
    sc.cycles.samples = muestras
    sc.world = bpy.data.worlds.new('cielo')
    sc.world.light_settings.distance = 1.1
    im = bpy.data.images.new('sombras', LADO, LADO, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    for m in bpy.data.materials:
        m.use_nodes = True
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = im
        m.node_tree.nodes.active = n
    copias = []
    for q in bpy.context.selected_objects:
        q.select_set(False)
    for i, (_, _, obs) in enumerate(hechos):
        obs[0].hide_render = True
        if len(obs) > 1:
            obs[1].hide_render = True
        c = obs[0].copy()
        c.data = obs[0].data.copy()
        c.hide_render = False
        c.location = (40 * i, 0, 0)
        sc.collection.objects.link(c)
        c.select_set(True)
        copias.append(c)
    bpy.context.view_layer.objects.active = copias[0]
    bpy.ops.object.join()
    junto = bpy.context.view_layer.objects.active
    bpy.ops.object.bake(type='AO', margin=3, margin_type='EXTEND', use_clear=False, uv_layer='ao')
    a = np.empty(LADO * LADO * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(LADO, LADO, 4)[::-1, :, 0].copy()
    a = (a + np.roll(a, 1, 0) + np.roll(a, 1, 1) + np.roll(a, (1, 1), (0, 1))) / 4
    a = np.clip(a * 1.15, 0, 1) ** 1.1
    a[-6:, :6] = 1  # lo que no lleva sombra apunta a esta esquina blanca
    superficies.guardar('taberna_sombras', a, 84)
    bpy.data.objects.remove(junto)


def exportar():
    t = time.time()
    hechos = levantar()
    t1 = time.time()
    sombras(hechos, 12 if 'borrador' in sys.argv else 80)
    t2 = time.time()
    for m in bpy.data.materials:
        m.use_nodes = False
    ruta = os.path.join(superficies.SALIDA, 'taberna.glb')
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_yup=True, export_extras=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_tangents=False, export_image_format='NONE',
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=15, export_draco_normal_quantization=9, export_draco_texcoord_quantization=16, export_draco_color_quantization=9)
    cuenta = {n: sum(len(p.vertices) - 2 for q in obs for p in q.data.polygons) for n, _, obs in hechos}
    print('LISTO', os.path.abspath(ruta), round(os.path.getsize(ruta) / 1e6, 2), 'MB,', cuenta, 'triángulos,', round(hechos[0][1].densidad * 4 * .9375), 'px por metro, en', round(time.time() - t, 1), 's (modelar', round(t1 - t, 1), 'sombras', round(t2 - t1, 1), ')')


if __name__ == '__main__':
    exportar()
