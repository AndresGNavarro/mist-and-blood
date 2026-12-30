"""El Farolero, monstruo de la niebla: de lejos parece un peregrino encapuchado que lleva un farol; de cerca, el manto son sus alas.
Uso: npm run heroe -- farolero lo guarda en public/heroes; con laminas dibuja en tmp/farolero las vistas pedidas (frente, lado, espalda, cara, alas, ataque, aerea).
Mira hacia -Y y mide 2.8 metros. Su lámina: referencias/enemigos/El farolero de la niebla.png"""
import math
import os
import random
import sys
from bisect import bisect
from itertools import accumulate
import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, Cuerpo, Mat, azar, mezcla, rango, suave, tramos  # noqa: E402
from esculpir import Manojo, Masa, mechon, modela, pluma  # noqa: E402
import habilidades_farolero as hf  # noqa: E402
from taller import dos_huesos, esqueleto, exportar, giro, marco, poner, vestir  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.abspath(os.path.join(AQUI, '../tmp/farolero'))
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
LADOS = (('L', 1), ('R', -1))


def volteado(p, s):
    return Vector((p[0] * s, p[1], p[2]))


# ---------- medidas ----------
CADERA, CINTURA, NUCA, CRANEO = Vector((0, .12, 1.72)), Vector((0, .06, 1.92)), Vector((0, -.16, 2.42)), Vector((0, -.34, 2.52))
INGLE, RODILLA, CORVA, PIE, DEDOS = Vector((.17, .10, 1.72)), Vector((.25, -.17, 1.28)), Vector((.25, .17, .93)), Vector((.25, 0, .13)), Vector((.25, -.17, .07))
PUNTA = (0, .268, -.530)  # la punta del pico, en medidas de cara()
CARA, GACHA, TAM = Vector((0, -.50, 2.49)), math.radians(26), 1.26  # centro del cráneo, cuánto agacha la cabeza y su tamaño
FRENTE, ALTO = Vector((0, -math.cos(GACHA), -math.sin(GACHA))), Vector((0, -math.sin(GACHA), math.cos(GACHA)))
QUIJADA = CARA + (FRENTE * .05 - ALTO * .13) * TAM
ANTENA = [CARA + (FRENTE * .13 + ALTO * .175) * TAM, *(Vector(p) for p in ((.030, -.89, 2.765), (.095, -1.09, 2.760), (.185, -1.24, 2.57), (.240, -1.29, 2.25), (.255, -1.30, 1.84)))]
CUELGA = (0, .12, .35, .72, .96)  # qué tanto obedece cada tramo a su propio peso y no a la cabeza
ALA_R = [Vector(p) for p in ((.24, .12, 2.44), (.36, .34, 2.04), (.40, -.08, 2.24), (.34, -.24, 2.08))]  # hombro, codo, muñeca y punta, plegada
ALA_A = [Vector(p) for p in ((.24, .12, 2.44), (.58, .28, 2.72), (.96, .10, 2.95), (1.19, .06, 3.00))]  # y abierta


def cara(x, f, u):
    """Punto de la cabeza: a su izquierda, hacia el frente y hacia arriba de su centro."""
    return CARA + (X * x + FRENTE * f + ALTO * u) * TAM


# ---------- el manto: las alas plegadas ----------
COLUMNAS, DESDE, HASTA = 19, 47, 173  # plumas maestras por ala y grados que cubre cada una; 0 es el frente
CAPA = [(2.64, .13, .14, .03), (2.57, .29, .27, .02), (2.42, .43, .40, .04), (2.15, .52, .49, .07), (1.75, .55, .54, .10), (1.25, .56, .60, .14), (.75, .56, .68, .18), (.25, .55, .76, .22), (0, .54, .80, .24)]
ARRANCA = .36  # metros desde el cuello donde nacen las plumas que se abren; las de más arriba son la esclavina
_vias = {}


def via(g):
    """La línea que baja del cuello a la orilla en ese ángulo, con la distancia recorrida en cada punto."""
    clave = round(g, 4)
    if clave not in _vias:
        n, pts = len(CAPA) - 1, []
        for i in rango(0, n, 96):
            a = min(int(i), n - 1)
            P = [CAPA[max(a - 1, 0)], CAPA[a], CAPA[a + 1], CAPA[min(a + 2, n)]]
            t = i - a
            z, rx, ry, y = (.5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t ** 3) for q in zip(*P))
            pts.append(Vector((math.sin(g) * rx, y - math.cos(g) * ry, z)))
        largo = [0.0]
        for a, b in zip(pts, pts[1:]):
            largo.append(largo[-1] + (b - a).length)
        _vias[clave] = pts, largo
    return _vias[clave]


def punto(g, s):
    pts, largo = via(g)
    i = max(0, min(len(pts) - 2, next((k for k, x in enumerate(largo) if x > s), len(pts)) - 1))
    return pts[i].lerp(pts[i + 1], (s - largo[i]) / (largo[i + 1] - largo[i]))


def marcha(g, s):
    """Centro, normal de afuera y rumbo hacia abajo del manto en ese lugar."""
    p, d = punto(g, s), (punto(g, s + .03) - punto(g, s - .03)).normalized()
    t = punto(g + .03, s) - punto(g - .03, s)
    n = t.cross(d).normalized()
    if n.dot(Vector((math.sin(g), -math.cos(g), 0))) < 0:
        n = -n
    return p, n, d


def orilla(g):
    """Metros del cuello al borde de abajo: corto al frente y casi hasta el suelo por detrás."""
    z = tramos(math.degrees(g), [(DESDE, 1.20), (70, .92), (110, .52), (150, .20), (180, .13)])
    pts, largo = via(g)
    return next(l for p, l in zip(pts, largo) if p.z <= z)


ANGULOS = [math.radians(mezcla(DESDE, HASTA, i / (COLUMNAS - 1))) for i in range(COLUMNAS)]


class Maestra:
    """Una columna de plumas: dónde nace, dónde se dobla y hacia dónde apunta, plegada y abierta."""

    def __init__(self, i):
        g = ANGULOS[i]
        self.u, self.fin = 1 - i / (COLUMNAS - 1), orilla(g)
        self.doblez = mezcla(ARRANCA, self.fin, .46)
        self.o, self.codo, self.punta = punto(g, ARRANCA), punto(g, self.doblez), punto(g, self.fin)
        n = marcha(g, mezcla(ARRANCA, self.doblez, .5))[1]
        d = (self.codo - self.o).normalized()
        self.lat = n.cross(d).normalized()
        a = math.radians(mezcla(6, 116, self.u ** 1.15))
        da = Vector((math.sin(a), .16, -math.cos(a))).normalized()
        na = Vector((.10 * self.u, 1, .12)).normalized()
        q = (marco(da, na.cross(da)) @ marco(d, n.cross(d)).transposed()).to_quaternion()
        self.eje, self.giro = (q if q.w > 0 else -q).to_axis_angle()


