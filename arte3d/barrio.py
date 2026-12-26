"""Lo que creció del pueblo: casonas de piedra con piso volado, la cordelería, los palafitos, el ahumadero, la atalaya y lo que las casas tienen arrimado. Lo arma edificios.py."""
import math
from mathutils import Vector
from comun import azar, mezcla, rango
from mercado import bola, cesto, huacal, linterna, pez, rollo, torno
from obra import TAU

LAJA, TABLILLA = (.74, .72, .78), (.74, .80, .92)  # tejas frías, como los techos de la capital


# ---------- techos de tejas ----------
def tejas(o, largo, medio, base, cumbre, vuelo=.45, vuelo_x=.34, filas=9, material='roca', tono=LAJA, ancho=(.30, .50), quiebre=.0, caida=.14, faltan=.02):
    """Techo de dos aguas con la cumbrera a lo largo de x, puesto teja por teja. `quiebre` levanta el alero, como en los techos viejos."""
    m, L = medio + vuelo, largo / 2 + vuelo_x
    pend = cumbre / medio
    S = m * math.hypot(1, pend)

    def sup(x, s, k):
        h = s / S
        z = m * h
        return Vector((x, base + cumbre - z * pend * (1 - quiebre * h) - caida * (1 - (x / L) ** 2) * (1 - h * .6), k * z))
    for k in (-1, 1):
        o.rejilla(lambda u, v: (sup(u * L, v * S, k) - Vector((0, .05, 0)), (u * L, v * S)), rango(-1, 1, 6), rango(0, 1, 5), 'madera', (0, 1, k * .5), .34)
        o.rejilla(lambda u, v: (sup(u * L, v * S, k) - Vector((0, .13, 0)), (u * L, v * S)), rango(-1, 1, 6), rango(0, 1, 5), 'madera', (0, -1, -k * .3), .42)
        for i in range(filas):
            x = -L - o.az(0, .2)
            while x < L:
                w = o.az(*ancho)
                a, b = max(x, -L), min(x + w, L)
                x += w
                if b - a < .1 or (i and o.az() < faltan):
                    continue
                c, q = (a + b) / 2, (i + .62) / filas * S
                p, t = sup(c, q, k), (sup(c, min(S, q + .1), k) - sup(c, q - .1, k)).normalized()
                inc = math.atan2(-t.y, t.z * k)
                with o.en(p.x, p.y + .035 + o.az(0, .02), p.z, 0 if k > 0 else math.pi):
                    with o.en(0, 0, 0, o.az(-.03, .03), inc - .07 + o.az(-.025, .025)):
                        g = o.az(.62, 1.18)
                        o.bloque((0, 0, o.az(-.02, .07)), (b - a - .03, .075, S / filas * 1.34), material, tuple(n * g for n in tono), liso=True)
    n = max(5, round(2 * L / .52))
    for i in range(n):  # cumbrera
        x = -L + (i + .5) / n * 2 * L
        with o.en(x, sup(x, 0, 1).y + .07, 0, o.az(-.04, .04)):
            o.bloque((0, 0, 0), (2 * L / n * 1.06, .13, .44), material, tuple(c * o.az(.85, 1.1) for c in tono), rudo=.06, redondo=.6)
    for e in (-1, 1):  # tablas del frontón
        for k in (-1, 1):
            a, b = sup(e * L * .985, .02, k), sup(e * L * .985, S, k)
            o.viga(a - Vector((0, .06, 0)), b - Vector((0, .06, 0)), .07, .20, 2, chueca=.01, fina=True)


def capirote(o, r, y0, y1, filas=8, lados=8, tono=TABLILLA, material='madera', giro=0.0):
    """Techo en punta, de tablillas."""
    torno(o, 0, 0, 0, [(r, y0 - .02), (.02, y1)], lados, 'madera', .32)
    torno(o, 0, 0, 0, [(.02, y1 - .12), (r, y0 - .10)], lados, 'madera', .4)
    for i in range(filas):
        t = (i + .60) / filas
        n = max(5, round(lados * (1.0 + 1.4 * t)))
        R, y = r * t, mezcla(y1, y0, t)
        inc = math.atan2(y1 - y0, r)
        for j in range(n):
            with o.en(0, 0, 0, giro + (j + .5 * (i % 2)) / n * TAU):
                with o.en(0, y + .03, R * 1.02, o.az(-.04, .04), inc - .06 + o.az(-.03, .03)):
                    g = o.az(.78, 1.12)
                    o.tabla((0, 0, o.az(-.02, .05)), (R * TAU / n * 1.06, .045, math.hypot(r, y1 - y0) / filas * 1.4), tuple(c * g for c in tono), material=material)
    torno(o, 0, y1 - .10, 0, [(.10, 0), (.12, .10), (.04, .26), (.015, .62), (0, .64)], 6, 'hierro')


# ---------- cosas que se repiten ----------
def lena(o, x, z, largo=1.7, alto=1.0, giro=0.0, techito=True):
    """Leña apilada, con su techito para la lluvia."""
    with o.en(x, 0, z, giro):
        r = .085
        filas = int(alto / (r * 1.75))
        for i in range(filas):
            n = int(largo / (r * 2.05)) - i % 2
            for j in range(n):
                q = o.az(.78, 1.1) * r
                X, Y = -largo / 2 + r + (j + .5 * (i % 2)) * r * 2.05, .10 + i * r * 1.75
                o.tubo([(X, Y, -.27 + o.az(-.05, .05)), (X, Y, .27 + o.az(-.05, .05))], q, 6, tono=o.az(.62, 1.15))
        for k in (-1, 1):
            o.viga((k * (largo / 2 + .10), -.1, 0), (k * (largo / 2 + .12), alto + .35, 0), .10, .10, 1)
        if techito:
            for i in range(5):
                o.tabla((-largo / 2 + (i + .5) * largo / 5, alto + .40 + o.az(-.015, .015), 0), (largo / 5 + .06, .045, .95), o.az(.6, .95), .12, (1, 0, 0))


def escalera(o, a, b, ancho=.46, paso=.31):
    a, b = Vector(a), Vector(b)
    d = b - a
    l = Vector((d.z, 0, -d.x)).normalized() if abs(d.x) + abs(d.z) > .01 else Vector((1, 0, 0))
    for k in (-1, 1):
        o.viga(a + l * k * ancho / 2, b + l * k * ancho / 2, .075, .075, 2, chueca=.02, fina=True)
    n = int(d.length / paso)
    for i in range(1, n):
        p = a + d * (i / n)
        o.tubo([p - l * (ancho / 2 + .06), p + l * (ancho / 2 + .06)], .026, 5, tono=o.az(.75, 1.1))


