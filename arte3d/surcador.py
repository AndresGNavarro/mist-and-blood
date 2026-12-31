"""El Surcador, monstruo de la niebla: una bestia ciega de seis patas que arrastra los colmillos y deja en el lodo dos surcos como de carruaje.
Uso: npm run heroe -- surcador lo guarda en public/heroes. Para ver solo unas piezas, el modo «partes» de la skill lengua-arcana-3d.
Mira hacia -Y y mide 1.90 metros en lo alto de la joroba. Su lámina: referencias/enemigos/Bestia rastreadora de los surcos brumosos.png"""
import math
import os
import random
import sys
from bisect import bisect
from itertools import accumulate
import bpy  # noqa: F401
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, Mat, mezcla, rango, suave, tramos  # noqa: E402
from esculpir import Manojo, Masa, curva, mechon, modela  # noqa: E402
import habilidades_surcador as hs  # noqa: E402
from taller import dos_huesos, exportar, giro, marco  # noqa: E402

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
LADOS = (('L', 1), ('R', -1))
T_ = Matrix.Translation


def volteado(p, s):
    return Vector((p[0] * s, p[1], p[2]))


# ---------- medidas ----------
GACHA = math.radians(50)  # cuánto agacha la cabeza
FRENTE, ALTO = Vector((0, -math.cos(GACHA), -math.sin(GACHA))), Vector((0, -math.sin(GACHA), math.cos(GACHA)))
CARA = Vector((0, -1.05, .89))  # centro de la placa de hueso
CADERA, CINTURA, LOMO, CUELLO, NUCA, CRANEO = (Vector((0, y, z)) for y, z in ((.90, 1.18), (.60, 1.16), (.30, 1.18), (-.24, 1.38), (-.50, 1.22), (-.72, 1.06)))
COLA = [Vector(p) for p in ((0, 1.03, 1.25), (0, 1.24, 1.12), (.01, 1.46, .98), (.03, 1.68, .90), (.06, 1.87, .95), (.08, 1.94, 1.11), (.07, 1.85, 1.26), (.04, 1.62, 1.33))]
COLMILLO = [Vector(p) for p in ((.196, -.880, .800), (.258, -.935, .625), (.292, -1.045, .43), (.296, -1.215, .235), (.282, -1.43, .098), (.262, -1.66, .004))]
# Cada pata delantera: hombro, codo, muñeca, nudillos y donde clava las garras. La de atrás es algo menor
PARES = {'A': [Vector(p) for p in ((.27, -.24, 1.30), (.44, .08, .91), (.40, -.33, .52), (.40, -.51, .300), (.40, -.70, 0))],
         'B': [Vector(p) for p in ((.25, .10, 1.20), (.42, .42, .87), (.37, .10, .48), (.37, -.06, .270), (.37, -.23, 0))]}
MUSLO, RODILLA, CORVEJON, TOBILLO, DEDOS = (Vector(p) for p in ((.15, .88, 1.17), (.225, .70, .72), (.235, 1.14, .68), (.235, 1.10, .13), (.235, .98, .06)))
HEBRAS = [-.084, -.045, 0, .045, .084]  # de dónde cuelga cada grupo de filamentos
CRIN = {'0': Vector((.20, -.62, 1.02)), '1': Vector((.29, -.30, 1.14))}  # de dónde cuelga la melena suelta


def cara(x, f, u):
    """Punto de la cabeza: a su izquierda, hacia la punta de la placa y hacia afuera de ella."""
    return CARA + X * x + FRENTE * f + ALTO * u


def linea(pares):
    """Curva suave que pasa por los pares (x, y), para usarla con np.interp."""
    P, R = curva([(a, b, 0) for a, b in pares], [0] * len(pares), 10)
    return np.array([p[0] for p in P]), np.array([p[1] for p in P])


ANCHO = linea([(-.54, .100), (-.43, .165), (-.30, .222), (-.17, .268), (-.07, .294), (-.015, .296), (.035, .258), (.10, .208), (.20, .172), (.30, .146), (.38, .116), (.432, .076), (.460, .004)])  # medio ancho de la placa
LOMO_PLACA = linea([(-.54, -.030), (-.30, .010), (-.10, .018), (.10, .004), (.25, -.026), (.36, -.066), (.43, -.108), (.465, -.142)])  # por dónde corre su centro
CAIDA = linea([(-.54, .080), (-.20, .125), (-.02, .150), (.12, .110), (.22, .090), (.36, .070), (.465, .030)])  # cuánto bajan sus costados


def techo(x, f):
    """Altura de la placa en ese punto. Es un tejado de dos aguas con una franja alzada al centro."""
    w = np.maximum(np.interp(f, *ANCHO), .01)
    t = np.clip(np.abs(x) / w, 0, 1.2)
    k = np.interp(f, [-.54, .1, .46], [.032, .020, .008])
    a = np.clip((k + .014 - np.abs(x)) / .024, 0, 1)
    return np.interp(f, *LOMO_PLACA) - np.interp(f, *CAIDA) * (.52 * t + .48 * t ** 3) + .014 * a * a * (3 - 2 * a) + .005 * np.exp(-((np.abs(x) - k) / .011) ** 2)


# ---------- materiales ----------
def materiales():
    M = m.Muestrario()
    hueso(M)
    pellejo(M)
    crin(M)
    cuerno(M)
    m.liso(M, 'hebra', (.115, .022, .012), (.340, .095, .045), .42, alto=.001)
    m.liso(M, 'encia', (.020, .008, .009), (.085, .030, .026), .35, alto=.002)
    m.liso(M, 'diente', (.300, .240, .170), (.640, .560, .430), .32, alto=.001)
    return M


