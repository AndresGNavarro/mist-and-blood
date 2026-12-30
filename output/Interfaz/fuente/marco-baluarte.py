"""Marco de la tarjeta del Baluarte: hierro forjado con filetes de bronce y una veta de magma en su canal.
Es un relieve calculado (un punto por píxel) que Blender ilumina. Salen dos capas: el metal y lo que arde.
Uso, desde la raíz: node output/Interfaz/fuente/marco.mjs baluarte [muestras]"""
import sys, os, bpy, numpy as np
args = sys.argv[sys.argv.index('--') + 1:]
SAL, N = os.path.abspath(args[0]), int(args[1]) if len(args) > 1 else 160
W, H, S = 400, 158, 3                          # tarjeta en px y puntos por px
X0, X1, Y0, Y1 = -30, 430, -26, 190            # lo que sobresale
nx, ny = (X1 - X0) * S + 1, (Y1 - Y0) * S + 1
x, y = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny))
rng = np.random.default_rng(11)

def ruido(paso, sx=1.0, sy=1.0):
    u, v = (x - X0) / (paso * sx), (y - Y0) / (paso * sy)
    g = rng.uniform(-1, 1, (int(v.max()) + 3, int(u.max()) + 3))
    i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return (g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b
fbm = lambda p, o=4: sum(ruido(p / 2 ** k) / 2 ** k for k in range(o)) / 1.6

def poli(pts):
    """Distancia con signo a un polígono: negativa por dentro."""
    d, dentro = np.full(x.shape, 1e9), np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - ex * t, y - ay - ey * t))
        if ey: dentro ^= ((ay > y) != (by > y)) & (x < ex * (y - ay) / ey + ax)
    return np.where(dentro, -d, d)
suave = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

c = 11
borde = poli([(-1 + c, -1), (W + 1 - c, -1), (W + 1, -1 + c), (W + 1, H + 1 - c), (W + 1 - c, H + 1), (-1 + c, H + 1), (-1, H + 1 - c), (-1, -1 + c)])
gasto = fbm(9) * .75 + ruido(2.4) * .22
t = np.abs(borde + fbm(14, 2) * .35)
banda = 6.6 - t + gasto * .7                    # cuánto falta para salirse de la banda
martillo = fbm(7) * .42 + ruido(1.6) * .12 + ruido(1.0, 9, 1) * .06
alto = suave(banda, 0, 2.0) * 3.4 + suave(4.4 - t + gasto * .5, 0, .9) * 1.5 + martillo * (banda > 0)

# Canal con la veta: se ensancha, se angosta y a trechos se enfría
ancho = 1.15 + fbm(17, 3) * .75
canal = suave(2.5 + gasto * .4 - t, 0, 1.0)
alto = alto * (1 - canal * .8)
veta = suave(ancho - np.abs(borde + fbm(6, 3) * .9), -.35, .55) * (.45 + .55 * suave(fbm(34, 2), -.45, .35))
# Grietas finas que se abren desde el canal
g = np.abs(fbm(15, 3)); hendida = suave(.022 - g, 0, .016) * (t < 6.2) * suave(fbm(40, 2), 0, .3)
alto -= hendida * 1.1; veta = np.maximum(veta, hendida * .55 * suave(6 - t, 0, 4))

bronce = np.zeros_like(x)
# Filete interior
f = np.abs(borde + 11.2); alto += suave(1.05 - f, 0, .7) * 1.3; bronce = np.maximum(bronce, suave(1.05 - f, 0, .4))

placas = []
def placa(pts, tope, filete=3.1):
    global alto, bronce, veta
    p = poli(pts); placas.append(p); q = -p + gasto * .55
    m = suave(q, -.2, .5)
    h = 1.6 + np.minimum(np.clip(q, 0, None) * 1.55, tope) + martillo * .8
    r = suave(.62 - np.abs(-p - filete), 0, .35) * (h > 3)
    h -= r * .9
    alto = alto * (1 - m) + h * m; veta = veta * (1 - m); bronce = np.maximum(bronce * (1 - m), r * .9)
    return m
