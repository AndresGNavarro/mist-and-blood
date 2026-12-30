"""Las animaciones de las cartas del Cronista. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Mira hacia -Y. La mano derecha recita; el libro va siempre en la izquierda, +X.
Los momentos en que golpea o recita también los usa src/mundo/habilidades_cronista.ts: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, pasos, secuencia, voces


def habilidades(P, reposo):
    base = {'viento': 1.0, 'arrastre': 0.0, **reposo}
    R = lambda **k: {**base, **k}
    inicio = R()
    zancada_d = dict(pie_d=((-.135, -.400, .087), 0.0, 8.0), pie_i=((.160, .150, .135), 26.0, 24.0))  # la derecha adelante
    zancada_i = dict(pie_i=((.135, -.400, .087), 0.0, 8.0), pie_d=((-.160, .150, .135), 26.0, 22.0))
    A = {}

    def recita(nombre, posturas, carga, crece, suelta, abre=.35):
        """Los aros de luz aparecen en la mano desde `crece` y salen con la palabra en `suelta`. Son chicos con la voz débil y enormes con la potente."""
        def aros(fn, dura, cuando, nivel):
            de, sale, tam = cuando(crece), cuando(suelta), (.45, 1.0, 1.6)[nivel]

            def con_aros(k):
                q, s = fn(k), k * dura
                q['aros'] = (tam * suave(de, min(de + .55, sale), s), s * (3.0, 5.0, 8.0)[nivel], suave(sale - .08, sale + abre, s)) if de < s < sale + abre else (0.0, 0.0, 0.0)
                q['viento'] += (.4, 1.8, 2.6)[nivel] * suave(de, sale, s) * suave(sale + .9, sale + .2, s)
                return q
            return con_aros, dura
        voces(A, nombre, posturas, carga, base, adorna=aros)

    # ---------- Dardo de fuego: lo lanza por encima del hombro ----------
    junta = R(cadera=(-.015, .045, -.035), yaw=-18, torso=-26, inclina=-4, cabeza=38, mira=-4, mano=((-.430, .050, 1.590), (-.30, -.25, .92), (.30, -.92, .10)), codo_R=(-.90, .50, -.35), libro=((.200, -.250, 1.180), 14.0, -6.0, 8.0))
    lanza = R(**zancada_d, cadera=(.02, -.17, -.075), yaw=14, torso=24, inclina=13, cabeza=-26, mira=-3, mano=((-.100, -.525, 1.470), (.05, -.97, .15), (.15, -.15, -.97)), codo_R=(-.80, .20, -.60), libro=((.240, -.120, 1.120), 34.0, -6.0, 18.0))
    recita('dardo', [(0, inicio, PAREJO), (.45, junta, VAIVEN), (.84, {**junta, 'torso': -30}, PAREJO), (.98, lanza, ENTRA), (1.38, {**lanza, 'inclina': 15}, SALE), (2.1, inicio, VAIVEN)], 1, .10, .98)

    # ---------- Círculo de brasas: levanta la mano y la hunde hacia el suelo ----------
    alto = R(cadera=(.005, .02, .010), inclina=-8, torso=-6, cabeza=-6, mira=-16, mano=((-.270, -.110, 1.905), (-.05, -.12, .99), (.25, -.95, .10)), codo_R=(-.95, .10, .10), libro=((.225, -.195, 1.150), 26.0, -4.0, 14.0))
    hunde = R(cadera=(0, -.03, -.235), inclina=24, torso=6, cabeza=-2, mira=6, mano=((-.250, -.350, .985), (-.10, -.85, -.50), (.05, .45, -.90)), codo_R=(-.95, .20, .05), libro=((.300, -.120, 1.130), 40.0, -4.0, 16.0), pie_i=((.205, -.130, .087), 0.0, 26.0), pie_d=((-.200, .130, .087), 0.0, 24.0))
    recita('circulo', [(0, inicio, PAREJO), (.60, alto, VAIVEN), (.90, {**alto, 'mira': -18}, PAREJO), (1.06, hunde, ENTRA), (1.60, {**hunde, 'cadera': (0, -.03, -.225)}, SALE), (2.4, inicio, VAIVEN)], 1, .15, 1.06)

    # ---------- Lanza de agua: recoge el agua desde abajo y la empuja de perfil ----------
    recoge = R(cadera=(-.02, .02, -.150), yaw=-14, torso=-20, inclina=16, ladea=-4, cabeza=20, mira=8, mano=((-.440, -.200, .985), (-.30, -.70, -.60), (.35, -.50, .78)), codo_R=(-.90, .40, .0), pie_i=((.170, -.020, .087), 0.0, 20.0), pie_d=((-.190, .080, .087), 0.0, 24.0))
    sube = R(cadera=(-.02, .06, -.070), yaw=-24, torso=-30, inclina=0, cabeza=48, mira=-3, mano=((-.430, .080, 1.390), (-.25, -.92, .15), (.20, .10, .97)), codo_R=(-.70, .80, -.20))
    empuja = R(**zancada_d, cadera=(.02, -.20, -.110), yaw=24, torso=32, inclina=9, cabeza=-46, mira=-3, mano=((-.125, -.540, 1.420), (.03, -1.0, .06), (.95, .05, .20)), codo_R=(-.60, .20, -.80), libro=((.250, -.060, 1.130), 44.0, -6.0, 18.0))
    recita('lanza', [(0, inicio, PAREJO), (.45, recoge, VAIVEN), (.85, sube, VAIVEN), (1.0, empuja, ENTRA), (1.55, {**empuja, 'torso': 34, 'inclina': 11}, PAREJO), (2.4, inicio, VAIVEN)], 2, .10, 1.0)

    # ---------- Manto de agua: abre el brazo, lo cruza y lo tiende sobre alguien ----------
    abre = R(cadera=(-.02, .01, -.020), yaw=-10, torso=-24, inclina=-4, cabeza=18, mira=-8, mano=((-.610, -.110, 1.600), (-.72, -.25, .65), (.35, -.90, .10)), codo_R=(-.70, .60, -.40))
    cruza_ = R(cadera=(.01, -.02, -.010), yaw=6, torso=14, inclina=-3, cabeza=-10, mira=-10, mano=((.030, -.430, 1.640), (.40, -.45, .80), (-.30, .85, .35)), codo_R=(-.70, -.30, -.60), libro=((.270, -.150, 1.080), 40.0, -6.0, 16.0))
    tiende = R(**zancada_i, cadera=(.01, -.13, -.070), yaw=-4, torso=-8, inclina=10, cabeza=8, mira=4, mano=((-.350, -.450, 1.300), (-.15, -.95, -.10), (.0, .15, -.98)), codo_R=(-.90, .20, -.30))
    recita('manto', [(0, inicio, PAREJO), (.48, abre, VAIVEN), (.92, cruza_, VAIVEN), (1.34, tiende, VAIVEN), (1.85, {**tiende, 'inclina': 12}, PAREJO), (2.6, inicio, VAIVEN)], 2, .15, 1.30)

    # ---------- Palabra pura: toca el libro y la dice con la mano junto a la boca ----------
    toca = R(cadera=(0, .01, -.030), torso=4, inclina=8, cabeza=6, mira=16, libro=((.115, -.315, 1.260), 8.0, -26.0, 4.0), mano=((-.020, -.365, 1.315), (.45, -.60, .65), (.35, .55, -.75)), codo_R=(-.80, .20, -.50))
    toma = R(cadera=(-.01, .04, .0), torso=-10, inclina=-9, cabeza=8, mira=-14, respira=4, libro=((.130, -.280, 1.240), 10.0, -20.0, 6.0), mano=((-.225, -.300, 1.560), (.10, -.35, .93), (.55, .75, .20)), codo_R=(-.95, .10, -.40))
    dice = R(**zancada_i, cadera=(.0, -.15, -.060), torso=6, inclina=13, cabeza=-4, mira=-12, libro=((.150, -.330, 1.180), 14.0, -16.0, 8.0), mano=((-.330, -.400, 1.555), (-.35, -.55, .75), (.55, -.80, .10)), codo_R=(-.90, .20, -.45))
    recita('palabra', [(0, inicio, PAREJO), (.40, toca, VAIVEN), (.62, toca, PAREJO), (.96, toma, VAIVEN), (1.12, dice, ENTRA), (1.65, {**dice, 'inclina': 15}, SALE), (2.4, inicio, VAIVEN)], 3, .55, 1.12, .5)

    # ---------- Página en blanco: tres trazos en el aire y empuja la hoja ----------
    trazo = lambda x, z, torso, **k: R(cadera=(-.005, .01, -.020), torso=torso, inclina=-2, cabeza=-torso * .7, mira=-6, libro=((.215, -.230, 1.140), 22.0, -6.0, 12.0), mano=((x, -.430, z), (.05, -.70, .71), (.10, -.72, -.69)), codo_R=(-.90, .20, -.40), **k)
    retira = R(cadera=(-.01, .06, -.050), yaw=-10, torso=-22, inclina=-5, cabeza=26, mira=-4, mano=((-.360, -.020, 1.400), (-.05, -.35, .93), (.10, -.94, .30)), codo_R=(-.80, .55, -.35), libro=((.205, -.240, 1.160), 16.0, -6.0, 8.0))
    empuja_hoja = R(**zancada_d, cadera=(.02, -.19, -.085), yaw=14, torso=22, inclina=11, cabeza=-28, mira=-3, mano=((-.110, -.530, 1.440), (.0, -.35, .94), (.0, -.95, -.30)), codo_R=(-.80, .20, -.60), libro=((.245, -.110, 1.120), 36.0, -6.0, 18.0))
    recita('escribe', [(0, inicio, PAREJO), (.30, trazo(-.420, 1.700, -14), VAIVEN), (.46, trazo(-.060, 1.560, 8), SALE), (.62, trazo(-.380, 1.420, -10), VAIVEN), (.76, trazo(-.040, 1.300, 8), SALE), (1.0, retira, VAIVEN), (1.15, empuja_hoja, ENTRA), (1.62, {**empuja_hoja, 'inclina': 13}, SALE), (2.4, inicio, VAIVEN)], 5, .10, 1.15)

    # ---------- Rosa de los vientos: la mano da la vuelta a los cuatro rumbos y señala uno ----------
    rumbo = lambda x, y, z, torso, dx, dy, **k: R(cadera=(-.01, .01, -.015), torso=torso, inclina=-4, cabeza=-torso * .5, mira=-10, libro=((.220, -.210, 1.150), 24.0, -4.0, 12.0), mano=((x, y, z), (dx, dy, .55), (dy * .4, -dx * .4, -.90)), codo_R=(-.85, .30, -.35), **k)
    apunta = R(**zancada_d, cadera=(.02, -.16, -.070), yaw=12, torso=20, inclina=9, cabeza=-24, mira=-3, mano=((-.120, -.540, 1.440), (.0, -1.0, .04), (.10, .0, -.99)), codo_R=(-.80, .20, -.60), libro=((.245, -.120, 1.120), 34.0, -6.0, 18.0))
    recita('rosa', [(0, inicio, PAREJO), (.28, rumbo(-.560, -.080, 1.560, -20, -.83, -.10), VAIVEN), (.50, rumbo(-.260, -.470, 1.640, 0, -.05, -.83), VAIVEN), (.70, rumbo(.040, -.380, 1.660, 16, .60, -.55), VAIVEN), (.98, rumbo(-.440, .060, 1.700, -24, -.30, -.50), VAIVEN), (1.15, apunta, ENTRA), (1.65, {**apunta, 'inclina': 11}, SALE), (2.4, inicio, VAIVEN)], 4, .10, 1.15)

    # ---------- Cerco de llamas: junta el libro y la mano, y los abre de golpe a los dos lados ----------
    encierra = R(cadera=(0, .02, -.160), torso=0, inclina=17, cabeza=0, mira=12, libro=((.150, -.290, 1.120), 6.0, -14.0, 4.0), mano=((-.110, -.350, 1.180), (.55, -.55, .62), (.55, .60, -.55)), codo_R=(-.90, .30, -.30), pie_i=((.180, -.060, .087), 0.0, 22.0), pie_d=((-.190, .090, .087), 0.0, 24.0))
    desata = R(cadera=(0, -.02, -.060), torso=-6, inclina=-9, cabeza=4, mira=-10, libro=((.480, -.140, 1.330), 58.0, 0.0, 22.0), mano=((-.610, -.150, 1.420), (-.90, -.25, .35), (.25, -.92, -.28)), codo_R=(-.80, .40, -.45), pie_i=((.215, -.110, .087), 0.0, 24.0), pie_d=((-.215, .110, .087), 0.0, 26.0), viento=2.6)
    A['desata'] = secuencia([(0, inicio, PAREJO), (.42, encierra, VAIVEN), (.86, {**encierra, 'inclina': 21, 'viento': 2.0}, PAREJO), (1.02, desata, ENTRA), (1.60, {**desata, 'inclina': -7}, SALE), (2.3, inicio, VAIVEN)])

    # ---------- Crecida: alcanza la corriente y tira de ella hacia atrás ----------
    alcanza = R(**zancada_d, cadera=(.02, -.20, -.110), yaw=16, torso=26, inclina=14, cabeza=-32, mira=-2, mano=((-.120, -.560, 1.260), (.0, -.98, -.10), (.0, .10, -.99)), codo_R=(-.75, .20, -.65), libro=((.245, -.100, 1.120), 34.0, -6.0, 16.0))
    jala = R(cadera=(-.03, .13, -.130), yaw=-22, torso=-34, inclina=-8, cabeza=46, mira=-2, mano=((-.440, .060, 1.080), (-.10, -.92, .35), (.80, .10, .50)), codo_R=(-.60, .80, -.10), libro=((.180, -.290, 1.180), 8.0, -6.0, 6.0), pie_i=((.175, -.240, .087), 0.0, 18.0), pie_d=((-.200, .200, .087), 0.0, 30.0), viento=2.2)
    A['tira'] = secuencia([(0, inicio, PAREJO), (.40, alcanza, SALE), (.72, {**alcanza, 'inclina': 16}, PAREJO), (1.10, jala, VAIVEN), (1.55, {**jala, 'inclina': -6}, PAREJO), (2.2, inicio, VAIVEN)])

    # ---------- Fuego fatuo: hunde la palma en el suelo y alza el puño ----------
    palma = R(cadera=(0, -.03, -.250), inclina=27, torso=8, cabeza=-4, mira=4, mano=((-.240, -.400, .860), (-.05, -.90, -.35), (.05, .35, -.93)), codo_R=(-.95, .20, .05), libro=((.300, -.120, 1.120), 40.0, -4.0, 16.0), pie_i=((.205, -.130, .087), 0.0, 26.0), pie_d=((-.200, .130, .087), 0.0, 24.0))
    puno = R(cadera=(0, .02, -.040), inclina=-6, torso=-10, cabeza=8, mira=-4, mano=((-.330, -.360, 1.560), (.20, -.25, .95), (.70, .65, .10)), codo_R=(-.95, .10, -.40), libro=((.230, -.200, 1.150), 24.0, -4.0, 12.0), viento=2.0)
    A['aferra'] = secuencia([(0, inicio, PAREJO), (.44, palma, VAIVEN), (.74, {**palma, 'inclina': 30}, PAREJO), (.96, puno, SALE), (1.55, {**puno, 'inclina': -4}, PAREJO), (2.2, inicio, VAIVEN)])

    # ---------- Golpe de grimorio: levanta el libro con las dos manos y lo deja caer ----------
    con_dos = lambda x, y, z, cae, **k: dict(libro=((x, y, z), 0.0, float(cae), 0.0), mano=((x - .125, y - .010, z - .030), (.12, -.30, .94), (.97, -.10, -.10)), codo_R=(-.85, .25, -.45), **k)
    pesa = R(cadera=(-.01, .02, -.060), torso=0, inclina=8, cabeza=0, mira=2, **con_dos(.050, -.330, 1.120, 0))
    arriba = R(cadera=(-.01, .07, .010), torso=-4, inclina=-13, cabeza=2, mira=-6, pie_i=((.150, .150, .110), 12.0, 24.0), **con_dos(.050, -.170, 1.790, 26))
    cae = R(**zancada_d, cadera=(.01, -.28, -.170), torso=6, inclina=32, cabeza=-2, mira=-14, viento=2.2, libro=((.050, -.430, 1.170), 0.0, -78.0, 0.0), mano=((-.090, -.440, 1.190), (.10, -.95, -.10), (.97, .10, -.10)), codo_R=(-.90, .30, -.20))
    A['librazo'] = secuencia([(0, inicio, PAREJO), (.32, pesa, VAIVEN), (.76, arriba, VAIVEN), (.88, {**arriba, 'inclina': -15}, PAREJO), (1.02, cae, ENTRA), (1.42, {**cae, 'cadera': (.01, -.27, -.180)}, SALE), (2.1, inicio, VAIVEN)])

    # ---------- Guardia: el libro por delante, sostenido con las dos manos ----------
    ancho = dict(pie_i=((.200, -.150, .087), 0.0, 20.0), pie_d=((-.190, .140, .087), 0.0, 26.0))
    cubre = R(**ancho, cadera=(0, -.01, -.125), torso=-6, inclina=11, cabeza=4, mira=-6, **con_dos(.060, -.390, 1.330, 0))
    hunde_ = R(**ancho, cadera=(0, .06, -.160), torso=-8, inclina=3, cabeza=6, mira=-2, **con_dos(.060, -.270, 1.290, 8))
    A['guardia'] = secuencia([(0, inicio, PAREJO), (.32, cubre, SALE), (.84, cubre, PAREJO), (.93, hunde_, SALE), (1.22, cubre, VAIVEN), (1.8, inicio, VAIVEN)])
    A['empujon'] = secuencia([(0, inicio, PAREJO), (.28, R(cadera=(0, .06, -.080), torso=8, inclina=6, cabeza=-4, mira=-3, **con_dos(.070, -.215, 1.250, 4)), VAIVEN),
                              (.42, R(**zancada_i, cadera=(0, -.27, -.110), torso=-4, inclina=15, cabeza=4, mira=-8, viento=2.0, **con_dos(.060, -.440, 1.300, -4)), ENTRA),
                              (.68, R(**zancada_i, cadera=(0, -.26, -.115), torso=-4, inclina=16, cabeza=4, mira=-8, **con_dos(.060, -.430, 1.290, -4)), SALE), (1.25, inicio, VAIVEN)])

    # ---------- Carrera: un revés con el canto del libro ----------
    A['reves'] = secuencia([(0, inicio, PAREJO), (.36, R(cadera=(.02, .05, -.070), yaw=16, torso=30, inclina=5, cabeza=-40, mira=-2, libro=((.390, -.080, 1.260), 70.0, 0.0, 12.0), mano=((-.260, -.360, 1.200), (.1, -.85, .45), (.6, .30, -.70))), VAIVEN),
                            (.52, R(**zancada_i, cadera=(-.01, -.22, -.090), yaw=-12, torso=-26, inclina=12, cabeza=30, mira=-4, viento=2.2, libro=((.090, -.440, 1.300), -10.0, 0.0, -8.0), mano=((-.430, -.100, 1.080), (-.5, -.4, -.75), (.5, -.80, .1))), ENTRA),
                            (.66, R(**zancada_i, cadera=(-.02, -.21, -.095), yaw=-20, torso=-38, inclina=11, cabeza=48, mira=-3, viento=2.0, libro=((-.040, -.370, 1.270), -46.0, 0.0, -14.0), mano=((-.450, .040, 1.080), (-.5, -.2, -.85), (.5, -.80, .1))), SALE), (1.3, inicio, VAIVEN)])

    # ---------- Curar: pone la mano sobre quien tiene al lado ----------
    acerca = R(**zancada_i, cadera=(0, -.10, -.080), torso=16, inclina=10, cabeza=-10, mira=10, mano=((-.130, -.500, 1.350), (-.02, -.70, .72), (.05, -.72, -.69)), codo_R=(-.85, .25, -.45))
    A['curar'] = secuencia([(0, inicio, PAREJO), (.42, R(cadera=(0, .01, -.040), torso=2, inclina=8, cabeza=4, mira=18, libro=((.150, -.290, 1.180), 14.0, -22.0, 6.0), mano=((-.060, -.340, 1.260), (.35, -.65, .65), (.0, .60, .80))), VAIVEN),
                            (.95, acerca, VAIVEN), (1.75, {**acerca, 'mira': 14, 'respira': 2}, PAREJO), (2.4, inicio, VAIVEN)])

    # ---------- moverse: leyendo, de prisa y corriendo ----------
    def leer(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.010 * co, -.010, -.024 + .010 * math.cos(2 * a + .6)), yaw=4 * co, torso=-5 * co, inclina=5, ladea=1.6 * s, cabeza=4 + 3 * co, mira=20, pie_i=P.paso(k, 1, .52, sube=.06), pie_d=P.paso(k + .5, -1, .52, sube=.06),
                 libro=((.110, -.330, 1.290 + .006 * math.cos(2 * a)), 8.0, -32.0, 2.0), mano=((-.030, -.360 - .015 * s, 1.345), (.40, -.55, .72), (.45, .45, -.75)), codo_R=(-.85, .20, -.45), viento=1.1, arrastre=10)

    def apurar(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(t=k, cadera=(.012 * co, -.02, -.050 + .018 * math.cos(2 * a + .6)), yaw=7 * co, torso=-10 * co, inclina=13, ladea=2.4 * s, cabeza=4 * co, mira=-8, pie_i=P.paso(k, 1, .78, sube=.11), pie_d=P.paso(k + .5, -1, .78, sube=.11),
                 libro=((.170, -.200, 1.190), 22.0, -4.0, 10.0), mano=((-.300, -.220 + .02 * co, .985), (-.05, -.55, -.83), (.92, -.10, -.10)), codo_R=(-.90, .50, -.10), viento=1.7, arrastre=22)

    def correr(k):
        a = k * TAU
        s, co = math.sin(a), math.cos(a)
        return R(yaw=9 * co, torso=-15 * co, inclina=21, ladea=3 * s, cabeza=8 * co, mira=-17, libro=((.165, -.190 - .02 * co, 1.215), 26.0, 0.0, 8.0), mano=((-.300, -.130 - .24 * co, 1.120 - .10 * co), (-.05, -.80, -.15 - .55 * co), (.95, .0, -.10)),
                 codo_R=(-.45, .90, -.20), viento=2.3, arrastre=36, **pasos(k, 2.0, .42, .18, -.085, .105, .087))
    A.update(leer=(leer, 1.0), apurar=(apurar, .82), correr=(correr, .68))
    return A
