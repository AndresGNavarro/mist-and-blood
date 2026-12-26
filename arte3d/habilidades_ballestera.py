"""Las animaciones de las cartas de la Ballestera. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Mira hacia -Y. `arma` va respecto al pecho; `frente` es hacia dónde apunta, en el mundo. Con `libre_L` o `libre_R` en 1, esa mano suelta el arma y va a `mano_L` o `mano_R`.
Los momentos en que dispara o recita también los usa src/mundo/habilidades_ballestera.ts: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, pasos, secuencia, voces


def tiros(anima, ts, culata=.05, recarga=.35):
    """El virote sale en cada segundo de `ts` y el arma da su golpe hacia atrás. Después aparece uno nuevo."""
    fn, dura = anima

    def con_tiros(k):
        q, s = fn(k), k * dura
        hechos = [t for t in ts if t <= s]
        q['virote'] = (0.0, 1.0)
        if hechos:
            t = hechos[-1]
            sigue = next((x for x in ts if x > s), None)
            nuevo = suave(sigue - .07, sigue - .02, s) if sigue else suave(dura - recarga, dura - recarga * .4, s)
            q['virote'] = ((s - t) * 14, 1.0) if s < t + .10 else (0.0, nuevo)
            f = math.exp(-(s - t) / .09)
            (x, y, z), (fx, fy, fz) = q['arma'], q['frente']
            q['arma'] = (x, y + culata * f, z + culata * .35 * f)
            q['frente'] = (fx, fy, fz + culata * 3.2 * f)
            q['torso'] -= culata * 70 * f
            q['inclina'] -= culata * 80 * f
        return q
    return con_tiros, dura


def habilidades(P, reposo):
    base = {'viento': 1.2, 'arrastre': 0.0, 'libre_L': 0.0, 'libre_R': 0.0, 'mano_L': ((.300, -.180, 1.050), (.1, -.7, -.7), (-.6, .2, -.6)), 'mano_R': ((-.300, -.180, 1.050), (-.1, -.7, -.7), (.6, .2, -.6)), **reposo}
    R = lambda **k: {**base, **k}
    inicio = R()
    zancada_d = dict(pie_d=((-.135, -.380, .087), 0.0, 10.0), pie_i=((.160, .170, .130), 24.0, 24.0))
    zancada_i = dict(pie_i=((.135, -.380, .087), 0.0, 8.0), pie_d=((-.160, .190, .130), 24.0, 24.0))
    recta = dict(arriba=(0, 0, 1), codo_L=(.35, .1, -.95), codo_R=(-.95, .25, -.25))
    apunta = dict(yaw=-20, torso=-14, inclina=5, cabeza=30, mira=3, ladeo=9, arma=(-.115, -.400, 1.445), frente=(0, -1, 0), **recta)
    colgada = dict(arma=(-.250, -.200, 1.010), frente=(-.22, -.62, -.75), arriba=(.15, -.75, .62), codo_R=(-.85, .50, -.20))  # en la derecha, con la izquierda libre
    A = {}

    # ---------- Tiro adelantado: da un paso y dispara desde la cadera ----------
    cadera = R(**zancada_i, cadera=(.01, -.14, -.100), yaw=-10, torso=-16, inclina=12, cabeza=24, mira=-6, viento=2.0, arma=(-.120, -.350, 1.190), frente=(0, -1, .02), **recta)
    A['adelantar'] = tiros(secuencia([(0, inicio, PAREJO), (.26, cadera, SALE), (.62, cadera, PAREJO), (1.15, inicio, VAIVEN)]), [.30])

    # ---------- Abrojos: los saca del cinto y los riega con la mano izquierda ----------
    saca = R(**colgada, cadera=(.01, .02, -.060), yaw=14, torso=20, inclina=12, cabeza=-20, mira=10, libre_L=1.0, mano_L=((.270, .010, .960), (-.2, -.3, -.93), (-.9, .2, .1)), codo_L=(.80, .60, -.10))
    riega = R(**colgada, **zancada_i, cadera=(.01, -.14, -.160), yaw=-8, torso=-22, inclina=22, cabeza=16, mira=6, viento=2.0, libre_L=1.0, mano_L=((.200, -.560, 1.180), (.0, -.92, .25), (.1, -.2, -.97)), codo_L=(.70, .20, -.60))
    A['abrojos'] = secuencia([(0, inicio, PAREJO), (.36, saca, VAIVEN), (.48, saca, PAREJO), (.64, riega, ENTRA), (1.00, {**riega, 'torso': -26}, SALE), (1.7, inicio, VAIVEN)])

    # ---------- Virote marcado: un tiro largo y luego señala a quien le dio ----------
    lejos = R(**{**apunta, 'cabeza': 32, 'arma': (-.115, -.410, 1.475), 'frente': (0, -1, .05)}, cadera=(0, .02, .005), pie_i=((.140, -.180, .087), 0.0, 8.0), pie_d=((-.150, .180, .087), 0.0, 34.0))
    senala = R(**{**colgada, 'arma': (-.250, -.220, 1.080)}, cadera=(.01, -.05, -.020), yaw=-12, torso=-20, inclina=5, cabeza=26, mira=-2, libre_L=1.0, mano_L=((.080, -.600, 1.480), (.0, -1.0, .05), (.2, .05, -.97)), codo_L=(.80, .10, -.50))
    A['marcar'] = tiros(secuencia([(0, inicio, PAREJO), (.42, lejos, VAIVEN), (.92, lejos, PAREJO), (1.22, senala, SALE), (1.75, senala, PAREJO), (2.3, inicio, VAIVEN)]), [.68])

    # ---------- Avistar: la mano sobre los ojos, de un lado a otro ----------
    busca = R(**colgada, cadera=(0, -.02, .010), inclina=6, libre_L=1.0, mano_L=((.060, -.190, 1.685), (-.95, -.25, .10), (-.05, .35, -.93)), codo_L=(.85, -.15, -.20), mira=-6)
    A['avistar'] = secuencia([(0, inicio, PAREJO), (.42, {**busca, 'yaw': 10, 'torso': 14, 'cabeza': 26}, VAIVEN), (.75, {**busca, 'yaw': 10, 'torso': 16, 'cabeza': 30}, PAREJO), (1.45, {**busca, 'yaw': -14, 'torso': -18, 'cabeza': -26}, VAIVEN), (1.85, {**busca, 'yaw': -14, 'torso': -20, 'cabeza': -28, 'inclina': 10}, SALE), (2.5, inicio, VAIVEN)])

    # ---------- Punta de fuego: prende el virote con la palabra y dispara ----------
    prende = R(cadera=(0, .02, -.030), yaw=-6, torso=-4, inclina=9, cabeza=8, mira=14, arma=(-.080, -.330, 1.240), frente=(.25, -.86, .45), arriba=(-.1, .45, .88), libre_L=1.0, mano_L=((.120, -.520, 1.500), (-.75, -.35, .55), (-.35, .60, -.70)), codo_L=(.90, .10, -.40), codo_R=(-.85, .40, -.35))
    encara = R(**zancada_i, **apunta, cadera=(0, -.10, -.080), viento=1.8)
    punta = [(0, inicio, PAREJO), (.45, prende, VAIVEN), (.78, {**prende, 'mira': 18, 'inclina': 11}, PAREJO), (.98, encara, VAIVEN), (1.45, encara, PAREJO), (2.2, inicio, VAIVEN)]
    voces(A, 'punta', punta, 1, base, .7, adorna=lambda fn, dura, cuando, n: tiros((fn, dura), [cuando(1.08)], (.03, .055, .11)[n]))

    # ---------- Virote con cuerda: dispara y jala con todo el cuerpo ----------
    atrapa = R(**{**colgada, 'arma': (-.240, -.260, 1.060)}, **zancada_i, cadera=(0, -.14, -.110), yaw=-10, torso=-24, inclina=14, cabeza=28, mira=-4, libre_L=1.0, mano_L=((.060, -.590, 1.300), (-.55, -.80, .10), (-.70, .50, -.30)), codo_L=(.75, .20, -.60))
    jala = R(**{**colgada, 'arma': (-.230, -.260, 1.060)}, pie_i=((.170, -.330, .100), -14.0, 8.0), pie_d=((-.170, .200, .087), 0.0, 40.0), cadera=(-.01, .12, -.170), yaw=22, torso=34, inclina=-12, cabeza=-46, mira=4, viento=2.2, libre_L=1.0, mano_L=((.330, -.080, 1.220), (-.60, -.70, .20), (-.60, .60, -.30)), codo_L=(.70, .70, -.10))
    A['cuerda'] = tiros(secuencia([(0, inicio, PAREJO), (.36, {**cadera, 'arma': (-.115, -.380, 1.300)}, VAIVEN), (.52, {**cadera, 'arma': (-.115, -.380, 1.300)}, PAREJO), (.80, atrapa, VAIVEN), (.92, atrapa, PAREJO), (1.16, jala, ENTRA), (1.55, {**jala, 'inclina': -14}, SALE), (2.2, inicio, VAIVEN)]), [.44])

    # ---------- Grito de alto: toma aire, echa el pecho al frente y grita ----------
    toma = R(**colgada, cadera=(0, .05, .005), torso=6, inclina=-11, cabeza=-4, mira=-16, respira=5, libre_L=1.0, mano_L=((.300, .000, 1.300), (.1, -.35, .93), (-.1, -.93, -.35)), codo_L=(.80, .70, -.20))
    grita = R(**colgada, pie_i=((.200, -.360, .087), 0.0, 10.0), pie_d=((-.200, .180, .087), 0.0, 34.0), cadera=(0, -.17, -.150), yaw=-6, torso=-12, inclina=19, cabeza=16, mira=-14, viento=2.4, libre_L=1.0, mano_L=((.150, -.590, 1.440), (.0, -.15, .99), (.0, -1.0, -.12)), codo_L=(.80, .10, -.50))
    voces(A, 'grito', [(0, inicio, PAREJO), (.55, toma, VAIVEN), (.80, {**toma, 'inclina': -13}, PAREJO), (.94, grita, ENTRA), (1.50, {**grita, 'inclina': 21}, SALE), (2.2, inicio, VAIVEN)], 1, base)

    # ---------- Recargar: el pie en el estribo y la cuerda con las dos manos ----------
    estribo = dict(arma=(.000, -.330, .720), frente=(0, -.10, -1), arriba=(0, -1, .10), libre_L=1.0, libre_R=1.0, codo_L=(.85, .45, .0), codo_R=(-.85, .45, .0), pie_i=((.110, -.300, .110), 0.0, 6.0), pie_d=((-.170, .120, .087), 0.0, 30.0))
    dos = lambda y, z: dict(mano_L=((.085, y, z), (-.30, -.20, -.93), (-.1, .97, -.20)), mano_R=((-.085, y, z), (.30, -.20, -.93), (.1, .97, -.20)))
    toma_ = R(**estribo, **dos(-.420, .900), cadera=(0, .10, -.190), inclina=36, yaw=0, torso=0, cabeza=0, mira=6)
    tensa = R(**{**estribo, 'arma': (.000, -.330, .770)}, **dos(-.330, 1.040), cadera=(0, .06, -.030), inclina=16, yaw=0, torso=0, cabeza=0, mira=10)
    A['recargar'] = secuencia([(0, inicio, PAREJO), (.55, toma_, VAIVEN), (.72, toma_, PAREJO), (1.15, tensa, SALE), (1.45, {**tensa, 'inclina': 13}, PAREJO), (2.1, inicio, VAIVEN)])

    # ---------- Tiro asentado: rodilla al suelo, respira y dispara ----------
    rodilla = R(pie_i=((.150, -.330, .087), 0.0, 10.0), pie_d=((-.160, .400, .170), 58.0, 14.0), **{**apunta, 'inclina': 7}, cadera=(0, .04, -.400))
    A['asentar'] = tiros(secuencia([(0, inicio, PAREJO), (.62, rodilla, VAIVEN), (.95, {**rodilla, 'respira': 3, 'arma': (-.115, -.400, 1.455)}, VAIVEN), (1.22, rodilla, VAIVEN), (1.95, rodilla, PAREJO), (2.7, inicio, VAIVEN)]), [1.32], .13)

    # ---------- Apuntar: sube el arma despacio y deja la mira quieta ----------
    fina = R(**{**apunta, 'ladeo': 13, 'arma': (-.110, -.385, 1.470)}, cadera=(0, .0, -.070), pie_i=((.160, -.260, .087), 0.0, 8.0), pie_d=((-.170, .210, .087), 0.0, 36.0))
    A['apuntar'] = secuencia([(0, inicio, PAREJO), (.70, {**fina, 'frente': (.18, -1, .10)}, VAIVEN), (1.10, {**fina, 'frente': (-.05, -1, .02)}, VAIVEN), (1.40, fina, VAIVEN), (2.1, {**fina, 'respira': -2}, PAREJO), (2.8, inicio, VAIVEN)])

    # ---------- Lluvia de virotes: apunta al cielo y suelta uno tras otro ----------
    cielo = R(pie_i=((.180, -.220, .087), 0.0, 12.0), pie_d=((-.190, .220, .087), 0.0, 34.0), cadera=(0, .04, -.080), yaw=-16, torso=-10, inclina=-13, cabeza=24, mira=-22, arma=(-.105, -.340, 1.560), frente=(0, -.62, .80), arriba=(0, .80, .62), codo_L=(.45, .1, -.90), codo_R=(-.95, .25, -.20))
    voces(A, 'lluvia', [(0, inicio, PAREJO), (.52, {**cielo, 'arma': (-.100, -.330, 1.420), 'mira': -14}, VAIVEN), (.80, cielo, VAIVEN), (1.50, cielo, PAREJO), (2.3, inicio, VAIVEN)], 2, base, .8,
          adorna=lambda fn, dura, cuando, n: tiros((fn, dura), [cuando(.92) + i * .13 for i in range((1, 3, 5)[n])], (.03, .05, .075)[n]))

    # ---------- Acechar: agachada, sigue algo con la mira y le dispara ----------
    baja = R(pie_i=((.190, -.260, .087), 0.0, 14.0), pie_d=((-.190, .210, .120), 20.0, 34.0), **{**apunta, 'inclina': 16, 'mira': -8, 'arma': (-.110, -.380, 1.380)}, cadera=(0, .02, -.250))
    A['acechar'] = tiros(secuencia([(0, inicio, PAREJO), (.50, {**baja, 'frente': (.35, -1, 0), 'yaw': -6}, VAIVEN), (1.25, {**baja, 'frente': (-.25, -1, 0), 'yaw': -30}, VAIVEN), (1.60, baja, SALE), (2.25, baja, PAREJO), (3.0, inicio, VAIVEN)]), [1.72])

    # ---------- moverse: escurrirse, retroceder apuntando, con la punta al fuego y a cubierto ----------
    def escurrir(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(yaw=6 * co, torso=-10 * co, inclina=17, ladea=2.6 * s, cabeza=5 * co, mira=-12, arma=(-.020 + .012 * co, -.265, 1.170 + .010 * math.cos(2 * a)), frente=(.42, -.40, .80), arriba=(-.45, -.80, -.15), viento=1.9, arrastre=26, **pasos(k, 1.5, .48, .13, -.090, .100, .087))

    def retroceder(k):
        a = -k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, **{**apunta, 'inclina': 3, 'arma': (-.115, -.400, 1.435 + .008 * math.cos(2 * a))}, cadera=(.012 * co, .0, -.090 + .014 * math.cos(2 * a + .6)), ladea=1.4 * s, pie_i=P.paso(-k, 1, .58, sube=.08), pie_d=P.paso(.5 - k, -1, .58, sube=.08), viento=1.5, arrastre=-14)

    def encender(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.014 * co, -.02, -.070 + .016 * math.cos(2 * a + .6)), yaw=5 * co, torso=-7 * co, inclina=17, ladea=2 * s, cabeza=4 * co, mira=4, pie_i=P.paso(k, 1, .66), pie_d=P.paso(k + .5, -1, .66),
                 arma=(-.030, -.330, 1.080 + .008 * math.cos(2 * a)), frente=(.05, -.86, -.50 + .04 * s), arriba=(0, -.50, .86), viento=1.5, arrastre=16)

    def cubrirse(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(yaw=8 * co, torso=-13 * co, inclina=36, ladea=3 * s, cabeza=7 * co, mira=-30, arma=(.010, -.290, 1.150), frente=(.80, -.45, .25), arriba=(-.10, -.55, .83), viento=2.4, arrastre=36, **pasos(k, 1.8, .42, .16, -.200, .110, .087))
    A.update(escurrir=(escurrir, .74), retroceder=(retroceder, .86), encender=(encender, .95), cubrirse=(cubrirse, .62))
    return A
