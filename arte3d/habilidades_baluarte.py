"""Las animaciones de las cartas del Baluarte. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Mira hacia -Y y su izquierda, la del escudo, es +X. El puño derecho sostiene la maza doble por el centro. Cada postura indica el eje hacia el lucero que golpea.
Los momentos en que golpea o recita también los usan src/mundo/habilidades.ts, src/mundo/cosecha.ts, src/mundo/magma.ts, y temblor.ts, crater.ts, alud.ts, brasas.ts, puas.ts, carbon.ts, roca.ts y erupcion.ts de src/mundo/pool: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, entre, pasos, secuencia, voces

NORMALES = dict(yaw=0, torso=0, inclina=0, ladea=0, cabeza=0, mira=0, respira=0, gira=0, arrastre=0, holgura=0, viento=1.2, codo_d=(-.75, .6, -.3), esc_yaw=0, esc_cae=0, esc_ladea=0)


def habilidades(reposo):
    base = {**NORMALES, **reposo}
    R = lambda **k: {**base, **k}

    # ---------- posturas que se repiten ----------
    inicio = R()
    cubierto = dict(escudo=(.17, -.47, 1.12), esc_yaw=3, esc_cae=-3)
    hincado = dict(cadera=(0, -.04, -.43), pie_i=((.19, -.30, .105), 0, 14), pie_d=((-.17, .36, .165), 58, 6))
    zancada_d = dict(holgura=12, pie_d=((-.17, -.62, .105), 0, 8), pie_i=((.21, .10, .150), 26, 24))  # la derecha, la de la maza, adelante
    zancada_i = dict(pie_i=((.17, -.62, .105), 0, 8), pie_d=((-.21, .12, .150), 26, 22))
    ancho = dict(holgura=11, pie_i=((.27, -.18, .105), 0, 22), pie_d=((-.27, .16, .105), 0, 26))
    A = {}

    # Cosecha de ceniza. Apoya el lucero en el suelo, recoge la ceniza y adelanta la campana.
    carga = R(cadera=(-.014, .014, -.015), torso=-16, inclina=-4, cabeza=11, mira=-4,
              puno=(-.55, -.20, 1.37), maza=(.035, -.15, -1), escudo=(.55, -.25, 1.14), esc_yaw=27)
    suelo = R(cadera=(-.01, -.11, -.315), torso=11, inclina=18, cabeza=-12, mira=8, holgura=9,
              puno=(-.47, -.54, .696), maza=(.018, -.07, -1), mano=(0, -.81, -.59),
              escudo=(.55, -.53, 1.01), esc_yaw=12, esc_cae=-3, viento=1.8)
    recoge = R(cadera=(0, -.035, -.095), torso=1, inclina=6, cabeza=9, mira=5,
               puno=(-.48, -.36, .92), maza=(.032, -.09, -1),
               escudo=(.28, -.52, 1.11), esc_yaw=-18, esc_cae=-9, viento=1.5)
    protege = R(cadera=(-.025, -.085, -.096), torso=-14, inclina=5, cabeza=10, mira=-6,
                puno=(-.59, -.12, 1.08), maza=(.16, -.17, -.98), escudo=(.16, -.62, 1.19),
                esc_yaw=2, esc_cae=1, viento=2.2, holgura=6)
    A['cosecha'] = secuencia([(0, inicio, PAREJO), (.52, carga, VAIVEN), (.88, suelo, ENTRA),
                              (1.12, suelo, PAREJO), (1.92, recoge, VAIVEN), (2.21, protege, SALE),
                              (2.74, protege, PAREJO), (3.42, inicio, VAIVEN)])

    # Corazón de magma, arriba. Carga el lucero bajo, planta el pie y lanza la piedra de abajo arriba.
    atras = R(cadera=(-.04, .06, -.10), torso=-26, yaw=-8, cabeza=29, inclina=13, mira=-7,
              puno=(-.68, .09, .94), maza=(-.46, .48, -.75), mano=(-.46, -.83, -.4),
              escudo=(.30, -.46, 1.14), esc_yaw=-9, esc_cae=-6, viento=1.7)
    carga_magma = {**atras, 'torso': -32, 'cadera': (-.06, .075, -.175), 'puno': (-.67, .24, .89),
                   'maza': (-.56, .61, -.57), 'cabeza': 35, 'viento': 2.4}
    paso = dict(pie_d=((-.20, -.51, .105), 0, 9), pie_i=((.22, .17, .133), 14, 25), holgura=7)
    barre = R(**paso, cadera=(-.04, -.13, -.18), torso=5, cabeza=0, inclina=17, mira=-7,
              puno=(-.61, -.45, .84), maza=(-.24, -.61, -.77), mano=(-.44, -.65, -.37),
              escudo=(.57, -.31, 1.09), esc_yaw=26, viento=2.7)
    lanza = R(**paso, cadera=(-.035, -.19, -.115), torso=24, cabeza=-21, inclina=13, mira=-9, yaw=7,
              puno=(-.35, -.83, 1.14), maza=(-.19, -.98, .09), mano=(.1, -.45, -.85),
              escudo=(.60, -.17, 1.12), esc_yaw=42, viento=3.2)
    alto = {**lanza, 'puno': (-.32, -.73, 1.46), 'maza': (-.19, -.74, .65), 'inclina': 8, 'torso': 28}
    A['magma'] = secuencia([(0, inicio, PAREJO), (.54, atras, VAIVEN), (.86, carga_magma, VAIVEN),
                            (1.10, barre, ENTRA), (1.25, lanza, PAREJO), (1.46, alto, SALE),
                            (1.77, {**alto, 'mira': -2, 'viento': 1.8}, VAIVEN), (2.58, inicio, VAIVEN)])

    # Abajo. Al empezar el turno aparta la campana y ofrece el peto. Con cada daño retrocede y se afirma.
    respira = R(cadera=(0, .02, -.068), torso=-15, cabeza=6, inclina=12, mira=13, puno=(-.41, -.44, .89),
                maza=(-.10, -.23, -.97), escudo=(.49, -.24, 1.04), esc_yaw=20)
    late = R(cadera=(0, .005, -.016), torso=-11, cabeza=6, inclina=-7, mira=-10, respira=3,
             puno=(-.71, -.26, 1.27), maza=(-.32, -.19, -.94), escudo=(.68, -.21, 1.24),
             esc_yaw=38, esc_cae=-8, viento=2.1)
    A['corazon'] = secuencia([(0, inicio, PAREJO), (.34, respira, VAIVEN), (.68, late, SALE),
                              (.91, {**late, 'mira': -4}, VAIVEN), (1.30, inicio, VAIVEN)])
    retrocede = R(cadera=(-.04, .105, -.11), torso=-22, cabeza=8, inclina=-8, mira=4, ladea=-5,
                  puno=(-.62, -.06, 1.02), maza=(-.24, -.52, -.82),
                  escudo=(.54, -.17, 1.12), esc_yaw=29, viento=2.5)
    aguanta = R(cadera=(0, .025, -.14), torso=5, cabeza=-4, inclina=14, mira=2,
                puno=(-.43, -.44, .92), maza=(-.10, -.25, -.96), escudo=(.29, -.49, 1.08), esc_yaw=4)
    A['latido'] = secuencia([(0, inicio, PAREJO), (.21, retrocede, SALE), (.53, aguanta, VAIVEN),
                             (.96, inicio, VAIVEN)])

    # ---------- Temblor (mazo de Furia) ----------
    # Arriba. Clava la maza como una estaca y se queda hincado mientras el suelo repite el golpe.
    estaca = R(cadera=(-.01, .05, .01), torso=-10, inclina=-10, cabeza=12, mira=-4, puno=(-.30, -.24, 1.90), maza=(.05, -.25, -.96), mano=(.1, -.9, -.3), codo_d=(-.9, -.2, .2), escudo=(.50, -.24, 1.16), esc_yaw=30)
    clava = R(**hincado, inclina=24, torso=6, cabeza=0, mira=4, puno=(-.16, -.62, .80), maza=(.02, -.12, -.99), mano=(.1, -.92, -.2), escudo=(.46, -.20, .915), esc_yaw=32, viento=2)
    ruge = R(cadera=(0, -.02, -.02), inclina=-10, mira=-14, torso=4, respira=3, puno=(-.62, -.12, 1.16), maza=(-.42, -.46, -.78), escudo=(.60, -.20, 1.12), esc_yaw=36, viento=2.4)
    A['quebranto'] = secuencia([(0, inicio, PAREJO), (.46, estaca, VAIVEN), (.62, {**estaca, 'inclina': -13}, PAREJO), (.80, clava, ENTRA), (.98, {**clava, 'inclina': 19, 'mira': 8}, SALE), (1.20, clava, VAIVEN),
                                (1.75, ruge, VAIVEN), (2.10, {**ruge, 'mira': -17}, PAREJO), (2.70, inicio, VAIVEN)])
    # Abajo, tres gestos: un pisotón, los dos hierros contra el suelo y un salto que cae con todo el peso.
    pisa = R(cadera=(-.02, -.06, -.17), inclina=16, torso=6, mira=2, pie_d=((-.21, -.34, .105), 0, 14), puno=(-.56, -.24, .92), maza=(-.24, -.5, -.83), escudo=(.44, -.34, 1.0), esc_yaw=14, viento=1.8)
    A['temblor_debil'] = secuencia([(0, inicio, PAREJO), (.40, R(cadera=(.06, .05, .0), torso=-8, inclina=-9, cabeza=8, pie_d=((-.19, -.40, .64), -14, 10), puno=(-.58, -.10, 1.20), maza=(-.30, -.55, -.78), escudo=(.42, -.34, 1.14), esc_yaw=12), VAIVEN),
                                    (.60, pisa, ENTRA), (.95, {**pisa, 'cadera': (-.02, -.05, -.14), 'inclina': 13}, SALE), (1.50, inicio, VAIVEN)])
    hierros = R(**ancho, cadera=(0, -.07, -.30), inclina=26, torso=0, cabeza=0, mira=0, puno=(-.42, -.52, .72), maza=(-.02, -.16, -.98), mano=(0, -.9, -.3), escudo=(.30, -.54, .915), esc_yaw=4, viento=2)
    A['temblor'] = secuencia([(0, inicio, PAREJO), (.56, R(**ancho, cadera=(0, .05, .01), inclina=-10, torso=0, cabeza=2, mira=-9, puno=(-.46, -.20, 1.68), maza=(-.05, -.30, -.95), mano=(.1, -.9, -.3), codo_d=(-.9, -.1, .1), escudo=(.36, -.36, 1.52), esc_yaw=4, esc_cae=-12), VAIVEN),
                              (.74, R(**ancho, cadera=(0, .06, .02), inclina=-13, torso=0, cabeza=2, mira=-11, puno=(-.46, -.20, 1.72), maza=(-.05, -.30, -.95), mano=(.1, -.9, -.3), codo_d=(-.9, -.1, .1), escudo=(.36, -.36, 1.56), esc_yaw=4, esc_cae=-14), PAREJO),
                              (.92, hierros, ENTRA), (1.40, {**hierros, 'cadera': (0, -.06, -.27), 'inclina': 22}, SALE), (2.05, inicio, VAIVEN)])
    vuelo = R(cadera=(0, -.04, .40), torso=-6, inclina=-13, cabeza=8, mira=2, pie_i=((.22, .04, .46), 22, 22), pie_d=((-.22, .16, .54), 34, 20), puno=(-.28, .02, 2.34), maza=(.06, .74, .60), mano=(.0, -.45, .88), codo_d=(-.8, -.5, .2), escudo=(.54, -.24, 1.66), esc_yaw=36, viento=3, holgura=12)
    cae_todo = R(**hincado, inclina=36, torso=10, cabeza=-6, mira=-8, puno=(-.10, -.80, .70), maza=(.0, -.74, -.67), mano=(.1, -.55, -.83), codo_d=(-.9, .3, 0), escudo=(.52, -.20, .95), esc_yaw=40, viento=3)
    A['temblor_potente'] = secuencia([(0, inicio, PAREJO), (.52, R(**ancho, cadera=(0, .05, -.29), inclina=22, torso=-16, cabeza=16, mira=-8, puno=(-.62, .14, .96), maza=(-.40, .50, -.75), escudo=(.40, -.34, 1.02), esc_yaw=16, viento=2), VAIVEN),
                                      (.84, vuelo, SALE), (.96, {**vuelo, 'cadera': (0, -.05, .43), 'inclina': -9}, PAREJO), (1.12, cae_todo, ENTRA), (1.62, {**cae_todo, 'inclina': 32}, SALE), (2.50, inicio, VAIVEN)])

    # ---------- Boca del cráter (mazo de Furia) ----------
    # Arriba, tres gestos: junta el aliento, arranca un bocado y cierra los dos brazos como fauces.
    A['crater_debil'] = secuencia([(0, inicio, PAREJO), (.48, R(cadera=(0, .0, -.11), inclina=17, mira=15, torso=4, cabeza=0, puno=(-.20, -.40, 1.20), maza=(-.05, -.35, -.93), escudo=(.30, -.42, 1.06), esc_yaw=4), VAIVEN),
                                   (.86, R(cadera=(0, .02, .0), inclina=-9, mira=-13, torso=0, cabeza=2, respira=4, puno=(-.56, -.20, 1.16), maza=(-.30, -.40, -.86), escudo=(.58, -.22, 1.14), esc_yaw=30, viento=2), SALE),
                                   (1.25, R(cadera=(0, .02, .0), inclina=-9, mira=-15, torso=0, cabeza=2, respira=4, puno=(-.56, -.20, 1.17), maza=(-.30, -.40, -.86), escudo=(.58, -.22, 1.15), esc_yaw=30, viento=2), PAREJO), (1.80, inicio, VAIVEN)])
    alarga = R(**zancada_d, cadera=(0, -.26, -.17), torso=28, inclina=17, cabeza=-22, mira=-10, puno=(-.16, -.98, 1.22), maza=(.05, -.98, .15), mano=(.1, -.2, -.95), codo_d=(-.9, .3, -.2), escudo=(.52, -.22, 1.10), esc_yaw=42, viento=2.4)
    encoge = dict(torso=-28, cabeza=28, mira=-5, cadera=(-.03, .06, -.12), puno=(-.62, .10, 1.18), maza=(-.42, -.30, .86), mano=(-.3, -.8, -.4), escudo=(.34, -.42, 1.12), esc_yaw=0)
    arranca = R(cadera=(-.02, .09, -.12), torso=-26, inclina=-7, cabeza=24, mira=-6, puno=(-.46, -.18, 1.30), maza=(.30, -.88, .36), mano=(.2, -.3, -.9), escudo=(.42, -.32, 1.12), esc_yaw=16, viento=2.6)
    A['crater'] = secuencia([(0, inicio, PAREJO), (.44, R(**encoge), VAIVEN), (.66, alarga, ENTRA), (.86, alarga, PAREJO), (1.12, arranca, SALE), (1.50, {**arranca, 'mira': -9, 'respira': 3}, PAREJO), (2.10, inicio, VAIVEN)])
    abre = R(**ancho, cadera=(0, .05, -.18), inclina=6, torso=0, cabeza=0, mira=-10, respira=3, puno=(-.76, -.18, 1.36), maza=(-.42, -.60, .68), mano=(-.4, -.6, -.6), escudo=(.76, -.18, 1.32), esc_yaw=54, viento=2)
    cierra = R(**ancho, cadera=(0, -.11, -.17), inclina=20, torso=0, cabeza=0, mira=-10, puno=(-.16, -.78, 1.26), maza=(.42, -.86, .28), mano=(.1, -.3, -.95), codo_d=(-.95, .2, -.1), escudo=(.24, -.68, 1.20), esc_yaw=-10, viento=2.6)
    bebe = R(cadera=(0, .05, -.04), inclina=-13, torso=0, cabeza=0, mira=-19, respira=4, puno=(-.54, -.18, 1.28), maza=(-.30, -.72, .60), mano=(-.3, -.5, -.8), escudo=(.62, -.18, 1.18), esc_yaw=38, viento=3)
    A['crater_potente'] = secuencia([(0, inicio, PAREJO), (.52, abre, VAIVEN), (.78, {**abre, 'inclina': 2, 'mira': -13}, PAREJO), (.92, cierra, ENTRA), (1.18, {**cierra, 'cadera': (0, -.09, -.16)}, SALE), (1.62, bebe, VAIVEN), (2.10, {**bebe, 'mira': -22}, PAREJO), (2.80, inicio, VAIVEN)])
    # Abajo. Engancha al enemigo con la maza y lo arrastra hacia atrás con todo el cuerpo.
    tira = R(cadera=(-.02, .15, -.22), torso=-30, inclina=-3, cabeza=28, mira=-4, puno=(-.52, .10, 1.02), maza=(-.02, -.96, -.06), mano=(0, -.2, -.95), pie_i=((.22, -.30, .105), 0, 12), pie_d=((-.22, .32, .15), 24, 22), escudo=(.36, -.40, 1.10), esc_yaw=10, viento=2.8)
    A['tragar'] = secuencia([(0, inicio, PAREJO), (.40, R(**encoge), VAIVEN), (.60, alarga, ENTRA), (.80, alarga, PAREJO), (1.45, tira, VAIVEN), (1.75, {**tira, 'inclina': -6}, PAREJO), (2.35, inicio, VAIVEN)])

    # ---------- Alud de piedra (mazo de Furia) ----------
    # Arriba. Levanta los dos hierros y los descarga cruzados: las piedras caen con la maza.
    A['alud'] = secuencia([(0, inicio, PAREJO), (.46, R(**ancho, cadera=(-.02, .08, .0), torso=-28, inclina=-12, cabeza=30, mira=-6, puno=(-.46, .10, 1.86), maza=(-.20, .70, .50), mano=(0, -.30, .95), codo_d=(-.8, -.5, .2), escudo=(.50, -.30, 1.34), esc_yaw=20), VAIVEN),
                           (.66, R(**ancho, cadera=(-.02, .09, .01), torso=-31, inclina=-14, cabeza=33, mira=-7, puno=(-.46, .13, 1.88), maza=(-.20, .74, .46), mano=(0, -.30, .95), codo_d=(-.8, -.5, .2), escudo=(.50, -.30, 1.36), esc_yaw=20), PAREJO),
                           (.84, R(**zancada_d, cadera=(.02, -.32, -.22), yaw=10, torso=34, inclina=30, cabeza=-28, mira=-12, puno=(.04, -.86, .94), maza=(.42, -.80, -.42), mano=(.2, -.4, -.9), codo_d=(-.9, .3, 0), escudo=(.56, -.16, 1.04), esc_yaw=46, viento=2.4), ENTRA),
                           (1.25, R(**zancada_d, cadera=(.02, -.30, -.20), yaw=10, torso=32, inclina=27, cabeza=-26, mira=-12, puno=(.04, -.84, .98), maza=(.42, -.80, -.42), mano=(.2, -.4, -.9), codo_d=(-.9, .3, 0), escudo=(.56, -.16, 1.05), esc_yaw=46), SALE), (1.90, inicio, VAIVEN)])
    # Abajo. Alza las piedras del suelo con los dos brazos.
    junta = R(**ancho, cadera=(0, -.06, -.30), inclina=24, mira=4, puno=(-.50, -.42, .68), maza=(-.20, -.30, -.93), escudo=(.46, -.42, .95), esc_yaw=20)
    iza = R(**ancho, cadera=(0, .03, .0), inclina=-8, mira=-13, respira=3, puno=(-.52, -.16, 1.80), maza=(-.10, -.55, .83), mano=(.02, .60, .75), codo_d=(-.9, -.2, -.1), escudo=(.62, -.22, 1.46), esc_yaw=40, viento=2.2)
    A['izar'] = secuencia([(0, inicio, PAREJO), (.40, junta, VAIVEN), (.60, {**junta, 'inclina': 27}, PAREJO), (1.00, iza, SALE), (1.32, {**iza, 'mira': -15}, PAREJO), (1.90, inicio, VAIVEN)])

    # Dos ataques cortos para las persistentes: de arriba abajo y de revés.
    pega = R(**zancada_d, cadera=(0, -.28, -.16), torso=24, inclina=24, cabeza=-20, mira=-8, puno=(-.14, -.94, 1.14), maza=(-.02, -.94, -.30), mano=(.1, -.35, -.93), codo_d=(-.9, .3, 0), escudo=(.54, -.26, 1.06), esc_yaw=40, viento=2)
    A['mazazo'] = secuencia([(0, inicio, PAREJO), (.30, R(cadera=(-.02, .08, 0), torso=-22, inclina=-8, cabeza=24, puno=(-.42, .02, 1.78), maza=(-.10, .62, .60), mano=(0, -.30, .95), codo_d=(-.8, -.4, .2), escudo=(.50, -.28, 1.14), esc_yaw=24), VAIVEN),
                             (.50, pega, ENTRA), (.78, {**pega, 'cadera': (0, -.26, -.14)}, SALE), (1.25, inicio, VAIVEN)])
    A['reves'] = secuencia([(0, inicio, PAREJO), (.26, R(cadera=(.02, .05, -.10), torso=30, inclina=8, cabeza=-26, puno=(-.04, -.52, 1.24), maza=(.72, -.50, .30), mano=(.40, -.40, -.60), escudo=(.50, -.20, 1.08), esc_yaw=36), VAIVEN),
                            (.44, R(**zancada_d, cadera=(0, -.26, -.15), torso=-6, inclina=14, cabeza=4, mira=-6, puno=(-.46, -.88, 1.24), maza=(-.30, -.92, .20), mano=(-.2, -.3, -.9), escudo=(.52, -.20, 1.08), esc_yaw=34, viento=2.2), ENTRA),
                            (.64, R(**zancada_d, cadera=(0, -.22, -.13), torso=-24, inclina=10, cabeza=20, mira=-6, puno=(-.82, -.44, 1.24), maza=(-.85, -.35, .30), mano=(-.4, -.2, -.85), escudo=(.44, -.32, 1.10), esc_yaw=22, viento=2.2), SALE), (1.15, inicio, VAIVEN)])

    # ---------- Paso de brasas (mazo de Furia) ----------
    # Arriba. Dos pisotones, uno por pie, encienden las brasas.
    A['avivar'] = secuencia([(0, inicio, PAREJO), (.26, R(cadera=(.06, .04, -.02), torso=-8, inclina=-4, cabeza=8, pie_d=((-.19, -.36, .44), -12, 10), puno=(-.60, -.10, 1.16), maza=(-.30, -.55, -.78)), VAIVEN),
                             (.42, R(cadera=(-.02, -.05, -.13), torso=6, inclina=13, pie_d=((-.20, -.30, .105), 0, 14), puno=(-.56, -.24, .96), maza=(-.24, -.5, -.83), viento=1.8), ENTRA),
                             (.64, R(cadera=(-.07, .02, -.02), torso=10, inclina=-4, cabeza=-8, pie_i=((.19, -.42, .44), -12, 10), pie_d=((-.20, -.10, .105), 0, 14), puno=(-.58, -.16, 1.12), maza=(-.30, -.5, -.80), escudo=(.46, -.32, 1.16), esc_yaw=18), VAIVEN),
                             (.80, R(cadera=(.02, -.05, -.17), torso=-6, inclina=16, pie_i=((.20, -.34, .105), 0, 14), pie_d=((-.20, .02, .105), 0, 16), puno=(-.58, -.18, .94), maza=(-.24, -.5, -.83), escudo=(.42, -.36, 1.0), esc_yaw=14, viento=2), ENTRA), (1.30, inicio, VAIVEN)])
    # Abajo, tres salidas: barre la ceniza, saca chispa del escudo y agacha la cabeza para cargar.
    A['paso_debil'] = secuencia([(0, inicio, PAREJO), (.26, R(cadera=(-.02, .04, -.10), torso=-20, inclina=12, cabeza=20, puno=(-.62, .0, .92), maza=(-.30, -.10, -.95)), VAIVEN),
                                 (.46, R(cadera=(0, -.08, -.14), torso=10, inclina=16, cabeza=-6, puno=(-.36, -.60, .88), maza=(.15, -.60, -.78), escudo=(.50, -.30, 1.06), esc_yaw=24, viento=1.8), ENTRA), (.90, inicio, VAIVEN)])
    chispa = dict(cadera=(-.01, -.01, -.08), inclina=8, escudo=(.24, -.40, 1.12), esc_yaw=8, esc_cae=-4)
    alza_chispa = R(**chispa, torso=16, cabeza=-10, puno=(-.19, -.60, 1.50), maza=(.72, -.42, .55), mano=(.45, -.60, -.35), codo_d=(-.9, .1, .1))
    raspa = R(**chispa, torso=-4, cabeza=6, puno=(-.42, -.52, 1.02), maza=(.62, -.76, -.10), mano=(.1, -.25, -.95), codo_d=(-.9, .3, -.2))
    A['paso'] = secuencia([(0, inicio, PAREJO), (.44, alza_chispa, VAIVEN), (.66, raspa, ENTRA), (.86, R(cadera=(-.01, -.04, -.10), inclina=10, torso=-18, cabeza=12, puno=(-.70, -.24, 1.02), maza=(-.50, -.80, -.30), mano=(-.4, 0, -.9), escudo=(.30, -.40, 1.12), esc_yaw=8, viento=2.2), SALE), (1.25, inicio, VAIVEN)])
    toro = R(**zancada_i, cadera=(.02, -.10, -.27), torso=-20, inclina=32, cabeza=18, mira=-24, puno=(-.54, .20, .94), maza=(-.40, .62, -.62), mano=(-.15, -.55, -.75), escudo=(.17, -.62, 1.12), esc_yaw=-2, esc_cae=8, viento=2.4)
    A['paso_potente'] = secuencia([(0, inicio, PAREJO), (.44, R(**ancho, cadera=(0, .05, .01), inclina=-12, mira=-14, respira=4, puno=(-.74, -.10, 1.30), maza=(-.60, -.30, .72), mano=(-.4, -.6, -.6), escudo=(.70, -.14, 1.26), esc_yaw=48, viento=2), VAIVEN),
                                   (.74, R(**ancho, cadera=(0, .06, .02), inclina=-14, mira=-16, respira=5, puno=(-.76, -.08, 1.32), maza=(-.60, -.30, .72), mano=(-.4, -.6, -.6), escudo=(.72, -.12, 1.28), esc_yaw=50, viento=2.6), PAREJO), (.94, toro, ENTRA), (1.12, {**toro, 'cadera': (.02, -.14, -.29)}, PAREJO), (1.60, inicio, VAIVEN)])

    # ---------- Púas de obsidiana (mazo de Furia) ----------
    # Arriba. Un golpe de abajo arriba: las púas salen del suelo con la maza.
    toma = R(cadera=(-.03, .10, -.24), yaw=-14, torso=-32, inclina=16, cabeza=38, mira=-4, puno=(-.56, .28, .80), maza=(-.34, .55, -.76), mano=(-.15, -.7, -.6), escudo=(.34, -.44, 1.10), esc_yaw=10, viento=1.8)
    ensarta = R(**zancada_d, cadera=(.02, -.40, -.04), yaw=14, torso=28, inclina=0, cabeza=-26, mira=-10, puno=(-.14, -.86, 1.66), maza=(.14, -.50, .85), mano=(.05, -.85, -.45), codo_d=(-.9, .3, -.2), escudo=(.64, -.20, 1.12), esc_yaw=58, viento=2.6)
    A['empalar'] = secuencia([(0, inicio, PAREJO), (.50, toma, VAIVEN), (.74, {**toma, 'torso': -35, 'cadera': (-.03, .11, -.27)}, PAREJO), (.90, R(**zancada_d, cadera=(0, -.28, -.24), yaw=2, torso=6, inclina=18, cabeza=0, mira=-4, puno=(-.36, -.66, .72), maza=(.10, -.70, -.70), mano=(.05, -.55, -.70), escudo=(.52, -.32, 1.10), esc_yaw=36, viento=2.4), ENTRA),
                              (1.00, ensarta, PAREJO), (1.45, {**ensarta, 'cadera': (.02, -.39, -.06)}, SALE), (2.10, inicio, VAIVEN)])
    # Abajo. Se encoge como un erizo y se abre de golpe.
    ovillo = R(**ancho, cadera=(0, -.03, -.30), inclina=29, mira=12, torso=0, puno=(-.24, -.44, 1.0), maza=(.05, -.40, -.91), escudo=(.22, -.46, 1.0), esc_yaw=2)
    erizo = R(**ancho, cadera=(0, .02, -.08), inclina=-6, mira=-8, respira=4, puno=(-.82, -.20, 1.34), maza=(-.84, -.20, .50), mano=(-.4, -.5, -.7), escudo=(.80, -.14, 1.30), esc_yaw=60, viento=3)
    A['erizar'] = secuencia([(0, inicio, PAREJO), (.40, ovillo, VAIVEN), (.60, {**ovillo, 'cadera': (0, -.03, -.33), 'inclina': 32}, PAREJO), (.74, erizo, ENTRA), (1.20, {**erizo, 'cadera': (0, .02, -.10), 'inclina': -4}, SALE), (1.80, inicio, VAIVEN)])

    # ---------- Carbón y piedra (mazo de Furia) ----------
    # Arriba, tres gestos: un barrido, dos chispazos antes de barrer, y los hierros en alto que se abren hacia el frente.
    atras_b = R(cadera=(-.04, .06, -.14), torso=-32, inclina=10, cabeza=34, mira=-4, puno=(-.74, .06, 1.10), maza=(-.66, .62, -.42), mano=(-.4, -.7, -.5), escudo=(.36, -.40, 1.10), esc_yaw=4, viento=1.8)
    barrido = R(**zancada_d, cadera=(.01, -.26, -.18), yaw=6, torso=22, inclina=16, cabeza=-18, mira=-8, puno=(-.12, -.88, 1.14), maza=(.60, -.79, -.05), mano=(.3, -.2, -.9), codo_d=(-.9, .3, -.2), escudo=(.58, -.14, 1.10), esc_yaw=52, viento=2.6)
    A['carbon_debil'] = secuencia([(0, inicio, PAREJO), (.34, atras_b, VAIVEN), (.56, barrido, ENTRA), (.86, {**barrido, 'torso': 25}, SALE), (1.40, inicio, VAIVEN)])
    A['carbon'] = secuencia([(0, inicio, PAREJO), (.26, alza_chispa, VAIVEN), (.38, raspa, ENTRA), (.54, alza_chispa, SALE), (.66, raspa, ENTRA), (.90, atras_b, VAIVEN), (1.10, barrido, ENTRA), (1.45, {**barrido, 'torso': 25}, SALE), (2.05, inicio, VAIVEN)])
    choca = R(**ancho, cadera=(0, .04, .01), inclina=-10, mira=-14, torso=0, puno=(-.24, -.24, 1.90), maza=(.30, -.50, .80), mano=(.1, .70, .60), codo_d=(-.9, -.2, 0), escudo=(.34, -.32, 1.64), esc_yaw=2, esc_cae=-14, viento=2)
    descarga = R(**zancada_d, cadera=(0, -.30, -.24), inclina=30, torso=2, cabeza=0, mira=-14, puno=(-.46, -.86, 1.0), maza=(-.35, -.88, -.32), mano=(-.1, -.35, -.93), escudo=(.50, -.66, 1.02), esc_yaw=30, viento=3)
    A['carbon_potente'] = secuencia([(0, inicio, PAREJO), (.44, R(**ancho, cadera=(0, .04, -.03), inclina=-4, mira=-10, puno=(-.62, -.18, 1.66), maza=(-.30, -.50, .81), mano=(-.1, .70, .60), codo_d=(-.9, -.2, 0), escudo=(.66, -.24, 1.46), esc_yaw=32), VAIVEN),
                                     (.60, choca, ENTRA), (1.00, {**choca, 'inclina': -14, 'mira': -17}, PAREJO), (1.20, descarga, ENTRA), (1.70, {**descarga, 'cadera': (0, -.28, -.21)}, SALE), (2.50, inicio, VAIVEN)])
    # Abajo, tres gestos: empuja el humo con el escudo, clava la maza y lanza el lucero de abajo arriba.
    A['humo_debil'] = secuencia([(0, inicio, PAREJO), (.28, R(cadera=(0, .06, -.10), torso=16, inclina=6, cabeza=-14, escudo=(.36, -.26, 1.12), esc_yaw=16, puno=(-.52, -.10, 1.04), maza=(-.30, -.30, -.90)), VAIVEN),
                                 (.50, R(**zancada_i, cadera=(.02, -.24, -.13), torso=-20, inclina=13, cabeza=20, mira=-6, escudo=(.16, -.72, 1.18), esc_yaw=-2, esc_cae=4, puno=(-.54, .04, 1.02), maza=(-.40, .10, -.90), viento=2), ENTRA),
                                 (.84, R(**zancada_i, cadera=(.02, -.23, -.12), torso=-19, inclina=12, cabeza=19, mira=-6, escudo=(.16, -.70, 1.18), esc_yaw=-2, esc_cae=3, puno=(-.54, .04, 1.02), maza=(-.40, .10, -.90)), SALE), (1.35, inicio, VAIVEN)])
    A['humo'] = secuencia([(0, inicio, PAREJO), (.40, {**estaca, 'puno': (-.36, -.24, 1.74), 'inclina': -6}, VAIVEN), (.62, clava, ENTRA), (.98, {**clava, 'inclina': 20, 'mira': -4}, SALE), (1.12, {**clava, 'inclina': 26, 'mira': -8}, ENTRA), (1.75, inicio, VAIVEN)])
    A['humo_potente'] = secuencia([(0, inicio, PAREJO), (.46, carga_magma, VAIVEN), (.68, {**carga_magma, 'torso': -35}, PAREJO), (.84, barre, ENTRA), (.94, lanza, PAREJO), (1.14, alto, SALE), (1.40, pega, ENTRA), (1.75, {**pega, 'cadera': (0, -.26, -.14)}, SALE), (2.40, inicio, VAIVEN)])

    # ---------- Roca fundida (mazo de Furia) ----------
    # Arriba, tres gestos de herrero: un empujón con el lucero, dos martillazos y un salto con giro.
    A['roca_debil'] = secuencia([(0, inicio, PAREJO), (.32, R(**encoge), VAIVEN), (.50, alarga, ENTRA), (.76, alarga, PAREJO), (1.25, inicio, VAIVEN)])
    martillo = R(cadera=(-.02, .08, .02), torso=-26, inclina=-12, cabeza=28, mira=-6, puno=(-.36, .10, 1.92), maza=(.0, .80, .45), mano=(0, -.30, .95), codo_d=(-.8, -.5, .2), escudo=(.52, -.26, 1.18), esc_yaw=28)
    A['roca'] = secuencia([(0, inicio, PAREJO), (.28, {**martillo, 'puno': (-.40, -.02, 1.70), 'inclina': -6}, VAIVEN), (.44, {**pega, 'inclina': 18}, ENTRA), (.80, martillo, VAIVEN), (.98, {**pega, 'inclina': 30, 'cadera': (0, -.30, -.24), 'puno': (-.12, -.94, .98), 'viento': 2.8}, ENTRA), (1.36, {**pega, 'inclina': 27, 'cadera': (0, -.28, -.21), 'puno': (-.12, -.93, 1.02)}, SALE), (2.0, inicio, VAIVEN)])
    aire = dict(holgura=12, pie_i=((.22, .04, .40), 22, 22), pie_d=((-.22, .14, .48), 30, 20), viento=3)
    A['roca_potente'] = secuencia([(0, inicio, PAREJO), (.46, R(**ancho, cadera=(0, .02, -.30), inclina=24, torso=-24, cabeza=20, mira=-12, puno=(-.60, .16, .96), maza=(-.45, .60, -.66), escudo=(.38, -.40, 1.0), esc_yaw=12, viento=2), VAIVEN),
                                   (.70, R(**aire, cadera=(0, -.04, .22), gira=70, torso=-20, inclina=4, cabeza=10, puno=(-.74, -.10, 1.62), maza=(-.80, .10, .58), mano=(-.4, -.6, -.6), escudo=(.60, -.22, 1.52), esc_yaw=36), SALE),
                                   (.92, R(**aire, cadera=(0, -.04, .40), gira=230, torso=-24, inclina=-4, cabeza=14, puno=(-.50, .04, 2.12), maza=(-.20, .70, .66), mano=(0, -.40, .90), codo_d=(-.8, -.5, .2), escudo=(.60, -.22, 1.66), esc_yaw=40), PAREJO),
                                   (1.12, {**cae_todo, 'gira': 360}, ENTRA), (1.60, {**cae_todo, 'gira': 360, 'inclina': 32}, SALE), (2.50, {**inicio, 'gira': 360}, VAIVEN)])
    # Abajo. Golpea el escudo como un yunque, una vez por carta, y alza la maza al rojo.
    yunque = dict(cadera=(-.01, -.02, -.12), inclina=14, mira=6, escudo=(.16, -.46, 1.02), esc_yaw=2, esc_cae=-16)
    forja_a = R(**yunque, torso=-10, cabeza=6, puno=(-.44, -.24, 1.62), maza=(.10, -.60, .79), mano=(.1, .60, .60), codo_d=(-.9, -.1, 0))
    forja_b = R(**yunque, torso=6, cabeza=-4, puno=(-.30, -.52, 1.28), maza=(.66, -.68, -.12), mano=(.2, -.2, -.95), codo_d=(-.9, .3, -.2))
    A['fraguar'] = secuencia([(0, inicio, PAREJO), (.36, forja_a, VAIVEN), (.52, forja_b, ENTRA), (.76, forja_a, SALE), (.92, forja_b, ENTRA), (1.34, {**iza, 'escudo': (.50, -.24, 1.10), 'esc_yaw': 28}, SALE), (1.62, {**iza, 'escudo': (.50, -.24, 1.10), 'esc_yaw': 28, 'mira': -15}, PAREJO), (2.20, inicio, VAIVEN)])

    # ---------- Erupción (carta de Furia) ----------
    # Se comprime como la tapa de un volcán y estalla con los brazos al cielo.
    tapon = R(**ancho, cadera=(0, -.03, -.34), inclina=31, mira=14, torso=0, puno=(-.32, -.40, .92), maza=(-.10, -.30, -.95), escudo=(.32, -.42, .98), esc_yaw=8)
    estalla = R(**ancho, cadera=(0, .06, .05), inclina=-16, mira=-21, respira=5, puno=(-.70, -.04, 1.84), maza=(-.45, -.10, .88), mano=(-.1, -.9, -.1), codo_d=(-.9, -.2, .1), escudo=(.74, -.08, 1.64), esc_yaw=60, viento=4)
    A['erupcion'] = secuencia([(0, inicio, PAREJO), (.44, tapon, VAIVEN), (.62, {**tapon, 'inclina': 27, 'cadera': (0, -.03, -.30)}, VAIVEN), (.88, {**tapon, 'inclina': 35, 'cadera': (0, -.03, -.38)}, VAIVEN), (1.04, estalla, ENTRA), (1.75, {**estalla, 'mira': -23, 'viento': 3}, PAREJO), (2.60, inicio, VAIVEN)])

    # ---------- Desafío ----------
    arma = dict(cubierto, escudo=(.20, -.46, 1.14), cadera=(-.01, -.02, -.07), inclina=8, cabeza=2)
    alza = R(**arma, torso=-8, puno=(-.52, -.12, 1.26), maza=(-.12, -.78, .62), mano=(.25, -.45, -.65))
    toca = R(**arma, torso=4, puno=(-.40, -.24, 1.18), maza=(.68, -.50, .20), mano=(.25, -.25, -.90))
    reta = R(cadera=(-.01, .02, -.04), inclina=-9, mira=-13, cabeza=0, torso=2, escudo=(.56, -.20, 1.13), esc_yaw=38, puno=(-.60, -.14, 1.17), maza=(-.52, -.50, .69), mano=(-.55, -.40, -.60), codo_d=(-.9, .4, -.3))
    A['provocar'] = secuencia([(0, inicio, PAREJO), (.36, alza, VAIVEN), (.48, toca, ENTRA), (.66, alza, SALE), (.78, toca, ENTRA), (1.02, alza, SALE), (1.16, toca, ENTRA), (1.24, toca, PAREJO), (1.55, reta, SALE), (2.05, {**reta, 'mira': -15, 'inclina': -10}, PAREJO), (2.6, inicio, VAIVEN)])
    A['alentar'] = secuencia([(0, inicio, PAREJO), (.30, R(cadera=(-.02, .02, -.09), torso=-14, inclina=8, puno=(-.61, -.14, 1.12), maza=(.08, -.80, -.61)), VAIVEN),
                              (.68, R(cadera=(-.01, -.03, .0), torso=9, inclina=-7, mira=-12, cabeza=8, puno=(-.33, -.17, 1.98), maza=(.26, -.72, .69), mano=(.02, .55, .80), codo_d=(-.9, -.2, -.1), escudo=(.50, -.24, 1.08), esc_yaw=28), SALE),
                              (1.12, R(cadera=(-.01, -.03, .0), torso=10, inclina=-8, mira=-14, cabeza=22, puno=(-.32, -.17, 2.0), maza=(.15, -.70, .71), mano=(.02, .55, .80), codo_d=(-.9, -.2, -.1), escudo=(.51, -.24, 1.09), esc_yaw=30), PAREJO),
                              (1.40, R(cadera=(0, -.10, -.06), torso=22, inclina=7, mira=-4, cabeza=-12, puno=(-.24, -.55, 1.50), maza=(-.08, -.96, -.50), mano=(.05, -.25, -.95), codo_d=(-.9, .3, -.2), escudo=(.48, -.22, 1.05), esc_yaw=30), VAIVEN),
                              (1.70, R(cadera=(0, -.10, -.06), torso=22, inclina=7, mira=-4, cabeza=-12, puno=(-.24, -.56, 1.50), maza=(-.08, -.96, -.50), mano=(.05, -.25, -.95), codo_d=(-.9, .3, -.2), escudo=(.48, -.22, 1.05), esc_yaw=30), PAREJO), (2.2, inicio, VAIVEN)])

    # ---------- Pie firme ----------
    plantado = R(**ancho, cadera=(.0, .0, -.155), inclina=12, torso=-9, cabeza=8, mira=-7, escudo=(.15, -.50, .915), esc_yaw=2, esc_cae=2, puno=(-.52, .06, .98), maza=(-.30, -.52, -.80), mano=(-.1, .1, -1), viento=.8)
    A['plantarse'] = secuencia([(0, inicio, PAREJO), (.42, R(**ancho, cadera=(0, .05, -.02), inclina=-4, torso=-5, mira=-4, escudo=(.20, -.44, 1.36), esc_yaw=4, esc_cae=-9, puno=(-.50, .04, 1.0), maza=(-.30, -.55, -.78)), VAIVEN),
                                (.58, {**plantado, 'cadera': (0, -.02, -.20), 'inclina': 16}, ENTRA), (.95, plantado, SALE), (1.0, plantado, PAREJO)])

    def firme(k):
        s = math.sin(k * TAU)
        return {**plantado, 't': k, 'respira': 1.4 * s, 'cabeza': 8 + 7 * math.sin(k * TAU + 1.2), 'puno': (-.52, .06, .98 + .008 * s)}
    A['firme'] = (firme, 3.0)
    tapa = dict(zancada_i, cadera=(.02, -.27, -.17), yaw=-10, torso=-20, inclina=15, cabeza=24, mira=-5, puno=(-.50, .02, 1.02), maza=(-.40, .25, -.88), mano=(-.2, -.3, -.9))
    A['interponer'] = secuencia([(0, inicio, PAREJO), (.18, R(cadera=(-.02, .02, -.12), torso=10, inclina=14, escudo=(.40, -.30, 1.02), esc_yaw=14), SALE),
                                 (.46, R(**tapa, escudo=(.16, -.70, 1.27), esc_yaw=-4, esc_cae=6), VAIVEN), (.60, R(**tapa, escudo=(.16, -.70, 1.27), esc_yaw=-4, esc_cae=6), PAREJO),
                                 (.68, R(**{**tapa, 'cadera': (.02, -.17, -.20), 'inclina': 5}, escudo=(.16, -.53, 1.20), esc_yaw=-4, esc_cae=-9), SALE), (.95, R(**tapa, escudo=(.16, -.67, 1.24), esc_yaw=-4, esc_cae=3), VAIVEN), (1.55, inicio, VAIVEN)])

    # ---------- Fila de bronce ----------
    eleva = dict(cadera=(-.01, .0, .0), inclina=-8, mira=-10, torso=-4, cabeza=4, puno=(-.52, -.06, 1.06), maza=(-.62, -.40, -.62), mano=(-.45, -.1, -.8))
    voces(A, 'fila', [(0, inicio, PAREJO), (.30, R(cadera=(0, .0, -.10), inclina=12, mira=6, escudo=(.26, -.40, .98), esc_yaw=6), VAIVEN),
                           (.95, R(**eleva, escudo=(.20, -.36, 1.66), esc_yaw=2, esc_cae=-16), VAIVEN), (1.45, R(**{**eleva, 'mira': -12}, escudo=(.20, -.36, 1.69), esc_yaw=2, esc_cae=-17), PAREJO),
                           (1.62, R(**zancada_i, cadera=(.01, -.24, -.17), inclina=14, torso=-14, cabeza=14, mira=-6, puno=(-.52, .04, 1.0), maza=(-.42, .10, -.90), escudo=(.15, -.66, 1.17), esc_yaw=0, esc_cae=5), ENTRA),
                           (2.0, R(**zancada_i, cadera=(.01, -.23, -.16), inclina=13, torso=-14, cabeza=14, mira=-6, puno=(-.52, .04, 1.0), maza=(-.42, .10, -.90), escudo=(.15, -.64, 1.16), esc_yaw=0, esc_cae=4), SALE), (2.6, inicio, VAIVEN)], 2, base, .6)

    def relevo(k):
        """Pasos cortos de lado, con el brazo derecho abierto para llevar al compañero detrás del escudo."""
        abre = suave(0, .3, k) * suave(1, .75, k)
        q = pasos(k * 2 % 1, 1.0, .56, .10, -.075)
        return {**entre(inicio, R(torso=-26, yaw=-8, cabeza=30, inclina=9, puno=(-.72, -.02, 1.18), maza=(-.35, .30, -.88), mano=(-.85, -.1, -.40), escudo=(.24, -.54, 1.16), esc_yaw=-6), abre), **q}
    A['relevo'] = (relevo, 1.3)

    # ---------- Embestida ----------
    A['embestida'] = secuencia([(0, inicio, PAREJO), (.36, R(cadera=(0, .09, -.17), yaw=8, torso=24, inclina=17, cabeza=-22, mira=-8, escudo=(.36, -.20, 1.12), esc_yaw=20, puno=(-.42, -.30, 1.02), maza=(-.30, -.60, -.70), pie_d=((-.19, .10, .105), 0, 18), pie_i=((.21, .02, .105), 0, 18)), VAIVEN),
                                (.52, R(**zancada_i, cadera=(.03, -.37, -.15), yaw=-14, torso=-28, inclina=22, cabeza=36, mira=-8, escudo=(.14, -.92, 1.26), esc_yaw=-8, esc_cae=9, puno=(-.50, .12, .98), maza=(-.40, .50, -.75), mano=(-.2, -.4, -.8), viento=2), ENTRA),
                                (.80, R(**zancada_i, cadera=(.03, -.36, -.16), yaw=-14, torso=-28, inclina=22, cabeza=36, mira=-8, escudo=(.14, -.90, 1.25), esc_yaw=-8, esc_cae=7, puno=(-.50, .10, .98), maza=(-.40, .40, -.80), mano=(-.2, -.4, -.8)), SALE), (1.4, inicio, VAIVEN)])

    def cargar(k):
        a = k * TAU
        return {**R(yaw=9 * math.cos(a), torso=-10 - 9 * math.cos(a), inclina=27, ladea=2.5 * math.sin(a), cabeza=10, mira=-22, escudo=(.17, -.57 + .02 * math.cos(2 * a), 1.17 + .025 * math.cos(2 * a)), esc_yaw=-2, esc_cae=10,
                    puno=(-.50, .16 - .10 * math.cos(a), 1.0), maza=(-.35, .72, -.55), mano=(-.15, -.55, -.75), viento=2.4, arrastre=34), **pasos(k, 2.2, .40, .20, -.10)}
    A['cargar'] = (cargar, .66)

    # ---------- Muro de brasas ----------
    yesca = dict(cadera=(-.01, -.01, -.08), inclina=8, escudo=(.24, -.40, 1.12), esc_yaw=8, esc_cae=-4)
    arde = R(**ancho, cadera=(0, -.02, -.12), inclina=9, torso=-8, cabeza=8, mira=-6, escudo=(.15, -.52, 1.17), esc_yaw=1, esc_cae=1, puno=(-.50, -.08, 1.04), maza=(-.45, -.50, -.74), mano=(-.2, .1, -1))
    voces(A, 'brasas', [(0, inicio, PAREJO), (.44, R(**yesca, torso=16, cabeza=-10, puno=(-.19, -.60, 1.50), maza=(.72, -.42, .55), mano=(.45, -.60, -.35), codo_d=(-.9, .1, .1)), VAIVEN), (.56, R(**yesca, torso=17, cabeza=-10, puno=(-.18, -.61, 1.50), maza=(.72, -.42, .55), mano=(.45, -.60, -.35), codo_d=(-.9, .1, .1)), PAREJO),
                             (.74, R(**yesca, torso=-4, cabeza=6, puno=(-.42, -.52, 1.02), maza=(.62, -.76, -.10), mano=(.1, -.25, -.95), codo_d=(-.9, .3, -.2)), ENTRA), (.90, R(**yesca, torso=-14, cabeza=8, puno=(-.64, -.24, .98), maza=(-.35, -.84, -.35), mano=(-.4, .0, -.9)), SALE),
                             (1.18, arde, VAIVEN), (2.05, {**arde, 'respira': 1.5}, PAREJO), (2.6, inicio, VAIVEN)], 1, base, .8)
    apoya = dict(hincado, inclina=20, cabeza=2, mira=10, torso=8, escudo=(.42, -.24, .915), esc_yaw=18, esc_cae=0)
    A['absorber'] = secuencia([(0, inicio, PAREJO), (.50, R(**apoya, puno=(-.32, -.46, .78), maza=(.06, -.30, -.95), mano=(.1, -.90, -.35)), VAIVEN), (.58, R(**{**apoya, 'inclina': 22}, puno=(-.32, -.47, .74), maza=(.06, -.28, -.96), mano=(.1, -.90, -.35)), ENTRA),
                               (1.25, R(**{**apoya, 'inclina': 16, 'mira': 2}, puno=(-.32, -.46, .75), maza=(.06, -.28, -.96), mano=(.1, -.90, -.35), respira=2), VAIVEN),
                               (1.75, R(cadera=(-.01, 0, -.02), inclina=-7, mira=-11, torso=2, cabeza=0, respira=3, escudo=(.50, -.24, 1.07), esc_yaw=26, puno=(-.54, -.08, 1.02), maza=(-.40, -.40, -.80)), VAIVEN), (2.3, inicio, VAIVEN)])

    # ---------- Remolino ----------
    vuela = dict(cadera=(0, 0, -.13), inclina=9, torso=16, ladea=-3, cabeza=-14, mira=-3, puno=(-.70, -.32, 1.24), maza=(-.23, -.94, -.31), mano=(-.45, .72, -.40), codo_d=(-.5, .7, -.4), escudo=(.52, -.16, 1.10), esc_yaw=44, viento=2.6, arrastre=22)
    gira = lambda g, s=0, **k: R(**{**vuela, **k}, gira=g, pie_i=((.23, .06 - s, .105), 0, 20), pie_d=((-.23, -.06 + s, .105), 0, 14))
    voces(A, 'remolino', [(0, inicio, PAREJO), (.50, gira(-52, torso=-30, cabeza=34, cadera=(0, .02, -.19), puno=(-.52, .18, 1.08), maza=(.22, .23, -.30), mano=(-.55, -.45, -.65), codo_d=(-.8, .3, -.5)), VAIVEN),
                               (.72, gira(60, .16), ENTRA), (.90, gira(180, -.16), PAREJO), (1.08, gira(300, .16), PAREJO), (1.34, gira(384, 0, cadera=(0, -.02, -.17), torso=24), SALE), (1.62, gira(384, 0, cadera=(0, -.02, -.16), torso=22), PAREJO), (2.2, {**inicio, 'gira': 360}, VAIVEN)], 1, base, .7, pies=True)

    def atravesar(k):
        a = k * TAU
        s = math.sin(a)
        return {**R(yaw=12 * math.cos(a), torso=-24 * math.cos(a), inclina=21, ladea=5 * s, cabeza=12 * math.cos(a), mira=-15, escudo=(.32 - .10 * math.cos(a), -.42 - .15 * max(0, math.cos(a)), 1.13 + .05 * s), esc_yaw=22 - 16 * math.cos(a), esc_cae=-2,
                    puno=(-.42, -.30 + .20 * math.cos(a), 1.16), maza=(-.12, -.52, .84), mano=(.1, -.85, -.35), codo_d=(-.95, .2, -.2), viento=1.8, arrastre=22), **pasos(k, 1.5, .54, .14, -.115)}
    A['atravesar'] = (atravesar, .8)

    # ---------- Última campanada ----------
    alto = R(cadera=(-.02, .10, .015), yaw=-14, torso=-26, inclina=-14, ladea=-3, cabeza=32, mira=-4, puno=(-.30, .16, 1.98), maza=(.10, .86, .28), mano=(.0, -.30, .95), codo_d=(-.8, -.5, .2), escudo=(.56, -.26, 1.22), esc_yaw=34, pie_i=((.215, .15, .125), 12, 26))
    cae = R(**zancada_d, cadera=(.02, -.42, -.25), yaw=12, torso=30, inclina=38, cabeza=-26, mira=-16, puno=(-.06, -.98, .98), maza=(-.06, -.96, -.36), mano=(.1, -.35, -.93), codo_d=(-.9, .3, 0), escudo=(.52, -.34, 1.02), esc_yaw=40, viento=2)
    A['campanada'] = secuencia([(0, inicio, PAREJO), (.36, R(cadera=(-.02, .02, -.10), torso=-16, inclina=9, cabeza=18, puno=(-.68, -.03, 1.14), maza=(-.49, .32, -.45), mano=(-.35, -.35, -.85)), VAIVEN), (1.02, alto, VAIVEN), (1.20, {**alto, 'inclina': -16}, PAREJO),
                                (1.31, R(**zancada_d, cadera=(.0, -.22, -.12), yaw=0, torso=4, inclina=12, cabeza=2, mira=-8, puno=(-.24, -.52, 1.86), maza=(.05, -.42, .90), mano=(.05, -.88, .30), codo_d=(-.9, .1, .1), escudo=(.55, -.30, 1.12), esc_yaw=38, viento=2), ENTRA),
                                (1.40, cae, PAREJO), (1.95, {**cae, 'cadera': (.02, -.41, -.265)}, SALE), (2.7, inicio, VAIVEN)])
    agacha = dict(hincado, inclina=30, cabeza=0, mira=8, escudo=(.46, -.16, .915), esc_yaw=36, esc_cae=0)
    A['levantar'] = secuencia([(0, inicio, PAREJO), (.60, R(**agacha, torso=18, puno=(-.20, -.68, .62), maza=(-.88, .10, -.42), mano=(.1, -.80, -.58)), VAIVEN), (.90, R(**{**agacha, 'inclina': 32}, torso=20, puno=(-.19, -.70, .60), maza=(-.88, .10, -.42), mano=(.1, -.80, -.58)), PAREJO),
                               (1.70, R(cadera=(-.01, .03, -.05), inclina=-3, torso=12, cabeza=-8, mira=0, puno=(-.25, -.56, 1.24), maza=(-.86, .02, -.48), mano=(.1, -.92, -.34), escudo=(.47, -.24, 1.05), esc_yaw=26), VAIVEN), (1.95, R(cadera=(-.01, .03, -.04), inclina=-2, torso=11, cabeza=-8, mira=0, puno=(-.25, -.55, 1.25), maza=(-.86, .02, -.48), mano=(.1, -.92, -.34), escudo=(.47, -.24, 1.05), esc_yaw=26), PAREJO), (2.5, inicio, VAIVEN)])

    # ---------- Golpe devuelto ----------
    resiste = R(**ancho, cadera=(0, -.05, -.14), inclina=12, torso=-10, cabeza=9, mira=-7, escudo=(.15, -.56, 1.15), esc_yaw=1, esc_cae=3, puno=(-.50, .04, 1.0), maza=(-.35, -.35, -.87))
    hunde = R(**ancho, cadera=(0, .06, -.18), inclina=3, torso=-13, cabeza=11, mira=-5, escudo=(.15, -.41, 1.09), esc_yaw=1, esc_cae=-8, puno=(-.50, .08, .98), maza=(-.35, -.30, -.89))
    sube = R(**zancada_d, cadera=(.02, -.40, -.06), yaw=14, torso=26, inclina=3, cabeza=-24, mira=-6, puno=(-.15, -.90, 1.58), maza=(.12, -.62, .77), mano=(.05, -.80, -.55), codo_d=(-.9, .3, -.2), escudo=(.62, -.24, 1.12), esc_yaw=56, viento=2.2)
    A['devolver'] = secuencia([(0, inicio, PAREJO), (.30, resiste, VAIVEN), (.42, resiste, PAREJO), (.50, hunde, SALE), (.72, resiste, VAIVEN), (.80, hunde, SALE), (1.05, R(cadera=(-.02, .08, -.22), yaw=-14, torso=-30, inclina=14, cabeza=36, mira=-4, escudo=(.34, -.42, 1.10), esc_yaw=14, puno=(-.52, .26, .80), maza=(-.30, .55, -.78), mano=(-.15, -.70, -.60)), VAIVEN),
                               (1.18, R(**zancada_d, cadera=(.0, -.28, -.20), yaw=2, torso=6, inclina=14, cabeza=0, mira=-4, escudo=(.52, -.32, 1.12), esc_yaw=36, puno=(-.36, -.62, .84), maza=(.25, -.74, -.67), mano=(.05, -.55, -.70), viento=2), ENTRA),
                               (1.28, sube, PAREJO), (1.62, {**sube, 'cadera': (.02, -.39, -.07)}, SALE), (2.3, inicio, VAIVEN)])
    guarda = R(**ancho, cadera=(0, -.02, -.13), inclina=11, torso=-10, cabeza=9, mira=-8, **cubierto, puno=(-.48, -.18, 1.36), maza=(.10, .30, -.95), mano=(.1, -.92, -.30), codo_d=(-.95, .3, -.1))
    A['guardia'] = secuencia([(0, inicio, PAREJO), (.34, guarda, SALE), (1.15, {**guarda, 'respira': 1.6}, PAREJO), (1.65, inicio, VAIVEN)])
    return A
