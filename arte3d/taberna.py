"""La Barcaza, la barcaza que sirve de taberna. La arma edificios.py.
y = 0 es el nivel del agua, +z mira al muelle y +x es la proa. La pasarela, el portal y los pilotes van con la barcaza."""
import json
import math
import os
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from comun import mezcla, rango
from mercado import CRUDO, HUMO, LATON, TIZA, cesto, cubeta, huacal, linterna, rollo, torno
from obra import TAU

CUBIERTA = .80  # altura de la cubierta sobre el agua
PUERTA = -.55   # lugar de la puerta y de la pasarela a lo largo del casco
BREA, VERDIN, CABO = (.60, .57, .54), (.40, .47, .31), (.58, .54, .47)
AQUI = os.path.dirname(os.path.abspath(__file__))


# ---------- letrero ----------
def aligerar(P, tol):
    """Quita los puntos de un contorno que casi no cambian su forma."""
    def corta(a, b):
        A, B = Vector(P[a]), Vector(P[b % len(P)])
        d = B - A
        lejos, i = max(((abs(d.x * (P[j][1] - A.y) - d.y * (P[j][0] - A.x)) / d.length if d.length > 1e-9 else math.dist(P[j], A)), j) for j in range(a + 1, b)) if b - a > 1 else (0, a)
        return corta(a, i) + corta(i, b) if lejos > tol else [P[a]]
    m = max(range(len(P)), key=lambda j: math.dist(P[0], P[j]))
    return corta(0, m) + corta(m, len(P))


def letras(o, texto, x, y, z, ancho, tono, tol=.004):
    """Texto pintado, centrado en (x, y) y mirando a +z. Los contornos salen de letras.mjs."""
    aros = json.load(open(os.path.join(AQUI, 'letrero.json'), encoding='utf-8'))[texto]
    xs, ys = [p[0] for a in aros for p in a], [p[1] for a in aros for p in a]
    k = ancho / (max(xs) - min(xs))
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    aros = [aligerar([((p - cx) * k, (q - cy) * k) for p, q in a], tol) for a in aros]
    dentro = lambda p, a: sum((a[i][1] > p[1]) != (a[i - 1][1] > p[1]) and p[0] < (a[i - 1][0] - a[i][0]) * (p[1] - a[i][1]) / (a[i - 1][1] - a[i][1]) + a[i][0] for i in range(len(a))) % 2
    P, caras = [], []
    for i, a in enumerate(aros):
        if sum(dentro(a[0], b) for j, b in enumerate(aros) if j != i) % 2:
            continue  # es el hueco de otra letra
        grupo = [a] + [b for j, b in enumerate(aros) if j != i and dentro(b[0], a)]
        n = len(P)
        P += [p for g in grupo for p in g]
        for t in tessellate_polygon([[Vector((*p, 0)) for p in g] for g in grupo]):
            q = [Vector((*P[n + j], 0)) for j in t]
            caras.append(tuple(n + j for j in (t if (q[1] - q[0]).cross(q[2] - q[0]).z > 0 else reversed(t))))
    o.pieza([(x + p, y + q, z) for p, q in P], [(caras, [[P[j] for j in c] for c in caras])], 'barro', tono, sentido=1)


def rotulo(o, x, y, z, ancho, alto, texto, mide, tol, tono=(.29, .34, .38)):
    """Tabla de puntas recortadas, con su texto."""
    a, h, q = ancho / 2, alto / 2, alto * .30
    o.losa([(-a + x, y - h + q), (-a + q + x, y - h), (a - q + x, y - h), (a + x, y - h + q), (a + x, y + h - q), (a - q + x, y + h), (-a + q + x, y + h), (-a + x, y + h - q)], [], z - .03, z + .03, 'madera', tono)
    letras(o, texto, x, y, z + .038, mide, (.84, .67, .40), tol)
    if texto == 'nombre':
        # Placa de esmalte bajo las letras para que el farol no las borre al acercarse.
        b, v = mide / 2 + .04, alto * .36
        o.losa([(x - b, y - v), (x + b, y - v), (x + b, y + v), (x - b, y + v)],
               [], z + .031, z + .034, 'barro', (.066, .021, .022))
        # La misma orla acompaña el nombre en la pasarela y dentro de la taberna.
        for k in (-1, 1):
            borde = y + k * h * .82
            o.tubo([(x - a + q, borde, z + .038), (x + a - q, borde, z + .038)], .010, 5, 'barro', LATON)
            u = x + k * (a - q)
            o.tubo([(u, y + .10, z + .04), (u + .068, y, z + .04), (u, y - .10, z + .04),
                    (u - .068, y, z + .04), (u, y + .10, z + .04)], .015, 5, 'barro', LATON, tapas=False)


