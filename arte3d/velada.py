"""La Velada: velo de encaje, vestido en capas, estandarte vino con su marca, guantes negros e incensario encendido.
Uso: npm run heroe -- velada y npm run pintar -- velada. El rostro y las manos van en figura_velada.py, las telas en telas_velada.py y el incensario en incensario_velada.py."""
import math
import os
import sys
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
import telas_velada as telas  # noqa: E402
from comun import TAU, Mat, mezcla, suave  # noqa: E402
from figura_velada import APOYO, al_modelo, cabello, manos, pigmentos, rostro, zapatos  # noqa: E402
from habilidades_velada import habilidades  # noqa: E402
from incensario_velada import ANILLA, CENTRO, CUELGA, incensario  # noqa: E402
from inercia import MUESTRAS, HZ, colgar, fina, pendulo  # noqa: E402
from persona import D, F, Persona, claves, espejo  # noqa: E402
from sentarse import telas_de_persona, tender  # noqa: E402
from taller import exportar  # noqa: E402

P = Persona(hombro=.158, cadera=.090)
Z = Vector((0, 0, 1))
TELAS = telas_de_persona()
GANCHO = al_modelo(P, APOYO)  # el hueco de los dedos de la mano derecha


def _cadenas():
    """Dónde dobla el velo en cada rumbo: hombro, codo y orilla."""
    lista = []
    for a in telas.RUMBOS:
        q = []
        for z in (telas.HOMBRO, telas.CODO, telas.ORILLA):
            rx, ry = telas.ancho_velo(z)
            q.append(Vector((math.sin(a) * rx, -math.cos(a) * ry + .021, z)))
        lista.append(q)
    return lista


VELO = _cadenas()
P.extras = [('asa', CUELGA, CUELGA - Z * .05, 'mano.R'), ('incensario', CUELGA, CUELGA - Z * .2, 'mano.R')]
for _i, (_a, _b, _c) in enumerate(VELO):
    P.extras += [(f'velo{_i}a', _a, _b, 'pecho'), (f'velo{_i}b', _b, _c, f'velo{_i}a')]


def encaje(M):
    """Red de hilos que se cruzan en curva, abierta sobre la cabeza y cada vez más cerrada hacia los hombros, con unos cordones sueltos encima."""
    n = Mat('encaje')
    p = n.pos
    z = n.ejes(p)[2]
    u, w, _ = n.ejes(n.loc)
    suma, por = lambda a, b: n.mat('ADD', a, b), lambda a, b: n.mat('MULTIPLY', a, b)

    def familia(k, sube, onda, ancho, semilla):
        """Hilos paralelos que ondulan. k: cuántos por metro; ancho: medio grueso, en partes de su separación."""
        tuerce = por(n.mat('SUBTRACT', n.ruido(n.escala(p, (1, 1, .8 + semilla * .1)), 7 + semilla, 2, .5), .5), onda)
        x = n.mat('FRACT', suma(suma(por(u, k), por(w, k * sube)), suma(tuerce, 40.0)))
        return n.rampa(n.mat('ABSOLUTE', n.mat('SUBTRACT', x, .5)), ancho, ancho * .45)
    junta = lambda *hilos: n.mat('MAXIMUM', hilos[0], junta(*hilos[1:])) if len(hilos) > 1 else hilos[0]
    abre = n.rampa(z, 1.33, 1.56)
    red = junta(familia(44, .85, 2.6, .11, 0), familia(44, -.85, 2.6, .11, 1))
    malla = junta(familia(130, .8, 4.0, .20, 2), familia(130, -.8, 4.0, .20, 3))
    cordones = junta(familia(9.5, .55, 2.4, .040, 4), familia(8.0, -.75, 2.8, .040, 5))
    manchas = n.ruido(p, 8, 6, .6)
    hilo = n.color((.37, .325, .25), (.60, .545, .445), n.rampa(manchas, .30, .70))
    fondo = n.color((.300, .260, .200), (.185, .155, .122), abre)
    c = n.color(fondo, hilo, por(malla, .50))
    c = n.color(c, hilo, por(red, .75))
    c = n.color(c, (.70, .64, .53), cordones)
    c = n.color(c, (.70, .64, .53), por(n.orilla(.006), .5))
    c = n.color(c, (.045, .036, .030), por(n.hueco(.05), .45))
    alto = suma(cordones, por(red, .45))
    M.agrega('encaje', n, c, .9, 0.0, alto, .0022, bisel=0)


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    pigmentos(M)
    m.tela(M, 'lino', (.110, .092, .070), (.300, .258, .198), (.44, .39, .31), lodo=.8, polvo=.6)
    m.tela(M, 'lino_o', (.085, .070, .055), (.225, .190, .146), (.36, .315, .25), lodo=.95, polvo=.65, alto_lodo=.42)
    m.tela(M, 'faja', (.022, .004, .006), (.082, .013, .018), (.16, .036, .038), lodo=.6)
    m.metal(M, 'hierro_n', (.012, .010, .009), (.038, .031, .025), (.22, .16, .09))
    encaje(M)
    m.luz(M, (1.0, .43, .09), 3.0)
    return M, M.mats