MAESTRAS = [Maestra(i) for i in range(COLUMNAS)]


# ---------- materiales ----------
def materiales():
    M = m.Muestrario()
    hueso(M)
    pata(M)
    plumaje(M, 'pluma', (.022, .026, .020), (.085, .090, .064), (.30, .265, .185))
    plumaje(M, 'enves', (.012, .010, .012), (.045, .038, .038), (.140, .112, .092))
    pelaje(M)
    tallo(M)
    m.liso(M, 'vena', (.030, .014, .008), (.105, .052, .026), .55, alto=.001)
    m.liso(M, 'garra', (.006, .005, .006), (.030, .026, .026), .28, alto=.001)
    m.liso(M, 'boca', (.050, .010, .010), (.130, .030, .028), .4)
    m.luz(M, (1.0, .50, .13), 3.0)
    return M


def hueso(M):
    """Hueso viejo, cruzado de grietas."""
    n = Mat('hueso')
    manchas = n.ruido(n.pos, 13, 7, .65)
    torcida = n.nodo('ShaderNodeVectorMath', {0: n.pos, 1: n.escala(n.nodo('ShaderNodeTexNoise', {'Vector': n.pos, 'Scale': 9.0}, sale=1), (.07, .07, .07))}, operation='ADD')
    red = lambda k: n.nodo('ShaderNodeTexVoronoi', {'Vector': n.escala(torcida, (1, .8, .42)), 'Scale': k}, feature='DISTANCE_TO_EDGE')
    suelta = n.ruido(n.pos, 8, 4, .6)
    grieta = n.mat('MAXIMUM', n.mat('MULTIPLY', n.rampa(red(11.0), .044, .015), n.rampa(suelta, .44, .54)), n.mat('MULTIPLY', n.rampa(red(24.0), .048, .016), n.mat('MULTIPLY', n.rampa(suelta, .58, .46), .75)))
    c = n.color((.130, .098, .072), (.370, .300, .215), n.rampa(manchas, .32, .68))
    c = n.color(c, (.56, .48, .36), n.mat('MULTIPLY', n.orilla(.012), .7))
    c = n.color(c, (.020, .013, .010), n.mat('MULTIPLY', grieta, .9))
    c = n.color(c, (.012, .009, .009), n.mat('MULTIPLY', n.hueco(.09), .85))
    c = n.color(c, (.008, .005, .006), n.mat('MULTIPLY', n.rampa(n.hueco(.13), .55, .95), .9))  # la sombra bajo los arcos
    M.agrega('hueso', n, c, .62, 0.0, n.mat('SUBTRACT', n.mat('MULTIPLY', manchas, .5), grieta), .004)


def pata(M):
    """Piel de ave: escudos que rodean la pierna y los dedos. loc.y es la distancia al tobillo."""
    n = Mat('pata')
    u, v, _ = n.ejes(n.loc)
    manchas, grano = n.ruido(n.pos, 12, 7, .65), n.ruido(n.pos, 90, 5, .65)
    onda = n.mat('ADD', v, n.mat('ADD', n.mat('MULTIPLY', manchas, .030), n.mat('MULTIPLY', n.mat('SINE', n.mat('MULTIPLY', u, 40.0)), .004)))
    anillo = n.mat('FRACT', n.mat('DIVIDE', onda, .032))
    surco = n.mat('MAXIMUM', n.rampa(anillo, .16, .0), n.rampa(anillo, .92, 1.0))
    c = n.color((.052, .032, .024), (.190, .122, .088), n.rampa(manchas, .30, .70))
    c = n.color(c, (.36, .26, .185), n.mat('MULTIPLY', n.rampa(anillo, .30, .62), n.mat('MULTIPLY', n.rampa(grano, .35, .65), .55)))
    c = n.color(c, (.44, .33, .24), n.mat('MULTIPLY', n.orilla(.010), .5))
    surco = n.mat('MULTIPLY', surco, n.rampa(n.mat('ADD', v, n.mat('MULTIPLY', manchas, .35)), .36, .72, 1.0, .16))
    c = n.color(c, (.014, .009, .008), n.mat('MULTIPLY', surco, .8))
    c = n.color(c, (.012, .008, .008), n.mat('MULTIPLY', n.hueco(.05), .7))
    M.agrega('pata', n, c, n.rampa(grano, .3, .7, .35, .6), 0.0, n.mat('SUBTRACT', n.mat('MULTIPLY', grano, .3), surco), .005)


def plumaje(M, nombre, oscuro, medio, filo):
    """Pluma mojada: caña clara, barbas en diagonal y la orilla gastada. loc = (de -1 a 1 a lo ancho, de 0 a 1 a lo largo)."""
    n = Mat(nombre)
    u, v, _ = n.ejes(n.loc)
    cual = n.mat('FLOOR', n.mat('DIVIDE', n.mat('ADD', u, 2.0), 4.0))  # cada pluma lleva su número, de cuatro en cuatro
    u = n.mat('SUBTRACT', u, n.mat('MULTIPLY', cual, 4.0))
    au, suyo = n.mat('ABSOLUTE', u), n.nodo('ShaderNodeTexWhiteNoise', {'W': cual}, noise_dimensions='1D')
    manchas, suelto = n.ruido(n.pos, 5.5, 5, .6), n.ruido(n.pos, 60, 4, .7)
    junta = n.t.nodes.new('ShaderNodeCombineXYZ')
    n.pon(junta.inputs[0], n.mat('SUBTRACT', n.mat('MULTIPLY', v, 46.0), n.mat('MULTIPLY', au, 9.0)))
    n.pon(junta.inputs[1], n.mat('MULTIPLY', u, 1.6))
    n.pon(junta.inputs[2], n.mat('MULTIPLY', cual, 7.3))
    barbas = n.rampa(n.ruido(junta.outputs[0], 1.0, 3, .55), .50, .66, -1.0, 1.0)
    cana = n.rampa(au, .075, .030)
    junto = n.mat('MULTIPLY', n.rampa(au, .22, .09), n.mat('SUBTRACT', 1.0, cana))
    c = n.color(oscuro, medio, n.rampa(n.mat('ADD', n.mat('ADD', n.mat('MULTIPLY', manchas, .45), n.mat('MULTIPLY', suyo, .45)), n.mat('MULTIPLY', v, .40)), .28, .95))
    gasto = n.mat('MULTIPLY', n.mat('MAXIMUM', n.rampa(au, .52, 1.0), n.rampa(v, .62, 1.0)), n.rampa(suelto, .30, .62))
    c = n.color(c, filo, n.mat('MULTIPLY', gasto, .85))
    c = n.color(c, tuple(x * .35 for x in oscuro), n.mat('MULTIPLY', n.rampa(barbas, .0, 1.0), .70))
    c = n.color(c, tuple(x * .30 for x in oscuro), n.mat('MULTIPLY', junto, .75))
    c = n.color(c, filo, n.mat('MULTIPLY', cana, .8))
    c = n.color(c, tuple(x * .25 for x in oscuro), n.mat('MULTIPLY', n.hueco(.09), .8))
    M.agrega(nombre, n, c, n.rampa(suelto, .3, .7, .42, .70), 0.0, n.mat('ADD', n.mat('MULTIPLY', cana, 1.4), n.mat('MULTIPLY', barbas, -.35)), .003, bisel=0)