def manojos(o, a, b, cada=.34, clases=('hierba', 'pez'), largo=.42):
    """Una cuerda con lo que se seca: manojos de hierba, pescado o rollos de cuerda."""
    a, b = Vector(a), Vector(b)
    n = max(4, int((b - a).length / .3))
    p = lambda t: a.lerp(b, t) - Vector((0, .10 * math.sin(math.pi * t), 0))
    o.tubo([p(i / n) for i in range(n + 1)], .013, 4, 'junco', .7, tapas=False)
    m = max(1, int((b - a).length / cada))
    for i in range(m):
        q, c = p((i + .5) / m), clases[i % len(clases)]
        if c == 'pez':
            pez(o, q.x, q.y - .05, q.z, o.az(.34, .46), o.az(-.6, .6), True, (.30, .20, .095))
        elif c == 'cuerda':
            rollo(o, q.x, q.y - .24, q.z, .17, .020, 3, 2, True, tono=o.az(.75, 1.05))
        else:
            h, verde = largo * o.az(.8, 1.15), [(.10, .16, .075), (.18, .17, .08), (.22, .13, .15)][i % 3]
            torno(o, q.x, q.y - h - .02, q.z, [(0, .03), (.075, 0), (.105, h * .25), (.060, h * .66), (.024, h * .82), (.040, h), (0, h * 1.01)], 7, 'junco', verde)


def tinaja(o, x, z, e=1.0):
    torno(o, x, 0, z, [(0, .02), (.27 * e, 0), (.34 * e, .40 * e), (.28 * e, .80 * e), (.255 * e, .80 * e), (.26 * e, .70 * e), (0, .70 * e)], 12, 'madera', .85)
    for y in (.14, .62):
        torno(o, x, y * e, z, [(.300 * e, 0), (.325 * e, .005), (.325 * e, .055), (.300 * e, .06)], 12, 'hierro')
    torno(o, x, .70 * e, z, [(.26 * e, 0), (0, .001)], 12, 'oscuro')


def colgadizo(o, L, fondo, alto, baja):
    """Techito de tejamanil recargado en un muro. El muro queda en z=0 y el techo baja hacia +z."""
    for x in (-L / 2, L / 2):
        o.viga((x, -.3, fondo), (x, baja, fondo), .13, .13, 2, chueca=.04)
        o.viga((x, baja - .55, fondo), (x, baja - .02, fondo - .42), .08, .08, 1, fina=True)
    o.viga((-L / 2 - .15, baja, fondo), (L / 2 + .15, baja, fondo), .13, .13, 2)
    inc, S = math.atan2(alto - baja, fondo), math.hypot(fondo + .35, alto - baja)
    for i in range(4):
        x = -L / 2 - .22
        while x < L / 2 + .2:
            w = o.az(.20, .34)
            t = (i + .55) / 4
            g = o.az(.75, 1.1)
            with o.en(x + w / 2, mezcla(alto + .05, baja - .06, t), t * (fondo + .35), 0, inc - .06):
                o.tabla((0, .05, 0), (w - .012, .04, S / 4 * 1.35), tuple(c * g for c in TABLILLA))
            x += w


def farolito(o, x, y, z, hacia=1):
    """Brazo de madera con su farol, clavado en un muro que mira a +z."""
    o.viga((x, y, z - .05), (x, y + .05, z + .62 * hacia), .07, .07, 1, fina=True)
    o.viga((x, y - .38, z - .02), (x, y + .01, z + .36 * hacia), .05, .05, 1, fina=True)
    with o.en(x, y - .54, z + .54 * hacia):
        linterna(o)
        o.punto('farol', 0, .15, 0)


