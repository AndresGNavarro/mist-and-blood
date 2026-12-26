"""Lo que comparten las animaciones de las cartas: curvas, paso de una postura a otra y piernas de quien corre."""
import math
from comun import TAU, mezcla, suave

ENTRA = lambda t: t * t
SALE = lambda t: 1 - (1 - t) ** 3
VAIVEN = lambda t: t * t * (3 - 2 * t)
PAREJO = lambda t: t


def cruza(a, b, t):
    return tuple(cruza(x, y, t) for x, y in zip(a, b)) if isinstance(a, tuple) else mezcla(a, b, t)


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
        else:
            q[c] = cruza(a, b, t)
    return q


def secuencia(posturas):
    dura = posturas[-1][0]

    def fn(k):
        s = k * dura
        i = min(len(posturas) - 2, max(j for j, p in enumerate(posturas) if p[0] <= s + 1e-6))
        a, b = posturas[i], posturas[i + 1]
        return {**entre(a[1], b[1], b[2]((s - a[0]) / (b[0] - a[0]))), 't': k}
    return fn, dura


def pasos(k, zancada, contacto, alto, sube, abre=.125, piso=.105):
    """Piernas de quien corre o avanza agachado. `contacto` es la parte del ciclo con el pie en el suelo."""
    def pie(f, s):
        f %= 1.0
        largo = zancada * contacto
        if f < contacto:
            q = f / contacto
            talon = suave(.55, 1, q)
            return ((s * abre, -largo * .5 + largo * q, piso + .10 * talon), -16 * suave(.2, 0, q) + 46 * talon, 7)
        q = (f - contacto) / (1 - contacto)
        e = VAIVEN(q)
        return ((s * abre, largo * .5 - largo * e, piso + .10 * (1 - q) ** 2 + alto * math.sin(math.pi * q)), 46 * (1 - suave(0, .6, q)) - 16 * suave(.6, 1, q), 7)
    a = k * TAU
    return dict(t=k, pie_i=pie(k, 1), pie_d=pie(k + .5, -1), cadera=(.016 * math.cos(a), -.03, sube + .026 * math.cos(2 * a + .9)))


# ---------- la fuerza de la voz ----------
PRISA, CARGA = .8, .5  # los mismos que en src/mundo/fuerza.ts
CUERPO = ('torso', 'inclina', 'ladea', 'cabeza', 'mira', 'yaw')


def voces(A, nombre, posturas, carga, base, flojo=.5, pies=False, adorna=None):
    """Las tres versiones de un hechizo. Débil: gesto a medias, sin dar el paso y de prisa. Normal: el de `posturas`.
    Potente: exagera el cuerpo, se queda cargando temblando en la postura número `carga` y sostiene el final.
    `adorna(fn, dura, cuando, nivel)` agrega lo propio de cada héroe; `cuando` lleva un segundo del normal al de esa versión. Con `pies`, el débil también mueve los pies."""
    t0, fin = posturas[carga][0], posturas[-1][0]

    def debil(p):
        q = {c: v if c == 'gira' or (pies and c.startswith('pie_')) else base[c] if c.startswith('pie_') else cruza(base[c], v, flojo) for c, v in p.items()}
        return {**q, 'inclina': q['inclina'] + 3, 'mira': q['mira'] + 6}

    def potente(p):
        q = {c: base[c] + (v - base[c]) * 1.22 if c in CUERPO else v for c, v in p.items()}
        (x, y, z), (_, by, bz) = p['cadera'], base['cadera']
        return {**q, 'cadera': (x, by + (y - by) * 1.15, bz + (z - bz) * 1.2), 'viento': p['viento'] + .8}
    medio = lambda f: [posturas[0], *[(t, f(p), e) for t, p, e in posturas[1:-1]], posturas[-1]]
    flojas = [(t * PRISA, p, e) for t, p, e in medio(debil)]
    recias = medio(potente)
    junta = recias[carga][1]
    recias = [*recias[:carga + 1], (t0 + CARGA, {**junta, 'inclina': junta['inclina'] - 4, 'viento': junta['viento'] + 1.2}, SALE), *[(t + CARGA + (.35 if t == fin else 0), p, e) for t, p, e in recias[carga + 1:]]]

    def tiembla(fn, dura):
        def con_temblor(k):
            q, s = fn(k), k * dura
            f = suave(t0, t0 + CARGA * .5, s) * suave(t0 + CARGA + .04, t0 + CARGA, s)
            x, y, z = q['cadera']
            return {**q, 'cadera': (x + .007 * f * math.sin(s * 47), y, z + .005 * f * math.sin(s * 39)), 'torso': q['torso'] + 1.3 * f * math.sin(s * 43)}
        return con_temblor, dura
    for sufijo, (fn, dura), cuando, nivel in (('_debil', secuencia(flojas), lambda t: t * PRISA, 0), ('', secuencia(posturas), lambda t: t, 1), ('_potente', tiembla(*secuencia(recias)), lambda t: t + CARGA if t > t0 else t, 2)):
        A[nombre + sufijo] = adorna(fn, dura, cuando, nivel) if adorna else (fn, dura)