def portal(o, x, z):
    """Dos pilotes y un travesaño en la pasarela, con el nombre y un farol."""
    for k in (-1, 1):
        o.tubo([(x + k * 1.42, -1.7, z), (x + k * 1.40, 1.2, z), (x + k * 1.38, 4.02, z)], [.16, .145, .12], 8, tono=(.60, .66, .70))
        o.viga((x + k * 1.38, 3.20, z), (x + k * .92, 3.76, z), .09, .09, 1, tono=(.62, .68, .72), fina=True)
        for i in range(3):
            o.tubo([(x + k * 1.40 + math.cos(a) * .165, .98 + i * .055, z + math.sin(a) * .165) for a in rango(0, TAU, 9)], .030, 4, 'junco', CABO, tapas=False)
        # Abrazaderas junto al amarre de junco y bajo el travesaño.
        for y, radio in ((.914, .163), (1.16, .163), (3.1, .14), (3.68, .14)):
            u = x + k * (1.40 if y < 2 else 1.38)
            o.tubo([(u + math.cos(a) * radio, y, z + math.sin(a) * radio) for a in rango(0, TAU, 12)],
                   .019, 5, 'barro', LATON, tapas=False)
        o.tubo([(x + k * .95, 3.78, z + .09), (x + k * .95, 3.50, z + .09)], .012, 4, 'hierro', tapas=False)  # de aquí cuelga la tabla
    o.viga((x - 1.92, 3.83, z), (x + 1.92, 3.86, z), .18, .18, 3, tono=(.66, .72, .76), chueca=.03)
    rotulo(o, x, 3.29, z + .09, 2.44, .50, 'nombre', 1.80, .0035)
    with o.en(x + 1.74, 3.25, z, .3):
        linterna(o)
        o.punto('reflejo', 0, .15, .1)
        o.punto('reflejo', 0, .15, 1.1)
    o.punto('puerta', x + .5, 2.55, z + 1.15)


# ---------- casco ----------
def medio(A, s):
    """Medio ancho del casco; s va de -1 (popa) a 1 (proa)."""
    return A * (1 - .23 * abs(s) ** 3.4)


def arrufo(s):
    return .17 * abs(s) ** 3


def casco(o, L, A):
    """Fondo plano, tracas encimadas y puntas que suben en rampa."""
    f, h, n = -.75, CUBIERTA + .07, 5
    largo = lambda y: L - 1.30 * (h - y) / (h - f)
    abre = lambda y: mezcla(.93, 1, (y - f) / (h - f))
    for i in range(n):
        y0, y1 = mezcla(f, h, i / n), mezcla(f, h, (i + 1) / n)
        tono = VERDIN if y0 < .02 else tuple(c * mezcla(.84, 1.06, i / n) for c in BREA)
        filas = ((y0, 0), (y0, .055), (y1 + .03, .004))
        for k in (-1, 1):
            cortes = [-1, -.36 + .22 * (i % 2), .30 + .20 * (i % 2), 1]  # cada traca lleva tres tablones
            for a, b in zip(cortes, cortes[1:]):
                def costado(s, j, k=k):
                    y, sale = filas[j]
                    return (s * largo(y), y + arrufo(s), k * (medio(A, s) * abre(y) + sale)), (s * L, y + j * .05)
                o.rejilla(costado, rango(a, b, 6), [0, 1, 2], 'madera', (0, 0, k), tono)

            def punta(u, j, k=k):
                y, sale = filas[j]
                return (k * (largo(y) + sale), y + arrufo(1), u * medio(A, 1) * abre(y)), (u * 2, y + j * .05)
            o.rejilla(punta, [-1, 0, 1], [0, 1, 2], 'madera', (k, 0, 0), tono)
    for e in (-1, 1):
        for k in (-1, 1):  # esquinas
            o.viga((e * (largo(f) + .02), f, k * medio(A, 1) * .93), (e * (L + .02), h + arrufo(1) + .60, k * medio(A, 1)), .20, .20, 2, chueca=0, tono=.62)
    n = 45
    for i in range(n):
        x = -L + .16 + (2 * L - .32) * i / (n - 1)
        o.tabla((x, CUBIERTA - .03 + arrufo(x / L) + o.az(-.006, .006), 0), ((2 * L - .32) / (n - 1) - .016, .06, 2 * medio(A, x / L) - .06), o.az(.62, .92))


