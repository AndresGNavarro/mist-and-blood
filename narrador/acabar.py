"""Deja parejas las grabaciones del narrador. Recibe por la entrada una lista de {"entra", "sale", "puerta"} y responde cuántos segundos dura cada una."""
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt


def acabar(y, sr, fuerza=-23.0):
    """Quita el silencio de las orillas y deja todas las grabaciones al mismo volumen."""
    n = sr // 40
    db = 10 * np.log10(np.maximum((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1), 1e-12))
    suena = np.flatnonzero(db > db.max() - 40)
    y = y[max(0, suena[0] * n - sr // 8):(suena[-1] + 1) * n + sr // 5]
    y = y * 10 ** ((fuerza - np.median(db[suena])) / 20)
    return y * min(1, .95 / np.abs(y).max())


def tras_puerta(y, sr):
    """La madera se come los agudos y deja pasar el cuerpo de la voz. Queda un poco de brillo para que se entienda."""
    grave = sosfilt(butter(2, [110, 1300], 'bandpass', fs=sr, output='sos'), y)
    brillo = sosfilt(butter(2, [1300, 3800], 'bandpass', fs=sr, output='sos'), y)
    seco, n = grave + .3 * brillo, int(sr * .35)
    ruido = np.random.default_rng(7).standard_normal(n) * np.exp(-np.arange(n) / (sr * .06))
    eco = sosfilt(butter(2, 900, fs=sr, output='sos'), np.pad(fftconvolve(seco, ruido), (0, 1)))
    seco = np.pad(seco, (0, n))
    return (seco + .16 * eco * np.std(seco) / max(np.std(eco), 1e-9)).astype('float32')


if __name__ == '__main__':
    duran = []
    for f in json.loads(sys.stdin.buffer.read()):
        y, sr = sf.read(f['entra'], dtype='float32', always_2d=True)
        y = y.mean(1)
        y = acabar(tras_puerta(y, sr) if f.get('puerta') else y, sr)
        sf.write(f['sale'], y, sr)
        duran.append(round(len(y) / sr, 2))
    print(json.dumps(duran))
