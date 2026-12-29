"""El Baluarte con yelmo de astas, armadura articulada, maza doble y escudo de campana. Mira hacia -Y, mide en metros y su izquierda es +X.
Uso: npm run heroe -- baluarte"""
import math
import os
import sys
import bpy
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import armadura_baluarte as arnes  # noqa: E402
import materiales as mt  # noqa: E402
from armadura_baluarte import CADERA, CODO, D, F, HOMBRO, MUNECA, O, PUNO, RODILLA, TOBILLO  # noqa: E402
from comun import TAU, Mat, azar, linea, mezcla, paralela, rango, suave  # noqa: E402
from habilidades_baluarte import habilidades  # noqa: E402
from taller import dos_huesos, exportar, giro  # noqa: E402

CINTURA = 1.135  # de donde cuelga la tela
ESCUDO = Vector((.41, -.42, 1.06))  # centro del agarre
TELAS = [math.radians(a) for a in range(0, 360, 45)]


def cuelga(g, k):
    """Donde gira cada tramo de tela que cuelga en la dirección g: 0 en la cintura, 1 a medio muslo y 2 en la punta."""
    rx, ry, z = ((.165, .140, 1.08), (.205, .185, .70), (.240, .225, .34))[k]
    return Vector((math.sin(g) * rx, -math.cos(g) * ry, z))