def borda(o, L, A):
    """Regala y barandal. Se abre frente a la pasarela."""
    def lado(xs, k):
        P = [Vector((x, CUBIERTA + arrufo(x / L), k * (medio(A, x / L) + .01))) for x in xs]
        for i, p in enumerate(P):
            o.viga(p + Vector((0, -.42, .05 * k)), p + Vector((o.az(-.03, .03), .64, .02 * k)), .12, .11, 1, tono=.72)
        for p, q in zip(P, P[1:]):
            d = (q - p).normalized() * .06
            o.viga(p + Vector((0, .64, 0)) - d, q + Vector((0, .64, 0)) + d, .15, .09, 1, chueca=.015, tono=.86)
            o.viga(p + Vector((0, .35, 0)) - d, q + Vector((0, .35, 0)) + d, .055, .10, 1, chueca=.02, tono=.8, fina=True)
    entre = lambda a, b: rango(a, b, max(2, round(abs(b - a) / 1.35)))
    lado(entre(-L, PUERTA - .80), 1)
    lado(entre(PUERTA + .80, L), 1)
    lado(entre(-L, L), -1)
    xs = rango(-1, 1, 12)
    for k in (-1, 1):
        for a, b in zip(xs, xs[1:]):  # regala
            p, q = (Vector((s * L, CUBIERTA + .04 + arrufo(s), k * (medio(A, s) + .02))) for s in (a, b))
            o.viga(p, q + (q - p) * .02, .20, .14, 1, chueca=0, tono=.66)
        x, m, y = k * L, medio(A, 1), CUBIERTA + arrufo(1)
        o.viga((x, y + .04, -m), (x, y + .04, m), .20, .16, 1, tono=.66)
        o.viga((x, y + .64, -m - .05), (x, y + .64, m + .05), .15, .09, 2, tono=.86)
        o.viga((x, y + .35, -m), (x, y + .35, m), .055, .10, 1, tono=.8, fina=True)
        for z in (-m * .34, m * .34):
            o.viga((x, y - .1, z), (x, y + .64, z), .11, .11, 1, tono=.72)


def pasarela(o, z0, z1, y0, y1):
    y = lambda z: mezcla(y0, y1, (z - z0) / (z1 - z0))
    for k in (-1, 1):
        o.viga((PUERTA + k * .42, y0 - .09, z0), (PUERTA + k * .42, y1 - .09, z1), .09, .11, 1, tono=.7)
    for i in range(3):
        o.viga((PUERTA - .37 + i * .37, y0, z0 + o.az(0, .06)), (PUERTA - .37 + i * .37, y1, z1 - o.az(0, .08)), .345, .05, 1, chueca=.012, tono=o.az(.8, 1.1), fina=True)
    for i in range(6):
        z = mezcla(z0 + .25, z1 - .18, i / 5)
        o.tabla((PUERTA, y(z) + .042, z), (1.02, .035, .055), o.az(.7, .95))
    # Pasamanos de cuerda
    P = [(PUERTA + .62, y(z), z) for z in (z0 + .42, z1 - .30)]
    for x, yy, z in P:
        o.viga((x - .05, yy - .22, z), (x, yy + .92, z), .075, .075, 1, tono=.8)
    (x, ya, za), (_, yb, zb) = P
    o.tubo([(x + .02, mezcla(ya, yb, t) + .86 - .16 * math.sin(math.pi * t), mezcla(za, zb, t)) for t in rango(0, 1, 7)], .022, 5, 'junco', .85, tapas=False)


