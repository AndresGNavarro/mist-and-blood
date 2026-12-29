"""Endereza el escudo de la lámina del Baluarte y separa color y relieve. Se usa una sola vez: python arte3d/rectificar_escudo.py"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

AQUI = os.path.dirname(os.path.abspath(__file__))
arte = np.asarray(Image.open(os.path.join(AQUI, 'referencias/heroes/heroes(2).png')).convert('RGB')).astype(np.float32) / 255

# Molduras del escudo medidas en la imagen (x, y), de arriba abajo; la primera es el borde roto, ya completo, y la última, el de abajo.
L1 = [(570, 317), (597, 292), (610, 281), (625, 268), (640, 258), (650, 253), (665, 247), (680, 244), (695, 243), (710, 245), (720, 251), (730, 259), (738, 271)]
CURVAS = [
    [(x - 14, y - 112) for x, y in L1], L1,
    [(581, 344), (590, 333), (600, 321), (615, 308), (630, 296), (650, 285), (665, 278), (680, 274), (700, 273), (715, 276), (730, 284), (740, 295), (745, 305)],
    [(584, 361), (600, 344), (615, 329), (630, 317), (650, 305), (665, 297), (680, 292), (700, 290), (715, 292), (730, 300), (740, 311), (746, 320)],
    [(596, 451), (610, 444), (630, 435), (650, 428), (670, 423), (690, 420), (705, 420), (720, 422), (735, 427), (748, 434), (756, 441)],
    [(596, 466), (610, 460), (630, 452), (650, 445), (670, 440), (690, 437), (705, 436), (720, 438), (735, 442), (748, 449), (757, 457)],
    [(606, 512), (620, 507), (640, 499), (660, 493), (680, 489), (700, 486), (715, 485), (730, 486), (745, 489), (758, 495)],
    [(626, 660), (640, 657), (660, 652), (680, 649), (700, 647), (720, 646), (740, 647), (755, 650), (763, 654)],
    [(656, 825), (670, 826), (690, 827), (710, 826), (730, 823), (750, 817), (764, 810)],
    [(664, 866), (680, 870), (700, 873), (720, 873), (740, 869), (755, 862), (763, 855)],
]
IZQ = [547, 570, 580, 584, 596, 597, 606, 627, 656, 664]
DER = [713, 734, 740, 742, 752, 753, 755, 759, 761, 759]
CENTRO = np.array([135, 247, 278, 297, 424, 441, 492, 651, 826, 868.0])
NIVEL = (CENTRO - CENTRO[0]) / (CENTRO[-1] - CENTRO[0])
AJUSTE = [np.polyfit(*np.array(c, float).T, 4 if len(c) > 9 else 3) for c in CURVAS]
VUELTA = .9  # el lado derecho se aleja de la vista: se estira para que recupere su ancho

H, W = 1536, 768
u, v = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
x = np.interp(v, NIVEL, IZQ) + (np.interp(v, NIVEL, DER) - np.interp(v, NIVEL, IZQ)) * np.sin(VUELTA * u) / np.sin(VUELTA)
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
Image.fromarray((plano * 255).astype(np.uint8)).save(os.path.join(AQUI, 'texturas/escudo_color.png'))
Image.fromarray((relieve * 255).astype(np.uint8)).save(os.path.join(AQUI, 'texturas/escudo_relieve.png'))

# Contorno roto de arriba, pasado a coordenadas del escudo (u, v).
ROTO = [(574, 304), (584, 303), (590, 294), (590, 281), (600, 278), (601, 264), (611, 257), (612, 248), (606, 236), (611, 228), (622, 226), (627, 218), (622, 204), (618, 198), (630, 190), (635, 180), (646, 177), (650, 168), (650, 150), (656, 142), (665, 145), (672, 140), (680, 145), (684, 158), (689, 170), (697, 179), (703, 173), (707, 171), (715, 176), (721, 184)]
puntos = []
for px, py in ROTO:
    d = (x - px) ** 2 + (y - py) ** 2
    j, i = np.unravel_index(np.argmin(d), d.shape)
    puntos.append((round(float(u[j, i]), 3), round(float(v[j, i]), 3)))
print(puntos)
print('niveles', [round(float(n), 3) for n in NIVEL])
