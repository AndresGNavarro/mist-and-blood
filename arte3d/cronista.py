"""El Cronista. Uso: npm run heroe -- cronista y npm run pintar -- cronista."""
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, azar, linea, mezcla, rango, rombo, simbolo, suave, vista, volteado  # noqa: E402
from figura_cronista import agarre, manos, pigmentos, rostro  # noqa: E402
from grimorio_cronista import AROS, ENGANCHE, LIBRO, Y, Z, aros, campana, libro, sello  # noqa: E402
from habilidades_cronista import habilidades  # noqa: E402
from persona import F, Persona, claves, espejo  # noqa: E402
from sentarse import telas_de_persona, tender  # noqa: E402
from taller import exportar  # noqa: E402

P = Persona(hombro=.182, cadera=.098)
P.extras = [('libro', LIBRO, LIBRO + Z * .1, None), ('cadena', ENGANCHE, ENGANCHE - Z * .42, 'libro')]
P.extras += [(f'aro{i}', AROS, AROS + Z * .1, None) for i in range(3)]
AGARRE = agarre(P, LIBRO)
TELAS = telas_de_persona()


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    pigmentos(M)
    oro = ((.022, .014, .016), (.38, .235, .087))
    m.tela(M, 'tunica', (.018, .015, .023), (.045, .040, .058), (.090, .081, .105), lodo=.45)
    m.tela(M, 'tunica_b', (.018, .015, .023), (.045, .040, .058), (.090, .081, .105), lodo=.4, ribete=oro)
    m.tela(M, 'abrigo', (.011, .010, .018), (.034, .031, .048), (.075, .067, .091), lodo=.44, ribete=oro)
    m.tela(M, 'paño', (.018, .015, .022), (.053, .047, .064), (.103, .092, .112), lodo=.28)
    m.tela(M, 'estola', (.011, .009, .015), (.030, .025, .037), (.068, .057, .074), lodo=.28)
    m.cuero(M, 'pasta', (.018, .010, .009), (.071, .037, .022), (.20, .127, .072))
    m.luz(M, (1.0, .49, .115), 2.0)
    return M, M.mats


def ribetes(ob, n, franjas, material):
    """La orla comparte vértices y pesos con la prenda, incluso al doblar el brazo."""
    indice = len(ob.data.materials)
    ob.data.materials.append(material)
    for cara in ob.data.polygons:
        if cara.index // n in franjas:
            cara.material_index = indice


def pliegues(g, d):
    fase = g * 13 + .78 * math.sin(5 * g + .8 * d) + .85 * d
    onda = .77 * math.sin(fase) + .32 * math.sin(2 * fase + .9) + .33 * math.sin(g * 7 + .3)
    return (.010 + .031 * d) * onda