def aparta(piezas):
    """Los brazos se hornean lejos: su sombra en la postura de modelado no es la que tienen en el juego."""
    for ob in piezas:
        lado = 1.4 if sum(v.co.x for v in ob.data.vertices) > 0 else -1.4
        ob.data.attributes.new('aparta', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [lado, 0.0, 0.0] * len(ob.data.vertices))


def construir(c, M):
    rostro(c, M)
    cabello(c, M)
    telas.talle(c, M, P)
    telas.vestido(c, M, P)
    telas.faja(c, M, P)
    telas.estandarte(c, M, P)
    antes = len(c.piezas)
    telas.mangas(c, M, P)
    manos(c, M, P)
    aparta(c.piezas[antes:])
    p, n = telas.en_torso(.03, 1.345)
    P.sello(c, M, p + n * .017, (0, -1, .16), 'pecho', r=.025, largo=.140, ancho=.036)
    telas.velo(c, M, P)
    zapatos(c, M, P)
    incensario(c, M)


# ---------- agarre ----------
def toma(pos, dedos, palma):
    """Movimiento de la mano derecha para que el hueco de los dedos quede en pos."""
    a, d = dedos.cross(palma).normalized(), espejo(D)
    b = (dedos - a * dedos.dot(a)).normalized()
    R = Matrix((a.cross(b), a, b)).transposed() @ Matrix((F.cross(d), F, d))
    return Matrix.Translation(pos) @ R.to_4x4() @ Matrix.Translation(-GANCHO)


def sujeta(p, M):
    C = M['pecho']
    r3 = C.to_3x3()
    pos, dedos, palma = p['mano_d']
    R = toma(C @ Vector(pos), (r3 @ Vector(dedos)).normalized(), (r3 @ Vector(palma)).normalized())
    pos, dedos, palma = p['mano_i']
    d, q = r3 @ Vector(dedos), r3 @ Vector(palma)
    L = P.en_mano('L', C @ Vector(pos), q.cross(d), d)
    # Si el brazo no alcanza, la mano se queda en la muñeca y la anilla con ella.
    falta = (R @ espejo(P.MUNECA)) - (C @ espejo(P.HOMBRO))
    tope = (P.CODO - P.HOMBRO).length + (P.MUNECA - P.CODO).length - .002
    if falta.length > tope:
        R = Matrix.Translation(falta.normalized() * (tope - falta.length)) @ R
    apoyo, baja = R @ GANCHO, Vector(p['cuelga']).normalized()
    gira = Matrix.Rotation(math.radians(p.get('gira', 0)), 4, 'Z')
    M['incensario'] = Matrix.Translation(apoyo) @ (-Z).rotation_difference(baja).to_matrix().to_4x4() @ gira @ Matrix.Translation(-CUELGA)
    # La anilla va ensartada en los dedos: su plano sigue al eje de la mano y su caída, a la cadena.
    eje = R.to_3x3() @ F
    cae = baja - eje * baja.dot(eje)
    if cae.length < .15:
        cae = cae + (R.to_3x3() @ espejo(D)) * .3
        cae -= eje * cae.dot(eje)
    cae.normalize()
    M['asa'] = Matrix.Translation(apoyo) @ Matrix((eje, cae.cross(eje) * -1, -cae)).transposed().to_4x4() @ Matrix.Translation(-CUELGA)
    return {'R': R, 'L': L}


P.sujeta = sujeta


# ---------- velo ----------
def _brazo(M, lado):
    """Puntos por donde pasa la manga, con su grueso: hombro, codo y medio antebrazo."""
    H, C, W = P.HOMBRO, P.CODO, P.MUNECA
    if lado < 0:
        H, C, W = espejo(H), espejo(C), espejo(W)
    l = '.L' if lado > 0 else '.R'
    A, B = M['brazo' + l], M['antebrazo' + l]
    sale = [(A @ H.lerp(C, t), r) for t, r in ((.12, .056), (.35, .074), (.6, .092), (.85, .106))]
    return sale + [(B @ C.lerp(W, t), r) for t, r in ((.05, .112), (.3, .104), (.55, .085))]


