"""Deja parejos los efectos de sonido. Recibe por la entrada una lista de {"nombre", "entra", "sale", "vuelta"}. Lo que da vueltas se nivela por su volumen promedio; lo demás, por su punto más fuerte, y sin silencio al empezar."""
import json
import sys

import numpy as np
import soundfile as sf

for f in json.loads(sys.stdin.buffer.read()):
    y, sr = sf.read(f['entra'], dtype='float32', always_2d=True)
    n = sr // 100
    db = 10 * np.log10(np.maximum((y[:len(y) // n * n].mean(1).reshape(-1, n) ** 2).mean(1), 1e-12))
    if f['vuelta']:
        y = y * 10 ** ((-24 - 10 * np.log10(np.mean(y ** 2))) / 20)
        y = y * min(1, .9 / np.abs(y).max())
    else:
        y = y[max(0, int(np.flatnonzero(db > db.max() - 34)[0]) - 1) * n:]
        y = y * (.8 / np.abs(y).max())
        cola = min(len(y), sr // 4)
        y[-cola:] *= np.linspace(1, 0, cola)[:, None] ** 2
    sf.write(f['sale'], y, sr)
    suena = 10 * np.log10(np.mean(y ** 2))
    pico = np.abs(y).max(1).argmax() / sr
    print(f"{f['nombre']:<10} {len(y) / sr:5.2f} s   promedio {suena:6.1f} dB   lo más fuerte en {pico:4.2f} s")
