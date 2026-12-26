"""La música del juego. Uso: npm run musica (las tres piezas) o npm run musica -- portada
Cada pieza repite sin corte: el archivo trae su cola de eco y el juego la encima con el principio de la vuelta siguiente.
Las melodías se escriben como «altura duración»: D4 1.5 es un re de tiempo y medio; «-» es silencio. La barra separa compases."""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import instrumentos as ins  # noqa: E402
from instrumentos import SR, altura  # noqa: E402

COLA = 7.0  # segundos de eco después de la vuelta
ACORDES = {  # del grave al agudo: así se reparten las voces del coro
    'Dm': 'D3 A3 D4 F4', 'C': 'C3 G3 C4 E4', 'Bb': 'Bb2 F3 D4 F4', 'F': 'F2 C3 A3 F4', 'Gm': 'G2 D3 Bb3 D4', 'A': 'A2 E3 A3 C#4', 'Am': 'A2 E3 A3 C4', 'Dm/A': 'A2 F3 A3 D4', 'G': 'G2 D3 B3 D4',
}
ARPA = {  # lo que recorre la mano en cada compás
    'Dm': 'D3 A3 D4 F4 A4', 'C': 'C3 G3 C4 E4 G4', 'Bb': 'Bb2 F3 Bb3 D4 F4', 'F': 'F2 C3 A3 C4 F4', 'Gm': 'G2 D3 Bb3 D4 G4', 'A': 'A2 E3 A3 C#4 E4', 'Am': 'A2 E3 A3 C4 E4', 'Dm/A': 'A2 F3 A3 D4 F4', 'G': 'G2 D3 B3 D4 G4',
}


def melodia(texto, desde, tiempo, compas, fuerza=.8, sube=0):
    """Convierte la melodía escrita en notas. Avisa si un compás no cuadra."""
    notas = []
    for i, c in enumerate(texto.split('|')):
        p, t = c.split(), 0.0
        for n, d in zip(p[::2], p[1::2]):
            if n != '-':
                notas.append((desde + (i * compas + t) * tiempo, float(d) * tiempo, altura(n) + sube, fuerza * (1.06 if t == 0 else .96)))
            t += float(d)
        assert abs(t - compas) < 1e-6, f'El compás {i + 1} dura {t} y no {compas}: {c}'
    return notas


