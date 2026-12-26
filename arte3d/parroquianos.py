"""Los que están dentro de El Plato de Más: vecinos de aldeanos.py y cuatro caras nuevas, con lo que hace cada quien en la taberna.
Mencía es provisional hasta tener su diseño. Uso: npm run parroquianos"""
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aldeanos as a  # noqa: E402
import taller  # noqa: E402
from aldeanos import BASE, CINTURA, P, UTIL, izq, vaiven  # noqa: E402
from comun import TAU, mezcla, rango, suave  # noqa: E402
from persona import claves  # noqa: E402
from sentarse import BAJA, telas_de_persona, tender  # noqa: E402

a.CARAS.update({
    'mencia': dict(piel=(180, 128, 100), edad=.55, barba=0, ceja=(70, 44, 32), labio=(156, 80, 70)),
    'musico': dict(piel=(184, 134, 104), edad=.12, barba=.22, ceja=(96, 58, 30), labio=(152, 86, 74)),
    'cordelera': dict(piel=(158, 108, 82), edad=.45, barba=0, ceja=(48, 34, 28), labio=(140, 74, 64)),
    'marinero': dict(piel=(160, 108, 84), edad=.95, barba=.6, ceja=(150, 142, 132), labio=(130, 78, 66)),
})


# ---------- caras nuevas ----------
def mencia(c, M):
    """La posadera: vestido vino, mandil claro y el pelo recogido."""
    a.base(c, M, 'mencia', 'piel')
    a.talle(c, M['lino'], 1.08)
    P.anillo(c, 'corpiño', [(1.03, .166, .134, 0), (1.10, .160, .130, 0), (1.20, .172, .146, -.008), (1.30, .180, .150, -.008), (1.31, .174, .144, -.008)], M['vino'], P.peso_torso, 22, pliegue=.003)
    a.falda(c, 'falda', M['vino'], sem=6, vuelo=1.06)
    a.delantal(c, M['cofia'], sem=12)
    a.manga(c, M['lino'], corta=True, holgada=1.2)
    a.antebrazos(c, M['piel'])
    a.cabello(c, M['pelo'], 1.55, chongo=True)
    P.capucha(c, 'cinta', [(1.742, .076, .100, .006, 0), (1.728, .084, .107, .008, .50), (1.706, .088, .111, .010, .72), (1.694, .086, .109, .010, .80)], M['ocre'], 'cabeza', 22, onda=.002, grosor=.005)
    a.zapatos(c, M['cuero'])


def musico(c, M):
    """Gorra con pluma, capa corta verde y jubón ocre."""
    a.base(c, M, 'musico', 'piel', orejas=True)
    a.talle(c, M['ocre'])
    a.falda(c, 'faldón', M['ocre'], orilla=.64, sem=31, vuelo=.94, roto=.05, n=26)
    P.cinturon(c, 'cinto', 1.040, .164, .132, .034, M['cuero'], P.peso_torso)
    a.hombro_de_tela(c, M['verde'], 1.12, 9)
    P.bufanda(c, 'cuello', [(1.486, .088, .022, .012, .010, .3)], M['vino'])
    a.manga(c, M['ocre'], holgada=1.1)
    a.piernas(c, M['vino'], M['cuero'], .34)
    a.cabello(c, M['pelo'], 1.50)
    P.capucha(c, 'gorra', [(1.806, .004, .004, .030, 0), (1.802, .050, .058, .026, 0), (1.782, .108, .122, .016, 0), (1.752, .118, .134, .006, 0), (1.728, .094, .116, .004, 0), (1.704, .092, .116, .004, 0)], M['vino'], 'cabeza', 20, onda=.004, grosor=0)
    c.superficie('pluma', lambda u, t: (Vector((.092 + .055 * t, .02 + .20 * t + u * .030 * math.sin(math.pi * min(1, .15 + t)), 1.755 + .115 * math.sin(t * 2.2))), (u * .03, t * .24)), [-1, 0, 1], rango(0, 1, 6), M['cofia'], 'cabeza', mira=None)


