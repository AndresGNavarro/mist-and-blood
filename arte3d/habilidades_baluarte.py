"""Las animaciones de las cartas del Baluarte. Cada una es una lista de posturas: el segundo en que llega, los cambios sobre el reposo y cómo llega.
Mira hacia -Y y su izquierda, la del escudo, es +X. La maza cuelga de la mano derecha, a escuadra con el antebrazo.
Los momentos en que golpea o recita también los usa src/mundo/habilidades.ts: si cambias uno aquí, cámbialo allá."""
import math
from comun import TAU, mezcla, suave

ENTRA = lambda t: t * t
SALE = lambda t: 1 - (1 - t) ** 3
VAIVEN = lambda t: t * t * (3 - 2 * t)
PAREJO = lambda t: t
NORMALES = dict(yaw=0, torso=0, inclina=0, ladea=0, cabeza=0, mira=0, respira=0, gira=0, arrastre=0, holgura=0, viento=1.2, codo_d=(-.75, .6, -.3), esc_yaw=0, esc_cae=0, esc_ladea=0)


def entre(A, B, t):
    """Postura intermedia. El pie que cambia de lugar se levanta en el camino."""
    q = {}
    for c in A:
        a, b = A[c], B[c]
        if c.startswith('pie_'):
            (pa, ga, oa), (pb, gb, ob) = a, b
            lejos = math.dist(pa[:2], pb[:2])
            p = [mezcla(x, y, t) for x, y in zip(pa, pb)]
            p[2] += min(.13, lejos * .4) * math.sin(math.pi * t)
            q[c] = (tuple(p), mezcla(ga, gb, t), mezcla(oa, ob, t))
        elif isinstance(a, tuple):
            q[c] = tuple(mezcla(x, y, t) for x, y in zip(a, b))
        else:
            q[c] = mezcla(a, b, t)
    return q


