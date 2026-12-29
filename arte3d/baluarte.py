"""El Baluarte: yelmo de cubo con respiraderos, tabardo vino con su marca bordada, maza y un trozo de campana por escudo. Mira hacia -Y, mide en metros y su izquierda es +X.
Uso: npm run heroe -- baluarte"""
import math
import os
import sys
import bpy
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import materiales as mt  # noqa: E402
from comun import TAU, Mat, azar, linea, mezcla, paralela, rango, simbolo, suave, tramos, vista, volteado  # noqa: E402
from habilidades_baluarte import habilidades  # noqa: E402
from taller import dos_huesos, exportar, giro  # noqa: E402

# Articulaciones del lado izquierdo; el derecho es su espejo.
HOMBRO, BRAZO, ANTEBRAZO = Vector((0.250, 0.012, 1.480)), 0.285, 0.262
ABRE = math.radians(24)
D, O, F = Vector((math.sin(ABRE), 0, -math.cos(ABRE))), Vector((math.cos(ABRE), 0, math.sin(ABRE))), Vector((0, -1, 0))
CODO = HOMBRO + D * BRAZO
MUNECA = CODO + D * ANTEBRAZO
PUNO = MUNECA + D * 0.082 - O * 0.014
CADERA, RODILLA, TOBILLO = Vector((0.118, 0.0, 0.93)), Vector((0.136, -0.012, 0.505)), Vector((0.146, 0.022, 0.095))
CINTURA = 1.045
GRUESO = 1.17  # qué tan robustos son brazos y piernas
ESCUDO = Vector((0.43, -0.42, 1.04))  # centro del agarre
TELAS = [math.radians(a) for a in range(0, 360, 45)]


def en_brazo(s, g, r, aplanar=1.0):
    return HOMBRO + D * s + O * (math.cos(g) * r) + F * (math.sin(g) * r * aplanar)


# ---------- materiales ----------
def materiales():
    M = {}

    def acero(nombre):
        m = Mat(nombre)
        p = m.pos
        manchas = m.ruido(p, 5, 8, 0.65)
        grano = m.ruido(p, 38, 6, 0.7)
        rayas = m.ruido(m.escala(p, (30, 30, 260)), 1.0, 4, 0.7)
        rayas2 = m.ruido(m.escala(p, (240, 60, 26)), 1.0, 4, 0.7)
        filo = m.mat('MULTIPLY', m.orilla(0.007), m.rampa(grano, 0.3, 0.6, 0.35, 1.0))
        rincon = m.hueco(0.045)
        oxido = m.mat('MULTIPLY', m.rampa(manchas, 0.38, 0.60), m.rampa(grano, 0.32, 0.54), limitar=True)
        oxido = m.mat('MAXIMUM', m.mat('MULTIPLY', oxido, 0.45), m.mat('MULTIPLY', rincon, m.rampa(grano, 0.3, 0.55)))
        c = m.color((0.058, 0.051, 0.045), (0.150, 0.134, 0.116), m.rampa(manchas, 0.3, 0.7))
        c = m.color(c, (0.24, 0.225, 0.205), m.mat('MULTIPLY', m.rampa(rayas, 0.6, 0.72), 0.7))
        c = m.color(c, (0.04, 0.036, 0.034), m.mat('MULTIPLY', m.rampa(rayas2, 0.62, 0.74), 0.6))
        c = m.color(c, (0.098, 0.047, 0.022), oxido)
        c = m.color(c, (0.52, 0.49, 0.44), m.mat('MULTIPLY', filo, 0.85))
        rug = m.mat('ADD', m.rampa(grano, 0.25, 0.75, 0.33, 0.60), m.mat('MULTIPLY', oxido, 0.35), limitar=True)
        metal = m.mat('SUBTRACT', 0.95, m.mat('MULTIPLY', oxido, 0.6), limitar=True)
        golpes = m.nodo('ShaderNodeTexVoronoi', {'Vector': m.nodo('ShaderNodeVectorMath', {0: p, 1: m.nodo('ShaderNodeVectorMath', {0: m.nodo('ShaderNodeTexNoise', {'Vector': p, 'Scale': 9.0}, sale=1), 1: (0.06, 0.06, 0.06)}, operation='MULTIPLY')}, operation='ADD'), 'Scale': 15.0}, feature='SMOOTH_F1')
        alto = m.mat('ADD', m.mat('MULTIPLY', golpes, 0.5), m.mat('ADD', m.mat('MULTIPLY', grano, 0.09), m.mat('MULTIPLY', m.rampa(rayas, 0.6, 0.72), -0.05)))
        M[nombre] = (m, m.cerrar(c, rug, metal, alto, 0.006))

    acero('acero')

    # Cota de malla: hileras de anillos traslapados.
    m = Mat('malla')
    u, v, _ = m.ejes(m.loc)
    paso = 0.026
    alturas = []
    for k in (0.0, 0.5):
        fu = m.mat('SUBTRACT', m.mat('FRACT', m.mat('ADD', m.mat('DIVIDE', u, paso), k)), 0.5)
        fv = m.mat('SUBTRACT', m.mat('FRACT', m.mat('ADD', m.mat('DIVIDE', v, paso), k)), 0.5)
        r = m.mat('SQRT', m.mat('ADD', m.mat('MULTIPLY', fu, fu), m.mat('MULTIPLY', fv, fv)))
        aro = m.rampa(m.mat('ABSOLUTE', m.mat('SUBTRACT', r, 0.37)), 0.13, 0.02)
        alturas.append(m.mat('MULTIPLY', aro, m.rampa(m.mat('MULTIPLY', fv, 1.0 if k else -1.0), -0.5, 0.5, 0.65, 1.0)))
    aros = m.mat('MAXIMUM', *alturas)
    sucio = m.ruido(m.pos, 7, 6, 0.6)
    c = m.color((0.012, 0.011, 0.011), m.color((0.17, 0.165, 0.16), (0.12, 0.075, 0.045), m.rampa(sucio, 0.5, 0.7)), aros)
    c = m.color(c, (0.42, 0.41, 0.39), m.mat('MULTIPLY', m.rampa(aros, 0.8, 1.0), 0.5))
    M['malla'] = (m, m.cerrar(c, m.mat('SUBTRACT', 0.8, m.mat('MULTIPLY', aros, 0.4)), m.mat('MULTIPLY', aros, 0.85), aros, 0.0028, bisel=0))

    # Tela vino, gastada y con lodo abajo.
    m = Mat('tela')
    p = m.pos
    z = m.ejes(p)[2]
    u, v, _ = m.ejes(m.loc)
    fibras = m.ruido(m.escala(m.loc, (420, 60, 1)), 1.0, 4, 0.7)
    trama = m.mat('MULTIPLY', m.mat('ADD', m.mat('SINE', m.mat('MULTIPLY', u, 1500.0)), m.mat('SINE', m.mat('MULTIPLY', v, 1500.0))), 0.25)
    manchas = m.ruido(p, 6, 8, 0.65, 0.4)
    arrugas = m.ruido(m.escala(m.loc, (26, 5, 1)), 1.0, 5, 0.55, 0.8)
    c = m.color((0.024, 0.0044, 0.0062), (0.086, 0.0120, 0.0160), m.rampa(manchas, 0.3, 0.72))
    c = m.color(c, (0.17, 0.034, 0.034), m.mat('MULTIPLY', m.rampa(fibras, 0.52, 0.75), 0.45))
    c = m.color(c, (0.012, 0.003, 0.004), m.mat('MULTIPLY', m.rampa(arrugas, 0.52, 0.30), 0.8))
    lodo = m.mat('MULTIPLY', m.rampa(z, 0.62, 0.24), m.rampa(manchas, 0.36, 0.6))
    c = m.color(c, (0.045, 0.032, 0.024), m.mat('MULTIPLY', lodo, 0.85))
    c = m.color(c, (0.20, 0.075, 0.062), m.mat('MULTIPLY', m.orilla(0.006), 0.5))
    alto = m.mat('ADD', m.mat('ADD', m.mat('MULTIPLY', arrugas, 2.6), m.mat('MULTIPLY', trama, 0.07)), m.mat('MULTIPLY', fibras, 0.12))
    M['tela'] = (m, m.cerrar(c, 0.88, 0.0, alto, 0.006, bisel=0))
    oro = mt.Muestrario()
    mt.bordado(oro)
    M['bordado'] = (oro.mats['bordado'], oro['bordado'])

    m = Mat('cuero')
    manchas, grano = m.ruido(m.pos, 14, 7, 0.65), m.ruido(m.pos, 170, 4, 0.6)
    c = m.color((0.028, 0.019, 0.014), (0.085, 0.055, 0.038), m.rampa(manchas, 0.35, 0.68))
    c = m.color(c, (0.21, 0.145, 0.10), m.mat('MULTIPLY', m.orilla(0.005), 0.75))
    M['cuero'] = (m, m.cerrar(c, m.rampa(grano, 0.3, 0.7, 0.48, 0.72), 0.0, m.mat('ADD', m.mat('MULTIPLY', manchas, 0.5), m.mat('MULTIPLY', grano, 0.35)), 0.0025))

    def bronce(nombre, con_arte):
        m = Mat(nombre)
        manchas, grano = m.ruido(m.pos, 9, 8, 0.68), m.ruido(m.pos, 60, 6, 0.7)
        c = m.color((0.050, 0.043, 0.030), (0.15, 0.10, 0.05), m.rampa(manchas, 0.36, 0.66))
        alto, brillo = m.mat('MULTIPLY', grano, 0.12), m.rampa(grano, 0.5, 0.75)
        if con_arte:
            def imagen(archivo, espacio):
                im = bpy.data.images.load(os.path.join(AQUI, 'texturas', archivo))
                im.colorspace_settings.name = espacio
                n = m.t.nodes.new('ShaderNodeTexImage')
                n.image, n.extension = im, 'EXTEND'
                m.pon(n.inputs[0], m.loc)
                return n.outputs[0]
            pintado, relieve = imagen('escudo_color.png', 'sRGB'), imagen('escudo_relieve.png', 'Non-Color')
            brillo = m.rampa(relieve, 0.2, 0.55)
            c = m.color(m.color((0, 0, 0), pintado, 1.0), (2.9, 2.25, 1.45), 1.0, 'MULTIPLY')
            c = m.color(c, (0.21, 0.135, 0.058), m.mat('MULTIPLY', m.rampa(relieve, 0.10, 0.5), 0.55))
            alto = m.mat('ADD', m.mat('MULTIPLY', relieve, 1.6), m.mat('MULTIPLY', grano, 0.05))
        verdin = m.mat('MULTIPLY', m.rampa(manchas, 0.52, 0.68), m.mat('SUBTRACT', 1.0, brillo))
        c = m.color(c, (0.045, 0.085, 0.072), m.mat('MULTIPLY', verdin, 0.22 if con_arte else 0.6))
        c = m.color(c, (0.50, 0.34, 0.16), m.mat('MULTIPLY', m.orilla(0.008), 0.8))
        M[nombre] = (m, m.cerrar(c, m.mat('SUBTRACT', 0.68, m.mat('MULTIPLY', brillo, 0.28)), m.rampa(brillo, 0, 1, 0.45, 0.9), alto, 0.010 if con_arte else 0.004))
    bronce('bronce', False)
    bronce('escudo', True)

    def simple(nombre, a, b, rug, metal=0.0, alto=0.002, escala=30):
        m = Mat(nombre)
        n = m.ruido(m.pos, escala, 6, 0.65)
        M[nombre] = (m, m.cerrar(m.color(m.color(a, b, m.rampa(n, 0.32, 0.68)), tuple(min(1, x * 2.2) for x in b), m.mat('MULTIPLY', m.orilla(0.003), 0.5)), rug, metal, n, alto, bisel=0.002))
    simple('hueco', (0.002, 0.002, 0.002), (0.004, 0.004, 0.004), 0.95)
    return {k: v[1] for k, v in M.items()}, {k: v[0] for k, v in M.items()}


