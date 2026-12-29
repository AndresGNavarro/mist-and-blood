"""Arnés del Baluarte: medidas del cuerpo, placas, capa y maza. Sigue su lámina: siete cabezas y media de alto, cintura angosta y placas en punta.
La izquierda es +X y mira hacia -Y; lo que lleva espejo se copia al lado derecho."""
import math
from mathutils import Vector
from comun import TAU, azar, linea, mezcla, paralela, rango, simbolo, suave, tramos, vista, volteado

# ---------- medidas ----------
# Articulaciones del lado izquierdo; el derecho es su espejo.
HOMBRO, BRAZO, ANTEBRAZO = Vector((.206, .012, 1.522)), .285, .262
ABRE = math.radians(24)
D, O, F = Vector((math.sin(ABRE), 0, -math.cos(ABRE))), Vector((math.cos(ABRE), 0, math.sin(ABRE))), Vector((0, -1, 0))
CODO = HOMBRO + D * BRAZO
MUNECA = CODO + D * ANTEBRAZO
PUNO = MUNECA + D * .082 - O * .014
CADERA, RODILLA, TOBILLO = Vector((.100, 0, 1.030)), Vector((.112, -.014, .570)), Vector((.120, .022, .095))
CINTO = 1.160   # altura del cinturón
LUCERO = .585   # del puño al centro de cada bola de la maza
CORONA = 1.888  # lo alto del yelmo, sin las astas

# Contorno del torso: altura, medio ancho y medio fondo.
TORSO = [(1.08, .170, .140), (1.15, .160, .133), (1.21, .153, .128), (1.28, .163, .138), (1.36, .186, .155), (1.43, .201, .163), (1.48, .199, .156), (1.53, .174, .136), (1.575, .134, .110), (1.61, .108, .097)]
ANCHO, FONDO = [(z, x) for z, x, _ in TORSO], [(z, y) for z, _, y in TORSO]


def pico(x, ancho):
    """1 en el centro y 0 a los lados, en línea recta: deja una arista viva en lugar de un lomo."""
    return max(0, 1 - abs(x) / ancho)


def ronda(g):
    return (g + math.pi) % TAU - math.pi


def en_torso(g, z, saca=0.0, quilla=0.0):
    return Vector((math.sin(g) * (tramos(z, ANCHO) + saca), .006 - math.cos(g) * (tramos(z, FONDO) + saca) - quilla * pico(g, .85), z))


def pectoral(g, z):
    return .013 * math.exp(-((abs(g) - .55) / .34) ** 2) * math.exp(-((z - 1.425) / .055) ** 2)


def en_brazo(s, g, r):
    """Un punto del brazo: distancia desde el hombro, ángulo (0 hacia afuera, 90° al frente) y radio."""
    return HOMBRO + D * s + O * (math.cos(g) * r) + F * (math.sin(g) * r)


def eje_pierna(z):
    return TOBILLO.lerp(RODILLA, (z - TOBILLO.z) / (RODILLA.z - TOBILLO.z)) if z < RODILLA.z else RODILLA.lerp(CADERA, (z - RODILLA.z) / (CADERA.z - RODILLA.z))


