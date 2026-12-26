"""Deja lista para el juego una canción descargada de Suno: la recorta para que se repita sin corte e iguala su volumen.

npm run cancion -- portada musica/suno/portada.mp3 [natural|compas]
  natural: la canción termina en calma y la siguiente vuelta entra encima de su final (portada, pueblo).
  compas:  busca dos momentos que suenan igual y salta del segundo al primero (patio, combate).
"""
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from instrumentos import SR, volumen  # noqa: E402

RAIZ = os.path.dirname(AQUI)
METAS = {'portada': -17.5, 'pueblo': -19.5, 'patio': -18.5}  # qué tan fuerte se oye cada una
PASO = SR // 20  # 50 ms


def leer(ruta):
    import aud
    y = np.asarray(aud.Sound.file(ruta).rechannel(2).resample(SR, 3).data(), dtype=np.float32)
    return y.T.copy()


def sin_silencio(y):
    n = y.shape[1] // PASO
    r = np.sqrt((y[:, :n * PASO].reshape(2, n, PASO) ** 2).mean((0, 2)))
    si = np.flatnonzero(r > r.max() * 10 ** (-52 / 20))
    return y[:, si[0] * PASO:(si[-1] + 1) * PASO]


def huella(m):
    """Qué notas suenan cada 50 ms, para comparar un momento de la canción con otro."""
    v, w = 8192, np.hanning(8192)
    m = np.pad(m, v // 2)
    f = np.fft.rfftfreq(v, 1 / SR)
    nota = np.round(12 * np.log2(np.maximum(f, 1) / 440) + 69).astype(int)
    filas = []
    for i in range(0, len(m) - v, PASO):
        e = np.abs(np.fft.rfft(m[i:i + v] * w)) ** 2
        filas.append(np.bincount(np.clip(nota, 35, 101) - 35, e, 67)[1:66])
    h = np.log1p(np.array(filas) / (np.mean(filas) + 1e-12) * 20)
    h -= h.mean(0)
    return (h / (np.linalg.norm(h, axis=1, keepdims=True) + 1e-9)).astype(np.float32)


def ataques(m, paso):
    n = len(m) // paso
    r = np.log1p(200 * np.sqrt((m[:n * paso].reshape(n, paso) ** 2).mean(1)))
    return np.maximum(np.diff(r, prepend=r[0]), 0)


def salto(y, junto=5.0):
    """Dos momentos que suenan igual durante `junto` segundos: dónde empieza la vuelta y dónde termina."""
    m = y.mean(0)
    h, k = huella(m), int(junto * 20)
    n = len(h)
    igual = h @ h.T
    mejor = (-9, 0, 0)
    for lejos in range(int(n * .5), n - k - 20):  # entre más larga la vuelta, menos cansa
        d = np.cumsum(np.insert(np.diagonal(igual, lejos), 0, 0))
        s = (d[k:] - d[:-k]) / k
        s = s[:max(1, int(n * .35))]
        i = int(s.argmax())
        nota = s[i] + .12 * lejos / n
        if nota > mejor[0]:
            mejor = (nota, i, i + lejos)
    _, a, b = mejor
    fino = SR // 200  # 5 ms: que el golpe caiga justo sobre el golpe
    at = ataques(m, fino)
    i, j, w = a * 10, b * 10, k * 10
    pares = [(float(at[i:i + w] @ at[j + q:j + q + w][:w]) if j + q + w <= len(at) else -1, q) for q in range(-20, 21)]
    q = max(pares)[1]
    return a * PASO, b * PASO + q * fino, float(np.diagonal(igual, b - a)[a:a + k].mean())


def final(y):
    """Cuántos segundos dura el final que se apaga: ahí entra la siguiente vuelta."""
    n = y.shape[1] // PASO
    r = np.sqrt((y[:, :n * PASO].reshape(2, n, PASO) ** 2).mean((0, 2)))
    r = np.convolve(r, np.ones(10) / 10, 'same')
    sigue = np.flatnonzero(r > np.median(r) * 10 ** (-7 / 20))
    return float(np.clip((n - sigue[-1]) / 20, 1.5, 6))


def preparar(y, meta, modo):
    y = sin_silencio(y)
    if modo == 'compas':
        a, b, parecido = salto(y)
        cola = int(1.2 * SR)
        z, vuelta = y[:, a:b + cola].copy(), b - a
        entra, sale = int(.03 * SR), z.shape[1] - vuelta
        z[:, vuelta:] *= np.cos(np.linspace(0, np.pi / 2, sale)) ** 2
        z[:, :sale] *= np.sin(np.linspace(0, np.pi / 2, sale)) ** 2 if parecido > .55 else np.sin(np.linspace(0, np.pi / 2, sale))
        z[:, :entra] *= np.linspace(0, 1, entra)
        dato = f'salta de {b / SR:.1f} a {a / SR:.1f} s, parecido {parecido:.2f}'
    else:
        cola = int(final(y) * SR)
        z, vuelta = y.copy(), y.shape[1] - cola
        z[:, -cola:] *= np.cos(np.linspace(0, np.pi / 2, cola)) ** .7
        z[:, :int(.02 * SR)] *= np.linspace(0, 1, int(.02 * SR))
        dato = f'la vuelta entra sobre los últimos {cola / SR:.1f} s'
    z *= 10 ** ((meta - volumen(z)) / 20)
    pico = np.abs(z).max()
    if pico > .89:  # solo se doblan los picos; el resto queda igual
        r = .7
        alto = np.abs(z) > r
        z[alto] = np.sign(z[alto]) * (r + (.89 - r) * np.tanh((np.abs(z[alto]) - r) / (.89 - r)))
    return z, vuelta, f'{dato}, volumen {volumen(z):.1f}, pico {pico:.2f}'


if __name__ == '__main__':
    import aud
    nombre, origen, *resto = sys.argv[sys.argv.index('--') + 1:]
    modo = resto[0] if resto else ('compas' if nombre == 'patio' else 'natural')
    destino = resto[1] if len(resto) > 1 else os.path.join(RAIZ, 'public', 'musica', f'{nombre}.mp3')
    z, vuelta, dato = preparar(leer(origen if os.path.isabs(origen) else os.path.join(RAIZ, origen)), METAS[nombre], modo)
    aud.Sound.buffer(z.T.astype(np.float32).copy(order='C'), SR).write(destino, SR, aud.CHANNELS_STEREO, aud.FORMAT_FLOAT32, aud.CONTAINER_MP3, aud.CODEC_MP3, 192000, 1024)
    if len(resto) < 2:
        datos = os.path.join(RAIZ, 'src', 'datos', 'musica.json')
        vueltas = json.load(open(datos, encoding='utf-8'))
        vueltas[nombre] = round(vuelta / SR, 6)
        with open(datos, 'w', encoding='utf-8') as f:
            json.dump(vueltas, f, ensure_ascii=False, indent=2)
            f.write('\n')
    print(f'LISTO {nombre}: vuelta de {vuelta / SR:.1f} s, {dato}, {os.path.getsize(destino) / 1e6:.1f} MB')
