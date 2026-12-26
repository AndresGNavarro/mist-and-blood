"""Los sonidos sueltos de las escenas, hechos con sumas de ondas como la música. Quedan en public/sonidos. Uso: npm run sonidos"""
import os
import sys
import time

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import instrumentos as ins  # noqa: E402
from instrumentos import SR, altos, altura, bajos, banda, filtra, lento, suma  # noqa: E402

TAU = 2 * np.pi
ruido = lambda n: ins._AZAR.r.normal(size=n)
x_de = lambda dura: np.arange(int(dura * SR)) / SR


def choque(dura, tonos, apaga):
    """Metal contra metal: muchos tonos que no hacen acorde y se apagan rápido."""
    x = x_de(dura)
    y = sum(np.exp(-x / (apaga * (.5 + ins._AZAR.r.uniform()))) * np.sin(TAU * f * x + i) / (1 + i * .15) for i, f in enumerate(tonos))
    return y / len(tonos) * 2.2 + filtra(ruido(len(x)) * np.exp(-x / .010), lambda f: banda(f, 2600, 1500)) * .8


def golpe(y):
    """El mazo contra la campana de la capilla."""
    ins.campana(y, [(.02, 0, altura('E3'), 1.0)])
    suma(y, .02, choque(1.2, (523, 811, 1190, 1710, 2380, 3120), .10) * .55)
    x = x_de(.6)
    suma(y, .02, np.sin(TAU * np.cumsum(58 + 50 * np.exp(-x / .03)) / SR) * np.exp(-x / .13) * .55)
    return .55, 6500


def quiebre(y):
    """La campana se raja y caen los pedazos."""
    x = x_de(3.2)
    rota = sum(a * np.exp(-x / q) * np.sin(TAU * f * x + i) for i, (f, a, q) in enumerate(((165, .8, .9), (196, .6, .6), (331, .7, .5), (367, .6, .45), (497, .5, .4), (842, .4, .25), (1327, .3, .16))))
    suma(y, .02, rota * (.6 + .4 * np.sign(np.sin(TAU * 83 * x))) * .5)
    suma(y, .02, choque(1.4, (610, 933, 1420, 2210, 3330), .12) * .9)
    for i, t in enumerate((.38, .55, .66, .93, 1.05, 1.32, 1.74)):
        b = ins._AZAR.r.uniform(420, 980)
        suma(y, t, choque(.9, (b, b * 1.52, b * 2.37, b * 3.6), .07) * (.55 - .06 * i))
    n = int(2.6 * SR)
    suma(y, .05, filtra(ruido(n), lambda f: bajos(f, 110)) * np.exp(-np.arange(n) / SR / .8) * 1.6)
    return .6, 5200


def ventana(y):
    """El pestillo, el quejido de la madera y el aire que entra."""
    for t, v in ((.03, .6), (.16, .9)):
        x = x_de(.12)
        suma(y, t, (np.sin(TAU * 310 * x) * np.exp(-x / .018) + filtra(ruido(len(x)) * np.exp(-x / .006), lambda f: banda(f, 1900, 900)) * 1.6) * v * .5)
    x = x_de(.9)
    f = 230 + 90 * np.sin(np.pi * x / .9) + 24 * lento(len(x), .06)
    roce = np.sign(np.sin(TAU * np.cumsum(f / 7) / SR)) * np.sin(TAU * np.cumsum(f) / SR)
    suma(y, .34, filtra(roce, lambda q: banda(q, 760, 420)) * np.sin(np.pi * x / .9) ** 2 * .30)
    x = x_de(3.4)
    suma(y, .7, filtra(ruido(len(x)), lambda q: banda(q, 420, 220)) * np.clip(x / 1.1, 0, 1) * np.clip((3.4 - x) / 1.6, 0, 1) * (.8 + .3 * lento(len(x), .5)) * .5)
    return .25, 9000


def soplo(y):
    """La ráfaga que apaga las velas."""
    x = x_de(4.2)
    n = len(x)
    sube = np.clip(x / .55, 0, 1) ** 1.6 * np.exp(-np.clip(x - .8, 0, None) / .95)
    grave, medio, silba = (filtra(ruido(n), lambda f, c=c, w=w: banda(f, c, w)) for c, w in ((170, 110), (620, 300), (1500, 160)))
    suma(y, 0, (grave * 1.3 + medio * (.7 + .5 * lento(n, .25)) + silba * np.clip(lento(n, .4), 0, 1) * .35) * sube * .8)
    for i in range(9):  # las llamas, una tras otra
        x2 = x_de(.10)
        suma(y, .45 + i * .16 + ins._AZAR.r.uniform(0, .08), filtra(ruido(len(x2)) * np.exp(-x2 / .022), lambda f: bajos(f, 700)) * .5)
    return .35, 9000