def faldas(c, M):
    # Cada capa recoge los mismos pliegues largos a distinta altura. La cola se abre atrás.
    def capa(nombre, material, orden, a, b, columnas, filas):
        def paño(g, t):
            s, co = math.sin(g), math.cos(g)
            frente, atras = max(co, 0), max(-co, 0)
            if orden == 0:
                bajo = .054 + .104 * max(0, math.cos(g + .38)) ** 12 + .045 * max(0, math.cos(g - .67)) ** 15
            elif orden == 1:
                bajo = .145 + .078 * math.sin(g * 3 - .45) + .115 * frente ** 3
            elif orden == 2:
                bajo = .193 + .257 * frente ** 1.4 - .119 * atras ** 2 + .045 * math.sin(g * 4 + 1)
            else:
                bajo = .55 + .113 * math.sin(g * 4 - .9) + .08 * frente - .15 * atras
            bajo += .019 * abs(azar(12 * g, 7 + orden)) + .009 * math.sin(15 * g)
            z = mezcla(1.08 if orden < 2 else 1.405, bajo, t)
            d = suave(1.19, .04, z)
            pliegue = pliegues(g, d) + .004 * azar(6 * s, 6 * co, z * 5)
            hombro = suave(1.14, 1.40, z)
            extra = (.012 + .007 * d) * orden
            rx = .157 + .076 * d + extra + .022 * hombro
            ry = .120 + .099 * d + extra - .011 * hombro
            if orden > 1:
                cola = atras ** 2 * d ** 3
                rx += .046 * cola - .054 * suave(1.28, 1.405, z)
                ry += .193 * cola + .038 * atras * hombro - .036 * frente * hombro
                if orden == 3:
                    rx += .077 * abs(s) ** 3 * suave(1.37, .95, z) * suave(.38, .76, z)
                    pliegue += .014 * math.sin(17 * g + z * 4) * suave(1.39, 1.14, z)
            x = s * (rx + pliegue) - .031 * atras * d * d
            y = -co * (ry + pliegue) + .016 * d
            return Vector((x, y, z)), (g * .228 + orden, (1 - t) * (1.08 if orden < 2 else 1.22))
        gs = rango(a, b, columnas)
        ts = rango(0, .90, filas) + [.963, .966, .991, .994, 1]
        ob = c.superficie(nombre, paño, gs, ts, material, P.peso_ropa, cu=orden < 2, mira='eje', angulo=78)
        if orden:
            ribetes(ob, columnas, (filas + 1, filas + 3), M['bordado'])
        c.fleco('orilla', [paño(g, 1)[0] for g in gs], [-Z] * len(gs), material, P.peso_ropa, columnas * 2, .014, 3 + orden)
        return ob

    capa('túnica', M['tunica'], 0, -math.pi, math.pi, 84, 10)
    capa('sobretúnica', M['tunica_b'], 1, -math.pi, math.pi, 86, 11)
    capa('manto', M['abrigo'], 2, .84, TAU - .95, 76, 14)
    espalda = capa('vuelo', M['abrigo'], 3, .83, TAU - .84, 84, 12)
    # Desde arriba se ve el mismo hierro del libro, bordado entre las escápulas.
    marca = simbolo('cronista', .148)
    marca += linea([(0, -.073), (0, -.275)], .0032, punta=.5) + rombo(0, -.19, .006, 1.6) + rombo(0, -.281, .005, 2.1)
    rama = linea([(.108, .079), (.104, -.012), (.088, -.055), (.032, -.101), (.011, -.169)], .0032, 4, .45)
    rama += linea([(.078, .064), (.075, -.009), (.063, -.046), (.026, -.083)], .0026, 4, .3)
    c.calco('divisa', espalda, marca + rama + volteado(rama), M['hilo_oro'], **vista((0, .20, 1.259), Y))

    # Dos faldones que nacen bajo las mangas y se recogen sobre el manto.
    for lado in (-1, 1):
        def faldon(u, t):
            g = lado * (.95 + 1.46 * u)
            bajo = .816 - .122 * math.sin(u * 3.7 + .2 * lado) + .042 * math.sin(12 * u + lado)
            z = mezcla(1.338, bajo, t)
            abre = suave(0, .61, t)
            onda = (.004 + .017 * abre) * (math.sin(u * 14 - t * 2) + .53 * math.sin(u * 31 + t * 1.7))
            x = (.176 + .174 * abre + onda) * math.sin(g)
            y = -(.125 + .112 * abre + onda) * math.cos(g) + .034 * t
            return Vector((x, y, z)), (.33 * u, .55 * (1 - t))
        us = rango(0, 1, 21)
        tela = c.superficie('faldón', faldon, us, rango(0, .89, 8) + [.945, .951, .988, .994, 1],
                            M['abrigo'], P.peso_ropa, mira='eje', angulo=78)
        ribetes(tela, 21, (9, 11), M['bordado'])
        c.fleco('desgaste', [faldon(u, 1)[0] for u in us], [-Z] * len(us), M['abrigo'], P.peso_ropa, 47, .017, lado)

    # Paño cruzado por debajo del pectoral, más largo a la izquierda de quien lo lleva.
    def sesgo(g, t):
        bajo = .423 - .133 * math.sin(2.7 * g) - .072 * math.cos(g * 6) + .016 * math.sin(15 * g)
        z = mezcla(1.055, bajo, t)
        d = suave(1.19, .04, z)
        pliegue = pliegues(g, d)
        x = math.sin(g) * (.20 + .091 * d + pliegue)
        y = -math.cos(g) * (.155 + .109 * d + pliegue)
        return Vector((x, y, z)), (.2 * g, .61 * (1 - t))
    gs = rango(-1.02, .97, 38)
    pieza = c.superficie('sobrefalda', sesgo, gs, rango(0, .90, 11) + [.948, .953, .987, .992, 1],
                         M['tunica_b'], P.peso_ropa, mira='eje', angulo=85)
    ribetes(pieza, 38, (12, 14), M['bordado'])
    c.fleco('flecos', [sesgo(g, 1)[0] for g in gs], [-Z] * len(gs), M['tunica_b'], P.peso_ropa, 66, .011, 5)


