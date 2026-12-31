"""Lo que hace el último bandido en «La luz», la escena en que llega El Farolero. Guarda solo los movimientos, sin tocar su modelo: public/heroes/caida_bandido.glb.
Uso: npm run heroe -- caida_bandido; con «ver» dibuja las posturas en tmp/bandidos/caida.png. Los segundos los usa src/mundo/llegada.ts: si cambias uno aquí, cámbialo allá."""
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import bandidos as b  # noqa: E402
import taller  # noqa: E402
from comun import TAU, suave  # noqa: E402
from posturas import ENTRA, PAREJO, SALE, VAIVEN, secuencia  # noqa: E402

P = b.B
de_pecho = P.sujeta


def sujeta(p, M):
    """Como siempre, cada mano va respecto al pecho. Con `apoya_L` o `apoya_R` se pega a un lugar del piso, `suelo_L` o `suelo_R`."""
    manos = de_pecho(p, M)
    for l in 'LR':
        k = p.get('apoya_' + l, 0)
        if k > .001:
            manos[l] = manos[l].lerp(P.en_mano(l, *(Vector(v) for v in p['suelo_' + l])), k)
    return manos


P.sujeta = sujeta


def pose(p):
    """De rodillas, los jirones se doblan sobre el piso en vez de atravesarlo."""
    M, dobla = b.pose_bandido(p), p.get('dobla', 0)
    if dobla > .001:
        for i in range(8):
            n = Vector((math.sin(i * TAU / 8), -math.cos(i * TAU / 8), 0))
            eje, antes = Vector((0, 0, -1)).cross(n), M['cadera']
            for c, r, z, grados in zip('abc', (.17, .21, .25), (.97, .64, .31), (16 - 10 * n.y, 34, 34)):
                antes = antes @ taller.giro(eje, grados * dobla, (n.x * r, n.y * r * .85, z))
                M[f'tela{i}{c}'] = M[f'tela{i}{c}'].lerp(antes, dobla)
    return M


# De pie es la misma postura con la que espera en el juego
PIE = {'respira': 0.0, 'ladeo': 0.0, 'arrastre': 0.0, 'garfio': 0.0, 'colgado': 1.0, 'vuelta': 0.0, 'tiende': 0.0, 'dobla': 0.0, 'apoya_L': 0.0, 'apoya_R': 0.0,
       'suelo_L': ((.230, -.560, .055), (-1, -.1, 0), (.1, -1, -.15)), 'suelo_R': ((-.230, -.560, .055), (1, -.1, 0), (-.1, -1, -.15)), **b.ACECHA}
R = lambda **k: {**PIE, **k}
RODILLAS = dict(pie_i=((.150, .400, .105), 74.0, 6.0), pie_d=((-.150, .385, .105), 74.0, 6.0), dobla=1.0, viento=.5)
FLOJA = lambda s: ((s * .285, -.120, .880), (s * -.1, -.95, -.35), (s * .10, -.25, -.96))  # el brazo cuelga
vencido = R(**RODILLAS, cadera=(0, .02, -.450), yaw=0, torso=4, inclina=26, ladea=2, cabeza=-6, mira=24, mano_R=FLOJA(-1), mano_L=((.120, -.215, 1.120), (-.9, -.2, .3), (-.75, .55, -.10)), codo_L=(.85, .1, -.5), codo_R=(-.8, .4, -.4))  # una mano en la herida

# ---------- Cae: se tambalea, dobla una rodilla y luego la otra. Suelta el podón en SUELTA ----------
CAE = 0.62, 1.02, 1.55  # la primera rodilla, la segunda, y cuándo suelta el podón
golpeado = R(cadera=(.03, .08, -.130), yaw=-18, torso=-16, inclina=6, ladea=-7, cabeza=20, mira=8, viento=2.4, mano_R=((-.420, -.120, 1.020), (-.50, -.62, -.35), (-.30, -.45, -.80)), mano_L=vencido['mano_L'], codo_L=vencido['codo_L'])
una = R(pie_i=((.190, -.300, .087), 0.0, 10.0), pie_d=((-.160, .400, .105), 74.0, 8.0), dobla=.8, cadera=(-.02, .04, -.400), yaw=-8, torso=-6, inclina=34, ladea=6, cabeza=6, mira=6, viento=2.0, mano_R=((-.400, -.260, .960), (-.45, -.75, -.40), (-.30, -.40, -.85)), mano_L=vencido['mano_L'], codo_L=vencido['codo_L'])
dos = {**vencido, 'inclina': 40, 'cadera': (0, .02, -.470), 'mira': 14, 'mano_R': ((-.330, -.300, .930), (-.30, -.90, -.10), (-.20, -.45, -.85))}
cae = secuencia([(0, R(), PAREJO), (.28, golpeado, SALE), (CAE[0], una, ENTRA), (.80, {**una, 'cadera': (-.02, .02, -.385), 'inclina': 28}, SALE), (CAE[1], dos, ENTRA), (1.38, {**dos, 'inclina': 30, 'cadera': (0, .02, -.445)}, SALE), (CAE[2], {**dos, 'inclina': 30, 'cadera': (0, .02, -.445), 'mano_R': ((-.320, -.200, .890), (-.2, -.95, -.25), (-.05, -.25, -.96))}, VAIVEN), (2.10, vencido, VAIVEN)])