def hueso(M):
    """Hueso viejo y curtido: manchas de lodo, poros y grietas finas a lo largo."""
    n = Mat('hueso')
    vetas, poros = n.ruido(n.escala(n.pos, (30, 7, 7)), 1.0, 6, .62, .5), n.ruido(n.pos, 46, 5, .7)  # corren a lo largo, no en manchas redondas
    torcida = n.nodo('ShaderNodeVectorMath', {0: n.pos, 1: n.escala(n.nodo('ShaderNodeTexNoise', {'Vector': n.pos, 'Scale': 7.0}, sale=1), (.08, .08, .08))}, operation='ADD')
    red = lambda k: n.nodo('ShaderNodeTexVoronoi', {'Vector': n.escala(torcida, (1, .30, .30)), 'Scale': k}, feature='DISTANCE_TO_EDGE')
    suelta = n.ruido(n.pos, 7, 4, .6)
    grieta = n.mat('MAXIMUM', n.mat('MULTIPLY', n.rampa(red(9.0), .022, .007), n.rampa(suelta, .48, .57)), n.mat('MULTIPLY', n.rampa(red(23.0), .034, .012), n.mat('MULTIPLY', n.rampa(suelta, .45, .36), .7)))
    x, _, z = n.ejes(n.pos)
    x = n.mat('ABSOLUTE', x)
    placa, colmillo = n.mat('MULTIPLY', n.rampa(z, .72, .86), n.rampa(x, .22, .17)), n.mat('MULTIPLY', n.rampa(z, .70, .62), n.rampa(x, .15, .19))
    grieta = n.mat('MULTIPLY', grieta, n.mat('MAXIMUM', placa, colmillo))  # ninguna en la punta ni en las esquinas de la placa: ahí parecería un ojo
    c = n.color((.300, .232, .164), (.500, .410, .300), n.rampa(vetas, .32, .68))
    c = n.color(c, (.170, .120, .084), n.mat('MULTIPLY', n.rampa(poros, .56, .74), .55))
    c = n.color(c, (.780, .700, .560), n.mat('MULTIPLY', n.orilla(.010), .75))
    c = n.color(c, (.030, .018, .013), n.mat('MULTIPLY', grieta, .88))
    c = n.color(c, (.020, .013, .012), n.mat('MULTIPLY', n.hueco(.06), .8))
    M.agrega('hueso', n, c, .55, 0.0, n.mat('SUBTRACT', n.mat('MULTIPLY', poros, -.3), grieta), .004)


def pellejo(M):
    """Piel mojada, casi sin pelo, arrugada en los dobleces."""
    n = Mat('pellejo')
    manchas, grano = n.ruido(n.pos, 7, 6, .62), n.ruido(n.pos, 70, 5, .65)
    arrugas = n.ruido(n.escala(n.pos, (1, 1, .34)), 25, 5, .58, 1.0)
    raya = n.mat('MULTIPLY', n.mat('MULTIPLY', n.rampa(arrugas, .462, .496), n.rampa(arrugas, .538, .504)), n.rampa(n.ruido(n.pos, 6, 3, .5), .38, .56))
    c = n.color((.080, .068, .066), (.108, .091, .085), n.rampa(manchas, .30, .70))
    c = n.color(c, (.220, .190, .170), n.mat('MULTIPLY', n.rampa(grano, .52, .74), .35))
    c = n.color(c, (.380, .330, .290), n.mat('MULTIPLY', n.orilla(.012), .6))
    c = n.color(c, (.014, .011, .013), n.mat('MULTIPLY', raya, .7))
    c = n.color(c, (.008, .006, .008), n.mat('MULTIPLY', n.hueco(.06), .8))
    M.agrega('pellejo', n, c, n.rampa(grano, .3, .7, .36, .62), 0.0, n.mat('SUBTRACT', n.mat('MULTIPLY', grano, .35), raya), .005)


def crin(M):
    """Pelo largo y empapado, pegado en guedejas. loc = (a lo ancho, a lo largo) en metros."""
    n = Mat('crin')
    hebras, manchas = n.ruido(n.escala(n.loc, (260, 7, 1)), 1.0, 4, .6, .5), n.ruido(n.pos, 5, 5, .6)
    c = n.color((.010, .010, .014), (.075, .072, .082), n.rampa(n.mat('ADD', n.mat('MULTIPLY', hebras, .65), n.mat('MULTIPLY', manchas, .35)), .38, .64))
    c = n.color(c, (.300, .295, .310), n.mat('MULTIPLY', n.rampa(hebras, .60, .76), .55))
    c = n.color(c, (.004, .004, .006), n.mat('MULTIPLY', n.hueco(.05), .8))
    M.agrega('crin', n, c, .58, 0.0, hebras, .004, bisel=0)


def cuerno(M):
    """Las garras: cuerno pardo con vetas a lo largo."""
    n = Mat('garra')
    vetas, manchas = n.ruido(n.escala(n.loc, (190, 9, 1)), 1.0, 4, .6, .4), n.ruido(n.pos, 11, 6, .6)
    c = n.color((.085, .058, .042), (.330, .245, .165), n.rampa(n.mat('ADD', n.mat('MULTIPLY', vetas, .5), n.mat('MULTIPLY', manchas, .5)), .34, .66))
    c = n.color(c, (.560, .460, .330), n.mat('MULTIPLY', n.orilla(.010), .6))
    M.agrega('garra', n, n.color(c, (.018, .011, .010), n.mat('MULTIPLY', n.rampa(vetas, .40, .30), .8)), .30, 0.0, vetas, .003, bisel=0)


# ---------- pesos ----------
def peso_cadena(puntos, huesos_, liga=.10):
    """Pesos de algo que sigue una cadena de huesos."""
    largo = [0.0]
    for a, b in zip(puntos, puntos[1:]):
        largo.append(largo[-1] + (b - a).length)

    def fn(p):
        lejos, s = 9, 0
        for i, (a, b) in enumerate(zip(puntos, puntos[1:])):
            t = min(1, max(0, (p - a).dot(b - a) / (b - a).length_squared))
            d = (p - a.lerp(b, t)).length
            if d < lejos:
                lejos, s = d, largo[i] + t * (largo[i + 1] - largo[i])
        W, queda = {}, 1.0
        for i in range(len(huesos_) - 1, 0, -1):
            w = suave(largo[i] - liga, largo[i] + liga, s) * queda
            W[huesos_[i]] = w
            queda -= w
        W[huesos_[0]] = queda
        return W
    return fn


peso_tronco = peso_cadena([CADERA, CINTURA, LOMO, CUELLO, NUCA, CRANEO, CRANEO + FRENTE * .4], ['cadera', 'cintura', 'pecho', 'cuello', 'nuca', 'cabeza'], .13)


