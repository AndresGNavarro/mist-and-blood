"""La Velada: velo de encaje, vestido en capas, estandarte vino con su marca, guantes negros e incensario encendido. Uso: npm run heroe -- velada"""
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, linea, mezcla, rango, rombo, simbolo, suave, vista, volteado  # noqa: E402
from habilidades_velada import habilidades  # noqa: E402
from persona import Persona, claves  # noqa: E402
from taller import exportar  # noqa: E402

P = Persona(hombro=.158, cadera=.090, mandibula=.92)
CUELGA = Vector((-.50, -.45, 1.30))  # de donde cuelga el incensario al modelarlo
P.extras = [('incensario', CUELGA, CUELGA + Vector((0, 0, -.2)), None)]
MARCAS = {(-.031, 0): (68.6, 92), (.031, 0): (116.3, 85), (0, -.040, 0): (98.6, 117), (0, -.052, 0): (99.4, 124.3), (0, -.068, 0): (100, 140), (-.023, -.067): (82.3, 140.6), (.023, -.067): (115.7, 137), (0, -.104, 0): (100.6, 164), (0, .062, 0): (85.7, 38), (0, .017, 0): (93, 78.6)}


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    m.rostro(M, 'cara_velada.png')
    m.liso(M, 'piel', (.20, .125, .092), (.32, .215, .160), .55, alto=.001)
    m.pelo(M)
    m.tela(M, 'lino', (.130, .106, .080), (.330, .280, .215), (.46, .41, .325), lodo=.8, polvo=.65)
    m.tela(M, 'encaje', (.120, .100, .078), (.300, .258, .200), (.52, .47, .385), lodo=.3, encaje=.28)
    m.tela(M, 'faja', (.030, .005, .008), (.098, .014, .020), (.17, .038, .040), lodo=.6)
    m.cuero(M, 'guante', (.010, .009, .010), (.030, .028, .030), (.095, .090, .090))
    m.metal(M, 'hierro_n', (.020, .017, .015), (.060, .050, .040), (.30, .22, .12))
    m.luz(M, (1.0, .43, .09), 3.0)
    return M, M.mats