def _contorno():
    """La falda por fuera, en aros de arriba hacia abajo, con el hueso que manda en cada punto."""
    aros = []
    for z in (1.06, .95, .82, .68, .54, .40, .26, .12, .03):
        rx, ry = (r + .050 for r in telas.radio(z))
        aros.append([(p, P.peso_ropa(p)) for p in (Vector((math.sin(g) * rx, -math.cos(g) * ry, z)) for g in (i * TAU / 16 for i in range(16)))])
    return aros


CONTORNO = _contorno()


def ruedos(M):
    return np.array([[sum((w * (M[h] @ p) for h, w in pesos.items() if w > 1e-4), Vector()) for p, pesos in aro] for aro in CONTORNO])


def raices(M):
    """De dónde cuelga cada pliegue del velo, sus ejes y hasta dónde lo empujan los brazos."""
    lugares, marcos, topes = [], [], []
    pecho = M['pecho']
    brazos = {s: _brazo(M, s) for s in (1, -1)}
    for (a, (p0, _, _)), forma in zip(zip(telas.RUMBOS, VELO), FORMA):
        n, s = Vector((math.sin(a), -math.cos(a), 0)), 1 if a > 0 else -1
        lado = 0 if abs(a) > 3 else math.sin(a) ** 2
        alza = 1.6 if abs(a) < 1.6 else 1.0 if abs(a) < 3 else .5
        hombro = M['hombro.L' if s > 0 else 'hombro.R']
        lugar = (pecho @ p0).lerp(hombro @ p0, .55 * lado)
        R = pecho.to_quaternion().slerp(hombro.to_quaternion(), .55 * lado).to_matrix()
        marco = R @ Matrix((n, Z.cross(n), Z)).transposed()
        gira = marco.transposed()
        toca = [(gira @ (q - lugar), r + .014) for q, r in (brazos[1] + brazos[-1] if abs(a) > 3 else brazos[s])]
        codo, par = Vector((0, 0, 0)), []
        for (largo, cae), libre in zip(forma, (-.03 - .24 * lado, -.14 - .30 * lado)):
            pide = cae + libre
            for q, r in toca:
                d = q - codo
                lejos = math.hypot(d.x, d.z)
                w = suave(.27, .13, abs(d.y)) * suave(largo + r + .05, largo + r * .55, lejos) * suave(-.09, -.02, d.x)
                if w > 0:
                    x = math.atan2(d.x, -d.z) + math.asin(min(1, r / max(lejos, 1e-4)))
                    x = mezcla(min(x, alza), .5 * alza, suave(1.6, 2.15, x))  # con el brazo en alto, el velo se resbala hacia atrás
                    pide = max(pide, mezcla(cae + libre, x, w))
            par.append(pide - cae)
            codo = codo + Vector((math.sin(pide), 0, -math.cos(pide))) * largo
        lugares.append(lugar)
        marcos.append(marco)
        topes.append(tuple(par))
    return lugares, marcos, topes


def _forma():
    sale = []
    for a, q in zip(telas.RUMBOS, VELO):
        n = Vector((math.sin(a), -math.cos(a), 0))
        sale.append([((v - u).length, math.atan2((v - u).dot(n), u.z - v.z)) for u, v in zip(q, q[1:])])
    return np.array(sale)


FORMA = _forma()


def velo_quieto(M):
    """A plomo, o recargado donde el cuerpo no lo deja bajar."""
    dirs = []
    for (_, R, tope), forma in zip(zip(*raices(M)), FORMA):
        g = R.transposed() @ -Z
        cuelga = math.atan2(g.x, -g.z)
        par = []
        for (_, cae), t in zip(forma, tope):
            a = max(cuelga, cae + t)
            par.append(R @ Vector((math.sin(a), 0, -math.cos(a))))
        dirs.append(par)
    return dirs