def cordelera(c, M):
    """Pañuelo ocre, vestido azul y faja de cuero."""
    a.base(c, M, 'cordelera', 'piel_c')
    a.talle(c, M['azul'], 1.10)
    P.cinturon(c, 'faja', 1.075, .172, .142, .080, M['peto'], P.peso_torso)
    a.falda(c, 'falda', M['azul'], sem=14, vuelo=1.02)
    a.manga(c, M['azul'], corta=True, holgada=1.15)
    a.antebrazos(c, M['piel_c'])
    a.cabello(c, M['pelo'], 1.50)
    P.capucha(c, 'pañuelo', [(1.774, .006, .006, .016, 0), (1.768, .042, .054, .014, 0), (1.744, .073, .097, .010, .05), (1.700, .087, .112, .012, .60), (1.650, .092, .116, .020, .98), (1.600, .088, .112, .028, 1.35), (1.560, .070, .100, .040, 1.75)], M['ocre'], 'cabeza', 22, onda=.004, grosor=.004)
    P.bufanda(c, 'chal', [(1.470, .108, .026, .016, .016, .8)], M['gris'])
    a.zapatos(c, M['cuero'])


def marinero(c, M):
    """Barba blanca, chaquetón oscuro y gorro vino."""
    a.base(c, M, 'marinero', 'piel_c', orejas=True)
    a.talle(c, M['lino'], 1.14)
    a.falda(c, 'faldón', M['negro'], orilla=.52, sem=19, vuelo=1.0, roto=.06, n=26)
    P.paño(c, 'chaquetón', [(1.470, .150, .110, .010), (1.40, .190, .138, .006), (1.24, .192, .160, -.002), (1.06, .182, .152, 0), (.78, .232, .208, 0)], .34, TAU - .34, M['negro'], P.peso_ropa, 26, 7, roto=.04, semilla=6, onda=.005, saca=.026)
    P.cinturon(c, 'cinto', 1.035, .214, .182, .040, M['cuero'], P.peso_torso)
    a.manga(c, M['negro'], holgada=1.15)
    a.piernas(c, M['pardo'], M['cuero'], .44)
    a.cabello(c, M['canas'], 1.54)
    a.barba(c, M['canas'], .115)
    P.capucha(c, 'gorro', [(1.812, .004, .004, .060, 0), (1.800, .036, .044, .050, 0), (1.772, .068, .086, .026, 0), (1.730, .086, .110, .012, 0), (1.690, .092, .117, .010, 0), (1.664, .095, .120, .008, 0), (1.660, .104, .129, .008, 0), (1.696, .107, .132, .010, 0), (1.704, .094, .119, .010, 0)], M['vino'], 'cabeza', 20, onda=.003, grosor=0)


# ---------- lo que usan ----------
def cuerpo_de_tarro(c, M, x, y, z, k=1.0, lleno=True, asa=(-1, 0)):
    q = UTIL + Vector((x, y, z))
    c.torno('duelas', [(.001, 0), (.052 * k, 0), (.047 * k, .125 * k), (.040 * k, .125 * k), (.040 * k, .100 * k), (.001, .100 * k)], q, (0, 0, 1), M['madera'], 'util', 10)
    for h in (.020, .090):
        c.torno('aro', [(.047 * k, h * k), (.055 * k, h * k + .001), (.054 * k, (h + .015) * k), (.046 * k, (h + .015) * k)], q, (0, 0, 1), M['cuero'], 'util', 10)
    if lleno:
        c.torno('espuma', [(.043 * k, .108 * k), (.038 * k, .132 * k), (.001, .138 * k)], q, (0, 0, 1), M['cofia'], 'util', 8)
    d = Vector((*asa, 0))
    c.tubo('asa', [q + d * .048 * k + Vector((0, 0, .100 * k)), q + d * .088 * k + Vector((0, 0, .092 * k)), q + d * .090 * k + Vector((0, 0, .040 * k)), q + d * .050 * k + Vector((0, 0, .026 * k))], .010 * k, M['madera'], 'util', 6)