# ---------- la cabeza ----------
def cabeza(c, M):
    """No tiene ojos. Es una sola placa de hueso que nace angosta entre el pelo, se ensancha hasta dos esquinas y acaba en punta roma. Debajo van la boca, los colmillos y los filamentos."""
    H = Masa((-.34, -1.50, .34), (.34, -.58, 1.42), .0070)
    q = H.P - np.array(CARA, np.float32)
    x, f, u = q[..., 0], q @ np.array(FRENTE, np.float32), q @ np.array(ALTO, np.float32)
    roe = .0022 * np.sin(f * 61) + .0016 * np.sin(f * 117 + 1.3 + np.sign(x))  # la orilla está mellada
    ancho = np.interp(f, *ANCHO) + roe * (f > -.25)
    alto = techo(x, f)
    grueso = .026 + .024 * np.clip(np.abs(x) / np.maximum(ancho, .01), 0, 1) ** 3
    placa = (u - alto) * .86
    for lado, k in ((alto - grueso - u) * .86, .004), ((np.abs(x) - ancho) * .8, .016), (f - .462, .016), (-.54 - f, .01):  # la orilla queda roma, no de sierra
        placa = -Masa._funde(-placa, -lado, k)
    H.pon(placa.astype(np.float32), 0)
    loc = lambda p: (p.x, (p - CARA).dot(FRENTE))
    modela(c, 'placa', H, 9000, M['hueso'], 'cabeza', loc, angulo=42)
    # Debajo de la placa: el paladar, que no se mueve, y la quijada, más corta y metida
    B = Masa((-.30, -1.44, .38), (.30, -.60, 1.30), .012)
    B.pon(B.cordon([cara(*p) for p in ((0, -.36, -.130), (0, -.12, -.125), (0, .08, -.130), (0, .22, -.125), (0, .33, -.140))], [.175, .180, .125, .085, .055], aplasta=(X, 1.12), liso=4), 0)
    for s in (-1, 1):  # el bulto de donde sale cada colmillo
        B.pon(B.huevo(cara(s * .205, -.045, -.135), (.075, .085, .080)), .05)
        B.pon(B.huevo(cara(s * .150, .030, -.215), (.060, .090, .060)), .05)
    B.quita(np.maximum(alto_bajo(B) - .012, -.6), .004)
    modela(c, 'paladar', B, 1500, M['encia'], 'cabeza')
    J = Masa((-.26, -1.42, .28), (.26, -.72, 1.10), .010)
    J.pon(J.cordon([cara(*p) for p in ((0, -.22, -.235), (0, .02, -.262), (0, .18, -.262), (0, .310, -.250))], [.110, .105, .080, .050], aplasta=(X, 1.30), liso=4), 0)
    J.pon(J.cordon([cara(s * .118, .10, -.232) if abs(s) == 1 else cara(s * .118, .318 - abs(s) * .03, -.226) for s in (-1, -.75, -.35, .35, .75, 1)], [.020] * 6, liso=3), .020)  # el labio
    modela(c, 'quijada', J, 1500, M['pellejo'], 'mandibula')
    dientes(c, M)
    colmillos(c, M)


def alto_bajo(H):
    """Distancia hacia arriba de la cara de abajo de la placa: positiva por dentro del hueso y por encima."""
    q = H.P - np.array(CARA, np.float32)
    x, f, u = q[..., 0], q @ np.array(FRENTE, np.float32), q @ np.array(ALTO, np.float32)
    return -(u - (techo(x, f) - .030)).astype(np.float32)


def dientes(c, M):
    """Asoman bajo la orilla, solo alrededor de la punta."""
    d = random.Random(4)
    for i in range(15):
        a = mezcla(-1, 1, i / 14)
        f = .432 - .235 * abs(a) ** 1.7
        x = math.copysign(max(0, float(np.interp(f, *ANCHO)) - .014), a) * min(1, abs(a) * 3.2)
        base = cara(x, f - .004, float(techo(np.array(x), np.array(f))) - .030)
        largo = mezcla(.082, .050, abs(a)) * d.uniform(.72, 1.15)
        va = (-ALTO + FRENTE * .75 - X * x * .5).normalized()
        c.tubo('diente', [base - va * .012, base + va * largo * .45, base + va * largo + ALTO.cross(X) * .004], [.0135, .0105, .001], M['diente'], 'cabeza', 5)
    for i in range(9):  # los de abajo, más chicos
        a = mezcla(-1, 1, i / 8)
        base = cara(a * .098, .316 - .10 * abs(a) ** 2, -.222)
        c.tubo('diente.b', [base, base + ALTO * d.uniform(.026, .040) + FRENTE * .006], [.0085, .001], M['diente'], 'mandibula', 5)


def colmillos(c, M):
    """Dos hojas largas de lomo cuadrado: nacen bajo las esquinas de la placa y se curvan hasta apoyar la punta en el suelo."""
    P, R = curva(COLMILLO, [.044, .053, .052, .045, .032, .004], 7)
    P, n = [Vector(p) for p in P], len(P) - 1
    largo = [0.0, *accumulate((b - a).length for a, b in zip(P, P[1:]))]

    def fn(a, v):
        i = int(v)
        d = (P[min(i + 1, n)] - P[max(i - 1, 0)]).normalized()
        lado = (X - d * X.dot(d)).normalized()
        otro = d.cross(lado)
        co, se = math.cos(a), math.sin(a)
        q = 1 / (abs(co) ** 5 + abs(se) ** 5) ** .2  # casi un cuadrado
        esquina = 1 + .10 * max(0, 1 - abs(abs(math.tan(a)) - 1) * 2.2) if abs(co) > .02 else 1
        r = R[i] * q * esquina
        return P[i] + lado * co * r * .66 + otro * se * r, (a / TAU * .3, largo[i])
    for l, s in LADOS:
        c.superficie('colmillo', lambda a, v: (volteado(fn(a, v)[0], s), fn(a, v)[1]), rango(0, TAU, 20), list(range(n + 1)), M['hueso'], 'cabeza', cu=True, angulo=30)