class Pieza:
    """Una hoja con pistas. `lado` va de -1 a 1 y `eco`, cuánto de cada pista entra en la sala."""

    def __init__(self, tiempo, compas, compases):
        self.tiempo, self.compas, self.vuelta = tiempo, compas, tiempo * compas * compases
        self.n = int((self.vuelta + COLA) * SR)
        self.pistas = []

    def en(self, compas, t=0.0):
        """Segundo en que empieza un compás; el primero es el 1."""
        return ((compas - 1) * self.compas + t) * self.tiempo

    def sumar(self, toca, notas, volumen, lado=0.0, eco=.3, **k):
        self.pistas.append((toca, notas, volumen, lado, eco, k))

    def cantar(self, notas, volumen, eco=.6, **k):
        self.pistas.append((ins.coro, notas, volumen, None, eco, k))

    def tocar(self, i):
        """Una pista en estéreo."""
        toca, notas, volumen, lado, eco, k = self.pistas[i]
        ins.sembrar(i + 1)
        if toca is ins.coro:
            y = [np.zeros(self.n), np.zeros(self.n)]
            toca(y, notas, **k)
            return [c * volumen for c in y]
        y, a = np.zeros(self.n), (lado + 1) * np.pi / 4
        toca(y, notas, **k)
        return [y * volumen * g for g in (np.cos(a), np.sin(a))]

    def acordes(self, texto, desde, fuerza, voces=slice(None), largo=1.02):
        """Las voces de cada acorde; si la siguiente nota es la misma, no se vuelve a atacar."""
        lista, notas = [ACORDES[a].split() for a in texto.split()], []
        for v in range(4)[voces]:
            i = 0
            while i < len(lista):
                j = i + 1
                while j < len(lista) and lista[j][v] == lista[i][v]:
                    j += 1
                notas.append((self.en(desde + i), (j - i) * self.compas * self.tiempo * largo, altura(lista[i][v]), fuerza * (1.0, .85, .8, .75)[v]))
                i = j
        return notas

    def arpegio(self, texto, desde, formas, fuerza, paso):
        """Una nota del acorde en cada paso; «.» es silencio y «24» son dos cuerdas juntas."""
        notas = []
        for i, a in enumerate(texto.split()):
            forma = formas[i % len(formas)].split()
            for k, dedos in enumerate(forma):
                for d in dedos.replace('.', ''):
                    notas.append((self.en(desde + i, k * paso), paso * self.tiempo, altura(ARPA[a].split()[int(d) - 1]), fuerza * (1.1 if k == 0 else .82 + .06 * (k % 2))))
        return notas

    def golpes(self, desde, hasta, forma, fuerza, paso):
        """«O» es el golpe al centro, «x» el del borde y «o» uno suave."""
        return [(self.en(c, k * paso), 0, 1 if g == 'x' else 0, fuerza * {'O': 1, 'o': .55, 'x': .5}[g]) for c in range(desde, hasta + 1) for k, g in enumerate(forma[(c - desde) % len(forma)]) if g in 'Oox']

    def terminar(self, sala, meta, aire=0.0):
        cola = np.clip((self.n - np.arange(self.n)) / (2.5 * SR), 0, 1)
        with ThreadPoolExecutor(6) as manos:
            pistas = list(manos.map(self.tocar, range(len(self.pistas))))
        ins.sembrar(99)
        lados = [sum(y[i] for y in pistas) + ins.convoluciona(sum(y[i] * p[4] for y, p in zip(pistas, self.pistas)), sala[i]) for i in (0, 1)]
        if aire:  # el viento entra y sale a la par, para que la vuelta no se note
            entra = np.sin(np.clip(np.arange(self.n) / (COLA * SR), 0, 1) * np.pi / 2) * np.cos(np.clip((np.arange(self.n) / SR - self.vuelta) / COLA, 0, 1) * np.pi / 2)
            lados = [l + v * aire * entra for l, v in zip(lados, ins.viento(self.n))]
        lados = [ins.filtra(l * cola, lambda f: ins.altos(f, 34) * (1 - .32 * ins.banda(f, 260, 130)) * (1 + 1.0 * ins.altos(f, 2300, 1)) * ins.bajos(f, 15000)) for l in lados]
        lados = [l * 10 ** ((meta - ins.volumen(lados)) / 20) for l in lados]
        return np.stack([np.where(np.abs(l) > .7, np.sign(l) * (.7 + .28 * np.tanh((np.abs(l) - .7) / .28)), l) for l in lados], 1).astype(np.float32)


# ---------- Portada: la gran Campana, el arpa y el coro ----------
P_A = """D4 1 A4 2 | G4 1.5 F4 .5 E4 1 | F4 1.5 E4 .5 D4 1 | E4 3 | D4 1 A4 2 | C5 1.5 Bb4 .5 A4 1 | G4 1.5 A4 .5 Bb4 1 | A4 3 |
D5 1.5 C5 .5 A4 1 | G4 1.5 A4 .5 C5 1 | Bb4 1.5 A4 .5 F4 1 | A4 2 G4 1 | G4 1 Bb4 1 A4 .5 G4 .5 | F4 1.5 E4 .5 D4 1 | E4 1 C4 1 E4 1 | D4 3"""
A_A = 'Dm C Bb C Dm F Gm Am Dm C Bb F Gm Dm C Dm'
P_B = """D5 2 C5 1 | C5 1 A4 2 | C5 1.5 D5 .5 E5 1 | F5 1 D5 2 | D5 1.5 C5 .5 Bb4 1 | A4 1 C5 2 | Bb4 1.5 A4 .5 G4 1 | A4 2 C#5 1 |
D5 3 | E5 1 D5 .5 C5 .5 G4 1 | D5 1.5 F5 .5 D5 1 | C5 3 | Bb4 1 D5 1 G4 1 | A4 1.5 G4 .5 F4 1 | E4 1.5 D4 .5 C#4 1 | D4 3"""
A_B = 'Bb F C Dm Bb F Gm A Dm C Bb F Gm Dm/A A Dm'
CANTO_B = """Bb3 3 | A3 1 F3 2 | G3 1.5 F3 .5 E3 1 | D3 3 | Bb3 2 G3 1 | F3 3 | G3 1.5 A3 .5 Bb3 1 | A3 2 E3 1 |
F3 2 A3 1 | G3 3 | F3 1 Bb3 2 | A3 2 C4 1 | Bb3 2 G3 1 | F3 1 A3 2 | A3 2 G3 1 | F3 3"""


