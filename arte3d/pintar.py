"""Vuelve ilustración las texturas del pueblo y de los héroes: manchas grandes de color, luz en pocos tonos y líneas de tinta.
Parte de los mismos relieves de superficies.py, así que la tinta cae donde de verdad hay una junta o una grieta.
Uso: npm run pintar, o npm run pintar -- piedra baluarte"""
import io
import json
import os
import struct
import sys
import tempfile
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import superficies as sp  # noqa: E402
from superficies import borroso, color, mezcla, pajas, ruido, tinte, tramo  # noqa: E402

TINTA = color(13, 16, 27)
GRIS = np.array([.3, .55, .15], np.float32)


def parejo(v):
    """Reparte los valores de 0 a 1 por orden, para que cada tono ocupe la parte que le toca."""
    orden = np.linspace(0, 1, 2001)
    return np.interp(v, np.quantile(v, orden), orden).astype(np.float32)


def tonos(v, paleta, cortes, filo=.010):
    """Pinta por escalones: cada corte cambia de un color al siguiente con la orilla casi dura."""
    c = np.broadcast_to(np.array(paleta[0], np.float32) / 255, (*v.shape, 3)).copy()
    for tono, corte in zip(paleta[1:], cortes):
        c = tinte(c, np.array(tono, np.float32) / 255, tramo(corte - filo, corte + filo, v))
    return c


def luz(h, s, fuerza):
    """Cuánto da la luz en cada punto si llega de arriba a la izquierda. 0.5 es lo plano."""
    a = borroso(h, s)
    dx, dy = np.roll(a, -2, 1) - np.roll(a, 2, 1), np.roll(a, -2, 0) - np.roll(a, 2, 0)
    d = -(dx * .6 + dy * .8)
    return np.clip(.5 + d / (np.abs(d).mean() * 6 + 1e-6) * fuerza, 0, 1)


def surcos(h, fino, ancho):
    """Qué tan hundido está cada punto contra su alrededor, en desviaciones."""
    d = borroso(h, ancho) - borroso(h, fino)
    return d / (d.std() + 1e-6)


def pulso(N, semilla):
    """El grosor de la línea cambia a lo largo del trazo, como con pluma."""
    return ruido(N, semilla, 4, 26, 1.2)


def entinta(c, donde, fuerza=1.0):
    return tinte(c, TINTA, np.clip(donde, 0, 1) * fuerza)


# ---------- cada superficie devuelve color y relieve ----------
def sillares(c, h, semilla, paleta, borde):
    """Piedras: cara en tres tonos, canto claro arriba a la izquierda y junta de tinta."""
    N = len(h)
    lisa = borroso(h, 5)
    cara = parejo(borroso(c @ GRIS, 22))  # cada piedra conserva su propio tono
    v = .42 * cara + .40 * luz(h, 9, .55) + .10 * parejo(ruido(N, semilla, 5, 40, 1.5)) + .08 * parejo(ruido(N, semilla + 1, 3, 90, 1.1, .5, 2.2))
    p = tonos(parejo(v), paleta, (.16, .42, .74, .93))
    junta = tramo(borde + .05, borde - .04, lisa - .022 * pulso(N, semilla + 2))
    canto = tramo(.80, .88, luz(h, 4, .8)) * tramo(borde + .05, borde + .12, lisa)
    p = tinte(p, np.array(paleta[-1], np.float32) / 255, canto * .75)
    grieta = tramo(.05, .02, np.abs(ruido(N, semilla + 3, 4, 40, 1.6))) * tramo(1.0, 1.5, ruido(N, semilla + 4, 3, 14, 1.0))
    return entinta(entinta(p, grieta, .8), junta), borroso(h, 8)


def piedra():
    c, h, *_ = sp.piedra()
    return *sillares(c, h, 300, [(74, 78, 112), (104, 110, 132), (138, 143, 152), (172, 172, 168), (214, 208, 186)], .20), 2.2


def empedrado():
    c, h, *_ = sp.empedrado()
    return *sillares(c, h, 310, [(70, 76, 108), (98, 106, 130), (130, 138, 150), (162, 165, 165), (206, 202, 184)], .15), .8


def roca():
    N = 1024
    _, h, *_ = sp.roca()
    v = .62 * luz(h, 11, .6) + .26 * parejo(ruido(N, 320, 2, 16, 1.5)) + .12 * parejo(ruido(N, 321, 4, 60, 1.2, .6, 2.4))
    p = tonos(parejo(v), [(66, 72, 104), (96, 104, 126), (128, 135, 146), (164, 166, 164), (204, 200, 184)], (.18, .46, .78, .95))
    raja = tramo(.055, .015, np.abs(ruido(N, 73, 3, 50, 1.6)) - .012 * pulso(N, 322)) * tramo(.5, 1.2, ruido(N, 74, 2, 10, 1.0))
    return entinta(p, raja, .9), borroso(h, 9), 1.6


def yeso():
    N = 1024
    v = .7 * parejo(ruido(N, 330, 2, 14, 1.6)) + .3 * parejo(ruido(N, 331, 4, 60, 1.1, .5, 2.4))
    p = tonos(parejo(v), [(150, 146, 150), (182, 176, 168), (208, 201, 184), (226, 219, 200)], (.14, .42, .80))
    _, h, *_ = sp.yeso()
    s = surcos(h, 1.6, 9)
    roto = tramo(2.0, 2.15, ruido(N, 48, 3, 60, 1.5))
    p = tinte(p, color(122, 92, 78), roto)
    orilla = tramo(1.86, 1.96, ruido(N, 48, 3, 60, 1.5)) * (1 - roto)
    return entinta(entinta(p, tramo(2.6, 3.4, s), .85), orilla, .8), borroso(h, 6), .8


