"""Lo que comparten todos los héroes: movimiento de huesos, animación, horneado de texturas y exportación."""
import math
import os
import bpy
from mathutils import Matrix, Vector
from comun import Cuerpo, Mat

AQUI = os.path.dirname(os.path.abspath(__file__))
CUADROS = 24


def giro(eje, grados, punto):
    return Matrix.Translation(punto) @ Matrix.Rotation(math.radians(grados), 4, Vector(eje)) @ Matrix.Translation(-Vector(punto))


def marco(y, x):
    y = Vector(y).normalized()
    x = (Vector(x) - y * Vector(x).dot(y)).normalized()
    z = x.cross(y)
    return Matrix((x, y, z)).transposed()


def dos_huesos(padre, a, b, c, meta, polo, polo_reposo):
    """Cinemática inversa: lleva la punta c a la meta doblando hacia el polo. Devuelve los movimientos de ambos huesos."""
    a2, l1, l2 = padre @ a, (b - a).length, (c - b).length
    d = meta - a2
    largo = min(max(d.length, abs(l1 - l2) + .02), l1 + l2 - .002)
    u = d.normalized()
    n = (Vector(polo) - u * Vector(polo).dot(u)).normalized()
    co = (l1 * l1 + largo * largo - l2 * l2) / (2 * l1 * largo)
    b2 = a2 + u * l1 * co + n * l1 * math.sqrt(max(0, 1 - co * co))
    c2 = a2 + u * largo
    ur = (c - a).normalized()
    nr = (Vector(polo_reposo) - ur * Vector(polo_reposo).dot(ur)).normalized()
    eje, eje_r = u.cross(n), ur.cross(nr)

    def mover(p0, p1, q0, q1):
        R = (marco(q1 - q0, eje) @ marco(p1 - p0, eje_r).transposed()).to_4x4()
        return Matrix.Translation(q0) @ R @ Matrix.Translation(-p0)
    return mover(a, b, a2, b2), mover(b, c, b2, c2)


def esqueleto(huesos, nombre):
    esc = bpy.context.scene
    esc.render.fps = CUADROS
    arm = bpy.data.objects.new(nombre, bpy.data.armatures.new('esqueleto'))
    esc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, a, b, padre in huesos:
        e = arm.data.edit_bones.new(n)
        e.head, e.tail = a, b
        if padre:
            e.parent = arm.data.edit_bones[padre]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm


def poner(arm, M):
    """Coloca cada hueso según su movimiento, en el espacio del personaje."""
    for pb in arm.pose.bones:
        reposo_ = pb.bone.matrix_local
        padre = M[pb.parent.name] if pb.parent else Matrix()
        loc, rot, tam = ((padre @ reposo_).inverted() @ M[pb.name] @ reposo_).decompose()
        if pb.rotation_quaternion.dot(rot) < 0:
            rot = -rot
        pb.location, pb.rotation_quaternion, pb.scale = loc, rot, tam


def animar(arm, pose, animaciones, crecen=(), paso=1):
    arm.animation_data_create()
    for nombre, (fn, dura) in animaciones.items():
        ac = bpy.data.actions.new(nombre)
        arm.animation_data.action = ac
        n = round(dura * CUADROS)
        for f in sorted({*range(0, n + 1, paso), n}):
            poner(arm, pose(fn(f / n)))
            for pb in arm.pose.bones:
                pb.keyframe_insert('location', frame=f)
                pb.keyframe_insert('rotation_quaternion', frame=f)
                if pb.name in crecen:
                    pb.keyframe_insert('scale', frame=f)
        pista = arm.animation_data.nla_tracks.new()
        pista.name = nombre
        franja = pista.strips.new(nombre, 0, ac)
        franja.name = nombre
        arm.animation_data.action = None


def vestir(arm, piezas):
    for o in piezas:
        o.parent = arm
        m = o.modifiers.new('esqueleto', 'ARMATURE')
        m.object = arm


