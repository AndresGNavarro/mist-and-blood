"""Lo que hacen la gente y los héroes en la escena de apertura. Guarda solo los movimientos, sin tocar los modelos: public/heroes/apertura_<quién>.glb. Uso: npm run apertura"""
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import ballestera  # noqa: E402
import baluarte  # noqa: E402
import cronista  # noqa: E402
import parroquianos as gente  # noqa: E402
import sentados as mesa  # noqa: E402
import taller  # noqa: E402
import velada  # noqa: E402
from aldeanos import BASE, MOSTRADOR, P, claves, izq, vaiven  # noqa: E402
from comun import TAU  # noqa: E402
from sentarse import telas_de_persona, tender  # noqa: E402

PECHO = ((.050, -.225, 1.315), (-.80, -.25, .50), (-.10, .97, .05))  # la mano izquierda en el pecho
PECHO_D = izq(((.085, -.235, 1.225), (-.85, -.20, .40), (-.10, .97, .05)))


def alarma(k, q, dura):
    """Respira aprisa y voltea a un lado y a otro."""
    q = claves([(0, {}), (.5, dict(cabeza=-34.0, mira=-6.0)), (1.5, dict(cabeza=-30.0, mira=-4.0)), (1.8, dict(cabeza=26.0, mira=-5.0)), (2.9, dict(cabeza=30.0, mira=-7.0)), (3.4, dict(cabeza=4.0, mira=-9.0)), (dura, {})], k, dura, q)
    return dict(q, t=k, respira=2.1 * math.sin(k * TAU * 3))


def susto(k):
    """Sentado, con el tarro contra la mesa y una mano en el pecho."""
    return alarma(k, dict(gente.SENTADO, tarro=(0, 0, 0), mano_d=gente.TOMA, mano_i=PECHO, inclina=2.0, mira=-6.0), 4.2)


def encoger(k):
    """Sentado, con las dos manos contra el pecho."""
    return dict(alarma(k, dict(gente.SENTADO, mano_d=PECHO_D, mano_i=PECHO, inclina=6.0, mira=-6.0), 4.2), util=('manos', (0, 0, 0)))


def callar(k):
    """El músico apaga las cuerdas con la palma."""
    q = dict(gente.SENTADO, laud=(-.045, -.215, 1.105, 24.0, 8.0), inclina=6.0, torso=-3.0, mano_d=((-.105, -.300, 1.095), (.80, -.35, -.45), (-.15, .95, -.10)), mano_i=((.305, -.255, 1.262), (-.35, -.30, .88), (-.55, .70, .05)), codo_L=(.70, .20, -.70), codo_R=(-.90, .20, -.10), mira=-6.0)
    return alarma(k, q, 4.2)


def helarse(k):
    """De pie, con el tarro olvidado en una mano."""
    return alarma(k, dict(BASE, tarro=(0, 0, 0), mano_d=((-.150, -.300, 1.130), (.35, -.92, .05), (.92, .35, 0)), codo_R=(-.75, .45, -.50), mano_i=PECHO, codo_L=(.80, .40, -.50), inclina=-2.0, mira=-6.0), 4.2)


APOYO = ((-.200, -.430, .800), (.12, -.98, -.10), (0, -.08, -1))


def poner(k):
    """Acomoda un cuenco en la mesa larga y se queda mirándolos."""
    acomoda = lambda x: dict(mano_d=((-.060 + x, -.520, .850), (.15, -.95, -.25), (.10, -.20, -.97)), inclina=24.0, mira=16.0)
    q = claves([(0, {}), (1.2, {}), (1.8, acomoda(0)), (2.1, acomoda(.03)), (2.4, acomoda(0)), (3.2, {}), (5.6, {})], k, 5.6, dict(MOSTRADOR, mano_d=APOYO, mano_i=izq(APOYO), inclina=19.0, mira=6.0))
    return vaiven(k, q, 7)


def asomarse(k):
    """Empuja las dos hojas de la ventana y mira hacia afuera."""
    abre = ((-.330, -.400, 1.440), (-.25, -.88, .38), (-.55, -.65, -.45))
    return vaiven(k, dict(BASE, mano_d=abre, mano_i=izq(abre), codo_L=(.75, .35, -.55), codo_R=(-.75, .35, -.55), inclina=11.0, mira=-4.0), 10)


