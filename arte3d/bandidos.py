"""Los bandidos de la primera misión: el común y su jefe.
Uso: npm run heroe -- bandidos bandido, y lo mismo con jefe, los guarda en public/heroes; con par, caras, aerea o espalda dibuja láminas en tmp/bandidos."""
import math
import os
import sys
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, Cuerpo, Mat, azar, linea, mezcla, rango, suave, vista  # noqa: E402
from persona import F, D, Persona, espejo  # noqa: E402
import habilidades_bandidos as hb  # noqa: E402
from taller import esqueleto, exportar, poner, vestir  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.abspath(os.path.join(AQUI, '../tmp/bandidos'))
# Rasgo (x, z) -> píxel en texturas/cara_bandido.png (400 de lado); se ve su lado izquierdo y el derecho lo copia. El pañuelo tapa lo demás.
MARCAS = {(-.031, 0): (111, 173), (.031, 0): (233, 154), (0, .022, 0): (162, 128), (0, -.020, 0): (157, 204), (.055, -.008): (314, 176)}


# ---------- la marca de la banda: dos ganchos enlazados ----------
def marca(alto, ancho=.105):
    P = [(760, 785), (722, 765), (682, 828), (745, 880), (835, 740), (905, 775), (862, 850), (825, 830)]
    return linea([((x - 793) / 230 * alto, (810 - y) / 230 * alto) for x, y in P], ancho * alto)


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    m.rostro(M, 'cara_bandido.png')
    m.liso(M, 'piel', (.17, .098, .068), (.29, .175, .125), .55, alto=.001)
    m.tela(M, 'parda', (.017, .013, .012), (.052, .040, .035), (.125, .098, .080), lodo=.7)
    m.tela(M, 'ocre', (.085, .046, .008), (.255, .150, .030), (.40, .27, .085), lodo=.55, polvo=.6)
    m.tela(M, 'lino', (.105, .095, .085), (.235, .215, .195), (.34, .32, .29), lodo=.5)
    m.tela(M, 'venda', (.060, .042, .030), (.150, .112, .080), (.25, .20, .15), lodo=.8)
    m.cuero(M, 'acolchado', (.019, .014, .012), (.058, .042, .034), (.15, .11, .085), acolchado=True)
    m.cuero(M, 'cuero', (.028, .018, .013), (.085, .054, .037), (.22, .15, .10))
    m.madera(M, a=(.030, .018, .012), b=(.090, .055, .034))
    m.metal(M, 'filo', (.040, .040, .042), (.115, .115, .118), (.46, .44, .41), rug=(.36, .58))
    m.metal(M, 'bronce', (.105, .066, .026), (.26, .170, .070), (.58, .42, .20), rug=(.30, .55), verdin=.25)
    m.liso(M, 'negro', (.004, .003, .003), (.010, .008, .007), .9)
    hilo(M)
    soga(M)
    malla(M)
    return M


def hilo(M):
    """Hilo ocre mate para la marca: el dorado que brilla es de la voz."""
    n = Mat('hilo')
    grano = n.ruido(n.pos, 160, 4, .7)
    M.agrega('hilo', n, n.color((.21, .115, .020), (.47, .29, .065), n.rampa(grano, .35, .62)), .8, 0.0, grano, .001, bisel=0)


def soga(M):
    n = Mat('soga')
    u, v, _ = n.ejes(n.loc)
    vuelta = n.mat('SINE', n.mat('ADD', n.mat('MULTIPLY', u, 210.0), n.mat('MULTIPLY', v, 270.0)))
    fibras = n.ruido(n.escala(n.loc, (300, 90, 1)), 1.0, 4, .7)
    c = n.color((.062, .037, .018), (.30, .205, .115), n.rampa(vuelta, -.9, .5))
    c = n.color(c, (.43, .32, .20), n.mat('MULTIPLY', n.rampa(fibras, .5, .72), .5))
    M.agrega('soga', n, n.color(c, (.03, .018, .010), n.mat('MULTIPLY', n.hueco(.03), .6)), .9, 0.0, n.mat('ADD', vuelta, n.mat('MULTIPLY', fibras, .5)), .003, bisel=0)


def malla(M):
    """Cota de malla: hileras de anillos corridas a la mitad."""
    n = Mat('malla')
    u, v, _ = n.ejes(n.loc)
    paso = .0135
    fila = n.mat('FLOOR', n.mat('DIVIDE', v, paso * .8))
    x = n.mat('SUBTRACT', n.mat('FRACT', n.mat('ADD', n.mat('DIVIDE', u, paso), n.mat('MULTIPLY', fila, .5))), .5)
    y = n.mat('SUBTRACT', n.mat('FRACT', n.mat('DIVIDE', v, paso * .8)), .5)
    r = n.mat('SQRT', n.mat('ADD', n.mat('MULTIPLY', x, x), n.mat('MULTIPLY', y, y)))
    aro = n.mat('MULTIPLY', n.rampa(r, .16, .30), n.rampa(r, .52, .42))
    manchas = n.ruido(n.pos, 16, 6, .65)
    c = n.color((.010, .009, .009), n.color((.090, .086, .082), (.27, .26, .245), n.rampa(manchas, .3, .7)), aro)
    M.agrega('malla', n, n.color(c, (.13, .062, .030), n.mat('MULTIPLY', n.rampa(manchas, .60, .74), .5)), .42, n.mat('MULTIPLY', aro, .85), aro, .004, bisel=0)


