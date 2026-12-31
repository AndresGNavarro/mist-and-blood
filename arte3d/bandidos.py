"""Los bandidos de la primera misión: el común y su jefe.
Uso: npm run heroe -- bandidos bandido, y lo mismo con jefe, los guarda en public/heroes; con par, caras, aerea o espalda dibuja láminas en tmp/bandidos."""
import math
import os
import sys
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, Cuerpo, Mat, linea, rango, vista  # noqa: E402
from persona import F, D, Persona, espejo  # noqa: E402
import figura_bandido as figura  # noqa: E402
import figura_jefe as figura_j  # noqa: E402
import habilidades_bandidos as hb  # noqa: E402
import ropa_bandido as ropa  # noqa: E402
import ropa_jefe as ropa_j  # noqa: E402
from taller import esqueleto, exportar, poner, vestir  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.abspath(os.path.join(AQUI, '../tmp/bandidos'))


# ---------- la marca de la banda: dos ganchos enlazados ----------
def marca(alto, ancho=.105):
    P = [(760, 785), (722, 765), (682, 828), (745, 880), (835, 740), (905, 775), (862, 850), (825, 830)]
    return linea([((x - 793) / 230 * alto, (810 - y) / 230 * alto) for x, y in P], ancho * alto)


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    m.tela(M, 'parda', (.017, .013, .012), (.052, .040, .035), (.125, .098, .080), lodo=.7)
    m.tela(M, 'ocre', (.085, .046, .008), (.255, .150, .030), (.40, .27, .085), lodo=.55, polvo=.6)
    m.tela(M, 'lino', (.105, .095, .085), (.235, .215, .195), (.34, .32, .29), lodo=.5)
    m.tela(M, 'venda', (.060, .042, .030), (.150, .112, .080), (.25, .20, .15), lodo=.8)
    m.cuero(M, 'acolchado', (.019, .014, .012), (.058, .042, .034), (.15, .11, .085), acolchado=True)
    m.cuero(M, 'cuero', (.028, .018, .013), (.085, .054, .037), (.22, .15, .10))
    m.madera(M, a=(.030, .018, .012), b=(.090, .055, .034))
    m.metal(M, 'filo', (.040, .040, .042), (.115, .115, .118), (.46, .44, .41), rug=(.36, .58))
    m.metal(M, 'bronce', (.105, .066, .026), (.26, .170, .070), (.58, .42, .20), rug=(.30, .55), verdin=.25)
    m.liso(M, 'negro', (.004, .003, .003), (.010, .008, .007), .9)
    hilo(M)
    soga(M)
    figura.pigmentos(M)
    return M


def hilo(M):
    """Hilo ocre mate para la marca: el dorado que brilla es de la voz."""
    n = Mat('hilo')
    grano = n.ruido(n.pos, 160, 4, .7)
    M.agrega('hilo', n, n.color((.21, .115, .020), (.47, .29, .065), n.rampa(grano, .35, .62)), .8, 0.0, grano, .001, bisel=0)


def soga(M):
    n = Mat('soga')
    u, v, _ = n.ejes(n.loc)
    vuelta = n.mat('SINE', n.mat('ADD', n.mat('MULTIPLY', u, 210.0), n.mat('MULTIPLY', v, 270.0)))
    fibras = n.ruido(n.escala(n.loc, (300, 90, 1)), 1.0, 4, .7)
    c = n.color((.062, .037, .018), (.30, .205, .115), n.rampa(vuelta, -.9, .5))
    c = n.color(c, (.43, .32, .20), n.mat('MULTIPLY', n.rampa(fibras, .5, .72), .5))
    M.agrega('soga', n, n.color(c, (.03, .018, .010), n.mat('MULTIPLY', n.hueco(.03), .6)), .9, 0.0, n.mat('ADD', vuelta, n.mat('MULTIPLY', fibras, .5)), .003, bisel=0)