def pose(p, sentado=False):
    M = P.pose(p)
    if sentado:
        tender(M, TELAS)
    # La tela que tocaría el piso se recoge en vez de atravesarlo.
    for nombres, _, n in TELAS:
        punta = M[nombres[-1]]
        bajo = min((punta @ Vector((n.x * r, n.y * r * .94, .018))).z for r in (.24, .40 + .075 * max(0, n.y)))
        sube = max(0, .010 - bajo)
        for hueso, peso in zip(nombres, (.18, .58, 1)):
            M[hueso].translation += (Z + n * .12) * (sube * peso)
    lugares, marcos, _ = raices(M)
    dirs = p.get('velo') or velo_quieto(M)
    for i, (lugar, R, (d1, d2), (p0, p1, p2)) in enumerate(zip(lugares, marcos, dirs, VELO)):
        a = telas.RUMBOS[i]
        n = Vector((math.sin(a), -math.cos(a), 0))
        base = R @ Matrix((n, Z.cross(n), Z))
        r1 = (base @ (p1 - p0)).rotation_difference(Vector(d1)).to_matrix() @ base
        r2 = (r1 @ (p2 - p1)).rotation_difference(Vector(d2)).to_matrix() @ r1
        codo = lugar + r1 @ (p1 - p0)
        M[f'velo{i}a'] = Matrix.Translation(lugar) @ r1.to_4x4() @ Matrix.Translation(-p0)
        M[f'velo{i}b'] = Matrix.Translation(codo) @ r2.to_4x4() @ Matrix.Translation(-p1)
    return M


def sentada(p):
    return pose(p, sentado=p['cadera'][2] < -.2)


CICLOS = ('reposo', 'caminar', 'arrimar', 'deslizar', 'llevar', 'velando')


