"""Pinta las secuencias a tinta que usan los efectos de Effekseer. Los colores van en luz lineal, como en el patio.
Uso: python arte3d/efectos/tinta-viva/dibujos.py [nombres]"""
import sys
import numpy as np
from pathlib import Path
from PIL import Image

SALE = Path('public/effekseer/tinta/texturas'); SALE.mkdir(parents=True, exist_ok=True)
TINTA = np.array([.006, .005, .012]); LUZ = np.array([-.50, .74, .46]); LUZ /= np.linalg.norm(LUZ)
TONOS = {k: np.array(v) for k, v in dict(
    humo=[(.014, .012, .028), (.055, .046, .095), (.18, .155, .28)], polvo=[(.045, .036, .038), (.16, .125, .105), (.46, .35, .26)],
    lava=[(.24, .004, .001), (.95, .10, .005), (1, .52, .06)], agua=[(.003, .020, .10), (.008, .11, .38), (.055, .40, .74)],
    espuma=[(.06, .19, .37), (.32, .58, .76), (.84, .95, 1)], aire=[(.008, .07, .095), (.06, .36, .38), (.60, 1, .95)],
    bruma=[(.02, .06, .08), (.075, .18, .21), (.27, .46, .48)], tierra=[(.020, .010, .006), (.095, .048, .024), (.29, .175, .090)]).items()}

def onda(n, grano, semilla):
    """Ruido suave que se repite en los bordes, de 0 a 1."""
    g = np.random.default_rng(semilla).standard_normal((n, n)); f = np.fft.fftfreq(n) * n; r = np.hypot(*np.meshgrid(f, f))
    x = np.fft.ifft2(np.fft.fft2(g) * np.exp(-(r / grano) ** 2) * (r > 0)).real; o = x.argsort(axis=None).argsort().reshape(x.shape); return o / x.size
def baja(x, k=2): return x.reshape(x.shape[0] // k, k, x.shape[1] // k, k, -1).mean((1, 3))
def orilla(m, r):
    """Ensancha una silueta `r` puntos."""
    o = m.copy()
    for a in np.linspace(0, 2 * np.pi, 20, endpoint=False):
        dx, dy = int(round(np.cos(a) * r)), int(round(np.sin(a) * r)); o |= np.roll(m, (dy, dx), (0, 1))
    o[:r] &= m[:r]; o[-r:] &= m[-r:]; o[:, :r] &= m[:, :r]; o[:, -r:] &= m[:, -r:]; return o
def plano(l, p): return np.where((l < .40)[..., None], p[0], np.where((l < .72)[..., None], p[1], p[2]))

def bultos(esferas, n=512, tosco=.10, ruido=None):
    """Altura y normal de un montón de esferas (x, y, z, r). La pantalla va de −1 a 1, con y hacia arriba."""
    e = np.linspace(-1, 1, n, endpoint=False) + 1 / n; X, Y = np.meshgrid(e, -e); Z = np.full((n, n), -9.); W = np.zeros((n, n), int); r0 = ruido if ruido is not None else 0
    for i, (x, y, z, r) in enumerate(esferas):
        if r <= 0: continue
        d = r * r - (X - x) ** 2 - (Y - y) ** 2 + tosco * r * r * (r0 - .5) * 2; h = np.where(d > 0, z + np.sqrt(np.maximum(d, 0)), -9); m = h > Z; Z[m] = h[m]; W[m] = i
    gy, gx = np.gradient(np.where(Z > -8, Z, 0), 2 / n); N = np.dstack([-gx, gy, np.ones_like(Z)]); N /= np.linalg.norm(N, axis=2, keepdims=True); return Z, N, W
def tintar(col, m, Z, grueso=5, salto=.16):
    """Contorno de tinta por fuera y donde un bulto tapa a otro."""
    s = np.zeros_like(m)
    for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)): s |= (Z - np.roll(Z, (dy, dx), (0, 1)) < -salto) & m
    fuera = orilla(m, grueso); col = np.where((m & ~s)[..., None], col, TINTA); return np.dstack([col, fuera.astype(float)])