# ---------- pesos ----------
def peso_torso(p):
    a, b = suave(1.02, 1.14, p.z), suave(1.16, 1.32, p.z)
    return {'cadera': 1 - a, 'columna': a * (1 - b), 'pecho': a * b}


def peso_falda(p):
    g, w = math.atan2(p.x, -p.y) % TAU, {}
    baja = suave(1.03, 0.90, p.z)
    fondo = suave(0.80, 0.52, p.z)
    k = g / TAU * 8
    i, f = int(k) % 8, k - int(k)
    f = f * f * (3 - 2 * f)
    for j, q in ((i, 1 - f), ((i + 1) % 8, f)):
        w[f'tela{j}a'] = baja * (1 - fondo) * q
        w[f'tela{j}b'] = baja * fondo * q
    w['cadera'] = 1 - baja
    return w


# ---------- piezas ----------
def construir(c, M):
    acero, malla, tela, cuero = M['acero'], M['malla'], M['tela'], M['cuero']

    def anillo(perfil, material, nombre, pesos, lados=28, pliegue=lambda z: 0, exp=2.3, abajo=None, **k):
        """Superficie cerrada alrededor del cuerpo. perfil: (z, radio en x, radio en y, corrimiento en y)."""
        zs = [p[0] for p in perfil]
        medio_r = sum(p[1] + p[2] for p in perfil) / len(perfil) / 2

        def fn(u, i):
            z, rx, ry, dy = perfil[i]
            g = u * TAU
            s, co = math.sin(g), math.cos(g)
            q = (abs(s) ** exp + abs(co) ** exp) ** (-1 / exp)
            n = pliegue(z) * azar(s * 3.1 + 4, co * 3.1, z * 2.2)
            zz = z + (abajo(g) if abajo and i == 0 else 0)
            return Vector((s * q * (rx + n), -co * q * (ry + n) + dy, zz)), (g * medio_r, z)
        return c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(zs))), material, pesos, cu=True, **k)

    # Torso de tela sobre la armadura
    pecho = anillo([(1.02, .196, .152, 0), (1.065, .200, .155, 0), (1.10, .214, .168, .002), (1.17, .226, .178, .002), (1.25, .246, .188, .002), (1.33, .262, .192, .004), (1.41, .260, .180, .008), (1.475, .228, .152, .012), (1.512, .186, .132, .014), (1.528, .164, .121, .014)], tela, 'torso', peso_torso, 40, lambda z: .030 * suave(1.07, 1.16, z) * suave(1.50, 1.40, z))
    anillo([(1.518, .170, .122, .014), (1.545, .146, .115, .013), (1.575, .118, .107, .012), (1.62, .104, .104, .010)], malla, 'gola', 'pecho', 26)

    frente = vista((0, 0, 1.345))
    c.calco('marca', pecho, simbolo('baluarte', .172), M['bordado'], **frente)
    greca = [(-.268, .040), (-.186, .046), (-.186, .006), (-.128, .006), (-.124, -.026), (-.086, -.038), (-.062, -.132)]
    for k in (0, 1):
        g = linea(paralela(greca, k * .018), .0068)
        for lado in (g, volteado(g)):
            c.calco('greca', pecho, lado, M['bordado'], **frente)
    # Escote con dobladillo; dentro asoma la malla
    c.tubo('escote', [Vector((math.sin(g) * .167, -math.cos(g) * .124 + .014, 1.528 + .004 * azar(math.sin(g) * 4, math.cos(g) * 4))) for g in rango(0, TAU, 30)], .0075, tela, 'pecho', 6, angulo=80)

    # Yelmo de guerra: un cubo de hierro remachado, casi plano arriba, con rendija larga y respiraderos en cruz. El cuello va en malla.
    c.torno('cuello', [(.112, 1.530), (.099, 1.560), (.091, 1.60), (.088, 1.66)], (0, .010, 0), (0, 0, 1), malla, 'pecho', 22)
    perfil = [(.1235, 1.5975), (.1280, 1.6010), (.1272, 1.6075), (.1200, 1.6150), (.1135, 1.6290), (.1090, 1.6480), (.1060, 1.6720), (.1045, 1.6960), (.1036, 1.7130), (.1034, 1.7185), (.1030, 1.7205), (.1024, 1.7435), (.1022, 1.7455), (.1018, 1.7520),
              (.1006, 1.7740), (.0992, 1.7960), (.0984, 1.8030), (.0950, 1.8060), (.0905, 1.8165), (.0800, 1.8275), (.0600, 1.8345), (.0320, 1.8380), (.0009, 1.8390)]
    corte, costura = 1.02, 1.55
    gs = sorted({0.0} | {s * g for s in (-1, 1) for g in (.045, .10, .25, .45, .65, .85, corte, 1.14, 1.35, costura, costura + .05, 1.85, 2.15, 2.45, 2.80, math.pi)})
    ranura = (10, gs.index(-corte), gs.index(corte))

    def casco(g, r, z):
        """La cara es más honda que la nuca, baja un poco al frente y lleva una nervadura al centro, bajo la rendija."""
        frente_ = max(0, math.cos(g)) ** 2
        r *= 1.10 + .085 * suave(1.665, 1.600, z)  # ancho como un cubo, con la orilla abierta
        r += .0030 * (abs(g) <= costura + .001) * suave(1.808, 1.802, z)  # la placa de la cara monta sobre la de atrás
        r += .0065 * math.exp(-(g / .075) ** 2) * suave(1.719, 1.712, z)
        r += .0016 * azar(math.sin(g) * 2.4, math.cos(g) * 2.4, z * 17)  # abolladuras
        return Vector((math.sin(g) * r, -math.cos(g) * r * (1.10 if math.cos(g) > 0 else 1.05) + .006, z - .024 * frente_ * suave(1.70, 1.60, z)))

    def yelmo(g, k):
        r, z = perfil[k]
        r += .0032 if 9 <= k <= 12 and abs(g) < corte + .13 else 0  # el marco de la rendija
        return casco(g, r, z), (g * .112, z)
    cubo = c.superficie('yelmo', yelmo, gs, list(range(len(perfil))), acero, 'cabeza', saltar=lambda i, j: j == ranura[0] and ranura[1] <= i < ranura[2], grosor=.006, angulo=34)
    c.torno('sombra', [(0.001, 1.644), (0.110, 1.639), (0.106, 1.697), (0.103, 1.751), (0.078, 1.796), (0.001, 1.805)], (0, .006, 0), (0, 0, 1), M['hueco'], 'cabeza', 20, mira=None)

    def cruz(x, z, r):
        """Un respiradero: cuatro puntas, en las medidas locales del yelmo."""
        return [t for a, b in ((r, r * .34), (r * .34, r)) for q in [[Vector(v) for v in ((x - a, -z), (x, -z - b), (x + a, -z), (x, -z + b))]] for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]])]
    aire = [cruz(s * g * .112, z, r) for s in (-1, 1) for g, z, r in ((.27, 1.694, .0080), (.50, 1.697, .0095), (.74, 1.692, .0080), (.38, 1.672, .0080), (.62, 1.671, .0080), (.27, 1.650, .0080), (.50, 1.648, .0095), (.74, 1.651, .0080))]
    c.calco('aire', cubo, [t for x in aire for t in x], M['hueco'])

    def en_yelmo(g, z):
        return casco(g, tramos(z, sorted((q[1], q[0]) for q in perfil)) + .0005, z), Vector((math.sin(g), -math.cos(g), .05))
    clavos = [(g, 1.7965) for g in rango(-math.pi, math.pi, 16)[:-1]] + [(g, 1.6245) for g in rango(-math.pi, math.pi, 16)[:-1]] + [(s * (costura - .09), z) for s in (-1, 1) for z in (1.655, 1.690, 1.725, 1.760)] + [(s * g, 1.7560) for s in (-1, 1) for g in (.30, .90)]
    c.remaches('rem.yelmo', [en_yelmo(g, z) for g, z in clavos], acero, 'cabeza', .0046)

    # Hombreras: dos placas encimadas y tres láminas, con cresta al centro
    eje = (O * .86 + Vector((0, 0, 1)) * .30).normalized()
    b1, C0 = F, HOMBRO + Vector((-.016, 0, -.024))
    b2 = eje.cross(b1).normalized()
    if b2.z < 0:
        b2 = -b2

    def cresta(g, ancho=.42):
        """1 en el filo que baja por fuera del hombro y 0 lejos de él."""
        return math.exp(-(((g + math.pi) % TAU - math.pi) / ancho) ** 2)

    def cupula(g, a, saca=0.0):
        # Cada placa sale un poco más que la de arriba y termina en un labio.
        placa = .016 * suave(1.02, 1.05, a) + sum(.007 * suave(q - .07, q - .045, a) * suave(q + .008, q, a) for q in (1.02, 1.47))
        r = .172 + saca + placa + .022 * cresta(g - math.pi) * suave(.15, .9, a)
        e = 1 + .13 * abs(math.sin(g))
        return C0 + eje * math.cos(a) * r * .98 + (b1 * math.sin(g) * e + b2 * math.cos(g)) * math.sin(a) * r, (g * .12 * max(.15, math.sin(a)), a * .170)
    hom = {'hombro.L': 1.0}
    c.superficie('hombrera', lambda u, a: cupula(u * TAU, a), rango(0, 1, 32), [.03, .20, .40, .60, .80, .95, .975, 1.02, 1.055, 1.22, 1.40, 1.425, 1.47, 1.50], acero, lambda p: hom, cu=True, grosor=.009, espejo=True, invertir=True, angulo=30)
    c.remaches('rem.hombrera', [(cupula(g, 1.33)[0], cupula(g, 1.33)[0] - C0) for g in rango(0, TAU, 14)[:-1]], acero, 'hombro.L', .0075, espejo=True)

    def lamina(nombre, s0, s1, r0, r1, abre, hueso, lados=12, borde=.004, material=acero, giro=0.0, pico=0.0):
        vs = [0, .08, .16, .55, .86, .90, 1]

        def fn(g, v):
            r = mezcla(r0, r1, v) * GRUESO + (borde if v < .1 or v > .88 else 0)
            baja = pico * math.exp(-(g / .55) ** 2)  # la orilla de abajo hace punta al centro
            return en_brazo(mezcla(s0, s1, v) + baja * v, g + giro, r + baja * .30 * v, 1.06), (g * r, v * (s1 - s0))
        c.superficie(nombre, fn, rango(-abre, abre, lados), vs, material, hueso, grosor=.006, espejo=True, invertir=True, angulo=32)
        c.remaches('rem.' + nombre, [(en_brazo(mezcla(s0, s1, .93), g + giro, r1 * GRUESO + borde, 1.06), O * math.cos(g + giro) + F * math.sin(g + giro)) for g in (-abre * .9, -abre * .45, 0, abre * .45, abre * .9)], material, hueso, .005, espejo=True)
    medio = lambda p: {'hombro.L': .5, 'brazo.L': .5}
    lamina('lam1', .080, .150, .132, .148, 1.95, medio, 16, .006, pico=.022)
    lamina('lam2', .132, .200, .118, .132, 1.85, 'brazo.L', 16, .006, pico=.024)
    lamina('lam3', .182, .246, .101, .113, 1.7, 'brazo.L', 16, .006, pico=.024)

    def brazo(nombre, perfil, material, hueso, lados=14, aplanar=1.0, quilla=0.0, **k):
        def fn(u, i):
            s, r = perfil[i][0], perfil[i][1] * GRUESO
            g = u * TAU
            return en_brazo(s, g, r + quilla * math.exp(-((g + math.pi) % TAU - math.pi) ** 2 / .05), aplanar), (g * .078, s)
        c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, hueso, cu=True, espejo=True, invertir=True, **k)
    codo = lambda p: {'brazo.L': 1 - suave(.25, .32, (p - HOMBRO).dot(D)), 'antebrazo.L': suave(.25, .32, (p - HOMBRO).dot(D))}
    brazo('manga', [(.02, .070), (.10, .078), (.18, .074), (.25, .066), (.29, .062), (.34, .060)], malla, codo)
    # Codera
    ec = (O * .72 - F * .69).normalized()
    e1 = D
    e2 = ec.cross(e1)

    def codera(g, a):
        r = .090 + (.005 if a > 1.25 else 0) + .010 * math.exp(-(a / .25) ** 2)
        ala = 1 + .35 * max(0, -math.cos(g - math.pi / 2)) ** 3 * suave(.7, 1.3, a)
        return CODO + ec * math.cos(a) * r + (e1 * math.cos(g) + e2 * math.sin(g) * ala) * math.sin(a) * r, (g * .05 * max(.15, math.sin(a)), a * .076)
    dobla = lambda p: {'brazo.L': .5, 'antebrazo.L': .5}
    c.superficie('codera', lambda u, a: codera(u * TAU, a), rango(0, 1, 18), [.04, .4, .8, 1.15, 1.26, 1.29, 1.42], acero, dobla, cu=True, grosor=.006, espejo=True, invertir=True, angulo=32)
    lamina('cod1', .222, .262, .079, .083, 1.9, 'brazo.L', 10, giro=-.5)
    lamina('cod2', .318, .356, .080, .074, 1.9, 'antebrazo.L', 10, giro=-.5)
    brazo('avambrazo', [(.335, .064), (.340, .070), (.352, .070), (.358, .066), (.40, .066), (.45, .058), (.49, .051), (.52, .048)], acero, 'antebrazo.L', 16, 1.0, .008)
    brazo('puno.vuelta', [(.468, .072), (.472, .073), (.482, .070), (.500, .060), (.525, .049), (.545, .045), (.56, .046)], acero, lambda p: {'antebrazo.L': .6, 'mano.L': .4}, 16, 1.0, grosor=.005)

    # Mano cerrada sobre un agarre en el eje F
    def palma(u, i):
        s, a, b, o = [(.545, .030, .036, .004), (.565, .034, .043, .006), (.60, .034, .047, .006), (.632, .028, .047, .004), (.645, .015, .040, 0)][i]
        g = u * TAU
        q = (abs(math.cos(g)) ** 3 + abs(math.sin(g)) ** 3) ** (-1 / 3)
        return HOMBRO + D * s + O * (o + math.cos(g) * q * a * 1.15 + .006) + F * math.sin(g) * q * b * 1.17, (g * .04, s)
    c.superficie('palma', palma, rango(0, 1, 14), list(range(5)), acero, 'mano.L', cu=True, espejo=True, invertir=True)
    for k, (f, r) in enumerate([(-.040, .0135), (-.0135, .0150), (.0135, .0150), (.040, .0138)]):
        pts = [PUNO + F * f + (O * math.cos(a) + D * math.sin(a)) * (.037 - .003 * (j % 2)) for j, a in enumerate(rango(.25, 3.9, 7))]
        c.tubo(f'dedo{k}', pts, [r * .8, r * 1.12, r, r * 1.1, r, r * 1.05, r * .92, r * .5], acero, 'mano.L', 6, espejo=True)
        c.remaches(f'nudillo{k}', [(PUNO + F * f + O * .052 + D * .012, O + D * .3)], acero, 'mano.L', .009, espejo=True)
    pulgar = [PUNO + F * f + O * a + D * b for f, a, b in ((.030, .004, -.050), (.050, -.014, -.036), (.054, -.034, -.014), (.046, -.042, .012))]
    c.tubo('pulgar', pulgar, [.014, .014, .013, .008], acero, 'mano.L', 6, espejo=True)

    # Maza: una campana de hierro sobre el eje del puño derecho
    G = Vector((-PUNO.x, PUNO.y, PUNO.z))
    c.torno('mango', [(.001, -.150), (.017, -.146), (.024, -.132), (.024, -.122), (.017, -.112), (.0155, -.10), (.0165, .20), (.0175, .262), (.029, .266), (.032, .274), (.032, .290), (.029, .298), (.020, .304), (.023, .335), (.030, .385), (.038, .420)], G, F, acero, 'mano.R', 14, angulo=34)
    maza = c.torno('maza', [(.036, .418), (.047, .424), (.050, .434), (.047, .444), (.046, .450), (.058, .470), (.074, .505), (.087, .550), (.097, .600), (.103, .628), (.104, .632), (.109, .636), (.110, .650), (.108, .664), (.101, .668), (.082, .690), (.058, .701), (.050, .702), (.050, .712), (.040, .726), (.001, .731)], G, F, acero, 'mano.R', 28, angulo=30)
    for lado in (-1, 1):  # la marca va por los dos lados, con las torres hacia la mano
        n = Vector((-D.x, D.y, D.z)) * lado
        c.calco('marca.maza', maza, simbolo('baluarte', .125), M['bordado'], **vista(G + F * .566 + n * .09, n, -F))
    for d in (-.085, .085):
        c.torno(f'aro{d}', [(.0155, d - .008), (.0205, d - .006), (.0205, d + .006), (.0155, d + .008)], G, F, cuero, 'mano.R', 12)

    # Falda de malla y tiras de tela rasgada
    def orilla_malla(g):
        return -.05 * abs(azar(math.sin(g) * 4, math.cos(g) * 4, 2)) - .02 * abs(math.sin(g * 9))
    anillo([(.60, .262, .232, .004), (.72, .252, .216, .004), (.84, .236, .194, .002), (.95, .216, .170, 0), (1.05, .194, .150, 0)], malla, 'faldar', peso_falda, 34, lambda z: .012, 2.0, orilla_malla)

    def tira(n, centro, ancho, largo, capa, vuelo, viento, recta=0.0):
        nu, nv = 24 if recta else 14, 12 if recta else 9
        cg, an = math.radians(centro), math.radians(ancho)
        largo_ = largo * 1.10

        def fn(u, t):
            g = cg + u * an * (1 - .22 * t * t)
            punta = 1 - .30 * abs(2 * ((u * 2.6 + n * .37) % 1) - 1) ** 1.3 - .16 * abs(azar(u * 5, n * 3.3)) - .35 * max(0, abs(u) - .38) * 2
            if recta:  # panel del frente: orilla pareja, más larga hacia afuera
                punta = .86 + .30 * recta * u - .10 * abs(azar(u * 5, n * 3.3)) - .15 * max(0, azar(u * 13, n * 1.9)) - .05 * abs(azar(u * 31, n))
            q = t * (punta if t > .75 else mezcla(1, punta, t / .75 * .6))
            s, co = math.sin(g), math.cos(g)
            onda = (.45 if recta else 1) * (.036 * math.sin(g * 9 + n * 1.7 + t) + .016 * math.sin(g * 17 + n)) * q
            r = vuelo * q ** .85 + capa + onda
            z = CINTURA - largo_ * q * (1 - .10 * q)
            w = q * q
            return Vector((s * (.200 + r) + viento[0] * w, -co * (.156 + r) + viento[1] * w, z)), ((g - cg) * .3 + n * .5, q * largo)
        us = rango(-.5, .5, nu)
        c.fleco('fleco', [fn(u, 1)[0] for u in us], [fn(u, 1)[0] - fn(u, .92)[0] for u in us], tela, peso_falda, 16, .034, n)
        return c.superficie(f'tira{n}', fn, us, rango(0, 1, nv), tela, peso_falda, angulo=70, mira='eje')
    afuera = [(-100, 66, .98, (-.09, .08)), (-58, 50, .92, (-.05, .03)), (78, 56, .92, (.0, .03)), (122, 60, 1.02, (-.02, .10)), (172, 66, 1.08, (-.05, .18)), (-142, 62, 1.08, (-.12, .18))]
    for n, (g, w, l, v) in enumerate(afuera):
        tira(n, g, w, l, .010 + .006 * (n % 2), .150, v)
    # Los dos paneles del frente dejan ver la malla; el filete baja derecho, da un quiebre y se abre
    filete = [(.016, .045), (.016, .345), (.072, .378), (.076, .462), (.165, .610)]
    for n, centro, ancho, largo, lado in ((20, -33, 60, .84, -1), (21, 40, 58, .88, 1)):
        panel = tira(n, centro, ancho, largo, .020, .150, (.012 * lado, 0), recta=lado)
        dentro = n * .5 - lado * math.radians(ancho) * .15  # medida local de la orilla de adentro
        for k in (0, 1):
            c.calco('filete', panel, linea([(lado * p.x, p.y) for p in paralela([(x, -y) for x, y in filete], -k * .019)], .0066), M['bordado'], corre=(dentro, 0))
    # Faldón corto y roto que asoma bajo el cinto
    for n, centro, ancho in ((31, -66, 84), (32, 36, 46), (33, 88, 78), (34, 170, 86), (35, -122, 60)):
        tira(n, centro, ancho, .15 + .035 * (n % 3), .026, .085, (0, 0), recta=.4)
    for n, (g, w, l, v) in enumerate([(-78, 60, 1.00, (-.07, .05)), (-36, 40, .98, (-.03, .02)), (52, 52, 1.02, (0, .02)), (100, 56, 1.02, (0, .06)), (148, 60, 1.08, (-.03, .13)), (-165, 60, 1.08, (-.06, .15)), (-120, 56, 1.06, (-.09, .10))]):
        tira(n + 8, g, w, l, .001, .128, v)

    # Cinturones
    def cinturon(nombre, z0, cae, lado, alto, saca, cierre=None, material=cuero):
        seccion = [(-.5, 0), (-.5, 1), (.5, 1), (.5, 0)]

        def fn(u, k):
            g = u * TAU
            a, b = seccion[k]
            z = z0 + a * alto - cae * (.5 + .5 * math.cos(g - lado))
            r = saca + b * .007
            return Vector((math.sin(g) * (.200 + r), -math.cos(g) * (.156 + r), z)), (g * .19, a * alto + b * .005)
        c.superficie(nombre, fn, rango(0, 1, 32), [0, 1, 2, 3], material, 'cadera', cu=True, invertir=True)
        c.remaches('rem.' + nombre, [(fn(g / TAU, 1)[0].lerp(fn(g / TAU, 2)[0], .5), Vector((math.sin(g), -math.cos(g), 0))) for g in rango(0, TAU, 18)[:-1]], M['bronce'], 'cadera', .0055)

        def hebilla(g):
            p = fn(g / TAU, 1)[0].lerp(fn(g / TAU, 2)[0], .5)
            n, lado_ = Vector((math.sin(g), -math.cos(g), 0)), Vector((math.cos(g), math.sin(g), 0))
            for a, b, w, h in ((-.5, 0, .007, 1), (.5, 0, .007, 1), (0, .5, 1, .007), (0, -.5, 1, .007), (0, 0, .006, 1)):
                an, al = .046, alto * 1.35
                c.caja('hebilla', p + lado_ * a * an + Vector((0, 0, b * al)) + n * .006, (lado_, (0, 0, 1), n), (w * an if w == 1 else w, h * al if h == 1 else h, .008), acero, 'cadera')
        if cierre is not None:
            hebilla(cierre)
    cinturon('cinto1', 1.070, 0, 0, .046, .010)
    cinturon('cinto2', 1.080, .100, math.radians(78), .040, .032, .34)

    # Argolla de bronce y la punta suelta del cinto
    A = Vector((-.090, -.232, .965))
    c.caja('lazo', A + Vector((0, .004, .030)), ((1, 0, 0), (0, 0, 1), (0, -1, 0)), (.026, .092, .007), cuero, 'tela0a')
    c.tubo('argolla', [A + Vector((math.sin(a) * .031, -.006, math.cos(a) * .031 - .044)) for a in rango(0, TAU, 20)], .0048, M['bronce'], 'tela0a', 7)
    ruta = [Vector(v) for v in ((.066, -.206, 1.010), (.050, -.246, .950), (.018, -.274, .870), (-.022, -.290, .790))]

    def suelta(u, t):
        i = min(int(t), 2)
        p, d = ruta[i].lerp(ruta[i + 1], t - i), (ruta[i + 1] - ruta[i]).normalized()
        l = d.cross(Vector((0, -1, 0))).normalized()
        return p + l * u * .036 * (.55 if t > 2.99 else 1) + Vector((0, -.003 * math.cos(u * 3), 0)), (u * .036, t * .07)
    c.superficie('punta', suelta, [-.5, 0, .5], [0, .5, 1, 1.5, 2, 2.5, 2.88, 3], cuero, 'tela0a', grosor=.006, mira='eje')
    c.remaches('rem.punta', [(suelta(0, t)[0] + Vector((0, -.003, 0)), (0, -1, .2)) for t in (.9, 1.5, 2.1)], M['bronce'], 'tela0a', .005)

    # Piernas
    def pierna(nombre, perfil, material, pesos, lados=16, quilla=0.0, **k):
        def fn(u, i):
            z, r, atras, adelante = perfil[i]
            r *= GRUESO
            t = (z - TOBILLO.z) / (RODILLA.z - TOBILLO.z)
            centro = TOBILLO.lerp(RODILLA, t) if z < RODILLA.z else RODILLA.lerp(CADERA, (z - RODILLA.z) / (CADERA.z - RODILLA.z))
            g = u * TAU
            co = math.cos(g)
            ry = r * (adelante if co > 0 else atras) + quilla * math.exp(-((g + math.pi) % TAU - math.pi) ** 2 / .03)
            return centro + Vector((math.sin(g) * r, -co * ry, 0)), (g * .08, z)
        c.superficie(nombre, fn, rango(0, 1, lados), list(range(len(perfil))), material, pesos, cu=True, espejo=True, **k)
    pierna('quijote', [(.545, .076, 1, 1.05), (.552, .081, 1, 1.05), (.566, .081, 1, 1.05), (.574, .077, 1, 1.05), (.68, .087, 1.02, 1.08), (.80, .096, 1.03, 1.05), (.92, .098, 1.05, 1)], acero, 'muslo.L', 16, .006)
    pierna('greba', [(.112, .054, 1.05, 1.05), (.118, .058, 1.05, 1.05), (.134, .058, 1.05, 1.05), (.142, .051, 1.1, 1.05), (.20, .051, 1.15, 1.06), (.28, .061, 1.28, 1.08), (.355, .068, 1.30, 1.08), (.42, .067, 1.15, 1.1), (.448, .067, 1.08, 1.1), (.454, .073, 1.08, 1.1), (.47, .074, 1.08, 1.1)], acero, 'pierna.L', 18, .010)
    pierna('corva', [(.45, .058, 1, 1), (.505, .060, 1, 1), (.57, .066, 1, 1)], malla, lambda p: {'pierna.L': 1 - suave(.47, .54, p.z), 'muslo.L': suave(.47, .54, p.z)}, 12)

    def rodillera(g, a):
        r = .098 + (.005 if a > 1.2 else 0) + .012 * math.exp(-(a / .3) ** 2)
        ala = 1 + .45 * max(0, math.cos(g)) ** 4 * suave(.6, 1.2, a)
        return RODILLA + Vector((0, .004, .004)) + Vector((0, -1, 0)) * math.cos(a) * r * 1.02 + (Vector((1, 0, 0)) * math.cos(g) * ala + Vector((0, 0, 1)) * math.sin(g) * .92) * math.sin(a) * r, (g * .055 * max(.15, math.sin(a)), a * .083)
    c.superficie('rodillera', lambda u, a: rodillera(u * TAU, a), rango(0, 1, 20), [.04, .4, .8, 1.1, 1.22, 1.25, 1.40], acero, lambda p: {'muslo.L': .5, 'pierna.L': .5}, cu=True, grosor=.006, espejo=True, angulo=32, invertir=True)

    def lam_pierna(nombre, z0, z1, r0, r1, hueso):
        vs = [0, .1, .2, .85, .9, 1]

        def fn(g, v):
            z, r = mezcla(z0, z1, v), mezcla(r0, r1, v) * GRUESO + (.004 if v > .87 else 0)
            t = (z - TOBILLO.z) / (RODILLA.z - TOBILLO.z)
            ce = TOBILLO.lerp(RODILLA, t) if z < RODILLA.z else RODILLA.lerp(CADERA, (z - RODILLA.z) / (CADERA.z - RODILLA.z))
            return ce + Vector((math.sin(g) * r, -math.cos(g) * r * 1.12, 0)), (g * r, z)
        c.superficie(nombre, fn, rango(-1.75, 1.75, 12), vs, acero, hueso, grosor=.005, espejo=True, angulo=32, invertir=True)
        c.remaches('rem.' + nombre, [(fn(g, .95)[0], Vector((math.sin(g), -math.cos(g), 0))) for g in (-1.5, -.8, 0, .8, 1.5)], acero, hueso, .005, espejo=True)
    lam_pierna('lp1', .610, .560, .086, .091, 'muslo.L')
    lam_pierna('lp2', .466, .415, .086, .079, 'pierna.L')
    lam_pierna('lp3', .215, .165, .056, .062, 'pierna.L')
    lam_pierna('lp4', .176, .122, .060, .070, 'pierna.L')

    # Escarpes: la punta va hacia -Y
    pie = [(-.082, .006, .030), (-.078, .030, .070), (-.070, .044, .100), (-.030, .050, .118), (.010, .052, .116), (.045, .054, .108), (.046, .050, .100), (.085, .056, .094), (.086, .052, .086), (.122, .057, .080), (.123, .053, .072), (.158, .054, .064), (.159, .050, .057), (.192, .044, .048), (.216, .028, .034), (.226, .010, .018), (.229, .001, .008)]
    pie = [(a * 1.12, w * 1.25, h * 1.1) for a, w, h in pie]

    def escarpe(u, i):
        a, w, h = pie[i]
        g = mezcla(-1.92, 1.92, u)
        x, z = math.sin(g), math.cos(g)
        q = (abs(x) ** 2.4 + abs(z) ** 2.4) ** (-1 / 2.4)
        return Vector((TOBILLO.x + x * q * w + a * .06, TOBILLO.y - a, max(.004, (z * q * .72 + .28) * h))), (g * .055, a)
    pisa = lambda p: {'pie.L': 1.0}
    c.superficie('escarpe', escarpe, rango(0, 1, 14), list(range(len(pie))), acero, pisa, espejo=True, invertir=True, angulo=30)
    c.superficie('suela', lambda u, i: (Vector((TOBILLO.x + u * pie[i][1] * .98 + pie[i][0] * .06, TOBILLO.y - pie[i][0], .003)), (u * .05, pie[i][0])), [-1, 1], list(range(len(pie))), cuero, pisa, espejo=True)

    # Escudo: el trozo de campana. loc son las coordenadas del arte enderezado.
    alto, ancho, R, g0 = 1.46, .60, .46, .76
    roto = [(0, .138), (.029, .142), (.075, .153), (.11, .149), (.122, .132), (.17, .14), (.188, .123), (.236, .125), (.246, .093), (.27, .089), (.325, .096), (.338, .069), (.346, .058), (.4, .057), (.437, .049), (.497, .052), (.528, .043), (.548, .019), (.59, .011), (.64, .019), (.688, .013), (.735, .021), (.744, .038), (.764, .054), (.809, .063), (.865, .051), (.903, .045), (.968, .043), (1, .049)]
    us = [r[0] for r in roto]
    bandas = [.195, .221, .394, .417, .487, .704, .943]
    lisas = [.31, .455, .595, .83, .985, 1.0]

    def escudo(u, k):
        b = dict(roto)[u]
        filas = [b + .004, .165] + sorted(lisas + [x + d for x in bandas for d in (-.006, 0, .006)])
        v = filas[k]
        sale = .008 if any(abs(v - x) < .001 for x in bandas) else 0
        g = (u - .5) * 2 * g0
        r = R * (1 + .03 * suave(.90, 1.0, v)) + sale
        return ESCUDO + Vector((math.sin(g) * r * ancho * mezcla(1.0, .76, suave(.1, 1, v)) / (2 * R * math.sin(g0)), R * .86 - math.cos(g) * r * .86 - .085, (.30 - v) * alto)), (u, 1 - v)
    nfil = 2 + len(lisas) + len(bandas) * 3
    c.superficie('escudo', escudo, us, list(range(nfil)), M['escudo'], 'escudo', grosor=.030, angulo=45, invertir=True, canto=M['bronce'])

    def reverso(u, k):
        p = escudo(u, [0, 8, 17, nfil - 1][k])[0]
        return Vector((ESCUDO.x + (p.x - ESCUDO.x) * .93, p.y + .029, p.z)), (u * .6, k * .4)
    c.superficie('reverso', reverso, us, [0, 1, 2, 3], M['bronce'], 'escudo', mira=None)
    c.tubo('agarre', [ESCUDO + Vector((0, y, z)) for y, z in ((-.05, .10), (0, .085), (0, 0), (0, -.085), (-.05, -.10))], .014, cuero, 'escudo', 8)
    for z in (.13, -.46):
        c.superficie(f'correa{z}', lambda u, t, z=z: (ESCUDO + Vector((mezcla(-.20, .20, u), .035 - .060 * abs(2 * u - 1) ** 2, z + t * .045)), (u * .4, t * .045)), rango(0, 1, 10), [0, 1], cuero, 'escudo', grosor=.006)