# ---------- lo que hay en cubierta ----------
def barril(o, x, y, z, r=.31, h=.80, tono=.85, tapado=True):
    torno(o, x, y, z, [(0, .01), (r * .80, 0), (r, h * .5), (r * .82, h), (0, h - (.0 if tapado else .1))], 14, 'madera', tono)
    for t in (.14, .80):
        g = r * (.80 + .20 * math.sin(math.pi * t))
        torno(o, x, y + h * t, z, [(g - .012, 0), (g + .010, 0), (g + .013, .055), (g - .012, .055)], 14, 'hierro')


def cuenco(o, x, y, z, tono, r=.095):
    """Boca abajo, como los que esperan a quien está fuera."""
    torno(o, x, y, z, [(0, 0), (r, 0), (r * 1.02, .015), (r * .86, .050), (r * .50, .072), (r * .40, .084), (0, .084)], 10, 'barro', tono)


def cuerda(o, a, b, cae, grueso=.026, n=9):
    a, b = Vector(a), Vector(b)
    o.tubo([a.lerp(b, t) - Vector((0, cae * math.sin(math.pi * t), 0)) for t in rango(0, 1, n)], grueso, 5, 'junco', CABO, tapas=False)


def mastil(o, x, L, A):
    y = CUBIERTA
    o.tubo([(x, y - .05, 0), (x + .03, 3.6, .01), (x - .02, 7.3, .04)], [.150, .125, .070], 9, tono=.78)
    for i in range(3):
        o.tubo([(x + math.cos(a) * .175, y + .02 + i * .10, math.sin(a) * .175) for a in rango(0, TAU, 9)], .034, 4, 'junco', CABO, tapas=False)
    # La verga abajo, con la vela enrollada: lleva años así
    o.tubo([(x + .20, 3.30, -2.35), (x + .20, 3.26, 0), (x + .20, 3.36, 2.35)], [.055, .075, .055], 7, tono=.8)
    n = 15
    zs = rango(-2.05, 2.05, n - 1)
    grueso = [.09 + .085 * math.sin(math.pi * (i + .5) / n) ** .5 + (.030 if i % 2 else -.022) for i in range(n)]
    o.tubo([(x + .22, 3.17 - .10 * math.sin(math.pi * i / (n - 1)) + .06 * (z / 2.05), z) for i, z in enumerate(zs)], grueso, 10, 'lona', tuple(c * .92 for c in CRUDO))
    for i in range(2, n - 1, 2):
        z = zs[i]
        o.tubo([(x + .215 + math.cos(a) * (grueso[i] + .02), 3.185 - .10 * math.sin(math.pi * i / (n - 1)) + .06 * (z / 2.05) + math.sin(a) * (grueso[i] + .035), z) for a in rango(0, TAU, 9)], .016, 4, 'junco', .8, tapas=False)
    alto = (x - .02, 7.10, .04)
    for z in (-2.3, 2.3):
        cuerda(o, alto, (x + .20, 3.36, z), 0, .013, 2)
    for k in (-1, 1):
        cuerda(o, alto, (L - .1, y + arrufo(1) + .66, k * medio(A, 1)), .10, .016, 5)
    cuerda(o, alto, (-L + .3, y + arrufo(1) + .66, 0), .35, .016, 7)


def noray(o, x, z):
    """Dos postes cortos donde se amarra el cabo."""
    y = CUBIERTA + arrufo(x / 6.7)
    for d in (-.14, .14):
        o.viga((x + d, y - .05, z), (x + d, y + .46, z), .13, .13, 1, tono=.7)
    o.viga((x - .30, y + .28, z), (x + .30, y + .28, z), .08, .08, 1, tono=.75)
    for i in range(3):
        o.tubo([(x + math.cos(a) * .245, y + .10 + i * .05, z + math.sin(a) * .115) for a in rango(0, TAU, 9)], .026, 4, 'junco', CABO, tapas=False)