def tapar(k):
    """Le echa un trapo encima, lo aprieta con las manos y voltea hacia el cuarto."""
    baja = lambda z, g: ((-.075, -.430, z), (.20, -.93, -.20 + g), (.10, -.15, -.98))
    q = dict(BASE, fijas=True, mano_d=baja(1.130, 0), mano_i=izq(baja(1.130, 0)), codo_L=(.80, .40, -.45), codo_R=(-.80, .40, -.45), inclina=13.0, mira=14.0)
    return vaiven(k, claves([(0, {}), (.35, dict(inclina=15.0)), (1.2, {}), (1.7, dict(cabeza=58.0, mira=-2.0, torso=9.0)), (4.4, dict(cabeza=54.0, mira=-1.0, torso=9.0)), (5.0, {})], k, 5.0, q), 3)


def cerrojo(k):
    """Una mano en el cerrojo y la otra en la puerta; voltea hacia quien la detiene."""
    q = dict(BASE, mano_d=((-.130, -.440, 1.130), (.05, -.98, .05), (.95, .10, -.15)), mano_i=((.200, -.420, 1.390), (-.10, -.30, .94), (0, -.96, -.25)), codo_L=(.75, .35, -.55), codo_R=(-.80, .40, -.45), inclina=6.0, torso=-6.0, cabeza=-52.0, mira=-1.0)
    return vaiven(k, q, 5)


def alerta(sentado, **cambia):
    """Sentado y derecho, sin perder de vista a los demás."""
    def fn(k):
        q = claves([(0, {}), (1.4, dict(cabeza=24.0)), (2.8, dict(cabeza=20.0)), (3.6, dict(cabeza=-22.0)), (5.2, dict(cabeza=-18.0)), (6.4, {})], k, 6.4, dict(sentado(0), inclina=2.0, mira=-5.0, cabeza=0.0, **cambia))
        return dict(q, t=k, respira=1.4 * math.sin(k * TAU * 2))
    return fn


def detener(k):
    """La ballesta baja en una mano; con la otra detiene el brazo de quien iba a abrir."""
    return vaiven(k, dict(ballestera.REPOSO, yaw=0.0, torso=-10.0, inclina=6.0, cabeza=4.0, mira=0.0, arma=(-.300, -.130, .960), frente=(-.10, -.62, -.78), arriba=(.10, -.78, .62), libre_L=1.0, libre_R=0.0,
                          mano_L=((.060, -.500, 1.200), (-.12, -.99, .03), (-.20, .05, -.98)), mano_R=((0, 0, 1), (0, -1, 0), (1, 0, 0)), codo_L=(.75, .30, -.60), codo_R=(-.85, .45, -.30), viento=.15), 4)


PIEZAS = {
    'gente': (P.huesos, gente.pose, None, {'susto': (susto, 4.2), 'encoger': (encoger, 4.2), 'callar': (callar, 4.2), 'helarse': (helarse, 4.2), 'poner': (poner, 5.6), 'asomarse': (asomarse, 5.0), 'tapar': (tapar, 5.0), 'cerrojo': (cerrojo, 5.0)}),
    'baluarte': (baluarte.huesos, baluarte.pose, mesa.TELAS_B, {'alerta': (alerta(mesa.del_baluarte), 6.4)}),
    'ballestera': (ballestera.P.huesos, ballestera.P.pose, 'persona', {'alerta': (alerta(mesa.de_la_ballestera), 6.4), 'detener': (detener, 5.0)}),
    'cronista': (cronista.P.huesos, cronista.P.pose, 'persona', {'alerta': (alerta(mesa.del_cronista), 6.4)}),
    'velada': (velada.P.huesos, velada.P.pose, 'persona', {'alerta': (alerta(mesa.de_la_velada), 6.4)}),
}


def exportar():
    t, hechos, persona = time.time(), [], telas_de_persona()
    for nombre, (huesos, pose, telas, clips) in PIEZAS.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        telas = persona if telas == 'persona' else telas

        def puesta(p, pose=pose, telas=telas):
            M = pose(p)
            if telas and p['cadera'][2] < -.2:  # de pie, la ropa cuelga sola
                tender(M, telas)
            return M
        arm = taller.esqueleto(huesos(), nombre.capitalize())
        taller.animar(arm, puesta, clips, paso=3)
        salida = os.path.abspath(os.path.join(taller.AQUI, f'../public/heroes/apertura_{nombre}.glb'))
        bpy.ops.export_scene.gltf(filepath=salida, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True, export_skins=True)
        hechos.append(f'{nombre} {os.path.getsize(salida) // 1024} KB')
    print('LISTO', ', '.join(hechos), 'en', round(time.time() - t, 1), 's')


if __name__ == '__main__':
    exportar()