# ---------- horneado y salida ----------
LADO = 2048


def enfilar(ob, tiras, banda=.13, columnas=4):
    """Las mechas de cada material de `tiras` comparten unas cuantas franjas al pie de la imagen, y el resto queda para el cuerpo:
    miles de pedacitos sueltos se comerían casi todo el lugar. Cada mecha es una pieza suelta de malla, con su ancho y su largo en loc.
    Devuelve los vértices de imagen de las mechas que no se hornean, porque repiten la franja de otra."""
    me = ob.data
    nombres = [m.name.split('.')[0] for m in me.materials]
    suyo = list(range(len(me.vertices)))

    def raiz(i):
        while suyo[i] != i:
            suyo[i] = suyo[suyo[i]]
            i = suyo[i]
        return i
    caras = [p for p in me.polygons if nombres[p.material_index] in tiras]
    for p in caras:
        a = raiz(p.vertices[0])
        for v in p.vertices[1:]:
            suyo[raiz(v)] = a
    mechas = {}
    for p in caras:
        mechas.setdefault((nombres[p.material_index], raiz(p.vertices[0])), []).extend(p.loop_indices)
    atlas, loc = me.uv_layers['atlas'].data, me.uv_layers['loc'].data
    filas, turno, repiten = math.ceil(sum(tiras.values()) / columnas), 0, []
    for material, cuantas in tiras.items():
        medidas = []
        for (de, _), bucles in mechas.items():
            if de == material:
                xs, ys = [loc[i].uv[0] for i in bucles], [loc[i].uv[1] for i in bucles]
                medidas.append((max(ys) - min(ys), min(xs), max(xs), min(ys), bucles))
        medidas.sort(key=lambda q: -q[0])
        for i, (largo, x0, x1, y0, bucles) in enumerate(medidas):
            columna, fila = (turno + i % cuantas) % columnas, (turno + i % cuantas) // columnas
            repite = i // cuantas != 1 if len(medidas) >= cuantas * 2 else i >= cuantas  # posan las segundas más largas: las primeras suelen ser rarezas
            for j in bucles:
                x, y = loc[j].uv
                atlas[j].uv = ((columna + .015 + .97 * (y - y0) / max(largo, 1e-6)) / columnas + repite, banda * (fila + .2 + .6 * (x - x0) / max(x1 - x0, 1e-6)) / filas)
            if repite:
                repiten += bucles
        turno += cuantas
    de_mecha = {j for bucles in mechas.values() for j in bucles}
    for i, q in enumerate(atlas):
        if i not in de_mecha:
            q.uv.y = banda + .003 + (.997 - banda) * q.uv.y
    print('MECHAS', len(mechas), 'en', sum(tiras.values()), 'franjas')
    return repiten


def repartir(ob, detalle=None, tiras=None):
    """Le da a cada cara su lugar en la imagen. Devuelve lo que dice `enfilar`."""
    ob.data.uv_layers.new(name='atlas')
    ob.data.uv_layers.active = ob.data.uv_layers['atlas']
    nombres = [m.name.split('.')[0] for m in ob.data.materials]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    if tiras:  # las mechas se reparten aparte: escondidas, no ocupan lugar
        bpy.ops.mesh.select_all(action='DESELECT')
        bpy.ops.mesh.select_mode(type='FACE')
        for i, n in enumerate(nombres):
            if n in tiras:
                ob.active_material_index = i
                bpy.ops.object.material_slot_select()
        bpy.ops.mesh.hide(unselected=False)
        bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0022, area_weight=.3, correct_aspect=True, scale_to_bounds=False)
    if detalle:
        bpy.ops.object.mode_set(mode='OBJECT')
        uv = ob.data.uv_layers['atlas'].data
        for cara in ob.data.polygons:
            k = detalle.get(nombres[cara.material_index], 1)
            for i in cara.loop_indices:
                uv[i].uv = uv[i].uv * k
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, margin=.0022)
    if tiras:
        bpy.ops.mesh.reveal()
    bpy.ops.object.mode_set(mode='OBJECT')
    return enfilar(ob, tiras) if tiras else []


