"""Los instrumentos del juego, hechos con sumas de ondas: arpa, laúd, flauta, viola de arco, coro, zanfona, campana y tambor.
Cada uno recibe notas (segundo, duración, altura, fuerza) y las suma a una pista mono. No usa grabaciones de nadie."""
import threading

import numpy as np

SR = 48000
_AZAR = threading.local()  # cada pista tiene su propio azar: así se tocan a la vez y siempre salen igual
_SEMI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def sembrar(n):
    _AZAR.r = np.random.default_rng(n)


def altura(n):
    """'Bb3' → 58, como en un teclado MIDI."""
    return _SEMI[n[0]] + n.count('#') - n[1:].count('b') + 12 * (int(n[-1]) + 1)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def suma(pista, t, y):
    i = int(round(t * SR))
    if i < 0:
        y, i = y[-i:], 0
    y = y[:len(pista) - i]
    pista[i:i + len(y)] += y


def filtra(y, curva):
    """Pasa el sonido por una curva de volumen según la frecuencia."""
    n = len(y) + SR // 4
    return np.fft.irfft(np.fft.rfft(y, n) * curva(np.fft.rfftfreq(n, 1 / SR)), n)[:len(y)]


def bajos(f, corte, orden=2):
    return 1 / np.sqrt(1 + (f / corte) ** (2 * orden))


def altos(f, corte, orden=2):
    return 1 / np.sqrt(1 + (corte / np.maximum(f, 1e-3)) ** (2 * orden))


def banda(f, centro, ancho):
    return np.exp(-.5 * ((f - centro) / ancho) ** 2)


def lento(n, cada):
    """Azar que cambia despacio, de -1 a 1: el pulso de una mano o de un aliento."""
    p = _AZAR.r.uniform(-1, 1, int(n / SR / cada) + 3)
    x = np.arange(n) / SR / cada
    i = x.astype(int)
    k = x - i
    k = k * k * (3 - 2 * k)
    return p[i] * (1 - k) + p[i + 1] * k


# ---------- cuerdas pulsadas ----------
def _cuerda(m, dura, brillo, toque, hechas):
    clave = (m, brillo)
    if clave not in hechas:
        f, t = hz(m), np.arange(int(dura * 2.6 * SR)) / SR
        y = np.zeros(len(t))
        for k in range(1, min(34, int(11000 / f)) + 1):
            fk = f * k * np.sqrt(1 + 9e-5 * k * k)
            a = abs(np.sin(np.pi * k * toque)) / k ** (1.45 - brillo)
            tau = dura * (220 / f) ** .35 / (1 + .11 * k * (f / 220) ** .5)
            for de, peso in ((0, .62), (.35 + .05 * k, .38)):  # la cuerda vibra en dos planos casi iguales
                y += a * peso * np.exp(-t / tau) * np.sin(2 * np.pi * (fk + de) * t + k)
        ruido = _AZAR.r.normal(size=int(.03 * SR)) * np.exp(-np.arange(int(.03 * SR)) / SR / .005)
        y[:len(ruido)] += filtra(ruido, lambda q: banda(q, 1800, 1400)) * .10
        y *= 1 - np.exp(-t / .0012)
        y *= np.clip((t[-1] - t) / .2, 0, 1)
        hechas[clave] = y / np.abs(y).max()
    return hechas[clave]


def pulsada(pista, notas, dura=1.5, brillo=.25, toque=.28, humano=.007):
    hechas = {}
    for t, _, m, v in notas:
        paso = round(brillo + (v - .7) * .5, 1)  # más fuerte suena más brillante
        suma(pista, t + _AZAR.r.normal(0, humano), _cuerda(m, dura, paso, toque, hechas) * v * _AZAR.r.uniform(.9, 1.06))


