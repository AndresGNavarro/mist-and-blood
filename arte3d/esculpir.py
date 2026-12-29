"""Esculpido por volúmenes, para lo que no es ropa ni metal: huesos, patas, bultos. Se suman y se restan masas y de ahí sale una sola piel.
También hace plumas y mechones. Todo entra al mismo Cuerpo que usan los demás personajes."""
import math
import random
import bpy
import numpy as np
from mathutils import Vector


class Masa:
    """Bloque de aire entre las esquinas lo y hi. Cada función recibe metros; k es qué tan suave se funde con lo que ya hay."""

    def __init__(self, lo, hi, paso):
        self.lo, self.paso = np.array(lo, np.float32), paso
        ejes = [np.arange(a, b + paso, paso, dtype=np.float32) for a, b in zip(lo, hi)]
        self.P = np.stack(np.meshgrid(*ejes, indexing='ij'), -1)
        self.d = np.full(self.P.shape[:3], 9.0, np.float32)

    @staticmethod
    def _funde(a, b, k):
        if k <= 0:
            return np.minimum(a, b)
        h = np.maximum(k - np.abs(a - b), 0) / k
        return np.minimum(a, b) - h * h * k * .25

    def pon(self, d, k=.02):
        self.d = self._funde(self.d, d, k)
        return self

    def quita(self, d, k=.02):
        self.d = -self._funde(-self.d, d, k)
        return self

    def huevo(self, centro, radios, giro=None):
        """Elipsoide. giro: matriz de 3x3 que lo orienta."""
        p = self.P - np.array(centro, np.float32)
        if giro is not None:
            p = p @ np.array(giro, np.float32)
        r = np.array(radios, np.float32)
        a, b = np.linalg.norm(p / r, axis=-1), np.linalg.norm(p / (r * r), axis=-1)
        return a * (a - 1) / np.maximum(b, 1e-6)

    def cordon(self, puntos, radios, aplasta=None, liso=0):
        """Cordón de grueso variable. aplasta: (eje, cuánto) lo hace más angosto o más ancho en esa dirección. liso: tramos entre punto y punto, para que curve suave."""
        P = self.P
        if liso:
            puntos, radios = curva(puntos, radios, liso)
        Q = [np.array(p, np.float32) for p in puntos]
        if aplasta:
            eje, cuanto = np.array(aplasta[0], np.float32), aplasta[1]
            mueve = lambda x: x + np.multiply.outer(x @ eje, eje) * (1 / cuanto - 1)
            P, Q = mueve(P), [mueve(q) for q in Q]
        d = np.full(P.shape[:3], 9.0, np.float32)
        for a, b, ra, rb in zip(Q, Q[1:], radios, radios[1:]):
            ab, ap = b - a, P - a
            t = np.clip(ap @ ab / max(float(ab @ ab), 1e-9), 0, 1)
            d = np.minimum(d, np.linalg.norm(ap - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t))
        return d

    def piel(self, caras=None):
        """Vértices y caras de la superficie. caras: a cuántos triángulos se reduce."""
        d, s, n = self.d, self.d < 0, self.d.shape
        cuenta = sum(s[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k].astype(np.int8) for i in (0, 1) for j in (0, 1) for k in (0, 1))
        celdas = np.argwhere((cuenta > 0) & (cuenta < 8))
        idx = np.full(cuenta.shape, -1, np.int64)
        idx[tuple(celdas.T)] = np.arange(len(celdas))
        suma, veces, I = np.zeros((len(celdas), 3), np.float32), np.zeros(len(celdas), np.float32), np.eye(3, dtype=np.int64)
        for e in range(3):
            for a in (0, 1):
                for b in (0, 1):
                    sale = I[(e + 1) % 3] * a + I[(e + 2) % 3] * b
                    d0, d1 = d[tuple((celdas + sale).T)], d[tuple((celdas + sale + I[e]).T)]
                    cruza = (d0 < 0) != (d1 < 0)
                    t = np.where(cruza, d0 / np.where(cruza, d0 - d1, 1), 0)
                    suma += np.where(cruza[:, None], sale + I[e] * t[:, None], 0)
                    veces += cruza
        V = self.lo + (celdas + suma / veces[:, None]) * self.paso
        F = []
        for e in range(3):
            u, v = I[(e + 1) % 3], I[(e + 2) % 3]
            corta = [slice(None)] * 3
            corta[e] = slice(0, n[e] - 1)
            otro = list(corta)
            otro[e] = slice(1, n[e])
            p = np.argwhere(s[tuple(corta)] != s[tuple(otro)])
            p = p[((p[:, [(e + 1) % 3, (e + 2) % 3]] > 0) & (p[:, [(e + 1) % 3, (e + 2) % 3]] < np.array(n)[[(e + 1) % 3, (e + 2) % 3]] - 1)).all(1)]
            q = np.stack([idx[tuple((p - w).T)] for w in (u * 0, u, u + v, v)], 1)
            F.append(np.where(s[tuple(p.T)][:, None], q, q[:, ::-1]))
        F = np.concatenate(F)
        return reduce(V, F, caras) if caras else ([Vector(map(float, v)) for v in V], [tuple(map(int, f)) for f in F])


