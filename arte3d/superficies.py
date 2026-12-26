"""Texturas del pueblo hechas por código: cada una nace de un relieve, así que color, brillo y sombras coinciden.
Se repiten sin costura. Uso: npm run edificios -- texturas"""
import math
import os
import sys
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.abspath(os.path.join(AQUI, '../public/pueblo'))


def frecuencias(N, M):
    return np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(M)[None, :] * M


def ruido(N, semilla, f0, f1, caida=1.0, ax=1.0, ay=1.0, M=None):
    """Ruido que se repite, con detalles entre f0 y f1 por lado. ax y ay lo estiran. Queda con media 0 y desviación 1."""
    M = M or N
    fy, fx = frecuencias(N, M)
    k = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2) + 1e-6
    filtro = k ** -caida * (1 / (1 + (f0 / k) ** 6)) * np.exp(-(k / f1) ** 2)
    filtro[0, 0] = 0
    r = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(semilla).standard_normal((N, M))) * filtro, s=(N, M))
    return (r / r.std()).astype(np.float32)


def borroso(a, s):
    fy, fx = frecuencias(*a.shape)
    N, M = a.shape
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (math.pi * s) ** 2 * ((fx / M) ** 2 + (fy / N) ** 2)), s=a.shape).astype(np.float32)