def rendido(k):
    s = math.sin(k * TAU)
    return {**vencido, 't': k, 'respira': 4.5 * s, 'inclina': vencido['inclina'] + 1.5 * s, 'cadera': (0, .02, -.450 + .006 * s), 'mira': vencido['mira'] - 2 * s}


# ---------- Nota la luz: levanta la cabeza y mira por encima del hombro ----------
nota = secuencia([(0, vencido, PAREJO), (.35, {**vencido, 'inclina': 16, 'mira': 2, 'respira': 3.0}, SALE), (.95, {**vencido, 'inclina': 8, 'torso': 30, 'yaw': 14, 'cabeza': 50, 'mira': -4}, VAIVEN), (1.50, {**vencido, 'inclina': 8, 'torso': 32, 'yaw': 15, 'cabeza': 54, 'mira': -7}, SALE)])

# ---------- Se arrastra: a gatas, una mano y la rodilla contraria ----------
AVANZA, GATEA = .56, 1.30  # metros por ciclo, y lo que dura


def arrastra(k):
    a = k * TAU
    co, s = math.cos(a), math.sin(a)

    def apoyo(f, x, y, z, alto):
        """Un punto que se queda en el piso media vuelta y la otra media avanza."""
        f %= 1.0
        if f < .60:
            return (x, y - AVANZA * .30 + AVANZA * f, z)
        q = VAIVEN((f - .60) / .40)
        return (x, y + AVANZA * .30 - AVANZA * .60 * q, z + alto * math.sin(math.pi * q))
    q = R(t=k, pie_i=(apoyo(k + .5, .160, .520, .095, .03), 82.0, 6.0), pie_d=(apoyo(k, -.160, .520, .095, .03), 82.0, 6.0), dobla=1.0, viento=.8, arrastre=0, cadera=(.022 * s, .06, -.505 + .012 * math.cos(2 * a)), yaw=7 * co, torso=-6 * co, ladea=3 * s, inclina=62, cabeza=4 * co, mira=-46,
          apoya_L=1.0, apoya_R=1.0, codo_L=(.95, .30, .10), codo_R=(-.95, .30, .10))
    for l, f, s_ in (('L', k, 1), ('R', k + .5, -1)):
        q['suelo_' + l] = (apoyo(f, s_ * .225, -.560, .060, .10), (-s_, -.1, 0), (s_ * .1, -1, -.15))
    return q


# ---------- Implora: se endereza de rodillas y estira la mano hacia la luz ----------
pide = R(**RODILLAS, cadera=(0, -.02, -.425), yaw=10, torso=22, inclina=8, cabeza=-26, mira=-20, mano_R=((-.150, -.560, 1.470), (.80, -.30, .50), (.05, -.95, .30)), codo_R=(-.8, .2, -.5), mano_L=((.300, -.230, 1.000), (-.3, -.9, .1), (.20, -.55, -.80)))


def implora(k):
    s = math.sin(k * TAU)
    return {**pide, 't': k, 'respira': 3.5 * s, 'inclina': 8 + 1.5 * s, 'mano_R': ((-.150, -.560 - .014 * s, 1.470 + .022 * math.sin(k * TAU * 2)), *pide['mano_R'][1:])}