# ---------- piezas que comparten ----------
def hoja(c, nombre, lomo, filo, o, e1, e2, grueso, material, peso):
    """Hoja de metal entre dos líneas, lomo y filo, dadas en (largo, ancho) sobre los ejes e1 y e2."""
    n = e1.cross(e2).normalized()

    def suaviza(P, k=4):
        E = [Vector(p) for p in P]
        E = [E[0] * 2 - E[1]] + E + [E[-1] * 2 - E[-2]]
        return [E[i] * .5 * (-t ** 3 + 2 * t * t - t) + E[i + 1] * .5 * (3 * t ** 3 - 5 * t * t + 2) + E[i + 2] * .5 * (-3 * t ** 3 + 4 * t * t + t) + E[i + 3] * .5 * (t ** 3 - t * t) for i in range(len(E) - 3) for t in rango(0, 1, k)[:-1]] + [E[-2]]
    A, B = suaviza(lomo), suaviza(filo)
    sec = [(0, .7), (.12, 1), (.62, 1), (1, .04), (1, -.04), (.62, -1), (.12, -1), (0, -.7)]

    def fn(u, i):
        k, g = sec[round(u * 8) % 8]
        p = A[i].lerp(B[i], k)
        fino = min(1, .25 + (len(A) - 1 - i) / 8)
        return o + e1 * p.x + e2 * p.y + n * g * grueso * fino, (p.x, p.y)
    return c.superficie(nombre, fn, rango(0, 1, 8), list(range(len(A))), material, peso, cu=True, angulo=28)


CAMPANA = [(.001, 1.05), (.22, 1.05), (.40, 1.0), (.50, .88), (.55, .68), (.61, .46), (.71, .25), (.86, .10), (1.0, .02), (1.0, -.03), (.93, -.04), (.84, .06), (.62, .30), (.48, .66), (.30, .90), (.001, .92)]


def campanilla(c, M, p, r, peso, eje=(0, 0, 1), envuelta=False):
    """Campana de mano robada, colgada de p. envuelta: con un trapo atado para que no suene."""
    p, e = Vector(p), Vector(eje).normalized()
    b = p - e * r * 1.62
    c.torno('campanilla', [(x * r, y * r * 1.25) for x, y in CAMPANA], b, e, M['bronce'], peso, 18)
    c.torno('badajo', [(.001, -.20 * r), (.17 * r, -.10 * r), (.20 * r, .05 * r), (.06 * r, .25 * r), (.05 * r, r)], b, e, M['hierro'], peso, 8)
    x = e.orthogonal().normalized()
    c.tubo('asa', [p - e * r * .28 + x * math.cos(a) * r * .22 + e * math.sin(a) * r * .28 for a in rango(0, TAU, 10)], r * .075, M['hierro'], peso, 5)
    c.tubo('gancho', [p - e * r * .1, p + e * r * .5, p + e * r * .95], r * .07, M['hierro'], peso, 5)
    if envuelta:
        c.torno('trapo', [(.40 * r, 1.42 * r), (.56 * r, 1.36 * r), (.63 * r, 1.15 * r), (.62 * r, .98 * r), (.70 * r, .82 * r), (.68 * r, .66 * r), (.58 * r, .62 * r)], b, e, M['venda'], peso, 14)
        for k, h in enumerate((.92, 1.08)):
            z = x.cross(e)
            c.tubo('nudo', [b + e * (r * h + r * .07 * math.sin(a * 2 + k * 2)) + (x * math.cos(a) + z * math.sin(a)) * r * .66 for a in rango(0, TAU, 14)], r * .07, M['soga'], peso, 5)


def cascabel(c, M, p, r, peso):
    """Campana en forma de esfera, colgada de p: dos mitades unidas por un reborde y una ranura abajo."""
    p, z = Vector(p), Vector((0, 0, 1))
    o = p - z * r * 1.30
    perfil = [(math.cos(a) * r, math.sin(a) * r) for a in rango(-math.pi / 2 + .02, math.pi / 2 - .02, 18)]
    bola = c.torno('cascabel', perfil, o, z, M['bronce'], peso, 28)
    c.torno('reborde', [(r * .98, -r * .10), (r * 1.10, -r * .07), (r * 1.10, r * .07), (r * .98, r * .10)], o, z, M['bronce'], peso, 28)
    c.tubo('asa', [o + z * (r * 1.12 + math.sin(a) * r * .24) + Vector((math.cos(a) * r * .24, 0, 0)) for a in rango(0, TAU, 12)], r * .075, M['bronce'], peso, 6)
    ojo = [Vector((math.cos(a) * r * .22, math.sin(a) * r * .22 - r * .16)) for a in rango(0, TAU, 12)]
    ranura = linea([(0, -r * .20), (0, -r * .95)], r * .17) + [[Vector((0, -r * .16)), a, b] for a, b in zip(ojo, ojo[1:])]
    c.calco('ranura', bola, ranura, M['negro'], saca=.0008, **vista(o, (0, -1, -.30)))