# ---------- melodías ligadas: flauta y arco ----------
def _linea(n, notas, ataque, suelta, ligadura, respiro):
    """Altura y volumen de una melodía de una sola voz, sin cortes entre notas seguidas."""
    alto, vol, desde = np.zeros(n), np.zeros(n), np.zeros(n)
    notas = sorted(notas)
    for i, (t, d, m, v) in enumerate(notas):
        a, b = int(t * SR), min(n, int((t + d) * SR))
        sigue = i + 1 < len(notas) and notas[i + 1][0] - (t + d) < .03
        ligada = i > 0 and t - (notas[i - 1][0] + notas[i - 1][1]) < .03
        alto[a:] = m
        desde[a:] = np.arange(n - a) / SR
        x = np.arange(b - a) / SR
        e = v * (.80 + .20 * np.sin(np.pi * np.clip(x / max(d, .1), 0, 1)))
        e *= (respiro + (1 - respiro) * np.clip(x / .06, 0, 1)) if ligada else 1 - np.exp(-x / ataque)
        if sigue:
            e *= respiro + (1 - respiro) * np.clip((d - x) / .05, 0, 1)
        vol[a:b] = e
        if not sigue:
            cola = np.arange(min(n - b, int(suelta * 5 * SR))) / SR
            vol[b:b + len(cola)] = np.maximum(vol[b:b + len(cola)], e[-1] * np.exp(-cola / suelta))
    if notas:
        alto[:int(notas[0][0] * SR)] = notas[0][2]
    nucleo = np.hanning(int(ligadura * SR) | 1)
    alto = np.convolve(alto, nucleo / nucleo.sum(), 'same')
    suave = np.hanning(int(.02 * SR) | 1)
    return alto, np.convolve(vol, suave / suave.sum(), 'same'), desde


def _por_frases(toca):
    """Toca cada frase por separado, para no calcular los silencios."""
    def con_frases(pista, notas, **k):
        frase = []
        for i, x in enumerate(sorted(notas)):
            frase.append(x)
            if i + 1 == len(notas) or sorted(notas)[i + 1][0] - (x[0] + x[1]) > 1.2:
                a, b = max(0, int((frase[0][0] - .1) * SR)), min(len(pista), int((x[0] + x[1] + 1.0) * SR))
                trozo = np.zeros(b - a)
                toca(trozo, [(t - a / SR, d, m, v) for t, d, m, v in frase], **k)
                pista[a:b] += trozo
                frase = []
    return con_frases


@_por_frases
def flauta(pista, notas):
    n = len(pista)
    alto, vol, desde = _linea(n, notas, .045, .09, .035, .55)
    vib = np.clip((desde - .35) / .6, 0, 1) * np.sin(2 * np.pi * np.cumsum(4.7 + .5 * lento(n, 1.3)) / SR)
    f = hz(alto + .10 * vib + .04 * lento(n, .4))
    fase = 2 * np.pi * np.cumsum(f) / SR
    fuerza = vol * (1 + .10 * vib)
    y = np.zeros(n)
    for k, a in enumerate((1, .20, .15, .045, .035, .012), 1):
        y += a * np.sin(fase * k) * fuerza ** (1 + .35 * (k - 1))
    aire = filtra(_AZAR.r.normal(size=n), lambda q: banda(q, 1500, 900) + .4 * banda(q, 4200, 1800))
    pista += y * .55 + aire * vol * (.030 + .10 * np.exp(-desde / .035))


def _formantes(partes, piso=.0):
    def curva(f):
        return piso + sum(10 ** (db / 20) / np.sqrt(1 + ((f - c) / (w * .5)) ** 2) for c, db, w in partes)
    return curva


_CAJA = _formantes([(285, 0, 130), (470, -1, 170), (720, -5, 260), (1150, -7, 420), (2300, -9, 1100), (3300, -15, 1300)], .05)


@_por_frases
def arco(pista, notas, oscura=1.0, vibra=.11):
    """Viola de arco: dos cuerdas casi iguales, con el roce del arco."""
    n = len(pista)
    alto, vol, desde = _linea(n, notas, .10, .14, .05, .45)
    if not vol.any():
        return
    f0 = hz(alto[vol > 0].min())
    for lado in (-1, 1):
        vib = np.clip((desde - .25) / .7, 0, 1) * np.sin(2 * np.pi * np.cumsum(5.1 + .5 * lento(n, 1.1)) / SR + lado)
        f = hz(alto + vibra * vib + lado * .025 + .03 * lento(n, .23))
        fase = 2 * np.pi * np.cumsum(f) / SR
        reja = np.linspace(f.min(), f.max(), 400)
        for k in range(1, min(22, int(7000 / f0)) + 1):
            y = np.sin(fase * k + k * lado) * np.interp(f, reja, _CAJA(reja * k)) / k ** (.55 + .25 * oscura)
            pista += .30 * y * vol
    roce = filtra(_AZAR.r.normal(size=n), lambda q: banda(q, 2600, 1500))
    pista += roce * vol * .018 * (1 + .5 * lento(n, .05))


