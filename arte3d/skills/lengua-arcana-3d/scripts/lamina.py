"""Mirar de cerca una lámina y ponerla junto al modelo. Necesita Pillow.
  python lamina.py zona LÁMINA x0 y0 x1 y1 [salida.jpg]     amplía ese recorte: como es, con las sombras abiertas y con una cuadrícula para medir
  python lamina.py comparar salida.jpg LÁMINA[@x0,y0,x1,y1] FOTO [FOTO…]     mismo alto y las mismas diez guías en todas
Los recortes van en fracciones de la imagen, de 0 a 1, desde arriba a la izquierda. No cambia la lámina."""
import os
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

FONDO, GUIA, LETRA = (58, 70, 80), (90, 214, 220), (240, 236, 226)


def fuente(n):
    try:
        return ImageFont.truetype('arial.ttf', n)
    except OSError:
        return ImageFont.load_default(n)


def abre(ruta, caja=None):
    im = ImageOps.exif_transpose(Image.open(ruta)).convert('RGBA')
    if caja:
        x0, y0, x1, y1 = caja
        if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1):
            raise SystemExit('El recorte va en fracciones de 0 a 1: x0 y0 x1 y1')
        im = im.crop(tuple(round(v * t) for v, t in zip((x0, y0, x1, y1), im.size * 2)))
    lleno = Image.new('RGBA', im.size, (*FONDO, 255))
    return Image.alpha_composite(lleno, im).convert('RGB')


def guias(im, columnas=False):
    d, (w, h), f = ImageDraw.Draw(im, 'RGBA'), im.size, fuente(max(12, im.size[1] // 55))
    for i in range(1, 10):
        d.line((0, h * i / 10, w, h * i / 10), (*GUIA, 150 if i == 5 else 80))
        d.text((4, h * i / 10 + 1), f'.{i}', (*GUIA, 255), font=f)
        if columnas:
            d.line((w * i / 10, 0, w * i / 10, h), (*GUIA, 150 if i == 5 else 80))
            d.text((w * i / 10 + 3, 2), f'.{i}', (*GUIA, 255), font=f)
    return im


def junta(cuadros, salida, alto):
    piezas = [(n, im.resize((max(1, round(im.width * alto / im.height)), alto), Image.LANCZOS), g) for n, im, g in cuadros]
    hoja = Image.new('RGB', (sum(im.width for _, im, _ in piezas) + 12 * (len(piezas) - 1), alto + 30), (18, 18, 24))
    d, x = ImageDraw.Draw(hoja), 0
    for n, im, g in piezas:
        hoja.paste(guias(im, g == 2) if g else im, (x, 30))
        d.text((x + 6, 5), n, LETRA, font=fuente(17))
        x += im.width + 12
    os.makedirs(os.path.dirname(os.path.abspath(salida)), exist_ok=True)
    hoja.save(salida, quality=92)
    print(salida, hoja.size)


modo, *a = sys.argv[1:] or ['']
if modo == 'zona' and len(a) in (5, 6):
    im = abre(a[0], [float(v) for v in a[1:5]])
    claro = ImageOps.autocontrast(im, cutoff=1).point([round(255 * (i / 255) ** .5) for i in range(256)] * 3)
    junta([('Como es', im, 0), ('Sombras abiertas', claro, 0), ('Para medir', im.copy(), 2)], a[5] if len(a) == 6 else 'tmp/modelos-3d/zona.jpg', 900)
elif modo == 'comparar' and len(a) >= 3:
    ruta, _, caja = a[1].rpartition('@') if '@' in a[1] else (a[1], '', '')
    fotos = [('Lámina', abre(ruta, [float(v) for v in caja.split(',')] if caja else None), 1)]
    junta(fotos + [(os.path.splitext(os.path.basename(f))[0], abre(f), 1) for f in a[2:]], a[0], 820)
else:
    raise SystemExit(__doc__)
