"""Las posturas y animaciones de El Farolero. Mira hacia -Y.
`abre` es cuánto abre las alas: 0 es el manto cerrado y 1, extendidas. `barre` las lleva hacia atrás y `aletea` las sube, en grados. `estira` alarga el cuello, en metros; `alza` levanta la antena.
Los momentos en que golpea también los usan src/mundo/grupo.ts y src/mundo/guion_farolero.ts: si cambias uno aquí, cámbialo allá."""
import math
from mathutils import Quaternion, Vector
from comun import TAU, mezcla, suave
from posturas import ENTRA, PAREJO, SALE, VAIVEN, secuencia

PASO, CICLO = 1.70, 1.55  # metros y segundos por ciclo de caminar
RITMO = PASO / CICLO  # metros por segundo a velocidad normal: así lo espera src/mundo/heroe.ts
PISO = .13

BASE = dict(t=0.0, cadera=(0, 0, 0), yaw=0.0, torso=0.0, inclina=0.0, ladea=0.0, respira=0.0, cuello=0.0, cabeza=0.0, mira=0.0, tuerce=0.0, estira=(0, 0, 0), pico=0.0, alza=0.0, cuelga=(0, 0, -1), empuja=(0, 0, 0),
            abre=0.0, abre_p=0.0, barre=0.0, aletea=0.0, onda=1.2, soplos=1, pie_i=((.25, 0, PISO), 0.0, 0.0), pie_d=((-.25, 0, PISO), 0.0, 0.0), tarso_i=12.0, tarso_d=12.0, garra_i=0.0, garra_d=0.0)
# Quieto y encorvado, como quien descansa a media jornada
ACECHA = {**BASE, 'cadera': (-.015, .02, -.035), 'yaw': 5.0, 'torso': 4.0, 'inclina': 13.0, 'ladea': -2.5, 'cuello': -3.0, 'cabeza': 7.0, 'tuerce': 7.0, 'mira': -2.0, 'pie_i': ((.285, .20, PISO), 0.0, 20.0), 'pie_d': ((-.285, -.19, PISO), 0.0, 13.0), 'tarso_i': 10.0, 'tarso_d': 15.0}
# Las alas abiertas y el pico en alto
ABIERTA = {**ACECHA, 'cadera': (0, .06, .035), 'yaw': 0.0, 'torso': 0.0, 'inclina': -13.0, 'ladea': 0.0, 'cabeza': 0.0, 'tuerce': 0.0, 'cuello': -2.0, 'mira': 6.0, 'estira': (0, .02, .07), 'pico': 30.0, 'alza': 10.0, 'abre': 1.0, 'abre_p': 1.0, 'onda': 3.0}
# El picotazo, en el momento en que llega. El pico le cuelga, así que estira el cuello y levanta la cara para clavarlo al frente
PICA = {**ACECHA, 'cadera': (0, -.34, -.26), 'yaw': 0.0, 'torso': 0.0, 'inclina': 28.0, 'ladea': 0.0, 'cabeza': 0.0, 'tuerce': 0.0, 'cuello': -22.0, 'mira': -40.0, 'estira': (0, -.33, .0), 'pico': 5.0, 'alza': 52.0, 'abre': .92, 'abre_p': 1.0, 'barre': 20.0, 'aletea': 22.0, 'onda': 2.0,
        'pie_i': ((.27, .24, PISO), 0.0, 20.0), 'pie_d': ((-.26, -.66, PISO), 0.0, 6.0), 'tarso_i': 2.0, 'tarso_d': 26.0}