def cuello(c, M):
    # Una única sección plegada desde la garganta hasta el ribete. Al escurrir por
    # el pecho se abre en abanico, en el hombro se recoge en pliegues más cortos.
    perfil = [
        # radio lateral, radio delante, altura en el hombro, caída delantera
        (.047, .048, 1.468, .010), (.065, .073, 1.521, .031), (.078, .082, 1.535, .040),
        (.094, .105, 1.535, .053), (.103, .115, 1.524, .058), (.094, .112, 1.515, .062),
        (.118, .133, 1.522, .073), (.136, .149, 1.521, .084), (.146, .154, 1.510, .085),
        (.146, .150, 1.497, .088), (.161, .166, 1.505, .097), (.177, .177, 1.504, .107),
        (.185, .182, 1.492, .108), (.179, .172, 1.481, .110), (.191, .182, 1.484, .110),
        (.209, .188, 1.475, .114), (.213, .189, 1.472, .115), (.235, .197, 1.456, .113),
        (.263, .201, 1.422, .106), (.267, .204, 1.417, .106), (.272, .200, 1.412, .106),
    ]
    def pliegue(g, i):
        rx, ry, h, caida = perfil[i]
        s, co = math.sin(g), math.cos(g)
        d = max(.0, .33 + .67 * co)
        n = .004 * math.sin(g * 5 + i * .35) + .003 * math.sin(g * 9 - i * .2)
        hombro = abs(s) ** 4 * suave(9, 17, i)
        x = s * (rx + n + .032 * hombro)
        y = .009 - co * (ry + n + .018 * hombro)
        z = h - d * caida - .015 * s - .015 * s * co + .013 * math.sin(g * 2 + i * .49) * d + n
        z += (.038 + .010 * s) * hombro + .009 * max(0, co)
        z += .026 * abs(s) ** 3 * math.exp(-((i - 13) / 3.7) ** 2)
        return Vector((x, y, z)), (g * .18, (.2 - i * .01) if i < 14 else (.072, .060, .055, .032, .009, .004, 0)[i - 14])
    ng = 60
    def pesos(p):
        sigue = suave(.127, .255, abs(p.x)) * .54
        return {'pecho': 1 - sigue, 'hombro.L' if p.x > 0 else 'hombro.R': sigue}
    ob = c.superficie('embozo', pliegue, rango(-math.pi, math.pi, ng), range(len(perfil)), M['paño'], pesos, cu=True, mira='eje', angulo=75)
    ob.data.materials.append(M['abrigo'])
    for cara in ob.data.polygons:
        if cara.index // ng >= 13:
            cara.material_index = 1
    ribetes(ob, ng, (15, 18), M['bordado'])
    motivos = []
    for i in range(-13, 14):
        u = i * .041
        motivos += rombo(u, -.032, .0036, 1.8)
        motivos += rombo(u + .0205, -.032, .0019)
    c.calco('greca', ob, motivos, M['bordado'])
    p = pliegue(-.50, 15)[0]
    sello(c, M, p + Vector((0, -.021, .010)), (-.27, -.93, .25), 'pecho', .025, .172, .037)