# ---------- materiales ----------
def materiales():
    M = {}

    def acero(nombre):
        m = Mat(nombre)
        p = m.pos
        manchas = m.ruido(p, 5, 8, 0.65)
        grano = m.ruido(p, 38, 6, 0.7)
        rayas = m.ruido(m.escala(m.nodo('ShaderNodeVectorRotate', {'Vector': p, 'Rotation': (0.9, 0.5, 0.3)}, rotation_type='EULER_XYZ'), (11, 14, 330)), 1.0, 4, 0.7)
        rayas2 = m.ruido(m.escala(m.nodo('ShaderNodeVectorRotate', {'Vector': p, 'Rotation': (-0.6, 0.8, 1.1)}, rotation_type='EULER_XYZ'), (300, 13, 10)), 1.0, 4, 0.7)
        filo = m.mat('MULTIPLY', m.orilla(0.0045), m.rampa(grano, 0.25, 0.55, 0.45, 1.0))
        rincon = m.hueco(0.040)
        picadura = m.rampa(m.ruido(p, 95, 5, 0.75), 0.60, 0.68)
        oxido = m.mat('MULTIPLY', m.rampa(manchas, 0.52, 0.68), m.rampa(grano, 0.40, 0.58), limitar=True)
        # Acero pavonado casi negro, con tajos claros y mugre en los rincones.
        c = m.color((0.036, 0.035, 0.036), (0.108, 0.104, 0.103), m.rampa(manchas, 0.28, 0.72))
        c = m.color(c, (0.19, 0.185, 0.18), m.mat('MULTIPLY', m.rampa(rayas, 0.62, 0.70), 0.75))
        c = m.color(c, (0.012, 0.011, 0.012), m.mat('MULTIPLY', m.rampa(rayas2, 0.62, 0.72), 0.7))
        c = m.color(c, (0.062, 0.036, 0.022), m.mat('MULTIPLY', oxido, 0.40))
        c = m.color(c, (0.014, 0.012, 0.012), m.mat('MAXIMUM', m.mat('MULTIPLY', picadura, 0.7), m.mat('MULTIPLY', rincon, 0.85)))
        c = m.color(c, (0.56, 0.54, 0.51), m.mat('MULTIPLY', filo, 0.9))
        rug = m.mat('ADD', m.rampa(grano, 0.25, 0.75, 0.27, 0.50), m.mat('MULTIPLY', m.mat('MAXIMUM', oxido, picadura), 0.28), limitar=True)
        metal = m.mat('SUBTRACT', 0.96, m.mat('MULTIPLY', oxido, 0.35), limitar=True)
        golpes = m.nodo('ShaderNodeTexVoronoi', {'Vector': m.nodo('ShaderNodeVectorMath', {0: p, 1: m.nodo('ShaderNodeVectorMath', {0: m.nodo('ShaderNodeTexNoise', {'Vector': p, 'Scale': 9.0}, sale=1), 1: (0.06, 0.06, 0.06)}, operation='MULTIPLY')}, operation='ADD'), 'Scale': 22.0}, feature='SMOOTH_F1')
        tajos = m.mat('ADD', m.rampa(rayas, 0.62, 0.70), m.rampa(rayas2, 0.62, 0.72))
        alto = m.mat('ADD', m.mat('MULTIPLY', golpes, 0.36), m.mat('ADD', m.mat('MULTIPLY', grano, 0.07), m.mat('ADD', m.mat('MULTIPLY', tajos, -0.08), m.mat('MULTIPLY', picadura, -0.06))))
        M[nombre] = (m, m.cerrar(c, rug, metal, alto, 0.006))

    acero('acero')

    # Cota de malla: hileras de anillos traslapados.
    m = Mat('malla')
    u, v, _ = m.ejes(m.loc)
    paso = 0.022
    alturas = []
    for k in (0.0, 0.5):
        fu = m.mat('SUBTRACT', m.mat('FRACT', m.mat('ADD', m.mat('DIVIDE', u, paso), k)), 0.5)
        fv = m.mat('SUBTRACT', m.mat('FRACT', m.mat('ADD', m.mat('DIVIDE', v, paso), k)), 0.5)
        r = m.mat('SQRT', m.mat('ADD', m.mat('MULTIPLY', fu, fu), m.mat('MULTIPLY', fv, fv)))
        aro = m.rampa(m.mat('ABSOLUTE', m.mat('SUBTRACT', r, 0.37)), 0.13, 0.02)
        alturas.append(m.mat('MULTIPLY', aro, m.rampa(m.mat('MULTIPLY', fv, 1.0 if k else -1.0), -0.5, 0.5, 0.65, 1.0)))
    aros = m.mat('MAXIMUM', *alturas)
    sucio = m.ruido(m.pos, 7, 6, 0.6)
    c = m.color((0.012, 0.011, 0.011), m.color((0.115, 0.112, 0.112), (0.075, 0.058, 0.046), m.rampa(sucio, 0.5, 0.7)), aros)
    c = m.color(c, (0.33, 0.32, 0.31), m.mat('MULTIPLY', m.rampa(aros, 0.8, 1.0), 0.45))
    M['malla'] = (m, m.cerrar(c, m.mat('SUBTRACT', 0.8, m.mat('MULTIPLY', aros, 0.4)), m.mat('MULTIPLY', aros, 0.85), aros, 0.0020, bisel=0))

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
            c = m.color(m.color((0, 0, 0), pintado, 1.0), (2.15, 1.80, 1.25), 1.0, 'MULTIPLY')
            c = m.color(c, (0.21, 0.135, 0.058), m.mat('MULTIPLY', m.rampa(relieve, 0.10, 0.5), 0.55))
            alto = m.mat('ADD', m.mat('MULTIPLY', relieve, 1.15), m.mat('MULTIPLY', grano, 0.05))
        verdin = m.mat('MULTIPLY', m.rampa(manchas, 0.52, 0.68), m.mat('SUBTRACT', 1.0, brillo))
        c = m.color(c, (0.045, 0.085, 0.072), m.mat('MULTIPLY', verdin, 0.42 if con_arte else 0.6))
        c = m.color(c, (0.50, 0.34, 0.16), m.mat('MULTIPLY', m.orilla(0.008), 0.8))
        M[nombre] = (m, m.cerrar(c, m.mat('SUBTRACT', 0.68, m.mat('MULTIPLY', brillo, 0.28)), m.rampa(brillo, 0, 1, 0.45, 0.9), alto, 0.010 if con_arte else 0.004))
    bronce('bronce', False)
    bronce('escudo', True)

    def simple(nombre, a, b, rug, metal=0.0, alto=0.002, escala=30):
        m = Mat(nombre)
        n = m.ruido(m.pos, escala, 6, 0.65)
        M[nombre] = (m, m.cerrar(m.color(m.color(a, b, m.rampa(n, 0.32, 0.68)), tuple(min(1, x * 2.2) for x in b), m.mat('MULTIPLY', m.orilla(0.003), 0.5)), rug, metal, n, alto, bisel=0.002))
    simple('asta', (.008, .006, .006), (.040, .031, .025), .46, .22, .003, 60)
    simple('filo', (.092, .083, .075), (.31, .26, .21), .38, .78, .0012, 78)
    simple('hueco', (0.002, 0.002, 0.002), (0.004, 0.004, 0.004), 0.95)
    return {k: v[1] for k, v in M.items()}, {k: v[0] for k, v in M.items()}