def construir(c, M):
    lino, encaje, faja, guante, laton, cuero = M['lino'], M['encaje'], M['faja'], M['guante'], M['laton'], M['cuero']
    P.cabeza(c, M, MARCAS, detras=False)
    todo = (-math.pi, math.pi)
    for s in (-1, 1):
        for k, (x, y, r) in enumerate(((.049, -.072, .007), (.060, -.060, .009), (.067, -.040, .010))):
            c.tubo('mecha', [(s * x * .4, y - .028, 1.716), (s * x * .9, y - .012, 1.692), (s * (x + .008), y, 1.645), (s * (x + .008), y - .004, 1.585), (s * (x + .002), y - .008, 1.530 + .014 * k)], [r * .5, r, r * .85, r * .55, r * .12], M['pelo'], 'cabeza', 6)
    # Vestido: cuerpo fruncido y falda en cuatro capas rasgadas
    P.anillo(c, 'cuerpo', [(1.00, .140, .106, 0), (1.08, .126, .098, 0), (1.15, .130, .106, -.004), (1.22, .147, .126, -.012), (1.28, .153, .133, -.014), (1.34, .155, .122, -.004), (1.40, .152, .102, .005), (1.455, .108, .086, .010), (1.49, .068, .068, .012)], lino, P.peso_torso, 30, pliegue=.006, ondas=15)
    falda = P.paño(c, 'falda', [(1.05, .134, .102, 0), (.80, .205, .175, 0), (.45, .280, .255, .010), (.045, .365, .345, .030)], *todo, lino, P.peso_ropa, 50, 9, roto=.07, semilla=3, ondas=12, onda=.050, alza=.07)
    capa_a = P.paño(c, 'capa.a', [(1.06, .140, .108, 0), (.80, .216, .188, 0), (.50, .286, .264, .012), (.22, .335, .318, .026)], *todo, lino, P.peso_ropa, 46, 8, roto=.10, caida=.30, semilla=6, ondas=11, onda=.050, saca=.006, recto=.3, alza=.08)
    capa_b = P.paño(c, 'capa.b', [(1.07, .144, .112, 0), (.82, .224, .198, 0), (.56, .285, .262, .012), (.38, .312, .295, .020)], *todo, lino, P.peso_ropa, 44, 7, roto=.13, caida=.38, semilla=11, ondas=10, onda=.045, saca=.012, recto=.25, viento=(-.02, .02))
    P.paño(c, 'capa.c', [(1.08, .146, .114, 0), (.85, .226, .202, 0), (.60, .286, .264, .010)], .35, TAU - .10, lino, P.peso_ropa, 40, 6, roto=.15, caida=.45, semilla=15, ondas=9, onda=.038, saca=.018, recto=.2)
    # Dos hilos de oro sobre el dobladillo de las capas
    oro = M['bordado']
    for ob, sem, tramos_ in ((capa_a, 6, ((-1.5, -.2), (.7, 1.6))), (capa_b, 11, ((-1.3, -.1), (.8, 1.7))), (falda, 3, ((-1.2, 1.2),))):
        for g0, g1 in tramos_:
            for y in (.050, .064):
                c.calco('hilo', ob, linea([(g * .22, y) for g in rango(g0, g1, 12)], .0026), oro, plano=lambda p, l, x=sem * .31: (l[0] - x, l[1]))
    # Faja vino ancha, con un cinto oscuro encima
    P.anillo(c, 'faja', [(1.02, .148, .116, 0), (1.03, .154, .122, 0), (1.08, .145, .117, 0), (1.14, .143, .119, -.004), (1.19, .153, .131, -.010), (1.205, .148, .126, -.011)], faja, P.peso_torso, 32, pliegue=.005, ondas=5)
    P.bufanda(c, 'vuelta', [(1.048, .156, .016, 0, .008, 1.2), (1.078, .146, .015, 0, -.022, 1.0), (1.120, .144, .014, -.004, .020, 2.0), (1.165, .150, .014, -.008, -.018, .6)], faja, P.peso_torso)
    P.cinturon(c, 'cinto', 1.135, .158, .136, .020, cuero, P.peso_torso, cae=.020, lado=-.8, dy=-.005, hebilla=-.35, metal=laton, grueso=.004)
    # Estandarte: la marca a la altura del muslo y dos hilos que suben y bajan a sus lados
    pano = P.estandarte(c, 'estandarte', [(1.10, .152, .128, 0), (.88, .250, .226, 0), (.60, .332, .308, .008), (.30, .386, .366, .018), (.02, .430, .412, .03)], .14, .235, 1.02, faja, P.peso_ropa, 22, 10, roto=.10, semilla=4, onda=.007, saca=.010, pico=.12, flecos=44, hilacha=.045)
    c.calco('marca', pano, simbolo('velada', .200, (0, -.300)), oro)
    for t in ([(-.066, -.030), (-.070, -.080), (-.098, -.130), (-.092, -.180), (-.076, -.215)], [(-.080, -.345), (-.094, -.410), (-.058, -.495), (-.032, -.570), (-.060, -.660), (-.086, -.740), (-.056, -.825), (-.058, -.880)], [(-.066, -.345), (-.079, -.410), (-.045, -.495), (-.019, -.570), (-.046, -.660), (-.071, -.740), (-.043, -.820)]):
        g = linea(t, .0040, 6, .4) + rombo(*t[-1], .0040, 1.6)
        c.calco('trazo', pano, g + volteado(g), oro)
    # Esclavina en dos vuelos, sello al pecho y embozo
    P.paño(c, 'vuelo.a', [(1.490, .100, .096, .012), (1.455, .188, .128, .012), (1.40, .228, .156, .010), (1.29, .262, .186, .010), (1.16, .286, .206, .012)], .42, TAU - .42, lino, P.peso_torso, 38, 8, roto=.17, caida=.20, semilla=5, ondas=8, onda=.024, recto=.4)
    P.paño(c, 'vuelo.b', [(1.496, .092, .092, .012), (1.462, .180, .128, .012), (1.41, .232, .164, .010), (1.31, .268, .196, .010)], .30, TAU - .30, lino, P.peso_torso, 38, 6, roto=.17, caida=.24, semilla=8, ondas=8, onda=.020, saca=.010, recto=.4)
    P.sello(c, M, (0, -.152, 1.335), (0, -1, .1), 'pecho', largo=.12, ancho=.036)
    P.bufanda(c, 'embozo', [(1.480, .084, .016, .008, .012, .3), (1.458, .106, .020, .006, .020, 2.6)], lino)
    # Velo de encaje hasta los hombros
    velo = lambda p: {'cabeza': suave(1.44, 1.58, p.z), **{k: v * (1 - suave(1.44, 1.58, p.z)) for k, v in P.peso_torso(p).items()}}
    toca = P.capucha(c, 'velo', [(1.778, .006, .006, .020, 0), (1.773, .034, .044, .016, 0), (1.757, .062, .080, .010, 0), (1.735, .082, .106, .006, .26), (1.70, .094, .119, .008, .52), (1.655, .100, .122, .014, .68), (1.60, .103, .120, .020, .76), (1.55, .112, .122, .024, .72), (1.50, .142, .130, .026, .66), (1.45, .226, .168, .022, .58), (1.39, .284, .206, .020, .56), (1.31, .322, .240, .022, .60), (1.20, .350, .268, .026, .70)],
              encaje, velo, 34, roto=.085, semilla=4, onda=.007, cae=.12)
    # Tres hilos de oro que caen por cada lado del velo
    for t in ([(-.052, .250), (-.058, .170), (-.022, .090), (-.030, .020), (-.092, -.040), (-.118, -.100)], [(-.030, .235), (-.034, .165), (.006, .090), (-.004, .012), (-.066, -.050), (-.090, -.112)], [(-.006, .215), (-.008, .160), (.032, .088), (.022, .004), (-.040, -.062), (-.060, -.122)]):
        for lado in (-1, 1):
            g = linea(t, .0062, 6, .3)
            c.calco('hilo.v', toca, g if lado < 0 else volteado(g), oro, **vista((lado * .215, -.14, 1.40), (lado * .72, -.70, .12)))
    # Mangas amplias y guantes largos
    P.manga(c, 'manga', [(-.048, .010, 0), (-.036, .036, 0), (-.010, .058, 0), (.03, .070, 0), (.11, .074, .01), (.20, .084, .05), (.29, .100, .11), (.37, .116, .18)], lino, 20, roto=.055, onda=.009, pesos=P.peso_manga)
    P.manga(c, 'guante', [(.20, .046, 0), (.206, .049, 0), (.27, .044, 0), (.34, .042, 0), (.42, .036, 0), (.50, .029, 0), (.525, .028, 0)], guante, 12, onda=.002)
    for s in (.28, .33, .38, .43, .475):
        r_ = mezcla(.0455, .0335, (s - .28) / .2)
        P.manga(c, 'venda', [(s - .012, r_ - .003, 0), (s - .010, r_, 0), (s + .008, r_ - .001, 0), (s + .012, r_ - .004, 0)], guante, 12, onda=.001)
    P.mano(c, guante, 'R', k=.86)
    P.mano(c, guante, 'L', abierta=True, k=.86)
    P.pierna(c, 'caña', [(.075, .044), (.10, .042), (.16, .043), (.25, .051), (.36, .058), (.44, .058)], cuero, 'pierna.L', 12, onda=.002)
    P.bota(c, cuero, cuero)

    # Incensario: domo calado, banda oscura con la marca y cuenco de brasas
    Q, Z = CUELGA + Vector((0, 0, -.44)), Vector((0, 0, 1))
    en = lambda a: (Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)))
    c.torno('domo', [(.093, .046), (.098, .049), (.098, .058), (.090, .062), (.086, .066), (.079, .092), (.064, .116), (.044, .133), (.026, .142), (.020, .147), (.014, .152), (.013, .160), (.021, .166), (.022, .174), (.012, .182), (.007, .188), (.001, .190)], Q, Z, laton, 'incensario', 24)
    banda = c.torno('banda', [(.086, -.048), (.0885, -.046), (.0885, .046), (.086, .049)], Q, Z, M['hierro_n'], 'incensario', 24)
    c.torno('cuenco', [(.090, -.044), (.097, -.047), (.098, -.056), (.092, -.060), (.086, -.066), (.074, -.086), (.052, -.104), (.028, -.114), (.013, -.120), (.010, -.130), (.020, -.137), (.023, -.146), (.014, -.156), (.007, -.164), (.009, -.170), (.001, -.192)], Q, Z, laton, 'incensario', 24)
    c.tubo('anilla', [Q + Vector((math.sin(a) * .020, 0, .206 + math.cos(a) * .020)) for a in rango(0, TAU, 12)], .0040, laton, 'incensario', 6)
    for i in range(3):  # la marca se ve desde cualquier lado
        n = Vector((math.sin(i * TAU / 3), -math.cos(i * TAU / 3), 0))
        c.calco('marca.i', banda, simbolo('velada', .078, curva=4), oro, saca=.0014, **vista(Q, n))
    for i in range(12):
        a = i / 12 * TAU
        n, t = en(a)
        # ojivas caladas del domo
        ojiva = [(-.0125, .070), (.0125, .070), (.0115, .092), (0, .118), (-.0115, .092)]
        radio = lambda z: mezcla(.086, .079, (z - .066) / .026) if z < .092 else mezcla(.079, .064, (z - .092) / .024) if z < .116 else .062
        pts = [Q + n * (radio(z) + .0012) + t * x + Z * z for x, z in ojiva]
        c.malla('ojiva', pts, [(0, 1, 2, 3, 4)], [[(0, 0)] * 5], M['guante'], 'incensario', mira=None)
        c.tubo('arco.o', [Q + n * (radio(z) + .0016) + t * x * 1.12 + Z * z for x, z in ((-.0125, .068), (-.0115, .092), (0, .121), (.0115, .092), (.0125, .068))], .0020, laton, 'incensario', 4)
        b, m_ = a + TAU / 24, en(a + TAU / 24)[0]
        c.tubo('nervio', [Q + m_ * x + Z * z for x, z in ((.087, .066), (.0805, .092), (.0655, .116), (.044, .135))], .0024, laton, 'incensario', 4)
        # brasas del cuenco
        hoja = [(-.0125, -.069, .0845), (0, -.066, .0870), (.0125, -.069, .0845), (.0085, -.084, .0765), (0, -.095, .0655), (-.0085, -.084, .0765)]
        c.malla('brasa', [Q + n * (x2 + .0006) + t * x + Z * z for x, z, x2 in hoja], [(5, 4, 3, 2, 1, 0)], [[(0, 0), (.01, 0), (.01, .01), (0, .01), (0, 0), (0, 0)]], M['luz'], 'incensario', mira=None)
        c.tubo('nervio', [Q + m_ * x + Z * z for x, z in ((.0875, -.066), (.0755, -.086), (.053, -.105), (.028, -.115))], .0028, laton, 'incensario', 4)
    for i in range(3):
        a = i / 3 * TAU + .5
        n, t = en(a)
        c.tubo('oreja', [Q + n * (.100 + math.cos(k) * .009) + Z * (.056 + math.sin(k) * .011) for k in rango(0, TAU, 8)], .0028, laton, 'incensario', 5)
        ini, fin = Q + n * .104 + Z * .066, CUELGA + Vector((math.cos(a) * .006, math.sin(a) * .006, -.010))
        d = (fin - ini).normalized()
        u, v = d.orthogonal().normalized(), d.cross(d.orthogonal().normalized())
        k = 15
        for j in range(k):
            p, w = ini.lerp(fin, (j + .5) / k), u if j % 2 else v
            c.tubo('eslabon', [p + d * math.cos(x) * .0162 + w * math.sin(x) * .0074 for x in rango(0, TAU, 6)], .0025, laton, 'incensario', 4)
    c.tubo('asa', [CUELGA + Vector((math.sin(a) * .016, 0, math.cos(a) * .016)) for a in rango(0, TAU, 12)], .0032, laton, 'incensario', 5)