def pelaje(M):
    n = Mat('pelo')
    u, v, _ = n.ejes(n.loc)
    hebras, manchas = n.ruido(n.escala(n.loc, (240, 11, 1)), 1.0, 4, .6, .5), n.ruido(n.pos, 6, 5, .6)
    c = n.color((.050, .044, .040), (.215, .192, .165), n.rampa(n.mat('ADD', n.mat('MULTIPLY', hebras, .55), n.mat('MULTIPLY', manchas, .45)), .36, .62))
    c = n.color(c, (.46, .42, .36), n.mat('MULTIPLY', n.rampa(v, .05, .22), n.rampa(hebras, .48, .70)))
    c = n.color(c, (.012, .010, .011), n.mat('MULTIPLY', n.hueco(.08), .85))
    M.agrega('pelo', n, c, .82, 0.0, hebras, .004, bisel=0)


def tallo(M):
    """La antena: anillos como de lombriz."""
    n = Mat('tallo')
    _, v, _ = n.ejes(n.loc)
    manchas = n.ruido(n.pos, 16, 6, .6)
    anillo = n.mat('SINE', n.mat('ADD', n.mat('MULTIPLY', v, TAU / .021), n.mat('MULTIPLY', manchas, 3.0)))
    c = n.color((.060, .028, .020), (.270, .160, .108), n.rampa(n.mat('ADD', n.mat('MULTIPLY', anillo, .28), manchas), .25, .75))
    c = n.color(c, (.47, .34, .24), n.mat('MULTIPLY', n.rampa(anillo, .55, 1.0), .5))
    M.agrega('tallo', n, n.color(c, (.018, .008, .007), n.mat('MULTIPLY', n.rampa(anillo, -.55, -1.0), .8)), .45, 0.0, anillo, .003, bisel=0)


# ---------- pesos ----------
def peso_tronco(p):
    """De la cadera a la cabeza."""
    s = (p - NUCA).dot(CRANEO - NUCA) / (CRANEO - NUCA).length_squared
    alto = suave(2.12, 2.36, p.z)
    cabeza, cuello = suave(.55, 1.35, s) * alto, suave(-.75, .35, s) * alto
    pecho = suave(1.62, 1.98, p.z)
    return {'cabeza': cabeza, 'cuello': cuello * (1 - cabeza), 'pecho': pecho * (1 - max(cabeza, cuello)), 'cadera': 1 - max(pecho, cabeza, cuello)}


def peso_pierna(p):
    if p.z < .19 or (p.z < .26 and abs(p.y) > .09):
        d = suave(.13, .24, -p.y)
        return {'dedos.L': d, 'pie.L': 1 - d}
    a, b = suave(RODILLA.z - .05, RODILLA.z + .05, p.z), suave(CORVA.z - .05, CORVA.z + .05, p.z)
    return {'muslo.L': a, 'tibia.L': b * (1 - a), 'tarso.L': 1 - max(a, b)}


def peso_cadena(puntos, huesos, liga=.10):
    """Pesos de algo delgado que sigue una cadena de huesos."""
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
        for i in range(len(huesos) - 1, 0, -1):
            w = suave(largo[i] - liga, largo[i] + liga, s) * queda
            W[huesos[i]] = w
            queda -= w
        W[huesos[0]] = queda
        return W
    return fn


# ---------- piezas ----------
def cabeza(c, M):
    """No tiene ojos ni cuencas. La frente es un escudo que baja en cuña y se abre en dos arcos, como una capucha de hueso; debajo de cada arco asoma el bulto donde nace el pico."""
    G = Matrix((X, FRENTE, ALTO)).transposed()
    H = Masa((-.32, -1.16, 1.56), (.32, -.22, 2.82), .0085)
    huevo, cordon = (lambda p, r: H.huevo(cara(*p), [x * TAM for x in r], G)), (lambda P, r, **k: H.cordon([cara(*p) for p in P], [x * TAM for x in r], **k))
    # El escudo: la frente, que se estrecha en cuña, y los costados que bajan
    H.pon(huevo((0, -.010, .020), (.188, .195, .165)), 0)
    H.pon(cordon([(0, .130, .080), (0, .172, .020), (0, .200, -.045), (0, .212, -.105)], [.085, .058, .029, .011], liso=4), .050)
    for s in (-1, 1):
        H.pon(cordon([(s * .130, .080, .045), (s * .165, .080, -.050), (s * .168, .080, -.140), (s * .156, .068, -.225), (s * .136, .050, -.305)], [.062, .040, .031, .021, .004], liso=4), .045)
    # Los dos arcos se ahuecan de golpe: así la orilla queda como un alero
    for s in (-1, 1):
        H.quita(huevo((s * .095, .170, -.092), (.076, .130, .180)), .010)
        H.pon(cordon([(s * .015, .220, -.110), (s * .034, .212, .005), (s * .086, .180, .080), (s * .143, .130, .050), (s * .174, .106, -.045), (s * .177, .098, -.140), (s * .163, .082, -.230), (s * .138, .058, -.310)], [.008, .013, .016, .016, .015, .014, .011, .003], liso=5), .014)
    # El pico nace abultado bajo los arcos y se va afilando hasta la punta
    for s in (-1, 1):
        H.pon(huevo((s * .060, .116, -.090), (.062, .094, .108)), .022)
    H.pon(cordon([(0, .112, -.115), (0, .172, -.185), (0, .227, -.262), (0, .265, -.345), (0, .283, -.435), PUNTA], [.092, .070, .043, .026, .014, .001], aplasta=(X, .95), liso=6), .040)
    H.pon(cordon([(0, .206, -.055), (0, .236, -.130), (0, .271, -.220), (0, .295, -.320), (0, .299, -.425), (0, .272, -.530)], [.014, .013, .011, .009, .006, .001], liso=5), .022)  # el lomo del pico, que sigue la cuña de la frente
    for s in (-1, 1):  # la cuña de la frente monta sobre el bulto y se pierde en el pico
        H.quita(cordon([(s * .046, .196, .020), (s * .046, .202, -.040), (s * .036, .216, -.090), (s * .024, .236, -.135)], [.012, .012, .007, .001], liso=4), .008)
    for s in (-1, 1):  # la boca es una sola raya: empieza en el bulto y baja por el costado del pico
        raya = [asienta(H, cara(0, f - .055, u + .035), cara(s * x, f, u)) for x, f, u in ((.112, .150, -.080), (.098, .182, -.130), (.075, .210, -.190), (.051, .241, -.255), (.034, .268, -.325), (.021, .286, -.400))]
        H.quita(H.cordon(raya, [x * TAM for x in (.004, .010, .011, .009, .006, .002)], liso=4), .004)
        c.tubo('raya', [cara(0, .150, -.200).lerp(p, .985) for p in raya], [x * TAM for x in (.001, .0055, .0065, .0055, .0035, .001)], M['garra'], 'cabeza', 5)
    H.pon(huevo((0, .128, .168), (.054, .048, .040)), .035)  # de aquí sale la antena
    modela(c, 'craneo', H, 7200, M['hueso'], 'cabeza')
    # La quijada va pegada por detrás: solo se nota cuando abre el pico
    J = Masa((-.14, -1.06, 1.60), (.14, -.44, 2.40), .008)
    J.pon(J.cordon([cara(*p) for p in ((0, .080, -.150), (0, .140, -.205), (0, .194, -.270), (0, .234, -.345), (0, .254, -.420))], [x * TAM for x in (.066, .058, .038, .022, .003)], aplasta=(X, .86), liso=5), 0)
    modela(c, 'quijada', J, 900, M['hueso'], 'mandibula')
    c.tubo('lengua', [cara(*p) for p in ((0, .110, -.150), (0, .165, -.195), (0, .212, -.255), (0, .240, -.320))], [.020, .024, .016, .002], M['boca'], 'mandibula', 6)