def portada():
    p = Pieza(60 / 76, 3, 48)
    t = p.tiempo
    p.sumar(ins.campana, [(.06, 0, altura('D3'), 1), (p.en(21), 0, altura('D3'), .55), (p.en(45), 0, altura('D3'), .7)], .72, -.05, .5)
    p.sumar(ins.zanfona, [(0, p.en(21) - .4, altura('D2'), .8), (.6, p.en(6), altura('A2'), .55), (p.en(36), p.vuelta - p.en(36) - .4, altura('D2'), .8), (p.en(36), p.en(3), altura('A2'), .4)], .30, .1, .35)
    arpa = p.arpegio('Dm Dm', 3, ['1 2 3 4 3 2', '1 2 3 5 4 3'], .62, .5) + p.arpegio(A_A, 5, ['1 2 3 4 3 2', '1 2 3 5 4 3'], .70, .5)
    arpa += p.arpegio(A_B, 21, ['1 3 4 5 4 3', '1 2 3 5 4 2'], .80, .5) + p.arpegio(' '.join(A_A.split()[8:]), 37, ['1 2 3 4 3 2', '1 2 3 5 4 3'], .72, .5) + p.arpegio('Dm Bb Gm Dm', 45, ['1 2 3 4 3 2', '1 2 3 5 4 .'], .56, .5)
    p.sumar(ins.pulsada, arpa, .18, -.28, .34, dura=1.7, brillo=.2, toque=.33)
    p.sumar(ins.flauta, melodia(P_A, p.en(5), t, 3, .72), .40, .22, .55)
    cierre = '|'.join(P_A.split('|')[8:])
    p.sumar(ins.arco, melodia(CANTO_B, p.en(21), t, 3, .52) + melodia(cierre, p.en(37), t, 3, .86), .30, -.18, .45)
    p.sumar(ins.flauta, melodia(cierre, p.en(37), t, 3, .5, 12)[-14:], .22, .35, .7)
    p.cantar(p.acordes(' '.join(A_A.split()[8:]), 13, .5, slice(0, 3)) + p.acordes(' '.join(A_A.split()[8:]), 37, .62), .36, vocal='o', cantan=4)
    p.cantar(p.acordes(A_B, 21, .62), .34, vocal='o', cantan=4)
    p.cantar(melodia(P_B, p.en(21), t, 3, .85) + melodia(P_B, p.en(21), t, 3, .6, -12), .52, vocal='a', cantan=6, ataque=.14, suelta=.2)
    p.sumar(ins.tambor, p.golpes(21, 28, ['O...o.', 'O.....'], .55, .5) + p.golpes(29, 36, ['O..xo.', 'O...ox'], .72, .5) + p.golpes(37, 43, ['O.....', 'o.....'], .42, .5), .85, .04, .4)
    return p, ins.sala(3.4), -17.5, .012


# ---------- La Junquera: laúd, flauta y viola, a ritmo de paseo ----------
J_A = "G4 2 D5 1 D5 2 C5 1 | C5 2 A4 1 F4 3 | G4 2 A4 1 Bb4 2 A4 1 | A4 3 D4 3 | G4 2 D5 1 D5 2 E5 1 | E5 2 D5 1 C5 3 | A4 2 C5 1 A4 1 G4 1 F4 1 | G4 6"
J_AA = 'Gm F Gm Dm Gm C F Gm'
J_B = "D5 2 F5 1 F5 3 | F5 2 E5 1 C5 3 | D5 2 C5 1 Bb4 2 C5 1 | C5 3 A4 3 | D5 2 F5 1 F5 2 G5 1 | F5 2 C5 1 C5 2 A4 1 | F4 2 A4 1 D4 3 | G4 6"
J_BA = 'Bb F Bb F Bb F Dm Gm'
J_B2 = "Bb4 2 D5 1 D5 3 | C5 2 C5 1 A4 3 | Bb4 2 A4 1 G4 2 A4 1 | A4 3 F4 3 | Bb4 2 D5 1 D5 2 Bb4 1 | A4 2 A4 1 A4 2 F4 1 | D4 2 F4 1 D4 3 | D4 6"
J_S = "- 3 D4 2 F4 1 | - 6 | - 3 G4 2 F4 1 | - 6 | - 3 D4 2 G4 1 | - 6 | A4 2 G4 1 F4 3 | G4 6"