# ---------- coro y zanfona: muchas voces casi iguales ----------
_VOCALES = {
    'a_agudo': [(800, 0, 90), (1150, -5, 100), (2850, -24, 130), (3700, -26, 140), (4950, -50, 150)],
    'o_agudo': [(430, 0, 80), (820, -9, 90), (2700, -26, 110), (3500, -30, 130)],
    'a_grave': [(620, 0, 80), (1060, -7, 90), (2450, -12, 120), (2700, -12, 130), (3000, -22, 140)],
    'o_grave': [(400, 0, 60), (770, -11, 80), (2450, -21, 110), (2650, -21, 120)],
}
_REJA = np.arange(4097) / 4096


def _tabla(f, curva, caida):
    k = np.arange(1, int(7500 / f) + 1)
    y = (curva(f * k) / k ** caida * np.sin(2 * np.pi * np.outer(_REJA, k) + (k * k * .7))).sum(1)
    return y / np.sqrt((y ** 2).mean())


def coro(pistas, notas, vocal='o', cantan=5, ataque=.32, suelta=.45):
    """Varias gargantas por nota, cada una con su afinación, su vibrato y su lugar. `pistas` son la izquierda y la derecha."""
    for t, d, m, v in notas:
        curva = _formantes(_VOCALES[f"{vocal}_{'agudo' if m >= 59 else 'grave'}"], .004)
        n = int((d + suelta * 4) * SR)
        x = np.arange(n) / SR
        base = _tabla(hz(m), curva, .62)
        for c in range(cantan):
            entra, a = abs(_AZAR.r.normal(0, .045)), ataque * _AZAR.r.uniform(.8, 1.3)
            vib = .13 * np.clip((x - .5) / .8, 0, 1) * np.sin(2 * np.pi * _AZAR.r.uniform(4.6, 5.8) * x + _AZAR.r.uniform(0, 6))
            f = hz(m + _AZAR.r.normal(0, .055) + vib + .06 * lento(n, .35) - .25 * np.exp(-x / .07))
            y = np.interp((np.cumsum(f) / SR + _AZAR.r.uniform()) % 1, _REJA, base)
            e = np.clip(x / a, 0, 1) ** 1.4 * np.where(x > d, np.exp(-(x - d) / suelta), 1) * (1 + .10 * lento(n, .6))
            aire = _AZAR.r.normal(size=n) * .02
            lado = (c + .5) / cantan
            y = (y + aire) * e * v / cantan ** .5 * .22
            suma(pistas[0], t + entra, y * np.cos(lado * np.pi / 2))
            suma(pistas[1], t + entra, y * np.sin(lado * np.pi / 2))


def zanfona(pista, notas, brillo=1.0):
    """Un bajo continuo de cuerdas frotadas por una rueda."""
    for t, d, m, v in notas:
        n = int((d + 3.5) * SR)
        x = np.arange(n) / SR
        base = _tabla(hz(m), lambda f: _CAJA(f) * bajos(f, 1500 * brillo, 1), .85)
        e = np.clip(x / 1.6, 0, 1) ** 1.5 * np.where(x > d, np.exp(-(x - d) / .9), 1) * (1 + .13 * lento(n, 1.4) + .05 * np.sin(2 * np.pi * 2.6 * x))
        for de in (-.045, .03):
            suma(pista, t, np.interp((np.cumsum(hz(m + de + .02 * lento(n, .5))) / SR) % 1, _REJA, base) * e * v * .16)


# ---------- campana y tambor ----------
def campana(pista, notas):
    parciales = [(.5, .55, 15), (1, .75, 10), (1.19, .60, 9), (1.5, .28, 6), (2, .80, 6.5), (2.51, .26, 3.6), (2.66, .30, 3.2), (3.01, .24, 2.6), (4.17, .20, 1.7), (5.43, .13, 1.1), (6.8, .09, .7), (8.2, .06, .45)]
    for t, _, m, v in notas:
        x = np.arange(int(12 * SR)) / SR
        y = np.zeros(len(x))
        for i, (r, a, tau) in enumerate(parciales):
            f = hz(m) * r
            for de in (0, .22 + .07 * i):  # cada parcial es doble: de ahí el latido
                y += .5 * a * np.exp(-x / (tau * .8)) * np.sin(2 * np.pi * (f + de) * x + i * 1.7)
        golpe = filtra(_AZAR.r.normal(size=int(.08 * SR)) * np.exp(-np.arange(int(.08 * SR)) / SR / .012), lambda q: banda(q, 900, 700))
        y[:len(golpe)] += golpe * .35
        y *= (1 - np.exp(-x / .002)) * np.clip((12 - x) / 3, 0, 1)
        suma(pista, t, y * v * .4)