def cuerpo_comun(c, M, P, k=1.0, faldon=.52):
    """Gambesón acolchado, mangas con vendas, calzas rotas y botas bajas. k ensancha el torso."""
    T = [(.97, .150, .114, 0), (1.03, .140, .108, 0), (1.09, .136, .106, 0), (1.16, .144, .114, -.002), (1.22, .157, .127, -.006), (1.28, .166, .132, -.007), (1.34, .170, .124, -.002), (1.40, .166, .106, .005), (1.455, .120, .090, .010), (1.49, .072, .070, .012)]
    P.anillo(c, 'gambeson', [(z, x * k, y * k, d) for z, x, y, d in T], M['acolchado'], P.peso_torso, 30, pliegue=.002)
    for z in (1.12, 1.185, 1.25, 1.315):
        y = -(.114 + .20 * min(z - 1.12, .13)) * k - .008
        for s in (-1, 1):
            c.tubo('cordon', [(s * .040, y, z - .012), (0, y - .006, z + .012), (-s * .040, y, z + .036)], .0034, M['cuero'], P.peso_torso, 5)
    todo = (-math.pi, math.pi)
    for sem, roto, z1, saca in ((4, .50, faldon, 0), (9, .55, faldon + .10, .012)):  # faldón en jirones, dos capas
        P.paño(c, 'faldon', [(1.04, .148 * k, .116 * k, 0), (.92, .182 * k, .150 * k, 0), (.78, .208 * k, .182 * k, 0), (z1, .232 * k, .206 * k, .004)], *todo, M['parda'], P.peso_ropa, 46, 8, roto=roto, semilla=sem, ondas=11, onda=.030, saca=saca, recto=.15, flecos=70, hilacha=.04)
    P.manga(c, 'manga', [(-.045, .008, 0), (-.034, .038, 0), (-.010, .060 * k, 0), (.02, .067 * k, 0), (.09, .064 * k, 0), (.17, .057 * k, 0), (.25, .053 * k, 0), (.31, .051, 0), (.38, .045, 0), (.46, .038, 0), (.505, .033, 0), (.522, .029, 0), (.523, .018, 0)], M['acolchado'], onda=.004)
    rodilla = lambda p: {'pierna.L': 1 - suave(.44, .53, p.z), 'muslo.L': suave(.44, .53, p.z)}
    P.pierna(c, 'calzas', [(.385, .086), (.41, .092), (.45, .094), (.51, .092), (.57, .092), (.66, .096), (.76, .100), (.86, .098), (.95, .084)], M['parda'], rodilla, 16, onda=.009)
    P.pierna(c, 'caña', [(.075, .046), (.10, .044), (.16, .046), (.25, .054), (.33, .060), (.42, .060)], M['cuero'], 'pierna.L', 14, onda=.002)
    P.bota(c, M['cuero'], M['cuero'], ancho=1.06)


def vendas(c, M, P):
    for s in (.29, .325, .36, .395, .43, .465, .495):
        r = mezcla(.057, .037, (s - .28) / .215)
        P.manga(c, 'venda', [(s - .020, r - .005, 0), (s - .017, r, 0), (s + .013, r - .002, 0), (s + .017, r - .007, 0)], M['cuero'], 14, onda=.0022, semilla=s * 90)
    for i, z in enumerate((.135, .175, .215, .255, .295, .335, .375)):
        r = mezcla(.050, .069, (z - .13) / .25)
        P.pierna(c, 'venda.p', [(z - .023, r - .005), (z - .019, r), (z + .015, r + .003), (z + .020, r - .004)], M['venda'], 'pierna.L', 14, onda=.0028)


def panuelo(c, M, P, largo=.195, semilla=2, sale=0.0):
    """Pañuelo ocre sobre nariz y boca, con la punta al pecho."""
    def fn(g, t):
        q = t * largo * (1 - .70 * min(1, abs(g) / .95) ** .85)  # termina en punta
        z = 1.613 + .010 * math.cos(g) - q
        baja = suave(1.535, 1.455, z)
        rx, ry = mezcla(.080, .108, baja), mezcla(.120, .162 + sale, baja)
        n = .0035 * math.sin(g * 7 + t * 5 + semilla) * suave(0, .4, t) + .004 * azar(g * 3, t * 5, semilla) - .010 * math.exp(-((t - .52) / .16) ** 2) * math.exp(-(g / .5) ** 2)
        return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n) + .004, z)), (g * .1, (1 - t) * largo)
    pesos = lambda p: {'cabeza': suave(1.47, 1.55, p.z), 'pecho': 1 - suave(1.47, 1.55, p.z)}
    c.superficie('pañuelo', fn, rango(-1.75, 1.75, 36), rango(0, 1, 12), M['ocre'], pesos, grosor=.004, angulo=75, mira='eje')