# ---------- pesos ----------
def peso_torso(p):
    a, b = suave(1.12, 1.22, p.z), suave(1.24, 1.38, p.z)
    return {'cadera': 1 - a, 'columna': a * (1 - b), 'pecho': a * b}


def peso_falda(p):
    g, w = math.atan2(p.x, -p.y) % TAU, {}
    baja = suave(1.13, 1.00, p.z)
    fondo = suave(.85, .56, p.z)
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
    malla, tela, cuero = M['malla'], M['tela'], M['cuero']
    arnes.gorguera(c, M)
    arnes.coraza(c, M, peso_torso)
    arnes.yelmo(c, M)
    arnes.capa(c, M, peso_torso, peso_falda)
    arnes.hombreras(c, M)
    arnes.brazos(c, M)
    arnes.manos(c, M)
    arnes.maza_doble(c, M, PR, F)

    # Faldar de malla, más largo al centro
    def faldar(u, i):
        z, rx, ry = [(1.120, .152, .126), (1.05, .156, .132), (.99, .160, .138), (.93, .163, .142), (.88, .165, .145)][i]
        g = u * TAU
        n = .006 * azar(math.sin(g) * 3 + 4, math.cos(g) * 3, z * 2)
        cae = (-.085 * max(0, math.cos(g)) ** 6 - .035 * abs(azar(math.sin(g) * 7, math.cos(g) * 7, 2)) - .012 * abs(math.sin(g * 16))) if i == 4 else 0
        return Vector((math.sin(g) * (rx + n), -math.cos(g) * (ry + n), z + cae)), (g * .16, z + cae)
    c.superficie('faldar', faldar, rango(0, 1, 48), range(5), malla, peso_falda, cu=True, angulo=60)

    def tira(n, centro, ancho, largo, capa, vuelo, viento):
        """Jirón de tela de los lados y de atrás, rasgado hasta casi tocar el suelo."""
        cg, an = math.radians(centro), math.radians(ancho)

        def fn(u, t):
            g = cg + u * an * (1 - .22 * t * t)
            punta = 1 - .30 * abs(2 * ((u * 2.6 + n * .37) % 1) - 1) ** 1.3 - .16 * abs(azar(u * 5, n * 3.3)) - .35 * max(0, abs(u) - .38) * 2
            q = t * (punta if t > .75 else mezcla(1, punta, t / .75 * .6))
            onda = (.026 * math.sin(g * 9 + n * 1.7 + t) + .013 * math.sin(g * 17 + n)) * q
            r = vuelo * q ** .85 + capa + onda
            return Vector((math.sin(g) * (.162 + r) + viento[0] * q * q, -math.cos(g) * (.134 + r) + viento[1] * q * q, CINTURA - largo * q * (1 - .10 * q))), ((g - cg) * .25 + n * .5, q * largo)
        us = rango(-.5, .5, 14)
        c.fleco('fleco', [fn(u, 1)[0] for u in us], [fn(u, 1)[0] - fn(u, .92)[0] for u in us], tela, peso_falda, 18, .042, n)
        c.superficie(f'tira{n}', fn, us, rango(0, 1, 9), tela, peso_falda, angulo=70, mira='eje')
    afuera = [(-104, 60, 1.16, (-.12, .06)), (-84, 40, 1.04, (-.07, .02)), (88, 44, 1.02, (.0, .02)), (120, 56, 1.12, (-.02, .08)), (172, 62, 1.18, (-.06, .15)), (-142, 60, 1.20, (-.17, .15))]
    for n, (g, w, l, v) in enumerate(afuera):
        tira(n, g, w, l, .008 + .005 * (n % 2), .080, v)

    # Los dos paños del frente se abren como abrigo: bajan pegados al centro, dan un quiebre y se van hacia afuera.
    MED = .21  # metros por radián en el dibujo de la tela
    orillas = {-1: [(0, 5, 0), (.32, 10, -.245), (.42, 24, -.300), (.55, 29, -.390), (.80, 50, -.545), (1, 62, -.640)],
               1: [(0, 7, 0), (.38, 14, -.285), (.48, 29, -.350), (.76, 34, -.575), (.90, 46, -.645), (1, 50, -.740)]}
    for lado, orilla in orillas.items():
        def borde(t):
            for (t0, g0, z0), (t1, g1, z1) in zip(orilla, orilla[1:]):
                if t <= t1 + 1e-9:
                    f = (t - t0) / (t1 - t0)
                    return math.radians(mezcla(g0, g1, f)), mezcla(z0, z1, f)

        def paño(u, t):
            g0, z0 = borde(t)
            g1, z1 = math.radians(mezcla(98, 106, t)), -.90 * t
            g, z = mezcla(g0, g1, u), mezcla(z0, z1, u ** .8)
            if t > .86:
                k = (t - .86) / .14
                z -= k * (.085 * abs(azar(u * 9, lado * 4)) + .13 * max(0, azar(u * 17, lado * 2.3)) - .03)
            s = max(0, -z) / .85
            onda = (.016 * math.sin(g * 11 + lado) + .008 * math.sin(g * 23)) * s
            r = .013 + .098 * s ** .9 + onda
            return Vector((lado * math.sin(g) * (.160 + r) - .035 * s * s, -math.cos(g) * (.134 + r + .015 * s), CINTURA + z)), (lado * g * MED, -z)
        us = [0, .04, .09, .15, *rango(.21, 1, 17)]
        ts = sorted({round(t, 4) for t, *_ in orilla} | {.1, .2, .47, .65, .72, .86, .95})
        panel = c.superficie('paño', paño, us, ts, tela, peso_falda, angulo=70, mira='eje')
        bajo = [paño(u, 1)[0] for u in us]
        c.fleco('fleco', bajo, [p - paño(u, .95)[0] for p, u in zip(bajo, us)], tela, peso_falda, 34, .040, 20 + lado)
        guia = [Vector((lado * math.radians(g) * MED, z)) for _, g, z in orilla]
        for k in (0, 1):
            c.calco('filete', panel, linea(paralela(guia, -lado * (.013 + k * .0135)), .0050), M['bordado'])
    arnes.escarcelas(c, M)

    # Cinturones
    def cinturon(nombre, z0, cae, lado, alto, saca, cierre=None):
        seccion = [(-.5, 0), (-.5, 1), (.5, 1), (.5, 0)]

        def fn(u, k):
            g = u * TAU
            a, b = seccion[k]
            z = z0 + a * alto - cae * (.5 + .5 * math.cos(g - lado))
            r = saca + b * .007
            return Vector((math.sin(g) * (.160 + r), -math.cos(g) * (.133 + r), z)), (g * .19, a * alto + b * .005)
        c.superficie(nombre, fn, rango(0, 1, 36), [0, 1, 2, 3], cuero, 'cadera', cu=True, invertir=True)
        medio = lambda g: fn(g / TAU, 1)[0].lerp(fn(g / TAU, 2)[0], .5)
        c.remaches('rem.' + nombre, [(medio(g), Vector((math.sin(g), -math.cos(g), 0))) for g in rango(0, TAU, 20)[:-1]], M['bronce'], 'cadera', .0045)
        if cierre is not None:
            p, n, de_lado = medio(cierre), Vector((math.sin(cierre), -math.cos(cierre), 0)), Vector((math.cos(cierre), math.sin(cierre), 0))
            an, al = .046, alto * 1.4
            for a, b, w, h in ((-.5, 0, .0065, al), (.5, 0, .0065, al), (0, .5, an, .0065), (0, -.5, an, .0065), (0, 0, .0055, al)):
                c.caja('hebilla', p + de_lado * a * an + Vector((0, 0, b * al)) + n * .006, (de_lado, (0, 0, 1), n), (w, h, .008), M['bronce'], 'cadera')
    cinturon('cinto1', 1.166, 0, 0, .042, .014, .40)
    cinturon('cinto2', 1.150, .070, math.radians(70), .034, .024)

    # Argolla de bronce y la punta suelta del cinto
    A = Vector((-.066, -.176, 1.078))
    c.caja('lazo', A + Vector((0, .006, .040)), ((1, 0, 0), (0, 0, 1), (0, -1, 0)), (.022, .112, .007), cuero, 'cadera')
    c.tubo('argolla', [A + Vector((math.sin(a) * .029, -.007, math.cos(a) * .029 - .040)) for a in rango(0, TAU, 22)], .0044, M['bronce'], 'cadera', 7)
    ruta = [Vector(v) for v in ((.058, -.172, 1.136), (.040, -.184, 1.075), (.012, -.194, 1.008), (-.020, -.200, .945))]

    def suelta(u, t):
        i = min(int(t), 2)
        p, d = ruta[i].lerp(ruta[i + 1], t - i), (ruta[i + 1] - ruta[i]).normalized()
        l = d.cross(Vector((0, -1, 0))).normalized()
        return p + l * u * .032 * (.45 if t > 2.99 else 1) + Vector((0, -.003 * math.cos(u * 3), 0)), (u * .036, t * .07)
    c.superficie('punta', suelta, [-.5, 0, .5], [0, .5, 1, 1.5, 2, 2.5, 2.86, 3], cuero, 'tela0a', grosor=.006, mira='eje')
    c.remaches('rem.punta', [(suelta(0, t)[0] + Vector((0, -.003, 0)), (0, -1, .2)) for t in (.9, 1.5, 2.1)], M['bronce'], 'tela0a', .0045)
    arnes.piernas(c, M)

    # Escudo: el trozo de campana. loc son las coordenadas del arte enderezado.
    alto, ancho, R, g0 = 1.57, .440, .468, .77
    roto = [(0, .138), (.029, .142), (.075, .153), (.11, .149), (.122, .132), (.17, .14), (.188, .123), (.236, .125), (.246, .093), (.27, .089), (.325, .096), (.338, .069), (.346, .058), (.4, .057), (.437, .031), (.497, .037), (.528, .023), (.548, .007), (.59, .012), (.64, .005), (.688, .016), (.735, .038), (.744, .050), (.764, .043), (.809, .037), (.865, .058), (.903, .057), (.968, .090), (1, .085)]
    us = [r[0] for r in roto]
    bandas = [.195, .221, .394, .417, .487, .704, .943]
    lisas = [.31, .455, .595, .83, .985, 1.0]

    def escudo(u, k):
        b = dict(roto)[u]
        filas = [b + .004, .165] + sorted(lisas + [x + d for x in bandas for d in (-.006, 0, .006)])
        v = filas[k]
        sale = .012 if any(abs(v - x) < .001 for x in bandas) else 0
        g = (u - .5) * 2 * g0
        r = R * (1 + .03 * suave(.90, 1.0, v)) + sale
        return ESCUDO + Vector((math.sin(g) * r * ancho * mezcla(1.0, .76, suave(.1, 1, v)) / (2 * R * math.sin(g0)), (R - math.cos(g) * r) * 1.02 - .085, (.38 - v) * alto)), (u, 1 - v)
    nfil = 2 + len(lisas) + len(bandas) * 3
    c.superficie('escudo', escudo, us, list(range(nfil)), M['escudo'], 'escudo', grosor=.030, angulo=45, invertir=True, canto=M['bronce'])

    c.tubo('fractura', [escudo(u, 0)[0] for u in us], .0058, M['bronce'], 'escudo', 6)

    def reverso(u, k):
        p = escudo(u, [0, 8, 17, nfil - 1][k])[0]
        return Vector((ESCUDO.x + (p.x - ESCUDO.x) * .93, p.y + .029, p.z)), (u * .6, k * .4)
    c.superficie('reverso', reverso, us, [0, 1, 2, 3], M['bronce'], 'escudo', mira=None)
    c.tubo('agarre', [ESCUDO + Vector((0, y, z)) for y, z in ((-.05, .10), (0, .085), (0, 0), (0, -.085), (-.05, -.10))], .014, cuero, 'escudo', 8)
    for z in (.13, -.46):
        def correa(u, t):
            w = 2 * u - 1
            return ESCUDO + Vector((.112 * w, .059 - .050 * w*w, z + t * .045)), (u * .292, t * .045)
        c.superficie(f'correa{z}', correa, rango(0, 1, 10), [0, 1], cuero, 'escudo', grosor=.006)