def tarro(c, M):
    cuerpo_de_tarro(c, M, .080, -.012, -.066, 1.12)


def cubilete(c, M):
    c.torno('vaso', [(.001, 0), (.036, 0), (.044, .095), (.038, .095), (.032, .012), (.001, .012)], UTIL + Vector((0, 0, -.045)), (0, 0, 1), M['cuero'], 'util', 12)


def trapo(c, M):
    """Un tarro que se seca y el paño que lo envuelve."""
    cuerpo_de_tarro(c, M, 0, 0, -.060, 1.05, False, (0, -1))
    c.superficie('paño', lambda g, t: (UTIL + Vector((math.sin(g) * (.062 + .030 * t + .010 * math.sin(g * 5)), math.cos(g) * (.062 + .030 * t), .030 - .150 * t - .018 * math.sin(g * 3))), (g * .06, t * .16)), rango(-2.2, 1.0, 14), rango(0, 1, 4), M['cofia'], 'util', mira=None)


def bandeja(c, M):
    c.torno('bandeja', [(.001, 0), (.205, 0), (.222, .022), (.212, .024), (.200, .010), (.001, .010)], UTIL + Vector((0, 0, .015)), (0, 0, 1), M['madera'], 'util', 20)
    for i, (x, y) in enumerate(((-.095, -.070), (.090, -.085), (.105, .060))):
        cuerpo_de_tarro(c, M, x, y, .026, 1.0, True, (math.cos(i * 2.1), math.sin(i * 2.1)))
    q = UTIL + Vector((-.070, .080, .026))
    c.torno('tazón', [(.001, 0), (.045, 0), (.088, .050), (.092, .064), (.080, .060), (.001, .045)], q, (0, 0, 1), M['peto'], 'util', 12)
    c.torno('caldo', [(.078, .056), (.001, .060)], q, (0, 0, 1), M['ocre'], 'util', 10)


def laud(c, M):
    """La panza va en UTIL y el mástil sale hacia +x; la tapa mira a -y."""
    def panza(u, t):
        x, r = mezcla(-.20, .20, t), .150 * math.sin(math.pi * min(1, t * .86 + .10)) ** .62
        return UTIL + Vector((x, math.sin(u) * r * .74, math.cos(u) * r)), (u * .12, t * .4)
    c.superficie('panza', panza, rango(0, math.pi, 12), rango(0, 1, 9), M['cuero'], 'util')
    c.superficie('tapa', lambda s, t: (UTIL + Vector((mezcla(-.20, .20, t), -.002, s * .150 * math.sin(math.pi * min(1, t * .86 + .10)) ** .62)), (s * .15, t * .4)), rango(-1, 1, 6), rango(0, 1, 9), M['madera'], 'util', mira=(0, -1, 0))
    c.torno('boca', [(.001, 0), (.040, 0), (.042, .003)], UTIL + Vector((.045, -.004, 0)), (0, -1, 0), M['negro'], 'util', 14)
    c.tubo('mástil', [UTIL + Vector((.17, .004, 0)), UTIL + Vector((.50, .004, 0))], [.024, .019], M['madera'], 'util', 6)
    c.tubo('clavijero', [UTIL + Vector((.50, .004, 0)), UTIL + Vector((.565, .085, 0))], [.021, .014], M['cuero'], 'util', 6)
    for i in range(4):
        z = -.018 + i * .012
        c.tubo('cuerda', [UTIL + Vector((-.13, -.012, z * 1.5)), UTIL + Vector((.50, -.022, z * .8))], .0022, M['cofia'], 'util', 3)
        c.tubo('clavija', [UTIL + Vector((.515 + .014 * i, .022 + .017 * i, -.034)), UTIL + Vector((.515 + .014 * i, .022 + .017 * i, .034))], .005, M['madera'], 'util', 4)
    c.tubo('puente', [UTIL + Vector((-.13, -.010, -.045)), UTIL + Vector((-.13, -.010, .045))], .007, M['cuero'], 'util', 5)