# ---------- piezas que comparten; el cascabel es solo del jefe ----------
def hoja(c, nombre, lomo, filo, o, e1, e2, grueso, material, peso):
    """Hoja de metal entre dos líneas, lomo y filo, dadas en (largo, ancho) sobre los ejes e1 y e2."""
    n = e1.cross(e2).normalized()

    def suaviza(P, k=4):
        E = [Vector(p) for p in P]
        E = [E[0] * 2 - E[1]] + E + [E[-1] * 2 - E[-2]]
        return [E[i] * .5 * (-t ** 3 + 2 * t * t - t) + E[i + 1] * .5 * (3 * t ** 3 - 5 * t * t + 2) + E[i + 2] * .5 * (-3 * t ** 3 + 4 * t * t + t) + E[i + 3] * .5 * (t ** 3 - t * t) for i in range(len(E) - 3) for t in rango(0, 1, k)[:-1]] + [E[-2]]
    A, B = suaviza(lomo), suaviza(filo)
    sec = [(0, .7), (.12, 1), (.62, 1), (1, .04), (1, -.04), (.62, -1), (.12, -1), (0, -.7)]

    def fn(u, i):
        k, g = sec[round(u * 8) % 8]
        p = A[i].lerp(B[i], k)
        fino = min(1, .25 + (len(A) - 1 - i) / 8)
        return o + e1 * p.x + e2 * p.y + n * g * grueso * fino, (p.x, p.y)
    return c.superficie(nombre, fn, rango(0, 1, 8), list(range(len(A))), material, peso, cu=True, angulo=28)


def cascabel(c, M, p, r, peso):
    """Campana en forma de esfera, colgada de p: dos mitades unidas por un reborde y una ranura abajo."""
    p, z = Vector(p), Vector((0, 0, 1))
    o = p - z * r * 1.30
    perfil = [(math.cos(a) * r, math.sin(a) * r) for a in rango(-math.pi / 2 + .02, math.pi / 2 - .02, 18)]
    bola = c.torno('cascabel', perfil, o, z, M['bronce'], peso, 28)
    c.torno('reborde', [(r * .98, -r * .10), (r * 1.10, -r * .07), (r * 1.10, r * .07), (r * .98, r * .10)], o, z, M['bronce'], peso, 28)
    c.tubo('asa', [o + z * (r * 1.12 + math.sin(a) * r * .24) + Vector((math.cos(a) * r * .24, 0, 0)) for a in rango(0, TAU, 12)], r * .075, M['bronce'], peso, 6)
    ojo = [Vector((math.cos(a) * r * .22, math.sin(a) * r * .22 - r * .16)) for a in rango(0, TAU, 12)]
    ranura = linea([(0, -r * .20), (0, -r * .95)], r * .17) + [[Vector((0, -r * .16)), a, b] for a, b in zip(ojo, ojo[1:])]
    c.calco('ranura', bola, ranura, M['negro'], saca=.0008, **vista(o, (0, -1, -.30)))


# ---------- el bandido común ----------
B = Persona(hombro=.172, cadera=.094)


def bandido(c, M):
    """Desde su lámina: referencias/enemigos/ladron.png."""
    P = B
    for pieza in (figura.rostro, figura.cofia, figura.panuelo, figura.capucha, figura.embozo):
        pieza(c, M)
    figura.manos(c, M, P)
    for pieza in (ropa.jubon, ropa.mangas, ropa.piernas, ropa.botas, ropa.jirones, ropa.esclavina, ropa.cota, ropa.cinto, ropa.campanillas, ropa.cuerda, ropa.podon):
        pieza(c, M, P)


# ---------- el jefe ----------
J = Persona(hombro=.196, cadera=.102)