# ---------- esqueleto ----------
PELVIS, TALLE, COSTILLAS, NUCA = (Vector(v) for v in ((0, 0, 1.07), (0, 0, 1.16), (0, 0, 1.30), (0, .01, 1.60)))


def huesos():
    lado = lambda v: Vector((-v.x, v.y, v.z))
    B = [('cadera', PELVIS, TALLE, None), ('columna', TALLE, COSTILLAS, 'cadera'), ('pecho', COSTILLAS, NUCA, 'columna'), ('cabeza', NUCA, Vector((0, .01, 1.90)), 'pecho')]
    for l, m in (('.L', lambda v: v), ('.R', lado)):
        B += [('hombro' + l, m(HOMBRO), m(HOMBRO + O * .12), 'pecho'), ('brazo' + l, m(HOMBRO), m(CODO), 'pecho'), ('antebrazo' + l, m(CODO), m(MUNECA), 'brazo' + l), ('mano' + l, m(MUNECA), m(MUNECA + D * .1), 'antebrazo' + l)]
        B += [('muslo' + l, m(CADERA), m(RODILLA), 'cadera'), ('pierna' + l, m(RODILLA), m(TOBILLO), 'muslo' + l), ('pie' + l, m(TOBILLO), m(TOBILLO + Vector((0, -.2, -.06))), 'pierna' + l)]
    B.append(('escudo', ESCUDO.copy(), ESCUDO + Vector((0, 0, .2)), None))
    for i, g in enumerate(TELAS):
        a, b, e = (cuelga(g, k) for k in range(3))
        B += [(f'tela{i}a', a, b, 'cadera'), (f'tela{i}b', b, e, f'tela{i}a')]
    return B