def hoja(c, M, nombre, fn, us, vs, hueso, clavos=(), filo=.0021, bordes=(-1,), cu=False, grosor=.005, espejo=True, r=.0048, **k):
    """Una placa de acero con el canto pulido y sus remaches. fn(u, v) da la posición; clavos, los (u, v) de cada remache."""
    c.superficie(nombre, lambda u, v: (fn(u, v), (u * .1, v * .1)), us, vs, M['acero'], hueso, cu=cu, grosor=grosor, espejo=espejo, angulo=k.pop('angulo', 24), **k)
    for b in bordes:
        c.tubo('canto', [fn(u, vs[b]) for u in us], filo, M['filo'], hueso, 5, espejo=espejo)
    if clavos:
        puntos = []
        for u, v in clavos:
            p, e = fn(u, v), .01
            n = (fn(u + e, v) - p).cross(fn(u, v - e) - p).normalized()
            medio = sum((fn(x, y) for x in (us[0], us[-1], us[len(us) // 2]) for y in (vs[0], vs[-1])), Vector()) / 6
            puntos.append((p, n if n.dot(p - medio) > 0 else -n))
        c.remaches('remache', puntos, M['filo'], hueso, r, espejo=espejo)


# ---------- cabeza ----------
def yelmo(c, M):
    acero, filo = M['acero'], M['filo']
    K = .78  # escala del yelmo entero

    def aqui(p):
        return Vector((p.x * K, .010 + (p.y - .010) * K * 1.03, CORONA - (1.875 - p.z) * .81))
    # De la mandíbula a la coronilla: radio, altura, cuánto baja al frente y cuánto sale la quilla.
    perfil = [
        (.127, 1.602, -.060, .050), (.126, 1.611, -.060, .050), (.106, 1.645, -.028, .046), (.102, 1.690, -.030, .042),
        (.110, 1.741, -.076, .044), (.115, 1.754, -.056, .050), (.114, 1.771, -.036, .048), (.105, 1.801, .002, .040),
        (.079, 1.834, .015, .031), (.042, 1.853, .015, .020), (.001, 1.879, 0, 0)]
    angulos = [.080, .16, .42, .72, 1.02, 1.24, 1.48, 1.72, 1.96, 2.2, 2.44, 2.68, 2.92, math.pi]
    gs = [-g for g in angulos[::-1]] + [0] + angulos

    def chapa(g, k, hunde=0):
        r, z, punta, quilla = perfil[k]
        s, co, v = math.sin(g), math.cos(g), pico(g, 1.32)
        r -= hunde
        return aqui(Vector((s * r, .007 - co * r * 1.08 - quilla * v ** 1.6, z + v * punta)))

    def ranura(i, j):
        g = abs((gs[i] + gs[i + 1]) / 2)
        return (g < .08 and j < 5) or (g < 1.02 and j == 4)

    c.superficie('visera', lambda g, k: (chapa(g, k), (g * .11, k * .03)), gs, range(len(perfil)), acero, 'cabeza', cu=True, saltar=ranura, grosor=.004, angulo=23, canto=M['asta'])
    c.superficie('sombra', lambda g, k: (chapa(g, k, .012), (g * .1, k * .03)), gs, range(7), M['hueco'], 'cabeza', cu=True)
    for lado in (-1, 1):
        def cara(g, k):
            return chapa(g * lado, k)
        c.tubo('mandíbula', [cara(g, 0) for g in angulos], .0027, filo, 'cabeza', 6)
        c.tubo('mejilla', [cara(1.24, k) for k in range(7)], .0021, filo, 'cabeza', 5)
        c.tubo('nasal', [cara(.080, k) for k in range(5)] + [cara(g, 4) for g in angulos[1:5]], .0021, filo, 'cabeza', 6)
        c.tubo('ceja', [cara(g, 5) for g in [0] + angulos[:6]], [.0040, .0036, .0035, .0033, .0030, .0022, .001], filo, 'cabeza', 6)
        c.tubo('carrillera', [cara(.16, 1), cara(.42, 2), cara(.72, 3), cara(1.02, 3)], [.0008, .0022, .0022, .0008], acero, 'cabeza', 5)
        c.tubo('sien', [cara(1.72, 1), cara(1.48, 3), cara(1.30, 5)], [.0008, .0022, .0008], acero, 'cabeza', 5)
        c.remaches('tachuela', [(cara(g, 1).lerp(cara(g, 2), .35), (math.sin(g * lado), -math.cos(g), 0)) for g in (.42, 1.02, 1.72, 2.44)], filo, 'cabeza', .0036)
    # La cimera es una cuchilla: alta en la frente y afilada hacia la nuca.
    dorso = [chapa(0, k) for k in range(5, 11)] + [chapa(math.pi, k) for k in (9, 8, 7, 6)]
    alto = [.001, .005, .008, .010, .010, .010, .009, .007, .004, .001]
    centro = aqui(Vector((0, 0, 1.75)))

    def cimera(u, i):
        fuera = (dorso[i] - centro).normalized()
        return dorso[i] - fuera * .003 + fuera * (alto[i] + .003) * (1 - abs(u)) + Vector((u * .0075, 0, 0)), (u * .01, i * .02)
    c.superficie('cimera', cimera, [-1, 0, 1], range(len(dorso)), acero, 'cabeza', angulo=20)
    c.tubo('filo.cimera', [cimera(0, i)[0] for i in range(len(dorso))], .0016, filo, 'cabeza', 5)

    def asta(nudos, grosor):
        # El nervio crece en anillos sobre una curva de Catmull-Rom.
        puntos, radios = [], []
        vs = [aqui(Vector(p)) for p in nudos]
        ext = [vs[0] * 2 - vs[1], *vs, vs[-1] * 2 - vs[-2]]
        for i in range(len(vs) - 1):
            a, b, d, e = ext[i:i + 4]
            for j in range(9):
                t = j / 9
                p = b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * b - a - 3 * d + e)))
                f = (i + t) / (len(vs) - 1)
                r = grosor * K * (1 - f) ** .80
                puntos.append(p)
                radios.append(r * (1.06 if j % 3 == 0 else .955 if j % 3 == 1 else 1))
        c.tubo('asta', puntos + [vs[-1]], radios + [.0005], M['asta'], 'cabeza', 12, angulo=22)

    for lado in (-1, 1):
        raiz = aqui(Vector((lado * .082, .01, 1.768)))
        eje = Vector((lado, 0, .38))
        c.torno('encastre', [(a * K, b * K) for a, b in ((.044, -.018), (.064, .017), (.066, .028), (.058, .034), (.057, .049), (.052, .053))], raiz, eje, acero, 'cabeza', 16, angulo=24)
        c.torno('virola', [(a * K, b * K) for a, b in ((.057, .045), (.060, .048), (.060, .052), (.052, .055))], raiz, eje, filo, 'cabeza', 16)
    # Las astas no son iguales: la izquierda sube entera y la derecha se parte en dos.
    asta([(.100, .01, 1.776), (.190, .016, 1.808), (.262, .030, 1.868), (.282, .037, 1.945), (.246, .012, 2.022), (.168, -.020, 2.060), (.066, -.046, 2.064)], .054)
    asta([(-.100, .01, 1.776), (-.186, -.012, 1.818), (-.262, -.045, 1.824), (-.322, -.068, 1.782), (-.336, -.086, 1.718), (-.298, -.108, 1.652)], .054)
    asta([(-.232, -.032, 1.815), (-.292, .010, 1.836), (-.288, .034, 1.894), (-.236, .040, 1.944), (-.160, .016, 1.964), (-.080, -.028, 1.944)], .036)


def gorguera(c, M):
    c.torno('cuello', [(.124, 1.555), (.116, 1.585), (.102, 1.606), (.088, 1.625), (.080, 1.660), (.078, 1.700)], (0, .010, 0), (0, 0, 1), M['malla'], lambda p: {'pecho': 1 - .5 * suave(1.60, 1.68, p.z), 'cabeza': .5 * suave(1.60, 1.68, p.z)}, 24)
    c.torno('vuelta', [(.108, 1.598), (.114, 1.605), (.112, 1.616), (.098, 1.619)], (0, .010, 0), (0, 0, 1), M['malla'], 'pecho', 24)


# ---------- torso ----------
def coraza(c, M, torso):
    """Peto y tres launas. Cada orilla sube en arco por las costillas y cae en punta sobre el esternón."""
    def orilla(base, arco, punta):
        return lambda g: base + arco * math.sin(math.pi * min(1, abs(g) / 1.45)) ** 2 - punta * pico(g, .50)

    def launa(nombre, abajo, arriba, saca, quilla):
        def fn(g, t):
            z = mezcla(abajo(g), arriba, t)
            return en_torso(g, z, saca + pectoral(g, z) + .0065 * suave(.13, .02, t), quilla * suave(1.60, 1.42, z))
        hoja(c, M, nombre, fn, rango(-math.pi, math.pi, 44), [0, .05, .16, .45, .75, 1], torso, [(g, .13) for g in (-1.42, -.74, .74, 1.42)], cu=True, espejo=False, bordes=(0,), angulo=22)
        return fn
    launa('faja', orilla(1.090, 0, 0), 1.240, .003, .006)
    launa('launa3', orilla(1.183, .022, .024), 1.292, .008, .013)
    launa('launa2', orilla(1.240, .032, .027), 1.385, .014, .017)
    peto = launa('peto', orilla(1.312, .046, .026), 1.560, .021, .019)
    for lado in (-1, 1):  # nervios repujados: del brazo hacia la punta
        for ruta in (((1.32, .62), (1.02, .42), (.80, .20), (.70, .02)), ((1.52, .52), (1.34, .30), (1.22, .06))):
            c.tubo('nervio', [peto(lado * g, t) for g, t in ruta], [.0006, .0026, .0026, .0008][:len(ruta) - 1] + [.0008], M['acero'], torso, 5)

    def babero(u, t):
        # La pañoleta: un pico de tela que cae del cuello, con la orilla deshilada.
        g = u * 1.36
        base = 1.348 + .172 * abs(u) ** .82 + .010 * azar(u * 19, 4) * (1 - pico(u, .08))
        z = mezcla(base, 1.598, t)
        doblez = .0055 * math.sin(15 * g + 2 * t) * (1 - .75 * math.cos(g)) + .003 * azar(u * 6, 8 * t)
        return en_torso(g, z, .032 + pectoral(g, z) + doblez, .022 * suave(1.60, 1.42, z)), (g * .19, z)
    us = rango(-1, 1, 32)
    tela = c.superficie('babero', babero, us, [0, .07, .22, .42, .62, .80, .92, 1], M['tela'], torso, grosor=.004, angulo=60, mira='eje')
    c.fleco('hilacha', [babero(u, 0)[0] for u in us], [(0, -.1, -1)] * len(us), M['tela'], torso, 54, .013, 5)
    c.tubo('escote', [babero(u, 1)[0] for u in us], .0065, M['tela'], torso, 7)
    frente = vista((0, 0, 1.470))
    c.calco('torre', tela, simbolo('baluarte', .128, (0, .004)), M['bordado'], **frente)
    greca = [(-.182, .062), (-.146, .052), (-.146, .034), (-.116, .025), (-.114, .006), (-.084, -.003), (-.034, -.086)]
    for d in (0, .0105):
        g = linea(paralela(greca, d), .0046)
        for lado in (g, volteado(g)):
            c.calco('greca', tela, lado, M['bordado'], **frente)


def capa(c, M, torso, falda):
    """Un solo paño. De los dos hombros al borde gastado, sin costura en la cintura."""
    def peso(p):
        return torso(p) if p.z > 1.12 else falda(p)

    def paño(u, v):
        # El viento hincha el costado de la maza. Los pliegues se abren desde la nuca.
        desgaste = .021 * math.sin(38 * u) + .056 * azar(26 * u, 9) - .057 * abs(u)
        t = v + desgaste * v ** 8
        cae = suave(-.012, .076, t)
        pliegue = 19 * u + 3 * t + .6 * math.sin(5 * t)
        onda = (.003 + .006 * cae + .019 * t) * math.sin(pliegue) + .008 * cae * math.sin(36 * u - t)
        vuelo = suave(0, .42, t) * suave(1.1, .68, t)
        radio = .146 + .064 * cae + .167 * t + onda
        ang = u * (1.24 + .10 * t)
        x = math.sin(ang) * radio - .136 * t * t - .139 * vuelo * suave(.14, -1, u)
        y = .025 + .131 * t + .059 * vuelo + math.cos(ang) * (.107 + .069 * cae + .130 * t + onda)
        z = 1.595 - .028 * abs(u) - 1.469 * t
        return Vector((x, y, z)), (u * .29, t * 1.469)

    # El propio bajo acaba en picos. Ambas caras y todo el canto comparten el mismo contorno.
    c.superficie('capa', paño, rango(-1, 1, 60), [0, .024, *rango(.05, 1, 19)], M['tela'], peso,
                 angulo=67, grosor=.0025, solo_borde=False, mira='eje')


# ---------- hombros y brazos ----------
def hombreras(c, M):
    hom = 'hombro.L'
    L, U = Vector((.955, 0, -.297)), Vector((.297, 0, .955))  # hacia afuera y hacia arriba, apenas ladeado
    C = HOMBRO + Vector((-.006, 0, -.010))

    def domo(u, v):
        """La placa de arriba. Se levanta en arista por fuera y su orilla sale en punta, como alero."""
        f = ronda(u * TAU)
        a = v * 1.60
        fuera, dentro = pico(f, .80), pico(abs(f) - 1.95, .42)
        radio = mezcla(.115, .072, suave(1.35, 2.7, abs(f)))
        alero = suave(.72, 1, v)
        rh = radio * math.sin(a) + .011 * pico(f, .42) * math.sin(a) + .036 * fuera * alero ** 2 + (.004 if v > .90 else 0)
        return C + (L * math.cos(f) + F * math.sin(f)) * rh + U * (.098 * math.cos(a) - .034 * fuera * alero - .038 * dentro * alero)
    hoja(c, M, 'hombrera', domo, rango(0, 1, 36), [.03, .18, .36, .54, .72, .84, .90, .915, 1], hom, [(x, .80) for x in (.10, .25, .345, .655, .75, .90)], cu=True, grosor=.006, bordes=(-1,), filo=.0025)

    def lamina(nombre, s0, s1, r0, r1, abre, hueso, punta, vuela, clavos=True):
        def fn(g, v):
            p = pico(g, .85) * v ** 1.6
            return en_brazo(mezcla(s0, s1, v) + punta * p + .012 * v * pico(abs(g) - abre, .45), g, mezcla(r0, r1, v) + vuela * p + .008 * pico(g, .40) + (.003 if v > .85 else 0))
        hoja(c, M, nombre, fn, rango(-abre, abre, 20), [0, .3, .6, .82, .86, 1], hueso, [(g, .74) for g in (-abre * .86, abre * .86)] if clavos else (), grosor=.005)
    medio = lambda p: {'hombro.L': .5, 'brazo.L': .5}
    lamina('lam1', .040, .122, .094, .101, 1.62, medio, .044, .032)
    lamina('lam2', .098, .172, .087, .094, 1.50, 'brazo.L', .046, .032)
    lamina('lam3', .150, .220, .080, .087, 1.36, 'brazo.L', .046, .030)

    def alzacuello(t, w):
        # Banda entre el cuello y el hombro: arranca en punta sobre el pecho y se levanta junto a la nuca.
        a, fino = t * 1.62, 1 - .72 * abs(t) ** 3
        return Vector((.126 + .078 * (w - .5) * fino + .012 * abs(math.sin(a)), .008 - math.sin(a) * .150, 1.498 + .124 * math.cos(a) + .014 * pico(w - .5, .5) + .010 * (w - .5) * math.cos(a)))
    hoja(c, M, 'alzacuello', alzacuello, rango(-1, 1, 18), [0, .08, .5, .92, 1], lambda p: {'hombro.L': .45, 'pecho': .55}, [(.80, .5), (.62, .5), (-.80, .5)], bordes=(0, -1), grosor=.005)


def brazos(c, M):
    acero = M['acero']

    def tramo(nombre, perfil, material, hueso, lados=16, quilla=0.0, punta=0.0, filos=(), **k):
        """perfil: (distancia desde el hombro, radio). La primera orilla puede salir en punta hacia el codo."""
        def fn(u, i):
            s, r = perfil[i]
            g = ronda(u * TAU)
            q = punta * pico(g, .75) * (1 - i / 3) if i < 3 else 0
            return en_brazo(s - q, g, r + quilla * pico(g, .55) + q * .35)
        us = rango(0, 1, lados)
        c.superficie(nombre, lambda u, i: (fn(u, i), (u * .42, perfil[i][0])), us, range(len(perfil)), material, hueso, cu=True, espejo=True, angulo=k.pop('angulo', 24), **k)
        for i in filos:
            c.tubo('canto', [fn(u, i) for u in us], .0021, M['filo'], hueso, 5, espejo=True)
    dobla = lambda p: {'brazo.L': 1 - suave(.25, .32, (p - HOMBRO).dot(D)), 'antebrazo.L': suave(.25, .32, (p - HOMBRO).dot(D))}
    medio = lambda p: {'brazo.L': .5, 'antebrazo.L': .5}
    tramo('manga', [(-.02, .062), (.05, .073), (.12, .076), (.19, .070), (.25, .061), (.29, .057), (.34, .056)], M['malla'], dobla, 16, angulo=50)
    tramo('brazal', [(.168, .075), (.174, .077), (.200, .076), (.232, .072), (.246, .074), (.252, .077)], acero, 'brazo.L', 16, .006, filos=(0, 5), grosor=.004)

    # Codera de cuatro puntas: la que sube por el brazo es la más larga.
    ec = (O * .80 - F * .60).normalized()
    e2 = ec.cross(D)
    contorno = [(-.118, 0), (-.056, .036), (-.030, .058), (.004, .104), (.030, .058), (.050, .034), (.092, 0), (.050, -.034), (.030, -.058), (.004, -.104), (-.030, -.058), (-.056, -.036)]

    def codera(i, a):
        s, t = contorno[int(i) % 12]
        s, t = s * a, t * a
        lomo = math.sqrt(max(.0004, .071 ** 2 - (t * .62) ** 2)) + .009
        return CODO + D * s + e2 * t + ec * (lomo + .026 * pico(t, .055) * pico(s, .13) + .016 * suave(.055, .118, max(-s, abs(t))))
    hoja(c, M, 'codera', codera, range(13), [.04, .45, .82, .94, 1], medio, [(3, .62), (9, .62)], cu=True, grosor=.005, angulo=16, filo=.0023)

    def launa(nombre, s0, s1, r0, r1, hueso, punta):
        def fn(g, v):
            p = pico(g, .9) * v
            return en_brazo(mezcla(s0, s1, v) + punta * p, g - .55, mezcla(r0, r1, v) + .010 * p + (.0025 if v > .8 else 0))
        hoja(c, M, nombre, fn, rango(-2.0, 2.0, 16), [0, .4, .78, .82, 1], hueso)
    launa('cod1', .300, .366, .066, .074, 'antebrazo.L', .026)
    launa('cod2', .338, .404, .065, .071, 'antebrazo.L', .028)
    tramo('avambrazo', [(.330, .060), (.350, .064), (.390, .0655), (.430, .062), (.470, .054), (.505, .046), (.525, .043)], acero, 'antebrazo.L', 18, .008)
    c.tubo('nervio', [en_brazo(s, g, r) for s, g, r in ((.400, 1.25, .0655), (.440, 1.0, .061), (.500, .86, .047))], [.0006, .0024, .0006], acero, 'antebrazo.L', 5, espejo=True)
    tramo('manopla', [(.460, .068), (.466, .067), (.496, .057), (.525, .046), (.545, .042), (.556, .043)], acero, lambda p: {'antebrazo.L': .6, 'mano.L': .4}, 18, .004, .046, filos=(0,), grosor=.004)


def manos(c, M):
    """El escudo se empuña hacia arriba. El eje de golpe de la maza apunta hacia abajo."""
    acero = M['acero']
    for lado, hueso in ((1, 'mano.L'), (-1, 'mano.R')):
        def espejo(p):
            return Vector((lado * p.x, p.y, p.z))

        # En la derecha, girar el guantelete media vuelta alrededor del antebrazo.
        # El pulgar queda arriba y los nudillos miran hacia fuera. La maza conserva su eje.
        d, fuera, arriba = espejo(D), espejo(O) * lado, F * lado
        centro = espejo(PUNO)
        base = espejo(MUNECA)

        def eje(s):
            return base.lerp(centro, (s - BRAZO - ANTEBRAZO) / .082)

        def palma(u, i):
            s, a, b = [(.545, .029, .035), (.565, .033, .043), (.600, .034, .048), (.632, .028, .047), (.645, .015, .040)][i]
            g = u * TAU
            q = (abs(math.cos(g)) ** 3 + abs(math.sin(g)) ** 3) ** (-1 / 3)
            radial = .005 + .014 * suave(.545, .612, s)
            return eje(s) + fuera * (radial + math.cos(g) * q * a * 1.08) + arriba * math.sin(g) * q * b * 1.10, (g * .04, s)
        c.superficie('palma', palma, rango(0, 1, 14), range(5), acero, hueso, cu=True)

        def dorso(x, v):
            s = mezcla(.545, .628, v) + .010 * pico(x, .5) * v
            return eje(s) + fuera * (.040 + .014 * v + .008 * pico(x, .8) - .010 * x * x) + arriba * x * (.044 + .008 * v)
        hoja(c, M, 'dorso', dorso, rango(-1, 1, 8), [0, .5, .9, 1], hueso, grosor=.004, filo=.0017, espejo=False)
        for k, (f, r) in enumerate([(-.040, .0120), (-.0135, .0140), (.0135, .0145), (.040, .0132)]):
            pts = [centro + arriba * f + (fuera * math.cos(a) + d * math.sin(a)) * (.037 - .003 * (j % 2)) for j, a in enumerate(rango(.25, 3.9, 9))]
            c.tubo(f'dedo{k}', pts, [r * q for q in (.85, 1.16, .94, 1.14, .92, 1.10, .92, 1.06, .85, .45)], acero, hueso, 6, angulo=20)
            c.torno(f'nudillo{k}', [(.0115, -.004), (.0095, .004), (.0006, .016)], centro + arriba * f + fuera * .046 + d * .010, fuera + d * .35, acero, hueso, 5, angulo=15)
        # El pulgar opone la palma al mango y descansa sobre el índice.
        pulgar = [centro + arriba * f + fuera * a + d * b for f, a, b in (
            (.031, .003, -.050), (.051, -.014, -.036), (.056, -.037, -.014),
            (.048, -.045, .012), (.031, -.038, .031), (.023, -.023, .043))]
        c.tubo('pulgar', pulgar, [.016, .017, .016, .014, .013, .009], acero, hueso, 8, angulo=28)


# ---------- cadera y piernas ----------
def escarcelas(c, M):
    """Cuatro launas por lado. La esquina de afuera de cada una se alarga y se despega del cuerpo."""
    for lado in (-1, 1):
        huesos = {'cadera': .34, 'tela1a': .30, 'tela2a': .36} if lado > 0 else {'cadera': .34, 'tela7a': .30, 'tela6a': .36}
        for k in range(4):
            def fn(u, v):
                g = .43 + .05 * k + (1.62 - .10 * k) * u
                punta = pico(u - .70, .42) ** 1.25
                z = 1.128 - .072 * k + .020 * suave(0, .5, u) - v * (.108 + .030 * u + .070 * punta)
                r = .044 + .015 * k + .003 * k * k * v + .036 * v + .052 * punta * v ** 1.5 + .008 * pico(u - .70, .22) * v
                return Vector((lado * math.sin(g) * (.160 + r), -math.cos(g) * (.134 + r), z))
            hoja(c, M, 'escarcela', fn, [0, .05, .16, .28, .40, .52, .62, .70, .78, .88, .96, 1], [0, .10, .45, .80, .86, 1], lambda p, h=huesos: h, [(.06, .70), (.06, .26), (.95, .66)], grosor=.006, espejo=False, mira='eje', angulo=20, filo=.0024)
            c.tubo('canto', [fn(0, v) for v in (0, .45, .86, 1)], .0021, M['filo'], lambda p, h=huesos: h, 5)


def piernas(c, M):
    acero, medio = M['acero'], lambda p: {'muslo.L': .5, 'pierna.L': .5}

    def funda(nombre, perfil, material, pesos, lados=20, quilla=0.0, flecha=0.0, **k):
        """perfil: (altura, radio, cuánto crece atrás, cuánto crece al frente). flecha: cuánto sube al centro la orilla de abajo."""
        def fn(u, i):
            z, r, atras, frente = perfil[i]
            g = ronda(u * TAU)
            z += flecha * pico(g, 1.4) * max(0, 1 - i / 4)
            co = math.cos(g)
            return eje_pierna(z) + Vector((math.sin(g) * r, -co * r * (frente if co > 0 else atras) - quilla * pico(g, .60), 0)), (g * .08, z)
        c.superficie(nombre, fn, rango(0, 1, lados), range(len(perfil)), material, pesos, cu=True, espejo=True, angulo=k.pop('angulo', 22), **k)
        return lambda g, i: fn(g / TAU, i)[0]
    funda('quijote', [(.610, .068, 1, 1.05), (.660, .074, 1.02, 1.06), (.740, .082, 1.05, 1.10), (.830, .089, 1.05, 1.10), (.930, .093, 1.05, 1.04), (1.04, .092, 1.05, 1)], acero, 'muslo.L', 20, .009)
    funda('corva', [(.500, .053, 1, 1), (.570, .056, 1, 1), (.640, .060, 1, 1)], M['malla'], lambda p: {'pierna.L': 1 - suave(.53, .61, p.z), 'muslo.L': suave(.53, .61, p.z)}, 14, angulo=50)
    greba = funda('greba', [(.160, .068, 1.06, 1.10), (.167, .066, 1.06, 1.10), (.186, .057, 1.10, 1.08), (.215, .051, 1.16, 1.08), (.255, .052, 1.22, 1.08), (.320, .062, 1.30, 1.08), (.390, .071, 1.30, 1.08), (.450, .072, 1.20, 1.08), (.500, .066, 1.08, 1.08), (.530, .064, 1.05, 1.08)], acero, 'pierna.L', 22, .013, .036)
    c.tubo('canto', [greba(g, 0) for g in rango(-math.pi, math.pi, 22)], .0022, M['filo'], 'pierna.L', 5, espejo=True)
    c.tubo('espinilla', [greba(0, i) for i in range(10)], [.0012, .0022, .0024, .0024, .0024, .0024, .0024, .0022, .0018, .0008], M['filo'], 'pierna.L', 5, espejo=True)
    for ruta in (((.95, 8), (.98, 6), (.86, 4), (.62, 2)), ((-.95, 8), (-.98, 6), (-.86, 4), (-.62, 2)), ((2.0, 8), (1.95, 6), (1.9, 4), (1.8, 2))):
        c.tubo('nervio', [greba(g, i) for g, i in ruta], [.0008, .0026, .0024, .0008], acero, 'pierna.L', 5, espejo=True)

    def launa(nombre, z0, z1, r0, r1, punta, hueso, abre=1.75, clavos=True, saca=0.0):
        """Launa en ángulo. Con punta positiva, la orilla libre sube al centro; negativa, baja."""
        def fn(g, v):
            z = mezcla(z0, z1, v) + punta * pico(g, 1.35) * v
            r = mezcla(r0, r1, v) + (.003 if v > .84 else 0)
            return eje_pierna(z) + Vector((math.sin(g) * r, -math.cos(g) * r * 1.10 - .012 * pico(g, .60) - saca * v * pico(g, 1.3), 0))
        hoja(c, M, nombre, fn, rango(-abre, abre, 18), [0, .4, .82, .86, 1], hueso, [(-abre * .86, .66), (abre * .86, .66)] if clavos else ())
    launa('sobre3', .690, .752, .085, .090, .052, 'muslo.L')
    launa('sobre2', .646, .706, .084, .089, .052, 'muslo.L')
    launa('sobre1', .600, .660, .083, .088, .050, 'muslo.L')
    launa('bajo1', .560, .482, .080, .085, -.060, 'pierna.L')
    launa('bajo2', .520, .438, .074, .081, -.060, 'pierna.L')

    # Rodillera: rombo con quilla, dos aletas y la punta de abajo larga.
    contorno = [(0, .130), (.038, .088), (.068, .050), (.102, .026), (.077, -.018), (.051, -.074), (0, -.148), (-.051, -.074), (-.077, -.018), (-.102, .026), (-.068, .050), (-.038, .088)]

    def rodillera(i, a):
        x, z = contorno[int(i) % 12]
        x, z = x * a, z * a
        lomo = math.sqrt(max(.0009, .088 ** 2 - (x * .70) ** 2))
        return RODILLA + Vector((x, -lomo - .034 * pico(x, .072) * pico(z, .150) - .004, z))
    hoja(c, M, 'rodillera', rodillera, range(13), [.04, .40, .74, .92, 1], medio, [(3, .60), (9, .60)], cu=True, angulo=14, filo=.0024)
    c.tubo('quilla', [rodillera(i, a) for i, a in ((0, 1), (0, .74), (0, .40), (0, .04), (6, .40), (6, .74), (6, 1))], [.001, .0024, .003, .0034, .003, .0024, .001], M['filo'], medio, 5, espejo=True)

    # Empeine y escarpe: cada launa se monta en la anterior y todas llevan arista al centro.
    launa('tobillo1', .200, .124, .052, .065, .034, 'pierna.L', 1.9, saca=.006)
    launa('tobillo2', .160, .088, .056, .068, .030, lambda p: {'pierna.L': .5, 'pie.L': .5}, 1.9, saca=.020)
    pie = [(-.080, .010, .034), (-.074, .034, .074), (-.060, .046, .100), (-.020, .050, .112), (.022, .050, .108), (.052, .053, .104), (.053, .048, .095), (.090, .054, .090), (.091, .049, .081), (.126, .055, .076), (.127, .050, .067), (.160, .054, .062), (.161, .049, .054), (.200, .046, .047), (.230, .034, .036), (.247, .016, .022), (.252, .002, .010)]
    pie = [(a * 1.06, w * 1.20, h * 1.14) for a, w, h in pie]
    orillas = (5, 7, 9, 11)

    def escarpe(u, i):
        a, w, h = pie[i]
        g = mezcla(-1.92, 1.92, u)
        x, z = math.sin(g), math.cos(g)
        q = (abs(x) ** 2.4 + abs(z) ** 2.4) ** (-1 / 2.4)
        lomo = pico(g, .55)
        a -= .016 * abs(x) ** 1.5 * (i > 3) * suave(.25, .12, a)  # las orillas hacen flecha hacia la punta
        return Vector((TOBILLO.x + x * q * w + a * .05, TOBILLO.y - a, max(.004, (z * q * .72 + .28) * h + .008 * lomo * suave(.25, .20, a))))
    us = rango(0, 1, 16)
    c.superficie('escarpe', lambda u, i: (escarpe(u, i), (u * .2, pie[i][0])), us, range(len(pie)), acero, 'pie.L', espejo=True, angulo=22)
    for i in orillas:
        c.tubo('canto', [escarpe(u, i) for u in us], .0019, M['filo'], 'pie.L', 5, espejo=True)
    c.superficie('suela', lambda u, i: (Vector((TOBILLO.x + u * (pie[i][1] + .003) + pie[i][0] * .05, TOBILLO.y - pie[i][0], .003)), (u * .05, pie[i][0])), [-1, 1], range(len(pie)), M['cuero'], 'pie.L', espejo=True, mira=None, invertir=True)


# ---------- maza ----------
def maza_doble(c, M, centro, eje):
    """Dos luceros en un asta larga, con el punto medio del enmangue en la palma del guantelete."""
    mano, acero = 'mano.R', M['acero']
    c.torno('mango', [(.0185, -.53), (.0150, -.24), (.0160, 0), (.0150, .24), (.0185, .53)], centro, eje, acero, mano, 12)
    c.torno('empuñadura', [(.0195, -.168), (.0215, 0), (.0195, .168)], centro, eje, M['cuero'], mano, 12)
    a = Vector((1, 0, 0))
    b = eje.cross(a)
    cinta = [centro + eje * mezcla(-.16, .16, t) + (a * math.sin(t * TAU * 11) + b * math.cos(t * TAU * 11)) * .0195 for t in rango(0, 1, 132)]
    c.tubo('trenza', cinta, .0028, M['cuero'], mano, 5)
    for s in (-1, 1):
        d = eje * s
        for dist in (.172, .468):
            c.torno('abrazadera', [(.015, -.027), (.0245, -.023), (.0245, -.017), (.0212, -.015), (.0212, .015), (.0245, .017), (.0245, .023), (.015, .027)], centro + d * dist, d, M['bronce'], mano, 14, angulo=24)
        p = centro + d * LUCERO
        c.torno('lucero', [(.017, -.070), (.044, -.053), (.062, -.026), (.067, 0), (.062, .026), (.044, .053), (.015, .068)], p, d, acero, mano, 10, angulo=14)
        for n, altura, fase, largo in ((8, 0, 0, .148), (5, .68, .35, .130), (5, -.67, 0, .124), (1, 1, 0, .146)):
            for g in rango(fase, fase + TAU, n)[:-1]:
                direccion = d * altura + (a * math.cos(g) + b * math.sin(g)) * math.sqrt(1 - altura ** 2)
                c.torno('púa', [(.0215, .054), (.0165, .068), (.0005, largo)], p, direccion, acero, mano, 6, angulo=16)
