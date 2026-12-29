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
    'ballestera': dict(capa=[(26, 42, 42), (46, 72, 52), (80, 102, 58), (142, 154, 92)], coraza=[(42, 26, 36), (76, 46, 46), (112, 72, 58), (166, 118, 86)], tunica=[(36, 26, 42), (62, 44, 58), (92, 68, 76), (138, 108, 102)],
                       madera=[(56, 30, 36), (100, 56, 48), (146, 88, 62), (198, 138, 92)], oro=ORO_VIEJO, piel=[(94, 50, 58), (150, 88, 74), (194, 126, 96), (230, 172, 130)]),
    'cronista': dict(tunica=[(22, 20, 48), (40, 40, 88), (62, 66, 126), (106, 114, 170)], tunica_b=[(22, 20, 48), (40, 40, 88), (62, 66, 126), (106, 114, 170)], abrigo=[(17, 15, 38), (31, 31, 70), (50, 53, 102), (90, 97, 148)],
                     paño=[(30, 24, 56), (56, 48, 98), (86, 80, 136), (134, 132, 182)], estola=[(14, 12, 30), (25, 23, 52), (39, 38, 76), (68, 70, 114)], pasta=[(46, 22, 32), (88, 44, 42), (130, 74, 54), (184, 124, 84)],
                     piel=[(46, 25, 36), (82, 47, 46), (126, 77, 60), (176, 118, 84)]),
    'velada': dict(lino=[(98, 88, 112), (152, 140, 142), (202, 190, 170), (238, 229, 205)], encaje=[(122, 112, 130), (178, 168, 164), (220, 211, 192), (246, 240, 222)], faja=[(46, 10, 36), (86, 18, 48), (124, 30, 58), (174, 66, 78)],
                   guante=[(16, 16, 28), (34, 34, 52), (58, 61, 84), (104, 110, 134)], hierro_n=[(28, 24, 36), (54, 46, 54), (86, 74, 70), (150, 124, 94)], piel=[(126, 84, 92), (182, 132, 118), (220, 176, 148), (242, 212, 184)]),
}
# La banda: pardos y ocre sucio, sin el oro ni los colores limpios de los héroes.
BANDA = dict(parda=[(30, 24, 38), (54, 43, 54), (84, 68, 72), (130, 110, 102)], ocre=[(82, 46, 40), (142, 88, 44), (194, 134, 58), (228, 180, 98)], lino=[(82, 78, 102), (130, 122, 130), (174, 164, 154), (212, 202, 180)],
             venda=[(66, 48, 60), (110, 84, 80), (156, 126, 106), (200, 172, 140)], acolchado=[(34, 24, 36), (64, 46, 52), (98, 74, 70), (148, 118, 100)], madera=[(48, 28, 38), (86, 54, 50), (128, 86, 64), (178, 132, 94)],
             filo=[(44, 48, 70), (92, 100, 122), (142, 154, 168), (212, 220, 218)], malla=[(34, 38, 58), (70, 78, 102), (112, 124, 144), (178, 190, 196)], bronce=BRONCE, negro=[(10, 10, 20), (16, 16, 28), (26, 26, 42), (44, 46, 66)],
             hilo=[(126, 78, 46), (178, 118, 54), (216, 156, 74), (238, 196, 118)], soga=[(92, 62, 58), (146, 108, 80), (194, 156, 112), (228, 200, 152)], piel=[(80, 44, 54), (134, 80, 70), (180, 118, 92), (220, 166, 128)])
ROPA |= {'bandido': BANDA, 'jefe': BANDA}


def vestida(nombre, archivo):
    """Pinta cada material con su propia escala de tonos. La cara conserva sus rasgos y solo se junta en manchas."""
    c, orm, *_ = leer_glb(archivo)
    N, crudo = len(c), c @ GRIS
    liso = suaviza(suaviza(c, 4), 2)
    g, ao = liso @ GRIS, borroso(orm[..., 0], 2)
    v = .46 * parejo(g) + .26 * parejo(borroso(g, 5)) + .28 * parejo(borroso(ao, 3))
    p, marca, rostro = np.zeros_like(c), surcos(crudo, 1.4, 9), np.zeros((N, N), np.float32)

    def pinta(donde, paleta, cortes=(.24, .60, .92)):
        dentro = donde > .5
        q = np.interp(v, np.quantile(v[dentro], np.linspace(0, 1, 500)), np.linspace(0, 1, 500)).astype(np.float32) if dentro.any() else v
        return tonos(q, paleta, cortes, .03)
    for zona, donde in zonas(nombre, N):
        if zona == 'rostro':
            rostro = donde
            fino = suaviza(c, 2)
            h, dentro = fino @ GRIS, donde > .5
            q = np.interp(h, np.quantile(h[dentro], np.linspace(0, 1, 500)), np.linspace(0, 1, 500)).astype(np.float32)
            cara = tonos(q, ROPA[nombre]['piel'], (.13, .34, .74), .03)
            cano = tramo(.30, .20, (fino.max(-1) - fino.min(-1)) / (fino.max(-1) + .01)) * tramo(.06, .11, h)  # barba y cejas canas
            p = tinte(p, tinte(cara, tonos(q, [(56, 54, 72), (104, 104, 120), (152, 152, 162), (204, 204, 204)], (.30, .55, .85), .03), cano * (nombre == 'cronista')), donde)
            p = entinta(p, donde * tramo(.045, .02, q), .8)
            continue
        paleta = ROPA[nombre].get(zona) or COMUNES[zona]
        p = tinte(p, pinta(donde, paleta), donde)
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