# ---------- lo que cada casa tiene arrimado ----------
def arrimos(o, L, A, sem, cuerpo_alto=2.9):
    """Rompe la silueta de las casas: cada una guarda cosas distintas junto a sus muros."""
    que = sem % 5
    lado = 1 if (sem // 5) % 2 else -1
    with o.en(lado * (L + .10), 0, 0, lado * math.pi / 2):  # un hastial
        if que in (0, 3):
            colgadizo(o, A * 1.35, 1.35, 2.35, 1.80)
            lena(o, -.35, .60, 1.9, .95, techito=False)
            tinaja(o, A * .67 - .55, .70, .95)
        elif que == 1:
            lena(o, -.5, .42, 2.0, 1.15)
            o.viga((1.35, -.05, .85), (1.10, .62, .30), .055, .055, 1, tono=.8, fina=True)
        elif que == 2:
            escalera(o, (.9, -.05, 1.25), (.9, 3.55, .18))
            tinaja(o, -1.25, .55)
            cesto(o, -.55, 0, .52, .27, .30, True)
        else:
            colgadizo(o, A * 1.1, 1.15, 2.30, 1.85)
            for i in range(3):
                huacal(o, -.62 + i * .66, 0 if i < 2 else .0, .55, .60, .30, .44, giro=o.az(-.2, .2))
            huacal(o, -.30, .31, .55, .60, .30, .44, giro=.12)
            cesto(o, 1.15, 0, .85, .25, .28)
    # bajo el alero de atrás
    with o.en(0, 0, -A - .02, math.pi):
        manojos(o, (-L * .82, 2.28, .30), (-L * .10, 2.28, .30), .36, ('hierba',) if sem % 2 else ('cuerda', 'hierba'))
        tinaja(o, L * .80, .42, .9)
    # al frente, unos manojos junto a la puerta
    manojos(o, (-L * .92, 2.40, A + .30), (-L * .40, 2.40, A + .30), .40, ('hierba',))


def remiendos(o, largo, medio, base, cumbre, sem, vuelo=.62, vuelo_x=.42, caida=.26):
    """Parches de paja nueva, piedras y varas sueltas sobre un techo de paja."""
    pend, m, L = cumbre / medio, medio + vuelo, largo / 2 + vuelo_x
    S = m * math.hypot(1, pend)
    ny, nz = 1 / math.hypot(1, pend), pend / math.hypot(1, pend)

    def sup(x, s, alza, k):
        h, u = s / S, x / L
        return Vector((x, base + cumbre - m * h * pend - caida * (1 - u * u) * (1 - h) + alza * ny + .06 * math.sin(math.pi * h), k * (m * h + alza * nz)))
    for i in range(3):
        k, w, h = 1 if (i + sem) % 2 else -1, o.az(.9, 1.7), o.az(.8, 1.25)
        x, s = o.az(-L * .68, L * .68), o.az(S * .24, S * .62)
        tono = [(1.22, 1.12, .88), (.62, .72, .70), (1.10, .98, .82)][(i + sem) % 3]

        def parche(u, v):
            orilla = .10 * azar(u * 7 + sem, i * 3) if v == 1 else .06 * azar(u * 5, i)
            return sup(x + u * w / 2 * (1 - .10 * v), s + v * h + orilla, .27 + .05 * (1 - u * u) - (.12 if v in (0, 1) and abs(u) == 1 else 0), k), (u * w / 2, -v * h)
        o.rejilla(parche, rango(-1, 1, 5), rango(0, 1, 3), 'paja', (0, 1, k), tono)
        for q in (.25, .75):  # varas que lo detienen
            a, b = sup(x - w * .58, s + h * q, .36, k), sup(x + w * .58, s + h * q + o.az(-.06, .06), .36, k)
            o.tubo([a, (a + b) / 2 + Vector((0, .03, 0)), b], .024, 5, tono=.9)


# ---------- casona ----------
def casona(o, p, ed):
    """Planta de piedra, piso de madera volado y techo empinado de lajas: la silueta de la capital, en chico."""
    L, A, sem = p['largo'] / 2, p['ancho'] / 2, p.get('semilla', 4)
    h1, sale, alto, cumbre = 2.55, .42, 2.75, 3.5
    ed.muro_base(o, L, A, alto=h1 + .05, sale=.06)
    for x in (-1, 1):  # sillares de las esquinas
        for z in (-1, 1):
            for i in range(3, 9):
                w, f = (.52, .34) if i % 2 else (.34, .52)
                o.bloque((x * (L + .06 - w / 2 + .05), -.14 + i * .30, z * (A + .06 - f / 2 + .05)), (w, .29, f), rudo=.07, tono=o.az(.85, 1.05))
    px = .55 * L * (1 if sem % 2 else -1)
    o.puerta(px, A + .08, lado=-1 if px > 0 else 1)
    for i in range(9):  # arco de dovelas sobre la puerta
        a = (i + .5) / 9 * math.pi
        o.bloque((px + math.cos(a) * .80, 2.02 + math.sin(a) * .34, A + .12), (.30, .26, .20), rudo=.05, giro=a - math.pi / 2, tono=o.az(.85, 1.08))
    for x in (-px * .55, -px * 1.35):
        if abs(x) < L - .5:
            o.ventana(x, 1.48, A + .08, .56, .74, postigos=False)
            o.punto('vela', x, 1.5, A + .8)
    with o.en(0, 0, 0, math.pi):
        o.ventana(L * .35, 1.50, A + .08, .52, .66, postigos=False, encendida=o.az() > .4)
    # Piso volado: cabezas de viga y tornapuntas
    for k in (-1, 1):
        n = round(2 * L / .82)
        for i in range(n + 1):
            x = -L + 2 * L * i / n
            o.viga((x, h1 + .10, k * (A - .5)), (x, h1 + .10, k * (A + sale + .14)), .15, .19, 1, chueca=0)
        for x in (-L + .1, L - .1, 0):
            if k > 0 and abs(x - px) < .9:
                continue
            o.viga((x, h1 - .72, k * (A + .10)), (x, h1 + .04, k * (A + sale + .02)), .13, .13, 2, chueca=.05)
        for z in (-A * .6, 0, A * .6):
            o.viga((k * (L - .4), h1 + .10, z), (k * (L + sale * .7 + .14), h1 + .10, z), .15, .19, 1, chueca=0)
    o.tabla((0, h1 + .22, 0), (2 * (L + sale * .7) + .1, .08, 2 * (A + sale) + .1), .5)
    L2, A2 = L + sale * .7, A + sale
    with o.en(0, h1 - .40, 0):
        ed.cuerpo(o, L2, A2, alto, cumbre, ed.CAL[sem % 3])
        n = 4
        postes = [-L2 + 2 * L2 * i / n for i in range(n + 1)]
        for giro, vanos in ((0, ['riostra', 'ventana', 'ventana', 'riostra']), (math.pi, ['aspa', 'ventana', 'liso', 'aspa'])):
            with o.en(0, 0, 0, giro):
                ed.entramado(o, L2, A2, alto, postes, vanos)
                for (a, b), que in zip(zip(postes, postes[1:]), vanos):
                    if que == 'ventana':
                        o.ventana((a + b) / 2, 1.70, A2 + .02, .78, .88, postigos=giro == 0, encendida=giro == 0 or o.az() > .4)
        for x in (-1, 1):
            ed.hastial(o, x * L2, A2, alto, cumbre)
            with o.en(x * L2, 0, 0, x * math.pi / 2):
                o.ventana(-.52 * x, alto + cumbre * .24, .03, .46, .62, postigos=False, encendida=x > 0)
                o.ventana(A2 * .52, 1.76, .03, .62, .74, encendida=o.az() > .3)
        tejas(o, 2 * L2, A2, alto, cumbre, filas=9, quiebre=.10, ancho=(.38, .62))
        # Viga de carga con su polea
        q = 1 if sem % 2 else -1
        with o.en(q * L2, 0, 0, q * math.pi / 2):
            y = alto + cumbre * .70
            o.viga((0, y, -.2), (0, y + .04, 1.15), .15, .17, 1, chueca=0)
            o.tubo([(math.cos(a) * .10, y - .16 + math.sin(a) * .10, 1.0) for a in rango(0, TAU, 8)], .03, 5, 'hierro', tapas=False)
            o.tubo([(.06, y - .16, 1.0), (.07, .9, 1.02)], .016, 4, 'junco', .85, tapas=False)
            with o.en(.07, .35, 1.02):
                huacal(o, 0, 0, 0, .62, .34, .46, .3)
                for k in (-1, 1):
                    o.tubo([(k * .29, .30, 0), (0, .62, 0)], .012, 3, 'junco', .8, tapas=False)
    farolito(o, px - 1.02 if px > 0 else px + 1.02, 2.30, A + .10)
    # Chimenea de piedra desde el suelo, por fuera
    q = -1 if sem % 2 else 1
    x, y1 = q * (L2 + .30), h1 - .40 + alto + cumbre + .95
    with o.en(x, 0, -.55):
        for a, b, w, f in ((-.6, 2.4, .62, .78), (2.4, 3.1, .52, .62), (3.1, y1, .36, .40)):
            for giro, u_, v_ in ((0, w, f), (math.pi, w, f), (math.pi / 2, f, w), (-math.pi / 2, f, w)):
                with o.en(0, 0, 0, giro):
                    o.rejilla(lambda u, v: ((u * u_, mezcla(a, b, v), v_), (u * u_, v * (b - a))), [-1, 1], [0, 1], 'piedra', (0, 0, 1))
            for k in (-1, 1):
                o.bloque((0, b, k * f * .92), (w * 2.05, .16, .30), rudo=.06, tono=o.az(.8, 1.0))
                o.bloque((k * w * .92, b, 0), (.30, .16, f * 1.7), rudo=.06, tono=o.az(.8, 1.0))
        for k in (-1, 1):
            o.bloque((k * .24, y1 + .30, 0), (.17, .42, .50), rudo=.06, tono=.85)
        o.bloque((0, y1 + .54, 0), (.80, .10, .72), rudo=.05, tono=.8)
        o.punto('humo', 0, y1 + .55, 0)
    lena(o, -px * .95, -A - .55, 1.9, 1.05, math.pi)


# ---------- la cordelería ----------
def cordeleria(o, p, ed):
    """Nave larga y abierta donde se tuerce el junco: torno, cuerdas tensas de punta a punta y rollos colgados."""
    L, A, alto, cumbre = p['largo'] / 2, p['ancho'] / 2, 3.05, 2.2
    n = max(4, round(2 * L / 2.4))
    P = [-L + 2 * L * i / n for i in range(n + 1)]
    corte = P[-3]  # de aquí a la derecha hay un cuarto cerrado
    for i, x in enumerate(P):
        for k in (-1, 1):
            o.bloque((x, -.02, k * A), (.46, .34, .46), rudo=.08, tono=o.az(.75, 1.0))
            o.viga((x, .08, k * A), (x, alto, k * A), .21, .21, 2, chueca=.04)
            if i < n:
                o.viga((x, alto - .62, k * A), (x + .60, alto - .06, k * A), .11, .11, 1, fina=True)
            if i:
                o.viga((x, alto - .62, k * A), (x - .60, alto - .06, k * A), .11, .11, 1, fina=True)
        o.viga((x, alto + .02, -A - .1), (x, alto + .02, A + .1), .17, .19, 2)
        o.viga((x, alto, 0), (x, alto + cumbre - .1, 0), .15, .15, 1)
        for k in (-1, 1):
            o.viga((x, alto - .02, k * A), (x, alto + cumbre - .16, 0), .12, .12, 1, fina=True)
    for k in (-1, 1):
        o.viga((-L - .3, alto - .04, k * A), (L + .3, alto - .04, k * A), .20, .20, 4, chueca=.05)
    # Fondo de tablas a media altura, con huecos
    x = -L
    while x < corte:
        w = o.az(.20, .30)
        h = 1.55 + o.az(-.12, .12)
        if o.az() > .06:
            o.tabla((x + w / 2, h / 2 - .1, -A - .10), (w - .014, h + .2, .045), o.az(.55, .95))
        x += w
    o.viga((-L, 1.30, -A - .05), (corte, 1.30, -A - .05), .10, .10, 3, fina=True)
    # Cuarto cerrado: yeso y entramado
    c, a = (corte + L) / 2, (L - corte) / 2
    with o.en(c, 0, 0):
        ed.muro_base(o, a, A, .55)
        for giro, w, f in ((0, a, A), (math.pi, a, A), (math.pi / 2, A, a), (-math.pi / 2, A, a)):
            with o.en(0, 0, 0, giro):
                o.rejilla(lambda u, v: ((u * w, mezcla(.45, alto, v), f), (u * w, v * (alto - .45))), rango(-1, 1, 4), [0, .5, 1], 'yeso', (0, 0, 1), ed.CAL[1])
        o.viga((-a, .62, A + .04), (a, .62, A + .04), .18, .18, 2)
        o.puerta(-a * .45, A + .02, ancho=.95)
        o.ventana(a * .48, 1.62, A + .02, .80, .80)
        o.punto('vela', a * .48, 1.6, A + .8)
        with o.en(a, 0, 0, math.pi / 2):
            o.ventana(0, 1.62, .02, .74, .80)
            for k in (-1, 1):
                o.viga((k * A * .52, .6, .03), (k * A * .52, alto, .03), .15, .15, 1, fina=True)
            o.viga((-A, 1.18, .02), (A, 1.18, .02), .13, .13, 1, fina=True)
        for k, x in ((1, a), (-1, -a)):
            o.pieza([(x, alto, -A), (x, alto, A), (x, alto + cumbre + .1, 0)], [([(0, 1, 2)], [[(-A, 0), (A, 0), (0, cumbre)]])], 'yeso', ed.CAL[1], (k, 0, 0))
    tejas(o, 2 * L, A, alto + .34, cumbre, vuelo=.40, filas=8, material='madera', tono=TABLILLA, ancho=(.28, .46), caida=.20, faltan=.03)
    # Torno grande con sus ganchos
    x0, x1, y = -L + 1.0, corte - 1.1, 1.18
    with o.en(x0, 0, 0):
        for z in (-.62, .62):
            o.viga((-.55, -.05, z), (0, 1.75, z), .13, .13, 1)
            o.viga((.55, -.05, z), (0, 1.75, z), .13, .13, 1)
            o.viga((-.42, .5, z), (.42, .5, z), .09, .09, 1, fina=True)
        o.tubo([(0, y, -.85), (0, y, .85)], .06, 8, 'hierro')
        for z in (-.16, .16):
            P_ = [(math.cos(g) * .78, y + math.sin(g) * .78, z) for g in rango(0, TAU, 18)]
            o.tubo(P_, .05, 5, tono=.95, tapas=False)
        for i in range(8):
            g = i / 8 * TAU + .2
            o.viga((0, y, 0), (math.cos(g) * .78, y + math.sin(g) * .78, 0), .055, .30, 1, chueca=0, fina=True)
        o.tubo([(0, y, .85), (.0, y, .98), (.0, y - .34, 1.0), (.0, y - .35, 1.2)], .03, 5, 'hierro')
    # Carro que tensa, al otro lado
    with o.en(x1, 0, 0):
        o.tabla((0, .30, 0), (1.1, .10, 1.2), .8)
        for k in (-1, 1):
            for q in (-.38, .38):
                torno_z(o, q, .20, k * .66, .20, .08)
            o.viga((-.3, .3, k * .42), (-.1, 1.45, k * .42), .10, .10, 1, fina=True)
        o.viga((-.1, y + .05, -.62), (-.1, y + .05, .62), .13, .15, 1)
        for i in range(5):
            o.bloque((.22 + o.az(-.1, .1), .44 + .16 * (i // 3), -.36 + (i % 3) * .34), (.32, .20, .28), rudo=.1, redondo=.8, tono=o.az(.7, 1.0))
    for i, z in enumerate((-.36, 0, .36)):  # las tres cuerdas que se tuercen
        o.tubo([(mezcla(x0 + .1, x1 - .1, t), y + .05 * (1 - i % 2) - .16 * math.sin(math.pi * t), z) for t in rango(0, 1, 14)], .034, 6, 'junco', 1.05, tapas=False)
    for x in P[1:-3]:  # caballetes con dientes
        o.viga((x + .4, 0, -.55), (x + .4, .86, -.55), .08, .08, 1, fina=True)
        o.viga((x + .4, 0, .55), (x + .4, .86, .55), .08, .08, 1, fina=True)
        o.viga((x + .4, .90, -.66), (x + .4, .90, .66), .09, .09, 1, fina=True)
    # Cuerda terminada
    for i, x in enumerate(P[1:-2]):
        for k, z in ((1, A - .16), (-1, -A + .16)):
            for d in (-.34, .30):
                if o.az() < .8:
                    rollo(o, x + d, 1.92 + o.az(-.05, .05), z, .24, .030, 3, 2, True, tono=o.az(.75, 1.1))
    for i in range(4):
        x = mezcla(x0 + 1.3, x1 - 1.4, i / 3)
        rollo(o, x, .04, -A + .52, .36, .045, 3, 4 if i % 2 else 3, tono=o.az(.75, 1.05))
    for i in range(46):  # atados de junco recargados
        x = -L + .35 + o.az(-.18, .18) + (i % 3) * .52
        o.tubo([(x, .02, -A + .45 + o.az(-.12, .12)), (x + o.az(-.10, .10), 2.0 + o.az(-.3, .25), -A + .10 + o.az(-.06, .06))], .020, 4, 'junco', o.az(.7, 1.1))
    lena(o, L + .50, .2, 2.0, 1.0, math.pi / 2)
    farolito(o, corte - .02, 2.40, A + .05)
    for x in (P[1] + .3, P[3]):  # cuelgan de las vigas y alumbran el trabajo
        o.tubo([(x, alto, .9), (x, 2.42, .9)], .010, 4, 'junco', .7, tapas=False)
        with o.en(x, 1.92, .9):
            linterna(o)
            o.punto('farol', 0, .15, .1)
    o.punto('humo', L - .9, alto + cumbre + .9, -.4)
    ed.chimenea(o, L - .9, -.4, alto + cumbre * .6, alto + cumbre + .75)


def torno_z(o, x, y, z, r, w):
    """Rueda maciza con el eje a lo largo de z."""
    n = 12
    P = [(x + math.cos(i / n * TAU) * r, y + math.sin(i / n * TAU) * r, z + s * w / 2) for s in (-1, 1) for i in range(n)]
    caras = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    d = TAU * r / n
    o.pieza(P, [(caras, [[(i * d, 0), ((i + 1) * d, 0), ((i + 1) * d, w), (i * d, w)] for i in range(n)])] + [([tuple(s * n + i for i in range(n))], [[(math.cos(i / n * TAU) * r, math.sin(i / n * TAU) * r) for i in range(n)]]) for s in (0, 1)], 'madera', .85)


# ---------- palafitos ----------
def palafito(o, p, ed):
    """Casa de pescador sobre pilotes. El origen está al ras del agua; la terraza mira a +z."""
    L, A, sem = p['largo'] / 2, p['ancho'] / 2, p.get('semilla', 4)
    piso = .60
    for x in rango(-1, 1, 4):
        for z in rango(-1, 1, 3):
            X, Z = x * (L - .25), z * (A - .25)
            o.tubo([(X + o.az(-.1, .1), -2.7, Z + o.az(-.1, .1)), (X, piso - .05, Z)], [.15, .12], 7, tono=o.az(.6, .85))
    for z in rango(-1, 1, 3):
        o.viga((-L, piso - .16, z * (A - .25)), (L, piso - .16, z * (A - .25)), .16, .18, 3)
    for k in (-1, 1):
        o.viga((-L + .3, -.35, k * (A - .25)), (0, piso - .2, k * (A - .25)), .09, .09, 1, fina=True)
        o.viga((L - .3, -.35, k * (A - .25)), (0, piso - .2, k * (A - .25)), .09, .09, 1, fina=True)
    n = round(2 * L / .30)
    for i in range(n):
        o.tabla((-L + (i + .5) * 2 * L / n, piso - .03 + o.az(-.012, .012), o.az(-.05, .05)), (2 * L / n - .02, .06, 2 * A + o.az(-.1, .12)), o.az(.7, 1.05))
    # Casita de tablas
    l, a, zc, alto, cumbre = L - .45, A * .60, -A * .36, 2.25, 2.35 + .25 * (sem % 2)
    with o.en(0, piso, zc):
        for giro, w, f in ((0, l, a), (math.pi, l, a), (math.pi / 2, a, l), (-math.pi / 2, a, l)):
            with o.en(0, 0, 0, giro):
                o.rejilla(lambda u, v: ((u * w, v * alto, f - .05), (u * w, v * alto)), [-1, 1], [0, 1], 'oscuro', (0, 0, 1))
                m, lateral = round(2 * w / .27), abs(abs(giro) - math.pi / 2) < .1
                for i in range(m):
                    x = -w + (i + .5) * 2 * w / m
                    h = alto + (cumbre * (1 - abs(x) / w) if lateral else 0)
                    g = o.az(.68, 1.06)
                    o.tabla((x, h / 2, f), (2 * w / m - .016, h, .05), (g, g * 1.02, g * 1.06), giro=o.az(-.006, .006))
                for k in (-1, 1):
                    o.viga((k * w, 0, f + .02), (k * w, alto, f + .02), .16, .16, 1)
                o.viga((-w - .1, alto - .02, f + .03), (w + .1, alto - .02, f + .03), .15, .15, 2)
                if not lateral:
                    o.viga((-w, .62, f + .035), (w, .62, f + .035), .09, .05, 1, fina=True)
        px = -l * .42 if sem % 2 else l * .42
        o.puerta(px, a + .02, alto=1.78, ancho=.92, escalon=False)
        o.ventana(-px * .95, 1.25, a + .03, .70, .70)
        o.punto('vela', -px * .95, 1.2, a + .8)
        with o.en(0, 0, 0, math.pi):
            o.ventana(px * .8, 1.25, a + .03, .62, .62, postigos=False)
            o.punto('reflejo', px * .8, 1.25, a + .1)
            o.punto('reflejo', px * .8, 1.25, a + 1.1)
        for x in (-1, 1):
            with o.en(x * l, 0, 0, x * math.pi / 2):
                o.ventana(0, alto + cumbre * .22, .04, .40, .46, postigos=False, encendida=x > 0)
                o.ventana(-.1 * x, 1.22, .04, .58, .62, postigos=x < 0)
                o.punto('reflejo', 0, 1.22, .1)
                o.punto('reflejo', 0, 1.22, 1.1)
        if sem % 3:
            o.techo(2 * l, a, alto, cumbre, vuelo=.50, vuelo_x=.36, caida=.18, hiladas=4, paso=.24, varas=True, sem=sem * 2.3, tono=.86)
        else:
            tejas(o, 2 * l, a, alto, cumbre, filas=8, material='madera', tono=TABLILLA, ancho=(.22, .36), quiebre=.08)
        q = -1 if px < 0 else 1
        ed.chimenea(o, q * l * .62, -.35, alto + cumbre * .45, alto + cumbre + .7)
        farolito(o, px + (.92 if px < 0 else -.92), 1.98, a + .04)
        manojos(o, (-l * .95, 2.02, a + .42), (l * .95, 2.02, a + .42), .34, ('pez', 'pez', 'hierba'))
    # Barandal, red puesta a secar, cubetas y escalera al agua
    for k in (-1, 1):
        for i in range(4):
            z = mezcla(-A * .1, A - .1, i / 3)
            o.viga((k * (L - .08), piso - .1, z), (k * (L - .08) + o.az(-.03, .03), piso + .98, z), .09, .09, 1, fina=True)
        for y in (.55, .95):
            o.viga((k * (L - .08), piso + y, -A * .1), (k * (L - .08), piso + y + o.az(-.04, .04), A - .1), .07, .07, 1, fina=True)
    lado = 1 if px < 0 else -1

    def red(u, v):
        return (lado * (L - .03 + .10 * math.sin(v * 2.6)), piso + 1.0 - v * (1.15 + .22 * math.sin(u * 7)), mezcla(0, A - .25, u)), (u * 2.6, v * 1.9)
    o.rejilla(red, rango(0, 1, 9), rango(0, 1, 5), 'red', (lado, 0, 0), (.80, .74, .62))
    with o.en(0, piso, 0):
        tinaja(o, lado * (L - .75), A - .55, .85)
        cesto(o, lado * (L - 1.45), 0, A - .50, .26, .28, True)
        huacal(o, -lado * (L - .80), 0, A - .55, .62, .26, .44, .2)
        for i in range(4):
            pez(o, -lado * (L - .80), .10 + i * .012, A - .70 + i * .10, .44, o.az(-.1, .1), tono=(.23, .25, .25))
        rollo(o, -lado * (L - 1.55), .02, A - .42, .24, .030, 3, 3, tono=.9)
    escalera(o, (-lado * L * .15, -1.1, A + .32), (-lado * L * .15, piso + .55, A + .05))
    for x in (-L * .7, L * .75):  # postes de amarre
        o.tubo([(x, -2.4, A + .45), (x + .06, piso + .62, A + .42)], [.13, .11], 7, tono=.7)
        rollo(o, x + .05, piso + .22, A + .42, .15, .026, 2, 2, tono=.95)


# ---------- ahumadero ----------
def ahumadero(o, p, ed):
    """Caseta alta y angosta que suelta humo por las rendijas del techo."""
    L, A = p['largo'] / 2, p['ancho'] / 2
    ed.muro_base(o, L, A, .95)
    y0, y1, k0 = .9, 3.5, .84
    for giro, w, f in ((0, L, A), (math.pi, L, A), (math.pi / 2, A, L), (-math.pi / 2, A, L)):
        with o.en(0, 0, 0, giro):
            o.rejilla(lambda u, v: ((u * w * mezcla(1, k0, v), mezcla(y0, y1, v), (f - .05) * mezcla(1, k0, v)), (u * w, v * 2)), [-1, 1], [0, 1], 'oscuro', (0, 0, 1))
            n = round(2 * w / .25)
            for i in range(n):
                u = -1 + (i + .5) * 2 / n
                g = o.az(.42, .78)
                o.viga((u * w, y0 - .06, f), (u * w * k0, y1, f * k0), 2 * w / n - .02, .05, 1, 'madera', (g, g * .96, g * .94), chueca=0, fina=True)
            for y in (1.35, 2.7):
                t = (y - y0) / (y1 - y0)
                o.viga((-w * mezcla(1, k0, t), y, f * mezcla(1, k0, t) + .05), (w * mezcla(1, k0, t), y, f * mezcla(1, k0, t) + .05), .11, .07, 1, fina=True)
    o.puerta(0, A + .06, alto=1.7, ancho=.86)
    r = max(L, A) * k0 * math.sqrt(2) + .42
    capirote(o, r, y1 - .10, y1 + 1.55, 6, 4, giro=math.pi / 4)
    for k in (-1, 1):  # linternilla por donde sale el humo
        for q in (-1, 1):
            o.viga((k * .24, y1 + 1.0, q * .24), (k * .24, y1 + 1.95, q * .24), .07, .07, 1, chueca=0, fina=True)
    with o.en(0, 0, 0):
        capirote(o, .62, y1 + 1.85, y1 + 2.65, 3, 4, giro=math.pi / 4)
    for q in ((0, 0), (.15, .1), (-.1, .15)):
        o.punto('humo', q[0], y1 + 1.6, q[1])
    # Bastidor con pescado al frente
    for x in (-L - 1.15, -L - 2.95):
        for k in (-1, 1):
            o.viga((x, -.1, k * .62), (x, 2.05, -k * .06), .10, .10, 1)
    for y, z in ((1.96, 0), (1.45, .20), (1.45, -.20)):
        o.viga((-L - 3.2, y, z), (-L - .9, y, z), .07, .07, 1, fina=True)
        for i in range(7):
            pez(o, -L - 2.85 + i * .28, y - .04, z, o.az(.34, .46), o.az(-.3, .3) + math.pi / 2, True, (.31, .20, .09))
    lena(o, L + .55, -.1, 1.7, 1.1, math.pi / 2)
    tinaja(o, -L * .9, A + .55, .9)


# ---------- atalaya ----------
def atalaya(o, p, ed):
    """Torre de vigía de madera, con fuego arriba para que se vea desde la niebla."""
    B, y, T = p['largo'] / 2, 6.1, 1.12
    esquinas = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    pie = lambda q, t: Vector((q[0] * mezcla(B - .12, T, t), mezcla(-.5, y, t), q[1] * mezcla(B - .12, T, t)))
    for q in esquinas:
        o.bloque((q[0] * (B - .1), .02, q[1] * (B - .1)), (.62, .42, .62), rudo=.1, tono=o.az(.75, 1.0))
        o.viga(pie(q, 0), pie(q, 1), .25, .25, 3, chueca=.05)
    for i in range(4):
        a, b = esquinas[i], esquinas[(i + 1) % 4]
        for t0, t1 in ((.10, .42), (.42, .72), (.72, .98)):
            o.viga(pie(a, t0), pie(b, t0), .13, .13, 1)
            o.viga(pie(a, t0 + .01), pie(b, t1), .10, .10, 1, chueca=.03, fina=True)
            o.viga(pie(b, t0 + .01), pie(a, t1), .10, .10, 1, chueca=.03, fina=True)
    for i in range(8):
        o.tabla((-T - .28 + (i + .5) * (2 * T + .56) / 8, y + .05, 0), ((2 * T + .56) / 8 - .02, .07, 2 * T + .60), o.az(.7, 1.0))
    R = T + .20
    for i in range(4):
        a, b = esquinas[i], esquinas[(i + 1) % 4]
        o.viga((a[0] * R, y, a[1] * R), (a[0] * R, y + 2.35, a[1] * R), .15, .15, 1)
        abre = i == 2
        o.viga((a[0] * R, y + 1.02, a[1] * R), (b[0] * R, y + 1.02, b[1] * R), .10, .10, 1, fina=True)
        for j in range(8):  # parapeto de tablas
            t = (j + .5) / 8
            if abre and 2 < j < 5:
                continue
            X, Z = mezcla(a[0], b[0], t) * R, mezcla(a[1], b[1], t) * R
            with o.en(X, y + .52, Z, math.atan2(a[0] + b[0], a[1] + b[1])):
                o.tabla((0, o.az(-.05, .05), .03), (2 * R / 8 - .02, .98, .045), o.az(.55, .95))
    capirote(o, R * 1.41 + .42, y + 2.25, y + 4.5, 8, 4, giro=math.pi / 4)
    with o.en(0, y + .10, 0):  # brasero de hierro
        for i in range(3):
            g = i / 3 * TAU
            o.tubo([(math.sin(g) * .30, 0, math.cos(g) * .30), (math.sin(g) * .20, .62, math.cos(g) * .20)], .025, 5, 'hierro')
        torno(o, 0, .52, 0, [(0, 0), (.20, .02), (.36, .22), (.38, .26), (.33, .25), (.18, .08), (0, .07)], 12, 'hierro')
        for j in range(14):
            a, r = o.az(0, TAU), o.az(.02, .26)
            o.bloque((math.sin(a) * r, .74 + (.26 - r) * .2, math.cos(a) * r), (o.az(.07, .12),) * 3, 'brasa', giro=o.az(0, 3), rudo=.2)
        o.punto('fuego', 0, .86, 0)
    escalera(o, (0, -.05, B + 1.0), (0, y + .35, T + .34), .50)
    lena(o, B + .7, -.2, 1.8, .95, math.pi / 2)
    manojos(o, (-R, y + 1.95, R + .12), (R, y + 1.95, R + .12), .42, ('cuerda', 'hierba'))


# ---------- horno, huerto y espantapájaros ----------
def horno(o):
    """Horno de pan del barrio: cúpula de piedra con la boca encendida, mirando a +z."""
    for i in range(3):
        for j in range(12):
            a = (j + .5 * (i % 2)) / 12 * TAU
            with o.en(math.sin(a) * 1.02, .10 + i * .29, math.cos(a) * 1.02, a):
                o.bloque((0, 0, 0), (.56, .29, .36), 'roca', o.az(.72, 1.05), rudo=.06)
    torno(o, 0, .92, 0, [(1.24, 0), (1.24, .10), (0, .11)], 14, 'roca', .9)
    for i in range(6):  # cúpula, piedra por piedra
        g = (i + .4) / 6 * math.pi / 2
        n = max(4, round(13 * math.cos(g)))
        for j in range(n):
            a = (j + .5 * (i % 2)) / n * TAU
            if i < 3 and abs(math.atan2(math.sin(a), math.cos(a))) < .40:
                continue
            with o.en(0, 0, 0, a):
                o.bloque((0, 1.02 + math.sin(g) * .86, math.cos(g) * .92), (TAU * .92 * math.cos(g) / n * 1.02, .27, .22), 'roca', o.az(.70, 1.0), rudo=.07, giro=-g, eje=(1, 0, 0))
    torno(o, 0, 1.0, 0, [(.86, 0), (.76, .40), (.45, .74), (0, .84)], 12, 'barro', (.10, .065, .05))
    o.rejilla(lambda u, v: ((u * .34, 1.03 + v * .46, .84), (u, v)), [-1, 1], [0, 1], 'oscuro', (0, 0, 1))
    for i in range(7):
        a = (i + .5) / 7 * math.pi
        o.bloque((math.cos(a) * .44, 1.18 + math.sin(a) * .36, .92), (.24, .20, .26), 'roca', o.az(.9, 1.15), rudo=.05, giro=a - math.pi / 2)
    for j in range(16):
        r = o.az(-.28, .28)
        o.bloque((r, 1.06 + o.az(0, .08) + (.28 - abs(r)) * .4, .80 + o.az(-.06, .05)), (o.az(.07, .12),) * 3, 'brasa', giro=o.az(0, 3), rudo=.2)
    o.bloque((0, .98, 1.16), (.95, .12, .42), 'roca', 1.0, rudo=.04)
    for i in range(4):  # hogazas
        torno(o, -.62 + i * .13 + o.az(-.02, .02), 1.04, 1.12 + (i % 2) * .11, [(0, 0), (.10, .01), (.115, .05), (.06, .10), (0, .11)], 9, 'barro', (.42, .22, .085))
    o.viga((.62, .0, 1.30), (.40, 1.95, .80), .045, .045, 1, chueca=0, fina=True)  # la pala
    o.tabla((.39, 2.08, .77), (.30, .42, .03), 1.0, giro=.08)
    with o.en(0, 0, 0):
        o.tubo([(0, 1.80, -.30), (0, 2.45, -.34)], [.17, .14], 8, 'roca', .8)
    o.punto('humo', 0, 2.6, -.34)
    o.punto('fuego', 0, 1.14, 1.06)
    lena(o, 1.95, 0, 1.3, .9, math.pi / 2)


def huerto(o):
    """Cama de cultivo con su cerca baja de varas: coles y nabos en tres surcos."""
    W, F = 1.75, 1.35
    for k in (-1, 1):
        for i in range(9):  # varas tejidas
            x = -W + 2 * W * i / 8
            o.tubo([(x, -.15, k * F), (x + o.az(-.03, .03), .44 + o.az(-.05, .06), k * F)], .030, 5, tono=o.az(.6, .95))
        for i in range(7):
            z = -F + 2 * F * i / 6
            o.tubo([(k * W, -.15, z), (k * W, .44 + o.az(-.05, .06), z)], .030, 5, tono=o.az(.6, .95))
        for y in (.10, .20, .30, .39):
            o.tubo([(-W + 2 * W * t, y + .012 * math.sin(t * 25), k * F + .035 * math.sin(t * 25 + y * 31)) for t in rango(0, 1, 14)], .021, 4, 'junco', o.az(.6, .95), tapas=False)
            o.tubo([(k * W + .035 * math.sin(t * 19 + y * 31), y, -F + 2 * F * t) for t in rango(0, 1, 11)], .021, 4, 'junco', o.az(.6, .95), tapas=False)
    for q, z in enumerate((-.85, 0, .85)):
        o.rejilla(lambda u, v: ((u * (W - .12), .02 + .20 * math.cos(v * math.pi / 2) * (1 - .4 * u ** 8) + .02 * azar(u * 6, v * 3 + q), z + v * .38), (u * W, v)), rango(-1, 1, 14), rango(-1, 1, 5), 'barro', (0, 1, 0), (.21, .145, .125))
        n = 7
        for i in range(n):
            x = -W + .28 + i * (2 * W - .56) / (n - 1) + o.az(-.05, .05)
            if o.az() < .10:
                continue
            if q == 1:  # nabos: hojas largas
                bola(o, x, .22, z, .075, (.42, .30, .36), .9, 7)
                for j in range(6):
                    a, h = o.az(0, TAU), o.az(.22, .36)
                    d = Vector((math.cos(a), 0, math.sin(a)))
                    b = Vector((x, .27, z))
                    lado = Vector((-d.z, 0, d.x)) * .045
                    m, t = b + d * .10 + Vector((0, h * .7, 0)), b + d * .22 + Vector((0, h, 0))
                    o.pieza([b, m + lado, t, m - lado], [([(0, 1, 2), (0, 2, 3)], [[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]])], 'hoja', (.075, .16 + o.az(0, .05), .070), (0, 1, 0))
            else:  # coles
                r = o.az(.14, .20)
                bola(o, x, .20 + r * .6, z, r * .66, (.12, .23 + o.az(0, .05), .10), .92, 8, 'hoja')
                for j in range(7):
                    a = j / 7 * TAU + o.az(-.2, .2)
                    d = Vector((math.cos(a), 0, math.sin(a)))
                    lado, b = Vector((-d.z, 0, d.x)) * r * .55, Vector((x, .20, z))
                    m, t = b + d * r * .9 + Vector((0, r * .45, 0)), b + d * r * 1.45 + Vector((0, r * o.az(.5, 1.0), 0))
                    o.pieza([b, m + lado, t, m - lado], [([(0, 1, 2), (0, 2, 3)], [[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]])], 'hoja', (.085, .175 + o.az(0, .06), .095), (0, 1, 0))


def espantapajaros(o):
    """Con túnica vieja y sombrero de junco. Un cuervo descansa en su brazo."""
    o.viga((0, -.3, 0), (.05, 2.05, 0), .09, .09, 2, chueca=.05)
    o.viga((-.92, 1.52, 0), (.92, 1.60, .03), .075, .075, 2, chueca=.05)
    TELA = (.115, .085, .125)

    def tunica(u, v):
        a = u * TAU
        r = mezcla(.15, .40, v ** .8) + .05 * math.sin(a * 5) * v
        return (math.sin(a) * r * 1.15 + .03, 1.62 - v * (1.10 + .16 * azar(u * 9, 2)), math.cos(a) * r * .62), (u * 1.6, v * 1.2)
    o.rejilla(tunica, rango(0, 1, 18), rango(0, 1, 6), 'lona', (0, 1, 0), TELA)
    for k in (-1, 1):  # mangas
        def manga(u, v, k=k):
            a = u * TAU
            return (k * mezcla(.10, .84, v), 1.55 + .03 * k * v - .10 * v * (1 - math.cos(a)) * .5 - (.16 * v if math.cos(a) < -.3 else 0) + math.cos(a) * .10, math.sin(a) * .11), (u, v)
        o.rejilla(manga, rango(0, 1, 9), rango(0, 1, 4), 'lona', (0, 1, 0), tuple(c * .9 for c in TELA))
        for i in range(7):
            o.tubo([(k * .80, 1.52, 0), (k * (1.02 + o.az(0, .10)), 1.46 + o.az(-.14, .10), o.az(-.10, .10))], .010, 3, 'junco', o.az(.8, 1.1))
    bola(o, .05, 1.88, 0, .165, (.46, .38, .27), 1.1, 9, 'lona')
    torno(o, .05, 1.98, 0, [(.40, -.03), (.36, .02), (.17, .05), (.13, .20), (.03, .30), (0, .31)], 11, 'junco', .75)
    torno(o, .05, 1.96, 0, [(0, .02), (.40, -.02)], 11, 'junco', .4)
    cuervo(o, .66, 1.63, .02, .5)


def cuervo(o, x, y, z, giro=0.0):
    N = (.022, .024, .036)
    with o.en(x, y, z, giro):
        o.tubo([(0, .10, -.12), (0, .13, -.04), (0, .17, .05), (0, .23, .10), (0, .27, .14)], [.030, .068, .066, .046, .034], 7, 'barro', N)
        o.tubo([(0, .27, .15), (0, .255, .23)], [.018, .003], 5, 'barro', (.06, .055, .055))
        o.pieza([(-.045, .13, -.10), (.045, .13, -.10), (.030, .06, -.30), (-.030, .06, -.30)], [([(0, 1, 2, 3), (3, 2, 1, 0)], [[(0, 0), (.1, 0), (.1, .1), (0, .1)], [(0, .1), (.1, .1), (.1, 0), (0, 0)]])], 'barro', N, (0, 1, 0), 1)
        for k in (-1, 1):
            o.tubo([(k * .025, .11, .01), (k * .030, 0, .03)], .007, 4, 'barro', N)


TIPOS = {'casona': casona, 'cordeleria': cordeleria, 'palafito': palafito, 'ahumadero': ahumadero, 'atalaya': atalaya}
SUELTOS = {'horno': horno, 'huerto': huerto}
CHICOS = {'espantapajaros': espantapajaros, 'cuervo': lambda o: cuervo(o, 0, 0, 0)}