def madera():
    N = 2048
    _, h, *_ = sp.madera()
    ancha = ruido(N, 340, 6, 90, 1.0, 14, .8)
    v = .55 * parejo(ancha) + .30 * parejo(borroso(h, 5)) + .15 * parejo(ruido(N, 341, 2, 18, 1.4))
    p = tonos(parejo(v), [(58, 40, 52), (88, 62, 60), (120, 88, 74), (152, 116, 90), (188, 152, 116)], (.16, .44, .78, .95))
    veta = tramo(.10, .03, np.abs(ruido(N, 342, 7, 90, 1.1, 18, .8)) - .025 * pulso(N, 343)) * tramo(-.1, .5, ruido(N, 344, 2, 20, 1.2, 4, 1))
    return entinta(entinta(p, veta, .85), tramo(1.6, 2.4, surcos(h, 3, 16))), borroso(h, 6), 1.2


def brochazos(N, cuantas, largo, ancho, semilla, desorden, paleta):
    """Hojas o pajas gruesas, cada una con su lado claro, su lado de sombra y su línea."""
    h, c = pajas(N, N, cuantas, largo, ancho, semilla, desorden, paleta)
    base = parejo(borroso(c @ GRIS, 1.2))
    orden = np.array(sorted(paleta, key=lambda t: np.dot(t, GRIS)), np.float32)
    p = tonos(base, orden, np.linspace(0, 1, len(orden) + 1)[1:-1], .02)
    s = np.abs(h - borroso(h, 2.2))
    return h, entinta(p, tramo(.045, .09, s), .85)


def paja():
    N = 2048
    h, p = brochazos(N, 4200, (260, 640), (13, 30), 350, .06, [(82, 74, 82), (106, 95, 86), (130, 115, 92), (154, 136, 102), (188, 168, 124)])
    sombra = tramo(.70, .74, parejo(ruido(N, 351, 2, 14, 1.6, 1, .5)))
    return tinte(p, p * color(150, 160, 205), sombra * .7), borroso(h, 7), 1.2


def pasto():
    """Manchas de hierba con la orilla recortada en puntas."""
    N = 2048
    puntas = ruido(N, 360, 30, 130, .7, .35, 2.6)
    v = parejo(ruido(N, 361, 3, 20, 1.4)) + .055 * puntas
    p = tonos(v, [(62, 86, 84), (82, 112, 98), (102, 134, 110), (128, 158, 124)], (.26, .60, .93), .012)
    h, hojas = brochazos(N, 460, (60, 150), (6, 12), 362, .5, [(66, 92, 88), (88, 120, 104), (112, 144, 116)])
    asoma = tramo(.52, .6, parejo(ruido(N, 363, 4, 26, 1.2))) * (h > 0)
    raya = tramo(.022, .008, np.abs(v - .26)) + .7 * tramo(.016, .006, np.abs(v - .58))
    p = tinte(entinta(p, raya, .55), hojas, asoma)
    return p, borroso(ruido(N, 361, 3, 20, 1.4) * .2 + h * asoma * .2, 6), .35


def lodo():
    N = 2048
    _, h, *_ = sp.lodo()
    v = .50 * parejo(ruido(N, 370, 3, 22, 1.5)) + .35 * luz(h, 13, .5) + .15 * parejo(ruido(N, 371, 5, 70, 1.2, .6, 2.0))
    p = tonos(parejo(v), [(74, 72, 98), (100, 96, 112), (128, 122, 126), (158, 148, 140), (192, 180, 160)], (.15, .46, .84, .98))
    bajo = surcos(h, 5, 26)
    return entinta(p, tramo(2.5, 3.0, bajo - .22 * pulso(N, 372)), .6), borroso(h, 9), .35


def corteza():
    N = 2048
    _, h, *_ = sp.corteza()
    v = .7 * parejo(borroso(h, 7)) + .3 * luz(h, 9, .6)
    p = tonos(parejo(v), [(52, 46, 66), (80, 70, 84), (112, 100, 104), (146, 134, 128), (184, 172, 154)], (.20, .48, .80, .95))
    return entinta(p, tramo(.9, 1.4, surcos(h, 5, 30) - .15 * pulso(N, 380))), borroso(h, 7), 1.8


def lona():
    N = 1024
    v = .7 * parejo(ruido(N, 390, 2, 14, 1.6)) + .3 * parejo(ruido(N, 391, 4, 50, 1.2, .5, 2.2))
    p = tonos(parejo(v), [(150, 146, 156), (184, 178, 176), (212, 205, 192), (232, 226, 210)], (.16, .44, .82))
    return p, ruido(N, 192, 2, 18, 1.6) * .1, .5


SUPERFICIES = ('paja', 'piedra', 'yeso', 'madera', 'roca', 'lodo', 'pasto', 'empedrado', 'corteza', 'lona')