HR, CR = (Vector((-p.x, p.y, p.z)) for p in (HOMBRO, CODO))
FR, DR, PR, MR = F, Vector((-D.x, D.y, D.z)), Vector((-PUNO.x, PUNO.y, PUNO.z)), Vector((-MUNECA.x, MUNECA.y, MUNECA.z))
AGARRE = Matrix.Translation(ESCUDO) @ (Matrix((Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0)))).transposed() @ Matrix((O, F, D))).to_4x4() @ Matrix.Translation(-PUNO)


def abrir_guardia(pecho, pos, maza, mano, polo):
    """Separa la culata de la coraza y deja pasar el mango por fuera de la codera."""
    lado = pecho.to_3x3() @ Vector((-1, 0, 0))
    # Radio de la coraza, el yelmo y la hombrera, con margen para las púas.
    piezas = [((0, 0, 1.22), .32), ((0, 0, 1.43), .34), ((0, 0, 1.77), .27), ((-.21, 0, 1.52), .30)]
    for centro, radio in piezas:
        hacia = pecho @ Vector(centro) - pos
        fondo = min(.55, max(.24, -hacia.dot(maza)))
        holgura = (hacia + maza * fondo).length
        falta = max(0, radio - holgura - (.55 - fondo) * .36)
        if falta:
            pos += lado * (.49 * falta)
            maza = (maza - lado * (falta * 1.65)).normalized()

    # Con la mano incluida en el segundo tramo, calcula la dirección natural de la muñeca.
    _, brazo = dos_huesos(pecho, HR, CR, PR, pos, polo, (0, 1, 0))
    antebrazo = (brazo.to_3x3() @ (PR - CR)).normalized()
    normal = (antebrazo + mano * .23).normalized()
    proyeccion = maza.dot(normal)
    sesgo = suave(.62, .96, abs(proyeccion))
    maza = (maza - normal * proyeccion * .52 * sesgo - lado * (.45 * sesgo)).normalized()
    mano = (normal - maza * normal.dot(maza)).normalized()
    return pos, maza, mano