def asienta(H, desde, hacia):
    """Dónde sale a la piel la línea que va de un punto a otro."""
    ultimo = desde
    for i in range(120):
        p = desde + (hacia - desde) * (i / 80)
        n = tuple(max(0, min(m - 1, round((p[k] - float(H.lo[k])) / H.paso))) for k, m in enumerate(H.d.shape))
        if H.d[n] > 0:
            return ultimo
        ultimo = p
    return ultimo


def farol(c, M):
    # La antena, por una curva que pasa por sus nudos
    P = [ANTENA[0] * 2 - ANTENA[1]] + ANTENA + [ANTENA[-1] * 2 - ANTENA[-2]]
    pts = [P[i] * .5 * (-t ** 3 + 2 * t * t - t) + P[i + 1] * .5 * (3 * t ** 3 - 5 * t * t + 2) + P[i + 2] * .5 * (-3 * t ** 3 + 4 * t * t + t) + P[i + 3] * .5 * (t ** 3 - t * t) for i in range(len(P) - 3) for t in rango(0, 1, 15)[:-1]] + [ANTENA[-1]]
    n = len(pts) - 1
    grueso = [tramos(i / n, [(0, .058), (.030, .046), (.065, .030), (.35, .0205), (.80, .0135), (1, .022)]) * (1 + (.045 if i % 2 else -.03)) for i in range(n + 1)]
    pesos = peso_cadena(ANTENA, [f'antena{i}' for i in range(5)])
    c.tubo('antena', pts, grueso, M['tallo'], pesos, 9, angulo=80)
    # El bulbo: una brasa blanda dentro de una red de venas
    o = ANTENA[-1]
    perfil = [(.002, .015), (.028, .0), (.046, -.035), (.068, -.090), (.086, -.150), (.096, -.205), (.092, -.255), (.068, -.302), (.032, -.335), (.002, -.350)]
    radio = lambda h: tramos(-h, [(-b, a) for a, b in perfil])
    c.torno('brasa', [(a * .93, b) for a, b in perfil], o, Z, M['luz'], 'farol', 20)
    d = random.Random(5)
    V = 7
    cruces = []
    for k in range(V):
        g0, linea_ = k / V * TAU, []
        for j, h in enumerate(rango(.0, -.342, 11)):
            g = g0 + .16 * math.sin(j * 1.9 + k * 2.3) * suave(0, .12, -h) * suave(-.33, -.24, h)
            linea_.append(o + Vector((math.cos(g) * radio(h) * 1.01, math.sin(g) * radio(h) * 1.01, h)))
        cruces.append(linea_)
        c.tubo('vena', linea_, [mezcla(.0105, .0052, i / 11) for i in range(12)], M['vena'], 'farol', 5)
    for k in range(V):
        for a, b in ((2 + k % 2, 4), (5 + k % 2, 6 + k % 3), (8, 7 + k % 2)):
            p, q = cruces[k][a], cruces[(k + 1) % V][b]
            medio = (p + q) / 2 + Vector((0, 0, d.uniform(-.014, .014)))
            h = medio.z - o.z
            medio = o + (Vector((medio.x - o.x, medio.y - o.y, 0)).normalized() * radio(h) * 1.01) + Vector((0, 0, h))
            c.tubo('vena.c', [p, medio, q], [.0050, .0036, .0046], M['vena'], 'farol', 4)
    for k in range(6):  # los dedos con que la antena agarra el bulbo
        g = k / 6 * TAU + .3
        lado = Vector((math.cos(g), math.sin(g), 0))
        largo = d.uniform(.075, .125)
        c.tubo('sepalo', [o + Z * .045 + lado * .014, o + Z * .010 + lado * .036, o - Z * largo * .5 + lado * (radio(-largo * .5) + .006), o - Z * largo + lado * (radio(-largo) + .003)], [.014, .015, .011, .001], M['tallo'], 'farol', 5)
    c.tubo('gota', [o - Z * .336, o - Z * .356, o - Z * .384, o - Z * .404], [.016, .011, .006, .001], M['vena'], 'farol', 6)