def tramo(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mezcla(a, b, t):
    return a + (b - a) * t


def color(*c):
    return np.array(c, np.float32) / 255


def tinte(base, otro, t):
    return base + (otro - base) * t[..., None]


def cavidad(h, escalas=(3, 9, 28)):
    """Qué tan hundido está cada punto respecto a su alrededor: 0 en el fondo, 1 en lo alto."""
    s = sum(np.clip(borroso(h, e) - h, 0, None) / (e ** .5) for e in escalas)
    return np.exp(-s * 9)


def celdas(N, centros, medias, p=2.6, ondas=None):
    """Reparte la superficie entre piedras. Devuelve cercanía al borde y número de piedra."""
    f1, f2, quien = np.full((N, N), 9., np.float32), np.full((N, N), 9., np.float32), np.zeros((N, N), np.int32)
    ox, oy = ondas
    for i, ((cx, cy), (a, b)) in enumerate(zip(centros, medias)):
        rx, ry = int(a * 2.6) + 30, int(b * 2.6) + 30
        xs, ys = np.arange(int(cx) - rx, int(cx) + rx), np.arange(int(cy) - ry, int(cy) + ry)
        I = np.ix_(ys % N, xs % N)
        q = ((np.abs(xs[None, :] - cx + ox[I]) / a) ** p + (np.abs(ys[:, None] - cy + oy[I]) / b) ** p) ** (1 / p)
        v1, v2 = f1[I], f2[I]
        gana = q < v1
        f2[I] = np.where(gana, v1, np.minimum(v2, q))
        f1[I] = np.where(gana, q, v1)
        quien[I] = np.where(gana, i, quien[I])
    return f2 - f1, quien


def pajas(N, M, cuantas, largo, ancho, semilla, desorden, tonos, caidas=None, envuelve=True):
    """Dibuja pajas una por una, cada una con su altura, para que se tapen de verdad. Corren de arriba hacia abajo."""
    g = np.random.default_rng(semilla)
    h, c = np.zeros((N, M), np.float32), np.zeros((N, M, 3), np.float32)
    x0, y0 = g.uniform(0, M, cuantas), (g.uniform(0, N, cuantas) if caidas is None else g.uniform(-8, 30, cuantas))
    l, w = g.uniform(*largo, cuantas), g.uniform(*ancho, cuantas)
    giro, curva = g.normal(0, desorden, cuantas), g.normal(0, desorden * .5, cuantas)
    base = np.sort(g.uniform(0, 1, cuantas)) if caidas is None else g.uniform(0, 1, cuantas)
    paleta = np.array(tonos, np.float32) / 255
    tono = paleta[g.integers(0, len(paleta), cuantas)] * g.uniform(.72, 1.18, (cuantas, 1))
    for i in range(cuantas):
        n, r = int(l[i]), int(w[i]) + 1
        s = np.arange(n)
        t = s / n
        cx = x0[i] + s * giro[i] + n * curva[i] * t * t
        ix = cx.astype(int)[:, None] + np.arange(-r, r + 1)[None, :]
        grosor = w[i] * np.minimum(1, (1 - t) * 6 + .25)[:, None]
        d = np.abs(ix - cx[:, None]) / grosor
        perfil = np.sqrt(np.clip(1 - d * d, 0, 1))
        z = (base[i] * .8 + .012 * w[i] * perfil + .05 * t[:, None] + .02) * (d < 1)
        iy = (y0[i] + s).astype(int)[:, None]
        if not envuelve:
            z = z * ((iy >= 0) & (iy < N))
        iy, ix = np.broadcast_to(iy % N, ix.shape), ix % M
        gana = z > h[iy, ix]
        a, b = iy[gana], ix[gana]
        h[a, b] = z[gana]
        c[a, b] = (tono[i] * (.62 + .45 * perfil + .10 * np.sin(s * .05 + i)[:, None] - .22 * (t[:, None] > .93))[..., None])[gana]
    return h, c


# ---------- cada superficie devuelve color, relieve, brusquedad y fuerza del relieve ----------
def paja(N=2048):
    tonos = [(112, 97, 72), (88, 75, 56), (134, 116, 84), (70, 60, 47), (101, 92, 78), (122, 108, 88), (56, 48, 39), (148, 128, 92)]
    h, c = pajas(N, N, 30000, (150, 430), (3.2, 6.4), 3, .075, tonos)
    manchas = ruido(N, 5, 2, 24, 1.4)
    c = c * (1 + .13 * manchas)[..., None]
    c = tinte(c, color(52, 50, 44), tramo(.6, 1.9, ruido(N, 6, 3, 30, 1.2)) * .55)  # humedad
    cav = cavidad(h, (4, 12))
    return c * (.45 + .55 * cav)[..., None], h, .93 - .10 * tramo(.2, 1.6, manchas), 2.6


def piedra(N=2048):
    g = np.random.default_rng(12)
    filas, centros, medias = 9, [], []
    altos = g.uniform(.72, 1.3, filas)
    altos = altos / altos.sum() * N
    y = 0
    for a in altos:
        anchos = g.uniform(.7, 1.9, int(round(N / (a * 1.45)))) 
        anchos = anchos / anchos.sum() * N
        x = g.uniform(0, N)
        for w in anchos:
            centros.append((x + w / 2, y + a / 2 + g.normal(0, a * .07)))
            medias.append((w / 2, a / 2 * g.uniform(.88, 1.12)))
            x += w
        y += a
    onda = [ruido(N, 20 + i, 5, 60, 1.5) * 9 for i in (0, 1)]
    borde, quien = celdas(N, [(cx % N, cy % N) for cx, cy in centros], medias, 2.7, onda)
    dentro = tramo(.05, .16, borde + .012 * ruido(N, 23, 20, 200, .8))
    lomo = tramo(.03, .75, borde) ** .55
    n = len(centros)
    facetas, fino = ruido(N, 24, 7, 60, 1.5), ruido(N, 25, 30, 700, .9)
    h = dentro * (.34 * lomo + .13 * g.uniform(0, 1, n)[quien] + .055 * facetas + .018 * fino) + .02 * (1 - dentro) * ruido(N, 26, 30, 500, .7)
    paleta = np.array([(122, 116, 105), (106, 103, 97), (130, 121, 104), (98, 95, 90), (136, 129, 116), (114, 105, 91), (116, 114, 108), (103, 96, 85)], np.float32) / 255
    c = (paleta[g.integers(0, 8, n)] * g.uniform(.84, 1.13, (n, 1)))[quien]
    c = c * (1 + .10 * facetas + .10 * fino)[..., None]
    liquen = tramo(1.1, 1.7, ruido(N, 27, 14, 240, 1.0)) * tramo(-.2, .9, ruido(N, 28, 2, 12, 1.2)) * dentro
    c = tinte(c, color(164, 160, 136), liquen * .55)
    c = tinte(color(66, 59, 49) * (1 + .16 * ruido(N, 29, 20, 500, .8))[..., None], c, dentro)
    cav = cavidad(h, (4, 14, 40))
    mojado = tramo(0, 1.4, ruido(N, 30, 2, 20, 1.3))
    return c * (.42 + .58 * cav)[..., None] * (1 - .14 * mojado)[..., None], h, .90 - .26 * mojado * dentro, 5.0


def yeso(N=1024):
    grande, fino, llana = ruido(N, 40, 3, 30, 1.5), ruido(N, 41, 20, 380, 1.0), ruido(N, 42, 6, 120, 1.2, .35, 1.6)
    c = color(194, 185, 167) * (1 + .055 * grande + .035 * fino + .03 * llana)[..., None]
    c = tinte(c, color(146, 131, 108), tramo(.3, 2.1, ruido(N, 43, 2, 16, 1.3, .8, 2.4)) * .42)  # escurridos
    g = np.random.default_rng(44)
    pts = [(g.uniform(0, N), g.uniform(0, N)) for _ in range(16)]
    grieta, _ = celdas(N, pts, [(N / 6, N / 6)] * 16, 2.0, [ruido(N, 45 + i, 6, 90, 1.3) * 16 for i in (0, 1)])
    raja = tramo(.014, .003, grieta) * tramo(-.1, .9, ruido(N, 47, 2, 9, 1.0))
    roto = tramo(2.15, 2.35, ruido(N, 48, 3, 60, 1.5))  # el barro que asoma donde se cayó el encalado
    fibra = ruido(N, 49, 20, 300, .8, .25, 1.4)
    c = tinte(c, color(126, 103, 78) * (1 + .17 * fibra)[..., None], roto)
    c = tinte(c, color(66, 56, 46), raja * .8)
    h = .05 * grande + .02 * fino + .03 * llana - .10 * raja - .16 * roto + .03 * roto * fibra
    return c * (.62 + .38 * cavidad(h, (3, 10)))[..., None], h, .94 - .08 * roto, 2.6


def madera(N=2048):
    M = N
    onda = ruido(N, 60, 2, 14, 1.6, 2.5, .8, M) * 14
    filas = (np.arange(N)[:, None] + onda).astype(int) % N
    col = np.arange(M)[None, :]
    veta, hebra = ruido(N, 61, 10, 300, .8, 16, .8, M)[filas, col], ruido(N, 62, 60, 900, .5, 30, 1, M)[filas, col]
    raja = tramo(1.8, 2.6, ruido(N, 63, 14, 260, .7, 13, .9, M)[filas, col])
    manchas = ruido(N, 64, 2, 24, 1.4)
    h = .09 * veta + .025 * hebra - .36 * raja
    c = color(100, 82, 66) * (1 + .15 * veta + .07 * hebra + .10 * manchas)[..., None]
    c = tinte(c, color(128, 116, 101), tramo(.3, 2.0, veta + .6 * manchas) * .5)  # gris de la intemperie
    c = tinte(c, color(30, 23, 18), raja * .85)
    return c * (.55 + .45 * cavidad(h, (2, 6)))[..., None], h, .84 - .12 * tramo(.2, 1.6, manchas), 2.4


def roca(N=1024):
    lomas, facetas, fino = ruido(N, 70, 3, 40, 1.6), np.abs(ruido(N, 71, 5, 80, 1.4)), ruido(N, 72, 20, 480, .9)
    raja = tramo(.07, .0, np.abs(ruido(N, 73, 3, 50, 1.6))) * tramo(.2, 1.2, ruido(N, 74, 2, 10, 1.0))
    h = .16 * lomas - .14 * facetas + .035 * fino - .25 * raja
    c = color(122, 119, 112) * (1 + .11 * lomas + .11 * fino - .06 * facetas)[..., None]
    c = tinte(c, color(134, 120, 98), tramo(.2, 1.7, ruido(N, 75, 2, 18, 1.3)) * .45)
    c = tinte(c, color(168, 165, 146), tramo(1.0, 1.6, ruido(N, 76, 12, 200, .9)) * .5)
    c = tinte(c, color(40, 36, 32), raja * .8)
    return c * (.5 + .5 * cavidad(h, (3, 10, 26)))[..., None], h, .86 - .16 * tramo(0, 1.5, lomas), 3.4


def sellar(N, cuantos, radio, semilla):
    """Recorre lugares al azar con giro. Da el recuadro que toca cada uno y sus coordenadas propias en pixeles."""
    g = np.random.default_rng(semilla)
    for i in range(cuantos):
        r = g.uniform(*radio)
        n, a, cx, cy = int(r * 2.2) + 2, g.uniform(0, 2 * math.pi), int(g.uniform(0, N)), int(g.uniform(0, N))
        y, x = np.mgrid[-n:n, -n:n].astype(np.float32)
        yield i, r, np.ix_((cy + np.arange(-n, n)) % N, (cx + np.arange(-n, n)) % N), x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a), g