esq = [(-5, -11), (30, -11), (37, -7.5), (66, 0), (37, 6.5), (27, 8.5), (15, 8.5), (8.5, 15), (8.5, 25), (6.5, 33), (0, 56), (-7.5, 33), (-11, 27), (-11, -5)]
for sx, sy in ((0, 0), (1, 0), (0, 1), (1, 1)):
    f = lambda u, v: (W + 1 - u if sx else -1 + u, H + 1 - v if sy else -1 + v)
    placa([f(*p) for p in esq], 5.6)
    cx, cy = f(-.5, -.5); r = np.abs(x - cx) + np.abs(y - cy)
    k = suave(8.4 - r, 0, .6); alto = alto * (1 - k) + (6.2 + np.clip(8.4 - r, 0, None) * .95 + martillo * .4) * k; bronce *= 1 - k
placa([(W / 2 + u, -1 + v) for u, v in [(-34, 0), (-14, -6), (-7, -10), (7, -10), (14, -6), (34, 0), (11, 6), (0, 13), (-11, 6)]], 4.6, 2.6)
centro = placa([(W / 2 + u, H + 1 + v) for u, v in [(-58, 0), (-27, -7), (-17, -15), (17, -15), (27, -7), (58, 0), (25, 8), (15, 14), (0, 26), (-15, 14), (-25, 8)]], 5.6, 2.2)

# Símbolo del héroe, en relieve de bronce
im = bpy.data.images.load(os.path.join(SAL, 'simbolo.png')); w, h = im.size
px = np.array(im.pixels[:]).reshape(h, w, 4)[::-1, :, 0]
for _ in range(2): px = sum(np.roll(px, (a, b), (0, 1)) for a in range(-3, 4) for b in range(-3, 4)) / 49
L = 25; u, v = (x - (W / 2 - L / 2)) / L * (w - 1), (y - (H - 9.5)) / L * (h - 1)
ok = (u >= 0) & (u <= w - 1) & (v >= 0) & (v <= h - 1)
s = np.where(ok, px[np.clip(v, 0, h - 1).astype(int), np.clip(u, 0, w - 1).astype(int)], 0)
alto += suave(s, .2, .8) * 1.7; bronce = np.maximum(bronce, suave(s, .35, .65))

union = np.minimum.reduce([-(banda), *placas])
alfa = np.maximum(suave(-union, -.35, .35), (borde < -3).astype(float))
fondo = suave(-borde, 6, 7.4) * (np.minimum.reduce(placas) > 0) * (1 - bronce)
alto += fondo * (fbm(12) * .3 + ruido(1.0, 14, 1) * .05)
alto = np.where(alfa > 0, np.maximum(alto, -.5), 0)

E = 1 / 40                                      # px a unidades de Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
co = np.stack([(x - (X0 + X1) / 2) * E, -(y - (Y0 + Y1) / 2) * E, alto * E], -1).reshape(-1, 3)
i = np.arange(nx * ny).reshape(ny, nx)
caras = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4)
me = bpy.data.meshes.new('marco'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.astype('f').ravel())
me.loops.add(caras.size); me.loops.foreach_set('vertex_index', caras.astype('i').ravel())
me.polygons.add(len(caras)); me.polygons.foreach_set('loop_start', np.arange(0, caras.size, 4, dtype='i'))
me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(caras), bool))
for nombre, datos in (('mezcla', (bronce, veta, alfa)), ('piso', (fondo, suave(fbm(20), -.6, .6), suave(2.2 - np.abs(t - 2.5), 0, 2.2) * (np.minimum.reduce(placas) > 0)))):
    a = me.color_attributes.new(nombre, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.stack([*datos, np.ones_like(x)], -1).astype('f').ravel())
ob = bpy.data.objects.new('marco', me); esc.collection.objects.link(ob)

