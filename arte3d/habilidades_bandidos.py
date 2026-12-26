"""Las animaciones de los bandidos y de su jefe. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Miran hacia -Y. Cada mano es (lugar, hacia dónde apunta lo que agarra, hacia dónde van los dedos), respecto al pecho.
Los momentos en que golpean o lanzan también los usa src/mundo/guiones_bandidos.ts: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, pasos, secuencia

ZANCADA_B, ZANCADA_J = 1.45, 1.40  # metros por ciclo de caminar


def bandido(reposo_):
    """`garfio` y `colgado` son el tamaño del gancho que gira en la mano y el del que cuelga del cinto: solo se ve uno. `vuelta` son sus grados y `tiende`, qué tan de lado va la cuerda."""
    base = {'respira': 0.0, 'ladeo': 0.0, 'arrastre': 0.0, 'garfio': 0.0, 'colgado': 1.0, 'vuelta': 0.0, 'tiende': 0.0, **reposo_}
    R = lambda **k: {**base, **k}
    inicio = R()
    paso_i = dict(pie_i=((.170, -.560, .087), 0.0, 10.0), pie_d=((-.200, .260, .130), 24.0, 30.0))
    paso_d = dict(pie_d=((-.150, -.560, .087), 0.0, 8.0), pie_i=((.210, .220, .130), 24.0, 28.0))
    A = {}

    def reposo(k):
        s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
        (x, y, z), a, d = base['mano_L']
        cx, cy, cz = base['cadera']
        return R(t=k, respira=1.3 * s, cabeza=base['cabeza'] + 13 * math.sin(k * TAU + .6), mira=base['mira'] + 2 * s2, cadera=(cx + .012 * s2, cy, cz + .010 * s), mano_L=((x + .012 * s2, y, z + .020 * s), a, d))

    def camina(sigilo):
        def fn(k):
            a = k * TAU
            s, co = math.sin(a), math.cos(a)
            q = R(yaw=7 * co, torso=-9 * co, inclina=32 if sigilo else 27, ladea=2.4 * s, cabeza=5 * co, mira=-24, viento=1.9, arrastre=20,
                  mano_R=((-.330, -.170 + .110 * co, 1.030), (-.50, -.62, -.60), (-.20, -.62, -.75)), mano_L=((.330, -.210 - .130 * co, 1.080), (-.2, -1, .1), (.25, -.60, -.75)),
                  **pasos(k, ZANCADA_B, .52, .12, -.185 if sigilo else -.140, .115, .087))
            if sigilo:
                q.update(CALLA)
            return q
        return fn
    CALLA = dict(mano_L=((-.045, -.330, .990), (-.95, -.20, .10), (-.15, -.20, -.95)), codo_L=(.95, .15, -.30))  # la mano sobre las campanillas

    # ---------- Tajo: corto, de abajo hacia arriba ----------
    A['golpe'] = secuencia([(0, inicio, PAREJO),
                            (.30, R(cadera=(-.01, .05, -.215), yaw=-20, torso=-34, inclina=30, cabeza=44, mira=-22, mano_R=((-.400, .060, .900), (-.45, .25, -.86), (-.15, -.70, -.45))), VAIVEN),
                            (.42, R(**paso_i, cadera=(.01, -.24, -.190), yaw=0, torso=4, inclina=24, cabeza=0, mira=-18, viento=2.2, mano_R=((-.230, -.480, 1.090), (-.25, -.90, -.10), (.15, -.45, .80)), codo_R=(-.9, .2, -.4)), ENTRA),
                            (.52, R(**paso_i, cadera=(.02, -.27, -.150), yaw=14, torso=32, inclina=14, cabeza=-34, mira=-12, viento=2.4, mano_R=((-.040, -.440, 1.480), (.45, -.40, .80), (.40, -.55, .60)), codo_R=(-.95, -.1, -.2)), PAREJO),
                            (.74, R(**paso_i, cadera=(.02, -.26, -.160), yaw=15, torso=35, inclina=13, cabeza=-36, mira=-12, mano_R=((.000, -.410, 1.520), (.60, -.20, .78), (.45, -.50, .55)), codo_R=(-.95, -.1, -.2)), SALE), (1.25, inicio, VAIVEN)])

    # ---------- Cuerda con gancho: lo toma del cinto, lo gira, lo lanza y jala con las dos manos ----------
    toma = R(cadera=(.01, .02, -.190), yaw=6, torso=12, inclina=30, cabeza=-16, mira=-14, mano_L=((.310, -.200, .930), (-.1, -1, .1), (.10, -.20, -.97)), codo_L=(.9, .5, -.1))
    alto = dict(cadera=(0, .03, -.080), yaw=-4, torso=14, inclina=2, cabeza=-10, mira=-8, mano_L=((.360, -.080, 1.830), (-.1, -.30, .95), (.15, -.20, .97)), codo_L=(.9, -.2, -.1), garfio=1.0, colgado=0.0, tiende=.92, viento=2.0)
    lanza = R(**paso_i, cadera=(.01, -.25, -.170), yaw=-16, torso=-34, inclina=22, cabeza=44, mira=-14, viento=2.4, mano_L=((.120, -.560, 1.380), (.0, -.95, .25), (.0, -.97, -.10)), codo_L=(.8, .1, -.5), garfio=1.0, colgado=0.0, tiende=.96, vuelta=720.0)
    vacia = {**lanza, 'garfio': 0.0}
    atrapa = {**vacia, 'mano_R': ((-.040, -.500, 1.220), (-.40, -.10, .90), (.35, -.90, .10)), 'codo_R': (-.9, .2, -.4)}
    jala = R(pie_i=((.200, -.400, .100), -14.0, 10.0), pie_d=((-.210, .230, .087), 0.0, 42.0), cadera=(0, .15, -.260), yaw=24, torso=36, inclina=-10, cabeza=-52, mira=2, viento=2.2, colgado=0.0, vuelta=720.0, tiende=.96,
             mano_L=((.330, -.110, 1.100), (.20, -.95, .10), (-.30, -.70, -.60)), mano_R=((.060, -.330, 1.120), (-.55, .10, .80), (.55, -.75, -.10)), codo_L=(.8, .7, -.1), codo_R=(-.9, .3, -.3))
    A['gancho'] = secuencia([(0, inicio, PAREJO), (.26, toma, VAIVEN), (.30, {**toma, 'garfio': 1.0, 'colgado': 0.0}, PAREJO), (.52, R(**{**alto, 'vuelta': 120.0}), SALE), (.96, R(**{**alto, 'vuelta': 640.0, 'torso': 20}), PAREJO), (1.10, lanza, ENTRA), (1.12, vacia, PAREJO),
                             (1.36, atrapa, VAIVEN), (1.42, atrapa, PAREJO), (1.66, jala, ENTRA), (2.00, {**jala, 'inclina': -12}, SALE), (2.40, {**inicio, 'colgado': 0.0, 'vuelta': 720.0}, VAIVEN), (2.55, {**inicio, 'vuelta': 720.0}, PAREJO)])

    # ---------- A traición: calla las campanillas, salta a la espalda y clava de arriba abajo ----------
    agacha = R(**CALLA, pie_i=((.215, -.230, .087), 0.0, 16.0), pie_d=((-.205, .260, .130), 22.0, 30.0), cadera=(0, .03, -.340), yaw=-10, torso=-10, inclina=40, cabeza=14, mira=-32, mano_R=((-.390, -.030, 1.000), (-.40, .40, -.82), (-.15, -.80, -.45)))
    aire = R(pie_i=((.150, -.260, .420), 24.0, 10.0), pie_d=((-.160, .330, .360), 52.0, 14.0), cadera=(0, -.06, .200), yaw=-10, torso=-24, inclina=0, cabeza=26, mira=6, viento=3.0, arrastre=22,
             mano_R=((-.260, -.060, 1.900), (-.10, .75, .55), (.05, -.45, .88)), codo_R=(-.95, -.2, .1), mano_L=((.420, -.360, 1.420), (-.1, -.9, .3), (.35, -.85, .20)))
    clava = R(**paso_d, cadera=(0, -.20, -.260), yaw=14, torso=28, inclina=40, cabeza=-24, mira=-14, viento=2.4, mano_R=((-.060, -.520, 1.160), (.10, -.78, -.60), (.10, -.55, -.80)), codo_R=(-.95, .1, -.1), mano_L=((.440, .020, 1.180), (.0, -.9, -.3), (.55, .20, -.75)))
    A['traicion'] = secuencia([(0, inicio, PAREJO), (.30, agacha, VAIVEN), (.62, {**agacha, 'cadera': (0, .04, -.365), 'cabeza': 20}, SALE), (.86, aire, SALE), (1.04, {**aire, 'cadera': (0, -.10, .120)}, PAREJO), (1.16, clava, ENTRA), (1.60, {**clava, 'cadera': (0, -.20, -.275)}, SALE), (2.15, inicio, VAIVEN)])
    return {'reposo': (reposo, 3.4), 'caminar': (camina(False), .92), 'sigilo': (camina(True), .92), **A}


def jefe(reposo_):
    """Con `fija` en 1 el asta sigue plantada en su lugar, `alza` metros más arriba. Con `dos` en 1 la izquierda la agarra a `agarra` metros de la derecha. `lazo` es el tamaño del lazo; `vuelta`, sus grados, y `tiende`, qué tan de lado va."""
    base = {'respira': 0.0, 'ladeo': 0.0, 'arrastre': 0.0, 'fija': 1.0, 'alza': 0.0, 'dos': 0.0, 'agarra': .50, 'lazo': 1.0, 'vuelta': 0.0, 'tiende': 0.0, **reposo_}
    R = lambda **k: {**base, **k}
    inicio = R()
    paso_i = dict(pie_i=((.190, -.560, .087), 0.0, 10.0), pie_d=((-.220, .220, .125), 20.0, 30.0))
    A = {}

    def reposo(k):
        s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
        cx, cy, cz = base['cadera']
        return R(t=k, respira=1.2 * s, cabeza=base['cabeza'] + 8 * math.sin(k * TAU + .6), mira=base['mira'] + 1.5 * s2, cadera=(cx + .005 * s2, cy, cz + .003 * s))

    def caminar(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, fija=0.0, cadera=(.016 * co, -.02, -.045 + .018 * math.cos(2 * a + .6)), yaw=6 * co, torso=-8 * co, inclina=5, ladea=2.2 * s, cabeza=4 * co, mira=-3, viento=1.8, arrastre=18, **{c: v for c, v in pasos(k, ZANCADA_J, .58, .09, 0, .125, .087).items() if c.startswith('pie_')},
                 mano_R=((-.370, -.250 + .030 * co, 1.120), (-.14, .34, .93), (-.10, -.93, .30)), mano_L=((.400, -.090 - .110 * co, .930), (.10, -1, .05), (.22, -.10 - .25 * co, -1)))

    # ---------- Tajo ancho: medio giro con el asta a la altura de la cintura ----------
    ancho = dict(pie_i=((.260, -.220, .087), 0.0, 24.0), pie_d=((-.260, .160, .087), 0.0, 40.0))
    carga = R(**ancho, fija=0.0, cadera=(-.05, .06, -.170), yaw=-30, torso=-52, inclina=14, cabeza=66, mira=-8, viento=2.0, dos=1.0, agarra=.42, mano_R=((-.420, -.180, 1.120), (-.93, .22, .10), (-.35, -.80, -.45)), codo_R=(-.8, .6, -.3), codo_L=(.6, .2, -.8))
    medio = R(**paso_i, fija=0.0, cadera=(0, -.20, -.180), yaw=4, torso=0, inclina=9, cabeza=2, mira=-10, viento=2.8, arrastre=20, dos=1.0, agarra=.40, mano_R=((-.180, -.480, 1.160), (-.55, -.83, .22), (.62, -.55, -.45)), codo_R=(-.9, .3, -.3), codo_L=(.9, .4, -.3))
    pasa = R(**paso_i, fija=0.0, cadera=(.03, -.20, -.180), yaw=30, torso=50, inclina=12, cabeza=-52, mira=-8, viento=3.2, arrastre=24, dos=1.0, agarra=.38, mano_R=((.020, -.480, 1.130), (.42, -.90, .05), (.80, .30, -.45)), codo_R=(-.8, .0, -.6), codo_L=(.9, .5, -.1))
    A['golpe'] = secuencia([(0, inicio, PAREJO), (.52, carga, VAIVEN), (.68, {**carga, 'torso': -56}, SALE), (.80, medio, ENTRA), (.92, pasa, PAREJO), (1.24, {**pasa, 'torso': 56, 'yaw': 32}, SALE), (1.90, inicio, VAIVEN)])

    # ---------- Empellón: cruza el asta frente al pecho y embiste ----------
    cruza = R(fija=0.0, cadera=(0, .10, -.170), yaw=-4, torso=-6, inclina=6, cabeza=8, mira=-6, dos=1.0, agarra=.56, mano_R=((-.280, -.300, 1.230), (-.96, -.05, .28), (-.05, -.95, .15)), codo_R=(-.8, .3, -.6), codo_L=(.8, .3, -.6), pie_i=((.200, -.180, .087), 0.0, 16.0), pie_d=((-.200, .200, .087), 0.0, 30.0))
    embiste = {**cruza, **paso_i, 'cadera': (0, -.36, -.150), 'yaw': 0, 'torso': 0, 'inclina': 25, 'cabeza': 0, 'mira': -18, 'viento': 2.6, 'arrastre': 24, 'mano_R': ((-.280, -.530, 1.300), (-.97, -.05, .24), (-.05, -.98, .10))}
    A['empellon'] = secuencia([(0, inicio, PAREJO), (.38, cruza, VAIVEN), (.50, {**cruza, 'cadera': (0, .12, -.190)}, SALE), (.66, embiste, ENTRA), (.98, {**embiste, 'inclina': 27}, SALE), (1.60, inicio, VAIVEN)])

    # ---------- Con la soga: gira el lazo sobre la cabeza, lo lanza y deja la cuerda tensa ----------
    sube = dict(cadera=(0, .02, -.040), yaw=4, torso=12, inclina=-3, cabeza=-8, mira=-6, mano_L=((.300, -.080, 1.900), (-.1, -.30, .95), (.10, -.20, .97)), codo_L=(.9, -.2, -.1), tiende=1.0, viento=2.0)
    lanza = R(**paso_i, cadera=(.01, -.18, -.110), yaw=-10, torso=-24, inclina=14, cabeza=30, mira=-10, viento=2.4, mano_L=((.150, -.560, 1.470), (.0, -.95, .30), (.0, -.98, .10)), codo_L=(.8, .1, -.5), tiende=1.0, vuelta=1080.0)
    suelta = {**lanza, 'lazo': 0.0}
    tensa = R(pie_i=((.230, -.340, .087), 0.0, 12.0), pie_d=((-.220, .200, .087), 0.0, 40.0), cadera=(0, .10, -.150), yaw=16, torso=22, inclina=-7, cabeza=-34, mira=2, mano_L=((.300, -.260, 1.180), (.15, -.95, .10), (-.15, -.92, -.35)), codo_L=(.8, .7, -.2), lazo=0.0, vuelta=1080.0, tiende=1.0)
    A['soga'] = secuencia([(0, inicio, PAREJO), (.42, R(**{**sube, 'vuelta': 160.0}), SALE), (1.06, R(**{**sube, 'vuelta': 980.0, 'torso': 18}), PAREJO), (1.20, lanza, ENTRA), (1.22, suelta, PAREJO), (1.50, suelta, PAREJO), (1.76, tensa, ENTRA), (2.45, {**tensa, 'inclina': -9}, SALE),
                           (2.90, {**inicio, 'lazo': 0.0, 'vuelta': 1080.0}, VAIVEN), (3.05, {**inicio, 'vuelta': 1080.0}, PAREJO)])

    # ---------- Llamar a la banda: tres golpes de asta, un silbido y señala a quién ----------
    planta = dict(yaw=4, torso=0, inclina=0, cabeza=0, mira=-2)
    arriba, abajo = R(**planta, alza=.150), R(**{**planta, 'inclina': 5, 'mira': 2}, cadera=(.010, 0, -.050))
    silba = R(cadera=(0, .02, -.010), yaw=0, torso=2, inclina=-9, cabeza=2, mira=-14, respira=4.0, mano_L=((.075, -.205, 1.560), (-.75, -.20, .60), (-.60, .15, .75)), codo_L=(.90, -.30, -.45))
    ordena = R(**paso_i, fija=0.0, cadera=(0, -.12, -.080), yaw=10, torso=20, inclina=9, cabeza=-22, mira=-8, viento=2.2, mano_R=((-.170, -.520, 1.330), (-.06, -.80, .60), (.10, -.80, -.55)), codo_R=(-.9, .2, -.4))
    A['llamar'] = secuencia([(0, inicio, PAREJO), (.30, arriba, SALE), (.42, abajo, ENTRA), (.62, arriba, SALE), (.74, abajo, ENTRA), (.94, arriba, SALE), (1.06, abajo, ENTRA), (1.40, silba, VAIVEN), (1.52, {**silba, 'inclina': -4, 'mira': -8, 'respira': 0.0}, SALE), (1.95, {**silba, 'inclina': -4, 'mira': -8, 'respira': 0.0}, PAREJO), (2.25, ordena, SALE), (2.60, ordena, PAREJO), (3.20, inicio, VAIVEN)])
    return {'reposo': (reposo, 4.2), 'caminar': (caminar, 1.05), **A}