# ---------- lo que hacen ----------
TELAS, DE_PIE = telas_de_persona(), a.pose


def pose(p):
    if 'tarro' in p:  # los giros de lo que lleva en la mano, que sí cambian durante la animación
        p = dict(p, util=('mano', p['tarro']))
    M = DE_PIE(p)
    if p.get('sentado'):
        tender(M, TELAS)
    if p.get('laud'):  # recargado en el pecho y en el muslo derecho
        x, y, z, sube, voltea = p['laud']
        M['util'] = M['pecho'] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(voltea), 4, 'Z') @ Matrix.Rotation(math.radians(-sube), 4, 'Y') @ Matrix.Translation(-UTIL)
    return M


SENTADO = dict(BASE, sentado=True, cadera=(0.0, .10, BAJA), inclina=8.0, mira=2.0, pie_i=((.170, -.330, .087), 0.0, 16.0), pie_d=((-.165, -.385, .087), 0.0, 12.0), viento=.2, codo_L=(.80, .40, -.50), codo_R=(-.80, .40, -.50))
MESA_I = ((.150, -.390, 1.205), (-.55, -.82, -.10), (-.05, -.10, -1))  # mano izquierda descansando sobre la mesa
MESA_D = izq(MESA_I)
TOMA = ((-.200, -.400, 1.255), (.25, -.95, 0), (.95, .25, 0))  # tarro sobre la mesa
SORBE = dict(mano_d=((-.092, -.205, 1.520), (.60, -.78, .10), (.78, .60, .05)), tarro=(-58, 0, 0), codo_R=(-.90, .10, -.35), inclina=3.0, mira=-15.0)


def sentada(k, q, cabeza=5, fase=.5):
    q = vaiven(k, q, cabeza, fase)
    q['cadera'] = (q['cadera'][0], .10, BAJA)
    return q


def beber(k):
    """Bebe, baja el tarro y se queda mirando."""
    q = claves([(0, {}), (1.2, {}), (1.9, dict(SORBE, tarro=(-20, 0, 0))), (2.3, SORBE), (3.3, dict(SORBE, tarro=(-72, 0, 0), mira=-20.0)), (4.2, {}), (4.6, dict(inclina=12.0, mira=10.0)), (6.4, {})], k, 6.4, dict(SENTADO, tarro=(0, 0, 0), mano_d=TOMA, mano_i=MESA_I, inclina=11.0, mira=5.0))
    return sentada(k, q, 6)


def platicar(k):
    """Cuenta algo con las dos manos y se ríe."""
    alza = lambda x, z, g: ((x, -.330, z), (-.10 + g, -.80, .55), (.35, .45, .80))
    q = claves([(0, {}), (.6, dict(mano_d=alza(-.200, 1.270, 0), torso=6.0)), (1.1, dict(mano_d=alza(-.320, 1.330, -.4), torso=1.0, mira=-4.0)), (1.6, dict(mano_d=alza(-.180, 1.250, .1), torso=8.0)),
                (2.2, dict(mano_d=alza(-.300, 1.340, -.3), mano_i=izq(alza(-.300, 1.330, -.3)), inclina=2.0, mira=-9.0)), (2.5, dict(inclina=5.0, mira=-14.0)), (2.75, dict(inclina=1.0, mira=-16.0)), (3.0, dict(inclina=5.0, mira=-12.0)), (3.7, {}), (5.6, {})], k, 5.6, dict(SENTADO, mano_d=MESA_D, mano_i=MESA_I, inclina=10.0, cabeza=6.0))
    return sentada(k, q, 5)


def calentarse(k):
    """Sentada junto al fuego, con las manos abiertas; se las frota."""
    abre = ((-.120, -.420, 1.130), (.10, -.93, .10), (.10, -.12, -.98))
    frota = lambda y: ((-.028, -.350 + y, 1.150), (.25, -.90, .25), (.95, .25, 0))
    sigue = [(3.0 + .22 * i, dict(mano_d=frota(.022 * (-1) ** i), mano_i=izq(frota(-.022 * (-1) ** i)))) for i in range(7)]
    return sentada(k, claves([(0, {}), (2.5, {}), *sigue, (5.2, {})], k, 5.2, dict(SENTADO, inclina=20.0, mira=-6.0, mano_d=abre, mano_i=izq(abre))), 4)