def jefe(c, M):
    """Sin lámina propia: lo de su gente, mejor hecho, más la capa, el asta y el collar. Está en output/Bandidos_mision_1.md."""
    P = J
    for pieza in (figura.rostro, figura_j.cofia, figura_j.panuelo, figura_j.capucha_caida):
        pieza(c, M)
    figura_j.manos(c, M, P)
    for pieza in (ropa_j.jubon, ropa_j.mangas, ropa_j.brazales, ropa_j.piernas, ropa_j.grebas, ropa.botas, ropa_j.faldon, ropa_j.capa, ropa_j.vuelo, ropa_j.cota, ropa_j.bandolera, ropa_j.cinto, ropa_j.campanillas, ropa_j.collar, ropa_j.asta, ropa_j.lazo):
        pieza(c, M, P)


# ---------- posturas ----------
def sujeta(P):
    def fn(p, M):
        C = M['pecho']
        r3 = C.to_3x3()
        manos = {l: P.en_mano(l, C @ Vector(p['mano_' + l][0]), r3 @ Vector(p['mano_' + l][1]), r3 @ Vector(p['mano_' + l][2])) for l in 'LR'}
        if p.get('dos', 0) > .001:  # la izquierda también agarra el asta, más atrás
            asta = (r3 @ Vector(p['mano_R'][1])).normalized()
            manos['L'] = manos['L'].lerp(P.en_mano('L', manos['R'] @ espejo(P.PUNO) - asta * p['agarra'], asta, r3 @ Vector((-.25, -.85, -.25))), p['dos'])
        if p.get('fija', 0) > .001:  # el asta se queda plantada en el suelo aunque el cuerpo se mueva
            manos['R'] = manos['R'].lerp(Matrix.Translation((0, 0, p['alza'])) @ PLANTADA, p['fija'])
        return manos
    return fn


def marco(d, f):
    d = Vector(d).normalized()
    f = (Vector(f) - d * Vector(f).dot(d)).normalized()
    return Matrix((d, f, d.cross(f))).transposed()


def cuelga(P, M, reposo_, d, f, tam=1.0):
    """Lo que pende del puño izquierdo: d es hacia dónde cae y f, hacia dónde da su cara."""
    return Matrix.Translation(M['mano.L'] @ P.PUNO) @ (marco(d, f) @ marco(reposo_, F).transposed()).to_4x4() @ Matrix.Scale(max(tam, .001), 4) @ Matrix.Translation(-P.PUNO)