# ---------- esqueleto ----------
def huesos():
    lado = lambda v: Vector((-v.x, v.y, v.z))
    B = [('cadera', Vector((0, 0, .98)), Vector((0, 0, 1.08)), None), ('columna', Vector((0, 0, 1.08)), Vector((0, 0, 1.24)), 'cadera'), ('pecho', Vector((0, 0, 1.24)), Vector((0, .01, 1.55)), 'columna'), ('cabeza', Vector((0, .01, 1.56)), Vector((0, .01, 1.86)), 'pecho')]
    for l, m in (('.L', lambda v: v), ('.R', lado)):
        B += [('hombro' + l, m(HOMBRO), m(HOMBRO + O * .12), 'pecho'), ('brazo' + l, m(HOMBRO), m(CODO), 'pecho'), ('antebrazo' + l, m(CODO), m(MUNECA), 'brazo' + l), ('mano' + l, m(MUNECA), m(MUNECA + D * .1), 'antebrazo' + l)]
        B += [('muslo' + l, m(CADERA), m(RODILLA), 'cadera'), ('pierna' + l, m(RODILLA), m(TOBILLO), 'muslo' + l), ('pie' + l, m(TOBILLO), m(TOBILLO + Vector((0, -.2, -.06))), 'pierna' + l)]
    B.append(('escudo', ESCUDO.copy(), ESCUDO + Vector((0, 0, .2)), None))
    for i, g in enumerate(TELAS):
        n = Vector((math.sin(g), -math.cos(g), 0))
        a, b, e = Vector((n.x * .20, n.y * .16, 1.0)), Vector((n.x * .27, n.y * .23, .66)), Vector((n.x * .33, n.y * .29, .34))
        B += [(f'tela{i}a', a, b, 'cadera'), (f'tela{i}b', b, e, f'tela{i}a')]
    return B