def brazos(c, M):
    # El forro termina antes de la muñeca. El paño exterior cae del codo y se abre a modo de campana.
    perfil = [(-.051, .024, 0), (-.033, .050, 0), (.003, .060, 0), (.047, .071, 0), (.081, .077, .003),
              (.135, .078, .015), (.193, .080, .028), (.225, .084, .066), (.255, .088, .089), (.28, .090, .110),
              (.31, .091, .142), (.345, .095, .161), (.358, .098, .175), (.362, .099, .178), (.386, .103, .19),
              (.390, .103, .193), (.396, .104, .197)]
    def manga(g, i):
        s, r, suelto = perfil[i]
        q = max(0, -math.sin(g))
        r += .006 * math.cos(7 * g + s * 15) + .004 * math.sin(11 * g - s * 8) + .003 * math.cos(s * 106)
        v = P.brazo(s + .28 * q * suelto, g, r) - F * (suelto * q ** 1.3 * (1.28 + .105 * math.sin(7 * g)))
        return v, (g * .098, .396 - s)
    ob = c.superficie('manga', manga, rango(0, TAU, 30), range(len(perfil)), M['abrigo'], P.peso_manga, cu=True, angulo=83)
    ribetes(ob, 30, (12, 14), M['bordado'])
    c.piezas.append(c._espejo(ob))
    P.manga(c, 'forro', [(.23, .046, 0), (.30, .052, 0), (.326, .054, 0), (.362, .044, .004),
                           (.372, .048, .004), (.395, .042, .007), (.411, .042, .009)], M['estola'], 20, onda=.002)
    P.manga(c, 'antebrazo', [(.318, .043, 0), (.371, .040, 0), (.400, .035, 0), (.431, .032, 0),
                                (.478, .026, 0), (.502, .024, 0), (.519, .024, 0)], M['piel'], 16, onda=.0009)
    manos(c, M, P, LIBRO)


def botas(c, M):
    P.pierna(c, 'caña', [(.068, .047), (.10, .046), (.13, .048), (.16, .044), (.19, .05), (.25, .053), (.45, .061)], M['cuero'], 'pierna.L', 16, onda=.002)
    # La suela, el empeine y la puntera usan la misma horma. La costura sigue el cuero.
    horma = [(-.071, .004, .049), (-.064, .033, .081), (-.039, .044, .106), (-.006, .046, .125),
             (.018, .047, .131), (.045, .045, .106), (.072, .045, .087), (.098, .046, .071),
             (.121, .049, .061), (.147, .049, .054), (.169, .044, .050), (.185, .034, .045),
             (.195, .020, .039), (.199, .004, .025)]
    perfil = [(-1.0, 0), (-1.04, .006), (-1.04, .015), (-1, .019), (-.98, .020)]
    def pie(g, i):
        a, ancho, alto = horma[i]
        x = ancho * math.sin(g)
        z = .018 + (alto - .018) * math.cos(g) ** .80
        return Vector((P.TOBILLO.x + x + a * .063, P.TOBILLO.y - a, z)), (.05 * g, a)
    def piso(u, i):
        a, ancho, _ = horma[i]
        x, z = perfil[int(u)] if u < 5 else (-perfil[9 - int(u)][0], perfil[9 - int(u)][1])
        return Vector((P.TOBILLO.x + x * ancho + a * .063, P.TOBILLO.y - a, z + .001)), (.01 * u, a)
    c.superficie('suela', piso, [4, 3, 2, 1, 0, 9, 8, 7, 6, 5], range(len(horma)), M['estola'], 'pie.L', espejo=True, angulo=35)
    c.superficie('empeine', pie, rango(-math.pi / 2, math.pi / 2, 16), range(len(horma)), M['cuero'], 'pie.L', espejo=True, angulo=68)
    for i in (4, 5, 6, 8):
        puntos = [pie(g, i)[0] + Vector((0, -.009 * math.cos(g), .003 * math.cos(g))) for g in rango(-1.47, 1.47, 16)]
        c.tubo('costura', puntos, .0032, M['cuero'], 'pie.L', 6, espejo=True, angulo=85)
    for lado in (-1, 1):
        puntos = [piso(2 if lado < 0 else 7, i)[0] for i in range(len(horma))]
        c.tubo('vira', puntos, .002, M['pasta'], 'pie.L', 5, espejo=True, angulo=85)


