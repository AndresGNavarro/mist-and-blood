"""Mide sonidos, porque Claude no puede oírlos. Lo llama sonido.mjs, con los datos por la entrada."""
import json
import sys

import numpy as np
import soundfile as sf

sys.stdout.reconfigure(encoding='utf-8')
SR, BANDAS = 48000, ((0, 150), (150, 600), (600, 2500), (2500, 20000))


def lee(n):
    y, sr = sf.read(f'public/sonidos/capas/{n}.mp3', always_2d=True)
    return y.mean(1), sr


def fuerza(y, n):
    return ['%d' % (10 * np.log10(max(1e-9, (y[i:i + n] ** 2).mean()))) for i in range(0, max(1, len(y) - n // 2), n)]


def forma(tomas):
    ancho = max(map(len, tomas))
    print('Por ciento de grave, medio, claro y agudo, y dB cada .1 s')
    for t in tomas:
        y, sr = lee(t)
        s, f = np.abs(np.fft.rfft(y)) ** 2, np.fft.rfftfreq(len(y), 1 / sr)
        print(t.ljust(ancho), ' '.join('%3.0f' % (s[(f >= a) & (f < b)].sum() / s.sum() * 100) for a, b in BANDAS), ' ', ' '.join(fuerza(y, sr // 10)))


def mezcla(plan):
    ancho = max(map(len, plan))
    print('Pico, dB más fuerte y dB cada .25 s. Un punto es silencio')
    for nombre, p in plan.items():
        y = np.zeros(SR * 12)
        for s in p['suena']:
            a, sr = lee(s['archivo'])
            a = np.interp(np.arange(0, len(a) - 1, s.get('rapidez', 1) * sr / SR), np.arange(len(a)), a) * s.get('fuerza', 1)
            if s.get('hasta'):
                x = np.arange(len(a)) / SR
                a = a * np.where(x < s['hasta'], 1, np.exp(-(x - s['hasta']) / .12))
            i = int(s['t'] * SR)
            a = a[:len(y) - i]
            y[i:i + len(a)] += a
        fin = np.flatnonzero(np.abs(y) > .001)[-1] + 1
        e = fuerza(y[:fin], SR // 4)
        print(nombre.ljust(ancho), 'pico %.2f ' % np.abs(y).max(), 'máx %3d ' % max(map(int, e)), ' '.join(v if int(v) > -60 else '·' for v in e))
        sf.write(p['sale'], y[:fin] / max(1, np.abs(y).max()), SR)


{'forma': forma, 'mezcla': mezcla}[sys.argv[1]](json.loads(sys.stdin.buffer.read()))