def hebras(c, M, d):
    """Los filamentos con que siente el suelo: nacen del labio de abajo, se abren en abanico y se apoyan en la tierra."""
    for i in range(46):
        a = math.radians(mezcla(-104, 104, (i + d.random()) / 46))
        o = cara(.108 * math.sin(a), .215 + .100 * math.cos(a), -.262 + d.uniform(-.018, .022))
        k = min(range(5), key=lambda j: abs(HEBRAS[j] - o.x))
        lejos = d.random() ** .8
        fin = Vector((o.x * 1.5 + math.sin(a) * .20 * lejos + d.uniform(-.05, .05), o.y - mezcla(-.06, .56, lejos) * mezcla(.35, 1, max(0, math.cos(a))), .006))
        p1, p2 = o + (FRENTE * .55 + X * math.sin(a) * .5 - Z * .55) * .16, fin + Vector((0, mezcla(.03, .15, lejos), mezcla(.20, .085, lejos)))
        onda, fase, n = d.uniform(.012, .034), d.uniform(0, TAU), 11
        pts = []
        for j in range(n + 1):
            t = j / n
            p = o * (1 - t) ** 3 + p1 * 3 * t * (1 - t) ** 2 + p2 * 3 * t * t * (1 - t) + fin * t ** 3
            pts.append(p + X * onda * math.sin(t * 9 + fase) * t + Y * onda * .7 * math.sin(t * 7 + fase * 2) * t)
        pesos = peso_hebra(k)
        gordo = d.uniform(.0052, .0084)
        c.tubo('hebra', pts, [mezcla(gordo, .0026, j / n) for j in range(n + 1)], M['hebra'], pesos, 4, angulo=80)
        if i % 2:  # se abre en dos cerca del suelo
            j = d.randint(5, 7)
            va = Vector((d.choice((-1, 1)) * d.uniform(.06, .12), -d.uniform(.02, .10), 0))
            fin2 = pts[-1] + va
            c.tubo('hebra.r', [pts[j], pts[j].lerp(fin2, .45) + Z * .02, pts[j].lerp(fin2, .8) + Z * .012, fin2], [gordo * .62, .0046, .0036, .002], M['hebra'], pesos, 4, angulo=80)


def peso_hebra(k):
    o = cara(HEBRAS[k], .30, -.262)

    def fn(p):
        w = suave(o.z * .82, o.z * .28, p.z)
        r = suave(o.z + .02, o.z - .05, p.z)
        return {'mandibula': 1 - r, f'hebra{k}': r * (1 - w), f'cabo{k}': r * w}
    return fn


# ---------- el cuerpo ----------
def formas(T):
    """La joroba, el cuello que baja hasta la cabeza, la cintura hundida y la grupa."""
    T.pon(T.huevo((0, -.03, 1.27), (.315, .50, .38)), 0)
    T.pon(T.huevo((0, -.06, 1.49), (.21, .36, .300)), .10)
    T.pon(T.cordon([(0, -.26, 1.38), (0, -.50, 1.20), (0, -.70, 1.02)], [.29, .225, .165], aplasta=(X, .88)), .10)
    T.pon(T.cordon([(0, .24, 1.20), (0, .52, 1.18), (0, .82, 1.19)], [.265, .135, .150]), .10)
    T.pon(T.huevo((0, .90, 1.18), (.175, .21, .165)), .06)
    for s in (-1, 1):
        T.pon(T.huevo((s * .125, .80, 1.295), (.045, .075, .045)), .05)  # el hueso de la cadera
        T.pon(T.cordon([(s * .150, .30, 1.030), (s * .090, .50, 1.085), (s * .130, .72, 1.020)], [.055, .040, .050]), .08)  # el pliegue que une la panza y el muslo
    return T


def cuerpo(c, M):
    T = formas(Masa((-.46, -1.02, .74), (.46, 1.24, 1.86), .0165))
    for i in range(6):  # costillas
        y = .10 + .072 * i
        centro = Vector((0, y, 1.20))
        for s in (-1, 1):
            arco = [asienta(T, centro, centro + Vector((s * math.cos(g), -.16 * math.sin(-g) + .05, math.sin(g))) * .6) for g in (math.radians(a) for a in (62, 34, 6, -24, -50))]
            T.pon(T.cordon(arco, [.004, .015, .017, .015, .004], liso=3), .018)
    for i in range(9):  # el espinazo
        y = .34 + .085 * i
        p = asienta(T, Vector((0, y, 1.18)), Vector((0, y, 1.9)))
        T.pon(T.huevo(p, (.017, .028, .020)), .018)
    modela(c, 'tronco', T, 5200, M['pellejo'], peso_tronco)


def asienta(H, desde, hacia):
    """Dónde sale a la piel la línea que va de un punto a otro."""
    ultimo = desde
    for i in range(161):
        p = desde.lerp(hacia, i / 160)
        if mide(H, p) > 0:
            return ultimo
        ultimo = p
    return ultimo


def mide(H, p):
    """Distancia de un punto a la piel de una masa, entre los puntos de su rejilla."""
    q = [(p[k] - float(H.lo[k])) / H.paso for k in range(3)]
    i = [min(max(int(math.floor(v)), 0), H.d.shape[k] - 2) for k, v in enumerate(q)]
    a, b, e = (min(max(v - j, 0), 1) for v, j in zip(q, i))
    D = H.d[i[0]:i[0] + 2, i[1]:i[1] + 2, i[2]:i[2] + 2].tolist()
    fila = lambda r: mezcla(mezcla(r[0][0], r[0][1], e), mezcla(r[1][0], r[1][1], e), b)
    return mezcla(fila(D[0]), fila(D[1]), a)


