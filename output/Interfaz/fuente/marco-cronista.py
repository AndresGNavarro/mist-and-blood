"""Marco de la tarjeta del Cronista: tapa de grimorio en cuero ciruela, con pespunte, dorado estampado, cantoneras de cobre viejo
y una gema por elemento en cada esquina (fuego, aire, agua y tierra, en el sentido del reloj). Mismo método que marco-baluarte.py.
Uso, desde la raíz: node output/Interfaz/fuente/marco.mjs cronista [muestras]"""
import sys, os, bpy, numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
SAL, N = os.path.abspath(args[0]), int(args[1]) if len(args) > 1 else 160
W, H, S = 400, 158, 3
X0, X1, Y0, Y1 = -30, 430, -26, 190
nx, ny = (X1 - X0) * S + 1, (Y1 - Y0) * S + 1
x, y = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny))
rng = np.random.default_rng(23)

def ruido(paso, sx=1.0, sy=1.0):
    u, v = (x - X0) / (paso * sx), (y - Y0) / (paso * sy)
    g = rng.uniform(-1, 1, (int(v.max()) + 3, int(u.max()) + 3))
    i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b
fbm = lambda p, o=4: sum(ruido(p / 2 ** k) / 2 ** k for k in range(o)) / 1.6
def celdas(paso):
    """Grano del cuero: distancia a la frontera entre celdas."""
    u, v = (x - X0) / paso + 1, (y - Y0) / paso + 1; i, j = u.astype(int), v.astype(int)
    g = rng.uniform(0, 1, (j.max() + 3, i.max() + 3, 2)); d1 = np.full(x.shape, 9.0); d2 = d1.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            d = np.hypot(i + a + g[j + b, i + a, 0] - u, j + b + g[j + b, i + a, 1] - v)
            d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    return d2 - d1
def poli(pts):
    d, dentro = np.full(x.shape, 1e9), np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - ex * t, y - ay - ey * t))
        if ey: dentro ^= ((ay > y) != (by > y)) & (x < ex * (y - ay) / ey + ax)
    return np.where(dentro, -d, d)