def pierna(c, M, d):
    L = Masa((.02, -.62, -.02), (.60, .36, 1.92), .0105)

    L.pon(L.cordon([INGLE + Vector((0, 0, .06)), INGLE.lerp(RODILLA, .45), RODILLA], [.125, .078, .046]), 0)
    L.pon(L.cordon([RODILLA, RODILLA.lerp(CORVA, .5), CORVA], [.045, .036, .044]), .03)
    L.pon(L.cordon([CORVA, CORVA.lerp(PIE, .35), CORVA.lerp(PIE, .75), PIE], [.044, .034, .033, .050]), .03)
    L.pon(L.huevo(RODILLA + Vector((0, -.012, .005)), (.062, .066, .078)), .035)
    L.pon(L.huevo(RODILLA + Vector((.030, -.030, .020)), (.032, .036, .038)), .020)
    L.pon(L.huevo(CORVA + Vector((0, .016, 0)), (.058, .064, .074)), .035)
    L.pon(L.huevo(CORVA + Vector((-.024, .034, .026)), (.030, .034, .036)), .020)
    for dx in (-.020, .020):  # tendones
        L.pon(L.cordon([CORVA + Vector((dx, .030, -.03)), CORVA.lerp(PIE, .5) + Vector((dx * .9, .030, 0)), PIE + Vector((dx, .030, .06))], [.015, .012, .016]), .016)
        L.pon(L.cordon([RODILLA + Vector((dx, .030, 0)), CORVA + Vector((dx, -.036, .05))], [.014, .012]), .016)
    L.pon(L.huevo(PIE + Vector((0, -.020, -.035)), (.066, .085, .062)), .04)
    dedos = [(-34, .40, 1.0), (2, .47, 1.08), (36, .41, 1.0), (176, .25, .82)]
    garras = []
    for a, largo, k in dedos:
        rumbo = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
        q = lambda f, z: Vector((PIE.x, PIE.y, 0)) + rumbo * (.02 + largo * f) + Z * z
        L.pon(L.cordon([q(0, .095), q(.30, .082), q(.62, .056), q(.98, .040)], [.044 * k, .031 * k, .027 * k, .021 * k]), .030)
        for f, z, r in ((.33, .088, .041), (.64, .061, .035), (.90, .044, .029)):  # nudillos
            L.pon(L.huevo(q(f, z), (r * k, r * k, r * .92 * k)), .022)
        garras.append([(q(.90, .052), .021 * k), (q(1.06, .066), .020 * k), (q(1.20, .054), .014 * k), (q(1.32, .026), .0075 * k), (q(1.38, .002), .001)])
    loc = lambda p: (math.atan2(p.x - PIE.x, -(p.y - PIE.y) + .3) * .2, (p - PIE).length)
    modela(c, 'pierna', L, 3800, M['pata'], peso_pierna, loc, espejo=True)
    for g in garras:
        adelante = g[0][0].y < 0
        c.tubo('garra', [p for p, _ in g], [r for _, r in g], M['garra'], 'dedos.L' if adelante else 'pie.L', 7, espejo=True)
    pelos = Manojo()  # el muslo va cubierto
    for _ in range(105):
        t, a = d.random() ** .8, d.uniform(0, TAU)
        eje = INGLE.lerp(RODILLA, mezcla(-.05, .78, t))
        n = Vector((math.cos(a), math.sin(a) * .85, .35 * math.sin(a))).normalized()
        mechon(pelos, eje + n * mezcla(.112, .058, t), Vector((0, -.32, -1)) + n * .38, n, d.uniform(.12, .20) * mezcla(1.1, .8, t), d.uniform(.016, .026), {'muslo.L': 1.0} if t > .22 else {'muslo.L': .6, 'cadera': .4}, tramos=3)
    pelos.cierra(c, 'pelo.muslo', M['pelo'], espejo=True)