def hoja(nombre, cuadros, cols):
    f = [np.vstack([np.hstack(cuadros[i:i + cols])]) for i in range(0, len(cuadros), cols)]; x = np.vstack(f); a = x[..., 3:]; x[..., :3] = np.where(a > 0, x[..., :3] / np.maximum(a, 1e-4), x[..., :3])
    # Fuera de la silueta queda tinta, para que el filtrado no deje un borde claro.
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype('uint8')).save(SALE / (nombre + '.png'), optimize=True); print(nombre, x.shape[:2])
def cuadro(x): x = x.copy(); x[..., :3] *= x[..., 3:]; return baja(x)
sale = lambda x: 1 - (1 - np.clip(x, 0, 1)) ** 3
suave = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))

def nube(nombre, frio, semilla, fuego=0., n=16, aplasta=1.):
    """Una bocanada que revienta, se enrolla y se deshace. Con `fuego` empieza al rojo."""
    r = np.random.default_rng(semilla); G, F = onda(512, 6, semilla), onda(512, 11, semilla + 1); d = [(i * 2.4 + r.random(), np.sqrt(i / 13) * .52, .23 + .13 * r.random(), r.random()) for i in range(14)]; out = []
    # Cada bulto grande lleva encima otros chicos: así se lee como coliflor y no como arena.
    chicos = [(r.integers(14), r.random() * 6.3, .25 + .72 * r.random(), .30 + .28 * r.random()) for _ in range(64)]
    for q in range(n):
        k = q / (n - 1); ab = .32 + .68 * sale(k * 1.7); g = np.roll(G, (int(k * 90), 0), (0, 1)); f = np.roll(F, (int(k * 60), int(k * 25)), (0, 1))
        e = [(np.cos(a) * R * ab * .93, (np.sin(a) * R * ab * .93 + .07 * k) * aplasta - .10 * (1 - aplasta), .25 * (1 - R) + .1 * v, s * (.55 + .60 * sale(k * 1.5)) * (1 - .35 * suave(.55, 1, k + .2 * v))) for a, R, s, v in d]
        e += [(x + np.cos(b) * h * s, y + np.sin(b) * h * s, z + s * np.sqrt(1 - h * h) * .92, s * w) for i, b, h, w in chicos for x, y, z, s in [e[i]]]
        Z, N, W = bultos(e, tosco=.10, ruido=f); l = (N @ LUZ) * .62 + .34 + (g - .5) * .16; m = (Z > -8) & (g * .7 + f * .3 > suave(.50, 1.02, k) * .92); c = plano(l, TONOS[frio])
        if fuego:
            v = f * .55 + g * .45; arde = fuego * (1.15 - k * 2.4); h = v < arde; c = np.where(h[..., None], plano(l + .10 + (arde - v) * .35, TONOS['lava']), c); c = np.where((np.abs(v - arde) < .022)[..., None] & (arde > 0), TINTA, c)
        out.append(cuadro(tintar(c, m, Z, salto=.10)))
    hoja(nombre, out, 4)