def tambor(pista, notas):
    """Pandero grande: la altura 0 es el golpe al centro y la 1, el golpe al borde."""
    for t, _, borde, v in notas:
        x = np.arange(int(.9 * SR)) / SR
        if borde:
            y = sum(a * np.exp(-x / q) * np.sin(2 * np.pi * f * x) for f, a, q in ((235, .5, .05), (372, .4, .035), (540, .25, .025)))
            y += filtra(_AZAR.r.normal(size=len(x)) * np.exp(-x / .022), lambda q: banda(q, 2600, 1500)) * .5
        else:
            f = 66 + 34 * np.exp(-x / .035)
            y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / .24)
            y += sum(a * np.exp(-x / q) * np.sin(2 * np.pi * h * x) for h, a, q in ((112, .30, .12), (151, .18, .08), (196, .10, .05)))
            y += filtra(_AZAR.r.normal(size=len(x)) * np.exp(-x / .012), lambda q: bajos(q, 900)) * .5
        suma(pista, t + _AZAR.r.normal(0, .005), y * v * _AZAR.r.uniform(.9, 1.05) * .6 * (1 - np.exp(-x / .0015)))


def viento(n):
    """Aire de fondo, izquierda y derecha."""
    lados = []
    for _ in range(2):
        r = _AZAR.r.normal(size=n)
        lados.append(filtra(r, lambda q: banda(q, 260, 160)) * (.55 + .45 * lento(n, 3.7)) + filtra(r, lambda q: banda(q, 620, 200)) * .5 * np.clip(lento(n, 2.9), 0, 1))
    return lados


# ---------- sala y mezcla ----------
def sala(dura=2.8, previo=.028, brillo=1.0):
    """El eco de una capilla de piedra: los agudos se apagan antes que los graves."""
    r = np.random.default_rng(21)
    n = int(dura * 1.5 * SR)
    x = np.arange(n) / SR
    lados = []
    for _ in range(2):
        y = np.zeros(n)
        for centro, ancho, q, g in ((180, 160, 1.1, .8), (700, 450, 1.0, 1.0), (2200, 1200, .72, .8 * brillo), (5200, 2200, .38, .5 * brillo)):
            b = filtra(r.normal(size=n), lambda f, c=centro, w=ancho: banda(f, c, w))
            y += g * b / b.std() * np.exp(-6.9 * x / (dura * q))
        y *= np.clip(x / .035, 0, 1)
        for _ in range(9):
            i = int(r.uniform(.008, .07) * SR)
            y[i] += r.choice([-1, 1]) * r.uniform(3, 8)
        y = np.concatenate([np.zeros(int(previo * SR)), y])
        lados.append(y / np.sqrt((y ** 2).sum()))
    return [lados[0] * .9 + lados[1] * .35, lados[1] * .9 + lados[0] * .35]


def convoluciona(y, ir):
    n = 1 << int(np.ceil(np.log2(len(y) + len(ir))))
    return np.fft.irfft(np.fft.rfft(y, n) * np.fft.rfft(ir, n), n)[:len(y)]


def volumen(y):
    """Qué tan fuerte se oye, parecido a LUFS: pesa los agudos medios y descarta los silencios."""
    k = [filtra(c, lambda f: altos(f, 60) * (1 + .58 * altos(f, 1700))) for c in y]
    w, s = int(.4 * SR), int(.1 * SR)
    p = sum(np.cumsum(np.insert(c ** 2, 0, 0)) for c in k)
    m = (p[w::s] - p[:-w:s][:len(p[w::s])]) / w
    m = m[m > 1e-7]
    m = m[m > m.mean() * .1]
    return -.691 + 10 * np.log10(m.mean())