def curva(puntos, radios, tramos):
    """La misma línea, pasando suave por sus puntos."""
    E = np.array([[*p, r] for p, r in zip(puntos, radios)], np.float64)
    E = np.concatenate([E[:1] * 2 - E[1:2], E, E[-1:] * 2 - E[-2:-1]])
    Q = [E[i] * .5 * (-t ** 3 + 2 * t * t - t) + E[i + 1] * .5 * (3 * t ** 3 - 5 * t * t + 2) + E[i + 2] * .5 * (-3 * t ** 3 + 4 * t * t + t) + E[i + 3] * .5 * (t ** 3 - t * t) for i in range(len(E) - 3) for t in np.arange(tramos) / tramos] + [E[-2]]
    return [q[:3] for q in Q], [max(.001, q[3]) for q in Q]


def reduce(V, F, caras):
    me = bpy.data.meshes.new('masa')
    me.from_pydata(V.tolist(), [], F.tolist())
    ob = bpy.data.objects.new('masa', me)
    bpy.context.scene.collection.objects.link(ob)
    s = ob.modifiers.new('suave', 'SMOOTH')
    s.factor, s.iterations = .5, 2
    m = ob.modifiers.new('menos', 'DECIMATE')
    m.ratio = min(1, caras / (len(F) * 2))
    lista = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    sale = [v.co.copy() for v in lista.vertices], [tuple(p.vertices) for p in lista.polygons]
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return sale


def modela(c, nombre, masa, caras, material, pesos, loc=lambda p: (p.x + p.y, p.z), **k):
    """Agrega la piel de una masa al personaje. loc da las medidas locales de cada punto."""
    V, F = masa.piel(caras)
    return c.malla(nombre, V, F, [[loc(V[i]) for i in f] for f in F], material, pesos, mira=None, angulo=k.pop('angulo', 60), **k)


class Manojo:
    """Muchas piezas iguales, plumas o mechones, en una sola malla. Cada una se mueve entera con los pesos que se le den."""

    def __init__(self):
        self.V, self.F, self.L, self.W = [], [], [], []

    def cierra(self, c, nombre, material, **k):
        turno = iter(self.W)
        return c.malla(nombre, self.V, self.F, self.L, material, lambda p: next(turno), mira=None, angulo=k.pop('angulo', 55), **k)