def hornear(ob, mats, nombre, al_repartir=None, detalle=None, tiras=None):
    """Pasa los materiales de nodos a tres imágenes que el juego puede usar: color, normales y oclusión/rugosidad/metal.
    al_repartir se llama cuando cada cara ya tiene su lugar en la imagen. detalle dice cuánto más grande sale cada material en ella y tiras, qué materiales son mechas que comparten lugar y en cuántas franjas."""
    import numpy as np
    esc = bpy.context.scene
    esc.render.engine, esc.cycles.device = 'CYCLES', 'GPU'
    pref = bpy.context.preferences.addons['cycles'].preferences
    for tipo in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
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
    esc.world = esc.world or bpy.data.worlds.new('mundo')
    esc.world.light_settings.distance = .22
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    repiten = repartir(ob, detalle, tiras)
    if al_repartir:
        al_repartir()

    def pasada(clase, tipo, canal, color, muestras):
        im = bpy.data.images.new(f'{nombre}_{clase}', LADO, LADO, alpha=False, float_buffer=False)
        im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        for m in mats.values():
            m.emitir(canal)
            n = m.t.nodes.new('ShaderNodeTexImage')
            n.image = im
            m.t.nodes.active = n
        esc.cycles.samples = muestras
        bpy.ops.object.bake(type=tipo, margin=10, use_clear=True, uv_layer='atlas')
        return im
    for m in mats.values():
        r, k = m.canales['rugosidad'], m.canales['metal']
        n = m.t.nodes.new('ShaderNodeCombineColor')
        m.pon(n.inputs[1], r)
        m.pon(n.inputs[2], k)
        m.canales['orm'] = n.outputs[0]
    color = pasada('color', 'EMIT', 'color', True, 24)
    orm = pasada('orm', 'EMIT', 'orm', False, 16)
    normal = pasada('normal', 'NORMAL', None, False, 24)
    ao = pasada('ao', 'AO', None, False, 64)
    for i in repiten:  # mientras se horneaba estaban fuera de la imagen
        ob.data.uv_layers['atlas'].data[i].uv.x -= 1
    a, b = np.empty(LADO * LADO * 4, np.float32), np.empty(LADO * LADO * 4, np.float32)
    orm.pixels.foreach_get(a)
    ao.pixels.foreach_get(b)
    a[0::4] = b[0::4]
    orm.pixels.foreach_set(a)
    orm.update()
    return color, orm, normal


def material_final(nombre, color, orm, normal):
    """Un solo material para todo el personaje: el juego lo dibuja de una vez."""
    m = Mat(nombre)
    uv = m.nodo('ShaderNodeUVMap', uv_map='atlas')

    def foto(im):
        im.pack()
        n = m.t.nodes.new('ShaderNodeTexImage')
        n.image = im
        m.pon(n.inputs[0], uv)
        return n.outputs[0]
    c = foto(color)
    sep = m.t.nodes.new('ShaderNodeSeparateColor')
    m.pon(sep.inputs[0], foto(orm))
    n = m.nodo('ShaderNodeNormalMap', {'Color': foto(normal)}, uv_map='atlas')
    m.bsdf = m.t.nodes.new('ShaderNodeBsdfPrincipled')
    for k, v in (('Base Color', c), ('Roughness', sep.outputs[1]), ('Metallic', sep.outputs[2]), ('Normal', n)):
        m.pon(m.bsdf.inputs[k], v)
    m.t.links.new(m.bsdf.outputs[0], m.salida.inputs[0])
    grupo = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    grupo.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = m.t.nodes.new('ShaderNodeGroup')
    g.node_tree = grupo
    m.pon(g.inputs[0], sep.outputs[0])
    return m.m


