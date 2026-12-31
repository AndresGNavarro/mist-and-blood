"""Arma solo unas piezas de un personaje y las fotografía, sin hornear ni exportar: sirve para corregir una cabeza o una mano en segundos.
Uso, desde la raíz: node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs partes CLAVE FUNCIONES [vistas=frente,-15/2] [foco=pieza] [postura=NOMBRE]
FUNCIONES son las del generador, separadas por comas (cabeza,cuerpo o telas.velo), o «todo». El encuadre se ciñe a la primera, con 8 % de margen, o a las piezas que empiecen con lo que diga foco.
Una vista es un nombre o grados/altura. 0 es de frente, 90 mira su costado izquierdo, -90 el derecho y 180 la espalda.
postura es una de habilidades_CLAVE.py o un movimiento del generador con su avance de 0 a 1 (golpe@.45); sin ella, usa el reposo."""
import importlib
import inspect
import math
import os
import random
import sys
import time

EMPIEZA, RAIZ = time.time(), os.getcwd()
sys.stderr = sys.stdout  # exportar.mjs solo enseña esta salida: así se ven los errores
sys.path.insert(0, os.path.join(RAIZ, 'arte3d'))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402
import bandidos  # noqa: E402
from comun import Cuerpo  # noqa: E402
from taller import esqueleto, poner, vestir  # noqa: E402

VISTAS = {'frente': (0, 3), 'tres': (35, 5), 'tres_d': (-35, 5), 'perfil': (90, 3), 'espalda': (180, 8), 'alto': (30, 50)}
MARGEN, LADO = .08, 800

clave, pide, *resto = sys.argv[sys.argv.index('--') + 1:]
op = dict(a.split('=', 1) for a in resto)
banda = clave in ('bandido', 'jefe')
gen = bandidos if banda else importlib.import_module(clave)
hab = importlib.import_module('habilidades_bandidos' if banda else f'habilidades_{clave}')
P = {'bandido': bandidos.B, 'jefe': bandidos.J}.get(clave) or getattr(gen, 'P', None)
suelto = {'d': random.Random(28), 'P': P}


def falla(que):
    print('FALTA', que, flush=True)
    os._exit(1)


def busca(nombre, donde=gen):
    for parte in nombre.split('.'):
        if not hasattr(donde, parte):
            falla(f'{clave} no tiene «{nombre}». Funciones: ' + ', '.join(k for k, v in vars(gen).items() if inspect.isfunction(v)))
        donde = getattr(donde, parte)
    return donde


def llama(nombre, c, M):
    f = busca(nombre)
    faltan, dale = [], [c, M]
    for q in list(inspect.signature(f).parameters.values())[2:]:
        if q.default is not inspect.Parameter.empty:
            break
        v = suelto.get(q.name, getattr(gen, q.name, None))
        faltan += [q.name] if v is None else []
        dale.append(v)
    if faltan:
        falla(f'«{nombre}» también pide {", ".join(faltan)}. Usa «todo» y encuadra con foco=')
    f(*dale)


def postura():
    nombre = op.get('postura')
    if nombre:
        nombre, _, avance = nombre.partition('@')
        todas = (lambda: getattr(hab, clave)({'bandido': bandidos.ACECHA, 'jefe': bandidos.MANDA}[clave])) if banda else getattr(hab, 'animaciones', None)
        todas = todas() if todas and not inspect.signature(todas).parameters else {}
        p = getattr(hab, nombre) if hasattr(hab, nombre) else todas[nombre][0] if nombre in todas else busca(nombre)
        return p(float(avance or 0)) if callable(p) else p
    if hasattr(gen, 'reposo'):
        return gen.reposo(0)
    return hab.ACECHA if hasattr(hab, 'ACECHA') else {'bandido': bandidos.ACECHA, 'jefe': bandidos.MANDA}[clave]