# ---------- posturas ----------
def sujeta(p, M):
    C = M['pecho']
    r3 = C.to_3x3()

    def mano(lado, datos):
        pos, dedos, palma = datos
        d, q = r3 @ Vector(dedos), r3 @ Vector(palma)
        return P.en_mano(lado, C @ Vector(pos), d.cross(q) if lado == 'R' else q.cross(d), d)
    R, L = mano('R', p['mano_d']), mano('L', p['mano_i'])
    pu = R @ Vector((-P.PUNO.x, P.PUNO.y, P.PUNO.z))
    baja = Vector(p['cuelga']).normalized()
    M['incensario'] = Matrix.Translation(pu) @ Vector((0, 0, -1)).rotation_difference(baja).to_matrix().to_4x4() @ Matrix.Translation(-CUELGA)
    return {'R': R, 'L': L}


P.sujeta = sujeta
REPOSO = dict(cadera=(-.006, 0, -.012), yaw=4, torso=3, inclina=2, ladea=-1.4, cabeza=-4, mira=5, ladeo=0, respira=0, pie_i=((.120, .060, .087), 0.0, 14.0), pie_d=((-.115, -.080, .087), 0.0, 8.0),
              mano_d=((-.355, -.235, 1.095), (-.45, -.45, -.77), (.70, -.65, -.05)), mano_i=((.088, -.235, 1.135), (-.95, -.20, -.12), (-.10, .95, -.20)), codo_L=(.95, .30, -.40), codo_R=(-.80, .45, -.45), cuelga=(0.0, 0.0, -1.0))


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=-4 + 5 * math.sin(k * TAU + .5), mira=5 + 2 * s2, viento=1.2)
    q['cadera'] = (-.006 + .006 * s2, 0, -.012 + .003 * s)
    q['mano_i'] = ((.088, -.235, 1.135 + .004 * s), *REPOSO['mano_i'][1:])
    q['cuelga'] = (.10 * math.sin(k * TAU * 2), .13 * math.sin(k * TAU * 2 + .9), -1.0)
    return q