# ---------- héroes: se repinta la imagen de color que ya trae su modelo ----------
def leer_glb(ruta):
    with open(ruta, 'rb') as f:
        b = f.read()
    n = struct.unpack('<I', b[12:16])[0]
    j, datos = json.loads(b[20:20 + n]), b[28 + n:]

    def imagen(como):
        v = j['bufferViews'][next(i for i in j['images'] if i['name'].endswith(como))['bufferView']]
        return abrir(datos[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
    def lista(i):
        a = j['accessors'][i]
        v, tipo = j['bufferViews'][a['bufferView']], {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(datos, tipo, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    p, huesos = j['meshes'][0]['primitives'][0], [j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
    malla = {k: lista(i) for k, i in p['attributes'].items()}
    return imagen('_color'), imagen('_orm'), imagen('_normal'), malla, lista(p['indices']).reshape(-1, 3), huesos


def cubre(uv, caras, lado):
    """Marca en la imagen el lugar que ocupan esas caras."""
    m = np.zeros((lado, lado), np.float32)
    for t in uv[caras] * lado:
        (x0, y0), (x1, y1) = np.maximum(np.floor(t.min(0)).astype(int) - 2, 0), np.minimum(np.ceil(t.max(0)).astype(int) + 3, lado)
        y, x = np.mgrid[y0:y1, x0:x1] + .5
        (ax, ay), (bx, by), (cx, cy) = t
        d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(d) < 1e-9:
            continue
        u, w = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / d, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d
        margen = 2.5 / max(3, abs(d) ** .5)  # un poco más allá de la cara, para que la costura no se note
        m[y0:y1, x0:x1][(u > -margen) & (w > -margen) & (u + w < 1 + margen)] = 1
    return m


def abrir(datos):
    try:
        import bpy
    except ImportError:
        from PIL import Image
        return np.asarray(Image.open(io.BytesIO(datos)).convert('RGB'), np.float32) / 255
    with tempfile.NamedTemporaryFile(suffix='.webp', delete=False) as f:
        f.write(datos)
    im = bpy.data.images.load(f.name)
    px = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(px)
    ancho, alto = im.size
    bpy.data.images.remove(im)
    os.unlink(f.name)
    return px.reshape(alto, ancho, 4)[::-1, :, :3].copy()


def suaviza(c, r):
    """Kuwahara: aplana cada mancha sin borrar su orilla."""
    def media(a):
        s = np.pad(np.cumsum(np.cumsum(np.pad(a, ((r, r), (r, r)), 'edge'), 0, dtype=np.float64), 1), ((1, 0), (1, 0)))
        k = r + 1
        return ((s[k:, k:] - s[:-k, k:] - s[k:, :-k] + s[:-k, :-k]) / k ** 2).astype(np.float32)
    g = c @ GRIS
    H, W = g.shape
    m, m2, mc = media(g), media(g * g), [media(c[..., i]) for i in range(3)]
    mejor, sale = np.full((H, W), 9., np.float32), np.zeros_like(c)
    for dy in (0, r):
        for dx in (0, r):
            I = np.ix_(np.arange(H) + dy, np.arange(W) + dx)
            var = m2[I] - m[I] ** 2
            gana = var < mejor
            mejor[gana] = var[gana]
            for i in range(3):
                sale[..., i][gana] = mc[i][I][gana]
    return sale


# Siluetas del friso del escudo, medidas sobre texturas/escudo_relieve.png en milésimas de su ancho y de su alto.
MONJES = [
    [(34, 388), (66, 372), (88, 345), (102, 318), (112, 292), (126, 276), (150, 266), (200, 262), (236, 262), (250, 254), (285, 251), (318, 257), (344, 271), (340, 279), (312, 285), (306, 292), (318, 310), (326, 328), (312, 338), (300, 336), (298, 352), (302, 372), (306, 390), (40, 390)],
    [(384, 392), (390, 382), (440, 376), (462, 364), (478, 340), (488, 316), (498, 296), (524, 278), (566, 266), (622, 260), (642, 250), (672, 243), (710, 242), (744, 248), (760, 256), (744, 268), (722, 274), (716, 282), (742, 284), (752, 300), (754, 314), (736, 318), (718, 308), (714, 330), (724, 360), (740, 380), (760, 392)],
    [(770, 292), (776, 278), (790, 267), (806, 272), (826, 284), (836, 304), (832, 330), (828, 360), (840, 391), (766, 391), (778, 360), (780, 330), (774, 312)], [(872, 386), (880, 350), (888, 312), (898, 290), (918, 274), (944, 262), (956, 246), (984, 235), (1000, 234), (1000, 386)],
]


def dentro(figura, x, y):
    m = np.zeros(x.shape, bool)
    for (x0, y0), (x1, y1) in zip(figura, figura[1:] + figura[:1]):
        if y0 != y1:
            m ^= ((y0 > y) != (y1 > y)) & (x < x0 + (y - y0) / (y1 - y0) * (x1 - x0))
    return m


def escudo():
    """El trozo de campana visto de frente: bronce oscuro, molduras claras y los monjes en oro viejo sobre un fondo verde casi negro."""
    with open(os.path.join(AQUI, 'texturas/escudo_relieve.png'), 'rb') as f:
        r = abrir(f.read())[..., 0]
    H, W = r.shape
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = (x + .5) / W * 1000, (y + .5) / H * 1000

    def suelto(a, s):  # sin que una orilla se mezcle con la contraria
        return borroso(np.pad(a, 64, 'edge'), s)[64:-64, 64:-64]
    friso, fino = tramo(226, 231, y) * tramo(391, 386, y), suelto(r, 1.2)
    detalle = fino - suelto(r, 9)
    d = detalle / (suelto(detalle ** 2, 30) ** .5 + .012)
    # La pátina une las manchas grandes. Las motas claras siguen las cavidades del relieve.
    bronce = .66 * parejo(suelto(r, 12)) + .34 * parejo(fino)
    c = tonos(bronce, [(55, 44, 40), (87, 65, 49), (124, 92, 60), (181, 140, 92)], (.27, .63, .85), .105)
    c = tinte(c, color(182, 138, 88), tramo(.93, 2.2, d) * .66)
    c = tinte(c, tonos(parejo(suelto(r, 8)), [(26, 30, 40), (38, 46, 54), (52, 62, 66)], (.45, .85), .04), friso)
    monje = suelto(sum(dentro(m, x, y) for m in MONJES).clip(0, 1).astype(np.float32), 3)
    figura = friso * tramo(.35, .65, monje)
    pliegues = tonos(np.clip(.5 + .24 * (fino - suelto(r, 14)) / (suelto((fino - suelto(r, 14)) ** 2, 34) ** .5 + .012), 0, 1), [(104, 56, 44), (168, 106, 62), (222, 164, 94), (255, 220, 156)], (.26, .46, .74), .05)
    c = tinte(c, pliegues, figura)
    c = entinta(c, friso * tramo(.05, .3, monje) * tramo(.75, .45, monje))  # el contorno de cada monje
    filos = np.max([np.exp(-((y - q) / 7) ** 2) for q in (153, 195, 221, 394, 417, 487, 704, 943)], 0)  # las molduras
    c = tinte(c, color(236, 176, 104), tramo(.55, 1.0, d) * filos * (1 - figura))
    c = tinte(c, color(212, 162, 97), tramo(1.65, 2.3, d) * (1 - friso))
    return entinta(c, tramo(.75, 1.25, -d) * np.maximum(figura, .85 * filos) * .95)


# Acero pavonado, cantos pulidos, asta estriada y terciopelo granate.
HIERRO = [(24, 23, 29), (47, 46, 53), (80, 78, 84), (150, 146, 145)]
PLACAS = dict(acero=HIERRO, malla=[(18, 17, 25), (50, 48, 56), (98, 94, 98), (158, 150, 146)], cuero=[(40, 24, 26), (78, 48, 40), (118, 76, 54), (170, 120, 82)], tela=[(40, 14, 24), (70, 22, 35), (97, 32, 42), (142, 55, 54)],
              asta=[(16, 13, 17), (39, 30, 32), (68, 52, 49), (115, 91, 76)], filo=[(60, 53, 54), (104, 94, 88), (165, 151, 135), (221, 206, 184)],
              bordado=[(122, 78, 44), (178, 126, 58), (216, 166, 82), (240, 206, 134)], bronce=[(65, 42, 35), (117, 75, 46), (166, 117, 66), (218, 169, 103)], escudo=[(58, 34, 40), (102, 64, 50), (148, 98, 64), (206, 150, 92)], hueco=[(6, 7, 12)] * 4)


def baluarte(archivo):
    """Cada material con sus propios tonos, como en su lámina, y la cara del escudo pintada aparte para que se lean sus figuras."""
    c, orm, *_ = leer_glb(archivo)
    N, crudo = len(c), c @ GRIS
    liso = suaviza(suaviza(c, 4), 2)
    g, ao = liso @ GRIS, borroso(orm[..., 0], 2)
    v = .46 * parejo(g) + .24 * parejo(borroso(g, 5)) + .30 * parejo(borroso(ao, 3))
    p, detalle, cota = np.zeros_like(c), borroso(crudo, .8) - borroso(crudo, 6), 0
    marcado = detalle / (borroso(detalle ** 2, 24) ** .5 + .006)
    for zona, donde in zonas('baluarte', N):
        cubierto = donde > .5
        q = np.interp(v, np.quantile(v[cubierto], np.linspace(0, 1, 500)), np.linspace(0, 1, 500)).astype(np.float32)
        if zona == 'malla':  # los anillos ya vienen dibujados: solo se juntan en tres tonos
            q, cota = np.clip(.50 + .26 * marcado, 0, 1), donde  # va entre los paños: si además se le oscurece el hueco, se pierde
        if zona in ('acero', 'asta', 'tela'):
            # Se conserva parte del grano fino del metal y de las fibras bajo la mancha de tinta.
            q = np.clip(q + .085 * np.clip(marcado, -1.5, 1.5), 0, 1)
        pinta = tonos(q, PLACAS[zona], (.26, .64, .93), .090 if zona in ('acero', 'tela') else .035)
        if zona == 'acero':
            rojizo = borroso(c[..., 0], 1.5) / (borroso(c[..., 2], 1.5) + .01)
            mancha = tramo(.62, .70, .6 * parejo(rojizo) + .4 * parejo(ruido(N, 411, 8, 90, 1.3)))
            pinta = tinte(pinta, tonos(q, [(48, 26, 28), (96, 54, 42), (140, 84, 58), (184, 126, 88)], (.26, .64, .93), .03), mancha * .12)
            picado = tramo(.78, .86, .7 * parejo(ruido(N, 977, 70, 70, 1.2)) + .3 * parejo(rojizo))
            pinta = tinte(pinta, tonos(q, [(84, 40, 28), (138, 68, 38), (188, 100, 50), (214, 136, 76)], (.26, .64, .93), .03), picado * .12)  # óxido en motas
            pinta = tinte(pinta, color(206, 200, 190), tramo(1.5, 2.1, marcado) * tramo(.30, .55, q) * .8)  # el filo gastado
        if zona == 'tela':  # el lodo se come el color hacia la orilla
            sucio = tramo(.44, .30, (liso.max(-1) - liso.min(-1)) / (liso.max(-1) + .001))
            pinta = tinte(pinta, pinta * color(118, 98, 118), sucio * .7)
        p = tinte(p, pinta, donde)
    raya = tramo(1.5, 2.3, surcos(crudo, 1.4, 9)) * tramo(.02, .05, borroso(crudo, 9))
    p = entinta(entinta(p, raya * (1 - .6 * cota), .75), tramo(.52, .32, ao) * (1 - .85 * cota), .85)
    return p + (estampa('baluarte', 'escudo', escudo(), p) - p) * (.62 + .38 * tramo(.35, .75, ao))[..., None]


def estampa(nombre, zona, dibujo, sobre):
    """Pone un dibujo sobre un material, siguiendo las medidas locales de sus caras. Lo que se sale del dibujo no se toca."""
    d, p, N = np.load(os.path.join(AQUI, 'texturas', f'zonas_{nombre}.npz')), sobre.copy(), len(sobre)
    H, W = dibujo.shape[:2]
    cual = d['zona'] == list(d['nombres']).index(zona)
    for t, l in zip(d['uv'][cual] * N, d['loc'][cual]):
        (x0, y0), (x1, y1) = np.maximum(np.floor(t.min(0)).astype(int) - 3, 0), np.minimum(np.ceil(t.max(0)).astype(int) + 4, N)
        y, x = np.mgrid[y0:y1, x0:x1] + .5
        (ax, ay), (bx, by), (cx, cy) = t
        area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(area) < 1e-9:
            continue
        a, b = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area
        margen = 3 / max(3, abs(area) ** .5)
        m = (a > -margen) & (b > -margen) & (a + b < 1 + margen)
        u, v = (l[0][i] + a * (l[1][i] - l[0][i]) + b * (l[2][i] - l[0][i]) for i in (0, 1))
        i, j = np.clip((1 - v) * H - .5, 0, H - 1.001), np.clip(u * W - .5, 0, W - 1.001)
        i0, j0 = i.astype(int), j.astype(int)
        fi, fj = (i - i0)[..., None], (j - j0)[..., None]
        k = (dibujo[i0, j0] * (1 - fj) + dibujo[i0, j0 + 1] * fj) * (1 - fi) + (dibujo[i0 + 1, j0] * (1 - fj) + dibujo[i0 + 1, j0 + 1] * fj) * fi
        p[y0:y1, x0:x1][m] = k[m]
    return p


def zonas(nombre, lado):
    """Qué material ocupa cada parte de la imagen, según lo anotó taller.py al crear el modelo."""
    d = np.load(os.path.join(AQUI, 'texturas', f'zonas_{nombre}.npz'))
    for i, n in enumerate(d['nombres']):
        t = d['uv'][d['zona'] == i]
        if len(t):
            yield str(n), cubre(t.reshape(-1, 2), np.arange(len(t) * 3).reshape(-1, 3), lado)


# De la sombra a la luz. Los comunes a todos y, encima, lo propio de cada quien: sus colores de siempre, más vivos.
ORO_VIEJO = [(112, 72, 54), (166, 120, 72), (212, 170, 108), (232, 202, 146)]
BRONCE = [(66, 44, 50), (118, 80, 58), (164, 120, 76), (216, 178, 122)]
COMUNES = dict(bordado=ORO_VIEJO, laton=BRONCE, hierro=[(36, 42, 66), (74, 88, 118), (116, 134, 160), (186, 202, 212)], pergamino=[(120, 100, 98), (172, 150, 128), (212, 194, 162), (236, 224, 194)],
               lacre=[(70, 12, 30), (124, 24, 40), (166, 42, 50), (212, 96, 84)], pelo=[(15, 15, 27), (31, 31, 50), (56, 58, 84), (96, 104, 132)], cuero=[(46, 28, 38), (84, 52, 50), (126, 82, 64), (180, 130, 94)])
ROPA = {
    'ballestera': dict(capa=[(22,23,21),(41,43,33),(66,67,47),(105,101,72)], musgo=[(19,20,18),(36,39,29),(61,63,40),(96,92,62)],
                       cuero=[(29,22,24),(52,39,36),(83,61,50),(126,95,72)], coraza=[(26,20,24),(48,32,31),(80,54,43),(126,88,68)],
                       tunica=[(24,21,28),(45,35,36),(66,49,45),(98,79,69)], hilo=[(68,53,36),(110,81,51),(158,128,82),(191,158,104)],
                       madera=[(40,25,26),(74,44,33),(118,72,43),(168,112,69)], oro=ORO_VIEJO, bordado=[(120,77,41),(173,120,63),(218,169,93),(250,213,144)],
                       pelo=[(12,11,15),(23,19,22),(39,32,30),(61,49,44)], piel=[(75,40,29),(132,77,49),(176,113,76),(219,163,113)],
                       tez=[(88,49,38),(145,88,60),(182,122,88),(221,169,124)], labio=[(56,23,21),(102,48,36),(149,74,51),(193,121,82)],
                       marfil=[(143,108,77),(204,165,123),(229,199,159),(255,233,202)], iris=[(32,19,13),(66,40,17),(108,77,38),(154,119,66)],
                       azabache=[(9,7,10),(23,15,17),(37,24,22),(50,33,29)]),
    'cronista': dict(tunica=[(20, 19, 29), (36, 35, 46), (54, 52, 64), (83, 78, 89)], tunica_b=[(18, 17, 27), (34, 33, 46), (51, 50, 63), (76, 74, 87)],
                     abrigo=[(15, 15, 24), (28, 28, 39), (44, 44, 57), (69, 67, 80)], paño=[(22, 21, 29), (43, 41, 52), (63, 60, 73), (92, 87, 98)],
                     estola=[(14, 13, 21), (26, 24, 32), (41, 39, 47), (60, 56, 66)], pasta=[(37, 21, 24), (65, 40, 33), (95, 60, 42), (139, 94, 64)],
                     piel=[(43, 22, 24), (77, 43, 34), (106, 62, 45), (144, 92, 66)], tez=[(34, 18, 22), (70, 40, 33), (98, 58, 43), (143, 93, 68)],
                     canas=[(49, 45, 48), (99, 94, 95), (153, 150, 148), (213, 207, 193)], marfil=[(157, 128, 90), (211, 172, 120), (232, 204, 150), (255, 237, 196)],
                     azabache=[(14, 10, 15), (24, 16, 20), (37, 24, 24), (59, 40, 32)], labio=[(42, 18, 21), (71, 32, 30), (99, 47, 40), (128, 72, 57)],
                     cuero=[(24, 19, 26), (47, 34, 34), (69, 53, 46), (106, 83, 65)],
                     bordado=[(123, 79, 51), (181, 128, 72), (219, 170, 106), (242, 208, 147)], hilo_oro=ORO_VIEJO),
    'velada': dict(lino=[(58, 50, 44), (103, 91, 78), (153, 139, 118), (204, 190, 163)], lino_o=[(46, 39, 36), (82, 71, 62), (124, 110, 93), (172, 157, 133)],
                   encaje=[(54, 46, 40), (100, 88, 74), (162, 147, 123), (224, 210, 181)], faja=[(30, 8, 20), (56, 13, 28), (88, 23, 36), (126, 42, 48)],
                   tez=[(108, 66, 56), (172, 121, 99), (212, 167, 141), (241, 209, 184)], labio=[(64, 27, 27), (112, 54, 48), (156, 86, 74), (198, 132, 114)],
                   marfil=[(140, 114, 92), (196, 168, 140), (226, 206, 178), (252, 238, 214)], iris=[(26, 20, 16), (56, 42, 26), (94, 74, 44), (136, 112, 72)],
                   azabache=[(9, 7, 10), (20, 14, 16), (33, 23, 22), (48, 34, 31)], pelo=[(11, 9, 13), (22, 18, 21), (38, 31, 32), (64, 53, 50)],
                   calzado=[(38, 29, 27), (70, 54, 45), (108, 86, 68), (156, 129, 102)],
                   guante=[(10, 10, 12), (20, 18, 19), (36, 32, 31), (61, 53, 49)], cuero=[(18, 15, 17), (34, 27, 28), (55, 43, 39), (84, 67, 56)],
                   laton=[(82, 54, 42), (146, 102, 60), (200, 152, 90), (244, 210, 146)], hierro_n=[(24, 20, 28), (46, 39, 43), (76, 64, 58), (134, 109, 82)], piel=[(126, 84, 92), (182, 132, 118), (220, 176, 148), (242, 212, 184)]),
}
# La banda: pardos y ocre sucio, sin el oro ni los colores limpios de los héroes.
BANDA = dict(parda=[(30, 24, 38), (54, 43, 54), (84, 68, 72), (130, 110, 102)], ocre=[(82, 46, 40), (142, 88, 44), (194, 134, 58), (228, 180, 98)], lino=[(82, 78, 102), (130, 122, 130), (174, 164, 154), (212, 202, 180)],
             venda=[(66, 48, 60), (110, 84, 80), (156, 126, 106), (200, 172, 140)], acolchado=[(34, 24, 36), (64, 46, 52), (98, 74, 70), (148, 118, 100)], madera=[(48, 28, 38), (86, 54, 50), (128, 86, 64), (178, 132, 94)],
             filo=[(44, 48, 70), (92, 100, 122), (142, 154, 168), (212, 220, 218)], malla=[(34, 38, 58), (70, 78, 102), (112, 124, 144), (178, 190, 196)], bronce=BRONCE, negro=[(10, 10, 20), (16, 16, 28), (26, 26, 42), (44, 46, 66)],
             hilo=[(126, 78, 46), (178, 118, 54), (216, 156, 74), (238, 196, 118)], soga=[(92, 62, 58), (146, 108, 80), (194, 156, 112), (228, 200, 152)], piel=[(80, 44, 54), (134, 80, 70), (180, 118, 92), (220, 166, 128)])
ROPA['jefe'] = BANDA
# El bandido, como en su lámina: carbón y pardo mojado, para que resalten el pañuelo ocre, la cofia, los anillos y la cuerda.
ROPA['bandido'] = dict(manto=[(24, 20, 26), (48, 41, 45), (76, 66, 65), (118, 102, 93)], jira=[(27, 20, 25), (52, 39, 40), (82, 62, 57), (128, 102, 86)], calza=[(29, 21, 25), (57, 42, 41), (88, 66, 58), (134, 106, 88)],
                       acolchado=[(20, 15, 21), (54, 40, 41), (88, 67, 60), (136, 107, 90)], cuero=[(30, 19, 23), (61, 39, 35), (96, 63, 48), (146, 104, 76)], cordel=[(52, 33, 31), (98, 65, 50), (146, 102, 72), (192, 148, 108)],
                       venda=[(47, 35, 37), (86, 65, 58), (128, 100, 82), (176, 146, 116)], suela=[(14, 10, 14), (28, 20, 23), (48, 35, 34), (82, 62, 54)], ocre=[(62, 36, 30), (108, 68, 38), (152, 102, 52), (194, 148, 88)], doblez=[(38, 20, 22), (50, 28, 25), (62, 36, 28), (80, 48, 34)],
                       lino=[(70, 65, 78), (118, 110, 114), (164, 154, 146), (206, 196, 176)], trapo=[(84, 68, 64), (136, 114, 98), (184, 160, 134), (222, 204, 174)], tez=[(74, 38, 36), (134, 78, 60), (178, 116, 86), (216, 162, 122)],
                       marfil=[(108, 88, 74), (166, 142, 116), (206, 184, 152), (238, 222, 192)], iris=[(18, 12, 14), (46, 28, 20), (88, 56, 32), (134, 94, 54)], azabache=[(7, 6, 10), (15, 11, 15), (26, 19, 22), (42, 32, 33)],
                       hilo=[(122, 76, 42), (172, 114, 52), (210, 150, 72), (234, 190, 112)], soga=[(76, 50, 44), (128, 92, 64), (178, 138, 96), (218, 186, 138)], madera=[(34, 20, 25), (66, 41, 36), (102, 67, 49), (150, 108, 78)],
                       hierro=[(28, 29, 40), (58, 60, 72), (98, 100, 108), (164, 164, 160)], filo=[(38, 38, 48), (78, 78, 86), (122, 120, 122), (180, 176, 168)], corte=[(112, 114, 122), (164, 164, 164), (206, 204, 194), (240, 236, 220)],
                       anilla=[(42, 42, 52), (92, 92, 100), (146, 144, 144), (206, 202, 190)], fondo=[(9, 8, 14), (16, 14, 20), (26, 23, 30), (44, 40, 46)], bronce=[(66, 42, 38), (124, 82, 48), (178, 126, 66), (232, 188, 114)])
# El Farolero: gris y pardo de pantano, apenas verdoso, hueso viejo y una sola cosa viva, su luz.
ROPA['farolero'] = dict(pluma=[(20, 23, 34), (48, 49, 53), (86, 83, 75), (126, 113, 93)], enves=[(18, 15, 28), (42, 34, 46), (74, 60, 64), (128, 106, 92)], pelo=[(30, 30, 42), (74, 72, 82), (124, 118, 114), (182, 172, 152)],
                        hueso=[(30, 22, 30), (98, 80, 72), (152, 130, 104), (204, 182, 146)], pata=[(38, 26, 36), (84, 58, 58), (132, 98, 82), (184, 148, 114)], garra=[(10, 10, 18), (24, 24, 36), (50, 50, 64), (128, 130, 140)],
                        tallo=[(44, 24, 32), (92, 56, 52), (146, 98, 74), (198, 150, 108)], vena=[(16, 8, 16), (36, 16, 20), (66, 32, 26), (116, 62, 38)], boca=[(44, 10, 22), (92, 24, 34), (140, 48, 48), (188, 92, 78)])
# El Surcador: negro de lodo mojado, para que salten la placa de hueso y, en rojo teja, los filamentos con que siente el suelo.
ROPA['surcador'] = dict(hueso=[(44, 32, 34), (122, 100, 82), (178, 152, 118), (226, 204, 164)], pellejo=[(21, 18, 28), (39, 33, 41), (58, 49, 54), (98, 84, 80)], crin=[(11, 10, 18), (27, 26, 37), (54, 52, 64), (102, 98, 106)],
                        garra=[(34, 24, 28), (82, 62, 52), (132, 104, 76), (188, 158, 116)], hebra=[(64, 18, 22), (128, 48, 34), (186, 86, 50), (228, 144, 92)], encia=[(20, 8, 16), (46, 18, 26), (82, 34, 38), (128, 64, 58)],
                        diente=[(110, 88, 76), (170, 146, 118), (214, 194, 160), (244, 230, 202)])


def vestida(nombre, archivo):
    """Pinta cada material con su propia escala de tonos. La cara conserva sus rasgos y solo se junta en manchas."""
    c, orm, *_ = leer_glb(archivo)
    N, crudo = len(c), c @ GRIS
    liso = suaviza(suaviza(c, 4), 2)
    g, ao = liso @ GRIS, borroso(orm[..., 0], 2)
    v = .46 * parejo(g) + .26 * parejo(borroso(g, 5)) + .28 * parejo(borroso(ao, 3))
    p, marca, rostro = np.zeros_like(c), surcos(crudo, 1.4, 9), np.zeros((N, N), np.float32)

    def pinta(zona, donde, paleta):
        dentro = donde > .5
        # Conservar los párpados y los rasgos de los rostros esculpidos sin el filtro grueso de la ropa.
        fino = nombre in ('cronista', 'ballestera', 'velada', 'bandido') and zona in ('iris', 'tez', 'canas', 'azabache', 'labio', 'marfil')
        if nombre in ('ballestera', 'velada', 'bandido') and zona == 'tez':
            # La tez ya lleva luces y sombras esculpidas. Los cuantiles exageran el grano de la mandíbula.
            tono = borroso(crudo, 1.3)
            medios = np.quantile(tono[dentro], [.03, .97])
            nivel = np.clip((tono-medios[0]) / max(.01, medios[1]-medios[0]), 0, 1)
            return tonos(nivel, paleta, (.01, .35, .89), .36)
        if zona == 'encaje':
            # Los hilos son más finos que el filtro de la ropa: se leen del horneado, con los pliegues debajo.
            h = .62 * parejo(borroso(crudo, .7)) + .20 * parejo(borroso(g, 7)) + .18 * parejo(borroso(ao, 3))
            q = np.interp(h, np.quantile(h[dentro], np.linspace(0, 1, 500)), np.linspace(0, 1, 500)).astype(np.float32)
            return tonos(q, paleta, (.12, .46, .80), .16)
        h = .72 * crudo + .28 * g if fino else v
        orden = np.linspace(0, 1, 500)
        if nombre == 'velada' and zona in ('lino', 'lino_o', 'faja'):
            h = .24 * parejo(g) + .12 * parejo(borroso(g, 5)) + .64 * parejo(borroso(ao, 2))  # mandan los pliegues, no las manchas
        if nombre == 'surcador' and zona in ('pellejo', 'hueso'):
            h = .30 * parejo(g) + .10 * parejo(borroso(g, 5)) + .60 * parejo(borroso(ao, 3))  # igual aquí: el tono sigue la forma y no parece camuflaje
        if nombre == 'bandido' and not fino:
            h = .26 * parejo(g) + .10 * parejo(borroso(g, 5)) + .64 * parejo(borroso(ao, 2))
        q = np.interp(h, np.quantile(h[dentro], orden), orden).astype(np.float32) if dentro.any() else h
        if fino:
            return tonos(q, paleta, (.15, .48, .88), .16)
        if ((nombre == 'cronista' and zona in ('tunica', 'tunica_b', 'abrigo', 'paño', 'estola', 'pasta'))
                or (nombre == 'ballestera' and zona in ('capa', 'musgo', 'cuero', 'coraza', 'tunica'))
                or (nombre == 'velada' and zona in ('lino', 'lino_o', 'faja', 'guante', 'cuero', 'calzado'))
                or (nombre == 'bandido' and zona in ('manto', 'jira', 'calza', 'acolchado', 'cuero', 'venda', 'ocre', 'lino', 'trapo', 'madera', 'filo'))):
            # Recuperar la trama fina del horneado y el roce en los dobleces.
            q = np.clip(q + .085 * np.clip((crudo - g) / (g + .01) * 5, -1.5, 1.5), 0, 1)
        if nombre == 'surcador' and zona in ('pellejo', 'hueso', 'crin'):
            return tonos(np.clip(q + .10 * np.clip((crudo - g) / (g + .01) * 4, -1.5, 1.5), 0, 1), paleta, (.16, .50, .90), .09)
        return tonos(q, paleta, (.24, .60, .92), .105 if nombre in ('cronista', 'ballestera', 'velada', 'bandido') else .03)
    for zona, donde in zonas(nombre, N):
        if zona == 'rostro':
            rostro = donde
            fino = suaviza(c, 2)
            h, dentro = fino @ GRIS, donde > .5
            q = np.interp(h, np.quantile(h[dentro], np.linspace(0, 1, 500)), np.linspace(0, 1, 500)).astype(np.float32)
            cara = tonos(q, ROPA[nombre]['piel'], (.13, .34, .74), .03)
            p = tinte(p, cara, donde)
            p = entinta(p, donde * tramo(.045, .02, q), .8)
            continue
        paleta = ROPA[nombre].get(zona) or COMUNES[zona]
        p = tinte(p, pinta(zona, donde, paleta), donde)
        if zona == 'hueso':  # las grietas se dibujan con tinta: es lo que da edad al cráneo
            p = entinta(p, donde * tramo(.90, .66, borroso(crudo, .6) / (borroso(crudo, 7) + 1e-3)), .70)
        if zona in ('tunica_b', 'abrigo'):  # el ribete va dibujado en la misma tela
            p = tinte(p, color(*ORO_VIEJO[2]), donde * tramo(1.5, 2.2, borroso(c[..., 0], .8) / (borroso(c[..., 2], .8) + .01)))
    raya = tramo(1.4, 2.2, marca) * tramo(.015, .04, borroso(crudo, 9))
    p = entinta(p, raya, .72)
    return tinte(p, p * color(118, 108, 160), tramo(.22, .08, ao) * (1 - .7 * rostro))  # lo más metido baja a sombra fría, sin llegar a la tinta


HEROES = {'baluarte': baluarte, **{n: (lambda archivo, n=n: vestida(n, archivo)) for n in ROPA}}


def hacer(nombre):
    if nombre in HEROES:
        sp.SALIDA = os.path.abspath(os.path.join(AQUI, '../public/heroes'))
        sp.guardar(f'{nombre}_tinta', HEROES[nombre](os.path.join(sp.SALIDA, f'{nombre}.glb'))[::1, ::1], 90)
        return
    sp.SALIDA = os.path.abspath(os.path.join(AQUI, '../public/pueblo/tinta'))
    c, h, fuerza = globals()[nombre]()
    if len(c) == 2048:  # a la mitad: las orillas duras quedan sin dientes
        c = (c[::2, ::2] + c[1::2, ::2] + c[::2, 1::2] + c[1::2, 1::2]) / 4
        h = h[::2, ::2]
    sp.guardar(nombre, c, 88)
    sp.guardar(f'{nombre}_relieve', sp.normales(h, fuerza)[::2, ::2], 88)


if __name__ == '__main__':
    pedidas = [a for a in sys.argv[1:] if a in SUPERFICIES or a in HEROES]
    for x in pedidas or (*SUPERFICIES, *HEROES):
        hacer(x)
    print('LISTO', ', '.join(pedidas or ('todas las texturas',)))
