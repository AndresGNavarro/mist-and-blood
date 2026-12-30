"""Peso y arrastre para lo que cuelga: se calcula una vez por animación y queda guardado en sus cuadros.
El juego no simula nada. Sirve para cadenas de tela de dos tramos y para un peso al extremo de una cadena."""
import math
import numpy as np

HZ, MUESTRAS = 240, 48
G = np.array([0, 0, -9.81])


def fina(A, n, ciclo):
    """Pasa una lista de muestras (tiempo primero) a n cuadros por muestra, con curva suave."""
    A = np.asarray(A, float)
    if ciclo:
        E = np.concatenate([A[-2:-1], A, A[1:2]])
    else:
        E = np.concatenate([A[:1], A, A[-1:]])
    t = (np.arange(n) / n).reshape(-1, *[1] * (A.ndim - 1))
    p, q, r, s = E[:-3, None], E[1:-2, None], E[2:-1, None], E[3:, None]
    B = q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))
    return np.concatenate([B.reshape(-1, *A.shape[1:]), A[-1:]])


def uni(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def colgar(raiz, marco, forma, tope, aire, ciclo, freno=7.0, vuelve=22.0, vuela=.75):
    """Cadenas de tela. Por cuadro: raiz (N,3), marco (N,3,3) con ejes [afuera, a lo largo, arriba], tope (N,2) en radianes y aire (3).
    vuela: cuánto puede levantarse, en radianes, por encima de lo que la sostiene.
    forma: (largo, ángulo) de cada tramo en reposo, medidos desde la vertical hacia afuera. Devuelve las direcciones (cuadros, N, 2, 3)."""
    largo, cae = forma[..., 0], forma[..., 1]
    N, dt, T = len(largo), 1 / HZ, len(raiz)

    def limita(x, p, R, l, lo, hi):
        q = np.einsum('nji,nj->ni', R, x - p) / l[:, None]
        q = uni(q)
        lado = np.clip(q[:, 1], -.32, .32)
        a = np.clip(np.arctan2(q[:, 0], -q[:, 2]), lo, hi)
        k = np.sqrt(1 - lado ** 2)
        return p + np.einsum('nij,nj->ni', R, np.stack([np.sin(a) * k, lado, -np.cos(a) * k], 1)) * l[:, None]

    def propia(R, i):
        a = cae[:, i]
        return np.einsum('nij,nj->ni', R, np.stack([np.sin(a), a * 0, -np.cos(a)], 1))
    x = [raiz[0] + propia(marco[0], 0) * largo[:, :1]]
    x.append(x[0] + propia(marco[0], 1) * largo[:, 1:])
    antes = [v.copy() for v in x]
    vueltas = max(2, math.ceil(4.0 * HZ / T)) if ciclo else 1
    guion = [0] * (HZ // 2) + list(range(T)) if not ciclo else [f for _ in range(vueltas) for f in range(T - 1)] + [T - 1]
    sale = np.zeros((T, N, 2, 3))
    baja = math.exp(-freno * dt)
    for f in guion:
        p, R = raiz[f], marco[f]
        meta = [p + propia(R, 0) * largo[:, :1]]
        meta.append(meta[0] + propia(R, 1) * largo[:, 1:])
        for i in (0, 1):
            v = x[i] - antes[i]
            antes[i] = x[i]
            x[i] = x[i] + v * baja + (G + 2.2 * aire[f] + vuelve * (meta[i] - x[i])) * dt * dt
        x[0] = limita(x[0], p, R, largo[:, 0], cae[:, 0] + tope[f][:, 0], cae[:, 0] + tope[f][:, 0] + vuela)
        x[1] = limita(x[1], x[0], R, largo[:, 1], cae[:, 1] + tope[f][:, 1], cae[:, 1] + tope[f][:, 1] + vuela * 1.3)
        sale[f] = np.stack([uni(x[0] - p), uni(x[1] - x[0])], 1)
    return sale


def pendulo(mano, largo, guia, cuanto, empuja, freno, choca, ciclo):
    """Un peso colgado de la mano. guia: hacia dónde lo lleva quien lo blande; cuanto: de 0, cae libre, a 1, lo manda la mano.
    choca(punto, cuadro) lo saca de donde no cabe. Devuelve la dirección de la cadena en cada cuadro."""
    dt, T = 1 / HZ, len(mano)
    x = mano[0] + uni(guia[0]) * largo
    antes = x.copy()
    vueltas = max(3, math.ceil(9.0 * HZ / T)) if ciclo else 1
    guion = [f for _ in range(vueltas) for f in range(T - 1)] + [T - 1] if ciclo else [0] * (HZ // 2) + list(range(T))
    sale = np.zeros((T, 3))
    for f in guion:
        v = x - antes
        antes = x
        x = x + v * math.exp(-freno[f] * dt) + (G + empuja[f]) * dt * dt
        if cuanto[f] > 0:
            x = x + (mano[f] + uni(guia[f]) * largo - x) * (1 - math.exp(-cuanto[f] * dt * 75))
        x = mano[f] + uni(x - mano[f]) * largo
        y = choca(x, f)
        if y is not x:
            libre = x
            x = mano[f] + uni(y - mano[f]) * largo
            antes = antes + .85 * (x - libre)  # la tela lo aparta sin aventarlo
        sale[f] = uni(x - mano[f])
    return sale