FR, DR, PR, MR = F, Vector((-D.x, D.y, D.z)), Vector((-PUNO.x, PUNO.y, PUNO.z)), Vector((-MUNECA.x, MUNECA.y, MUNECA.z))
AGARRE = Matrix.Translation(ESCUDO) @ (Matrix((Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)))).transposed() @ Matrix((O, F, D))).to_4x4() @ Matrix.Translation(-PUNO)


def pose(p):
    """Convierte una descripción corta de la postura en el movimiento de cada hueso."""
    M, der = {}, lambda v: Vector((-v.x, v.y, v.z))
    base = Vector((0, 0, .98))
    M['cadera'] = Matrix.Translation(Vector(p['cadera'])) @ giro((0, 0, 1), p.get('yaw', 0), base) @ giro((1, 0, 0), p.get('inclina', 0) * .3, base) @ giro((0, 1, 0), p.get('ladea', 0), base)
    M['columna'] = M['cadera'] @ giro((0, 0, 1), p.get('torso', 0) * .45, Vector((0, 0, 1.08))) @ giro((1, 0, 0), p.get('inclina', 0) * .3, Vector((0, 0, 1.08))) @ giro((0, 1, 0), -p.get('ladea', 0) * .6, Vector((0, 0, 1.08)))
    M['pecho'] = M['columna'] @ giro((0, 0, 1), p.get('torso', 0) * .55, Vector((0, 0, 1.24))) @ giro((1, 0, 0), p.get('inclina', 0) * .4 - p.get('respira', 0), Vector((0, 0, 1.24))) @ giro((0, 1, 0), -p.get('ladea', 0) * .6, Vector((0, 0, 1.24)))
    nuca = Vector((0, .01, 1.56))
    M['cabeza'] = M['pecho'] @ giro((0, 0, 1), p.get('cabeza', 0), nuca) @ giro((1, 0, 0), p.get('mira', 0), nuca)
    rodillas = {}
    for l, m, meta, paso, abre in (('.L', lambda v: v, *p['pie_i']), ('.R', der, *p['pie_d'])):
        meta = Vector(meta)
        s = 1 if l == '.L' else -1
        M['muslo' + l], M['pierna' + l] = dos_huesos(M['cadera'], m(CADERA), m(RODILLA), m(TOBILLO), meta, (s * math.sin(math.radians(abre)) * 1.0 + s * .12, -1, 0), (0, -1, 0))
        tob = M['pierna' + l] @ m(TOBILLO)
        M['pie' + l] = Matrix.Translation(tob) @ Matrix.Rotation(math.radians(s * abre), 4, 'Z') @ Matrix.Rotation(math.radians(paso), 4, 'X') @ Matrix.Translation(-m(TOBILLO))
        rodillas[s] = (M['muslo' + l] @ m(RODILLA)) - (M['cadera'] @ m(CADERA))
    # Mano derecha con la maza: posición del puño y dirección de la maza y de la mano
    pos, maza, mano = Vector(p['puno']), Vector(p['maza']).normalized(), Vector(p['mano'])
    mano = (mano - maza * mano.dot(maza)).normalized()
    Rr = Matrix((FR.cross(DR), FR, DR))
    R = Matrix((maza.cross(mano), maza, mano)).transposed() @ Rr
    dm = Matrix.Translation(pos) @ R.to_4x4() @ Matrix.Translation(-PR)
    M['brazo.R'], M['antebrazo.R'] = dos_huesos(M['pecho'], der(HOMBRO), der(CODO), MR, dm @ MR, p.get('codo_d', (-.75, .6, -.3)), (0, 1, 0))
    M['mano.R'] = Matrix.Translation(M['antebrazo.R'] @ MR) @ R.to_4x4() @ Matrix.Translation(-MR)
    # Mano izquierda, pegada al agarre del escudo
    ex, ey, ez = p['escudo']
    M['escudo'] = Matrix.Translation(Vector((ex, ey, ez)) - ESCUDO) @ giro((0, 0, 1), p.get('esc_yaw', 0), ESCUDO) @ giro((1, 0, 0), p.get('esc_cae', 0), ESCUDO) @ giro((0, 1, 0), p.get('esc_ladea', 0), ESCUDO)
    di = M['escudo'] @ AGARRE
    M['brazo.L'], M['antebrazo.L'] = dos_huesos(M['pecho'], HOMBRO, CODO, MUNECA, di @ MUNECA, (.75, .45, -.5), (0, 1, 0))
    M['mano.L'] = Matrix.Translation(M['antebrazo.L'] @ MUNECA) @ di.to_3x3().to_4x4() @ Matrix.Translation(-MUNECA)
    for l, h in (('.L', HOMBRO), ('.R', der(HOMBRO))):
        rel = (M['pecho'].to_3x3().transposed() @ M['brazo' + l].to_3x3()).to_quaternion()
        M['hombro' + l] = M['pecho'] @ Matrix.Translation(h) @ Matrix().to_quaternion().slerp(rel, .42).to_matrix().to_4x4() @ Matrix.Translation(-h)
    # La tela se abre donde empuja cada muslo y ondea con el viento
    t = p.get('t', 0) * TAU
    for i, g in enumerate(TELAS):
        n = Vector((math.sin(g), -math.cos(g), 0))
        empuje = 0
        for s, h in rodillas.items():
            lado = suave(-.75, .35, n.x * s)
            empuje = max(empuje, lado * max(0, h.x * n.x + h.y * n.y))
        viento = p.get('viento', 1.0)
        a = math.degrees(math.atan2(empuje, .40)) * .92 + viento * (2.2 * math.sin(t - g * 1.0) + 1.2) + p.get('holgura', 0) * suave(-.6, .4, -n.y)
        b = -a * .30 + viento * (4.5 * math.sin(t - g * 1.0 - 1.1) + 1.5) + p.get('arrastre', 0) * max(0, n.y)
        w0, w1 = Vector((n.x * .20, n.y * .16, 1.0)), Vector((n.x * .27, n.y * .23, .66))
        eje = Vector((0, 0, -1)).cross(n)
        M[f'tela{i}a'] = M['cadera'] @ giro(eje, a, w0)
        M[f'tela{i}b'] = M[f'tela{i}a'] @ giro(eje, b, w1)
    if p.get('gira'):  # todo el cuerpo da la vuelta, con armas y tela
        vuelta = giro((0, 0, 1), p['gira'], (0, 0, 0))
        M = {hueso: vuelta @ m for hueso, m in M.items()}
    return M