def pueblo():
    p = Pieza(.265, 6, 64)
    t = p.tiempo
    a, b = ['1 . 34 2 . 34', '1 . 34 2 4 3'], ['1 2 3 4 3 2', '1 2 3 5 4 3']
    laud = p.arpegio('Gm Gm F Gm', 1, b, .62, 1) + p.arpegio(J_AA, 5, a, .66, 1) + p.arpegio(J_AA, 13, a, .72, 1) + p.arpegio(J_BA, 21, b, .74, 1) + p.arpegio(J_AA, 29, a, .68, 1)
    laud += p.arpegio(J_AA, 37, b, .64, 1) + p.arpegio(J_BA, 45, b, .74, 1) + p.arpegio(J_AA, 53, a, .68, 1) + p.arpegio('Gm F Gm Gm', 61, b, .56, 1)
    p.sumar(ins.pulsada, laud, .235, -.25, .22, dura=.95, brillo=.38, toque=.21)
    p.sumar(ins.pulsada, melodia(J_S, p.en(37), t, 6, .85), .38, .12, .3, dura=1.3, brillo=.35, toque=.25)
    p.sumar(ins.flauta, melodia(J_A, p.en(5), t, 6, .68) + melodia(J_B, p.en(21), t, 6, .74) + melodia(J_B, p.en(45), t, 6, .74) + melodia(J_A, p.en(53), t, 6, .62), .41, .24, .40)
    p.sumar(ins.arco, melodia(J_A, p.en(13), t, 6, .70, -12) + melodia(J_B2, p.en(21), t, 6, .42, -12) + melodia(J_A, p.en(29), t, 6, .72) + melodia(J_B2, p.en(45), t, 6, .42, -12), .34, -.10, .34)
    p.sumar(ins.zanfona, [(0, p.en(21), altura('G2'), .7), (.5, p.en(21) - .5, altura('D3'), .4), (p.en(29), p.vuelta - p.en(29) - .4, altura('G2'), .65), (p.en(29), p.vuelta - p.en(29) - .8, altura('D3'), .35)], .16, .1, .3)
    p.sumar(ins.tambor, p.golpes(13, 20, ['o..o..', 'o..o.x'], .42, 1) + p.golpes(21, 35, ['O..o.x', 'O.xo..'], .48, 1) + p.golpes(45, 59, ['O..o.x', 'O.xo..'], .48, 1), .80, .06, .25)
    return p, ins.sala(1.9, .018, .9), -19.5, .010


# ---------- Patio: tambor y zanfona, para practicar las cartas ----------
T_A = "D4 6 | F4 4 E4 2 | D4 3 C4 3 | A3 6 | D4 6 | F4 4 G4 2 | A4 3 G4 1 F4 1 E4 1 | D4 6"
T_AA = 'Dm F C Am Dm F Am Dm'
T_B = "A4 4 G4 2 | F4 3 G4 3 | G4 3 Bb4 3 | A4 6 | G4 4 A4 2 | F4 3 D4 3 | E4 3 C#4 3 | D4 6"
T_BA = 'Dm Bb Gm F C Dm A Dm'
BAJO = {'Dm': 'D3 D3 A3 D3 F3 E3', 'F': 'F2 F2 C3 F3 C3 A2', 'C': 'C3 C3 G3 C3 E3 D3', 'Am': 'A2 A2 E3 A2 C3 B2', 'Bb': 'Bb2 Bb2 F3 Bb2 D3 C3', 'Gm': 'G2 G2 D3 G2 Bb2 A2', 'A': 'A2 A2 E3 A2 C#3 B2'}