def delanteras(c, M):
    """Dos pares de patas. Cada mano son dos dedos con garras enormes y uno chico por detrás."""
    d = random.Random(11)
    for par, tam in (('A', 1.0), ('B', .92)):
        S, E, W, K, G = PARES[par]
        lo, hi = ([f(p[i] for p in (S, E, W, K, G)) for i in range(3)] for f in (min, max))
        B = Masa((lo[0] - .22, lo[1] - .16, .02), (hi[0] + .16, hi[1] + .16, hi[2] + .24), .0098)
        fuera = Vector((1, 0, 0))
        B.pon(B.cordon([S + Vector((-.07, .02, .10)), S.lerp(E, .30), S.lerp(E, .72), E], [.150 * tam, .128 * tam, .078 * tam, .058 * tam], liso=4), 0)
        B.pon(B.huevo(S.lerp(E, .18) + fuera * .045 + Z * .02, (.095 * tam, .125 * tam, .155 * tam)), .05)  # el hombro
        B.pon(B.cordon([S.lerp(E, .30) + Vector((0, .055, -.01)), S.lerp(E, .75) + Vector((0, .035, .02)), E + Vector((0, .022, .02))], [.055 * tam, .036 * tam, .026 * tam], liso=3), .03)
        B.pon(B.cordon([E, E.lerp(W, .28), E.lerp(W, .70), W], [.060 * tam, .074 * tam, .054 * tam, .050 * tam], liso=4), .035)
        B.pon(B.huevo(E + Vector((.004, .030, .004)), (.046 * tam, .050 * tam, .052 * tam)), .022)  # el codo, que sobresale
        for dx, dz in ((-.026, .030), (.030, .022)):  # tendones
            B.pon(B.cordon([E.lerp(W, .22) + Vector((dx, -.030, dz)), E.lerp(W, .62) + Vector((dx, -.022, dz)), W + Vector((dx, -.022, .012))], [.018 * tam, .014 * tam, .017 * tam]), .014)
        B.pon(B.huevo(W, (.058 * tam, .056 * tam, .052 * tam)), .025)
        B.pon(B.huevo(W + Vector((.024, -.026, .012)), (.026 * tam, .026 * tam, .026 * tam)), .014)
        garras = []
        for s in (-1, 1):  # los dos dedos
            k = K + Vector((s * .052 * tam, 0, 0))
            B.pon(B.cordon([W + Vector((s * .020, -.010, -.01)), W.lerp(k, .5) + Vector((s * .010, -.020, .012)), k], [.046 * tam, .044 * tam, .043 * tam], liso=3), .022)
            B.pon(B.huevo(k + Vector((0, -.004, .012)), (.043 * tam, .046 * tam, .043 * tam)), .016)
            B.pon(B.cordon([W + Vector((s * .018, -.040, .010)), k + Vector((0, -.034, .040))], [.013 * tam, .015 * tam]), .012)
            z = K.z
            garras.append([(k + Vector((0, .010, .004)), .038), (k + Vector((s * .004, -.055, -.018)), .041), (k + Vector((s * .010, -.135, -z * .30)), .036), (k + Vector((s * .013, -.185, -z * .64)), .024), (k + Vector((s * .011, -.192, -z + .002)), .002)])
        chico = W.lerp(K, .62) + Vector((.030, .062, -.03))
        B.pon(B.cordon([W + Vector((.016, .030, -.02)), chico], [.034 * tam, .024 * tam]), .02)
        garras.append([(chico + Vector((0, 0, .010)), .019), (chico + Vector((.002, -.010, -.040)), .018), (chico + Vector((.003, .002, -.085)), .002)])
        peso = peso_pata(par)
        loc = lambda p, W=W: (p.x + p.y, p.z)
        modela(c, f'pata{par}', B, 4300, M['pellejo'], peso, loc, espejo=True)
        for g in garras:
            P, R = curva([p for p, _ in g], [r * tam for _, r in g], 3)
            c.tubo('garra', P, R, M['garra'], f'dedos{par}.L', 8, espejo=True, angulo=50)
        pelos = Manojo()  # hilachas que cuelgan del codo y del antebrazo
        for _ in range(30):
            t = d.random()
            p = (S.lerp(E, mezcla(.55, 1, t * 2)) if t < .5 else E.lerp(W, (t - .5) * 1.6)) + Vector((d.uniform(-.03, .03), .035, -.035))
            mechon(pelos, p, Vector((d.uniform(-.2, .2), .35, -1)), Y, d.uniform(.05, .15), d.uniform(.004, .009), peso(p), dobla=.6, tramos=3)
        pelos.cierra(c, 'hilacha', M['crin'], espejo=True)


def peso_pata(par):
    S, E, W, K, G = PARES[par]
    brazo = peso_cadena([S, E, W, K, G], [f'brazo{par}.L', f'antebrazo{par}.L', f'mano{par}.L', f'dedos{par}.L'], .045)

    def fn(p):
        w = brazo(p)
        k = suave(.02, -.16, (p - S).dot((E - S).normalized())) * (p.z > E.z)  # lo que se mete en el tronco se mueve con él
        if k > 0:
            w = {h: v * (1 - k) for h, v in w.items()}
            w['pecho'] = k
        return w
    return fn


def traseras(c, M):
    d = random.Random(12)
    A, R, C, P, D = MUSLO, RODILLA, CORVEJON, TOBILLO, DEDOS
    B = Masa((.00, .46, -.01), (.46, 1.36, 1.42), .0104)
    B.pon(B.cordon([A + Vector((.01, .02, .02)), A.lerp(R, .40) + Vector((.02, .03, 0)), A.lerp(R, .78), R], [.155, .152, .112, .080], liso=4), 0)
    B.pon(B.huevo(A.lerp(R, .35) + Vector((.03, .075, .0)), (.100, .120, .190)), .06)  # la nalga
    B.pon(B.huevo(R + Vector((.002, -.018, .006)), (.062, .060, .066)), .030)
    B.pon(B.cordon([R + Vector((0, .02, .01)), R.lerp(C, .35) + Vector((0, 0, .012)), R.lerp(C, .75), C], [.074, .072, .046, .044], liso=4), .035)
    B.pon(B.huevo(C + Vector((0, .022, .020)), (.044, .050, .050)), .022)  # el corvejón
    B.pon(B.cordon([C, C.lerp(P, .30), C.lerp(P, .75), P], [.052, .047, .048, .060], liso=4), .030)
    for dx in (-.022, .024):
        B.pon(B.cordon([C + Vector((dx, .030, -.01)), C.lerp(P, .5) + Vector((dx, .030, 0)), P + Vector((dx, .034, .05))], [.015, .012, .016]), .014)
        B.pon(B.cordon([R.lerp(C, .2) + Vector((dx, 0, .055)), C + Vector((dx, -.02, .040))], [.017, .013]), .014)
    B.pon(B.huevo(P + Vector((0, -.030, -.035)), (.070, .090, .060)), .035)
    garras = []
    for a, largo, k in ((-34, .105, 1.05), (-8, .135, 1.18), (18, .130, 1.18), (46, .095, 1.0)):
        rumbo = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
        q = lambda f, z: Vector((P.x, P.y - .03, 0)) + rumbo * (.03 + largo * f) + Z * z
        B.pon(B.cordon([q(0, .098), q(.60, .092), q(1, .058)], [.046 * k, .038 * k, .034 * k]), .022)
        B.pon(B.huevo(q(.66, .092), (.040 * k,) * 3), .014)
        garras.append([(q(.92, .066), .028 * k), (q(1.30, .064), .029 * k), (q(1.66, .040), .019 * k), (q(1.84, .002), .002)])

    def peso(p):
        if p.z < .19:
            k = suave(D.y + .04, D.y - .05, p.y)
            return {'dedosC.L': k, 'pieC.L': 1 - k}
        w = peso_cadena([A, R, C, P], ['muslo.L', 'tibia.L', 'tarso.L'], .05)(p)
        k = suave(1.02, 1.24, p.z)
        w = {h: v * (1 - k) for h, v in w.items()}
        w['cadera'] = k
        return w
    modela(c, 'pierna', B, 4600, M['pellejo'], peso, espejo=True)
    for g in garras:
        c.tubo('garra.c', [p for p, _ in g], [r for _, r in g], M['garra'], 'dedosC.L', 7, espejo=True, angulo=50)
    pelos = Manojo()
    for _ in range(46):
        t = d.random()
        eje = A.lerp(R, mezcla(.2, 1, t * 1.6)) if t < .6 else R.lerp(C, (t - .6) * 2.5)
        p = eje + Vector((d.uniform(-.05, .06), .10 if t < .5 else .02, -.05))
        mechon(pelos, p, Vector((d.uniform(-.2, .2), .5, -1)), Y, d.uniform(.05, .13), d.uniform(.004, .010), peso(p), dobla=.7, tramos=3)
    pelos.cierra(c, 'hilacha.c', M['crin'], espejo=True)