REPOSO = dict(cadera=(-.015, .0, -.030), yaw=-6, torso=-6, inclina=5, ladea=1.5, cabeza=9, mira=2, pie_i=((.215, .150, .105), 0, 26), pie_d=((-.185, -.150, .105), 0, 10),
              puno=(-.430, -.060, .905), maza=(-.24, -.36, -.90), mano=(0, .3, -1), escudo=(.415, -.300, 1.02), esc_yaw=14, esc_cae=-4, esc_ladea=0)


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.3 * s, mira=2 + 1.2 * s2, cabeza=9 + 5 * math.sin(k * TAU + 1))
    q['cadera'] = (-.015 + .006 * s2, 0, -.030 + .004 * s)
    q['puno'] = (-.430, -.060 + .006 * s2, .905 + .010 * s)
    return q


PASO = .70  # metros por paso
def caminar(k):
    def pie(f, s):
        f %= 1.0
        x = s * .125
        if f < .58:
            q = f / .58
            y = -PASO * .56 + PASO * 1.16 * q
            talon = suave(.62, 1.0, q)
            return ((x, y, .105 + .085 * talon), -22 * suave(.16, 0, q) * 1.0 + 38 * talon, 7)
        q = (f - .58) / .42
        e = q * q * (3 - 2 * q)
        return ((x, PASO * .60 - PASO * 1.16 * e, .105 + .085 * (1 - q) ** 2 + .11 * math.sin(math.pi * q)), 38 * (1 - suave(0, .55, q)) - 22 * suave(.55, 1, q), 7)
    a = k * TAU
    s = math.sin(a)
    return dict(t=k, cadera=(.018 * math.cos(a), -.02, -.050 + .020 * math.cos(2 * a + .6)), yaw=7 * math.cos(a), torso=-13 * math.cos(a), inclina=11, ladea=2.2 * s, cabeza=5 * math.cos(a), mira=-6, respira=0,
                pie_i=pie(k, 1), pie_d=pie(k + .5, -1), puno=(-.44, -.10 - .13 * math.cos(a), .95 + .03 * abs(s)), maza=(-.16, -.62, -.77), mano=(0, .2, -1),
                escudo=(.40, -.33 + .025 * math.cos(a), 1.150 + .016 * math.cos(2 * a)), esc_yaw=10 + 3 * math.cos(a), esc_cae=-7, viento=1.4, arrastre=16)