def rollo(c, M, centro, afuera, r, vueltas, peso, grueso=.0095, cae=1.0, semilla=1):
    """Cuerda enrollada que cuelga plana contra el cuerpo. r: radio a lo ancho y a lo alto."""
    o, n = Vector(centro), Vector(afuera).normalized()
    z = Vector((0, 0, 1))
    x = z.cross(n).normalized()
    pts = []
    for a in rango(0, TAU * vueltas, 22 * vueltas):
        k = a / TAU
        rx, rz = r[0] * (1 + .16 * azar(k * .9, semilla)), r[1] * (1 + .13 * azar(k * .7, semilla + 4)) * cae
        pts.append(o + x * math.sin(a) * rx + z * (math.cos(a) * rz - rz) + n * (.012 * math.sin(k * 2.4 + semilla) + .010 * (k % 3)))
    c.tubo('rollo', pts, grueso, M['soga'], peso, 7, angulo=80)
    c.tubo('amarre', [o + n * (math.cos(a) * .028 + .010) + z * (math.sin(a) * .030 - .008) for a in rango(0, TAU, 12)], .007, M['cuero'], peso, 6)


def gancho(c, M, p, peso, k=1.0, lado=(1, 0, 0)):
    """Gancho de hierro que cuelga de p."""
    p, x, z = Vector(p), Vector(lado).normalized(), Vector((0, 0, 1))
    pts = [p, p - z * .045 * k] + [p - z * (.075 + .032 * math.sin(a)) * k + x * (.032 - .032 * math.cos(a)) * k for a in rango(0, math.pi * 1.12, 10)]
    c.tubo('gancho', pts, [.0065 * k] * (len(pts) - 3) + [.0058 * k, .0040 * k, .0006], M['filo'], peso, 7)


# ---------- el bandido común ----------
B = Persona(hombro=.172, cadera=.094)


def bandido(c, M):
    P = B
    P.cabeza(c, M, MARCAS, detras=False, reflejar=1, caja=400.0)
    cuerpo_comun(c, M, P)
    vendas(c, M, P)
    P.mano(c, M['piel'], 'R')
    P.mano(c, M['piel'], 'L', abierta=True)
    cabeza = lambda p: {'cabeza': suave(1.50, 1.58, p.z), 'pecho': 1 - suave(1.50, 1.58, p.z)}
    P.capucha(c, 'cofia', [(1.768, .006, .006, .012, 0), (1.762, .034, .044, .010, 0), (1.744, .060, .078, .006, 0), (1.715, .076, .100, .004, 0), (1.680, .083, .108, .004, 0), (1.655, .085, .108, .006, .55), (1.600, .084, .104, .014, 1.25)], M['lino'], 'cabeza', 28, onda=.002, grosor=.004)
    panuelo(c, M, P)
    # Malla al hombro derecho; la esclavina con la marca cubre el izquierdo
    P.paño(c, 'malla', [(1.485, .090, .088, .012), (1.455, .180, .122, .010), (1.41, .236, .150, .006), (1.34, .268, .168, .004), (1.27, .284, .176, .004)], -2.35, -.42, M['malla'], P.peso_torso, 24, 8, roto=.12, semilla=4, onda=.006, ondas=6, diente=-1.0)
    escl = P.paño(c, 'esclavina', [(1.530, .084, .088, .010), (1.500, .128, .112, .012), (1.462, .204, .142, .010), (1.415, .250, .170, .006), (1.34, .284, .196, .004), (1.25, .306, .212, .004), (1.18, .318, .222, .004)], -.30, TAU - 2.25, M['parda'], P.peso_torso, 48, 10, flecos=110, hilacha=.045, roto=.34, semilla=9, ondas=7, onda=.016, recto=.3)
    frente = vista((.165, 0, 1.352), (.42, -1, .25))
    c.calco('marca', escl, marca(.105), M['hilo'], **frente)
    for a, b in (((-.150, .012), (-.080, -.038)), ((-.146, -.004), (-.078, -.054)), ((.078, -.052), (.150, -.006)), ((.082, -.068), (.154, -.022))):
        c.calco('raya', escl, linea([a, b], .0055), M['hilo'], **frente)
    P.bufanda(c, 'cuello', [(1.505, .084, .024, .012, .012, .4), (1.480, .104, .026, .010, .016, 2.6)], M['parda'])
    P.capucha(c, 'capucha', [(1.802, .006, .006, .050, 0), (1.798, .026, .036, .040, 0), (1.784, .052, .068, .026, 0), (1.764, .076, .098, .014, 0), (1.742, .092, .122, .008, .20), (1.712, .104, .134, .010, .52), (1.665, .111, .136, .016, .72), (1.605, .110, .134, .022, .82), (1.55, .108, .124, .024, .80), (1.495, .120, .118, .018, .62)], M['parda'], cabeza, 30, pico=((0, .115, 1.74), (.030, .080, -.012), .050), cae=.22)
    # Cinto: dos campanillas envueltas y la cuerda con gancho
    P.cinturon(c, 'cinto', 1.030, .166, .134, .034, M['cuero'], cae=.022, lado=.9, hebilla=.12, metal=M['hierro'])
    for x, y in ((-.118, -.186), (-.036, -.212)):
        campanilla(c, M, (x, y, 1.000), .043, 'tela7a' if x < -.05 else 'tela0a', envuelta=True)
    rollo(c, M, (.178, -.150, 1.012), (.72, -.70, 0), (.074, .152), 7, 'tela1a', grueso=.0105)
    c.tubo('cabo', [(.215, -.190, .75), (.222, -.200, .70), (.226, -.204, .655)], .0085, M['soga'], 'colgado', 7)
    gancho(c, M, (.226, -.204, .660), 'colgado', 1.5, (.7, .7, 0))
    q = P.PUNO  # el mismo gancho, para cuando lo gira en la mano
    c.tubo('cabo', [q + Vector((0, 0, z)) for z in (.10, .02, -.10, -.22, -.33)], .0095, M['soga'], 'garfio', 7)
    gancho(c, M, q - Vector((0, 0, .325)), 'garfio', 1.7, (1, 0, 0))
    # Podón: hoja corta en gancho
    o, e1, e2 = espejo(P.PUNO), F, espejo(D)
    c.tubo('mango', [o - e1 * .085, o - e1 * .080, o, o + e1 * .075], [.0165, .0150, .0140, .0150], M['madera'], 'mano.R', 9)
    c.torno('casquillo', [(.016, -.014), (.019, -.012), (.019, .012), (.016, .014)], o + e1 * .075, e1, M['hierro'], 'mano.R', 10)
    h = hoja(c, 'hoja', [(.075, -.016), (.13, -.030), (.19, -.046), (.25, -.044), (.32, -.012), (.375, .050), (.395, .135)], [(.075, .014), (.13, .026), (.18, .030), (.225, .034), (.272, .052), (.318, .086), (.390, .138)], o, e1, e2, .0042, M['filo'], 'mano.R')
    n = e1.cross(e2)
    for s in (-1, 1):
        c.calco('marca.h', h, marca(.052, .12), M['bronce'], saca=.0010, **vista(o + e1 * .185 - e2 * .006, n * s, -e2))