def lodo(N=2048):
    """Lodo pisado: terrones, huellas de botas y pezuñas, guijarros y restos de paja. Un lado mide 3.2 m."""
    grumos, medio, fino = ruido(N, 101, 5, 34, 1.5), ruido(N, 102, 18, 150, 1.3), ruido(N, 103, 80, 900, .8)
    terron = np.abs(ruido(N, 104, 9, 70, 1.5))
    h = .16 * grumos + .13 * medio + .22 * np.sqrt(terron) + .022 * fino
    for i, r, I, x, y, g in sellar(N, 62, (62, 92), 105):  # botas: suela y tacón, con el borde levantado
        q = np.minimum(np.hypot(x / r, y / (r * .36)), np.hypot((x + r * .93) / (r * .34), y / (r * .29)))
        honda = g.uniform(.5, .95)
        dibujo = .10 * np.sin(x * .34) * (q < .85)
        h[I] += (-honda * tramo(1.02, .74, q) + .22 * np.exp(-((q - 1.16) / .13) ** 2) + dibujo) * tramo(2.0, 1.4, q)
    for i, r, I, x, y, g in sellar(N, 44, (32, 44), 106):  # pezuñas
        q = np.hypot(x / r, y / (r * .86))
        h[I] += -.75 * tramo(1, .72, q) * tramo(.03, .16, np.abs(y) / r) + .24 * np.exp(-((q - 1.18) / .14) ** 2)
    hondo = borroso(h, 5)
    seco = tramo(-.55, 1.0, hondo + .10 * medio)
    c = tinte(color(56, 46, 39), color(94, 80, 67), seco) * (1 + .09 * medio + .10 * fino)[..., None]
    c = tinte(c, color(86, 82, 76), tramo(.3, 1.9, ruido(N, 107, 2, 14, 1.3)) * .45)
    paleta = np.array([(118, 112, 103), (96, 92, 87), (128, 115, 97), (82, 74, 66), (140, 133, 122)], np.float32) / 255
    for i, r, I, x, y, g in list(sellar(N, 1500, (4, 11), 108)) + list(sellar(N, 170, (12, 27), 109)):
        q = np.hypot(x / r, y / (r * g.uniform(.62, .95)))
        n = len(q) // 2
        alto = hondo[I][n, n] + (.10 + .011 * r) * np.sqrt(np.clip(1 - q * q, 0, 1)) - .07
        gana = (alto > h[I]) & (q < 1)
        a = h[I]; a[gana] = alto[gana]; h[I] = a
        b = c[I]; b[gana] = (paleta[g.integers(0, 5)] * g.uniform(.7, 1.1) * (1 + .08 * fino[I][..., None]))[gana]; c[I] = b
    for k, giro in enumerate((0, 1)):  # paja tirada, medio hundida
        hp, cp = pajas(N, N, 330, (50, 190), (1.6, 3.0), 110 + k, .7, [(134, 114, 80), (112, 95, 68), (150, 131, 94), (88, 74, 55)])
        if giro:
            hp, cp = hp.T, cp.transpose(1, 0, 2)
        asoma = (hp > 0) & (medio + grumos > -.7)
        h = np.where(asoma, hondo + .10, h).astype(np.float32)
        c = np.where(asoma[..., None], cp * .86, c)
    return c * (.42 + .58 * cavidad(h * .30, (3, 10, 30)))[..., None], h, None, .52