def estolas(c, M):
    tunica, oro = M['tunica'], M['bordado']
    peto = P.estandarte(c, 'peto', [(1.385, .195, .137, .008), (1.28, .205, .160, .002), (1.06, .200, .188, 0), (.80, .238, .225, 0), (.60, .262, .242, .004)], 0, .246, .64, tunica, P.peso_ropa, 18, 12, roto=.10, semilla=4, saca=.005, sesgo=.20, onda=.010, flecos=34, hilacha=.022)
    frente = vista((0, 0, 1.220))
    c.calco('marca', peto, simbolo('cronista', .157), oro, **frente)
    c.calco('trazo', peto, linea([(0, -.076), (0, -.325)], .0042) + rombo(0, -.205, .0055, 2.2) + rombo(0, -.284, .0040) + rombo(0, -.328, .0045, 1.6), oro, **frente)
    for t in ([(-.106, -.022), (-.099, -.058), (-.050, -.086), (-.020, -.125), (-.011, -.168)], [(-.068, -.021), (-.057, -.058), (-.027, -.086), (-.012, -.119)], [(-.090, -.116), (-.072, -.102), (-.044, -.114), (-.022, -.142), (-.011, -.185)], [(-.054, -.160), (-.027, -.181), (-.011, -.220), (-.009, -.262)]):
        g = linea(t, .0040, 5, .5) + rombo(*t[0], .0042)
        c.calco('trazo', peto, g, oro, **frente)
        c.calco('trazo', peto, volteado(g), oro, **frente)
    # Tres estolas con doble filete, un trazo al centro y una flor en la punta
    cae = [(1.406, .184, .113, .010), (1.36, .227, .151, .008), (1.28, .246, .188, .004), (1.05, .264, .235, .004), (.70, .302, .275, .008), (.40, .331, .292, .018), (.10, .360, .342, .03)]
    for g, largo, sesgo, sem in ((-1.02, 1.116, -.067, 2), (-.515, 1.066, .058, 5), (.63, 1.124, -.05, 8)):
        an = .080
        e = P.estandarte(c, 'estola', cae, g, an, largo, M['estola'], P.peso_ropa, 22, 5, roto=0, semilla=sem, onda=.005, sesgo=sesgo, flecos=0, grosor=.004)
        fin = lambda u: -largo * (1 - abs(sesgo) * (.5 - u * (1 if sesgo > 0 else -1)))
        for d in (.0035, .0125):
            x = an / 2 - d
            c.calco('filete', e, linea([(-x, -.02), (-x, fin(-.5) + d * 1.5), (x, fin(.5) + d * 1.5), (x, -.02)], .0035 if d < .006 else .0022), oro)
        y = max(fin(-.5), fin(.5)) + .035
        flor = linea([(0, y), (0, y + .062)], .0026) + rombo(0, y + .066, .0036, 1.7) + rombo(0, y - .003, .0036)
        for q in ([(0, y + .012), (.011, y + .024), (.015, y + .042), (.022, y + .038)], [(0, y + .008), (.013, y + .012), (.021, y + .022)]):
            f = linea(q, .0026, 4, .4)
            flor += f + volteado(f)
        flor += linea([(0, y + .075), (0, y + .13), (.013, y + .19), (.017, y + .235), (-.004, y + .29), (-.013, y + .335), (0, y + .39), (0, y + .62)], .0026, 5) + rombo(0, y + .62, .0040, 1.7) + rombo(0, y + .13, .0034, 1.7)
        flor += linea([(0, y + .62), (0, -.086)], .0027, punta=.5)
        for h in (-.164, -.267, -.395):
            flor += rombo(0, h, .0043, 1.8)
            for lado in (-1, 1):
                flor += rombo(lado * .0315, h, .0032, 1.56)
        c.calco('flor', e, flor, oro)
        if g < -.9:
            b = P.sobre_tela(.5, 1)[0] + Vector((0, 0, -.023))
            c.tubo('cordel', [b + Vector((0, 0, .045)), b + Vector((0, 0, .008))], .0028, M['hilo_oro'], P.peso_ropa, 5)
            campana(c, M, b, P.peso_ropa, 1.23)

