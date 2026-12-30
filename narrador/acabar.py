"""Deja parejas las grabaciones del narrador. Recibe por la entrada una lista de {"entra", "sale"} y responde cuántos segundos dura cada una."""
import json
import sys

import numpy as np
import soundfile as sf


def acabar(y, sr, fuerza=-23.0):
    """Quita el silencio de las orillas y deja todas las grabaciones al mismo volumen."""
    n = sr // 40
    db = 10 * np.log10(np.maximum((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1), 1e-12))
    suena = np.flatnonzero(db > db.max() - 40)
    y = y[max(0, suena[0] * n - sr // 8):(suena[-1] + 1) * n + sr // 5]
    y = y * 10 ** ((fuerza - np.median(db[suena])) / 20)
    return y * min(1, .95 / np.abs(y).max())


if __name__ == '__main__':
    duran = []
    for f in json.loads(sys.stdin.buffer.read()):
        y, sr = sf.read(f['entra'], dtype='float32', always_2d=True)
        y = acabar(y.mean(1), sr)
        sf.write(f['sale'], y, sr)
        duran.append(round(len(y) / sr, 2))
    print(json.dumps(duran))