def pasto(N=2048):
    """Hierba seca aplastada, con musgo y tierra asomando. Un lado mide 2.6 m."""
    tonos = [(134, 118, 80), (112, 101, 66), (92, 90, 54), (76, 78, 46), (150, 134, 95), (84, 71, 50), (118, 98, 66), (100, 104, 62)]
    capasH, capasC = [], []
    for k in range(4):  # cada mechón se acuesta hacia un lado distinto
        hp, cp = pajas(N, N, 9500, (90, 260), (2.0, 4.6), 120 + k, .45, tonos)
        capasH.append(np.rot90(hp, k)); capasC.append(np.rot90(cp, k))
    peso = np.stack([ruido(N, 130 + k, 3, 26, 1.3) * .22 for k in range(4)])
    alto = np.stack(capasH) + np.where(np.stack(capasH) > 0, peso, -1)
    quien = alto.argmax(0)
    h = np.take_along_axis(alto, quien[None], 0)[0]
    c = np.take_along_axis(np.stack(capasC), quien[None, ..., None], 0)[0]
    lomas, fino = ruido(N, 140, 4, 30, 1.4), ruido(N, 141, 40, 700, .8)
    h = np.maximum(h, -.1) + .22 * lomas
    musgo = tramo(.75, 1.5, ruido(N, 142, 4, 60, 1.2) - .35 * lomas)
    c = tinte(c, color(62, 68, 34) * (1 + .22 * fino)[..., None], musgo * .8)
    tierra = tramo(.95, 1.6, ruido(N, 143, 3, 50, 1.3) - .5 * lomas) * (1 - musgo)
    c = tinte(c, color(64, 52, 42) * (1 + .16 * fino)[..., None], tierra * .8)
    h = h - .10 * tierra + .03 * fino * np.maximum(musgo, tierra)
    c = c * (1 + .10 * ruido(N, 144, 2, 12, 1.4))[..., None]
    return c * (.34 + .66 * cavidad(h * .55, (3, 9, 24)))[..., None], h, None, .62