def cuerpo(c, M, d):
    """Tronco encorvado y, encima, el pelo: una capucha alrededor de la cara y un pecho greñudo."""
    T = Masa((-.56, -.84, 1.44), (.56, .62, 2.92), .016)
    inclinado = Matrix.Rotation(math.radians(20), 3, 'X')
    T.pon(T.huevo((0, .07, 2.05), (.37, .37, .50), inclinado), 0)
    T.pon(T.huevo((0, .02, 2.34), (.37, .33, .25)), .10)
    T.pon(T.huevo((0, -.26, 2.28), (.245, .245, .32)), .12)
    T.pon(T.huevo(cara(0, -.115, .010), (.262, .250, .265)), .10)
    T.pon(T.huevo((0, .12, 1.72), (.28, .24, .20)), .10)
    T.pon(T.huevo((0, .02, 2.52), (.25, .25, .15)), .08)  # el lomo tapa la boca del manto, que se ve desde arriba
    ob = modela(c, 'tronco', T, 1800, M['pelo'], peso_tronco)
    caras_ = [(p.center.copy(), p.normal.copy(), p.area) for p in ob.data.polygons]
    hasta_ = list(accumulate(a for *_, a in caras_))
    puntos, pelos, eje = [], Manojo(), (CRANEO - NUCA)
    for _ in range(14000):
        p, n, _ = caras_[min(bisect(hasta_, d.random() * hasta_[-1]), len(caras_) - 1)]
        g = abs(math.degrees(math.atan2(p.x, -(p.y - .05))))
        arriba = suave(.10, .75, (p - NUCA).dot(eje) / eje.length_squared) * suave(2.2, 2.4, p.z)  # 1 en la cabeza
        f = (p - CARA).dot(FRENTE)
        tapado = g > 58 and p.z < 2.42 and p.y > -.22  # va bajo el manto: solo se ve con las alas abiertas
        if tapado and (g > 125 or p.z > 2.3) or p.z < 1.62 or f > .02 and (p - CARA).dot(ALTO) > -.13 and (p - CARA - FRENTE * f).length < .262:  # la cola o la cara
            continue
        if any((p - o).length < (.068 if tapado else mezcla(.046, .036, arriba)) for o in puntos):
            continue
        puntos.append(p)
        radial = p - CARA
        radial = (radial - FRENTE * radial.dot(FRENTE)).normalized()
        peina = (radial * .30 - FRENTE * .80 - Z * .55) * arriba + Vector((-p.x * .5, -.10, -1)) * (1 - arriba)
        va = (peina - n * peina.dot(n)).normalized() + n * mezcla(.36, .22, arriba)
        largo = mezcla(d.uniform(.20, .36), d.uniform(.13, .23), arriba)
        mechon(pelos, p, va, n, largo, d.uniform(.012, .023), peso_tronco(p), dobla=mezcla(1.0, .75, arriba), tramos=4 if arriba < .5 else 3)
    for vuelta, (radio, atras, largo) in enumerate(((.225, .020, .17), (.250, -.035, .22), (.268, -.100, .25)), 1):  # la orilla de la capucha
        for i in range(46):
            a = (i + vuelta * .37) / 46 * TAU + d.uniform(-.05, .05)
            hacia, abajo = X * math.cos(a) + ALTO * math.sin(a), max(0, -math.sin(a))
            p = CARA + hacia * radio * (1 + .06 * d.random()) + FRENTE * (atras - .040 * abajo) - ALTO * .01
            corona = max(0, math.sin(a)) ** 1.5
            va = hacia * mezcla(.42, .55, corona) + FRENTE * mezcla(.16, -.75, corona) - Z * mezcla(.85, .10, corona)
            mechon(pelos, p, va, hacia.lerp(FRENTE, .5), largo * d.uniform(.75, 1.3) * mezcla(1 + .6 * abajo, .72, corona), d.uniform(.012, .021), {'cabeza': 1.0}, dobla=mezcla(.8, .35, corona), tramos=3 if corona > .3 else 4)
    centro, radios = cara(0, -.010, .020), (.188 * TAM, .195 * TAM, .165 * TAM)  # los del escudo de la frente
    for fila, (alto, n) in enumerate(((57, 36), (66, 40), (76, 44))):  # el nacimiento del pelo: sale del hueso y se peina hacia atrás
        for i in range(n):
            a, b = math.radians(mezcla(-22, 202, (i + d.random()) / n)), math.radians(alto + d.uniform(-5, 5))
            e = Vector((math.cos(a) * math.sin(b), math.cos(b), math.sin(a) * math.sin(b)))
            e *= 1 / math.sqrt(sum((q / r) ** 2 for q, r in zip(e, radios)))
            nor = Vector([q / r ** 2 for q, r in zip(e, radios)]).normalized()
            p, nor = centro + X * e.x + FRENTE * e.y + ALTO * e.z, X * nor.x + FRENTE * nor.y + ALTO * nor.z
            atras = -FRENTE + X * .5 * math.cos(a)
            atras = (atras - nor * atras.dot(nor)).normalized()
            mechon(pelos, p, atras + nor * d.uniform(.30, .55), nor, d.uniform(.10, .17), d.uniform(.011, .018), {'cabeza': 1.0}, cae=-FRENTE * .7 - Z * .25, dobla=.45, tramos=3)
    orilla = [cara(*q) for q in ((.146, .128, .045), (.172, .110, -.030), (.180, .098, -.110), (.172, .090, -.190), (.155, .078, -.260), (.140, .062, -.310))]
    for s in (-1, 1):  # el pelo cuelga de la orilla de los arcos: así el hueso se pierde en la melena y no acaba en punta de cuerno
        for i in range(46):
            v = (i + d.random()) / 46 * 4.999
            q = orilla[int(v)].lerp(orilla[int(v) + 1], v % 1)
            fuera = X * s
            p = volteado(q, s) + fuera * d.uniform(-.014, .006) + FRENTE * d.uniform(-.018, .012 if v < 2.6 else .026)
            va = fuera * d.uniform(.16, .50) + FRENTE * d.uniform(-.10, .22) - Z
            mechon(pelos, p, va, fuera.lerp(FRENTE, .45), d.uniform(.15, .27), d.uniform(.011, .018), {'cabeza': 1.0}, dobla=.35, tramos=3)
    for vuelta, (radio, z, largo) in enumerate(((.05, 2.70, .34), (.10, 2.69, .38), (.15, 2.67, .40))):  # la melena cae de la nuca sobre las plumas
        for i in range(16 + 8 * vuelta):
            a = math.radians(mezcla(48, 312, (i + d.random()) / (16 + 8 * vuelta)))
            hacia = Vector((math.sin(a), -math.cos(a), 0))
            p = Vector((0, .03, z)) + hacia * radio
            hacia = (hacia + Vector((d.uniform(-.35, .35), mezcla(1.5, .25, vuelta / 2), 0))).normalized()  # peinada hacia atrás, para que no haga remolino
            mechon(pelos, p, hacia + Z * .22, Z, largo * d.uniform(.75, 1.2), d.uniform(.015, .026), {'pecho': 1.0}, dobla=d.uniform(.8, 1.1), tramos=4)
    pelos.cierra(c, 'pelo', M['pelo'])


def alas(c, M, d):
    haz, enves = Manojo(), Manojo()

    def poner_pluma(s, g, raiz, largo, ancho, alza, pesos, dientes, vuela=.05, tuerce=0.0, **k):
        def eje(v):
            p, n, b = marcha(g + tuerce * v, raiz + v * largo)
            p, n, b = (volteado(p + n * (alza * (1 - .55 * v) + vuela * v * v), s), volteado(n, s), volteado(b, s))
            return p, n, n.cross(b).normalized()
        pluma(haz, enves, eje, ancho, pesos, d, dientes, **k)
    for l, s in LADOS:
        for i, (g, Q) in enumerate(zip(ANGULOS, MAESTRAS)):
            filas = max(4, round((Q.fin - ARRANCA) / .29))
            paso = math.radians(HASTA - DESDE) / (COLUMNAS - 1)

            def pesos(raiz, largo, i=i, Q=Q, l=l):
                def fn(v):
                    w = suave(Q.doblez - .20, Q.doblez + .20, raiz + v * largo)
                    return {f'pluma{i}.{l}': 1 - w, f'punta{i}.{l}': w}
                return fn
            for k in range(filas):
                t = k / (filas - 1)
                largo = mezcla(.54, .84, t) * d.uniform(.86, 1.16)
                raiz = mezcla(ARRANCA - .03, Q.fin - .74, t) + d.uniform(-.05, .05)
                baja = .08 * (i % 2)
                poner_pluma(s, g + paso * (.5 * (k % 2) + d.uniform(-.16, .16)), raiz + baja, largo, d.uniform(.064, .094) * mezcla(.95, 1.08, t), .020 + .013 * (filas - k) - baja * .05, pesos(raiz + baja, largo), 4 if k < 2 else 5, vuela=d.uniform(.015, .060) + .11 * d.random() ** 3, tuerce=d.uniform(-.09, .09))
            for _ in range(3 + i % 2):  # jirones que cuelgan de la orilla
                largo = d.uniform(.38, .70)
                raiz = Q.fin - largo * d.uniform(.50, .80)
                poner_pluma(s, g + paso * d.uniform(-.6, .6), raiz, largo, d.uniform(.020, .040), .006, pesos(raiz, largo), 3, vuela=d.uniform(0, .05), tuerce=d.uniform(-.08, .08))
        # La esclavina no se abre: cubre el nacimiento de las alas
        for k, (raiz, largo, n, a) in enumerate(((.24, .46, 10, .100), (.12, .44, 9, .092), (.03, .36, 7, .078))):
            for j in range(n):
                g = math.radians(mezcla(40 + k * 5, 176, (j + (.5 if k % 2 else .15)) / (n - .6)) + d.uniform(-3, 3))
                fijo = {'pecho': 1.0}
                poner_pluma(s, g, raiz + d.uniform(-.02, .02), largo * d.uniform(.9, 1.12), a * d.uniform(.92, 1.1), .085 + .016 * k, lambda v: fijo, 4, vuela=d.uniform(.02, .06) + .07 * d.random() ** 2, tuerce=d.uniform(-.10, .10))
    # La cola: con el manto cerrado va debajo; con las alas abiertas cubre la espalda
    for k in range(8):
        for j in range(6 - k % 2):
            raiz = mezcla(.30, 1.72, k / 7)
            poner_pluma(1, math.radians(180 + (j - (5 - k % 2) / 2) * mezcla(14, 9, k / 7) + d.uniform(-2, 2)), raiz, mezcla(.44, .72, k / 7), d.uniform(.085, .105), -.065 + .010 * (8 - k), lambda v: {'pecho': 1.0}, 5, vuela=d.uniform(0, .03))
    haz.cierra(c, 'plumas', M['pluma'])
    enves.cierra(c, 'plumas.enves', M['enves'])
    # El brazo, que solo se ve con el ala abierta
    B = Masa((.10, -.36, 1.92), (.54, .46, 2.56), .012)
    B.pon(B.cordon(ALA_R, [.075, .050, .042, .012]), 0)
    B.pon(B.huevo(ALA_R[1], (.056, .056, .056)), .03)
    B.pon(B.huevo(ALA_R[2], (.050, .050, .050)), .03)
    peso = peso_cadena(ALA_R, ['brazo.L', 'antebrazo.L', 'palma.L'], .04)
    modela(c, 'brazo', B, 700, M['pelo'], peso, espejo=True)
    pelos = Manojo()
    for a, b, r in zip(ALA_R, ALA_R[1:], (.060, .044, .026)):
        rumbo = (b - a).normalized()
        for j in range(44):
            g, t = d.uniform(0, TAU), (j + d.random()) / 44
            n = (rumbo.orthogonal().normalized() * math.cos(g) + rumbo.cross(rumbo.orthogonal().normalized()) * math.sin(g))
            p = a.lerp(b, t) + n * r
            mechon(pelos, p, rumbo + n * .35, n, d.uniform(.10, .17), d.uniform(.013, .021), peso(p), cae=rumbo, dobla=.3, tramos=2)
    pelos.cierra(c, 'pelo.brazo', M['pelo'], espejo=True)