# ---------- el jefe ----------
J = Persona(hombro=.196, cadera=.102, mandibula=1.12)


def jefe(c, M):
    P = J
    P.cabeza(c, M, MARCAS, detras=False, reflejar=1, caja=400.0)
    cuerpo_comun(c, M, P, 1.17, faldon=.44)
    P.mano(c, M['cuero'], 'R', k=.98)
    P.mano(c, M['cuero'], 'L', k=.98)
    # Cofia de malla a la vista; la capucha va caída
    P.capucha(c, 'cofia', [(1.776, .006, .006, .012, 0), (1.770, .036, .046, .010, 0), (1.751, .064, .082, .006, 0), (1.720, .081, .104, .004, 0), (1.685, .088, .112, .004, 0), (1.657, .090, .112, .006, .55), (1.600, .090, .110, .012, 1.02), (1.545, .094, .108, .014, 1.05), (1.490, .128, .118, .012, .85), (1.445, .190, .142, .010, .70)], M['malla'], lambda p: {'cabeza': suave(1.50, 1.58, p.z), 'pecho': 1 - suave(1.50, 1.58, p.z)}, 34, onda=.002, grosor=.005)
    panuelo(c, M, P, largo=.250, semilla=6, sale=.040)
    # Capa ocre larga: es lo que se ve desde arriba
    capa = P.paño(c, 'capa', [(1.475, .150, .110, .020), (1.43, .240, .150, .024), (1.28, .282, .200, .040), (1.04, .312, .245, .055), (.74, .345, .290, .075), (.26, .400, .365, .110)], .80, TAU - .62, M['ocre'], P.peso_ropa, 56, 12, flecos=120, hilacha=.05, roto=.24, semilla=3, ondas=9, onda=.060, viento=(-.04, .07), recto=.45)
    c.calco('marca.e', capa, marca(.34, .10), M['parda'], **vista((0, .3, 1.03), (0, 1, .12)))
    vuelo = P.paño(c, 'vuelo', [(1.500, .100, .098, .012), (1.468, .205, .142, .012), (1.42, .262, .174, .010), (1.33, .300, .206, .010), (1.20, .326, .232, .012)], -2.75, -.22, M['ocre'], P.peso_torso, 32, 9, flecos=70, hilacha=.04, roto=.28, semilla=8, ondas=7, onda=.018, recto=.3)
    c.calco('marca', vuelo, marca(.115), M['parda'], **vista((-.175, 0, 1.335), (-.42, -1, .25)))
    P.bufanda(c, 'capucha.caida', [(1.500, .098, .028, .042, .010, .2), (1.468, .126, .036, .058, .014, 3.0)], M['parda'])
    # Malla al hombro izquierdo, como la del bandido pero del otro lado y más larga
    P.paño(c, 'malla.h', [(1.480, .100, .094, .012), (1.455, .205, .138, .012), (1.41, .272, .178, .010), (1.33, .308, .204, .010), (1.235, .328, .214, .012)], .34, 2.30, M['malla'], P.peso_torso, 28, 9, roto=.12, semilla=6, onda=.006, ondas=6, diente=-1.0)
    # Cuerda cruzada al pecho, del hombro derecho a la cadera izquierda
    for k in range(3):
        pts = []
        for a in rango(-.18, math.pi + .30, 26):  # por detrás la tapa la capa
            x, s = -math.cos(a), math.sin(a)
            z = 1.200 - x * .215 + .017 * (k - 1)
            rx, ry = mezcla(.190, .182, suave(1.0, 1.4, z)), mezcla(.150, .166, math.exp(-((z - 1.26) / .10) ** 2))
            pts.append(Vector((x * rx, -s * ry - .004, z + .010 * math.sin(a * 2 + k))))
        c.tubo('bandolera', pts, .0105, M['soga'], P.peso_torso, 7, angulo=80)
    # Cinto ancho
    P.cinturon(c, 'cinto', 1.035, .194, .158, .046, M['cuero'], cae=.012, lado=.4, hebilla=.02, metal=M['hierro'], grueso=.008)
    for x, y in ((-.156, -.200), (-.074, -.234)):  # las mismas dos campanillas envueltas que lleva el bandido
        campanilla(c, M, (x, y, 1.000), .043, 'tela7a' if x < -.05 else 'tela0a', envuelta=True)
    # Collar de cuero con un cascabel a la altura del pecho
    for s in (-1, 1):
        c.tubo('collar', [(s * .070, -.020, 1.505), (s * .096, -.100, 1.478), (s * .100, -.165, 1.435), (s * .082, -.200, 1.385), (s * .050, -.214, 1.340), (s * .018, -.220, 1.309), (0, -.220, 1.303)], .0052, M['cuero'], 'pecho', 7)
    cascabel(c, M, (0, -.222, 1.306), .038, 'pecho')
    # Brazales y grebas de hierro
    P.manga(c, 'brazal', [(.315, .054, 0), (.320, .061, 0), (.37, .059, 0), (.43, .051, 0), (.500, .045, 0), (.506, .036, 0)], M['hierro'], 16, onda=.001)
    for s, r in ((.345, .064), (.445, .053)):
        P.manga(c, 'correa', [(s - .010, r - .005, 0), (s - .008, r, 0), (s + .008, r - .001, 0), (s + .010, r - .006, 0)], M['cuero'], 14, onda=0)
    P.pierna(c, 'greba', [(.120, .050), (.125, .058), (.20, .062), (.28, .069), (.36, .074), (.415, .076), (.420, .068)], M['hierro'], 'pierna.L', 16, onda=.001)
    for z, r in ((.17, .063), (.27, .071), (.365, .077)):
        P.pierna(c, 'correa.p', [(z - .012, r - .004), (z - .010, r + .003), (z + .010, r + .004), (z + .012, r - .003)], M['cuero'], 'pierna.L', 14)
    # Podón de asta: la misma hoja, tres veces más grande
    o, e1, e2 = espejo(P.PUNO), F, espejo(D)
    c.tubo('asta', [o + e1 * x for x in rango(-1.08, .74, 14)], [.0165 + .0012 * math.sin(i * 2.3) for i in range(15)], M['madera'], 'mano.R', 10)
    c.torno('regaton', [(.001, -.05), (.012, -.03), (.021, 0), (.021, .05), (.017, .055)], o - e1 * 1.08, e1, M['hierro'], 'mano.R', 10)
    for x in (.52, .66, .74):
        c.torno('casquillo', [(.018, -.016), (.0235, -.013), (.0235, .013), (.018, .016)], o + e1 * x, e1, M['hierro'], 'mano.R', 12)
    for i in range(3):
        c.tubo('vuelta', [o + e1 * (-.10 + i * .018 + a / TAU * .012) + (e2 * math.cos(a) + e1.cross(e2) * math.sin(a)) * .019 for a in rango(0, TAU, 12)], .0052, M['soga'], 'mano.R', 5)
    e2 = e2 * .63 - e1.cross(e2) * .78  # el gancho mira hacia afuera
    h = hoja(c, 'hoja', [(.72, -.030), (.82, -.060), (.93, -.090), (1.03, -.086), (1.15, -.030), (1.235, .075), (1.262, .225)], [(.72, .026), (.82, .046), (.90, .054), (.975, .062), (1.055, .092), (1.135, .148), (1.252, .230)], o, e1, e2, .0075, M['filo'], 'mano.R')
    hoja(c, 'pua', [(.90, -.075), (.93, -.115), (.945, -.175)], [(.975, -.080), (.965, -.120), (.948, -.178)], o, e1, e2, .006, M['filo'], 'mano.R')
    n = e1.cross(e2)
    for s in (-1, 1):
        c.calco('marca.h', h, marca(.100, .12), M['bronce'], saca=.0014, **vista(o + e1 * .925 - e2 * .010, n * s, -e2))
    # La soga con lazo, en la mano izquierda
    q, baja, lado = P.PUNO, D, F
    x_ = baja.cross(lado).normalized()
    for k in range(4):
        rx, rz = .070 + .010 * azar(k * 1.7, 2), .150 + .022 * azar(k * 2.3, 5)
        c.tubo('lazada', [q + x_ * (.012 * (k - 1.5)) + lado * math.sin(a) * rx + baja * (rz - math.cos(a) * rz) for a in rango(0, TAU, 24)], .0105, M['soga'], 'soga', 7, angulo=80)
    c.tubo('lazo', [q + lado * (.030 + .10 * math.sin(a)) + x_ * .030 + baja * (.44 - math.cos(a) * .12) for a in rango(-.0, TAU, 24)], .0110, M['soga'], 'lazo', 7, angulo=80)
    c.tubo('cabo', [q + x_ * .012, q + lado * .028 + x_ * .026 + baja * .18, q + lado * .030 + x_ * .030 + baja * .325], .0110, M['soga'], 'lazo', 7)
    for i in range(5):
        p = q + lado * .030 + x_ * .030 + baja * (.262 + i * .016)
        c.tubo('nudo', [p + (lado * math.cos(a) + x_ * math.sin(a)) * .0165 for a in rango(0, TAU, 10)], .0085, M['soga'], 'lazo', 6)