def empedrado(N=2048):
    """Piedras de río hincadas en el lodo, gastadas al centro por el paso. Un lado mide 3.4 m."""
    g = np.random.default_rng(170)
    n = 15
    paso = N / n
    centros, medias = [], []
    for j in range(n):
        for i in range(n):
            centros.append((((i + .5 * (j % 2) + g.uniform(-.22, .22)) * paso) % N, ((j + .5 + g.uniform(-.20, .20)) * paso) % N))
            medias.append((paso * g.uniform(.44, .66), paso * g.uniform(.40, .56)))
    borde, quien = celdas(N, centros, medias, 2.3, [ruido(N, 171 + i, 5, 60, 1.5) * 9 for i in (0, 1)])
    dentro = tramo(.10, .24, borde + .02 * ruido(N, 173, 20, 200, .8))
    lomo = tramo(.06, .85, borde) ** .6
    k = len(centros)
    fino, medio = ruido(N, 174, 40, 800, .9), ruido(N, 175, 10, 90, 1.3)
    h = dentro * (.42 * lomo + .20 * g.uniform(0, 1, k)[quien] + .035 * medio + .012 * fino) + .03 * (1 - dentro) * medio
    paleta = np.array([(118, 114, 107), (102, 101, 98), (128, 119, 104), (94, 92, 89), (134, 128, 118), (110, 100, 88), (112, 113, 111)], np.float32) / 255
    c = (paleta[g.integers(0, 7, k)] * g.uniform(.80, 1.12, (k, 1)))[quien] * (1 + .08 * medio + .09 * fino)[..., None]
    c = tinte(color(58, 48, 40) * (1 + .14 * ruido(N, 176, 20, 500, .8))[..., None], c, dentro)
    musgo = (1 - tramo(.10, .42, borde)) * tramo(.2, 1.3, ruido(N, 177, 3, 24, 1.2))
    c = tinte(c, color(66, 72, 40) * (1 + .2 * fino)[..., None], musgo * .7)
    return c * (.36 + .64 * cavidad(h * .8, (4, 14, 36)))[..., None], h, None, 1.5