def farolero(c, M):
    d = random.Random(28)
    cabeza(c, M)
    farol(c, M)
    pierna(c, M, d)
    cuerpo(c, M, d)
    alas(c, M, d)


# ---------- esqueleto y posturas ----------
def huesos():
    H = [('cadera', CADERA, CINTURA, None), ('pecho', CINTURA, NUCA, 'cadera'), ('cuello', NUCA, CRANEO, 'pecho'), ('cabeza', CRANEO, CARA + FRENTE * .1, 'cuello'), ('mandibula', QUIJADA, QUIJADA + FRENTE * .3, 'cabeza')]
    for i, (a, b) in enumerate(zip(ANTENA, ANTENA[1:])):
        H.append((f'antena{i}', a, b, f'antena{i - 1}' if i else 'cabeza'))
    H.append(('farol', ANTENA[-1], ANTENA[-1] - Z * .33, 'antena4'))
    for l, s in LADOS:
        v = lambda p: volteado(p, s)
        for n, a, b, padre in (('muslo', INGLE, RODILLA, 'cadera'), ('tibia', RODILLA, CORVA, 'muslo'), ('tarso', CORVA, PIE, 'tibia'), ('pie', PIE, DEDOS, 'tarso'), ('dedos', DEDOS, DEDOS + Vector((0, -.25, -.03)), 'pie'),
                               ('brazo', ALA_R[0], ALA_R[1], 'pecho'), ('antebrazo', ALA_R[1], ALA_R[2], 'brazo'), ('palma', ALA_R[2], ALA_R[3], 'antebrazo')):
            H.append((f'{n}.{l}', v(a), v(b), padre if padre in ('cadera', 'pecho') else f'{padre}.{l}'))
        for i, Q in enumerate(MAESTRAS):
            H += [(f'pluma{i}.{l}', v(Q.o), v(Q.codo), 'pecho'), (f'punta{i}.{l}', v(Q.codo), v(Q.punta), f'pluma{i}.{l}')]
    return H


T_ = Matrix.Translation


def tronco(p):
    """De la cadera a la cabeza. También lo usa el péndulo del farol, para saber de dónde cuelga."""
    M = {}
    x, y, z = p['cadera']
    M['cadera'] = T_((x, y, z)) @ giro(Z, p['yaw'], CADERA) @ giro(X, p['inclina'] * .35, CADERA) @ giro(Y, p['ladea'] * .4, CADERA)
    M['pecho'] = M['cadera'] @ giro(Z, p['torso'], CINTURA) @ giro(X, p['inclina'] * .65 + p['respira'], CINTURA) @ giro(Y, p['ladea'] * .6, CINTURA)
    e = Vector(p['estira']) * .5
    M['cuello'] = M['pecho'] @ T_(e) @ giro(Z, p['cabeza'] * .4, NUCA) @ giro(X, p['cuello'], NUCA)
    M['cabeza'] = M['cuello'] @ T_(e) @ giro(Z, p['cabeza'] * .6, CRANEO) @ giro(X, p['mira'], CRANEO) @ giro(Y, p['tuerce'], CRANEO)
    return M


def refleja(R, s):
    """La misma rotación, vista en el espejo si s es -1."""
    return R if s > 0 else Quaternion((R.w, R.x, -R.y, -R.z))