suave = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def caja(d, r):
    """Distancia con signo a la tarjeta agrandada d, con esquinas redondas."""
    qx, qy = np.abs(x - W / 2) - (W / 2 + d - r), np.abs(y - H / 2) - (H / 2 + d - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

borde = caja(1, 7)
uso = fbm(11)
horizontal = np.abs(y - H / 2) / (H / 2) > np.abs(x - W / 2) / (W / 2)
largo = np.where(horizontal, x - W / 2, y - H / 2)            # avance a lo largo de cada lado, desde su centro

# Cuero acolchado, con grano y pespunte
t = np.abs(borde); banda = 7.6 - t + uso * .25
grano = suave(celdas(1.9), 0, .35)
alto = suave(banda, 0, 2.6) * 3.4 + suave(6.5 - t, 0, 6.5) * 1.1 + (grano * .34 + fbm(16) * .5) * (banda > 0)
hundido = suave(1.1 - np.abs(t - 5.2), 0, 1); alto -= hundido * .7
fase = (largo / 5.4) % 1; punt = suave(.36 - np.abs(fase - .5), 0, .1)
hebra = suave(.75 - np.abs(t - 5.2), 0, .5) * punt
alto += hebra * (1.25 + .25 * np.sin(largo * 6 + borde * 4)); metal = np.zeros_like(x); hilo = hebra.copy()
# Dorado estampado: una guía ondulada con un rombo en cada vuelta, como en su estola
onda = np.where(horizontal, 1, .9) * 1.7 * np.sin(largo * 2 * np.pi / 26)
guia = suave(.55 - np.abs(borde - onda) * .92, 0, .4)
rombo = suave(1.9 - np.abs(borde) * .9 - np.abs(((largo / 13) % 1 - .5) * 13), 0, .5)
oro = np.maximum(guia, rombo) * suave(uso + ruido(1.3) * .5, -.75, -.25)      # gastado a trechos
alto -= oro * .3; metal = np.maximum(metal, oro)
# Filete interior
f = np.abs(borde + 11.2); alto += suave(1.05 - f, 0, .7) * 1.3; metal = np.maximum(metal, suave(1.05 - f, 0, .4)); hilo *= 1 - metal

martillo = fbm(8) * .3 + ruido(1.4) * .08 + ruido(1.0, 1, 8) * .05
placas, gema, luzgema = [], np.zeros_like(x), np.zeros((*x.shape, 3)); tinte = np.zeros((*x.shape, 3))
def pieza(p, tope, filete, m2=.5):
    global alto, metal, hilo
    placas.append(p); q = -p + uso * .3; m = suave(q, -.2, .5)
    h = 1.8 + np.minimum(np.clip(q, 0, None) * 1.7, tope) + martillo
    r = suave(.6 - np.abs(-p - filete), 0, .35) * (q > 1); h -= r * m2
    alto, metal, hilo = alto * (1 - m) + h * m, np.maximum(metal * (1 - m), m), hilo * (1 - m); return m
bez = lambda a, b, c, n=14: [tuple((1 - k) ** 2 * a[i] + 2 * (1 - k) * k * b[i] + k * k * c[i] for i in (0, 1)) for k in np.linspace(0, 1, n)]
# Cantonera: brazos que acaban en hoja y lado interior en curva
canto = [(-9.5, -5), (-8.5, -8.5), (-5, -9.5)] + [(34, -9.5)] + bez((34, -9.5), (46, -9), (60, 0)) + bez((60, 0), (48, 3), (43, 7.5)) + bez((43, 7.5), (14, 9), (7.5, 38), 22)
canto += bez((7.5, 38), (3, 43), (0, 53)) + bez((0, 53), (-9, 42), (-9.5, 32))
canto = [p for i, p in enumerate(canto) if i == 0 or np.hypot(p[0] - canto[i - 1][0], p[1] - canto[i - 1][1]) > .05]
COLOR = {'fuego': ((.10, .02, .008), (1, .17, .02)), 'aire': ((.05, .085, .09), (.42, .95, 1)), 'agua': ((.008, .03, .09), (.03, .3, 1)), 'tierra': ((.06, .042, .01), (.6, .3, .02))}
brasa = fbm(5, 3)
for nombre, sx, sy in (('fuego', 0, 0), ('aire', 1, 0), ('agua', 1, 1), ('tierra', 0, 1)):
    g = lambda u, v: (W + 1 - u if sx else -1 + u, H + 1 - v if sy else -1 + v)
    pieza(poli([g(*p) for p in canto]), 4.2, 2.3)
    # Voluta grabada en cada brazo y su remache
    for u, v in ((29, -1), (-1, 25)):
        a, b = g(u, v); r = np.hypot(x - a, y - b); k = suave(2.6 - r, 0, .5); alto = alto * (1 - k) + (5.6 + np.sqrt(np.clip(6.8 - r * r, 0, None)) * .9) * k
        alto -= suave(.6 - np.abs(r - 4.1), 0, .4) * .5
    a, b = g(4.2, 4.2); r = np.hypot(x - a, y - b); ang = np.arctan2(y - b, x - a)
    aro = suave(11.4 - r, 0, .8); alto = alto * (1 - aro) + (4.6 + 2.6 * suave(1.9 - np.abs(r - 9.2), 0, 1.9) + .35 * np.cos(ang * 28) * suave(1.1 - np.abs(r - 9.2), 0, .8) + martillo * .4) * aro; metal = np.maximum(metal, aro)
    k = suave(7.6 - r, 0, .5); domo = np.sqrt(np.clip(1 - (r / 7.9) ** 2, 0, 1))
    alto = alto * (1 - k) + (3.6 + 5 * domo) * k; metal *= 1 - k; gema = np.maximum(gema, k)
    apagada, viva = COLOR[nombre]
    adentro = (.12 + .95 * suave(((y - b) + (x - a) * .4) / 7, -.7, 1) + brasa * .55) * (1 - .55 * suave(r, 4.5, 7.6))
    for c in range(3):
        tinte[..., c] += k * apagada[c] * (1 + brasa * .5); luzgema[..., c] += k * viva[c] * np.clip(adentro, .05, 1.4)
# Broche de arriba y medallón de abajo
pieza(poli([(W / 2 + u, -1 + v) for u, v in [(-36, 0), (-13, -5), (0, -10.5), (13, -5), (36, 0), (13, 5), (0, 12), (-13, 5)]]), 4.2, 2.2)
r = np.abs(x - W / 2) + np.abs(y + .2); k = suave(4.4 - r, 0, .5); alto += k * np.clip(4.4 - r, 0, None) * .5
cx, cy = W / 2, H + 2; r = np.hypot(x - cx, y - cy)
ala = [(W / 2 + u, H + 1 + v) for u, v in bez((-64, 0), (-36, -9), (-14, -9)) + bez((14, -9), (36, -9), (64, 0)) + bez((64, 0), (36, 9), (14, 9)) + bez((-14, 9), (-36, 9), (-64, 0))]
pieza(poli([p for i, p in enumerate(ala) if i == 0 or p != ala[i - 1]][:-1]), 4.2, 2.2)
placas.append(r - 21.5); disco = suave(21.5 - r, 0, .8)
alto = alto * (1 - disco) + (4.4 + 2.6 * suave(2 - np.abs(r - 19), 0, 2) + martillo * .5) * disco; metal = np.maximum(metal * (1 - disco), disco); hilo *= 1 - disco
pozo = suave(16.8 - r, 0, .6); alto = alto * (1 - pozo) + (3.6 + grano * .3) * pozo; metal *= 1 - pozo
im = bpy.data.images.load(os.path.join(SAL, 'simbolo.png')); w, h = im.size
px = np.array(im.pixels[:]).reshape(h, w, 4)[::-1, :, 0]
for _ in range(2): px = sum(np.roll(px, (a, b), (0, 1)) for a in range(-2, 3) for b in range(-2, 3)) / 25
L = 31; u, v = (x - (cx - L / 2)) / L * (w - 1), (y - (cy - L / 2)) / L * (h - 1); ok = (u >= 0) & (u <= w - 1) & (v >= 0) & (v <= h - 1)
s = np.where(ok, px[np.clip(v, 0, h - 1).astype(int), np.clip(u, 0, w - 1).astype(int)], 0)
alto += suave(s, .06, .6) * 2.1; dorado = suave(s, .1, .35); metal = np.maximum(metal, dorado)

fuera = np.minimum.reduce(placas); union = np.minimum(-banda, fuera)
alfa = np.maximum(suave(-union, -.35, .35), (borde < -3).astype(float))
fondo = suave(-borde, 7.2, 8.6) * (fuera > 0) * (1 - metal)
alto += fondo * (grano * .13 + fbm(14) * .3)
alto = np.where(alfa > 0, np.maximum(alto, -.5), 0)

# Colores: cuero, cobre viejo con pátina en los huecos, hilo y gemas
mezcla = lambda f, a, b: np.asarray(a) * (1 - f[..., None]) + np.asarray(b) * f[..., None]
patina = suave(fbm(9) + ruido(1.8) * .3, -.5, .6)
col = mezcla(suave(uso, -.6, .7), (.034, .010, .026), (.085, .028, .058)) * (.55 + .45 * grano[..., None])
col = mezcla(suave(1.2 - (7.6 - t), 0, 1.2) * .5 * (banda > 0), col, (.17, .085, .055))      # canto rozado
col = mezcla(fondo, col, np.array((.005, .0032, .007)) * (.8 + .3 * grano[..., None]))
col = mezcla(pozo * (1 - metal), col, (.022, .008, .026))
col = mezcla(hilo, col, (.24, .125, .065)); col = mezcla(metal, col, mezcla(patina, (.2, .105, .055), (.66, .37, .19)))
col = mezcla(dorado, col, (1, .74, .46)); col = mezcla(gema, col, tinte)
rug = np.clip(.62 - .1 * uso + fondo * .15, .3, .9); rug = rug * (1 - metal) + (.5 - .2 * patina) * metal; rug = rug * (1 - dorado) + .55 * dorado; rug = rug * (1 - gema) + .09 * gema

E = 1 / 40
bpy.ops.wm.read_factory_settings(use_empty=True); esc = bpy.context.scene
co = np.stack([(x - (X0 + X1) / 2) * E, -(y - (Y0 + Y1) / 2) * E, alto * E], -1).reshape(-1, 3)
i = np.arange(nx * ny).reshape(ny, nx); caras = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4)
me = bpy.data.meshes.new('marco'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.astype('f').ravel())
me.loops.add(caras.size); me.loops.foreach_set('vertex_index', caras.astype('i').ravel())
me.polygons.add(len(caras)); me.polygons.foreach_set('loop_start', np.arange(0, caras.size, 4, dtype='i'))
me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(caras), bool))
for nombre, datos in (('color', col), ('luz', luzgema), ('datos', np.stack([metal, rug, alfa], -1))):
    a = me.color_attributes.new(nombre, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([datos, np.ones((*x.shape, 1))], -1).astype('f').ravel())