def lona(N=1024):
    """Tela burda de los toldos y costales: trama, remiendos de color y manchas de lluvia. Se tiñe con el color de cada pieza."""
    y, x = np.mgrid[0:N, 0:N] / N * TRAMA * 2 * math.pi
    grueso = 1 + .25 * ruido(N, 190, 20, 200, .8)
    trama = np.maximum(np.sin(x) * np.sign(np.sin(y * .5)), np.sin(y) * np.sign(np.sin(x * .5))) * grueso
    arruga, mancha = ruido(N, 191, 2, 18, 1.6), ruido(N, 192, 1, 160, 1.7)
    c = color(196, 190, 178) * (1 + .07 * trama + .06 * arruga)[..., None]
    c = tinte(c, color(132, 122, 108), tramo(-.6, 2.6, mancha) * .6)
    return c, .05 * trama + .30 * arruga, .95, .7


def corteza(N=2048):
    """Corteza de sauce viejo: costillas gruesas que se trenzan a lo largo (u) y surcos hondos. Un lado mide 1.3 m."""
    ox, oy = (ruido(N, 150 + i, 2, 14, 1.6) * 13 for i in (0, 1))
    fy, fx = (np.arange(N)[:, None] + oy).astype(int) % N, (np.arange(N)[None, :] + ox).astype(int) % N
    a, b = ruido(N, 152, 9, 60, 1.1, 5.2, 1)[fy, fx], ruido(N, 153, 22, 140, 1.0, 4.2, 1)[fy, fx]
    fibra, fino, medio = ruido(N, 154, 40, 700, .7, 7, 1)[fy, fx], ruido(N, 155, 50, 900, .8), ruido(N, 156, 6, 60, 1.4)
    surco, grieta = tramo(.52, .0, np.abs(a)), tramo(.34, .0, np.abs(b)) * tramo(.15, .8, np.abs(a))
    corte = tramo(.10, .0, np.abs(ruido(N, 157, 8, 70, 1.3, .8, 2.6))) * (1 - surco)
    lomo = np.sqrt(np.clip(np.abs(a), 0, 2.2) / 2.2)
    h = .62 * lomo - .36 * surco - .17 * grieta - .10 * corte + .045 * fibra + .02 * fino + .05 * medio
    c = tinte(color(46, 38, 31), color(112, 101, 87), tramo(-.25, .55, h)) * (1 + .10 * fibra + .08 * fino)[..., None]
    c = tinte(c, color(128, 122, 108), tramo(.5, 1.8, ruido(N, 158, 3, 30, 1.2) + .8 * lomo) * .4)
    c = tinte(c, color(150, 150, 128), tramo(1.25, 1.8, ruido(N, 159, 14, 220, 1.0)) * (1 - surco) * .55)  # liquen
    return c * (.32 + .68 * cavidad(h, (4, 12, 34)))[..., None], h, .93 - .12 * tramo(.2, 1.6, medio), 2.6


