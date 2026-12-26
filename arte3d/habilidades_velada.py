"""Las animaciones de las cartas de la Velada. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Mira hacia -Y. El incensario va en la mano derecha; `cuelga` es hacia dónde jala su cadena, en el mundo. La izquierda bendice, llama y levanta.
Los momentos en que golpea o recita también los usa src/mundo/habilidades_velada.ts: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, secuencia, voces


def habilidades(P, reposo):
    base = {'viento': 1.2, 'arrastre': 0.0, **reposo}
    R = lambda **k: {**base, **k}
    inicio = R()
    zancada_d = dict(pie_d=((-.115, -.370, .087), 0.0, 8.0), pie_i=((.130, .160, .130), 24.0, 20.0))
    zancada_i = dict(pie_i=((.115, -.370, .087), 0.0, 8.0), pie_d=((-.130, .160, .130), 24.0, 20.0))
    quieta = ((-.300, -.260, 1.120), (-.30, -.60, -.74), (.75, -.60, -.05))  # la mano del incensario cuando no hace nada
    A = {}

    def mece(anima, desde, hasta, vueltas, ancho, eje=(0, -1)):
        """El incensario va y viene mientras tanto."""
        fn, dura = anima

        def con_vaiven(k):
            q, s = fn(k), k * dura
            f = suave(desde, desde + .2, s) * suave(hasta, hasta - .25, s) * ancho * math.sin((s - desde) / (hasta - desde) * TAU * vueltas)
            x, y, z = q['cuelga']
            q['cuelga'] = (x + eje[0] * f, y + eje[1] * f, z + .35 * abs(f))
            return q
        return con_vaiven, dura

    # ---------- Toque de guía: alza la luz y llama con la otra mano ----------
    alza = R(cadera=(-.01, -.03, .010), yaw=-4, torso=-8, inclina=-3, cabeza=8, mira=-8, mano_d=((-.270, -.260, 1.830), (-.05, -.30, .95), (.40, -.90, -.10)), codo_R=(-.95, .10, -.25), mano_i=((.200, -.530, 1.300), (.0, -.90, .42), (.05, .42, .90)))
    llama = R(**{**alza, 'torso': -2, 'mano_i': ((.140, -.300, 1.430), (-.35, .05, .93), (-.10, .95, .20))})
    A['guiar'] = mece(secuencia([(0, inicio, PAREJO), (.50, alza, VAIVEN), (.80, llama, VAIVEN), (1.05, alza, VAIVEN), (1.35, llama, VAIVEN), (1.70, llama, PAREJO), (2.4, inicio, VAIVEN)]), .4, 1.8, 2, .5, (1, 0))

    # ---------- Humo bajo: agachada, barre el suelo con el incensario ----------
    bajo = dict(pie_i=((.170, -.250, .087), 0.0, 16.0), pie_d=((-.170, .150, .087), 0.0, 26.0), cadera=(0, -.05, -.230), viento=1.6)
    toma = R(**bajo, yaw=-18, torso=-24, inclina=24, cabeza=26, mira=2, mano_d=((-.420, -.240, 1.200), (-.70, -.45, -.50), (.45, -.70, -.40)), mano_i=((.260, -.300, 1.180), (.0, -.75, .65), (-.55, -.40, -.40)), cuelga=(-.80, -.10, -.55))
    barre = R(**bajo, yaw=14, torso=26, inclina=26, cabeza=-22, mira=2, mano_d=((-.060, -.480, 1.180), (.45, -.80, -.35), (.60, .30, -.70)), mano_i=((.370, -.080, 1.200), (.45, -.60, .55), (-.50, -.50, -.40)), cuelga=(.75, -.35, -.55))
    A['humear'] = secuencia([(0, inicio, PAREJO), (.45, toma, VAIVEN), (.55, toma, PAREJO), (1.05, barre, VAIVEN), (1.30, {**barre, 'cuelga': (.55, -.10, -.80)}, SALE), (2.0, inicio, VAIVEN)])

    # ---------- Traer de vuelta: baja la palma hasta el suelo y la sube con quien cayó ----------
    baja = R(**zancada_i, cadera=(.01, -.12, -.230), yaw=-4, torso=-12, inclina=31, cabeza=10, mira=-4, mano_d=((-.330, -.060, 1.120), (-.45, -.45, -.77), (.70, -.65, -.05)), mano_i=((.110, -.560, 1.080), (.0, -.96, -.20), (.0, -.20, .98)), codo_L=(.85, .35, -.40), cuelga=(-.10, .10, -1.0))
    sube = R(**zancada_i, cadera=(.01, -.10, -.010), yaw=-6, torso=-14, inclina=-7, cabeza=12, mira=-12, mano_d=((-.360, -.140, 1.120), (-.45, -.45, -.77), (.70, -.65, -.05)), mano_i=((.150, -.440, 1.690), (.05, -.60, .78), (.0, .78, .60)), codo_L=(.90, .20, -.35), cuelga=(-.10, .05, -1.0), viento=2.0)
    voces(A, 'volver', [(0, inicio, PAREJO), (.55, baja, VAIVEN), (.85, {**baja, 'inclina': 33}, PAREJO), (1.25, sube, VAIVEN), (1.75, {**sube, 'inclina': -9}, SALE), (2.6, inicio, VAIVEN)], 2, base)

    # ---------- Ungir: mece el incensario hacia cada lado ----------
    ofrece = R(cadera=(0, -.04, -.030), torso=-4, inclina=7, cabeza=2, mira=10, mano_d=((-.110, -.470, 1.370), (.10, -.80, -.58), (.80, -.10, -.55)), mano_i=((.030, -.280, 1.300), (-.75, -.35, .55), (-.35, .90, .10)), cuelga=(.0, -.05, -1.0))
    A['ungir'] = mece(secuencia([(0, inicio, PAREJO), (.45, {**ofrece, 'yaw': 22, 'torso': 10}, VAIVEN), (.95, {**ofrece, 'yaw': 22, 'torso': 12}, PAREJO), (1.30, {**ofrece, 'yaw': -20, 'torso': -16}, VAIVEN), (1.85, {**ofrece, 'yaw': -20, 'torso': -18}, PAREJO), (2.5, inicio, VAIVEN)]), .40, 1.95, 3, .85)

    # ---------- Vuelta de cadena: la gira sobre la cabeza y la suelta como látigo ----------
    gira = R(cadera=(-.01, .05, -.020), yaw=-14, torso=-22, inclina=-7, cabeza=28, mira=0, mano_d=((-.330, .030, 1.760), (-.20, .10, .97), (.35, -.90, .10)), codo_R=(-.95, .20, -.10), mano_i=((.220, -.420, 1.330), (.05, -.80, .60), (-.55, -.40, -.40)), cuelga=(-.55, .70, .35))
    latiga = R(**zancada_d, cadera=(.01, -.18, -.100), yaw=10, torso=18, inclina=17, cabeza=-18, mira=-8, viento=2.2, mano_d=((-.110, -.570, 1.380), (.05, -.98, .05), (.85, .05, -.45)), codo_R=(-.80, .10, -.55), mano_i=((.360, -.060, 1.180), (.50, -.55, .45), (-.50, -.50, -.40)), cuelga=(.0, -1.0, .08))

    def remolinea(k):
        fn, dura = lazo
        q, s = fn(k), k * dura
        f = suave(.25, .45, s) * suave(.86, .74, s)
        a = 2.4 + (s - .25) * 13
        x, y, z = q['cuelga']
        q['cuelga'] = (x + (math.cos(a) - x) * f, y + (math.sin(a) - y) * f, z + (.12 - z) * f)
        return q
    lazo = secuencia([(0, inicio, PAREJO), (.38, gira, VAIVEN), (.78, gira, PAREJO), (.92, latiga, ENTRA), (1.20, {**latiga, 'cuelga': (.10, -.95, -.35)}, SALE), (2.0, inicio, VAIVEN)])
    A['cadena'] = (remolinea, lazo[1])

    # ---------- Avivar: acerca el incensario y sopla las brasas ----------
    cara = R(cadera=(0, .01, -.030), torso=4, inclina=9, cabeza=-4, mira=16, mano_d=((-.080, -.350, 1.690), (.05, -.45, .88), (.60, -.60, -.35)), codo_R=(-.95, .10, -.30), mano_i=((.140, -.340, 1.280), (-.55, -.70, .45), (-.60, .20, .75)), cuelga=(.05, -.03, -1.0))
    A['avivar'] = secuencia([(0, inicio, PAREJO), (.55, {**cara, 'respira': 4, 'mira': 6, 'inclina': 2}, VAIVEN), (.80, {**cara, 'respira': 5, 'mira': 4, 'inclina': 0}, PAREJO), (.98, {**cara, 'inclina': 15, 'mira': 22}, ENTRA), (1.50, {**cara, 'inclina': 16, 'mira': 22}, PAREJO), (2.2, inicio, VAIVEN)])

    # ---------- Velo de humo: hace girar el incensario a su alrededor hasta que el humo la cubre ----------
    corona = R(cadera=(0, .02, .010), yaw=0, torso=-8, inclina=-6, cabeza=6, mira=-8, mano_d=((-.170, -.110, 1.900), (-.05, -.15, .98), (.45, -.88, .0)), codo_R=(-.95, .10, -.05), mano_i=((.420, -.200, 1.360), (.65, -.45, .60), (-.35, -.85, .30)), codo_L=(.90, .30, -.30), cuelga=(-.90, .0, .10))
    cubre = R(pie_i=((.190, -.160, .087), 0.0, 22.0), pie_d=((-.180, .130, .087), 0.0, 24.0), cadera=(0, -.02, -.170), yaw=8, torso=16, inclina=17, cabeza=-10, mira=6, mano_d=((-.060, -.440, 1.300), (.45, -.80, -.30), (.70, .20, -.65)), mano_i=((.080, -.360, 1.480), (-.80, -.40, .40), (-.20, .80, .50)), cuelga=(.60, -.65, -.40), viento=2.2)

    def aspas(fn, dura, cuando, n):
        de, sale = cuando(.35), cuando(1.10)

        def con_aspas(k):
            q, s = fn(k), k * dura
            f = suave(de, de + .25, s) * suave(sale + .06, sale - .06, s)
            a = math.pi + max(0, s - de) * (7, 11, 15)[n]
            x, y, z = q['cuelga']
            q['cuelga'] = (x + (math.cos(a) - x) * f, y + (math.sin(a) - y) * f, z + ((-.45, .05, .15)[n] - z) * f)
            return q
        return con_aspas, dura
    voces(A, 'velo', [(0, inicio, PAREJO), (.45, corona, VAIVEN), (.95, corona, PAREJO), (1.10, cubre, ENTRA), (1.60, {**cubre, 'inclina': 19}, SALE), (2.4, inicio, VAIVEN)], 1, base, .6, adorna=aspas)

    # ---------- Ocultarse: se encoge y se cierra el velo ----------
    encoge = R(pie_i=((.130, -.130, .087), 0.0, 16.0), pie_d=((-.140, .150, .110), 14.0, 22.0), cadera=(0, .02, -.270), yaw=16, torso=20, inclina=25, cabeza=8, mira=14, mano_d=((-.200, -.180, 1.080), (-.10, -.55, -.83), (.90, -.30, .05)), mano_i=((-.030, -.260, 1.590), (-.90, -.25, .35), (.20, .95, .15)), codo_L=(.55, -.55, -.60), cuelga=(.0, .10, -1.0))
    A['ocultar'] = secuencia([(0, inicio, PAREJO), (.35, R(mano_i=((.220, -.200, 1.640), (-.10, -.20, .97), (-.20, .95, .20)), codo_L=(.95, .10, -.20), torso=-8, mira=2), VAIVEN), (.80, encoge, VAIVEN), (2.00, {**encoge, 'respira': 2, 'inclina': 27}, PAREJO), (2.7, inicio, VAIVEN)])

    # ---------- Amarre: lanza la cadena a los pies y jala ----------
    atras = R(cadera=(-.01, .06, -.080), yaw=-24, torso=-28, inclina=6, cabeza=44, mira=2, mano_d=((-.440, .080, 1.120), (-.60, .10, -.78), (.55, -.70, -.40)), mano_i=((.180, -.420, 1.280), (.05, -.75, .65), (-.55, -.40, -.40)), cuelga=(-.35, .85, -.30))
    lanza = R(**zancada_d, cadera=(.01, -.18, -.170), yaw=14, torso=22, inclina=23, cabeza=-22, mira=-6, mano_d=((-.100, -.560, 1.150), (.05, -.98, -.10), (.85, .0, -.50)), codo_R=(-.80, .20, -.55), mano_i=((.360, .000, 1.180), (.55, -.45, .40), (-.45, -.60, -.40)), cuelga=(.0, -1.0, -.22))
    jala = R(pie_d=((-.150, -.330, .100), -14.0, 8.0), pie_i=((.170, .200, .087), 0.0, 36.0), cadera=(.0, .11, -.180), yaw=-18, torso=-26, inclina=-11, cabeza=40, mira=4, viento=2.2, mano_d=((-.350, -.160, 1.170), (.05, -.98, .10), (.85, .0, -.50)), mano_i=((-.120, -.330, 1.200), (-.55, -.80, .10), (-.70, .50, -.30)), cuelga=(.10, -.96, -.12))
    A['amarre'] = secuencia([(0, inicio, PAREJO), (.38, atras, VAIVEN), (.56, lanza, ENTRA), (.80, lanza, PAREJO), (1.00, jala, ENTRA), (1.50, {**jala, 'inclina': -13}, SALE), (2.2, inicio, VAIVEN)])

    # ---------- Traer: alarga el brazo, toma y acerca ----------
    alarga = R(**zancada_i, cadera=(.01, -.16, -.090), yaw=-14, torso=-26, inclina=17, cabeza=30, mira=-6, mano_d=quieta, mano_i=((.080, -.610, 1.380), (.0, -.98, .15), (-.20, .10, .97)), codo_L=(.80, .20, -.55))
    acerca = R(cadera=(-.01, .07, -.050), yaw=12, torso=18, inclina=-6, cabeza=-22, mira=2, mano_d=quieta, mano_i=((.180, -.200, 1.340), (-.45, -.75, .45), (-.40, .60, .70)), codo_L=(.80, .65, -.20), viento=1.8)
    A['traer'] = secuencia([(0, inicio, PAREJO), (.45, alarga, VAIVEN), (.65, alarga, PAREJO), (1.05, acerca, VAIVEN), (1.45, acerca, PAREJO), (2.1, inicio, VAIVEN)])

    # ---------- Respiro: se lleva la mano al pecho y entrega el aliento con la palma ----------
    guarda = R(cadera=(0, .03, -.010), torso=6, inclina=-3, cabeza=-2, mira=18, respira=5, mano_d=quieta, mano_i=((.040, -.190, 1.360), (-.90, -.20, .35), (.10, .97, .10)), codo_L=(.95, .15, -.40))
    entrega = R(**zancada_i, cadera=(.01, -.15, -.060), yaw=-6, torso=-18, inclina=11, cabeza=16, mira=-4, mano_d=quieta, mano_i=((.110, -.590, 1.480), (.0, -.95, .28), (.0, .28, .95)), codo_L=(.80, .20, -.55), viento=1.9)
    voces(A, 'respiro', [(0, inicio, PAREJO), (.55, guarda, VAIVEN), (.90, {**guarda, 'respira': 7}, PAREJO), (1.15, entrega, VAIVEN), (1.75, {**entrega, 'inclina': 13}, SALE), (2.5, inicio, VAIVEN)], 1, base)

    # ---------- Velar: se arrodilla con la luz al frente ----------
    reza = R(pie_i=((.120, -.290, .087), 0.0, 8.0), pie_d=((-.120, .380, .170), 58.0, 12.0), cadera=(0, .05, -.410), yaw=0, torso=0, inclina=8, cabeza=0, mira=16, mano_d=((-.035, -.400, 1.500), (.35, -.50, .79), (.60, .75, .20)), mano_i=((.045, -.385, 1.430), (-.35, -.50, .79), (-.60, .75, .20)), codo_R=(-.95, .10, -.30), codo_L=(.95, .10, -.30), cuelga=(.0, -.04, -1.0))
    A['velar'] = secuencia([(0, inicio, PAREJO), (.90, reza, VAIVEN), (1.0, reza, PAREJO)])

    def velando(k):
        s = math.sin(k * TAU)
        return {**reza, 't': k, 'respira': 1.6 * s, 'mira': 16 + 2 * s, 'cuelga': (.07 * math.sin(k * TAU), -.04 + .05 * math.cos(k * TAU), -1.0)}
    A['velando'] = (velando, 3.0)

    # ---------- Nadie se queda: el incensario con las dos manos, de arriba abajo ----------
    carga = R(cadera=(0, .08, .020), yaw=0, torso=0, inclina=-15, cabeza=0, mira=2, mano_d=((-.060, -.060, 1.850), (.20, .20, .96), (.55, -.80, .0)), mano_i=((.050, -.080, 1.790), (-.20, .20, .96), (-.55, -.80, .0)), codo_R=(-.95, .0, -.10), codo_L=(.95, .0, -.10), cuelga=(.05, .80, .35))
    aplasta = R(**zancada_d, cadera=(0, -.26, -.200), yaw=0, torso=0, inclina=33, cabeza=0, mira=-14, viento=2.4, mano_d=((-.050, -.530, 1.260), (.10, -.95, -.25), (.95, .0, -.20)), mano_i=((.060, -.470, 1.280), (-.10, -.95, -.25), (-.95, .0, -.20)), codo_R=(-.90, .30, -.20), codo_L=(.90, .30, -.20), cuelga=(.0, -.72, -.70))
    A['nadie'] = secuencia([(0, inicio, PAREJO), (.52, carga, VAIVEN), (.74, {**carga, 'inclina': -18}, PAREJO), (.90, aplasta, ENTRA), (1.35, {**aplasta, 'cadera': (0, -.25, -.210)}, SALE), (2.1, inicio, VAIVEN)])

    # ---------- moverse: cobijando a alguien, deslizándose entre el humo y con alguien del brazo ----------
    def arrimar(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.012 * co, -.015, -.026 + .012 * math.cos(2 * a + .6)), yaw=5 * co, torso=-6 * co, inclina=7, ladea=2 * s, cabeza=3 * co, mira=0, pie_i=P.paso(k, 1, .64, sube=.07), pie_d=P.paso(k + .5, -1, .64, sube=.07),
                 mano_d=((-.230, -.440, 1.390 + .010 * s), (-.10, -.85, .50), (.75, -.30, -.55)), mano_i=((.460, -.180, 1.290), (.80, -.45, .15), (.10, -.30, -.95)), codo_L=(.75, .55, -.35), cuelga=(.10 * s, .08 - .16 * math.cos(a - .7), -1.0), viento=1.4, arrastre=14)

    def deslizar(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.006 * co, -.04, -.070 + .005 * math.cos(2 * a)), yaw=-14, torso=-14, inclina=17, ladea=1.0 * s, cabeza=22, mira=-8, pie_i=P.paso(k, 1, .60, sube=.03), pie_d=P.paso(k + .5, -1, .60, sube=.03),
                 mano_d=((-.420, .120, 1.080), (-.45, .30, -.83), (.65, -.60, -.40)), codo_R=(-.70, .75, -.15), mano_i=((.140, -.420, 1.350), (-.35, -.75, .55), (-.55, .20, .75)), cuelga=(-.10, .75 + .06 * s, -.65), viento=2.3, arrastre=42)

    def llevar(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.016 * co, -.02, -.050 + .014 * math.cos(2 * a + .6)), yaw=6 + 4 * co, torso=8 - 5 * co, inclina=13, ladea=-4 + 2.4 * s, cabeza=-8, mira=-6, pie_i=P.paso(k, 1, .56, sube=.07), pie_d=P.paso(k + .5, -1, .56, sube=.07),
                 mano_d=((-.330, -.330, 1.200), (-.35, -.75, -.55), (.75, -.55, -.05)), mano_i=((.470, -.020, 1.420), (.92, -.05, .20), (.10, -.95, -.10)), codo_L=(.55, .60, -.50), cuelga=(.12 * s, .14 - .18 * math.cos(a - .7), -1.0), viento=1.5, arrastre=18)
    A.update(arrimar=(arrimar, 1.0), deslizar=(deslizar, .62), llevar=(llevar, 1.05))
    return A