def patio():
    p = Pieza(.205, 6, 72)
    t = p.tiempo
    bajo = lambda texto, desde, v: [(p.en(desde + i, k), t * .8, altura(n), v * (1.15 if k in (0, 3) else .8)) for i, a in enumerate(texto.split()) for k, n in enumerate(BAJO[a].split())]
    p.sumar(ins.pulsada, bajo('Dm ' * 7 + 'Dm', 1, .74) + bajo(T_AA, 9, .78) + bajo(T_AA, 17, .80) + bajo(T_BA, 25, .84) + bajo(T_BA, 33, .84) + bajo('Dm ' * 7 + 'Dm', 41, .66) + bajo(T_AA, 49, .80) + bajo(T_BA, 57, .86) + bajo('Dm ' * 7 + 'Dm', 65, .72), .24, -.16, .16, dura=.75, brillo=.42, toque=.17)
    p.sumar(ins.arco, melodia(T_A, p.en(9), t, 6, .66) + melodia(T_A, p.en(17), t, 6, .74) + melodia(T_B, p.en(25), t, 6, .78) + melodia(T_B, p.en(33), t, 6, .82) + melodia(T_A, p.en(49), t, 6, .74) + melodia(T_B, p.en(57), t, 6, .84), .28, .16, .32, oscura=.8, vibra=.07)
    p.sumar(ins.arco, melodia(T_A, p.en(17), t, 6, .6, -12) + melodia(T_B, p.en(33), t, 6, .7, -12) + melodia(T_B, p.en(57), t, 6, .7, -12), .22, -.3, .3)
    p.sumar(ins.zanfona, [(0, p.vuelta - .4, altura('D2'), .8), (.4, p.en(25) - .8, altura('A2'), .5), (p.en(41), p.en(17) - .4, altura('A2'), .5), (p.en(65), p.en(9) - .8, altura('A2'), .5)], .24, .05, .25, brillo=1.3)
    p.cantar(p.acordes(T_BA, 33, .7, slice(0, 3)) + p.acordes(T_BA, 57, .8), .30, vocal='a', cantan=4, ataque=.12, suelta=.25)
    f1, f2 = ['O.xo.x', 'O.xoxx'], ['O.xOox', 'OxxOxx', 'O.xOox', 'O.OxOx']
    p.sumar(ins.tambor, p.golpes(1, 8, ['O..o..', 'O..o.x'], .62, 1) + p.golpes(9, 24, f1, .72, 1) + p.golpes(25, 40, f2, .80, 1) + p.golpes(41, 48, ['O..o..', 'O..o.x'], .60, 1) + p.golpes(49, 56, f1, .74, 1) + p.golpes(57, 64, f2, .84, 1) + p.golpes(65, 72, ['O..o..', 'O.xo.x'], .64, 1), 1.05, .05, .22)
    return p, ins.sala(1.7, .014), -18.5, 0


# ---------- Niebla: lo que queda cuando se rompe la campana. Casi no hay melodía ----------
def niebla():
    p = Pieza(1.0, 4, 14)
    p.sumar(ins.zanfona, [(0, p.vuelta - .4, altura('D2'), .7), (p.en(5), p.en(5), altura('Eb2') + 12, .22), (p.en(10), p.en(4), altura('A2'), .30)], .24, .1, .5)
    p.sumar(ins.pulsada, [(p.en(c, t), 0, altura(n), v) for c, t, n, v in ((2, 1, 'D4', .5), (2, 2.5, 'Eb4', .4), (5, 0, 'A3', .5), (6, 3, 'D4', .4), (8, 1, 'F4', .5), (8, 2.5, 'E4', .4), (11, 0, 'Bb3', .5), (11, 3, 'A3', .4), (13, 1.5, 'D3', .5))], .16, -.25, .8, dura=2.2, brillo=.1, toque=.4)
    p.cantar(p.acordes('Dm Dm Bb Gm Dm Dm', 7, .4, slice(0, 2)), .26, vocal='o', cantan=4)
    return p, ins.sala(3.6), -25.0, .09


PIEZAS = {'portada': portada, 'pueblo': pueblo, 'patio': patio, 'niebla': niebla}


def componer(nombre):
    pieza, sala, meta, aire = PIEZAS[nombre]()
    return pieza.vuelta, pieza.terminar(sala, meta, aire)


if __name__ == '__main__':
    import aud
    raiz, datos = os.path.dirname(AQUI), os.path.join(os.path.dirname(AQUI), 'src', 'datos', 'musica.json')
    pedidas = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    vueltas = json.load(open(datos, encoding='utf-8')) if os.path.exists(datos) else {}
    hechas = []
    for nombre in pedidas or [n for n in PIEZAS if not os.path.exists(os.path.join(AQUI, 'suno', f'{n}.mp3'))]:  # no pisa las canciones de Suno
        vuelta, y = componer(nombre)
        archivo = os.path.join(raiz, 'public', 'musica', f'{nombre}.mp3')
        os.makedirs(os.path.dirname(archivo), exist_ok=True)
        aud.Sound.buffer(y, SR).write(archivo, SR, aud.CHANNELS_STEREO, aud.FORMAT_FLOAT32, aud.CONTAINER_MP3, aud.CODEC_MP3, 160000, 1024)
        vueltas[nombre] = round(vuelta, 6)
        hechas.append(f'{nombre} {vuelta:.0f} s, {os.path.getsize(archivo) / 1e6:.1f} MB')
    with open(datos, 'w', encoding='utf-8') as f:
        json.dump({k: vueltas[k] for k in PIEZAS if k in vueltas}, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('LISTO', '; '.join(hechas))