def fleco(N=256, M=1024):
    h, c = pajas(N, M, 1700, (50, 250), (1.8, 3.4), 80, .11, [(118, 101, 74), (90, 77, 57), (140, 120, 87), (72, 61, 47), (104, 94, 78)], caidas=True, envuelve=False)
    cubre = (h > 0).astype(np.float32)
    lleno = c.copy()
    for s in (2, 6, 20):  # el color se extiende fuera de la paja para que el borde no salga oscuro
        b = borroso(cubre, s) + 1e-4
        lleno = np.where((lleno.sum(-1) > 0)[..., None], lleno, np.clip(np.stack([borroso(c[..., i], s) for i in range(3)], -1) / b[..., None], 0, 1) * (b > .02)[..., None])
    return lleno, h, cubre


def ventana(N=256):
    """Vidrio emplomado con la lumbre de adentro: más viva abajo y al centro."""
    y, x = np.mgrid[0:N, 0:N] / N
    v = 1 - y
    fuego = np.exp(-((x - .5) / .42) ** 2 - ((v - .30) / .42) ** 2) + .22
    vidrio = 1 + .06 * ruido(N, 90, 3, 30, 1.0)
    ix, iy = np.floor(x * 3), np.floor(y * 4)
    vidrio = vidrio * (.82 + .36 * np.random.default_rng(91).uniform(0, 1, (4, 3))[iy.astype(int), ix.astype(int)])
    plomo = np.minimum(np.abs((x * 3 + .5) % 1 - .5) / 3, np.abs((y * 4 + .5) % 1 - .5) / 4)
    luz = np.clip(fuego * vidrio, 0, 1.2) * tramo(.008, .020, plomo)
    c = np.stack([np.clip(luz * 1.05, 0, 1), np.clip(luz ** 1.35 * .66, 0, 1), np.clip(luz ** 2.1 * .30, 0, 1)], -1)
    return c.astype(np.float32)


# ---------- salida ----------
def normales(h, fuerza):
    """Mapa de normales. Las filas van de arriba hacia abajo, así que el verde se invierte."""
    k = fuerza * h.shape[1] / 256
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5


def guardar(nombre, a, calidad=88):
    a = np.clip(a, 0, 1).astype(np.float32)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, -1)
    os.makedirs(SALIDA, exist_ok=True)
    ruta = os.path.join(SALIDA, f'{nombre}.webp')
    try:
        import bpy
    except ImportError:
        from PIL import Image
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(ruta, quality=calidad, method=4)
        return
    alfa = a.shape[2] == 4
    im = bpy.data.images.new(nombre, a.shape[1], a.shape[0], alpha=alfa)
    im.alpha_mode = 'STRAIGHT'
    px = np.ones((*a.shape[:2], 4), np.float32)
    px[..., :a.shape[2]] = a
    im.pixels.foreach_set(px[::-1].ravel())
    im.file_format = 'WEBP'
    im.save(filepath=ruta, quality=calidad)


def hacer(nombre):
    if nombre == 'fleco':
        c, h, cubre = fleco()
        guardar('fleco', np.concatenate([c, cubre[..., None]], -1), 90)
    elif nombre == 'ventana':
        guardar('ventana', ventana(), 90)
    else:
        c, h, bruto, fuerza = globals()[nombre]()
        guardar(nombre, c, 86)
        guardar(f'{nombre}_relieve', normales(h, fuerza), 82 if bruto is None else 90)
        if bruto is None:  # el suelo mezcla lodo, pasto y agua según la altura
            a, b = np.percentile(h, (.5, 99.5))
            guardar(f'{nombre}_altura', borroso((h - a) / (b - a), 1.2)[::2, ::2], 88)
        else:
            guardar(f'{nombre}_brillo', np.broadcast_to(bruto, h.shape)[::2, ::2], 80)


TRAMA = 150  # hilos por lado de la lona
TODAS = ('paja', 'piedra', 'yeso', 'madera', 'roca', 'lodo', 'pasto', 'empedrado', 'corteza', 'lona', 'fleco', 'ventana')
if __name__ == '__main__':
    for n in (sys.argv[1:] if __name__ == '__main__' and sys.argv[1:] and sys.argv[1] in TODAS else TODAS):
        hacer(n)