def construir(c, M):
    rostro(c, M)
    def cuello_pesos(p):
        t = suave(1.467, 1.559, p.z)
        return {'pecho': 1 - t, 'cabeza': t}
    P.anillo(c, 'cuello', [(1.431, .078, .073, .016), (1.47, .061, .058, .012), (1.508, .052, .052, .011),
                           (1.549, .050, .054, .010), (1.588, .055, .055, .008)], M['piel'], cuello_pesos, 24, exp=2)
    P.anillo(c, 'jubón', [(1.02, .158, .122, 0), (1.15, .161, .126, 0), (1.25, .173, .135, -.002),
                          (1.34, .181, .134, 0), (1.413, .185, .116, .006), (1.453, .140, .098, .010),
                          (1.475, .071, .067, .012)], M['tunica'], P.peso_torso, 36, pliegue=.006)
    faldas(c, M)
    estolas(c, M)
    cuello(c, M)
    brazos(c, M)
    botas(c, M)
    libro(c, M)
    aros(c, M)


# ---------- posturas ----------
def sujeta(p, M):
    C = M['pecho']
    pos, yaw, cae, ladea = p['libro']
    L = C @ Matrix.Translation(Vector(pos)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(cae), 4, 'X') @ Matrix.Rotation(math.radians(ladea), 4, 'Y') @ Matrix.Translation(-LIBRO)
    # Si el brazo llega al límite en un golpe, el libro vuelve con la muñeca.
    alcance = (L @ AGARRE @ P.MUNECA) - (C @ P.HOMBRO)
    exceso = max(0, alcance.length - (P.MUNECA - P.HOMBRO).length + .002)
    M['libro'] = L = Matrix.Translation(-alcance.normalized() * exceso) @ L
    ancla = L @ ENGANCHE
    balanceo = .055 * p.get('viento', 1) * math.sin(p.get('t', 0) * TAU - .7)
    abajo = Vector((balanceo, -.02, -1)).normalized()
    # La cadena pivota sobre el primer eslabón. Al levantar el libro se separa de las tapas.
    M['cadena'] = Matrix.Translation(ancla) @ (-Z).rotation_difference(abajo).to_matrix().to_4x4() @ Matrix.Translation(-ENGANCHE)

    mano, dedos, palma = p['mano']
    d, q = C.to_3x3() @ Vector(dedos), C.to_3x3() @ Vector(palma)
    R = P.en_mano('R', C @ Vector(mano), d.cross(q), d)
    centro = R @ espejo(P.PUNO)
    tam, giran, lejos = p.get('aros', (0, 0, 0))
    for i, (sube, tx, ty) in enumerate(((.134, 16, -11), (-.018, 14, -14), (-.118, 13, -11))):
        t = suave(i * .15, .7 + i * .15, tam) * (1 + lejos * .9)
        M[f'aro{i}'] = Matrix.Translation(centro + Vector((0, -lejos * .5, sube * (1 - lejos)))) @ Matrix.Rotation(math.radians(tx + lejos * 60), 4, 'X') @ Matrix.Rotation(math.radians(ty), 4, 'Y') @ Matrix.Rotation(giran * (1 if i % 2 else -1) * (1 + i * .3), 4, 'Z') @ Matrix.Scale(max(t, .001), 4) @ Matrix.Translation(-AROS)
    return {'R': R, 'L': L @ AGARRE}


P.sujeta = sujeta


