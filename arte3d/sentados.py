"""Los cuatro héroes sentados a su mesa. Guarda solo el movimiento, sin tocar los modelos: public/heroes/sentado_<héroe>.glb. Uso: npm run sentados
Ninguno suelta su acero: el escudo, la ballesta, el libro y el incensario se quedan con cada quien."""
import math
import os
import sys
import time
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import ballestera  # noqa: E402
import baluarte  # noqa: E402
import cronista  # noqa: E402
import taller  # noqa: E402
import velada  # noqa: E402
from comun import TAU  # noqa: E402
from sentarse import BAJA, telas_de_persona, tender  # noqa: E402

PIES = dict(pie_i=((.165, -.340, .087), 0.0, 15.0), pie_d=((-.160, -.385, .087), 0.0, 11.0))
TELAS_B = [([f'tela{i}a', f'tela{i}b'], [Vector((math.sin(g) * .20, -math.cos(g) * .16, 1.0)), Vector((math.sin(g) * .27, -math.cos(g) * .23, .66))], Vector((math.sin(g), -math.cos(g), 0))) for i, g in enumerate(baluarte.TELAS)]


def respira(k, q, cabeza, mira=2.0):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    return dict(q, t=k, respira=1.1 * s, cabeza=q['cabeza'] + cabeza * math.sin(k * TAU + .5), mira=q['mira'] + mira * s2)


def del_baluarte(k):
    """El escudo recargado en el muslo y la maza de pie, bajo la mano."""
    return respira(k, dict(baluarte.REPOSO, cadera=(0.0, .10, -.435), yaw=0.0, torso=-3.0, inclina=9.0, ladea=0.0, cabeza=-4.0, mira=2.0, pie_i=((.215, -.330, .105), 0, 20), pie_d=((-.205, -.390, .105), 0, 14),
                           puno=(-.440, -.200, .700), maza=(-.06, -.16, -.98), mano=(.10, -.98, .15), codo_d=(-.85, .40, -.30), escudo=(.520, -.120, .640), esc_yaw=24, esc_cae=4, esc_ladea=0, viento=.15), 8)


def de_la_ballestera(k):
    """La ballesta cruzada sobre las piernas; la otra mano en la mesa."""
    return respira(k, dict(ballestera.REPOSO, **PIES, cadera=(0.0, .10, BAJA), yaw=0.0, torso=4.0, inclina=9.0, ladea=0.0, cabeza=10.0, mira=4.0, arma=(.060, -.290, 1.045), frente=(.93, -.30, -.06), arriba=(0.0, .10, 1.0),
                           libre_L=1.0, libre_R=0.0, mano_L=((.150, -.430, 1.215), (-.35, -.93, -.05), (-.10, -.05, -1.0)), mano_R=((0, 0, 1), (0, -1, 0), (1, 0, 0)), codo_L=(.80, .35, -.50), codo_R=(-.85, .40, -.30), viento=.15), 11)


def del_cronista(k):
    """El libro abrazado contra el pecho y una mano junto al tarro."""
    return respira(k, dict(cronista.REPOSO, **PIES, cadera=(0.0, .10, BAJA), yaw=0.0, torso=-3.0, inclina=8.0, ladea=0.0, cabeza=-6.0, mira=8.0, libro=((.140, -.235, 1.190), 14.0, 6.0, 10.0),
                           mano=((-.205, -.420, 1.215), (.25, -.96, -.05), (.05, -.05, -1.0)), codo_L=(.80, .40, -.50), codo_R=(-.80, .40, -.45), aros=(0.0, 0.0, 0.0), viento=.15), 7)


def de_la_velada(k):
    """El incensario cuelga junto a la silla, meciéndose apenas."""
    q = dict(velada.REPOSO, **PIES, cadera=(0.0, .10, BAJA), yaw=0.0, torso=3.0, inclina=7.0, ladea=0.0, cabeza=8.0, mira=5.0, mano_d=((-.440, -.150, 1.400), (-.30, -.92, .15), (.10, -.10, -.98)),
             mano_i=((.140, -.420, 1.215), (-.45, -.88, -.05), (-.05, -.05, -1.0)), codo_L=(.80, .40, -.50), codo_R=(-.85, .20, -.40), cuelga=(.05 * math.sin(k * TAU), .06 * math.sin(k * TAU + .9), -1.0), viento=.15)
    return respira(k, q, 9)


def exportar():
    t, hechos = time.time(), []
    persona = telas_de_persona()
    for nombre, huesos, pose, fn, telas, dura in (('baluarte', baluarte.huesos(), baluarte.pose, del_baluarte, TELAS_B, 6.0), ('ballestera', ballestera.P.huesos(), ballestera.P.pose, de_la_ballestera, persona, 6.6),
                                                  ('cronista', cronista.P.huesos(), cronista.P.pose, del_cronista, persona, 7.0), ('velada', velada.P.huesos(), velada.P.pose, de_la_velada, persona, 6.2)):
        bpy.ops.wm.read_factory_settings(use_empty=True)

        def sentada(p, pose=pose, telas=telas):
            M = pose(p)
            tender(M, telas)
            return M
        arm = taller.esqueleto(huesos, nombre.capitalize())
        taller.animar(arm, sentada, {'sentado': (fn, dura)}, paso=3)
        salida = os.path.abspath(os.path.join(taller.AQUI, f'../public/heroes/sentado_{nombre}.glb'))
        bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True, export_skins=True)
        hechos.append(f'{nombre} {os.path.getsize(salida) // 1024} KB')
    print('LISTO', ', '.join(hechos), 'en', round(time.time() - t, 1), 's')


if __name__ == '__main__':
    exportar()