def trenzar(k):
    q = a.trenzar(k)
    return dict(q, sentado=True)


def dados(k):
    """Agita el cubilete, tira y se echa atrás."""
    agita = [(.5 + .11 * i, dict(mano_d=((-.170 + .03 * (-1) ** i, -.300, 1.400 + .035 * (i % 2)), (.30, -.90, .25), (.90, .30, .10)), tarro=(0, 14 * (-1) ** i, 0), inclina=6.0, mira=2.0)) for i in range(9)]
    q = claves([(0, {}), *agita, (1.75, dict(mano_d=((-.100, -.500, 1.290), (.45, -.85, -.20), (.80, .45, .20)), tarro=(112, 0, 0), inclina=17.0, mira=12.0, torso=8.0)), (2.3, dict(mano_d=((-.150, -.440, 1.300), (.35, -.90, -.10), (.88, .35, .10)), tarro=(60, 0, 0), inclina=19.0, mira=14.0)),
                (2.9, dict(mano_i=((.280, -.250, 1.560), (.10, -.25, .95), (-.35, -.90, .1)), inclina=-2.0, mira=-14.0)), (3.5, dict(mano_i=((.300, -.270, 1.530), (.15, -.35, .90), (-.35, -.90, .1)), inclina=1.0, mira=-10.0)), (4.3, {}), (5.2, {})], k, 5.2, dict(SENTADO, tarro=(0, 0, 0), mano_d=TOMA, mano_i=MESA_I, inclina=11.0, mira=6.0))
    return sentada(k, q, 4)


def dormir(k):
    """Vencido sobre los brazos."""
    s = math.sin(k * TAU)
    return dict(SENTADO, t=k, fijas=True, inclina=56.0 - 1.6 * s, torso=-5.0, respira=1.2 * s, cabeza=44.0, mira=-4.0 + .8 * s, ladeo=16.0, mano_d=((.120, -.600, .895), (.95, -.25, -.05), (0, 0, -1)), mano_i=((-.120, -.500, .905), (-.95, -.15, -.05), (0, 0, -1)), codo_L=(.95, -.10, .05), codo_R=(-.95, -.10, .05))


def tocar(k):
    """Rasguea el laúd y lleva el compás con el pie."""
    r = k * TAU * 6
    s, c4 = math.sin(r), math.sin(k * TAU * 2)
    q = dict(SENTADO, laud=(-.045, -.215, 1.105, 24.0, 8.0), inclina=9.0, torso=-5.0, cabeza=16.0, mira=7.0, ladeo=5.0 * math.sin(k * TAU), mano_d=((-.120, -.295, 1.085 + .030 * s), (.80, -.35, -.45), (-.15, .95, -.10)), mano_i=((.305 + .035 * c4, -.255, 1.262 + .016 * c4), (-.35, -.30, .88), (-.55, .70, .05)), codo_L=(.70, .20, -.70), codo_R=(-.90, .20, -.10),
             pie_d=((-.165, -.385, .087 + .0), -9.0 * max(0, math.sin(k * TAU * 3)), 12.0))
    return sentada(k, q, 5)


SECA = dict(BASE, inclina=7.0, mira=10.0, mano_i=((.066, -.315, 1.165), (-.30, -.80, .35), (-.90, .30, .15)), mano_d=((-.066, -.315, 1.170), (.30, -.80, .35), (.90, .30, .15)), codo_L=(.85, .35, -.45), codo_R=(-.85, .35, -.45))


