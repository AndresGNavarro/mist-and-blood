"""Endereza el escudo del arte del Baluarte y separa color y relieve. Se usa una sola vez: python arte3d/rectificar_escudo.py"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

AQUI = os.path.dirname(os.path.abspath(__file__))
arte = np.asarray(Image.open(os.path.join(AQUI, 'referencias/baluarte_anterior.webp')).convert('RGB')).astype(np.float32) / 255

# Molduras del escudo medidas en la imagen (x, y), de arriba abajo; la primera y la última son los bordes.
L1 = [(650, 470), (700, 430), (750, 405), (800, 393), (850, 398), (890, 425)]
CURVAS = [
    [(x, y - 165) for x, y in L1], L1,
    [(632, 537), (650, 512), (700, 475), (750, 448), (800, 435), (850, 437), (898, 470)],
    [(640, 565), (700, 505), (750, 475), (800, 457), (850, 460), (903, 500)],
    [(663, 705), (700, 685), (750, 665), (800, 658), (850, 655), (900, 662), (927, 685)],
    [(668, 727), (700, 712), (750, 690), (800, 680), (850, 678), (900, 690), (930, 710)],
    [(680, 793), (720, 775), (760, 760), (800, 753), (850, 750), (900, 755), (935, 770)],
    [(718, 1005), (760, 990), (800, 980), (850, 973), (900, 973), (950, 985)],
    [(722, 1033), (760, 1020), (800, 1010), (850, 1003), (900, 1000), (953, 1013)],
    [(768, 1298), (850, 1290), (900, 1282), (965, 1270)],
    [(782, 1372), (850, 1376), (900, 1372), (967, 1350)],
]
IZQ = [596, 616, 633, 640, 663, 668, 680, 718, 722, 768, 783]
DER = [866, 887, 898, 903, 926, 930, 935, 950, 953, 964, 967]
CENTRO = np.array([228, 393, 435, 457, 658, 680, 753, 980, 1010, 1292, 1375.0])
NIVEL = (CENTRO - CENTRO[0]) / (CENTRO[-1] - CENTRO[0])
AJUSTE = [np.polyfit(*np.array(c, float).T, 3 if len(c) > 4 else 2) for c in CURVAS]

H, W = 1536, 768
u, v = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
x = np.interp(v, NIVEL, IZQ) * (1 - u) + np.interp(v, NIVEL, DER) * u
ys = np.stack([np.polyval(p, x) for p in AJUSTE])
k = np.clip(np.searchsorted(NIVEL, v) - 1, 0, len(NIVEL) - 2)
t = (v - NIVEL[k]) / (NIVEL[k + 1] - NIVEL[k])
y = np.take_along_axis(ys, k[None], 0)[0] * (1 - t) + np.take_along_axis(ys, k[None] + 1, 0)[0] * t
color = np.stack([map_coordinates(arte[..., c], [y, x], order=3, mode='nearest') for c in range(3)], -1).clip(0, 1)

# Quita la luz pintada para que el juego ponga la suya, y saca el relieve de los brillos.
luz = color @ np.array([0.3, 0.59, 0.11], np.float32)
amplia = gaussian_filter(luz, 70) + 0.03
plano = (color / amplia[..., None] * 0.2).clip(0, 1)
relieve = gaussian_filter(luz, 1.2) / amplia
relieve = gaussian_filter(relieve, 1) * 0.6 + gaussian_filter(relieve, 5) * 0.4
relieve = ((relieve - 0.4) / 2.4).clip(0, 1)

# El diseño nuevo no lleva arcos: esa franja se cubre con el bronce liso de abajo, volteado.
arriba, abajo = 726, 1003
parche = slice(1090, 1090 + abajo - arriba)
borde = np.minimum(1, np.minimum(np.arange(abajo - arriba), np.arange(abajo - arriba)[::-1]) / 12)[:, None]
for im, m in ((plano, borde[..., None]), (relieve, borde)):
    im[arriba:abajo] = im[arriba:abajo] * (1 - m) + im[parche][:, ::-1] * m
Image.fromarray((plano * 255).astype(np.uint8)).save(os.path.join(AQUI, 'texturas/escudo_color.png'))
Image.fromarray((relieve * 255).astype(np.uint8)).save(os.path.join(AQUI, 'texturas/escudo_relieve.png'))

# Contorno roto de arriba, pasado a coordenadas del escudo (u, v).
ROTO = [(617, 490), (626, 479), (640, 477), (656, 462), (653, 416), (666, 418), (679, 411), (690, 375), (714, 373), (722, 362), (715, 326), (736, 300), (755, 296), (763, 280), (759, 240), (776, 233), (800, 231), (808, 260), (818, 290), (834, 286), (838, 278), (850, 279), (866, 294), (872, 312)]
puntos = []
for px, py in ROTO:
    d = (x - px) ** 2 + (y - py) ** 2
    j, i = np.unravel_index(np.argmin(d), d.shape)
    puntos.append((round(float(u[j, i]), 3), round(float(v[j, i]), 3)))
print(puntos)
print('niveles', [round(float(n), 3) for n in NIVEL])