def rompe(nombre, dentro, punta, semilla, n=16, inclina=0., alto=1.25):
    """Un golpe de líquido visto de lado: sale del suelo, se abre en dedos redondos y cae. La base queda en el borde de abajo."""
    r = np.random.default_rng(semilla); F = onda(512, 8, semilla + 5); G = onda(512, 6, semilla + 6); Y0 = np.linspace(1, 0, 512)[:, None]; ch = [((i - 5) / 5 + .12 * r.standard_normal(), .75 + .5 * r.random(), .10 + .05 * r.random(), .10 * r.random()) for i in range(11)]; out = []
    for q in range(n):
        s = q / (n - 1) * 1.05; e = []; al = []
        for x, v, g, t in ch:
            for j in range(15):
                u = s - t - j * .036
                if u <= 0: continue
                vy = 4.1 * v * alto * (1 - .35 * x * x); y = vy * u * .82 - 3.9 * alto * u * u
                if y < -.05: continue
                e.append((x * (.16 + .92 * u * v) + inclina * u * u * 1.5 + .10 * x, -.95 + y, .3 - .2 * abs(x), g * (1.35 - .055 * j) * (.55 + .8 * min(1, u * 3)) * suave(1.12, .62, s))); al.append(j)
        for x in np.linspace(-.62, .62, 9): e.append((x * (.5 + .7 * s), -1.0, .22, .27 * suave(0, .12, s) * suave(1.0, .55, s))); al.append(9)
        f = np.roll(F, (int(-s * 150), 0), (0, 1)); Z, N, W = bultos(e, tosco=.14, ruido=f); l = (N @ LUZ) * .62 + .30 + (f - .5) * .26; m = Z > -8; A = np.array(al)[W] if al else W; esp = (A < (4 if dentro == punta else 1.2 * (G > .52))) | ((f > .93) & (Y0 > .2)); c = np.where(esp[..., None], plano(l + .14, TONOS[punta]), plano(l, TONOS[dentro])); m &= ~(G < suave(.62, 1.05, s) * .9)
        x = tintar(c, m, Z, salto=.11); x[-6:, :, 3] = 0; out.append(cuadro(x))
    hoja(nombre, out, 4)

def lengua(nombre, p, semilla, n=16):
    """Una llamarada que sube y se repite sin corte."""
    F, G = onda(512, 5, semilla), onda(512, 12, semilla + 1); e = np.linspace(-1, 1, 512, endpoint=False); X, Y = np.meshgrid(e, -e); y = (Y + 1) / 2; out = []
    for q in range(n):
        d = q * 32; f = np.roll(F, (-d, 0), (0, 1)); g = np.roll(G, (-d, 0), (0, 1)); w = .60 * np.sqrt(np.clip(y * 5, 0, 1)) * np.clip(1.04 - y, 0, 1) ** .72; x = np.abs(X + .34 * (f - .5) * y * 1.6); v = (w - x) / .60 + (g - .5) * .55 * (.25 + y) + (f - .5) * .35 * y
        m = v > .03; c = np.where((v > .50)[..., None], [1, .74, .22], np.where((v > .30)[..., None], p[2], np.where((v > .14)[..., None], p[1], p[0]))); fuera = orilla(m, 5); out.append(cuadro(np.dstack([np.where(m[..., None], c, TINTA), fuera.astype(float)])))
    hoja(nombre, out, 4)

def piedra(nombre, p, semilla, n=16):
    """Un canto rodado que da una vuelta completa."""
    r = np.random.default_rng(semilla); c0 = []
    for i in range(12): y = 1 - 2 * (i + .5) / 12; a = i * 2.4 + r.random(); s = np.sqrt(1 - y * y); c0.append((np.cos(a) * s, y, np.sin(a) * s, .60 + .20 * r.random()))
    c0 = np.array(c0); e = np.linspace(-1, 1, 256, endpoint=False); X, Y = np.meshgrid(e, -e); out = []
    for q in range(n):
        a = q / n * 2 * np.pi; R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); T = np.array([[1, 0, 0], [0, .92, -.39], [0, .39, .92]]); ns = c0[:, :3] @ (T @ R).T; w = c0[:, 3]
        # El sólido son los puntos con todas las caras por detrás; un mínimo suave les quita el filo.
        Z = np.linspace(1, -1, 90); alto = np.full(X.shape, -9.)
        for z in Z:
            s = np.log(sum(np.exp((nx * X + ny * Y + nz * z - d) / .055) for (nx, ny, nz), d in zip(ns, w))) * .055; alto = np.where((alto < -8) & (s < 0), z, alto)
        P = np.dstack([X, Y, np.where(alto > -8, alto, 0)]); g = np.zeros_like(P); t = 0
        for (nx, ny, nz), d in zip(ns, w): k = np.exp((P @ [nx, ny, nz] - d) / .055)[..., None]; g += k * [nx, ny, nz]; t = t + k
        N = g / t; N /= np.linalg.norm(N, axis=2, keepdims=True); m = alto > -8; x = tintar(plano((N @ LUZ) * .5 + .5, p), m, alto, 5, .3); x[..., :3] *= x[..., 3:]; out.append(baja(x))
    hoja(nombre, out, 4)