# ---------- Se encoge: la luz sube y se le va encima. Cae sentado y se cubre ----------
SENTADO = dict(pie_i=((.200, -.560, .087), -8.0, 14.0), pie_d=((-.230, -.440, .087), 0.0, 20.0), dobla=.9, viento=1.0)
sigue = {**pide, 'inclina': -6, 'mira': -34, 'mano_R': ((-.200, -.470, 1.420), (.70, -.40, .55), (.0, -.85, .50))}
atras = dict(cadera=(0, .16, -.800), yaw=0, torso=-4, inclina=-24, cabeza=4, mira=-22, apoya_L=1.0, suelo_L=((.330, .560, .055), (-1, .1, 0), (.6, .75, -.15)), codo_L=(.9, .3, .3))
tapa = R(**SENTADO, **atras, mano_R=((-.040, -.420, 1.640), (.90, -.20, .35), (.45, -.45, .78)), codo_R=(-.95, -.25, -.10))
encoge = secuencia([(0, pide, PAREJO), (.90, sigue, VAIVEN), (1.25, sigue, PAREJO), (1.62, tapa, ENTRA), (2.10, {**tapa, 'inclina': -28, 'cadera': (0, .19, -.805)}, SALE), (4.00, {**tapa, 'inclina': -31, 'cadera': (0, .20, -.805), 'cabeza': -14}, SALE)])

CLIPS = {'cae': cae, 'rendido': (rendido, 2.0), 'nota': nota, 'arrastra': (arrastra, GATEA), 'implora': (implora, 2.2), 'encoge': encoge}


def guardar():
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm = taller.esqueleto(P.huesos(), 'Bandido')
    taller.animar(arm, pose, CLIPS, crecen=('colgado', 'garfio'), paso=2)
    salida = os.path.abspath(os.path.join(b.AQUI, '../public/heroes/caida_bandido.glb'))
    bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True, export_skins=True)
    print('LISTO', f'{os.path.getsize(salida) // 1024} KB en {time.time() - t:.1f} s')


def ver(momentos):
    """Una hoja con cada postura, vista de tres cuartos y de lado."""
    from comun import Cuerpo
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = b.materiales()
    c = Cuerpo()
    b.bandido(c, M)
    arm = taller.esqueleto(P.huesos(), 'Bandido')
    taller.vestir(arm, c.piezas)
    bpy.ops.mesh.primitive_plane_add(size=40)
    esc = bpy.context.scene
    esc.render.engine = 'BLENDER_WORKBENCH'
    esc.display.shading.light, esc.display.shading.color_type, esc.display.shading.show_cavity, esc.display.shading.show_shadows = 'STUDIO', 'RANDOM', True, True
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    esc.camera, cam.data.lens, esc.render.resolution_x, esc.render.resolution_y = cam, 60, 360, 360
    fotos = []
    for nombre, s in momentos:
        fn, dura = CLIPS[nombre]
        taller.poner(arm, pose(fn(s / dura)))
        for lado, desde in (('a', (2.6, -4.2, 1.7)), ('b', (-5.0, 0, 1.0))):
            cam.location = desde
            cam.rotation_euler = (Vector((0, 0, .72)) - Vector(desde)).to_track_quat('-Z', 'Y').to_euler()
            esc.render.filepath = os.path.join(b.SALIDA, f'_caida_{len(fotos)}.png')
            bpy.ops.render.render(write_still=True)
            fotos.append(esc.render.filepath)
    import numpy as np
    A = []
    for f in fotos:
        im = bpy.data.images.load(f)
        A.append(np.array(im.pixels[:]).reshape(360, 360, 4)[::-1])
        os.remove(f)
    filas = [np.concatenate([np.concatenate([A[i], A[i + 1]], 0) for i in range(j, min(j + 12, len(A)), 2)] + [np.ones((720, 360 * (6 - len(range(j, min(j + 12, len(A)), 2))), 4))], 1) for j in range(0, len(A), 12)]
    T = np.concatenate(filas, 0)
    im = bpy.data.images.new('hoja', T.shape[1], T.shape[0])
    im.pixels = T[::-1].ravel()
    im.filepath_raw, im.file_format = os.path.join(b.SALIDA, 'caida.png'), 'PNG'
    im.save()
    print('LISTO', im.filepath_raw)


if __name__ == '__main__':
    if 'ver' in sys.argv:
        ver([('cae', 0), ('cae', .28), ('cae', .62), ('cae', 1.02), ('cae', 1.55), ('cae', 2.1), ('nota', .35), ('nota', 1.5), ('arrastra', 0), ('arrastra', .35), ('arrastra', .65), ('arrastra', 1.0), ('implora', 0), ('encoge', .9), ('encoge', 1.45), ('encoge', 1.62), ('encoge', 2.1), ('encoge', 4.0)])
    else:
        guardar()