LARGO = .62


def caminar(k):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(REPOSO, t=k, cadera=(.012 * co, -.015, -.024 + .012 * math.cos(2 * a + .6)), yaw=6 * co, torso=-8 * co, inclina=6, ladea=2.2 * s, cabeza=3 * co, mira=1, pie_i=P.paso(k, 1, LARGO, sube=.07), pie_d=P.paso(k + .5, -1, LARGO, sube=.07),
                mano_d=((-.345, -.225 - .06 * co, 1.110), (-.40, -.55, -.73), (.75, -.60, -.05)), mano_i=((.255, -.265 + .05 * co, 1.215), (-.10, -.70, .70), (-.55, .30, .15)), cuelga=(.10 * s, .10 - .24 * math.cos(a - .7), -1.0), viento=1.4, arrastre=15)


ATRAS = dict(cadera=(-.02, .03, -.035), yaw=-22, torso=-30, inclina=0, cabeza=38, mira=2, mano_d=((-.460, .020, 1.350), (-.92, .15, .25), (.20, -.25, -.95)), mano_i=((.200, -.400, 1.330), (.05, -.75, .65), (-.55, -.40, -.40)), cuelga=(-.75, .75, .10))
CRUZA = dict(cadera=(.01, -.05, -.055), yaw=4, torso=4, inclina=9, cabeza=2, mano_d=((-.150, -.500, 1.330), (.10, -.97, .10), (.75, .05, -.60)), mano_i=((.330, -.180, 1.220), (.40, -.60, .55), (-.55, -.40, -.40)), cuelga=(-.50, -.88, .06))
SIGUE = dict(cadera=(.02, -.05, -.050), yaw=20, torso=30, inclina=9, cabeza=-28, mano_d=((.080, -.460, 1.270), (.70, -.70, .0), (.55, .55, -.55)), mano_i=((.380, -.020, 1.180), (.60, -.45, .40), (-.45, -.60, -.40)), cuelga=(.92, -.35, .12))


def golpe(k):
    q = claves([(0, {}), (.50, ATRAS), (.68, CRUZA), (.82, SIGUE), (1.02, dict(SIGUE, cuelga=(.75, .30, -.55))), (1.45, dict(cuelga=(-.30, -.10, -1.0))), (1.9, {})], k, 1.9, REPOSO, {1: lambda t: t * t, 2: lambda t: t, 3: lambda t: 1 - (1 - t) ** 2})
    q.update(t=k, viento=1.3)
    return q


ANIMACIONES = {'reposo': (reposo, 4.5), 'caminar': (caminar, 1.0), 'golpe': (golpe, 1.9), **habilidades(P, REPOSO)}
TOMAS = [('reposo', .5, 1), ('caminar', 0, 1), ('caminar', .25, 0), ('caminar', .5, 1), ('golpe', .26, 0), ('golpe', .357, 0), ('golpe', .357, 1), ('golpe', .43, 0)]

if __name__ == '__main__':
    exportar('velada', materiales, construir, P.huesos(), P.pose, ANIMACIONES, LARGO * 2)