def guardar_zonas(ob, nombre):
    """Anota de qué material es cada parte de la imagen, para que pintar.py sepa qué es tela, cuero o metal."""
    import numpy as np
    ob.data.calc_loop_triangles()
    uv = ob.data.uv_layers['atlas'].data
    puntos = np.array([[uv[i].uv[:] for i in t.loops] for t in ob.data.loop_triangles], np.float32)
    puntos[..., 1] = 1 - puntos[..., 1]  # la primera fila de la imagen es la de arriba
    loc = ob.data.uv_layers['loc'].data
    medidas = np.array([[loc[i].uv[:] for i in t.loops] for t in ob.data.loop_triangles], np.float32)
    np.savez_compressed(os.path.join(AQUI, 'texturas', f'zonas_{nombre}.npz'), uv=puntos, loc=medidas, zona=np.array([t.material_index for t in ob.data.loop_triangles], np.uint8), nombres=np.array([m.name.split('.')[0] for m in ob.data.materials]))


def exportar(nombre, materiales, construir, huesos, pose, animaciones, zancada, crecen=(), detalle=None, atras=0, tiras=None):
    """Arma el personaje completo y lo guarda en public/heroes. Las piezas con material «luz» no se hornean: brillan solas.
    `atras` son los metros que se recorre ya terminado, para que quien es muy largo quede centrado en su casilla."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0  # sin copias .blend1
    M, mats = materiales()
    c = Cuerpo()
    construir(c, M)

    def unir(piezas, como):
        for o in bpy.context.selected_objects:
            o.select_set(False)
        for o in piezas:
            o.select_set(True)
        bpy.context.view_layer.objects.active = piezas[0]
        if len(piezas) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = ob.data.name = como
        return ob
    brillan = [o for o in c.piezas if o.data.materials[0].name == 'luz']
    ob = unir([o for o in c.piezas if o not in brillan], 'cuerpo')
    for o in brillan:
        o.hide_render = True
    lejos = ob.data.attributes.get('aparta')  # lo que se hornea lejos del cuerpo, para que no deje su sombra pintada en él
    if lejos:
        sitio = [Vector(q.vector) for q in lejos.data]
        ob.data.attributes.remove(lejos)
        for v, d in zip(ob.data.vertices, sitio):
            v.co += d
    imagenes = hornear(ob, {k: m for k, m in mats.items() if k != 'luz'}, nombre, detalle=detalle, tiras=tiras)
    if lejos:
        for v, d in zip(ob.data.vertices, sitio):
            v.co -= d
    guardar_zonas(ob, nombre)
    ob.data.materials.clear()
    ob.data.materials.append(material_final(nombre, *imagenes))
    ob.data.uv_layers.remove(ob.data.uv_layers['loc'])
    todo = [ob]
    if brillan:
        luz = unir(brillan, 'luz')
        luz.hide_render = False
        todo.append(luz)
    if atras:
        va = Matrix.Translation((0, atras, 0))
        for o in todo:
            o.data.transform(va)
        huesos = [(n, va @ Vector(a), va @ Vector(b), padre) for n, a, b, padre in huesos]
        quieta = pose
        pose = lambda p: {n: va @ q @ va.inverted() for n, q in quieta(p).items()}
    arm = esqueleto(huesos, nombre.capitalize())
    arm['zancada'] = zancada
    vestir(arm, todo)
    animar(arm, pose, animaciones, crecen)
    salida = os.path.abspath(os.path.join(AQUI, f'../public/heroes/{nombre}.glb'))
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, f'{nombre}.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_yup=True, export_apply=False, export_animations=True, export_animation_mode='NLA_TRACKS', export_extras=True,
                              export_force_sampling=False, export_optimize_animation_size=True, export_image_format='WEBP', export_image_quality=88, export_skins=True, export_tangents=False)
    print('LISTO', salida, round(os.path.getsize(salida) / 1e6, 2), 'MB,', sum(len(p.vertices) - 2 for o in todo for p in o.data.polygons), 'triángulos')