# ---------- posturas ----------
def sujeta(P):
    def fn(p, M):
        C = M['pecho']
        r3 = C.to_3x3()
        manos = {l: P.en_mano(l, C @ Vector(p['mano_' + l][0]), r3 @ Vector(p['mano_' + l][1]), r3 @ Vector(p['mano_' + l][2])) for l in 'LR'}
        if p.get('dos', 0) > .001:  # la izquierda también agarra el asta, más atrás
            asta = (r3 @ Vector(p['mano_R'][1])).normalized()
            manos['L'] = manos['L'].lerp(P.en_mano('L', manos['R'] @ espejo(P.PUNO) - asta * p['agarra'], asta, r3 @ Vector((-.25, -.85, -.25))), p['dos'])
        if p.get('fija', 0) > .001:  # el asta se queda plantada en el suelo aunque el cuerpo se mueva
            manos['R'] = manos['R'].lerp(Matrix.Translation((0, 0, p['alza'])) @ PLANTADA, p['fija'])
        return manos
    return fn


def marco(d, f):
    d = Vector(d).normalized()
    f = (Vector(f) - d * Vector(f).dot(d)).normalized()
    return Matrix((d, f, d.cross(f))).transposed()


def cuelga(P, M, reposo_, d, f, tam=1.0):
    """Lo que pende del puño izquierdo: d es hacia dónde cae y f, hacia dónde da su cara."""
    return Matrix.Translation(M['mano.L'] @ P.PUNO) @ (marco(d, f) @ marco(reposo_, F).transposed()).to_4x4() @ Matrix.Scale(max(tam, .001), 4) @ Matrix.Translation(-P.PUNO)