def acero(y):
    """El acero que despierta: un tono limpio que crece y se queda flotando. Cada héroe lo toca a otra altura."""
    x = x_de(4.6)
    f = 293.66
    for i, (r, a, q) in enumerate(((1, .55, 2.0), (2, .60, 1.7), (3.01, .32, 1.3), (4.24, .20, .9), (5.43, .14, .7), (6.8, .08, .5))):
        for de in (-.35, .4):
            y[:len(x)] += .5 * a * (1 - np.exp(-x / (.05 + .10 / (1 + i)))) * np.exp(-x / q) * (1 + .10 * np.sin(TAU * (3.1 + i * .7) * x)) * np.sin(TAU * (f * r + de * (1 + i)) * x + i) * np.clip((4.6 - x) / .6, 0, 1)
    ins.pulsada(y, [(.03, 0, altura('D5'), .5), (.03, 0, altura('D4'), .7)], dura=1.6, brillo=.3, toque=.3)
    return .75, 12000


def toquidos(y):
    """Tres golpes en la puerta, sin prisa."""
    for t, v in ((.05, 1.0), (.52, .85), (1.00, .95)):
        x = x_de(.45)
        k = sum(a * np.exp(-x / q) * np.sin(TAU * h * x) for h, a, q in ((96, 1.0, .070), (148, .8, .055), (247, .6, .035), (415, .4, .020), (690, .2, .012)))
        suma(y, t, (k + filtra(ruido(len(x)) * np.exp(-x / .005), lambda f: banda(f, 1400, 900)) * .8) * v * .8)
    return .30, 7000


def asta(y):
    """El asta del jefe contra el suelo: madera gruesa, tierra y un tintineo de hierro."""
    x = x_de(.6)
    suma(y, .02, sum(a * np.exp(-x / q) * np.sin(TAU * h * x) for h, a, q in ((71, 1.0, .09), (118, .7, .06), (203, .5, .035), (366, .3, .02))) * .9)
    suma(y, .02, filtra(ruido(len(x)) * np.exp(-x / .03), lambda f: bajos(f, 900)) * .9)
    suma(y, .035, choque(.5, (1840, 2710, 3950), .05) * .16)
    return .28, 7500


def silbido(y):
    """El silbido con que el jefe llama a la banda: sube de golpe, cae y se repite más corto."""
    for t, dura, v in ((.02, .52, 1.0), (.62, .34, .8)):
        x = x_de(dura)
        k = x / dura
        f = 1450 + 1250 * np.sin(np.pi * np.clip(k * 1.25, 0, 1)) ** .7 + 22 * np.sin(TAU * 31 * x)
        fuerza = np.clip(x / .03, 0, 1) * np.clip((dura - x) / .07, 0, 1)
        fase = TAU * np.cumsum(f) / SR
        suma(y, t, (np.sin(fase) + .10 * np.sin(2 * fase)) * fuerza * v * .5)
        suma(y, t, filtra(ruido(len(x)), lambda q: banda(q, 2300, 900)) * fuerza * v * .10)
    return .55, 9000


SONIDOS = {'golpe': (golpe, 7.0, .80), 'quiebre': (quiebre, 5.5, .85), 'ventana': (ventana, 4.6, .45), 'soplo': (soplo, 5.0, .70), 'acero': (acero, 6.0, .50), 'toquidos': (toquidos, 2.6, .80), 'asta': (asta, 1.8, .75), 'silbido': (silbido, 3.2, .55)}

if __name__ == '__main__':
    import aud
    inicio, carpeta, sala, hechos = time.time(), os.path.join(os.path.dirname(AQUI), 'public', 'sonidos'), ins.sala(2.4, .020, .8), []
    os.makedirs(carpeta, exist_ok=True)
    for i, (nombre, (toca, dura, pico)) in enumerate(SONIDOS.items()):
        ins.sembrar(40 + i)
        y = np.zeros(int(dura * SR))
        eco, corte = toca(y)
        lados = [filtra(y + eco * ins.convoluciona(y, s), lambda f: altos(f, 32) * bajos(f, corte)) * np.clip((dura - np.arange(len(y)) / SR) / .8, 0, 1) for s in sala]
        lados = np.stack(lados, 1)
        lados *= pico / np.abs(lados).max()
        archivo = os.path.join(carpeta, f'{nombre}.mp3')
        aud.Sound.buffer(lados.astype(np.float32), SR).write(archivo, SR, aud.CHANNELS_STEREO, aud.FORMAT_FLOAT32, aud.CONTAINER_MP3, aud.CODEC_MP3, 128000, 1024)
        hechos.append(f'{nombre} {os.path.getsize(archivo) // 1024} KB')
    print('LISTO', ', '.join(hechos), 'en', round(time.time() - inicio, 1), 's')