def animaciones(tronco, antena):
    """tronco y antena vienen de farolero.py: dan de dónde cuelga el farol en cada momento."""
    R = lambda **k: {**ACECHA, **k}

    def pendulo(fn, dura, ciclo, largo=.85, frena=1.1, tope=None):
        """El farol pesa: se queda atrás y se mece solo con lo que hace la cabeza. En lo que se repite, da varias vueltas antes para que el final empate con el principio."""
        n, vueltas = round(dura * 120), 5 if ciclo else 1
        dt = dura / n
        gancho = lambda k: tronco(fn(k))['cabeza'] @ antena[2]
        P = [gancho(i / n) for i in range(n + 1)]
        q = P[0] + Vector((0, 0, -largo))
        antes, tabla = q.copy(), []
        for i in range(n * vueltas + 1):
            j = i % n if ciclo else i
            a = Vector((0, 0, -9.8)) + Vector(fn(j / n)['empuja'])
            q, antes = q + (q - antes) * (1 - frena * dt) + a * dt * dt, q
            q = P[j] + (q - P[j]).normalized() * largo
            tabla.append((q - P[j]).normalized())
        tabla = tabla[-n - 1:]
        if tope:  # en un golpe brusco el farol daría la vuelta entera y quebraría la antena
            baja = Vector((0, 0, -1))
            for i, u in enumerate(tabla):
                a = u.angle(baja)
                tabla[i] = Quaternion(baja.cross(u).normalized(), tope * math.tanh(a / tope)) @ baja if a > .001 else u
        if ciclo:
            tabla[n] = tabla[0]

        def con(k):
            x = k * n
            i = min(n - 1, int(x))
            d = tabla[i].lerp(tabla[i + 1], x - i)
            if not ciclo:
                d = d.lerp(Vector((0, 0, -1)), suave(.72, 1, k))
            antes_ = k - .10 / dura
            return {**fn(k), 't': k, 'cuelga': tuple(d.normalized()), 'abre_p': fn(antes_ % 1 if ciclo else max(0, antes_))['abre']}
        return con, dura

    def reposo(k):
        s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
        x, y, z = ACECHA['cadera']
        gira = 9 * suave(.42, .52, k) * suave(.86, .74, k)  # a media espera ladea la cabeza, atento
        return R(respira=1.1 * s, cadera=(x + .008 * s2, y, z + .007 * s), cabeza=ACECHA['cabeza'] - gira * 1.4, tuerce=ACECHA['tuerce'] - gira, mira=ACECHA['mira'] + 1.5 * s2, empuja=(.35 * math.sin(k * TAU * 3), .25 * math.sin(k * TAU * 2 + 1), 0), onda=1.5, soplos=2)

    def pata(f, s):
        """Zancada de garza: el pie se queda plantado, se recoge en alto con los dedos cerrados y vuelve a caer abierto."""
        f %= 1.0
        apoya, largo = .60, PASO * .60
        if f < apoya:
            q = f / apoya
            talon = suave(.74, 1, q)
            return ((s * .20, -largo * .5 + largo * q, PISO + .13 * talon), 44 * talon, 8.0), mezcla(20, -8, q) + 26 * talon, -30 * talon
        q = (f - apoya) / (1 - apoya)
        e, sube = VAIVEN(q), math.sin(math.pi * q ** .85)
        return ((s * mezcla(.20, .17, sube), largo * .5 - largo * e, PISO + .13 * (1 - q) ** 3 + .30 * sube), mezcla(44, 0, suave(0, .8, q)) + 14 * sube, 8.0), mezcla(18, 20, q) + 30 * sube, mezcla(-30, 0, suave(0, .3, q)) + 46 * sube

    def caminar(k):
        a = k * TAU
        (pi, ti, gi), (pd, td, gd) = pata(k, 1), pata(k + .5, -1)
        co, s2 = math.cos(a), math.cos(2 * a + .5)
        return R(pie_i=pi, pie_d=pd, tarso_i=ti, tarso_d=td, garra_i=gi, garra_d=gd, cadera=(.030 * math.sin(a), -.02, -.090 + .028 * s2), yaw=5 * co, torso=-7 * co, inclina=8 + 1.5 * s2, ladea=-2.4 * math.sin(a), cabeza=3 * co, tuerce=2.0 * math.sin(a),
                 mira=-4, estira=(0, -.045 * math.cos(2 * a - .6), .012 * s2), onda=3.2, soplos=2)

    # ---------- Señuelo: el cuerpo no se mueve; la luz sí, como si alguien viniera caminando con ella ----------
    ofrece = R(cadera=(0, -.03, -.075), yaw=0, torso=0, inclina=9, ladea=0, cabeza=0, tuerce=-4, mira=-6, cuello=4, estira=(0, -.10, .02), alza=20, onda=.7)
    mece = lambda x, t: {**ofrece, 'empuja': (x, -1.3, 0), 'tuerce': t}
    senuelo = [(0, R(), PAREJO), (.80, ofrece, VAIVEN), (1.15, mece(3.2, -7), VAIVEN), (1.75, mece(-3.2, 1), VAIVEN), (2.40, mece(3.2, -7), VAIVEN), (3.05, mece(-3.2, 1), VAIVEN), (3.60, {**ofrece, 'tuerce': -14.0, 'cabeza': -8.0}, VAIVEN), (4.10, {**ofrece, 'tuerce': -14.0, 'cabeza': -8.0}, PAREJO), (5.00, R(), VAIVEN)]

    # ---------- Desplegar: se encoge, abre las alas de golpe y grita ----------
    encoge = R(cadera=(0, .05, -.200), yaw=0, torso=0, inclina=19, ladea=0, cabeza=0, tuerce=0, cuello=10, mira=12, barre=-10, onda=1.0)
    salta = {**ABIERTA, 'abre': 1.07, 'aletea': 9.0}
    tiembla = {**ABIERTA, 'aletea': -4.0, 'mira': 12.0, 'cuello': 1.0, 'onda': 5.0}
    desplegar = [(0, R(), PAREJO), (.50, encoge, VAIVEN), (.62, {**encoge, 'cadera': (0, .05, -.215)}, SALE), (.92, salta, SALE), (1.16, {**ABIERTA, 'aletea': -3.0}, VAIVEN), (1.95, tiembla, VAIVEN), (2.20, {**ABIERTA, 'pico': 8.0}, VAIVEN), (3.10, R(), VAIVEN)]

    # ---------- Picotazo: abre las alas mientras echa atrás el cuello y cae con el pico ----------
    carga = {**ABIERTA, 'cadera': (0, .13, -.07), 'inclina': -17.0, 'cuello': -14.0, 'mira': 10.0, 'estira': (0, .09, .05), 'pico': 24.0, 'alza': 34.0, 'aletea': 10.0, 'pie_d': ((-.28, -.12, PISO), 0.0, 10.0)}
    clava = {**PICA, 'cadera': (0, -.37, -.32), 'inclina': 32.0, 'pico': 0.0}
    golpe = [(0, R(), PAREJO), (.22, {**encoge, 'cadera': (0, .05, -.13), 'abre': .04}, VAIVEN), (.60, {**carga, 'abre': .96}, SALE), (.78, carga, PAREJO), (.94, {**PICA, 'pico': 14.0}, ENTRA), (1.02, clava, SALE), (1.22, clava, PAREJO), (1.52, {**PICA, 'cadera': (0, -.18, -.16), 'inclina': 14.0, 'cuello': -8.0, 'mira': -12.0, 'estira': (0, -.06, 0), 'barre': 8.0, 'aletea': 6.0, 'abre': .85}, VAIVEN), (2.25, R(), VAIVEN)]
    return {'reposo': pendulo(reposo, 5.0, True), 'caminar': pendulo(caminar, CICLO, True), 'senuelo': pendulo(*secuencia(senuelo), False), 'desplegar': pendulo(*secuencia(desplegar), False), 'golpe': pendulo(*secuencia(golpe), False, tope=math.radians(72))}