def limpiar(k):
    """Seca un tarro y a ratos levanta la vista hacia la mesa larga."""
    g = math.sin(k * TAU * 5)
    q = claves([(0, {}), (2.6, {}), (3.2, dict(mira=-3.0, cabeza=24.0, inclina=3.0)), (4.6, dict(mira=-2.0, cabeza=28.0, inclina=3.0)), (5.2, {}), (6.0, {})], k, 6.0, SECA)
    f = 1 - suave(2.8, 3.2, k * 6) * suave(5.0, 4.6, k * 6)
    x, y, z = q['mano_d'][0]
    q['mano_d'] = ((x + .006 * g * f, y + .012 * g * f, z + .020 * math.cos(k * TAU * 5) * f), *q['mano_d'][1:])
    q['util'] = ('manos', (-14, 0, 26 * g * f))
    return vaiven(k, q, 3)


def charlar(k):
    """De pie, con el tarro en una mano; la otra acompaña lo que dice."""
    alza = lambda x, z, g: ((x, -.330, z), (.10 - g, -.80, .55), (-.35, .45, .80))
    q = claves([(0, {}), (.7, dict(mano_i=alza(.215, 1.200, 0), torso=-5.0)), (1.2, dict(mano_i=alza(.300, 1.250, -.35), mira=-2.0)), (1.8, dict(mano_i=alza(.190, 1.180, .1), torso=-6.0)), (2.6, {}), (3.4, dict(SORBE, inclina=0.0)), (4.2, dict(SORBE, tarro=(-70, 0, 0), inclina=-1.0)), (5.0, {}), (6.2, {})], k, 6.2, dict(BASE, ladea=2.2, mira=2.0, tarro=(0, 0, 0), mano_d=((-.170, -.315, 1.190), (.35, -.92, .05), (.92, .35, 0)), codo_R=(-.75, .45, -.50)))
    return vaiven(k, q, 5)


CHAROLA = dict(util=('manos', (0, 0, 0)), mano_d=((-.150, -.345, 1.130), (.25, -.95, .05), (0, .05, 1)), mano_i=((.150, -.345, 1.130), (-.25, -.95, .05), (0, .05, 1)), codo_L=(.75, .45, -.55), codo_R=(-.75, .45, -.55))


def andar_bandeja(k):
    return a.andar(k, **CHAROLA, inclina=2.0)


def esperar_bandeja(k):
    q = vaiven(k, dict(BASE, **CHAROLA), 14)
    q['mira'] += 4 * max(0, math.sin(k * TAU * 2)) ** 2
    return q


a.GENTE = {'mencia': mencia, 'musico': musico, 'cordelera': cordelera, 'marinero': marinero, **a.GENTE}
a.UTILES = {'tarro': tarro, 'cubilete': cubilete, 'trapo': trapo, 'bandeja': bandeja, 'laud': laud, 'cuerda': a.cuerda}
a.TOPE = {**{n: 5200 for n in a.GENTE}, 'tarro': 400, 'cubilete': 200, 'trapo': 500, 'bandeja': 1100, 'laud': 900, 'cuerda': 300}
a.ANIMACIONES = {'beber': (beber, 6.4), 'platicar': (platicar, 5.6), 'calentarse': (calentarse, 5.2), 'trenzar': (trenzar, 4.0), 'dados': (dados, 5.2), 'dormir': (dormir, 5.0), 'tocar': (tocar, 4.0),
                 'limpiar': (limpiar, 6.0), 'charlar': (charlar, 6.2), 'escuchar': (a.escuchar, 4.8), 'andar': (a.andar, 1.08), 'andar_bandeja': (andar_bandeja, 1.08), 'esperar_bandeja': (esperar_bandeja, 5.4)}
a.UTIL_DE = {'beber': 'tarro', 'charlar': 'tarro', 'dados': 'cubilete', 'trenzar': 'cuerda', 'tocar': 'laud', 'limpiar': 'trapo', 'andar_bandeja': 'bandeja', 'esperar_bandeja': 'bandeja'}

if __name__ == '__main__':
    taller.LADO = 256 if 'borrador' in sys.argv else 3072
    a.pose = pose  # la que sabe sentarse
    a.exportar('parroquianos', 82)