def pose(p, sentado=False):
    M = P.pose(p)
    if sentado:
        tender(M, TELAS)
    # Recoger la tela que alcanzaría el suelo al bajar las caderas. El borde
    # posterior llega más lejos por la cola. Se reparte la holgura en tres pliegues.
    for nombres, _, n in TELAS:
        pie = M[nombres[-1]]
        bajo = min((pie @ (n * r + Z * .016)).z for r in (.21, .341 + .182 * max(0, n.y) ** 2))
        sube = max(0, .010 - bajo)
        for hueso, peso in zip(nombres, (.22, .61, 1)):
            M[hueso].translation += (Z + n * .15) * (sube * peso)
    return M


def sentado(p):
    return pose(p, sentado=True)


REPOSO = dict(cadera=(.008, 0, -.012), yaw=-4, torso=1, inclina=0, ladea=1.2, cabeza=-10, mira=-4, ladeo=0, respira=0,
              pie_i=((.146, .083, .087), 0.0, 22.0), pie_d=((-.138, -.125, .087), 0.0, 9.0),
              libro=((.247, -.239, 1.149), 16.0, -5.0, -9.0), mano=((-.325, -.320, 1.275), (-.15, -.68, .73), (.76, .12, .63)),
              codo_L=(.57, .57, -.60), codo_R=(-.64, .35, -.76), aros=(0.0, 0.0, 0.0))


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=-10 + 6 * math.sin(k * TAU + .8), mira=-4 + 2 * s2)
    q['cadera'] = (.008 + .005 * s2, 0, -.012 + .003 * s)
    q['mano'] = ((-.325, -.320 + .006 * s2, 1.275 + .014 * s), *REPOSO['mano'][1:])
    return q


LARGO = .63


def caminar(k):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(REPOSO, t=k, cadera=(.012 * co, -.015, -.026 + .012 * math.cos(2 * a + .6)), yaw=5 * co, torso=-8 * co, inclina=6, ladea=1.8 * s, cabeza=3 * co, mira=-3, pie_i=P.paso(k, 1, LARGO, sube=.07), pie_d=P.paso(k + .5, -1, LARGO, sube=.07),
                mano=((-.300, -.110 - .13 * co, .985 + .03 * abs(s)), (-.10, -.35 - .25 * co, -.90), (.92, -.10, -.05)), viento=1.3, arrastre=14)


ALZA = dict(yaw=1, torso=-2, inclina=-1, cabeza=-32, mira=-13, ladeo=3,
            mano=((-.293, -.347, 1.585), (-.055, -.13, .99), (.96, -.19, .14)), codo_R=(-.48, .04, -.91))
LANZA = dict(cadera=(.010, -.070, -.050), yaw=10, torso=14, inclina=11, cabeza=-10, mira=-3, mano=((-.120, -.505, 1.445), (.05, -.25, .96), (.05, -.97, -.22)), codo_R=(-.70, .30, -.65))


def golpe(k):
    s = k * 2.2
    q = claves([(0, {}), (.55, ALZA), (1.15, ALZA), (1.36, LANZA), (1.62, LANZA), (2.2, {})], k, 2.2, REPOSO, {2: lambda t: t * t})
    q['aros'] = (suave(.25, .85, s) if s < 1.72 else 0.0, s * 5.0, suave(1.15, 1.70, s)) if s < 1.74 else (0.0, 0.0, 0.0)
    q.update(t=k, viento=1.0 + 1.6 * suave(.5, 1.2, s) * suave(2.0, 1.5, s))
    return q


ANIMACIONES = {'reposo': (reposo, 4.5), 'caminar': (caminar, 1.0), 'golpe': (golpe, 2.2), **habilidades(P, REPOSO)}


if __name__ == '__main__':
    exportar('cronista', materiales, construir, P.huesos(), pose, ANIMACIONES, LARGO * 2, crecen=('aro0', 'aro1', 'aro2'),
             detalle={'tez': 3.4, 'canas': 2.4, 'marfil': 4, 'azabache': 3, 'labio': 3, 'piel': 1.7,
                      'pasta': 1.65, 'lacre': 1.9, 'hilo_oro': 1.4, 'bordado': 1.55, 'estola': 1.1, 'tunica': .86})