def cola(c, M):
    P, R = curva(COLA, [.074, .054, .042, .034, .027, .020, .013, .003], 6)
    P = [Vector(p) for p in P]
    peso = peso_cadena(COLA, ['cadera'] + [f'cola{i}' for i in range(1, 7)], .07)
    base = COLA[0] + Vector((0, -.12, .02))
    c.tubo('cola', [base, *P], [.105, *R], M['pellejo'], lambda p: {'cadera': 1.0} if p.y < 1.0 else peso(p), 10, angulo=80)
    d, pelos = random.Random(13), Manojo()
    for _ in range(34):  # el pelo ralo que escurre de la cola
        i = min(len(P) - 2, int(d.random() ** 1.3 * len(P) * .6))
        p = P[i] - Z * R[i] * .6 + X * d.uniform(-.5, .5) * R[i]
        mechon(pelos, p, Vector((d.uniform(-.2, .2), .8, -.5)), X, d.uniform(.08, .18) * mezcla(1.2, .5, i / len(P)), d.uniform(.004, .007), peso(p), dobla=1.6, tramos=4)
    pelos.cierra(c, 'hilacha.cola', M['crin'])


# ---------- la melena ----------
def guedeja(pelos, bulto, p, va, largo, ancho, aparta, pesos, d, tramos_=9, pesa=.34):
    """Mecha de pelo mojado que resbala sobre el cuerpo y luego cuelga. bulto es la masa sobre la que cae."""
    pts, nor, dd, paso = [Vector(p)], [], Vector(va).normalized(), largo / tramos_
    empuja = Vector((d.uniform(-.10, .10), d.uniform(-.10, .10), 0))
    for i in range(tramos_ + 1):
        q = pts[-1]
        e = .02
        g = Vector([mide(bulto, q + a * e) - mide(bulto, q - a * e) for a in (X, Y, Z)])
        g = g.normalized() if g.length > 1e-6 else Z
        nor.append(g)
        if i == tramos_:
            break
        s = q + dd * paso
        hunde = aparta * mezcla(1, .55, i / tramos_) - mide(bulto, s)
        if hunde > 0:
            s += g * hunde
        dd = ((s - q).normalized() + Vector((0, 0, -pesa)) + empuja * .5).normalized()
        pts.append(s)
    base = len(pelos.V)
    for i, q in enumerate(pts):
        t = (pts[min(i + 1, tramos_)] - pts[max(i - 1, 0)]).normalized()
        lat = t.cross(nor[i])
        lat = lat.normalized() if lat.length > .05 else X
        n = lat.cross(t)
        v = i / tramos_
        w = ancho * (mezcla(.55, 1, suave(0, .22, v)) * (1 - suave(.35, 1.0, v) * .90))
        W = pesos(q, v)
        for a, b in ((-1, -.30), (0, .60), (1, -.30)):
            pelos.V.append(q + lat * a * w + n * b * w)
            pelos.W.append(W)
    for i in range(tramos_):
        for a in range(3):
            b = (a + 1) % 3
            pelos.F.append((base + i * 3 + a, base + i * 3 + b, base + i * 3 + 3 + b, base + i * 3 + 3 + a))
            pelos.L.append([(a * ancho, i * paso), (a * ancho + ancho, i * paso), (a * ancho + ancho, (i + 1) * paso), (a * ancho, (i + 1) * paso)])


