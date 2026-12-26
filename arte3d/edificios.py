"""Las casas, el molino, la capilla, la taberna y la plazoleta de La Junquera, según el mapa del juego. Uso: npm run edificios"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
import barrio  # noqa: E402
import mercado  # noqa: E402
import superficies  # noqa: E402
import taberna  # noqa: E402
from comun import azar, mezcla, rango  # noqa: E402
from obra import TAU, Obra  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
MAPA = os.path.join(AQUI, '../src/datos/escenarios/junquera.json')
CAL = [(1.0, 1.0, 1.0), (.93, .90, .84), (.86, .83, .78)]


def muro_base(o, L, A, alto=.62, hondo=.65, sale=.10):
    """Cimiento de piedra: muros con talud y sillares en las esquinas."""
    for giro, a, b in ((0, L, A), (math.pi, L, A), (math.pi / 2, A, L), (-math.pi / 2, A, L)):
        with o.en(0, 0, 0, giro):
            o.rejilla(lambda u, v: ((u * (a + sale + .05 * (1 - v)), mezcla(-hondo, alto, v), b + sale + .05 * (1 - v) + .02 * azar(u * a * 2 + giro, v * 3)), (u * a, v * (alto + hondo))), rango(-1, 1, 6), [0, .5, 1], 'piedra', (0, 0, 1))
            o.rejilla(lambda u, v: ((u * (a + sale), alto, b + sale - v * (sale + .03)), (u * a, v * sale)), [-1, 1], [0, 1], 'piedra', (0, 1, 0))
    for x in (-1, 1):
        for z in (-1, 1):
            for i in range(3):
                w, f = (.52, .34) if i % 2 else (.34, .52)
                o.bloque((x * (L + sale - w / 2 + .05), -.14 + i * .30, z * (A + sale - f / 2 + .05)), (w, .29, f), rudo=.07, tono=o.az(.85, 1.05))


def entramado(o, L, z, alto, postes, vanos):
    """Una fachada larga: postes, soleras, travesaños y tornapuntas. vanos dice qué va entre cada par de postes."""
    f = z + .035
    o.viga((-L - .08, alto - .06, f), (L + .08, alto - .06, f), .24, .24, 3)
    corte = next(((a, b) for (a, b), que in zip(zip(postes, postes[1:]), vanos) if que == 'puerta'), None)
    for a, b in ([(-L - .05, corte[0]), (corte[1], L + .05)] if corte else [(-L - .05, L + .05)]):  # la solera se corta en la puerta
        o.viga((a, .72, f), (b, .72, f), .22, .22, 3)
    for i, x in enumerate(postes):
        g = .25 if i in (0, len(postes) - 1) else o.az(.17, .21)
        o.viga((x, .62, f + .012), (x + o.az(-.035, .035), alto + .02, f + .012), g, g * .95, 2)
    for (a, b), que in zip(zip(postes, postes[1:]), vanos):
        y = 1.62 + o.az(-.05, .05)
        if que in ('riostra', 'aspa', 'liso'):
            o.viga((a, y, f - .006), (b, y + o.az(-.03, .03), f - .006), .15, .15, 1, fina=True)
        if que == 'riostra':
            k = 1 if (a + b) < 0 else -1
            p, q = (a, b) if k > 0 else (b, a)
            o.viga((p, .84, f - .014), (q, alto - .16, f - .014), .16, .13, 2, chueca=.05)
        elif que == 'aspa':
            o.viga((a + .04, .84, f - .014), (b - .04, y - .06, f - .014), .13, .12, 1, chueca=.04, fina=True)
            o.viga((b - .04, .84, f - .022), (a + .04, y - .06, f - .022), .13, .12, 1, chueca=.04, fina=True)
        elif que == 'ventana':
            o.viga((a, 1.10, f - .006), (b, 1.10, f - .006), .13, .13, 1, fina=True)


def hastial(o, x, A, alto, cumbre, puerta=None, riostras=True):
    """Una cara angosta con su triángulo. x lleva el signo del lado. Sin riostras queda libre para dos ventanas."""
    with o.en(x, 0, 0, math.copysign(math.pi / 2, x)):
        f = .035
        o.viga((-A - .08, alto - .02, f), (A + .08, alto - .02, f), .24, .24, 2)
        centro = puerta is None
        for a, b in ([(-A - .02, A + .02)] if centro else [(-A - .02, puerta - .72), (puerta + .72, A + .02)]):
            o.viga((a, .72, f), (b, .72, f), .21, .21, 2)
        o.viga((0, .66 if centro else alto, f + .01), (0, alto + cumbre - .16, f + .01), .20, .19, 3)
        for k in (-1, 1):
            o.viga((k * A, .62, f + .012), (k * A, alto, f + .012), .25, .24, 2)
            o.viga((k * (A + .02), alto - .02, f), (0, alto + cumbre - .02, f), .20, .19, 2)
            o.viga((k * A * .52, alto + .08, f - .008), (k * A * .50, alto + cumbre * .46, f - .008), .15, .14, 1)
            if centro and riostras:
                o.viga((k * .06, .82, f - .014), (k * A * .92, alto - .14, f - .014), .16, .13, 2, chueca=.06)
        o.viga((-A * .50, alto + cumbre * .46, f - .004), (A * .50, alto + cumbre * .46, f - .004), .15, .14, 1)
        if not centro:
            for k in (-1, 1):
                o.viga((k * A * .52, .72, f), (k * A * .52, alto, f), .19, .18, 2)
                o.viga((k * A * .52, 1.7, f - .006), (k * A, 1.7, f - .006), .14, .14, 1)
            o.puerta(puerta, .02)


def cuerpo(o, L, A, alto, cumbre, cal):
    """Muros de barro encalado y los dos triángulos de arriba."""
    for giro, a, b in ((0, L, A), (math.pi, L, A), (math.pi / 2, A, L), (-math.pi / 2, A, L)):
        with o.en(0, 0, 0, giro):
            o.rejilla(lambda u, v: ((u * a, mezcla(.5, alto, v), b + .012 * azar(u * a * 1.3 + giro, v * 2)), (u * a, v * (alto - .5))), rango(-1, 1, 6), [0, .5, 1], 'yeso', (0, 0, 1), cal)
    for x in (-1, 1):
        o.pieza([(x * L, alto, -A), (x * L, alto, A), (x * L, alto + cumbre, 0)], [([(0, 1, 2)], [[(-A, 0), (A, 0), (0, cumbre)]])], 'yeso', cal, (x, 0, 0))


def chimenea(o, x, z, y0, y1):
    with o.en(x, 0, z):
        for giro, a, b in ((0, .40, .37), (math.pi, .40, .37), (math.pi / 2, .37, .40), (-math.pi / 2, .37, .40)):
            with o.en(0, 0, 0, giro):
                o.rejilla(lambda u, v: ((u * a * (1.10 - .10 * v), mezcla(y0, y1, v), b * (1.10 - .10 * v)), (u * a, v * (y1 - y0))), [-1, 1], [0, 1], 'piedra', (0, 0, 1))
        for k in (-1, 1):
            o.bloque((k * .33, y1 + .05, 0), (.34, .17, .98), rudo=.06)
            o.bloque((0, y1 + .06, k * .34), (.46, .16, .30), rudo=.06)
            o.bloque((k * .30, y1 + .20, .02), (.20, .15, .70), rudo=.08, tono=.85)
        o.rejilla(lambda u, v: ((u * .3, y1 + .10, v * .3), (u, v)), [-1, 1], [-1, 1], 'oscuro', (0, 1, 0))
        o.punto('humo', 0, y1 + .35, 0)


def buhardilla(o, x, m, alto, cumbre, cal):
    """Ventana que sale del techo, con su propio techito."""
    z = m * .97
    w, h, c = .62, alto + 1.02, .62
    with o.en(x, 0, z):
        o.losa([(-w, alto - .2), (w, alto - .2), (w, h), (0, h + c), (-w, h)], [], -1.2, 0, 'yeso', cal)
        for k in (-1, 1):
            o.viga((k * w, alto - .1, .03), (k * w, h + .02, .03), .14, .13, 1)
            o.viga((k * (w + .04), h, .03), (0, h + c, .03), .13, .12, 1)
        o.viga((-w - .05, h, .035), (w + .05, h, .035), .14, .13, 1)
        o.ventana(0, alto + .58, .01, .56, .60, postigos=False)
    with o.en(x, 0, z - .85, -math.pi / 2):
        o.techo(1.9, w, h, c, vuelo=.24, vuelo_x=.30, caida=.0, hiladas=2, paso=.24, varas=False, sem=x * 3 + 5)


def casa(o, largo, ancho, alto=2.9, cumbre=2.5, puerta=.6, sem=1, alda=False, molino=False):
    L, A, cal = largo / 2, ancho / 2, CAL[sem % 3]
    muro_base(o, L, A)
    cuerpo(o, L, A, alto, cumbre, cal)
    if not molino:
        postes = [-L, puerta - 2.42, puerta - .76, puerta + .76]
        vanos = ['riostra', 'ventana', 'puerta']
        resto = L - postes[-1]
        if postes[1] < -L + .45:
            postes.pop(1)
            vanos.pop(0)
        if resto > 1.5:
            postes += [puerta + .76 + min(1.65, resto * .55)]
            vanos += ['ventana' if resto > 2.3 else 'liso', 'riostra']
        else:
            vanos += ['liso']
        postes.append(L)
        entramado(o, L, A, alto, postes, vanos)
        for (a, b), que in zip(zip(postes, postes[1:]), vanos):
            if que == 'puerta':
                o.puerta(puerta, A + .02, lado=1 if alda or sem % 2 else -1, argolla=not alda)
            elif que == 'ventana':
                c = (a + b) / 2
                o.ventana(c, 1.70, A + .02, min(.76, b - a - .62), .86, postigos=b - a > 1.6 and not alda, encendida=a < puerta or o.az() > .35)
                o.punto('vela', c, 1.6, A + .7)
    n = max(3, round(largo / 1.75))
    postes = [-L + largo * i / n for i in range(n + 1)]
    con = 1 + sem % (n - 2) if n > 3 else 1
    with o.en(0, 0, 0, math.pi):
        entramado(o, L, A, alto, postes, ['ventana' if i == con else ('riostra' if i in (0, n - 1) else ('aspa' if (i + sem) % 2 else 'liso')) for i in range(n)])
        o.ventana((postes[con] + postes[con + 1]) / 2, 1.70, A + .02, .68, .80, encendida=o.az() > .3)
    for x in (-1, 1):
        hastial(o, x * L, A, alto, cumbre, puerta=.2 if molino and x > 0 else None)
        with o.en(x * L, 0, 0, x * math.pi / 2):
            o.ventana(-.44 * x, alto + cumbre * .26, .03, .44, .50, postigos=False, encendida=o.az() > .45)
            if not molino and x < 0:
                o.ventana(A * .52, 1.78, .03, .62, .72, encendida=o.az() > .3)
    vol = {'vuelo_x': .5} if molino else {}
    o.techo(largo, A, alto, cumbre, sem=sem * 3.7, hiladas=5, paso=.24, caida=.26, tono=[.86, .78, .92][sem % 3], **vol)
    q = 1 if (sem * 7) % 3 else -1
    chimenea(o, q * L * .46, -.42, alto + cumbre * .55, alto + cumbre + (.95 if sem % 2 else 1.25))
    if not molino and not alda and sem % 3 == 1:
        buhardilla(o, -q * L * .30, A, alto, cumbre, cal)
    barrio.remiendos(o, largo, A, alto, cumbre, sem)
    if not molino and not alda:
        barrio.arrimos(o, L, A, sem)
        if sem % 2:  # un cuervo en la cumbrera
            barrio.cuervo(o, -q * L * .55, alto + cumbre + .30, .02, sem)


def cobertizo(o, x, L, fondo, alto):
    """Tejaván del molino, con juncos apilados."""
    with o.en(x, 0, 0, -math.pi / 2):
        a = L / 2
        for px in (-a, 0, a):
            o.viga((px, -.4, fondo / 2), (px, 2.12, fondo / 2), .18, .18, 2, chueca=.05)
            o.viga((px, 2.08, fondo / 2), (px, 2.72, -fondo / 2), .14, .14, 1)
            o.viga((px, 1.55, fondo / 2), (px, 2.28, fondo / 2 - .62), .10, .10, 1)
        o.viga((-a - .25, 2.16, fondo / 2), (a + .25, 2.16, fondo / 2), .19, .19, 3, chueca=.05)
        for i in range(3):  # tablas viejas, encimadas
            t0, t1 = i / 3 - .03, (i + 1) / 3 + .06
            n = 13
            for j in range(n):
                w = (L + .8) / n
                p, q = mezcla(-fondo / 2, fondo / 2 + .45, t0), mezcla(-fondo / 2, fondo / 2 + .45, t1 + o.az(-.04, .04))
                y = lambda z: 2.86 - (z + fondo / 2) * .30 + i * -.0
                with o.en(-a - .4 + w * (j + .5), (y(p) + y(q)) / 2 + .02 + .035 * (3 - i) * 0 + .03 * (1 - i), (p + q) / 2, 0, math.atan(.30) + .02):
                    o.tabla((0, 0, 0), (w - .02, .04, q - p), o.az(.8, 1.1))
        for i in range(34):
            f = i // 12
            o.tubo([(-a + .15 + o.az(0, .3), .12 + f * .16 + o.az(-.03, .03), -fondo / 2 + .15 + (i % 12) * .13), (a - .2 - o.az(0, .4), .14 + f * .16 + o.az(-.03, .03), -fondo / 2 + .15 + (i % 12) * .13)], .055, 4, 'junco', tono=o.az(.75, 1.1))


def molino(o, p):
    L, A = p['largo'] / 2, p['ancho'] / 2
    casa(o, p['largo'], p['ancho'], 3.1, 3.1, sem=4, molino=True)
    # Fachada del agua: piedra abajo y pocas ventanas, porque ahí gira la rueda
    entramado(o, L, A, 3.1, [-L, -3.5, -1.9, 1.9, 3.5, L], ['riostra', 'ventana', 'liso', 'ventana', 'riostra'])
    for x in (-2.7, 2.7):
        o.ventana(x, 1.75, A + .02, .72, .84, postigos=x > 0)
    o.punto('vela', 2.7, 1.6, A + .7)
    cobertizo(o, -L - 1.15, 4.4, 2.1, 3.1)
    o.rejilla(lambda u, v: ((u * (L + .25), mezcla(-2.0, .55, v), A + .38 + .10 * (1 - v)), (u * L, v * 2.55)), rango(-1, 1, 10), [0, .5, 1], 'piedra', (0, 0, 1), .94)
    o.rejilla(lambda u, v: ((u * (L + .25), .55, A + .38 - .4 * v), (u * L, v * .4)), [-1, 1], [0, 1], 'piedra', (0, 1, 0))
    for i in range(15):
        o.bloque((-L + .1 + i * .70, .60, A + .20), (.66, .20, .46), rudo=.07, tono=o.az(.85, 1.05))
    # Machón que sostiene el eje
    zc = A + 1.35
    with o.en(0, 0, A + 2.55):
        for i in range(8):
            for k in (-1, 1):
                if i % 2:
                    o.bloque((k * .23, -1.45 + i * .33, 0), (.44, .32, 1.02), rudo=.06, tono=o.az(.8, 1.05))
                else:
                    o.bloque((0, -1.45 + i * .33, k * .27), (.88, .32, .52), rudo=.06, tono=o.az(.8, 1.05))
    # Canal elevado que trae el agua
    y = 4.35
    alt = lambda x: y - .06 + (-x / 24) * .65
    for d in (-.45, .45):
        for i in range(6):
            a, b = -24 + i * 3.94, -24 + (i + 1) * 3.94 + .1
            o.viga((a, alt(a) + .17, zc + d), (b, alt(b) + .17, zc + d), .09, .34, 1, chueca=.03)
    for i in range(38):
        x = -23.7 + i * .62
        o.tabla((x, alt(x), zc), (.60, .07, .90), o.az(.75, 1.05))
    for x in (-3.4, -7.4, -11.4, -15.4, -19.4):
        for d in (-1, 1):
            o.viga((x, -1.8, zc + d * .95), (x, alt(x) - .06, zc + d * .52), .20, .20, 2, chueca=.05)
        o.viga((x, alt(x) - .13, zc - .78), (x, alt(x) - .13, zc + .78), .17, .17, 1)
        o.viga((x + .02, .5, zc - .86), (x + .02, alt(x) - .9, zc + .62), .11, .11, 1)
    o.punto('rueda', 0, 1.6, zc)
    o.punto('caida', .5, y - .05, zc)


def rueda(o):
    """Rueda de cangilones. Gira alrededor de z; se arma centrada en su eje."""
    R, w, n = 2.55, 1.15, 10
    for z in (-w / 2, w / 2):
        for i in range(n):
            a0, a1 = i / n * TAU + .012, (i + 1) / n * TAU - .012
            P, T, m = [], [], 4
            for j in range(m):
                a = mezcla(a0, a1, j / (m - 1))
                for r, d in ((R - .20, -.055), (R + .17, -.055), (R + .17, .055), (R - .20, .055)):
                    P.append((math.cos(a) * r, math.sin(a) * r, z + d + (.008 if i % 2 else -.008)))
            per = [0, .37, .48, .85, .96]
            s = lambda j: (a1 - a0) * R * j / (m - 1)
            caras = [(j * 4 + k, (j + 1) * 4 + k, (j + 1) * 4 + (k + 1) % 4, j * 4 + (k + 1) % 4) for j in range(m - 1) for k in range(4)]
            uvs = [[(s(j), per[k]), (s(j + 1), per[k]), (s(j + 1), per[k + 1]), (s(j), per[k + 1])] for j in range(m - 1) for k in range(4)]
            fin = [((0, 1, 2, 3), [(0, 0), (.37, 0), (.37, .11), (0, .11)]), (((m - 1) * 4 + 3, (m - 1) * 4 + 2, (m - 1) * 4 + 1, (m - 1) * 4), [(0, .11), (.37, .11), (.37, 0), (0, 0)])]
            v = [Vector(p) for p in P]
            f = caras[1]
            nn = (v[f[1]] - v[f[0]]).cross(v[f[2]] - v[f[0]])
            o.pieza(P, [(caras, uvs)] + [([c], [u]) for c, u in fin], 'madera', o.az(.82, 1.02), sentido=1 if nn.dot(v[f[0]]) > 0 else -1)
            for a in (a0 + .05, a1 - .05):
                o.bloque((math.cos(a) * (R - .02), math.sin(a) * (R - .02), z + math.copysign(.07, z)), (.075, .075, .05), 'hierro', giro=a, liso=True)
        for i in range(4):
            a = i / 4 * math.pi + .1
            o.viga((math.cos(a) * -(R - .1), math.sin(a) * -(R - .1), z), (math.cos(a) * (R - .1), math.sin(a) * (R - .1), z), .19, .13, 2, chueca=0)
    for i in range(20):
        a = i / 20 * TAU
        for r, g, h in ((R - .02, .35, .50), (R - .27, -.75, .30)):
            o.tabla((math.cos(a) * r, math.sin(a) * r, 0), (h, .05, w - .10), o.az(.75, 1.0), a + g)
    o.tubo([(0, 0, -1.35), (0, 0, 1.35)], .25, 8)
    for z in (-.78, .78, -1.2, 1.2):
        o.tubo([(0, 0, z - .06), (0, 0, z + .06)], .285, 12, 'hierro')


def medio_punto(w, h, n=14, x=0.0, y=0.0):
    r = w / 2
    return [(x - r, y), *[(x - math.cos(a) * r, y + h - r + math.sin(a) * r) for a in rango(0, math.pi, n)], (x + r, y)]


def capilla(o, p):
    W, F, alto, cumbre = p['largo'] / 2, p['ancho'] / 2, 3.0, 2.3
    pieza = lambda t=0: o.az(.82 - t, 1.06 - t)
    # Fachada con su portal hondo
    perfil = [(-W - .08, -.8), (W + .08, -.8), (W + .08, alto), (0, alto + cumbre + .14), (-W - .08, alto)]
    o.losa(perfil, [medio_punto(1.30, 2.35, 14, 0, .05)[::-1], medio_punto(.24, .80, 6, 0, 3.32)[::-1]], F - .5, F + .02, 'piedra')
    o.losa(perfil, [], -F - .05, -F + .4, 'piedra')
    for k in (-1, 1):
        o.rejilla(lambda u, v: ((k * (W + .03 * (1 - v)), mezcla(-.8, alto, v), u * (F - .2)), (u * F * k, v * (alto + .8))), rango(-1, 1, 6), [0, .5, 1], 'piedra', (k, 0, 0))
    o.rejilla(lambda u, v: ((u * .3, 3.3 + v * .9, F - .42), (u, v)), [-1, 1], [0, 1], 'oscuro', (0, 0, 1))
    # Interior: piso, muros, bóveda y altar con velas
    z0, z1 = F - 2.1, F - .48
    boca = [(-.78, .05), *[(-math.cos(a) * .78, 1.78 + math.sin(a) * .78) for a in rango(0, math.pi, 8)], (.78, .05)]
    s = [0]
    for a, b in zip(boca, boca[1:]):
        s.append(s[-1] + math.dist(a, b))
    q = [(boca[i][0], boca[i][1], z) for i in range(len(boca)) for z in (z0, z1)]
    caras = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(boca) - 1)]
    v = [Vector(c) for c in q]
    n0 = (v[2] - v[0]).cross(v[3] - v[0])
    o.pieza(q, [(caras, [[(s[i], 0), (s[i + 1], 0), (s[i + 1], z1 - z0), (s[i], z1 - z0)] for i in range(len(boca) - 1)])], 'piedra', (.80, .66, .52), sentido=1 if n0.x > 0 else -1)
    o.pieza([(x, y, z0) for x, y in boca], [([tuple(range(len(boca)))], [boca])], 'piedra', (.80, .66, .52), (0, 0, 1))
    o.rejilla(lambda u, w_: ((u * .8, .06, mezcla(z0, F, w_)), (u, w_ * 2)), [-1, 1], [0, 1], 'roca', (0, 1, 0), .7)
    o.bloque((0, .42, z0 + .42), (1.05, .76, .50), rudo=.03, tono=.8)
    o.tabla((0, .83, z0 + .42), (1.20, .07, .62), .9)
    for x, h in ((-.34, .24), (-.16, .34), (.04, .28), (.22, .38), (.38, .20)):
        o.tubo([(x, .86, z0 + .45), (x, .86 + h, z0 + .45)], [.034, .030], 6, 'cera')
        o.tubo([(x, .87 + h, z0 + .45), (x, .91 + h, z0 + .45), (x, .97 + h, z0 + .45)], [.012, .018, .002], 5, 'ventana', tapas=False)
    o.punto('altar', 0, 1.35, F + .75)
    # Portal: dos arcos de dovelas y jambas
    for r, prof, sale, n in ((.83, .30, .09, 13), (1.10, .24, .02, 15)):
        for i in range(n):
            a = (i + .5) / n * math.pi
            o.bloque((math.cos(a) * r, 1.72 + math.sin(a) * r, F + sale), (math.pi * r / n - .012, .29, prof), rudo=.05, tono=pieza(), giro=a - math.pi / 2)
        for k in (-1, 1):
            for i in range(5):
                o.bloque((k * r, .20 + i * .335, F + sale), (.30 - .05 * (i % 2), .325, prof), rudo=.05, tono=pieza())
    for i in range(3):
        o.bloque((0, -.16 + i * .13 - .02, F + .78 - i * .30), (2.5 - i * .42, .17, .62), rudo=.04, tono=pieza(.08))
    # Esquinas y contrafuertes
    for x in (-1, 1):
        for z in (-1, 1):
            for i in range(10):
                w, f = (.56, .34) if i % 2 else (.34, .56)
                o.bloque((x * (W + .13 - w / 2), -.35 + i * .345, z * (F + .09 - f / 2)), (w, .335, f), rudo=.06, tono=pieza())
        for z in (-F * .38, F * .42):
            for i in range(6):
                w = .62 - i * .055
                o.bloque((x * (W + w / 2 - .06), -.30 + i * .36, z), (w, .355, .60), rudo=.06, tono=pieza())
            o.bloque((x * (W + .12), 1.90, z), (.46, .13, .70), rudo=.05, giro=-x * .75, tono=pieza(.1))
        for z in (-F * .72, .1):  # ventanas angostas
            with o.en(x * (W + .055), 1.45, z, x * math.pi / 2):
                a = medio_punto(.40, 1.05, 6)
                o.pieza([(c, d, .02) for c, d in a], [([tuple(range(len(a)))], [[(c / .40 + .5, d / 1.05) for c, d in a]])], 'ventana', 1.0, (0, 0, 1))
                for i in range(5):
                    g = (i + .5) / 5 * math.pi
                    o.bloque((math.cos(g) * .30, .85 + math.sin(g) * .30, .04), (.20, .19, .18), rudo=.05, giro=g - math.pi / 2, tono=pieza())
                for k in (-1, 1):
                    for i in range(3):
                        o.bloque((k * .29, .13 + i * .29, .04), (.20, .28, .18), rudo=.05, tono=pieza())
                o.bloque((0, -.07, .07), (.86, .15, .28), rudo=.05, tono=pieza())
    # Techo de lajas, fila por fila
    m, pend = W + .30, cumbre / W
    S, inc = m * math.hypot(1, pend), math.atan(pend)
    z_ini, z_fin = -F - .18, F - .62
    for k in (-1, 1):
        with o.en(0, alto + cumbre + .06, 0, k * math.pi / 2):
            o.rejilla(lambda u, v: ((mezcla(z_ini, z_fin, u) * -k, -v * m * pend, v * m), (u * 7, v * S)), [0, 1], [0, 1], 'roca', (0, 1, 1), .4)
            o.rejilla(lambda u, v: ((mezcla(z_ini, z_fin, u) * -k, -v * m * pend - .10, v * m), (u * 7, v * S)), [0, 1], [0, 1], 'madera', (0, -1, -.4), .5)
            filas = 9
            for i in range(filas):
                x = z_ini - o.az(0, .2)
                while x < z_fin:
                    w = o.az(.36, .62)
                    d = min(w, z_fin + .04 - x)
                    if d > .12:
                        c = (i + .58) / filas * S
                        with o.en(-k * (x + d / 2), -math.sin(inc) * c + .075, math.cos(inc) * c + .03, o.az(-.03, .03), inc - .075 + o.az(-.02, .02)):
                            o.bloque((0, 0, o.az(-.03, .03)), (d - .012, .055, S / filas * 1.42), rudo=.05, redondo=.12, tono=pieza(.04), liso=i < filas - 1)  # solo la orilla se ve de canto
                    x += w
    for i in range(13):
        z = mezcla(z_ini + .2, z_fin - .1, i / 12)
        o.bloque((0, alto + cumbre + .16, z), (.44, .16, .54), rudo=.07, redondo=.7, tono=pieza())
    for k in (-1, 1):  # albardilla de la fachada
        for i in range(8):
            c = (i + .5) / 8
            o.bloque((k * c * (W + .22), mezcla(alto + cumbre + .20, alto - .16, c), F - .22), (.47, .17, .74), rudo=.06, giro=-k * inc, tono=pieza())
    # Espadaña con el arco vacío
    y, z = alto + cumbre - .15, F - .30
    with o.en(0, y, z):
        o.losa([(-.95, 0), (.95, 0), (.88, 2.05), (0, 2.65), (-.88, 2.05)], [medio_punto(.98, 1.60, 14, 0, .36)[::-1]], -.31, .31, 'piedra')
        for kz in (-1, 1):
            for i in range(9):
                a = (i + .5) / 9 * math.pi
                o.bloque((math.cos(a) * .60, 1.47 + math.sin(a) * .60, kz * .31), (.20, .23, .10), rudo=.04, giro=a - math.pi / 2, tono=pieza())
        for k in (-1, 1):
            for i in range(5):
                w = .34 - .05 * (i % 2)
                o.bloque((k * (.94 - .012 * i - w / 2 + .03), .42 + i * .35, 0), (w, .34, .72), rudo=.05, tono=pieza())
            for i in range(3):
                c = (i + .5) / 3
                o.bloque((k * c * 1.02, mezcla(2.76, 2.06, c), 0), (.46, .14, .92), rudo=.07, giro=-k * .60, tono=pieza(.05))
        for i in range(4):
            o.bloque((-.78 + i * .52, .10, 0), (.50, .22, .92), rudo=.05, tono=pieza())
        o.bloque((0, 2.86, 0), (.30, .22, .34), rudo=.06)
        for a, b in (((0, 2.9, 0), (0, 3.62, 0)), ((-.25, 3.36, 0), (.25, 3.36, 0))):
            o.viga(a, b, .085, .085, 1, 'hierro', chueca=0)
        for c in ((0, 3.62, 0), (-.25, 3.36, 0), (.25, 3.36, 0)):
            o.bloque(c, (.15, .15, .10), 'hierro', giro=math.pi / 4, liso=True)
        o.punto('campana', 0, 1.72, 0)
    # Hiedra en la esquina derecha
    for i in range(900):
        h = o.az() ** 1.35 * 3.3
        lado = o.az() > .45
        ancho_ = 2.4 - h * .5 + .3 * math.sin(h * 5)
        if lado:
            c, n = Vector((W + .16 + o.az(0, .08), h, F - .05 - o.az(0, max(.2, ancho_)))), Vector((1, .25, 0))
        else:
            c, n = Vector((W + .10 - o.az(0, max(.12, ancho_ * .42)), h, F + .13 + o.az(0, .07))), Vector((0, .25, 1))
        n = (n + Vector((o.az(-.6, .6), o.az(-.4, .5), o.az(-.6, .6)))).normalized()
        u = n.cross(Vector((o.az(-1, 1), -1.6, o.az(-1, 1)))).normalized()
        d = n.cross(u) * (1 if n.cross(u).y < 0 else -1)
        t = o.az(.055, .10)
        verde = [(.046, .064, .022), (.030, .046, .017), (.070, .080, .030), (.062, .050, .024)][i % 4]
        o.pieza([c - d * t * .8, c + u * t * .75 + n * .015, c + d * t, c - u * t * .75 + n * .015], [([(0, 1, 2), (0, 2, 3)], [[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]])], 'hoja', verde, tuple(n))


# ---------- sombras de contacto y salida ----------
LADO, CELDAS = 5120, 6  # la imagen se reparte en 6 x 6 celdas


def levantar():
    datos = json.load(open(MAPA, encoding='utf-8'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # El nombre dice medidas y semilla: mover o girar un edificio en el mapa no obliga a rehacerlo, cambiarle el tamaño sí
    lista = [(f"{p['tipo']}_{round(p['largo'] * 10)}x{round(p['ancho'] * 10)}_{p.get('semilla', 4)}", p) for p in datos['piezas'] if p['tipo'] in ('casa', 'molino', 'capilla', 'taberna', *barrio.TIPOS)]
    q = 1 / CELDAS
    celdas = [((j % CELDAS) * q, (j // CELDAS) * q, q) for j in range(CELDAS ** 2)]
    plaza = lambda cosas: [(n, {'tipo': 'plaza', 'hace': f}) for n, f in cosas]
    lista += plaza((f'puesto_{n}', f) for n, f in mercado.PUESTOS.items())
    assert len(lista) <= CELDAS ** 2 - 3, 'Ya no caben más edificios en el mapa de sombras'
    parte = lambda c, n: [(c[0] + i % n * q / n, c[1] + i // n * q / n, q / n) for i in range(n * n)]
    medianos = [('rueda', {'tipo': 'rueda'}), *plaza([('pozo', mercado.pozo), ('brasero', mercado.brasero), *barrio.SUELTOS.items()])]
    chicos = plaza([*mercado.MENORES.items(), *barrio.CHICOS.items()])  # lo chico se reparte las últimas celdas
    celdas = celdas[:len(lista)] + (parte(celdas[-3], 2) + parte(celdas[-2], 2))[:len(medianos)] + parte(celdas[-1], 4)[:len(chicos)]
    lista += medianos + chicos
    assert len(lista) == len(celdas)
    hechos = []
    for j, (nombre, p) in enumerate(lista):
        s = p.get('semilla', 4)
        o = Obra(s * 17 + 3)
        if 'hace' in p:
            p['hace'](o)
        elif p['tipo'] == 'casa':
            casa(o, p['largo'], p['ancho'], 2.9, 2.3 + (s % 3) * .2, .6 if p.get('alda') else [.6, -.4, .9][s % 3], s, p.get('alda', False))
        elif p['tipo'] == 'molino':
            molino(o, p)
        elif p['tipo'] == 'capilla':
            capilla(o, p)
        elif p['tipo'] == 'taberna':
            taberna.taberna(o, p, sys.modules[__name__])
        elif p['tipo'] in barrio.TIPOS:
            barrio.TIPOS[p['tipo']](o, p, sys.modules[__name__])
        else:
            rueda(o)
        obs = o.malla(nombre, celdas[j])
        obs[0]['puntos'] = json.dumps(o.puntos)
        hechos.append((nombre, p, o, obs))
    return hechos


def sombras(hechos, muestras=96):
    """Calcula cuánta luz del cielo llega a cada punto y lo guarda en una sola imagen."""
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
    w = bpy.data.worlds.new('cielo')
    sc.world = w
    w.light_settings.distance = 1.5
    im = bpy.data.images.new('sombras', LADO, LADO, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    for m in bpy.data.materials:
        m.use_nodes = True
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = im
        m.node_tree.nodes.active = n
    suelo = bpy.data.materials.new('suelo')
    estorban = []
    for j, (nombre, p, _, obs) in enumerate(hechos):
        for o in obs:
            o.location = (60 * j, 0, 0)
        if len(obs) > 1:
            obs[1].hide_render = True
        if nombre not in ('rueda', 'gallina_cabeza', 'cuervo'):  # piso, para que la base quede más oscura
            y1 = (p['ancho'] / 2 + .3) if p['tipo'] == 'molino' else 12
            h = -.22 if p['tipo'] == 'capilla' else -.03  # el último escalón de la capilla queda por debajo del piso
            me = bpy.data.meshes.new('piso')
            me.from_pydata([(60 * j - 14, 12, h), (60 * j + 14, 12, h), (60 * j + 14, -y1, h), (60 * j - 14, -y1, h)], [], [(0, 1, 2, 3)])
            me.materials.append(suelo)
            q = bpy.data.objects.new('piso', me)
            sc.collection.objects.link(q)
            estorban.append(q)
    # Todos juntos en una copia: así Blender prepara la escena una sola vez
    for o in bpy.context.selected_objects:
        o.select_set(False)
    copias = []
    for h in hechos:
        c = h[3][0].copy()
        c.data = h[3][0].data.copy()
        sc.collection.objects.link(c)
        h[3][0].hide_render = True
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
    a = np.clip(a * 1.12, 0, 1) ** 1.15
    a[-6:, :6] = 1  # lo que no lleva sombra apunta a esta esquina blanca
    superficies.guardar('sombras', a, 86)
    for q in [*estorban, junto]:
        bpy.data.objects.remove(q)
    for _, _, _, obs in hechos:
        for o in obs:
            o.location = (0, 0, 0)
            o.hide_render = False


def exportar():
    t = time.time()
    hechos = levantar()
    t1 = time.time()
    sombras(hechos)
    t2 = time.time()
    for m in bpy.data.materials:
        m.use_nodes = False
    ruta = os.path.join(superficies.SALIDA, 'edificios.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'edificios.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_yup=True, export_extras=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_tangents=False, export_image_format='NONE',
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=15, export_draco_normal_quantization=9, export_draco_texcoord_quantization=16, export_draco_color_quantization=9)
    cuenta = {n: sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons) for n, _, _, obs in hechos}
    print('LISTO', os.path.abspath(ruta), round(os.path.getsize(ruta) / 1e6, 2), 'MB,', sum(cuenta.values()), 'triángulos,', cuenta, 'en', round(time.time() - t, 1), 's (modelar', round(t1 - t, 1), 'sombras', round(t2 - t1, 1), ')')


if __name__ == '__main__':
    if 'texturas' in sys.argv:
        for n in superficies.TODAS:
            superficies.hacer(n)
        print('LISTO texturas en', superficies.SALIDA)
    else:
        exportar()