ALZA = Vector((0, 0, .05))  # las posturas se escribieron para hombros más bajos


def pose(p):
    """Convierte una descripción corta de la postura en el movimiento de cada hueso."""
    M, der = {}, lambda v: Vector((-v.x, v.y, v.z))
    M['cadera'] = Matrix.Translation(Vector(p['cadera'])) @ giro((0, 0, 1), p.get('yaw', 0), PELVIS) @ giro((1, 0, 0), p.get('inclina', 0) * .3, PELVIS) @ giro((0, 1, 0), p.get('ladea', 0), PELVIS)
    M['columna'] = M['cadera'] @ giro((0, 0, 1), p.get('torso', 0) * .45, TALLE) @ giro((1, 0, 0), p.get('inclina', 0) * .3, TALLE) @ giro((0, 1, 0), -p.get('ladea', 0) * .6, TALLE)
    M['pecho'] = M['columna'] @ giro((0, 0, 1), p.get('torso', 0) * .55, COSTILLAS) @ giro((1, 0, 0), p.get('inclina', 0) * .4 - p.get('respira', 0), COSTILLAS) @ giro((0, 1, 0), -p.get('ladea', 0) * .6, COSTILLAS)
    M['cabeza'] = M['pecho'] @ giro((0, 0, 1), p.get('cabeza', 0), NUCA) @ giro((1, 0, 0), p.get('mira', 0), NUCA)
    rodillas = {}
    for l, m, meta, paso, abre in (('.L', lambda v: v, *p['pie_i']), ('.R', der, *p['pie_d'])):
        meta = Vector(meta)
        s = 1 if l == '.L' else -1
        M['muslo' + l], M['pierna' + l] = dos_huesos(M['cadera'], m(CADERA), m(RODILLA), m(TOBILLO), meta, (s * math.sin(math.radians(abre)) * 1.0 + s * .12, -1, 0), (0, -1, 0))
        tob = M['pierna' + l] @ m(TOBILLO)
        M['pie' + l] = Matrix.Translation(tob) @ Matrix.Rotation(math.radians(s * abre), 4, 'Z') @ Matrix.Rotation(math.radians(paso), 4, 'X') @ Matrix.Translation(-m(TOBILLO))
        rodillas[s] = (M['muslo' + l] @ m(RODILLA)) - (M['cadera'] @ m(CADERA))
    # Mano derecha con la maza: posición del puño y dirección de la maza y de la mano
    pos, maza, mano = Vector(p['puno']) + ALZA, Vector(p['maza']).normalized(), Vector(p['mano'])
    polo = p.get('codo_d', (-.75, .6, -.3))
    pos, maza, mano = abrir_guardia(M['pecho'], pos, maza, mano, polo)
    Rr = Matrix((FR.cross(DR), FR, DR))
    R = Matrix((maza.cross(mano), maza, mano)).transposed() @ Rr
    dm = Matrix.Translation(pos) @ R.to_4x4() @ Matrix.Translation(-PR)
    M['brazo.R'], M['antebrazo.R'] = dos_huesos(M['pecho'], HR, CR, MR, dm @ MR, polo, (0, 1, 0))
    M['mano.R'] = Matrix.Translation(M['antebrazo.R'] @ MR) @ R.to_4x4() @ Matrix.Translation(-MR)
    # Mano izquierda, pegada al agarre del escudo
    ex, ey, ez = p['escudo']
    # La campana nueva se apoya en el suelo al hincarse.
    ex, ez = ex * .88, max(ez + ALZA.z * .6, 1.004)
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
        a = math.degrees(math.atan2(empuje, .44)) * .92 + viento * (2.2 * math.sin(t - g * 1.0) + 1.2) + p.get('holgura', 0) * suave(-.6, .4, -n.y)
        b = -a * .30 + viento * (4.5 * math.sin(t - g * 1.0 - 1.1) + 1.5) + p.get('arrastre', 0) * max(0, n.y)
        w0, w1 = cuelga(g, 0), cuelga(g, 1)
        eje = Vector((0, 0, -1)).cross(n)
        M[f'tela{i}a'] = M['cadera'] @ giro(eje, a, w0)
        M[f'tela{i}b'] = M[f'tela{i}a'] @ giro(eje, b, w1)
    if p.get('gira'):  # todo el cuerpo da la vuelta, con armas y tela
        vuelta = giro((0, 0, 1), p['gira'], (0, 0, 0))
        M = {hueso: vuelta @ m for hueso, m in M.items()}
    return M


