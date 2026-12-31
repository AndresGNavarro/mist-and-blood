"""Las posturas y animaciones de El Surcador. Mira hacia -Y.
manoA y manoB son sus dos pares de patas delanteras: dónde clava las garras, cuánto inclina la mano y cuánto cierra los dedos. posa = 1 deja los colmillos apoyados en el suelo; hunde es a qué altura."""
import math
from comun import TAU, mezcla, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, secuencia

PASO, CICLO = .80, 1.16  # metros y segundos por ciclo de caminar
RITMO = PASO / CICLO  # metros por segundo a velocidad normal: así lo espera src/mundo/heroe.ts
PISO = .13
A, B, C = (.40, -.70), (.37, -.23), (.235, 1.10)  # dónde apoya cada par

BASE = dict(t=0.0, cuerpo=(0, 0, 0), yaw=0.0, inclina=0.0, ladea=0.0, gira=0.0, arquea=0.0, respira=0.0, cuello=0.0, nuca=0.0, cabeza=0.0, mira=0.0, tuerce=0.0, boca=0.0, posa=1.0, hunde=.004,
            tienta=2.0, pulso=6, tiende=0.0, mece=5.0, vaiven=1, cola=0.0, alza=0.0, ondea=1.5, arrastra=0.0,
            manoA_i=((*A, 0), 0.0, 0.0), manoA_d=((-A[0], A[1], 0), 0.0, 0.0), manoB_i=((*B, 0), 0.0, 0.0), manoB_d=((-B[0], B[1], 0), 0.0, 0.0), pie_i=((*C, PISO), 0.0, 0.0), pie_d=((-C[0], C[1], PISO), 0.0, 0.0))
# Rastreando, como en la lámina: una mano adelantada y las patas de atrás a destiempo
ACECHA = {**BASE, 'cuerpo': (.0, 0, -.02), 'yaw': 2.0, 'ladea': -1.5, 'manoA_i': ((.41, -.64, 0), 0.0, 0.0), 'manoA_d': ((-.40, -.80, 0), 0.0, 0.0), 'manoB_i': ((.38, -.12, 0), 0.0, 0.0), 'manoB_d': ((-.38, -.30, 0), 0.0, 0.0), 'pie_i': ((.25, 1.24, PISO), 0.0, 8.0), 'pie_d': ((-.24, .88, PISO), 0.0, -8.0)}


# La cornada, en el momento en que llega: alza los colmillos de abajo arriba y despega las manos de adelante
ALZA = {**ACECHA, 'cuerpo': (0, -.34, .05), 'yaw': 0.0, 'inclina': -8.0, 'ladea': 0.0, 'arquea': -4.0, 'cuello': -8.0, 'nuca': -7.0, 'cabeza': -8.0, 'tuerce': 9.0, 'boca': 20.0, 'posa': 0.0, 'tienta': 8.0, 'tiende': -20.0, 'cola': -8.0, 'alza': -14.0, 'arrastra': 14.0,
        'manoA_i': ((.46, -1.12, .52), -12.0, 24.0), 'manoA_d': ((-.45, -.92, .30), -4.0, 38.0), 'manoB_i': ((.40, -.34, 0), 0.0, 0.0), 'manoB_d': ((-.40, -.46, 0), 0.0, 0.0)}