ob = bpy.data.objects.new('marco', me); esc.collection.objects.link(ob)
mat = bpy.data.materials.new('grimorio'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); une = nt.links.new
def nodo(tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items(): setattr(n, k, v)
    return n
capa = lambda n: nodo('ShaderNodeVertexColor', layer_name=n).outputs[0]
sep = nodo('ShaderNodeSeparateColor'); une(capa('datos'), sep.inputs[0]); pbr = nodo('ShaderNodeBsdfPrincipled')
# Aristas más pulidas que el resto
geo = nodo('ShaderNodeNewGeometry'); filo = nodo('ShaderNodeMapRange'); une(geo.outputs['Pointiness'], filo.inputs[0])
for k, v in ((1, .47), (2, .56), (3, .45), (4, 1.45)): filo.inputs[k].default_value = v
pule = nodo('ShaderNodeVectorMath', operation='SCALE'); une(capa('color'), pule.inputs[0]); une(filo.outputs[0], pule.inputs['Scale'])
une(pule.outputs[0], pbr.inputs['Base Color']); une(sep.outputs[0], pbr.inputs['Metallic']); une(sep.outputs[1], pbr.inputs['Roughness'])
une(capa('luz'), pbr.inputs['Emission Color']); pbr.inputs['Emission Strength'].default_value = 0
nada, mix, sal = nodo('ShaderNodeBsdfTransparent'), nodo('ShaderNodeMixShader'), nodo('ShaderNodeOutputMaterial')
une(sep.outputs[2], mix.inputs[0]); une(nada.outputs[0], mix.inputs[1]); une(pbr.outputs[0], mix.inputs[2]); une(mix.outputs[0], sal.inputs[0]); me.materials.append(mat)

def luz(pos, energia, color, tam, ancho=None):
    d = bpy.data.lights.new('luz', 'AREA'); d.energy, d.color, d.size = energia, color, tam
    if ancho: d.shape, d.size_y = 'RECTANGLE', ancho
    o = bpy.data.objects.new('luz', d); o.location = pos; o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); esc.collection.objects.link(o); return o