def habilidades(reposo):
    base = {**NORMALES, **reposo}
    R = lambda **k: {**base, **k}

    def secuencia(posturas):
        dura = posturas[-1][0]

        def fn(k):
            s = k * dura
            i = min(len(posturas) - 2, max(j for j, p in enumerate(posturas) if p[0] <= s + 1e-6))
            a, b = posturas[i], posturas[i + 1]
            return {**entre(a[1], b[1], b[2]((s - a[0]) / (b[0] - a[0]))), 't': k}
        return fn, dura

    def pasos(k, zancada, contacto, alto, sube, abre=.125):
        """Piernas de quien corre o avanza agachado. `contacto` es la parte del ciclo con el pie en el suelo."""
        def pie(f, s):
            f %= 1.0
            largo = zancada * contacto
            if f < contacto:
                q = f / contacto
                talon = suave(.55, 1, q)
                return ((s * abre, -largo * .5 + largo * q, .105 + .10 * talon), -16 * suave(.2, 0, q) + 46 * talon, 7)
            q = (f - contacto) / (1 - contacto)
            e = VAIVEN(q)
            return ((s * abre, largo * .5 - largo * e, .105 + .10 * (1 - q) ** 2 + alto * math.sin(math.pi * q)), 46 * (1 - suave(0, .6, q)) - 16 * suave(.6, 1, q), 7)
        a = k * TAU
        return dict(t=k, pie_i=pie(k, 1), pie_d=pie(k + .5, -1), cadera=(.016 * math.cos(a), -.03, sube + .026 * math.cos(2 * a + .9)))

    # ---------- posturas que se repiten ----------
    inicio = R()
    cubierto = dict(escudo=(.17, -.47, 1.12), esc_yaw=3, esc_cae=-3)
    hincado = dict(cadera=(0, -.04, -.43), pie_i=((.19, -.30, .105), 0, 14), pie_d=((-.17, .36, .165), 58, 6))
    zancada_d = dict(holgura=12, pie_d=((-.17, -.62, .105), 0, 8), pie_i=((.21, .10, .150), 26, 24))  # la derecha, la de la maza, adelante
    zancada_i = dict(pie_i=((.17, -.62, .105), 0, 8), pie_d=((-.21, .12, .150), 26, 22))
    A = {}

    # ---------- Desafío ----------
    arma = dict(cubierto, escudo=(.20, -.46, 1.14), cadera=(-.01, -.02, -.07), inclina=8, cabeza=2)
    alza = R(**arma, torso=-8, puno=(-.52, -.12, 1.26), maza=(-.12, -.78, .62), mano=(.25, -.45, -.65))
    toca = R(**arma, torso=4, puno=(-.40, -.24, 1.18), maza=(.68, -.50, .20), mano=(.25, -.25, -.90))
    reta = R(cadera=(-.01, .02, -.04), inclina=-9, mira=-13, cabeza=0, torso=2, escudo=(.56, -.20, 1.13), esc_yaw=38, puno=(-.60, -.14, 1.17), maza=(-.52, -.50, .69), mano=(-.55, -.40, -.60), codo_d=(-.9, .4, -.3))
    A['provocar'] = secuencia([(0, inicio, PAREJO), (.36, alza, VAIVEN), (.48, toca, ENTRA), (.66, alza, SALE), (.78, toca, ENTRA), (1.02, alza, SALE), (1.16, toca, ENTRA), (1.24, toca, PAREJO), (1.55, reta, SALE), (2.05, {**reta, 'mira': -15, 'inclina': -10}, PAREJO), (2.6, inicio, VAIVEN)])
    A['alentar'] = secuencia([(0, inicio, PAREJO), (.30, R(cadera=(-.02, .02, -.09), torso=-14, inclina=8, puno=(-.46, .06, .98), maza=(-.30, -.50, -.80)), VAIVEN),
                              (.68, R(cadera=(-.01, -.03, .0), torso=9, inclina=-7, mira=-12, cabeza=8, puno=(-.33, -.17, 1.98), maza=(-.06, -.72, .69), mano=(.02, .55, .80), codo_d=(-.9, -.2, -.1), escudo=(.50, -.24, 1.08), esc_yaw=28), SALE),
                              (1.12, R(cadera=(-.01, -.03, .0), torso=10, inclina=-8, mira=-14, cabeza=22, puno=(-.32, -.17, 2.0), maza=(-.02, -.70, .71), mano=(.02, .55, .80), codo_d=(-.9, -.2, -.1), escudo=(.51, -.24, 1.09), esc_yaw=30), PAREJO),
                              (1.40, R(cadera=(0, -.10, -.06), torso=22, inclina=7, mira=-4, cabeza=-12, puno=(-.24, -.55, 1.50), maza=(.04, -.97, .16), mano=(.05, -.25, -.95), codo_d=(-.9, .3, -.2), escudo=(.48, -.22, 1.05), esc_yaw=30), VAIVEN),
                              (1.70, R(cadera=(0, -.10, -.06), torso=22, inclina=7, mira=-4, cabeza=-12, puno=(-.24, -.56, 1.50), maza=(.04, -.97, .16), mano=(.05, -.25, -.95), codo_d=(-.9, .3, -.2), escudo=(.48, -.22, 1.05), esc_yaw=30), PAREJO), (2.2, inicio, VAIVEN)])

    # ---------- Pie firme ----------
    ancho = dict(holgura=11, pie_i=((.27, -.18, .105), 0, 22), pie_d=((-.27, .16, .105), 0, 26))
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
    A['fila'] = secuencia([(0, inicio, PAREJO), (.30, R(cadera=(0, .0, -.10), inclina=12, mira=6, escudo=(.26, -.40, .98), esc_yaw=6), VAIVEN),
                           (.95, R(**eleva, escudo=(.20, -.36, 1.66), esc_yaw=2, esc_cae=-16), VAIVEN), (1.45, R(**{**eleva, 'mira': -12}, escudo=(.20, -.36, 1.69), esc_yaw=2, esc_cae=-17), PAREJO),
                           (1.62, R(**zancada_i, cadera=(.01, -.24, -.17), inclina=14, torso=-14, cabeza=14, mira=-6, puno=(-.52, .04, 1.0), maza=(-.42, .10, -.90), escudo=(.15, -.66, 1.17), esc_yaw=0, esc_cae=5), ENTRA),
                           (2.0, R(**zancada_i, cadera=(.01, -.23, -.16), inclina=13, torso=-14, cabeza=14, mira=-6, puno=(-.52, .04, 1.0), maza=(-.42, .10, -.90), escudo=(.15, -.64, 1.16), esc_yaw=0, esc_cae=4), SALE), (2.6, inicio, VAIVEN)])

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
    A['brasas'] = secuencia([(0, inicio, PAREJO), (.44, R(**yesca, torso=16, cabeza=-10, puno=(-.19, -.60, 1.50), maza=(.72, -.42, .55), mano=(.45, -.60, -.35), codo_d=(-.9, .1, .1)), VAIVEN), (.56, R(**yesca, torso=17, cabeza=-10, puno=(-.18, -.61, 1.50), maza=(.72, -.42, .55), mano=(.45, -.60, -.35), codo_d=(-.9, .1, .1)), PAREJO),
                             (.74, R(**yesca, torso=-4, cabeza=6, puno=(-.42, -.52, 1.02), maza=(.62, -.76, -.10), mano=(.1, -.25, -.95), codo_d=(-.9, .3, -.2)), ENTRA), (.90, R(**yesca, torso=-14, cabeza=8, puno=(-.64, -.24, .98), maza=(-.35, -.84, -.35), mano=(-.4, .0, -.9)), SALE),
                             (1.18, arde, VAIVEN), (2.05, {**arde, 'respira': 1.5}, PAREJO), (2.6, inicio, VAIVEN)])
    apoya = dict(hincado, inclina=20, cabeza=2, mira=10, torso=8, escudo=(.42, -.24, .915), esc_yaw=18, esc_cae=0)
    A['absorber'] = secuencia([(0, inicio, PAREJO), (.50, R(**apoya, puno=(-.32, -.46, .78), maza=(.06, -.30, -.95), mano=(.1, -.90, -.35)), VAIVEN), (.58, R(**{**apoya, 'inclina': 22}, puno=(-.32, -.47, .74), maza=(.06, -.28, -.96), mano=(.1, -.90, -.35)), ENTRA),
                               (1.25, R(**{**apoya, 'inclina': 16, 'mira': 2}, puno=(-.32, -.46, .75), maza=(.06, -.28, -.96), mano=(.1, -.90, -.35), respira=2), VAIVEN),
                               (1.75, R(cadera=(-.01, 0, -.02), inclina=-7, mira=-11, torso=2, cabeza=0, respira=3, escudo=(.50, -.24, 1.07), esc_yaw=26, puno=(-.54, -.08, 1.02), maza=(-.40, -.40, -.80)), VAIVEN), (2.3, inicio, VAIVEN)])

    # ---------- Remolino ----------
    vuela = dict(cadera=(0, 0, -.13), inclina=9, torso=16, ladea=-3, cabeza=-14, mira=-3, puno=(-.70, -.32, 1.24), maza=(-.84, -.52, .02), mano=(-.45, .72, -.40), codo_d=(-.5, .7, -.4), escudo=(.52, -.16, 1.10), esc_yaw=44, viento=2.6, arrastre=22)
    gira = lambda g, s=0, **k: R(**{**vuela, **k}, gira=g, pie_i=((.23, .06 - s, .105), 0, 20), pie_d=((-.23, -.06 + s, .105), 0, 14))
    A['remolino'] = secuencia([(0, inicio, PAREJO), (.50, gira(-52, torso=-30, cabeza=34, cadera=(0, .02, -.19), puno=(-.52, .18, 1.08), maza=(-.62, .76, -.10), mano=(-.55, -.45, -.65), codo_d=(-.8, .3, -.5)), VAIVEN),
                               (.72, gira(60, .16), ENTRA), (.90, gira(180, -.16), PAREJO), (1.08, gira(300, .16), PAREJO), (1.34, gira(384, 0, cadera=(0, -.02, -.17), torso=24), SALE), (1.62, gira(384, 0, cadera=(0, -.02, -.16), torso=22), PAREJO), (2.2, {**inicio, 'gira': 360}, VAIVEN)])

    def atravesar(k):
        a = k * TAU
        s = math.sin(a)
        return {**R(yaw=12 * math.cos(a), torso=-24 * math.cos(a), inclina=21, ladea=5 * s, cabeza=12 * math.cos(a), mira=-15, escudo=(.32 - .10 * math.cos(a), -.42 - .15 * max(0, math.cos(a)), 1.13 + .05 * s), esc_yaw=22 - 16 * math.cos(a), esc_cae=-2,
                    puno=(-.42, -.30 + .20 * math.cos(a), 1.16), maza=(-.12, -.52, .84), mano=(.1, -.85, -.35), codo_d=(-.95, .2, -.2), viento=1.8, arrastre=22), **pasos(k, 1.5, .54, .14, -.115)}
    A['atravesar'] = (atravesar, .8)

    # ---------- Última campanada ----------
    alto = R(cadera=(-.02, .10, .015), yaw=-14, torso=-26, inclina=-14, ladea=-3, cabeza=32, mira=-4, puno=(-.30, .16, 1.98), maza=(.10, .86, .28), mano=(.0, -.30, .95), codo_d=(-.8, -.5, .2), escudo=(.56, -.26, 1.22), esc_yaw=34, pie_i=((.215, .15, .125), 12, 26))
    cae = R(**zancada_d, cadera=(.02, -.42, -.25), yaw=12, torso=30, inclina=38, cabeza=-26, mira=-16, puno=(-.06, -.98, .98), maza=(.16, -.90, -.36), mano=(.1, -.35, -.93), codo_d=(-.9, .3, 0), escudo=(.52, -.34, 1.02), esc_yaw=40, viento=2)
    A['campanada'] = secuencia([(0, inicio, PAREJO), (.36, R(cadera=(-.02, .02, -.10), torso=-16, inclina=9, cabeza=18, puno=(-.56, .10, .98), maza=(-.45, .55, -.70), mano=(-.35, -.35, -.85)), VAIVEN), (1.02, alto, VAIVEN), (1.20, {**alto, 'inclina': -16}, PAREJO),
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
                               (1.18, R(**zancada_d, cadera=(.0, -.28, -.20), yaw=2, torso=6, inclina=14, cabeza=0, mira=-4, escudo=(.52, -.32, 1.12), esc_yaw=36, puno=(-.36, -.62, .84), maza=(-.02, -.74, -.67), mano=(.05, -.55, -.70), viento=2), ENTRA),
                               (1.28, sube, PAREJO), (1.62, {**sube, 'cadera': (.02, -.39, -.07)}, SALE), (2.3, inicio, VAIVEN)])
    guarda = R(**ancho, cadera=(0, -.02, -.13), inclina=11, torso=-10, cabeza=9, mira=-8, **cubierto, puno=(-.42, -.16, 1.36), maza=(-.10, -.30, .95), mano=(.1, -.92, -.30), codo_d=(-.95, .3, -.1))
    A['guardia'] = secuencia([(0, inicio, PAREJO), (.34, guarda, SALE), (1.15, {**guarda, 'respira': 1.6}, PAREJO), (1.65, inicio, VAIVEN)])
    return A