def trastos(o, frente):
    """Lo que la taberna deja afuera. `frente` es la cara de la cabina que da al muelle."""
    y = CUBIERTA + .01
    # Mesa de barril en la proa
    with o.en(5.35, y + .07, 1.05):
        barril(o, 0, 0, 0, .33, .78)
        torno(o, 0, .78, 0, [(0, 0), (.47, 0), (.48, .045), (0, .046)], 16, 'madera', .95)
        cuenco(o, .16, .828, .10, TIZA)
        torno(o, -.14, .828, -.06, [(0, 0), (.060, 0), (.088, .06), (.080, .12), (.046, .18), (.052, .22), (.040, .218), (0, .15)], 10, 'barro', (.30, .125, .060))
        for x, z in ((.72, .25), (-.35, -.72)):
            torno(o, x, 0, z, [(0, .43), (.17, .43), (.175, .47), (0, .472)], 10, 'madera', .9)
            for i in range(3):
                a = i / 3 * TAU + x
                o.viga((x + math.cos(a) * .19, 0, z + math.sin(a) * .19), (x + math.cos(a) * .09, .44, z + math.sin(a) * .09), .045, .045, 1, fina=True)
    barril(o, 3.95, y, -1.55, tono=.75)
    barril(o, 4.00, y, 1.72, .28, .72, .9)
    huacal(o, 5.55, y + .09, -1.25, .74, .34, .50, .25)
    for i in range(7):
        torno(o, 5.32 + (i % 4) * .15, y + .16, -1.36 + (i // 4) * .21, [(0, 0), (.052, 0), (.058, .10), (.050, .17), (.020, .22), (.022, .29), (0, .29)], 7, 'barro', [(.05, .07, .045), (.10, .065, .035)][i % 2])
    rollo(o, 4.55, y + .01, -1.95, .24, .030, 3, 3, tono=.75)
    # Leña contra la cabina
    for i in range(17):
        f = 0 if i < 7 else (1 if i < 13 else 2)
        k = i - (0, 7, 13)[f]
        x, r = -4.98 + f * .08 + k * .165, o.az(.066, .082)
        o.tubo([(x, y + .08 + f * .145, frente + .08), (x + o.az(-.02, .02), y + .08 + f * .145, frente + .50 + o.az(-.04, .05))], r, 6, 'madera', o.az(.55, .95))
    # Repisa con cuencos boca abajo, uno por cada quien
    a, b = .30, 1.62
    o.tabla(((a + b) / 2, y + .47, frente + .20), (b - a, .035, .27), .9)
    for x in (a + .15, b - .15):
        o.viga((x, y + .20, frente + .05), (x, y + .45, frente + .28), .05, .05, 1, fina=True)
    for i in range(6):
        cuenco(o, a + .14 + i * .21, y + .489, frente + .20 + o.az(-.02, .02), [TIZA, (.30, .125, .060), HUMO, (.36, .19, .095)][i % 4])
    cesto(o, 2.35, y, frente + .32, .21, .22, True)
    cubeta(o, 2.85, y, frente + .30)


def espadilla(o, L):
    """El remo largo que hace de timón, a popa."""
    x, y = -L + .35, CUBIERTA + arrufo(1)
    for k in (-1, 1):
        o.viga((x, y, -.95 + k * .16), (x - .04, y + 1.02, -.95 + k * .20), .10, .10, 1, tono=.72)
    o.tubo([(x + 2.35, y + 1.42, -.86), (x, y + .82, -.95), (x - 2.75, .02, -1.05)], [.045, .065, .055], 7, tono=.88)
    with o.en(x - 2.95, -.04, -1.06, 0, 0):
        o.tabla((0, 0, 0), (1.35, .05, .34), .75, giro=.29)


def taberna(o, p, e):
    """p trae las medidas del casco; e es edificios.py, de donde salen los muros de las casas."""
    L, A = p['largo'] / 2, p['ancho'] / 2
    casco(o, L, A)
    borda(o, L, A)
    # Cabina: el mismo entramado de las casas, puesto sobre cubierta
    C, B, alto, cumbre, cx, cz, cal = 4.3, 2.08, 3.05, 2.15, -.95, -.28, e.CAL[1]
    with o.en(cx, CUBIERTA - .60, cz):
        d = PUERTA - cx
        e.cuerpo(o, C, B, alto, cumbre, cal)
        postes, vanos = [-C, -3.05, -1.70, d - .76, d + .76, 2.72, C], ['riostra', 'ventana', 'ventana', 'puerta', 'ventana', 'ventana']
        e.entramado(o, C, B, alto, postes, vanos)
        with o.en(0, .60, 0):
            o.puerta(d, B + .02, 1.86, 1.02, escalon=False)
        for (a, b), que in zip(zip(postes, postes[1:]), vanos):
            if que == 'ventana':
                x = (a + b) / 2
                o.ventana(x, 1.74, B + .02, min(.78, b - a - .60), .84, postigos=b - a > 1.5)
                o.punto('reflejo', x, 1.74, B + .1)
                o.punto('reflejo', x, 1.74, B + 1.1)
        n = 6
        atras = [-C + 2 * C * i / n for i in range(n + 1)]
        with o.en(0, 0, 0, math.pi):
            e.entramado(o, C, B, alto, atras, ['riostra', 'ventana', 'liso', 'ventana', 'aspa', 'riostra'])
            for i in (1, 3):
                x = (atras[i] + atras[i + 1]) / 2
                o.ventana(x, 1.74, B + .02, .68, .80, postigos=False)
                o.punto('reflejo', x, 1.74, B + .1)
                o.punto('reflejo', x, 1.74, B + 1.1)
        for k in (-1, 1):
            e.hastial(o, k * C, B, alto, cumbre, riostras=k < 0)
            with o.en(k * C, 0, 0, k * math.pi / 2):
                o.ventana(-.42, alto + cumbre * .25, .03, .42, .48, postigos=False)
                for x in ((-B * .52, B * .52) if k > 0 else (B * .52,)):
                    o.ventana(x, 1.76, .03, .62, .76, postigos=False)
                    o.punto('reflejo', x, 1.76, .1)
                    o.punto('reflejo', x, 1.76, 1.1)
        o.techo(2 * C, B, alto, cumbre, vuelo=.52, vuelo_x=.46, sem=8.3, hiladas=5, paso=.27, caida=.30, tono=.84)
        e.buhardilla(o, 2.0, B, alto, cumbre, cal)
        e.chimenea(o, -C * .56, -.40, alto + cumbre * .50, alto + cumbre + 1.15)
    trastos(o, cz + B)
    mastil(o, 4.72, L, A)
    espadilla(o, L)
    # Amarras: la barcaza lleva años en el mismo sitio
    pilote = A + .72
    for x, k in ((5.85, 1), (-5.95, -1)):
        noray(o, x, 1.35)
        y = 1.62 if k > 0 else 1.45
        o.tubo([(x + k * .55, -1.7, pilote - .30), (x + k * .60, y, pilote - .34)], [.16, .14], 8, tono=.62)
        for i in range(3):
            o.tubo([(x + k * .59 + math.cos(a) * .165, 1.02 + i * .058, pilote - .33 + math.sin(a) * .165) for a in rango(0, TAU, 9)], .030, 4, 'junco', CABO, tapas=False)
        cuerda(o, (x, CUBIERTA + .30, 1.46), (x + k * .58, 1.08, pilote - .48), .05)
        cuerda(o, (x - k * .1, CUBIERTA + .28, 1.46), (PUERTA + k * 1.42, 1.06, A + .55), .26, .028, 11)
    for x in (PUERTA - 2.9, PUERTA + 2.6, PUERTA + 4.6):  # defensas de cuerda
        z = medio(A, x / L)
        o.tubo([(x, CUBIERTA + .10, z + .13), (x, .62, z + .15)], .016, 4, 'junco', .7, tapas=False)
        rollo(o, x, .38, z + .06, .20, .042, 2, 2, True, tono=.62)
    portal(o, PUERTA, A + .62)
    pasarela(o, A - .42, p['ancho'] / 2 + 1.70, CUBIERTA + .10, .66)
