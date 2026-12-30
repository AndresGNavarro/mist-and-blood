"""Corta y empareja las capas de sonido de las habilidades. Recibe por la entrada una lista de {"nombre", "entra", "sale", "corte", "sube", "centro", "dura", "cumbre"}.

`corte` son los límites grave y agudo de la capa, para que cada una tenga su lugar y no se estorben. Las tomas de una capa quedan
casi igual de fuertes, medidas en su mejor momento. Hay tres maneras de cortar:
- lo que `sube` crece parejo y termina en su punto más fuerte, para que caiga justo con el golpe;
- lo que tiene `cumbre`, como un arma que pasa, llega a su punto más fuerte en ese segundo;
- lo demás empieza justo en su ataque y conserva su cola.
Con `codigo`, el sonido no viene de ElevenLabs: se hace aquí."""
import json
import sys

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt

sys.stdout.reconfigure(encoding='utf-8')
FUERTE, TECHO, FRENA, VENTANA = -17.0, .89, 6.0, .10  # dB de la ventana más fuerte, pico máximo, dB que se le pueden quitar a los picos y segundos de esa ventana
CRECE = 20.0  # dB que gana de principio a fin lo que sube


def nivel(y, sr, dura):
    """Energía en dB por ventanas de `dura` segundos, que avanzan cada 5 ms."""
    n, paso = max(1, int(sr * dura)), sr // 200
    acumula = np.concatenate([[0], np.cumsum((y ** 2).mean(1))])
    inicio = np.arange(0, max(1, len(y) - n + 1), paso)
    return 10 * np.log10(np.maximum((acumula[np.minimum(inicio + n, len(y))] - acumula[inicio]) / n, 1e-12)), paso


def frenar(y, sr, techo):
    """Baja solo los picos que pasan del techo, sin tocar lo demás."""
    n = int(sr * .002) | 1
    baja = np.minimum(1, techo / np.maximum(maximum_filter1d(np.abs(y).max(1), 2 * n + 1), 1e-9))
    return y * uniform_filter1d(baja, n)[:, None]


def abismo(sr):
    """Una caída al fondo: el grave baja de 95 a 30 Hz y arrastra armónicos, para que también se sienta en bocinas chicas."""
    x = np.arange(int(sr * 2.4)) / sr
    fase = 2 * np.pi * np.cumsum(30 + 65 * np.exp(-x / .16)) / sr
    y = np.sin(fase) * np.exp(-x / .62)
    y = .72 * y + .30 * np.tanh(3.2 * y) + .10 * np.sin(2 * fase) * np.exp(-x / .30)
    return np.repeat(y[:, None], 2, axis=1)


def cortar(y, sr, f):
    db, paso = nivel(y, sr, .02)
    suena = np.flatnonzero(db > db.max() - (26 if f['sube'] else 44))
    fin = min(len(y), suena[-1] * paso + int(sr * (.02 if f['sube'] else .30)))
    if f['sube']:
        y = y[max(0, suena[0] * paso - int(sr * .004)):fin]
        # Se le quitan los altibajos lentos y se le pone una subida pareja hasta el final.
        va = 10 * np.log10(np.maximum(uniform_filter1d((y ** 2).mean(1), int(sr * .3), mode='nearest'), 1e-12))
        meta = np.linspace(va.max() - CRECE, va.max(), len(y))
        return y * 10 ** (np.clip(meta - va, -CRECE, 12) / 20)[:, None], int(sr * .15), int(sr * .03)
    if f['cumbre']:
        alto = nivel(y, sr, .06)[0].argmax() * paso + int(sr * .03)
        falta = max(0, int(sr * f['cumbre']) - alto)
        y = np.concatenate([np.zeros((falta, 2)), y[max(0, alto - int(sr * f['cumbre'])):fin]])
        return y, int(sr * f['cumbre'] * .7), min(len(y) // 2, int(sr * .25))
    ataque = np.flatnonzero(db > db.max() - 12)[0] * paso
    y = y[max(0, ataque - int(sr * .003)):fin]
    y = y[:int(sr * f['dura'])] if f['dura'] else y
    return y, int(sr * .002), min(len(y) // 2, int(sr * (.22 if f['dura'] else max(.22, .35 * len(y) / sr))))


for f in json.loads(sys.stdin.buffer.read()):
    if f.get('codigo'):
        sr = 48000
        y, entrada, salida = {'abismo': abismo}[f['codigo']](sr), int(sr * .004), int(sr * .5)
    else:
        y, sr = sf.read(f['entra'], dtype='float64', always_2d=True)
        y = np.repeat(y, 2, axis=1) if y.shape[1] == 1 else y
        y = y - y.mean(0)
        grave, agudo = f['corte']
        y = sosfiltfilt(butter(2, [grave, min(agudo, sr * .45)], 'bandpass', fs=sr, output='sos'), y, axis=0)
        if f['centro']:
            y = np.repeat(y.mean(1, keepdims=True), 2, axis=1)
        y, entrada, salida = cortar(y, sr, f)
    y[:entrada] *= np.linspace(0, 1, entrada)[:, None] ** 2
    y[-salida:] *= np.linspace(1, 0, salida)[:, None] ** 2
    sube = 10 ** ((FUERTE - nivel(y, sr, VENTANA)[0].max()) / 20)
    y = y * min(sube, TECHO * 10 ** (FRENA / 20) / np.abs(y).max())
    y = frenar(y, sr, TECHO)
    y = y * min(1, TECHO / np.abs(y).max())
    sf.write(f['sale'], y, sr, format='MP3', bitrate_mode='CONSTANT', compression_level=.4)
    db, paso = nivel(y, sr, .02)
    print(f"{f['nombre']:<15} {len(y) / sr:5.2f} s   fuerza {nivel(y, sr, VENTANA)[0].max():6.1f} dB   pico {20 * np.log10(np.abs(y).max()):5.1f} dB   lo más fuerte en {db.argmax() * paso / sr:4.2f} s")