REPOSO = dict(cadera=(-.015, .0, -.030), yaw=-6, torso=-6, inclina=5, ladea=1.5, cabeza=9, mira=2, pie_i=((.215, .150, .105), 0, 26), pie_d=((-.185, -.150, .105), 0, 10),
              puno=(-.515, -.268, 1.056), maza=(.035, -.070, -1), mano=(-.20, -.88, -.48), codo_d=(-.55, .78, -.3), escudo=(.475, -.314, 1.045), esc_yaw=6, esc_cae=-4, esc_ladea=0)


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.3 * s, mira=2 + 1.2 * s2, cabeza=9 + 5 * math.sin(k * TAU + 1))
    q['cadera'] = (-.015 + .006 * s2, 0, -.030 + .004 * s)
    x, y, z = REPOSO['puno']
    q['puno'] = (x, y + .006 * s2, z + .010 * s)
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
                pie_i=pie(k, 1), pie_d=pie(k + .5, -1), puno=(-.54, -.20 - .14 * math.cos(a), 1.02 + .03 * abs(s)), maza=(.15, -.24, -.96), mano=(-.31, -.75, -.50),
                escudo=(.40, -.33 + .025 * math.cos(a), 1.150 + .016 * math.cos(2 * a)), esc_yaw=10 + 3 * math.cos(a), esc_cae=-7, viento=1.4, arrastre=16)