def viva(nombre, fn, dura):
    """La misma animación con el peso del velo y del incensario ya calculado. El incensario obedece a la mano mientras lo blande y cae solo cuando lo suelta."""
    ciclo, hecho = nombre in CICLOS, {}

    def calcula():
        n = max(8, round(dura * MUESTRAS))
        paso = HZ / MUESTRAS * (dura * MUESTRAS / n)
        Q = [fn(i / n) for i in range(n + 1)]
        if ciclo:
            Q[-1] = Q[0]
        Ms = [P.pose({**q, 'cuelga': tuple(Vector(q['cuelga']).normalized())}) for q in Q]
        R = [raices(M) for M in Ms]
        veces = max(1, round(paso))
        suelta = lambda A: fina(A, veces, ciclo)
        aire = suelta([q.get('aire', (0, 0, 0)) for q in Q])
        velo = colgar(suelta([[tuple(v) for v in r[0]] for r in R]), suelta([[[tuple(f) for f in x] for x in r[1]] for r in R]), FORMA, suelta([r[2] for r in R]), aire, ciclo)
        mano = suelta([tuple(M['incensario'] @ CUELGA) for M in Ms])
        falda = [ruedos(M) for M in Ms]

        def manda(q):
            if 'guia' in q:
                return q['guia']
            return suave(.14, .42, Vector(q['cuelga']).angle(-Z))

        def choca(x, f):
            """El cuerpo del incensario no entra en la falda, tampoco agachada o a medio paso."""
            tela = falda[min(n, f // veces)]
            if not tela[-1, :, 2].mean() < x[2] + .05 or x[2] > tela[0, :, 2].min():
                return x
            aro = np.array([[np.interp(x[2], q[::-1, 2], q[::-1, j]) for j in (0, 1)] for q in tela.transpose(1, 0, 2)])
            centro = aro.mean(0)
            r, va = aro - centro, x[:2] - centro
            giro = np.arctan2(r[:, 1], r[:, 0])
            orden = np.argsort(giro)
            tope = np.interp(math.atan2(va[1], va[0]), giro[orden], np.hypot(r[:, 0], r[:, 1])[orden], period=TAU) + .112
            lejos = math.hypot(*va)
            if lejos >= tope or lejos < 1e-6:
                return x
            return np.array([*(centro + va * (tope / lejos)), x[2]])
        cadena = pendulo(mano, CENTRO, suelta([tuple(Vector(q['cuelga']).normalized()) for q in Q]), np.clip(suelta([manda(q) for q in Q]), 0, 1), suelta([q.get('empuja', (0, 0, 0)) for q in Q]), suelta([q.get('freno', 3.6) for q in Q]), choca, ciclo)
        hecho['velo'], hecho['cadena'] = velo, cadena

    def con_peso(k):
        if not hecho:
            calcula()
        f = round(k * (len(hecho['velo']) - 1))
        return {**fn(k), 'cuelga': tuple(hecho['cadena'][f]), 'velo': [[tuple(d) for d in par] for par in hecho['velo'][f]]}
    return con_peso, dura


# ---------- posturas ----------
REPOSO = dict(cadera=(-.012, 0, -.012), yaw=13, torso=5, inclina=0, ladea=-2.0, cabeza=9, mira=-13, ladeo=0, respira=0, pie_i=((.128, .050, .087), 0.0, 20.0), pie_d=((-.122, -.085, .087), 0.0, -2.0),
              mano_d=((-.348, -.262, 1.030), (-.12, -.22, -.97), (.74, .62, -.05)), mano_i=((.040, -.176, 1.128), (-.95, -.12, -.26), (-.10, .97, -.18)), codo_L=(.62, .50, -.70), codo_R=(-.55, .55, -.70), cuelga=(0.0, 0.0, -1.0), gira=0.0)


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=9 + 5 * math.sin(k * TAU + .5), mira=-13 + 2 * s2, viento=1.2, gira=7 * math.sin(k * TAU - .4))
    q['cadera'] = (-.012 + .006 * s2, 0, -.012 + .003 * s)
    q['mano_i'] = ((.040, -.176 - .002 * s, 1.128 + .003 * s), *REPOSO['mano_i'][1:])
    q['empuja'] = (.26 * math.sin(k * TAU * 3), .22 * math.sin(k * TAU * 3 + 1.1), 0)
    q['aire'] = (.10 * s2, .12 + .22 * math.sin(k * TAU * 2), 0)
    return q


LARGO = .62


def caminar(k):
    """Paso de procesión: la izquierda queda en la faja y el incensario oscila con cada pisada."""
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(REPOSO, t=k, cadera=(.014 * co, -.015, -.024 + .012 * math.cos(2 * a + .6)), yaw=6 * co, torso=-8 * co, inclina=5, ladea=2.2 * s, cabeza=3 * co, mira=-3, pie_i=P.paso(k, 1, LARGO, sube=.07), pie_d=P.paso(k + .5, -1, LARGO, sube=.07),
                mano_d=((-.362, -.270 - .030 * co, 1.050 + .008 * math.cos(2 * a)), (-.12, -.30, -.94), (.76, .58, -.10)), mano_i=((.046, -.178, 1.130 + .004 * s), *REPOSO['mano_i'][1:]),
                gira=9 * math.sin(a - .8), viento=1.4, arrastre=15, aire=(0, 1.25, 0), freno=5.5)


ATRAS = dict(cadera=(-.02, .03, -.035), yaw=-22, torso=-30, inclina=0, cabeza=38, mira=2, mano_d=((-.460, .020, 1.330), (-.90, .20, .10), (.25, -.05, -.97)), mano_i=((.200, -.390, 1.290), (.05, -.80, .55), (-.55, -.40, -.40)), cuelga=(-.75, .75, .10), guia=1.0)
CRUZA = dict(cadera=(.01, -.05, -.055), yaw=4, torso=4, inclina=9, cabeza=2, mano_d=((-.150, -.500, 1.330), (.10, -.97, .10), (.75, .05, -.60)), mano_i=((.330, -.180, 1.220), (.40, -.60, .55), (-.55, -.40, -.40)), cuelga=(-.50, -.88, .06), guia=1.0)
SIGUE = dict(cadera=(.02, -.05, -.050), yaw=20, torso=30, inclina=9, cabeza=-28, mano_d=((.080, -.460, 1.270), (.70, -.70, .0), (.55, .55, -.55)), mano_i=((.380, -.020, 1.180), (.60, -.45, .40), (-.45, -.60, -.40)), cuelga=(.92, -.35, .12), guia=1.0)


def golpe(k):
    """Lo lleva atrás, lo suelta en arco y deja que el peso termine el viaje solo."""
    base = dict(REPOSO, guia=0.0, freno=2.0)
    suelto = dict(SIGUE, cuelga=(.95, -.10, -.10), guia=0.0)
    q = claves([(0, {}), (.50, ATRAS), (.68, CRUZA), (.82, SIGUE), (.96, suelto), (1.45, dict(freno=5.0, mano_d=((-.330, -.270, 1.090), (-.12, -.30, -.94), (.74, .60, -.05)))), (1.9, dict(freno=7.0))], k, 1.9, base, {1: lambda t: t * t, 2: lambda t: t, 3: lambda t: 1 - (1 - t) ** 2})
    q.update(t=k, viento=1.3)
    return q


ANIMACIONES = {n: viva(n, *a) for n, a in {'reposo': (reposo, 4.5), 'caminar': (caminar, 1.0), 'golpe': (golpe, 1.9), **habilidades(P, REPOSO)}.items()}


def exporta(animaciones):
    exportar('velada', materiales, construir, P.huesos(), pose, animaciones, LARGO * 2,
             detalle={'tez': 3.2, 'marfil': 4, 'azabache': 3, 'labio': 3, 'iris': 5, 'guante': 1.6, 'encaje': 1.55, 'bordado': 1.5, 'laton': 1.25, 'lacre': 2.0, 'hierro_n': 1.4, 'faja': 1.15, 'lino_o': .85, 'pelo': .9})


if __name__ == '__main__':
    exporta(ANIMACIONES)