def rafaga(nombre, p, semilla):
    """Pinceladas largas que se repiten a lo ancho: para aros y estelas."""
    r = np.random.default_rng(semilla); H, W = 512, 2048; x = np.arange(W) / W; Y = (np.arange(H) / H)[:, None]; v = np.full((H, W), -1.); T = np.zeros((H, W))
    for i in range(9):
        a, largo, y0, g = (i * .382 + .1 * r.random()) % 1, .34 + .40 * r.random(), .12 + .76 * (i + .5) / 9, .034 + .075 * r.random() ** 1.5; k = ((x - a) % 1) / largo; an = np.where(k < 1, g * np.sin(np.pi * np.clip(k, 0, 1) ** .6) ** .8, 0); c = y0 + .035 * np.sin(2 * np.pi * (x * 2 + r.random())); d = 1 - np.abs(Y - c) / np.maximum(an, 1e-5); d = np.where(an > .002, d, -1); m = d > v; T = np.where(m, (Y - c) / np.maximum(an, 1e-5), T); v = np.maximum(v, d)
    m = v > 0; c = np.where((T < -.15)[..., None], p[2], np.where((T < .45)[..., None], p[1], p[0])); f = orilla(m, 5); x = np.dstack([np.where(m[..., None], c, TINTA), f.astype(float)]); x[:4, :, 3] = 0; x[-4:, :, 3] = 0; x[..., :3] *= x[..., 3:]; y = baja(x); hoja(nombre, [y], 1)