def golpe(k):
    s = k * 1.5  # segundos
    C = [
        (0.00, dict()),
        (0.46, dict(cadera=(-.03, .05, -.05), yaw=-16, torso=-30, inclina=-5, cabeza=36, puno=(-.46, .08, 1.80), maza=(-.25, .80, .55), mano=(.05, -.35, .95), codo_d=(-.9, .1, -.35))),
        (0.60, dict(cadera=(-.01, -.05, -.07), yaw=2, torso=6, inclina=10, cabeza=2, puno=(-.27, -.42, 1.66), maza=(.05, -.35, .94), mano=(.1, -1, -.1), codo_d=(-.9, .2, -.3))),
        (0.70, dict(cadera=(.02, -.11, -.12), yaw=14, torso=24, inclina=25, cabeza=-16, mira=-10, puno=(-.06, -.60, 1.10), maza=(.22, -.92, -.32), mano=(.1, -.3, -1), codo_d=(-.8, .5, -.1))),
        (0.86, dict(cadera=(.02, -.11, -.13), yaw=15, torso=27, inclina=27, cabeza=-18, mira=-10, puno=(.02, -.54, .96), maza=(.34, -.72, -.60), mano=(.1, .1, -1), codo_d=(-.8, .5, -.1))),
        (1.50, dict()),
    ]
    facil = [lambda t: t * t * (3 - 2 * t), lambda t: t * t, lambda t: t, lambda t: 1 - (1 - t) ** 3, lambda t: t * t * (3 - 2 * t)]
    i = min(len(C) - 2, max(j for j, c in enumerate(C) if c[0] <= s + 1e-6))
    t = facil[i]((s - C[i][0]) / (C[i + 1][0] - C[i][0]))
    A, B = dict(REPOSO, codo_d=(-.75, .6, -.3), **{}), dict(REPOSO, codo_d=(-.75, .6, -.3))
    A.update(C[i][1])
    B.update(C[i + 1][1])
    q = {}
    for c in A:
        a, b = A[c], B[c]
        if c.startswith('pie_'):
            q[c] = a
        elif isinstance(a, tuple):
            q[c] = tuple(mezcla(x, y, t) for x, y in zip(a, b))
        else:
            q[c] = mezcla(a, b, t)
    q.update(t=k, viento=1.2)
    return q


ANIMACIONES = {'reposo': (reposo, 4.0), 'caminar': (caminar, 1.0), 'golpe': (golpe, 1.5), **habilidades(REPOSO)}


if __name__ == '__main__':
    exportar('baluarte', materiales, construir, huesos(), pose, ANIMACIONES, PASO * 2, detalle={'escudo': 2.0, 'bronce': .6, 'hueco': .3})