def volando(p):
    """Rumbo de lo que gira en la mano: cae a plomo o, si se tiende, va de lado alrededor de ella."""
    a, t = math.radians(p.get('vuelta', 0)), p.get('tiende', 0)
    fuera, sigue = Vector((math.sin(a), -math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
    return fuera * t + Vector((0, 0, -1)) * (1 - t), sigue * t + F * (1 - t)


def pose_bandido(p):
    M = B.pose(p)
    q = ropa.COLGADO
    M['colgado'] = M['tela1a'] @ Matrix.Translation(q) @ Matrix.Scale(max(p.get('colgado', 1), .001), 4) @ Matrix.Translation(-q)
    M['garfio'] = cuelga(B, M, (0, 0, -1), *volando(p), p.get('garfio', 0))
    return M


def pose_jefe(p):
    M = J.pose(p)
    t = p.get('t', 0) * TAU
    M['soga'] = cuelga(J, M, D, (.03 * math.sin(t), .03 * math.cos(t), -1), F)
    M['lazo'] = cuelga(J, M, D, *volando(p), p.get('lazo', 1))
    return M


B.sujeta, J.sujeta = sujeta(B), sujeta(J)
baja = Vector((0, 0, -.2))
B.extras = [('colgado', ropa.COLGADO, ropa.COLGADO - Vector((0, 0, .2)), None), ('garfio', B.PUNO, B.PUNO + baja, None)]
J.extras = [('soga', J.PUNO, J.PUNO + baja, None), ('lazo', J.PUNO, J.PUNO + baja, None)]
# Agachado, con los pies abiertos y el brazo libre tanteando
ACECHA = dict(cadera=(0, -.02, -.155), yaw=-14, torso=6, inclina=26, ladea=2, cabeza=12, mira=-20, pie_i=((.225, -.25, .087), 0.0, 16.0), pie_d=((-.215, .20, .087), 0.0, 34.0), viento=1.4,
              mano_R=((-.330, -.300, 1.045), (-.55, -.80, .10), (-.25, -.45, -.85)), mano_L=((.440, -.190, 1.080), (-.15, -1, .1), (.50, -.35, -.80)), codo_R=(-.8, .5, -.4), codo_L=(.9, .4, -.3))
# De pie, sin prisa, con el asta plantada
MANDA = dict(cadera=(.010, 0, -.018), yaw=9, torso=4, inclina=-2, ladea=-1.5, cabeza=-10, mira=5, pie_i=((.185, -.12, .087), 0.0, 20.0), pie_d=((-.165, .09, .087), 0.0, 28.0), viento=1.6,
             mano_R=((-.430, -.185, 1.215), (-.05, .04, 1), (-.55, -.84, 0)), mano_L=((.400, -.090, .930), (.10, -1, .05), (.22, -.10, -1)), codo_R=(-.9, .5, -.5), codo_L=(.9, .5, -.2))


PLANTADA = J.sujeta({**MANDA}, J.pose({**MANDA, 'fija': 0}))['R']


def armar(construir, P, pose, postura, M, nombre, lugar, rumbo, tam=1.0):
    c = Cuerpo()
    construir(c, M)
    arm = esqueleto(P.huesos(), nombre)
    vestir(arm, c.piezas)
    poner(arm, pose(postura))
    arm.location, arm.rotation_euler, arm.scale = lugar, (0, 0, math.radians(rumbo)), (tam,) * 3
    return arm


def escena():
    esc = bpy.context.scene
    esc.render.engine, esc.cycles.device = 'CYCLES', 'GPU'
    pref = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            pref.compute_device_type = tipo
        except TypeError:
            continue
        pref.get_devices()
        if any(d.type == tipo for d in pref.devices):
            for d in pref.devices:
                d.use = d.type == tipo
            break
    else:
        esc.cycles.device = 'CPU'
    esc.cycles.samples, esc.cycles.use_denoising = 72, True
    esc.view_settings.view_transform, esc.view_settings.look, esc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .35
    w = esc.world = bpy.data.worlds.new('mundo')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.040, .058, .066, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0

    def luz(p, mira, fuerza, color, lado):
        l = bpy.data.lights.new('luz', 'AREA')
        l.energy, l.color, l.size = fuerza, color, lado
        o = bpy.data.objects.new('luz', l)
        esc.collection.objects.link(o)
        o.location = p
        o.rotation_euler = (Vector(mira) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    luz((-2.6, -3.4, 3.6), (0, 0, 1.1), 420, (1.0, .90, .78), 1.4)
    luz((3.4, -2.2, 2.2), (.3, 0, 1.0), 95, (.62, .82, 1.0), 2.4)
    luz((1.6, 3.4, 3.4), (0, 0, 1.3), 190, (.55, .86, .95), 1.6)
    luz((-3.0, 2.6, 2.8), (0, 0, 1.2), 130, (.70, .85, 1.0), 1.4)
    n = Mat('piso')
    manchas = n.ruido(n.pos, 1.7, 8, .65)
    n.cerrar(n.color((.012, .017, .020), (.036, .046, .050), n.rampa(manchas, .3, .7)), n.rampa(manchas, .3, .7, .55, .85), 0.0, manchas, .02, bisel=0)
    lejos = n.nodo('ShaderNodeVectorMath', {0: n.escala(n.pos, (1, 1, 0))}, sale=1, operation='LENGTH')
    brillo, mezclar = n.t.nodes.new('ShaderNodeEmission'), n.t.nodes.new('ShaderNodeMixShader')
    brillo.inputs[0].default_value = (.040, .058, .066, 1)
    n.pon(mezclar.inputs[0], n.rampa(lejos, 1.6, 5.5))
    n.t.links.new(n.bsdf.outputs[0], mezclar.inputs[1])
    n.t.links.new(brillo.outputs[0], mezclar.inputs[2])
    n.t.links.new(mezclar.outputs[0], n.salida.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60)
    bpy.context.object.data.materials.append(n.m)


def foto(nombre, desde, mira, lente, ancho, alto):
    esc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    cam.location, cam.data.lens = desde, lente
    cam.rotation_euler = (Vector(mira) - Vector(desde)).to_track_quat('-Z', 'Y').to_euler()
    esc.camera, esc.render.resolution_x, esc.render.resolution_y = cam, ancho, alto
    esc.render.filepath = os.path.join(SALIDA, f'{nombre}.png')
    bpy.ops.render.render(write_still=True)


PERSONAJES = {'bandido': (bandido, B, pose_bandido, lambda: hb.bandido(ACECHA), hb.ZANCADA_B, ('colgado', 'garfio')), 'jefe': (jefe, J, pose_jefe, lambda: hb.jefe(MANDA), hb.ZANCADA_J, ('lazo',))}


# Cuánta textura recibe cada material: más en la cara, menos en lo que repite.
DETALLE = {'bandido': {'tez': 2.0, 'marfil': 2.2, 'iris': 2.2, 'azabache': 1.6, 'ocre': 1.5, 'lino': 1.4, 'manto': 1.15, 'filo': 1.6, 'corte': 1.4, 'hilo': 1.4, 'anilla': .34, 'soga': .55, 'fondo': .3, 'suela': .4, 'hierro': .6, 'jira': .8, 'cordel': .7},
           'jefe': {'tez': 2.0, 'marfil': 2.2, 'iris': 2.2, 'azabache': 1.6, 'ocre': 1.25, 'manto': .9, 'filo': 1.2, 'corte': 1.0, 'hierro': 1.2, 'anilla': .34, 'soga': .5, 'fondo': .25, 'suela': .35, 'calza': .8, 'jira': .85, 'cordel': .6, 'doblez': .5}}


def al_juego(nombre):
    construir, P, pose, animaciones, zancada, crecen = PERSONAJES[nombre]
    exportar(nombre, lambda: (lambda M: (M, M.mats))(materiales()), construir, P.huesos(), pose, animaciones(), zancada, crecen, detalle=DETALLE.get(nombre))


if __name__ == '__main__':
    pide = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if pide and pide[0] in PERSONAJES:
        al_juego(pide[0])
        sys.exit()
    pide = pide or ['par', 'aerea', 'espalda']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(SALIDA, exist_ok=True)
    M = materiales()
    escena()
    armar(bandido, B, pose_bandido, ACECHA, M, 'Bandido', (-.80, -.10, 0), -12)
    armar(jefe, J, pose_jefe, MANDA, M, 'Jefe', (.62, .10, 0), 6, 1.10)
    if 'aerea' in pide:
        for h, x, y, g in (('baluarte', -1.0, -1.9, 170), ('ballestera', .8, -2.0, 190)):
            antes = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(AQUI, f'../public/heroes/{h}.glb'))
            for o in set(bpy.data.objects) - antes:
                if not o.parent:
                    o.rotation_mode = 'XYZ'
                    o.location, o.rotation_euler = (x, y, 0), (0, 0, math.radians(g))
    if 'par' in pide:
        foto('par', (0, -6.6, 1.45), (-.13, 0, 1.24), 72, 1400, 1450)
    if 'caras' in pide:
        foto('caras', (.70, -3.4, 1.60), (.62, 0, 1.45), 100, 1000, 1000)
    if 'espalda' in pide:
        foto('espalda', (1.6, 6.2, 2.0), (0, 0, 1.05), 60, 1300, 1200)
    if 'aerea' in pide:
        foto('aerea', (0, -9.5, 13.5), (0, -.8, .5), 95, 1100, 900)
    print('LISTO', SALIDA, ', '.join(pide))