def grieta(nombre, p, semilla, brazos=9):
    """Grietas que salen de un golpe, vistas desde arriba."""
    r = np.random.default_rng(semilla); n = 1024; v = np.full((n, n), 9.); e = np.linspace(-1, 1, n); X, Y = np.meshgrid(e, e)
    def rama(x, y, a, largo, g, hondo):
        pasos = int(largo / .035)
        for i in range(pasos):
            a += r.normal(0, .34); nx, ny = x + np.cos(a) * .035, y + np.sin(a) * .035; w = g * (1 - i / pasos) + .003; cx, cy = [int((c + 1) / 2 * n) for c in (nx, ny)]; R = 44; ys, xs = slice(max(0, cy - R), cy + R), slice(max(0, cx - R), cx + R)
            px, py = X[ys, xs] - x, Y[ys, xs] - y; dx, dy = nx - x, ny - y; t = np.clip((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1); d = np.hypot(px - t * dx, py - t * dy) / w; v[ys, xs] = np.minimum(v[ys, xs], np.where(d < 1, d, 1 + (d - 1) * w / .012)); x, y = nx, ny
            if hondo and r.random() < .20: rama(x, y, a + r.choice([-1, 1]) * (.6 + .4 * r.random()), largo * .38, w * .7, hondo - 1)
    for i in range(brazos): a = (i + .5 * r.random()) / brazos * 2 * np.pi; rama(np.cos(a) * .03, np.sin(a) * .03, a, .62 + .24 * r.random(), .026, 2)
    c = np.where((v < .34)[..., None], p[2], np.where((v < .72)[..., None], p[1], np.where((v < 1)[..., None], p[0], TINTA))); x = np.dstack([c, (v < 1.55).astype(float)]); x[..., :3] *= x[..., 3:]; hoja(nombre, [baja(x)], 1)

def aro(nombre):
    """Un aro de tinta roto, en blanco para teñirlo."""
    n = 1024; e = np.linspace(-1, 1, n); X, Y = np.meshgrid(e, e); R, a = np.hypot(X, Y), np.arctan2(Y, X); w = .5 + .5 * np.sin(a * 2 + 1.7 * np.sin(a + 1)); g = .022 + .055 * w; d = 1 - np.abs(R - .86 + .01 * np.sin(a * 9)) / g; m = d > 0; t = (R - .86) / g
    x = np.dstack([np.where((t > .1)[..., None], [1, 1, 1], np.where((t > -.45)[..., None], [.45] * 3, [.16] * 3)), np.zeros((n, n))]); f = orilla(m, 5); x[..., 3] = f; x[..., :3] = np.where(m[..., None], x[..., :3], TINTA); x[..., :3] *= x[..., 3:]; hoja(nombre, [baja(x)], 1)

def gota(nombre, p):
    n = 256; e = np.linspace(-1, 1, n, endpoint=False); X, Y = np.meshgrid(e, -e); w = np.where(Y > -.25, .52 * np.sqrt(np.clip(1 - ((Y + .25) / .98), 0, 1)) ** 1.6, 0); m = (np.hypot(X, Y + .30) < .52) | ((np.abs(X) < w) & (Y > -.25)); q = X * .8 - Y * .45
    x = np.dstack([np.where((np.hypot(X + .16, Y + .18) < .15)[..., None], np.minimum(1, p[2] * 1.4), np.where((q < .10)[..., None], p[2], np.where((q < .36)[..., None], p[1], p[0]))), np.zeros((n, n))]); f = orilla(m, 10); x[..., 3] = f; x[..., :3] = np.where(m[..., None], x[..., :3], TINTA); x[..., :3] *= x[..., 3:]; hoja(nombre, [baja(x)], 1)

def ceniza(nombre):
    """Una hojuela quemada, clara por un lado."""
    n = 256; e = np.linspace(-1, 1, n, endpoint=False); X, Y = np.meshgrid(e, -e); a = np.arctan2(Y, X); m = np.hypot(X * 1.0, Y * 1.7) < .62 + .10 * np.sin(a * 3 + 1) + .05 * np.sin(a * 7); x = np.dstack([np.where((X + Y < .12)[..., None], [.34, .32, .38], [.11, .10, .14]), np.zeros((n, n))]); f = orilla(m, 12); x[..., 3] = f; x[..., :3] = np.where(m[..., None], x[..., :3], TINTA); x[..., :3] *= x[..., 3:]; hoja(nombre, [baja(x)], 1)

if __name__ == '__main__':
    pide = set(sys.argv[1:]); solo = lambda f: (lambda n, *a, **k: f(n, *a, **k) if not pide or n in pide else None); nube, rompe, lengua, piedra, rafaga, grieta, aro, gota, ceniza = map(solo, (nube, rompe, lengua, piedra, rafaga, grieta, aro, gota, ceniza))
    nube('explosion', 'humo', 3, fuego=1.0); nube('humo', 'humo', 11); nube('polvo', 'polvo', 21, aplasta=.86); nube('espuma', 'espuma', 31); nube('bruma', 'bruma', 41, aplasta=.86)
    rompe('salpica', 'agua', 'espuma', 6, inclina=.55); rompe('lavazo', 'lava', 'lava', 9, alto=1.1); lengua('llama', TONOS['lava'], 5); piedra('canto', TONOS['tierra'], 4); piedra('basalto', TONOS['humo'], 8)
    rafaga('viento', TONOS['aire'], 2); rafaga('corriente', TONOS['agua'], 12); rafaga('colada', TONOS['lava'], 14); grieta('grieta_lava', TONOS['lava'], 3); grieta('grieta', np.array([(.03, .018, .012), (.012, .008, .008), (.006, .005, .008)]), 7, 11)
    aro('aro'); gota('gota_agua', TONOS['agua']); gota('gota_lava', TONOS['lava']); ceniza('ceniza')