def ala(M, p, l, s):
    v = lambda q: volteado(q, s)
    a0 = p['abre']
    hombro = v(ALA_R[0])
    base = M['pecho'] @ giro(Z, s * p['barre'] * min(1, a0), hombro) @ giro(Y, -s * p['aletea'] * min(1, a0), hombro)
    # el brazo, tramo por tramo
    nudos, acum, sube = [ALA_R[0]], Quaternion(), suave(0, 1, a0)
    for n, a, b, qa, qb in zip(('brazo', 'antebrazo', 'palma'), ALA_R, ALA_R[1:], ALA_A, ALA_A[1:]):
        R = Quaternion().slerp((b - a).rotation_difference(qb - qa), sube)
        o = nudos[-1]
        nudos.append(o + R @ (b - a))
        M[f'{n}.{l}'] = base @ T_(v(o)) @ refleja(R, s).to_matrix().to_4x4() @ T_(-v(a))
    for i, Q in enumerate(MAESTRAS):
        k = a0 * 1.22 - .22 * (1 - Q.u) if a0 < 1 else a0  # primero se separa el frente, como quien abre una capa
        k = max(0, k)
        atras = max(0, p['abre_p'] * 1.22 - .22 * (1 - Q.u) if p['abre_p'] < 1 else p['abre_p'])
        x = Q.u * 2.999
        j = int(x)
        prende = nudos[j].lerp(nudos[j + 1], x - j)
        o = Q.o.lerp(prende, suave(0, 1, k)) + Vector((.10, -.04, 0)) * math.sin(math.pi * min(1, k)) * Q.u
        R = Quaternion(Q.eje, Q.giro * min(k, 1.12))
        t = p['t'] * TAU
        sopla = p['onda'] * (math.sin(t * p['soplos'] - i * .27 + (0 if s > 0 else 1.1)) + .5 * math.sin(t * p['soplos'] * 2 - i * .45))
        M[f'pluma{i}.{l}'] = base @ T_(v(o)) @ refleja(R, s).to_matrix().to_4x4() @ T_(-v(Q.o)) @ giro(v(Q.lat) * s, sopla * .35, v(Q.o))
        dobla = -13 * suave(0, 1, k) * Q.u + 38 * max(-.8, min(.8, atras - k)) + sopla
        M[f'punta{i}.{l}'] = M[f'pluma{i}.{l}'] @ giro(v(Q.lat) * s, dobla, v(Q.codo))


def pose(p):
    M = tronco(p)
    M['mandibula'] = M['cabeza'] @ giro(X, -p['pico'], QUIJADA)
    # La antena obedece a la cabeza en la raíz y a su peso en la punta
    Rc = M['cabeza'].to_quaternion()
    f = Rc @ Vector((0, -1, 0))
    libre = Vector((0, 0, -1)).rotation_difference(Vector(p['cuelga'])) @ Quaternion(Z, math.atan2(f.x, -f.y))
    o = M['cabeza'] @ ANTENA[0]
    for i, (a, b) in enumerate(zip(ANTENA, ANTENA[1:])):
        levanta = Quaternion(X, -math.radians(p['alza']) * (1, .8, .45, .15, 0)[i])
        R = (Rc @ levanta).slerp(libre, CUELGA[i])
        M[f'antena{i}'] = T_(o) @ R.to_matrix().to_4x4() @ T_(-a)
        o = o + R @ (b - a)
    M['farol'] = T_(o) @ libre.to_matrix().to_4x4() @ T_(-ANTENA[-1])
    for l, s, lado in (('L', 1, 'i'), ('R', -1, 'd')):
        v = lambda q: volteado(q, s)
        donde, puntas, abre = p[f'pie_{lado}']
        F, tar = Vector(donde), math.radians(p[f'tarso_{lado}'])
        Rz = Matrix.Rotation(math.radians(abre * s), 3, 'Z')
        u, ur = Rz @ Vector((0, math.sin(tar), math.cos(tar))), (v(CORVA) - v(PIE)).normalized()
        corva = F + u * (CORVA - PIE).length
        M[f'muslo.{l}'], M[f'tibia.{l}'] = dos_huesos(M['cadera'], v(INGLE), v(RODILLA), v(CORVA), corva, Rz @ Vector((s * .10, -1, 0)), Vector((0, -1, 0)))
        M[f'tarso.{l}'] = T_(F) @ (marco(u, Rz @ X) @ marco(ur, X).transposed()).to_4x4() @ T_(-v(PIE))
        M[f'pie.{l}'] = T_(F) @ Rz.to_4x4() @ Matrix.Rotation(math.radians(puntas), 4, 'X') @ T_(-v(PIE))
        M[f'dedos.{l}'] = M[f'pie.{l}'] @ giro(X, p[f'garra_{lado}'], v(DEDOS))
        ala(M, p, l, s)
    return M


# ---------- láminas ----------
VISTAS = {
    'frente': ('ACECHA', (2.6, -8.6, 1.55), (.06, -.10, 1.38), 70, 1100, 1300),
    'lado': ('ACECHA', (8.8, -1.6, 1.5), (0, -.10, 1.38), 70, 1100, 1300),
    'espalda': ('ACECHA', (-3.4, 8.4, 2.6), (0, .05, 1.36), 70, 1100, 1300),
    'cara': ('ACECHA', (1.35, -3.6, 2.30), (.02, -.62, 2.28), 75, 1100, 1100),
    'cara_d': ('ACECHA', (-.95, -3.5, 2.15), (0, -.66, 2.26), 95, 1100, 1100),
    'perfil': ('ACECHA', (3.6, -.7, 2.30), (0, -.70, 2.24), 75, 1100, 1100),
    'pies': ('ACECHA', (1.6, -3.6, 1.1), (0, 0, .55), 70, 1100, 1100),
    'alas': ('ABIERTA', (1.8, -11.5, 1.7), (0, 0, 1.90), 62, 1500, 1200),
    'alas_atras': ('ABIERTA', (-2.6, 11.2, 3.2), (0, 0, 1.90), 62, 1500, 1200),
    'ataque': ('PICA', (8.0, -7.0, 1.9), (0, -.55, 1.55), 62, 1400, 1200),
    'aerea': ('ACECHA', (0, -8.5, 10.5), (0, 0, 1.0), 85, 1000, 1000),
}


def laminas(pide):
    from bandidos import escena, foto
    import bandidos
    bandidos.SALIDA = SALIDA
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(SALIDA, exist_ok=True)
    M = materiales()
    escena()
    c = Cuerpo()
    farolero(c, M)
    arm = esqueleto(huesos(), 'Farolero')
    vestir(arm, c.piezas)
    print('TRIÁNGULOS', {n: sum(len(p.vertices) - 2 for o in c.piezas if o.name.split('.')[0] == n for p in o.data.polygons) for n in sorted({o.name.split('.')[0] for o in c.piezas})})
    for v in pide:
        postura, *toma = VISTAS[v]
        poner(arm, pose(getattr(hf, postura)))
        foto(v, *toma)
    print('LISTO', SALIDA, ', '.join(pide))


if __name__ == '__main__':
    pide = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if pide:
        laminas([v for v in pide if v in VISTAS] or list(VISTAS))
    else:
        exportar('farolero', lambda: (lambda M: (M, M.mats))(materiales()), farolero, huesos(), pose, hf.animaciones(tronco, ANTENA), hf.RITMO, detalle={'enves': .55, 'hueso': 5.0, 'vena': 1.6, 'tallo': 2.2, 'garra': 1.2})
