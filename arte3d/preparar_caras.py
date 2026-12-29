"""Saca los rostros de las ilustraciones para usarlos como textura. Se usa una sola vez: python arte3d/preparar_caras.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

AQUI = os.path.dirname(os.path.abspath(__file__))
# recorte, contorno del rostro y color de lo que queda fuera (cabello o piel)
CARAS = {
    'ballestera': ((440, 80, 640, 280), [(522, 100), (560, 100), (572, 125), (580, 150), (584, 172), (578, 200), (570, 224), (530, 222), (490, 212), (478, 195), (452, 195), (450, 165), (478, 158), (500, 140), (508, 118)], (.035, .031, .033)),
    'cronista': ((480, 95, 680, 295), [(562, 120), (588, 130), (608, 154), (612, 186), (604, 206), (594, 214), (575, 232), (530, 240), (502, 238), (498, 212), (508, 190), (510, 160), (522, 130), (540, 115)], (.165, .092, .060)),
    'velada': ((460, 70, 660, 270), [(545, 88), (575, 97), (596, 112), (602, 150), (600, 185), (590, 212), (574, 236), (558, 240), (540, 230), (522, 208), (508, 180), (506, 145), (508, 115), (525, 97)], (.045, .038, .036)),
}
for nombre, (caja, contorno, fuera) in CARAS.items():
    a = np.asarray(Image.open(os.path.join(AQUI, f'referencias/anteriores/{nombre}_anterior.webp')).convert('RGB').crop(caja).resize((800, 800), Image.LANCZOS)).astype(np.float32) / 255
    a = a ** .62
    luz = a @ np.array([.3, .59, .11], np.float32)
    ancha = gaussian_filter(luz, 90) + .05
    a = np.clip(a * (ancha.mean() / ancha)[..., None] ** .45, 0, 1)
    m = Image.new('L', (800, 800), 0)
    ImageDraw.Draw(m).polygon([((x - caja[0]) * 4, (y - caja[1]) * 4) for x, y in contorno], fill=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(12))).astype(np.float32)[..., None] / 255
    a = a * m + np.array(fuera, np.float32) ** (1 / 2.2) * (1 - m)
    Image.fromarray((a * 255).astype(np.uint8)).save(os.path.join(AQUI, f'texturas/cara_{nombre}.png'))