def animaciones():
    R = lambda **k: {**ACECHA, **k}

    def reposo(k):
        s, s2 = math.sin(k * TAU), math.sin(k * TAU - 1.0)
        barre = 8 * math.sin(k * TAU - .4)  # pasa la cabeza de un lado a otro, tentando el suelo
        return R(t=k, respira=1.6 * math.sin(k * TAU * 2), cuerpo=(.010 * s2, 0, -.02 + .007 * math.sin(k * TAU * 2 - .5)), mira=barre, tuerce=-2.0 * s, ladea=-1.5 + .7 * s2, tienta=3.0, pulso=9, mece=8.0)

    def mano(f, s, x, y):
        """Un paso de mano: clava las garras, se deja pasar por encima, las arranca cerradas y las lleva al frente."""
        f %= 1.0
        apoya = .60
        largo = PASO * apoya
        if f < apoya:
            q = f / apoya
            return ((s * x, y - largo * .5 + largo * q, 0), mezcla(-9, 17, q), 14 * suave(.80, 1, q))
        q = (f - apoya) / (1 - apoya)
        e, sube = VAIVEN(q), math.sin(math.pi * q ** .8)
        return ((s * (x + .05 * sube), y + largo * .5 - largo * e, .21 * sube), mezcla(17, -9, e) + 10 * sube, mezcla(14, 0, q) + 34 * sube)

    def pata(f, s):
        f %= 1.0
        apoya = .60
        largo = PASO * apoya
        if f < apoya:
            q = f / apoya
            talon = suave(.70, 1, q)
            return ((s * C[0], C[1] - largo * .5 + largo * q, PISO + .08 * talon), 34 * talon, mezcla(-12, 14, q) + 8 * talon)
        q = (f - apoya) / (1 - apoya)
        e, sube = VAIVEN(q), math.sin(math.pi * q ** .85)
        return ((s * C[0], C[1] + largo * .5 - largo * e, PISO + .08 * (1 - q) ** 3 + .15 * sube), mezcla(34, 0, suave(0, .8, q)) + 10 * sube, mezcla(22, -12, q) + 12 * sube)

    def caminar(k):
        a = k * TAU
        co, si, dos = math.cos(a), math.sin(a), math.cos(2 * a + .5)
        yaw, gira = 2.4 * co, 2.6 * co
        return R(t=k, manoA_i=mano(k, 1, *A), manoA_d=mano(k + .5, -1, *A), manoB_i=mano(k + .52, 1, *B), manoB_d=mano(k + .02, -1, *B), pie_i=pata(k + .10, 1), pie_d=pata(k + .60, -1), cuerpo=(.022 * si, 0, -.045 + .016 * dos), yaw=yaw, gira=gira, ladea=-3.0 * si, arquea=1.6 * dos,
                 mira=-(yaw + gira) - 3.63 * si - 3.07 * co,  # así las puntas van derechas, como dos ruedas
                 tuerce=2.0 * si, hunde=-.012, cuello=1.5 * dos, tienta=5.0, pulso=3, tiende=14.0, mece=11.0, ondea=4.0, arrastra=-7.0)

    # ---------- Rastrear: se detiene, tienta el suelo de lado a lado y se queda tieso al sentir un paso ----------
    P = dict(pulso=22)
    baja = R(**P, cuerpo=(0, -.05, -.115), inclina=3.0, arquea=2.0, cuello=3.0, ladea=0, yaw=0, tienta=7.0, tiende=16.0, mece=3.0)
    lado = lambda g: {**baja, 'mira': g, 'tuerce': -g * .25, 'yaw': g * .15}
    tieso = {**baja, 'cuerpo': (0, .02, -.03), 'inclina': -3.0, 'mira': -9.0, 'yaw': -2.0, 'cuello': -6.0, 'nuca': -4.0, 'cabeza': -7.0, 'tuerce': 7.0, 'posa': 0.0, 'tienta': 1.0, 'tiende': 10.0, 'alza': -13.0, 'mece': 0.0, 'arquea': -3.0, 'manoA_d': ((-.42, -.86, .19), 4.0, 40.0)}
    rastrear = [(0, R(**P), PAREJO), (.60, baja, VAIVEN), (1.15, lado(-17.0), VAIVEN), (1.95, lado(17.0), VAIVEN), (2.45, lado(3.0), VAIVEN), (2.62, tieso, SALE), (3.60, {**tieso, 'mira': -11.0}, PAREJO), (4.60, R(**P), VAIVEN)]

    # ---------- Cornada: se encoge, mete los colmillos por abajo y los alza de golpe ----------
    encoge = R(cuerpo=(0, .24, -.13), yaw=0, ladea=0, inclina=5.0, arquea=5.0, cuello=7.0, nuca=4.0, posa=1.0, hunde=.03, tienta=5.0, tiende=34.0, alza=-6.0, mece=2.0, pie_i=((.25, 1.20, PISO), 0.0, 8.0), pie_d=((-.25, 1.02, PISO), 0.0, 0.0))
    mete = {**encoge, 'cuerpo': (0, -.20, -.12), 'arquea': -1.0, 'cuello': 2.0, 'nuca': 0.0, 'tiende': 44.0, 'arrastra': -14.0, 'manoA_i': ((.44, -.98, .16), 0.0, 20.0)}
    pasa = {**ALZA, 'cuerpo': (0, -.36, .07), 'cabeza': -16.0, 'nuca': -10.0, 'tuerce': 14.0, 'boca': 26.0}
    cae = R(cuerpo=(0, -.16, -.07), yaw=0, ladea=0, arquea=1.0, cuello=-3.0, cabeza=-6.0, posa=.35, boca=6.0, manoA_i=((.42, -.84, 0), 0.0, 0.0), manoA_d=((-.42, -.86, 0), 0.0, 0.0))
    golpe = [(0, R(), PAREJO), (.36, encoge, VAIVEN), (.62, {**encoge, 'cuerpo': (0, .27, -.15)}, PAREJO), (.80, mete, ENTRA), (.92, ALZA, PAREJO), (1.02, pasa, SALE), (1.22, {**pasa, 'cabeza': -14.0}, PAREJO), (1.62, cae, VAIVEN), (2.30, R(), VAIVEN)]
    return {'reposo': (reposo, 5.0), 'caminar': (caminar, CICLO), 'rastrear': secuencia(rastrear), 'golpe': secuencia(golpe)}