def melena(c, M, d):
    """Nace en una raya por todo el lomo, de la placa a la cintura, y cae a los dos lados. Deja ver el hombro y las costillas."""
    bulto = formas(Masa((-.60, -1.30, .30), (.60, 1.30, 1.98), .03))
    bulto.pon(bulto.cordon([cara(0, -.44, -.13), cara(0, -.14, -.10), cara(0, .20, -.10)], [.13, .22, .15]), .04)
    for par in 'AB':
        S, E = PARES[par][:2]
        for s in (-1, 1):
            bulto.pon(bulto.cordon([volteado(S, s) + Vector((-s * .07, .02, .10)), volteado(S.lerp(E, .4), s), volteado(E, s)], [.150, .105, .045]), .05)
    pelos = Manojo()

    def pesos(q, v):
        W = dict(peso_tronco(q))
        k = suave(.30, .95, v) * suave(.02, .10, mide(bulto, q)) * suave(.05, -.15, q.y)
        if k > 0:
            W = {h: w * (1 - k) for h, w in W.items()}
            j = suave(-.62, -.34, q.y)
            l = 'L' if q.x > 0 else 'R'
            W[f'crin0.{l}'], W[f'crin1.{l}'] = k * (1 - j), k * j
        return W
    cresta = lambda y: asienta(bulto, Vector((0, y, tramos(y, [(-.74, 1.08), (-.50, 1.22), (-.20, 1.36), (.10, 1.36), (.40, 1.20)]))), Vector((0, y, 2.1)))
    # Por los costados del cuello y del lomo, por debajo de las que nacen de la raya
    for capa, (sube, n) in enumerate(((.62, 180), (.34, 210), (.05, 300))):
        for i in range(n):
            s = 1 if i % 2 else -1
            y = mezcla(-.74, .36, ((i // 2) + d.random()) / (n / 2))
            if capa == 0 and y > -.05:
                continue
            o = cresta(y)
            centro = Vector((0, o.y, o.z - .26))
            g = math.radians(sube * 90 + d.uniform(-6, 6))
            p = asienta(bulto, centro, centro + Vector((s * math.sin(g), 0, math.cos(g))) * .7) if capa < 2 else o + X * s * d.uniform(-.015, .03)
            atras = tramos(y, [(-.74, -.55), (-.50, -.20), (-.15, .10), (.05, .60), (.36, 1.50)])
            va = Vector((s * d.uniform(.8, 1.1), atras + d.uniform(-.20, .20), d.uniform(.02, .26) if capa == 2 else -.4))
            largo = tramos(y, [(-.74, .62), (-.55, .92), (-.35, 1.02), (-.10, .84), (.12, .58), (.36, .32)]) * d.uniform(.62, 1.10) * (.85, .92, 1.10)[capa]
            if capa < 2 and -.24 < y < .14:
                largo *= .50  # sobre el hombro se abre y deja ver la piel
            if capa == 2 and -.18 < y < .10:
                largo *= .66
            guedeja(pelos, bulto, p, va, largo, mezcla(.0055, .019, d.random() ** 1.5) * (1.15 if capa == 2 else 1), (.006, .014, .024)[capa] + d.uniform(0, .012), pesos, d, 9, pesa=d.uniform(.42, .75))
    for i in range(110):  # las que se acuestan sobre la raya, peinadas hacia atrás
        y = mezcla(-.74, .40, (i + d.random()) / 110)
        o = cresta(y)
        guedeja(pelos, bulto, o + X * d.uniform(-.045, .045), Vector((d.uniform(-.8, .8), tramos(y, [(-.74, .3), (-.30, .8), (.4, 1.3)]), d.uniform(.10, .42))), d.uniform(.18, .34), mezcla(.006, .017, d.random() ** 1.4), .022 + d.uniform(0, .02), pesos, d, 6, pesa=.38)
    for i in range(54):  # el nacimiento: enmarca lo alto de la placa y la pierde en el pelo
        a = mezcla(-1, 1, (i + d.random()) / 54)
        f = -.37 + .13 * abs(a) + d.uniform(-.06, .02)
        x = a * float(np.interp(f, *ANCHO)) * .98
        p = cara(x, f - .05, float(techo(np.array(x), np.array(f - .05))) + .006)
        guedeja(pelos, bulto, p, FRENTE * .75 + X * a * 1.1 + ALTO * .16, d.uniform(.12, .26) * mezcla(.6, 2.0, abs(a) ** 2), d.uniform(.009, .017), .02, lambda q, v: {'cabeza': 1.0}, d, 7, pesa=.30)
    for i in range(30):  # la grupa: un penacho corto
        y = mezcla(.62, 1.06, (i + d.random()) / 30)
        o = asienta(bulto, Vector((0, y, 1.18)), Vector((0, y, 1.9)))
        guedeja(pelos, bulto, o + X * d.uniform(-.04, .04), Vector((d.uniform(-.5, .5), 1.2, .55)), d.uniform(.12, .24), d.uniform(.007, .013), .02, lambda q, v: peso_tronco(q), d, 5, pesa=.25)
    for i in range(46):  # panza y pecho: hilachas que cuelgan
        s, y = d.choice((-1, 1)), d.uniform(-.55, .36)
        p = asienta(bulto, Vector((0, y, 1.1)), Vector((s * d.uniform(0, .28), y, .3)))
        guedeja(pelos, bulto, p, Vector((s * .1, .1, -1)), d.uniform(.08, .24) * (1.5 if y < -.2 else .8), d.uniform(.006, .012), .004, pesos, d, 5, pesa=.5)
    pelos.cierra(c, 'melena', M['crin'])


def surcador(c, M):
    d = random.Random(28)
    cabeza(c, M)
    hebras(c, M, d)
    cuerpo(c, M)
    delanteras(c, M)
    traseras(c, M)
    cola(c, M)
    melena(c, M, d)


# ---------- esqueleto y posturas ----------
QUIJADA = cara(0, -.20, -.20)


def huesos():
    H = [('cadera', CADERA, CINTURA, None), ('cintura', CINTURA, LOMO, 'cadera'), ('pecho', LOMO, CUELLO, 'cintura'), ('cuello', CUELLO, NUCA, 'pecho'), ('nuca', NUCA, CRANEO, 'cuello'), ('cabeza', CRANEO, CRANEO + FRENTE * .5, 'nuca'), ('mandibula', QUIJADA, QUIJADA + FRENTE * .4, 'cabeza')]
    for k, x in enumerate(HEBRAS):
        o = cara(x, .30, -.262)
        H += [(f'hebra{k}', o, Vector((o.x, o.y - .06, o.z * .5)), 'mandibula'), (f'cabo{k}', Vector((o.x, o.y - .06, o.z * .5)), Vector((o.x, o.y - .16, 0)), f'hebra{k}')]
    for i in range(1, 7):
        H.append((f'cola{i}', COLA[i], COLA[i + 1], f'cola{i - 1}' if i > 1 else 'cadera'))
    for l, s in LADOS:
        v = lambda p: volteado(p, s)
        for par, (S, E, W, K, G) in PARES.items():
            H += [(f'brazo{par}.{l}', v(S), v(E), 'pecho'), (f'antebrazo{par}.{l}', v(E), v(W), f'brazo{par}.{l}'), (f'mano{par}.{l}', v(W), v(K), f'antebrazo{par}.{l}'), (f'dedos{par}.{l}', v(K), v(G), f'mano{par}.{l}')]
        H += [(f'muslo.{l}', v(MUSLO), v(RODILLA), 'cadera'), (f'tibia.{l}', v(RODILLA), v(CORVEJON), f'muslo.{l}'), (f'tarso.{l}', v(CORVEJON), v(TOBILLO), f'tibia.{l}'), (f'pieC.{l}', v(TOBILLO), v(DEDOS), f'tarso.{l}'), (f'dedosC.{l}', v(DEDOS), v(DEDOS) + Vector((0, -.15, -.03)), f'pieC.{l}')]
        H += [(f'crin{k}.{l}', v(o), v(o) - Z * .4, padre) for (k, o), padre in zip(CRIN.items(), ('nuca', 'cuello'))]
    return H


CENTRO = Vector((0, .30, 1.10))


def dobla(a, b, c):
    """Hacia dónde dobla una pata en su postura de modelado."""
    u = (c - a).normalized()
    n = b - a
    return n - u * n.dot(u)


def pose(p):
    M, t = {}, p['t'] * TAU
    B = T_(p['cuerpo']) @ giro(Z, p['yaw'], CENTRO) @ giro(X, p['inclina'], CENTRO) @ giro(Y, p['ladea'], CENTRO)
    M['cintura'] = B
    M['pecho'] = B @ giro(Z, p['gira'], LOMO) @ giro(X, p['arquea'] + p['respira'] * .5, LOMO)
    M['cadera'] = B @ giro(Z, -p['gira'], CINTURA) @ giro(X, -p['arquea'], CINTURA)
    M['cuello'] = M['pecho'] @ giro(Z, p['mira'] * .35, CUELLO) @ giro(X, p['cuello'], CUELLO)
    M['nuca'] = M['cuello'] @ giro(Z, p['mira'] * .35, NUCA) @ giro(X, p['nuca'], NUCA)
    base = M['nuca'] @ giro(Z, p['mira'] * .30, CRANEO) @ giro(FRENTE, p['tuerce'], CRANEO)
    # Con posa = 1, agacha o levanta la cabeza lo justo para que los colmillos toquen el suelo
    def cae(g):
        Q = base @ giro(X, g, CRANEO)
        return min((Q @ volteado(COLMILLO[-1], s)).z for _, s in LADOS)
    g = p['cabeza']
    if p['posa'] > 0:
        a, b = -45.0, 40.0
        for _ in range(18):
            medio = (a + b) / 2
            a, b = (medio, b) if cae(medio) > p['hunde'] else (a, medio)
        g = mezcla(g, a, p['posa'])
    M['cabeza'] = base @ giro(X, g, CRANEO)
    M['mandibula'] = M['cabeza'] @ giro(X, p['boca'], QUIJADA)
    # Los filamentos: la raíz sigue a la boca; la punta busca el suelo y tiembla
    Rc = M['mandibula'].to_quaternion()
    f = Rc @ Vector((0, -1, 0))
    libre = Quaternion(Z, math.atan2(f.x, -f.y))
    for k, x in enumerate(HEBRAS):
        o = cara(x, .30, -.262)
        medio = Vector((o.x, o.y - .06, o.z * .5))
        vibra = lambda n, fase: Quaternion(Y, math.radians(p['tienta'] * math.sin(t * n + k * 1.7 + fase))) @ Quaternion(X, math.radians(p['tienta'] * .8 * math.sin(t * (n + 1) + k * 2.3 + fase)))
        R = Rc.slerp(libre, .55) @ vibra(p['pulso'], 0)
        o2 = M['mandibula'] @ o
        M[f'hebra{k}'] = T_(o2) @ R.to_matrix().to_4x4() @ T_(-o)
        R2 = Rc.slerp(libre, .92) @ Quaternion(X, math.radians(-p['tiende'])) @ vibra(p['pulso'], .9)
        M[f'cabo{k}'] = T_(o2 + R @ (medio - o)) @ R2.to_matrix().to_4x4() @ T_(-medio)
    antes = M['cadera']
    for i in range(1, 7):
        lado = p['mece'] * math.sin(t * p['vaiven'] - i * .75) * mezcla(.6, 1.25, i / 6) + p['cola'] * .5
        antes = M[f'cola{i}'] = antes @ giro(Z, lado, COLA[i]) @ giro(X, p['alza'] * mezcla(1, .5, i / 6) + p['mece'] * .3 * math.sin(t * p['vaiven'] - i * .6 + 1), COLA[i])
    for l, s, lado in (('L', 1, 'i'), ('R', -1, 'd')):
        v = lambda q: volteado(q, s)
        for par, (S, E, W, K, G) in PARES.items():
            donde, alza, cierra = p[f'mano{par}_{lado}']
            F, Rx = Vector(donde), Matrix.Rotation(math.radians(alza), 4, 'X') @ Matrix.Rotation(math.radians(p['yaw'] * .6), 4, 'Z')
            M[f'mano{par}.{l}'] = T_(F) @ Rx @ T_(-v(G))
            n = dobla(v(S), v(E), v(W))
            M[f'brazo{par}.{l}'], M[f'antebrazo{par}.{l}'] = dos_huesos(M['pecho'], v(S), v(E), v(W), M[f'mano{par}.{l}'] @ v(W), M['pecho'].to_3x3() @ n, n)
            M[f'dedos{par}.{l}'] = M[f'mano{par}.{l}'] @ giro(X, cierra, v(K))
        donde, puntas, tar = p[f'pie_{lado}']
        F, tar = Vector(donde), math.radians(tar)
        ur = (v(CORVEJON) - v(TOBILLO)).normalized()
        u = Matrix.Rotation(tar, 3, 'X') @ ur
        corva = F + u * (CORVEJON - TOBILLO).length
        n = dobla(v(MUSLO), v(RODILLA), v(CORVEJON))
        M[f'muslo.{l}'], M[f'tibia.{l}'] = dos_huesos(M['cadera'], v(MUSLO), v(RODILLA), v(CORVEJON), corva, M['cadera'].to_3x3() @ n, n)
        M[f'tarso.{l}'] = T_(F) @ (marco(u, X) @ marco(ur, X).transposed()).to_4x4() @ T_(-v(TOBILLO))
        M[f'pieC.{l}'] = T_(F) @ Matrix.Rotation(math.radians(puntas), 4, 'X') @ T_(-v(TOBILLO))
        M[f'dedosC.{l}'] = M[f'pieC.{l}'] @ giro(X, -puntas * .85 if puntas > 0 and donde[2] < hs.PISO + .2 else 0, v(DEDOS))
        for k, padre in (('0', 'nuca'), ('1', 'cuello')):
            o = v(CRIN[k])
            R = M[padre].to_quaternion().slerp(Quaternion(), .75)
            sopla = p['ondea'] * math.sin(t * p['vaiven'] + (0 if s > 0 else 1.4) + int(k) * .8)
            M[f'crin{k}.{l}'] = T_(M[padre] @ o) @ (R @ Quaternion(Y, math.radians(sopla)) @ Quaternion(X, math.radians(sopla * .8 + p['arrastra']))).to_matrix().to_4x4() @ T_(-o)
    return M


if __name__ == '__main__':
    exportar('surcador', lambda: (lambda M: (M, M.mats))(materiales()), surcador, huesos(), pose, hs.animaciones(), hs.RITMO, detalle={'hueso': 2.6, 'garra': 1.4, 'encia': .6, 'diente': .8}, atras=.25, tiras={'crin': 48})