mat = bpy.data.materials.new('forja'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
def nodo(tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def separa(nombre):
    a, b = nodo('ShaderNodeVertexColor', layer_name=nombre), nodo('ShaderNodeSeparateColor'); nt.links.new(a.outputs[0], b.inputs[0]); return b.outputs
def mezcla(f, a, b):
    m = nodo('ShaderNodeMix', data_type='RGBA'); nt.links.new(f, m.inputs[0])
    for v, k in ((a, 6), (b, 7)):
        if isinstance(v, tuple): m.inputs[k].default_value = (*v, 1)
        else: nt.links.new(v, m.inputs[k])
    return m.outputs[2]
def cuenta(op, a, b):
    m = nodo('ShaderNodeMath', operation=op)
    for v, k in ((a, 0), (b, 1)):
        if isinstance(v, (int, float)): m.inputs[k].default_value = v
        else: nt.links.new(v, m.inputs[k])
    return m.outputs[0]
br, ve, al = separa('mezcla')[:3]; pi, ma, ti = separa('piso')[:3]
geo = nodo('ShaderNodeNewGeometry'); filo = nodo('ShaderNodeMapRange'); nt.links.new(geo.outputs['Pointiness'], filo.inputs[0])
for k, v in ((1, .5), (2, .56), (3, 0), (4, 1)): filo.inputs[k].default_value = v
hierro = mezcla(ma, (.075, .077, .084), (.2, .195, .195))
hierro = mezcla(filo.outputs[0], hierro, (.5, .48, .46))
hierro = mezcla(cuenta('MULTIPLY', ti, .75), hierro, (.02, .013, .01))      # tiznado junto a la veta
color = mezcla(pi, mezcla(br, hierro, (.78, .5, .22)), (.0025, .0035, .005))
pbr = nodo('ShaderNodeBsdfPrincipled'); nt.links.new(color, pbr.inputs['Base Color'])
nt.links.new(cuenta('SUBTRACT', 1, cuenta('MULTIPLY', pi, .8)), pbr.inputs['Metallic'])
nt.links.new(cuenta('ADD', cuenta('MULTIPLY', ma, .22), cuenta('ADD', cuenta('MULTIPLY', pi, .35), .3)), pbr.inputs['Roughness'])
calor = nodo('ShaderNodeValToRGB'); nt.links.new(ve, calor.inputs[0]); e = calor.color_ramp.elements
e[0].color, e[1].color, e[1].position = (.25, .012, 0, 1), (1, .5, .12, 1), 1
m = e.new(.5); m.color = (1, .13, .015, 1)
nt.links.new(calor.outputs[0], pbr.inputs['Emission Color'])
fuerza = cuenta('MULTIPLY', cuenta('POWER', ve, 1.6), 0.0); nt.links.new(fuerza, pbr.inputs['Emission Strength'])
nada, une, sal = nodo('ShaderNodeBsdfTransparent'), nodo('ShaderNodeMixShader'), nodo('ShaderNodeOutputMaterial')
nt.links.new(al, une.inputs[0]); nt.links.new(nada.outputs[0], une.inputs[1]); nt.links.new(pbr.outputs[0], une.inputs[2]); nt.links.new(une.outputs[0], sal.inputs[0])
me.materials.append(mat)

from mathutils import Vector
def luz(pos, energia, color, tam, ancho=None):
    d = bpy.data.lights.new('luz', 'AREA'); d.energy, d.color, d.size = energia, color, tam
    if ancho: d.shape, d.size_y = 'RECTANGLE', ancho
    o = bpy.data.objects.new('luz', d); o.location = pos; o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); esc.collection.objects.link(o); return o
luces = [luz((-5, 6.5, 5), 1050, (1, .95, .88), 3), luz((7, -4, 5), 260, (.5, .68, 1), 4), luz((0, 7, 2.2), 460, (.82, .9, 1), 11, 1)]
esc.world = bpy.data.worlds.new('m'); esc.world.use_nodes = True; aire = esc.world.node_tree.nodes['Background']; aire.inputs[0].default_value = (.35, .42, .5, 1); aire.inputs[1].default_value = .28
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); esc.collection.objects.link(cam); esc.camera = cam
cam.data.type, cam.data.ortho_scale, cam.location = 'ORTHO', (X1 - X0) * E, (0, 0, 12)

esc.render.engine = 'CYCLES'; cy = esc.cycles; cy.samples, cy.use_denoising = N, True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    cy.device = 'GPU'
except Exception as err: print('sin GPU', err)
r = esc.render; r.resolution_x, r.resolution_y, r.film_transparent = (X1 - X0) * S, (Y1 - Y0) * S, True
r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'; esc.view_settings.view_transform = 'AgX'; esc.view_settings.look = 'AgX - Medium High Contrast'
r.filepath = os.path.join(SAL, 'metal.png'); bpy.ops.render.render(write_still=True)
for o in luces: o.hide_render = True
aire.inputs[1].default_value = 0; fuerza.node.inputs[1].default_value = 5
esc.view_settings.view_transform, esc.view_settings.look = 'Standard', 'None'
r.film_transparent = False; r.filepath = os.path.join(SAL, 'magma.png'); bpy.ops.render.render(write_still=True)