def pluma(haz, enves, eje, ancho, pesos, azar=random, dientes=5, grueso=.006, comba=.25, raiz=.42, gorda=.36, muerde=.30):
    """Una pluma rota. eje(v) da el centro, la normal de afuera y el costado en v, de 0 en la raíz a 1 en la punta.
    haz y enves son los manojos de cada lado; pesos(v) da los huesos. Los dientes de la orilla apuntan hacia la punta.
    En loc.x va su número, de cuatro en cuatro, para que el material le dé su propio tono."""
    n = dientes * 2 + 1
    filas, corre, suyo = [], azar.randint(0, 1), 4 * azar.randrange(24)

    def perfil(v):
        return (raiz + (1 - raiz) * math.sin(min(1, v / gorda) * math.pi / 2)) if v < gorda else math.cos(((v - gorda) / (1 - gorda)) ** 1.5 * math.pi / 2) ** .8

    def orilla(i, lado):
        v = i / n
        if i in (0, n):
            return min(1, v), perfil(v)
        diente = (i + corre + (lado > 0)) % 2
        v2 = min(.985, v + (.75 if diente else -.20) / n)
        return v2, perfil(v2) * (1.0 + .10 * azar.random() if diente else 1 - muerde * (.6 + .8 * azar.random()))
    for i in range(n + 1):
        v = i / n
        p, nor, lat = eje(v)
        fila = [(p + nor * grueso * (1 - .6 * v), 0.0, v), (p - nor * grueso * .5, 0.0, v)]
        for lado in (-1, 1):
            v2, w = orilla(i, lado)
            q, nor2, lat2 = eje(v2)
            w = 0 if i == n else w
            fila.append((q + lat2 * lado * ancho * w - nor2 * ancho * comba * w * w, lado * (.25 + .75 * w), v2))
        filas.append(fila)
    for m, centro, giro in ((haz, 0, False), (enves, 1, True)):
        base = len(m.V)
        for i, f in enumerate(filas):
            for k in (2, centro, 3):
                m.V.append(f[k][0])
                m.W.append(pesos(f[k][2]))
        for i in range(n):
            for a in (0, 1):
                q = [(i, a), (i, a + 1), (i + 1, a + 1), (i + 1, a)]
                if i == n - 1:
                    q = q[:3]
                if not giro:
                    q.reverse()
                m.F.append(tuple(base + r * 3 + s for r, s in q))
                m.L.append([(filas[r][(2, centro, 3)[s]][1] + suyo, filas[r][(2, centro, 3)[s]][2]) for r, s in q])


def mechon(m, p, va, normal, largo, ancho, pesos, cae=(0, 0, -1), dobla=.35, tramos=4):
    """Mechón de pelo de tres caras que acaba en punta. va: hacia dónde sale; cae: hacia dónde se va venciendo."""
    p, va, normal, cae = Vector(p), Vector(va).normalized(), Vector(normal).normalized(), Vector(cae)
    base, pts, d = len(m.V), [p - va * ancho * .8], va
    for _ in range(tramos):
        pts.append(pts[-1] + d * largo / tramos)
        d = (d + cae * dobla / tramos * 1.6).normalized()
    for i, q in enumerate(pts[:-1]):
        t = (pts[i + 1] - q).normalized()
        lat = t.cross(normal).normalized()
        nor = lat.cross(t)
        w = ancho * (1 - (i / tramos) ** 1.6) * (.75 if i == 0 else 1)
        for a, b in ((-1, -.25), (0, .55), (1, -.25)):
            m.V.append(q + lat * a * w + nor * b * w)
            m.W.append(pesos)
    m.V.append(pts[-1])
    m.W.append(pesos)
    for i in range(tramos - 1):
        for a in range(3):
            b = (a + 1) % 3
            m.F.append((base + i * 3 + a, base + i * 3 + b, base + i * 3 + 3 + b, base + i * 3 + 3 + a))
            m.L.append([(a * ancho, i * largo / tramos), (a * ancho + ancho, i * largo / tramos), (a * ancho + ancho, (i + 1) * largo / tramos), (a * ancho, (i + 1) * largo / tramos)])
    fin, o = len(m.V) - 1, base + (tramos - 1) * 3
    for a in range(3):
        m.F.append((o + a, o + (a + 1) % 3, fin))
        m.L.append([(a * ancho, (tramos - 1) * largo / tramos), (a * ancho + ancho, (tramos - 1) * largo / tramos), (a * ancho + ancho / 2, largo)])