def volando(p):
    """Rumbo de lo que gira en la mano: cae a plomo o, si se tiende, va de lado alrededor de ella."""
    a, t = math.radians(p.get('vuelta', 0)), p.get('tiende', 0)
    fuera, sigue = Vector((math.sin(a), -math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
    return fuera * t + Vector((0, 0, -1)) * (1 - t), sigue * t + F * (1 - t)


def pose_bandido(p):
    M = B.pose(p)
    q = Vector((.215, -.190, .755))
    M['colgado'] = M['tela1a'] @ Matrix.Translation(q) @ Matrix.Scale(max(p.get('colgado', 1), .001), 4) @ Matrix.Translation(-q)
    M['garfio'] = cuelga(B, M, (0, 0, -1), *volando(p), p.get('garfio', 0))
    return M


def pose_jefe(p):
    M = J.pose(p)
    t = p.get('t', 0) * TAU
    M['soga'] = cuelga(J, M, D, (.03 * math.sin(t), .03 * math.cos(t), -1), F)
    M['lazo'] = cuelga(J, M, D, *volando(p), p.get('lazo', 1))
    return M


B.sujeta, J.sujeta = sujeta(B), sujeta(J)
baja = Vector((0, 0, -.2))
B.extras = [('colgado', (.215, -.190, .755), (.215, -.190, .555), None), ('garfio', B.PUNO, B.PUNO + baja, None)]
J.extras = [('soga', J.PUNO, J.PUNO + baja, None), ('lazo', J.PUNO, J.PUNO + baja, None)]
# Agachado, con los pies abiertos y el brazo libre tanteando
ACECHA = dict(cadera=(0, -.02, -.155), yaw=-14, torso=6, inclina=26, ladea=2, cabeza=12, mira=-20, pie_i=((.225, -.25, .087), 0.0, 16.0), pie_d=((-.215, .20, .087), 0.0, 34.0), viento=1.4,
              mano_R=((-.330, -.300, 1.045), (-.55, -.80, .10), (-.25, -.45, -.85)), mano_L=((.440, -.190, 1.080), (-.15, -1, .1), (.50, -.35, -.80)), codo_R=(-.8, .5, -.4), codo_L=(.9, .4, -.3))
# De pie, sin prisa, con el asta plantada
MANDA = dict(cadera=(.010, 0, -.018), yaw=9, torso=4, inclina=-2, ladea=-1.5, cabeza=-10, mira=5, pie_i=((.185, -.12, .087), 0.0, 20.0), pie_d=((-.165, .09, .087), 0.0, 28.0), viento=1.6,
             mano_R=((-.430, -.185, 1.215), (-.05, .04, 1), (-.55, -.84, 0)), mano_L=((.400, -.090, .930), (.10, -1, .05), (.22, -.10, -1)), codo_R=(-.9, .5, -.5), codo_L=(.9, .5, -.2))


PLANTADA = J.sujeta({**MANDA}, J.pose({**MANDA, 'fija': 0}))['R']


def armar(construir, P, pose, postura, M, nombre, lugar, rumbo, tam=1.0):
    c = Cuerpo()
    construir(c, M)
    arm = esqueleto(P.huesos(), nombre)
    vestir(arm, c.piezas)
    poner(arm, pose(postura))
    arm.location, arm.rotation_euler, arm.scale = lugar, (0, 0, math.radians(rumbo)), (tam,) * 3
    return arm


def escena():
    esc = bpy.context.scene
    esc.render.engine, esc.cycles.device = 'CYCLES', 'GPU'
    pref = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            pref.compute_device_type = tipo
        except TypeError:
            continue
        pref.get_devices()
        if any(d.type == tipo for d in pref.devices):
            for d in pref.devices:
                d.use = d.type == tipo
            break
    else:
        esc.cycles.device = 'CPU'
    esc.cycles.samples, esc.cycles.use_denoising = 72, True
    esc.view_settings.view_transform, esc.view_settings.look, esc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .35
    w = esc.world = bpy.data.worlds.new('mundo')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.040, .058, .066, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0

    def luz(p, mira, fuerza, color, lado):
        l = bpy.data.lights.new('luz', 'AREA')
        l.energy, l.color, l.size = fuerza, color, lado
        o = bpy.data.objects.new('luz', l)
        esc.collection.objects.link(o)
        o.location = p
        o.rotation_euler = (Vector(mira) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    luz((-2.6, -3.4, 3.6), (0, 0, 1.1), 420, (1.0, .90, .78), 1.4)
    luz((3.4, -2.2, 2.2), (.3, 0, 1.0), 95, (.62, .82, 1.0), 2.4)
    luz((1.6, 3.4, 3.4), (0, 0, 1.3), 190, (.55, .86, .95), 1.6)
    luz((-3.0, 2.6, 2.8), (0, 0, 1.2), 130, (.70, .85, 1.0), 1.4)
    n = Mat('piso')
    manchas = n.ruido(n.pos, 1.7, 8, .65)
    n.cerrar(n.color((.012, .017, .020), (.036, .046, .050), n.rampa(manchas, .3, .7)), n.rampa(manchas, .3, .7, .55, .85), 0.0, manchas, .02, bisel=0)
    lejos = n.nodo('ShaderNodeVectorMath', {0: n.escala(n.pos, (1, 1, 0))}, sale=1, operation='LENGTH')
    brillo, mezclar = n.t.nodes.new('ShaderNodeEmission'), n.t.nodes.new('ShaderNodeMixShader')
    brillo.inputs[0].default_value = (.040, .058, .066, 1)
    n.pon(mezclar.inputs[0], n.rampa(lejos, 1.6, 5.5))
    n.t.links.new(n.bsdf.outputs[0], mezclar.inputs[1])
    n.t.links.new(brillo.outputs[0], mezclar.inputs[2])
    n.t.links.new(mezclar.outputs[0], n.salida.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60)
    bpy.context.object.data.materials.append(n.m)


def foto(nombre, desde, mira, lente, ancho, alto):
    esc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    cam.location, cam.data.lens = desde, lente
    cam.rotation_euler = (Vector(mira) - Vector(desde)).to_track_quat('-Z', 'Y').to_euler()
    esc.camera, esc.render.resolution_x, esc.render.resolution_y = cam, ancho, alto
    esc.render.filepath = os.path.join(SALIDA, f'{nombre}.png')
    bpy.ops.render.render(write_still=True)


PERSONAJES = {'bandido': (bandido, B, pose_bandido, lambda: hb.bandido(ACECHA), hb.ZANCADA_B, ('colgado', 'garfio')), 'jefe': (jefe, J, pose_jefe, lambda: hb.jefe(MANDA), hb.ZANCADA_J, ('lazo',))}


def al_juego(nombre):
    construir, P, pose, animaciones, zancada, crecen = PERSONAJES[nombre]
    exportar(nombre, lambda: (lambda M: (M, M.mats))(materiales()), construir, P.huesos(), pose, animaciones(), zancada, crecen)


if __name__ == '__main__':
    pide = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if pide and pide[0] in PERSONAJES:
        al_juego(pide[0])
        sys.exit()
    pide = pide or ['par', 'aerea', 'espalda']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(SALIDA, exist_ok=True)
    M = materiales()
    escena()
    armar(bandido, B, pose_bandido, ACECHA, M, 'Bandido', (-.80, -.10, 0), -12)
    armar(jefe, J, pose_jefe, MANDA, M, 'Jefe', (.62, .10, 0), 6, 1.10)
    if 'aerea' in pide:
        for h, x, y, g in (('baluarte', -1.0, -1.9, 170), ('ballestera', .8, -2.0, 190)):
            antes = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(AQUI, f'../public/heroes/{h}.glb'))
            for o in set(bpy.data.objects) - antes:
                if not o.parent:
                    o.rotation_mode = 'XYZ'
                    o.location, o.rotation_euler = (x, y, 0), (0, 0, math.radians(g))
    if 'par' in pide:
        foto('par', (0, -6.6, 1.45), (-.13, 0, 1.24), 72, 1400, 1450)
    if 'caras' in pide:
        foto('caras', (.70, -3.4, 1.60), (.62, 0, 1.45), 100, 1000, 1000)
    if 'espalda' in pide:
        foto('espalda', (1.6, 6.2, 2.0), (0, 0, 1.05), 60, 1300, 1200)
    if 'aerea' in pide:
        foto('aerea', (0, -9.5, 13.5), (0, -.8, .5), 95, 1100, 900)
    print('LISTO', SALIDA, ', '.join(pide))