def golpe(k):
    s = k * 1.5  # segundos
    C = [
        (0.00, dict()),
        (.22, dict(cadera=(-.025, .025, -.045), yaw=-11, torso=-20, cabeza=22, puno=(-.70, -.02, 1.31), maza=(-.74, .4, -.60), mano=(-.71, -.62, -.35))),
        (0.46, dict(cadera=(-.03, .05, -.05), yaw=-16, torso=-30, inclina=-5, cabeza=36, puno=(-.46, .08, 1.80), maza=(-.25, .80, .55), mano=(.05, -.35, .95), codo_d=(-.9, .1, -.35))),
        (0.60, dict(cadera=(-.01, -.05, -.07), yaw=2, torso=6, inclina=10, cabeza=2, puno=(-.27, -.42, 1.66), maza=(.05, -.35, .94), mano=(.1, -1, -.1), codo_d=(-.9, .2, -.3))),
        (0.70, dict(cadera=(.02, -.11, -.12), yaw=14, torso=24, inclina=25, cabeza=-16, mira=-10, puno=(-.06, -.60, 1.10), maza=(-.08, -.99, -.30), mano=(.1, -.3, -1), codo_d=(-.8, .5, -.1))),
        (0.86, dict(cadera=(.02, -.11, -.13), yaw=15, torso=27, inclina=27, cabeza=-18, mira=-10, puno=(.02, -.54, .96), maza=(.34, -.72, -.60), mano=(.1, .1, -1), codo_d=(-.8, .5, -.1))),
        (1.50, dict()),
    ]
    facil = [lambda t: t * t, lambda t: 1 - (1 - t) ** 2, lambda t: t * t, lambda t: t, lambda t: 1 - (1 - t) ** 3, lambda t: t * t * (3 - 2 * t)]
    i = min(len(C) - 2, max(j for j, c in enumerate(C) if c[0] <= s + 1e-6))
    t = facil[i]((s - C[i][0]) / (C[i + 1][0] - C[i][0]))
    A, B = dict(REPOSO), dict(REPOSO)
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
    exportar('baluarte', materiales, construir, huesos(), pose, ANIMACIONES, PASO * 2, detalle={'escudo': 1.7, 'bronce': .7, 'hueco': .3, 'asta': 1.2, 'bordado': 1.45, 'malla': 1.4, 'acero': 1.25, 'tela': .9})