luces = [luz((-5, 6.5, 5), 1050, (1, .95, .88), 3), luz((7, -4, 5), 260, (.5, .68, 1), 4), luz((0, 7, 2.2), 460, (.82, .9, 1), 11, 1)]
esc.world = bpy.data.worlds.new('m'); esc.world.use_nodes = True; aire = esc.world.node_tree.nodes['Background']; aire.inputs[0].default_value = (.35, .42, .5, 1); aire.inputs[1].default_value = .28
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); esc.collection.objects.link(cam); esc.camera = cam
cam.data.type, cam.data.ortho_scale, cam.location = 'ORTHO', (X1 - X0) * E, (0, 0, 12)
esc.render.engine = 'CYCLES'; cy2 = esc.cycles; cy2.samples, cy2.use_denoising = N, True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    cy2.device = 'GPU'
except Exception as err: print('sin GPU', err)
r = esc.render; r.resolution_x, r.resolution_y, r.film_transparent = (X1 - X0) * S, (Y1 - Y0) * S, True
r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'; esc.view_settings.view_transform = 'AgX'; esc.view_settings.look = 'AgX - Medium High Contrast'
r.filepath = os.path.join(SAL, 'metal.png'); bpy.ops.render.render(write_still=True)
for o in luces: o.hide_render = True
aire.inputs[1].default_value = 0; pbr.inputs['Emission Strength'].default_value = 1.15
esc.view_settings.view_transform, esc.view_settings.look = 'Standard', 'None'
r.film_transparent = False; r.filepath = os.path.join(SAL, 'magma.png'); bpy.ops.render.render(write_still=True)