def retrata(nombre, giro, alto, puntos, salida):
    """La cámara se ciñe a los puntos: así la foto se puede poner junto al mismo recorte de la lámina."""
    esc = bpy.context.scene
    lo, hi = (Vector(f(p[i] for p in puntos) for i in range(3)) for f in (min, max))
    centro, radio = (lo + hi) / 2, max((hi - lo).length / 2, .05)
    a, b = math.radians(giro), math.radians(alto)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    cam.location = centro + Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))) * max(radio * 7, 1.2)
    cam.rotation_euler = (centro - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens, cam.data.clip_start = 100, .01
    esc.camera, esc.render.resolution_x, esc.render.resolution_y = cam, LADO, LADO

    def caja():
        bpy.context.view_layer.update()
        q = [world_to_camera_view(esc, cam, p) for p in puntos]
        return min(p.x for p in q), max(p.x for p in q), min(p.y for p in q), max(p.y for p in q)
    x0, x1, y0, y1 = caja()
    cam.data.lens *= (1 - 2 * MARGEN) / max(x1 - x0, y1 - y0)
    x0, x1, y0, y1 = caja()
    cam.data.shift_x, cam.data.shift_y = (x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5
    ancho, largo = x1 - x0, y1 - y0
    esc.render.resolution_x, esc.render.resolution_y = (round(LADO * min(1, v + 2 * MARGEN * max(ancho, largo))) for v in (ancho, largo))
    mayor = max(esc.render.resolution_x, esc.render.resolution_y)
    cam.data.lens *= LADO / mayor  # al recortar, el lado mayor sigue mandando en el encuadre
    cam.data.shift_x, cam.data.shift_y = (v * LADO / mayor for v in (cam.data.shift_x, cam.data.shift_y))
    esc.render.filepath = os.path.join(salida, f'{nombre}.png')
    bpy.ops.render.render(write_still=True)


salida = os.path.join(RAIZ, 'tmp', os.environ.get('LA_SESION') or 'modelos-3d', clave, 'partes')
os.makedirs(salida, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
M = gen.materiales()
M = M[0] if isinstance(M, tuple) else M
bandidos.escena()
esc = bpy.context.scene
for o in [o for o in esc.objects if o.type == 'MESH']:  # sin piso: el fondo sale transparente
    o.hide_render = True
esc.render.film_transparent, esc.cycles.samples, esc.render.use_persistent_data = True, 24, True
esc.render.image_settings.file_format, esc.render.image_settings.color_mode = 'PNG', 'RGBA'

c, primeras = Cuerpo(), None
entera = clave if hasattr(gen, clave) and callable(getattr(gen, clave)) else 'construir'
for f in ([entera] if pide == 'todo' else pide.split(',')):
    llama(f, c, M)
    primeras = primeras or list(c.piezas)
arm = esqueleto((getattr(gen, 'huesos', None) or P.huesos)(), clave.capitalize())
vestir(arm, c.piezas)
poner(arm, getattr(gen, f'pose_{clave}' if banda else 'pose')(postura()))
nombres = sorted({o.name.split('.')[0] for o in c.piezas})
pesan = {n: sum(len(p.vertices) - 2 for o in c.piezas if o.name.split('.')[0] == n for p in o.data.polygons) for n in nombres}
foco = [o for o in c.piezas if o.name.startswith(op['foco'])] if 'foco' in op else primeras
if not foco:
    falla('Ninguna pieza empieza así. Piezas: ' + ', '.join(nombres))
bpy.context.view_layer.update()
grafo, puntos = bpy.context.evaluated_depsgraph_get(), []
for o in foco:
    e = o.evaluated_get(grafo)
    puntos += [e.matrix_world @ v.co for v in e.data.vertices]
hechas, armado = [], time.time()
for v in op.get('vistas', 'frente,tres,perfil').split(','):
    if v not in VISTAS and '/' not in v:
        falla(f'No conozco la vista «{v}». Usa {", ".join(VISTAS)} o grados/altura')
    giro, alto = VISTAS.get(v) or map(float, v.split('/'))
    hechas.append(v.replace('/', '_'))
    retrata(hechas[-1], giro, alto, puntos, salida)
print('LISTO', salida, '·', ', '.join(hechas), f'· {armado - EMPIEZA:.0f} s de armado y {time.time() - armado:.0f} de fotos · {sum(pesan.values())} triángulos:', ', '.join(f'{n} {k}' for n, k in sorted(pesan.items(), key=lambda q: -q[1])))
