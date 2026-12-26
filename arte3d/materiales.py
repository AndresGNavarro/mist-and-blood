"""Materiales pintados con nodos para los héroes de tela y cuero. Cada función agrega un material al muestrario M."""
import os
import bpy
from comun import Mat

AQUI = os.path.dirname(os.path.abspath(__file__))


class Muestrario(dict):
    """Nombre -> material. `mats` guarda los nodos para hornearlos."""

    def __init__(self):
        super().__init__()
        self.mats = {}

    def agrega(self, nombre, m, *canales, **k):
        self[nombre] = m.cerrar(*canales, **k)
        self.mats[nombre] = m


def tela(M, nombre, oscuro, claro, hilo, lodo=.75, ribete=None, encaje=0.0, alto_lodo=.55, polvo=.5):
    """Tela gastada. loc = (a lo ancho, distancia al borde de abajo); el ribete bordado sigue ese borde."""
    m = Mat(nombre)
    p, loc = m.pos, m.loc
    z = m.ejes(p)[2]
    u, v, _ = m.ejes(loc)
    fibras = m.ruido(m.escala(loc, (420, 60, 1)), 1.0, 4, .7)
    trama = m.mat('MULTIPLY', m.mat('ADD', m.mat('SINE', m.mat('MULTIPLY', u, 1500.0)), m.mat('SINE', m.mat('MULTIPLY', v, 1500.0))), .25)
    manchas = m.ruido(p, 7, 8, .65, .4)
    arrugas = m.ruido(m.escala(loc, (24, 5, 1)), 1.0, 5, .55, .8)
    c = m.color(oscuro, claro, m.rampa(manchas, .3, .72))
    c = m.color(c, hilo, m.mat('MULTIPLY', m.rampa(fibras, .5, .75), .5))
    c = m.color(c, tuple(x * .28 for x in oscuro), m.mat('MULTIPLY', m.rampa(arrugas, .5, .28), polvo))
    alto = m.mat('ADD', m.mat('ADD', m.mat('MULTIPLY', arrugas, 2.0), m.mat('MULTIPLY', trama, .08)), m.mat('MULTIPLY', fibras, .14))
    if encaje:
        torcida = m.nodo('ShaderNodeVectorMath', {0: p, 1: m.escala(m.nodo('ShaderNodeTexNoise', {'Vector': p, 'Scale': 14.0}, sale=1), (.05, .05, .05))}, operation='ADD')
        red = m.nodo('ShaderNodeTexVoronoi', {'Vector': m.escala(torcida, (1, 1, .55)), 'Scale': 76.0}, feature='DISTANCE_TO_EDGE')
        hilos = m.rampa(red, .10, .035)
        c = m.color(m.color(c, tuple(x * .55 for x in oscuro), encaje), hilo, m.mat('MULTIPLY', hilos, .48))
        alto = m.mat('ADD', alto, m.mat('MULTIPLY', hilos, .4))
    c = m.color(c, tuple(min(1, x * 1.5) for x in hilo), m.mat('MULTIPLY', m.orilla(.006), .45))
    sucio = m.mat('MULTIPLY', m.rampa(z, alto_lodo, .06), m.rampa(manchas, .34, .6))
    c = m.color(c, (.040, .029, .022), m.mat('MULTIPLY', sucio, lodo))
    c = m.color(c, tuple(x * .22 for x in oscuro), m.mat('MULTIPLY', m.hueco(.05), .55))
    metal, rug = 0.0, .9
    if ribete:
        def raya(a, b):
            return m.mat('MULTIPLY', m.rampa(v, a - .0010, a), m.rampa(v, b + .0010, b))
        banda = raya(.004, .040)
        punto = m.rampa(m.nodo('ShaderNodeTexVoronoi', {'Vector': m.escala(loc, (.55, 1, 1)), 'Scale': 62.0}), .20, .13)
        oro = m.mat('MAXIMUM', m.mat('MAXIMUM', raya(.004, .0078), raya(.0365, .040)), m.mat('MULTIPLY', punto, m.mat('MULTIPLY', raya(.012, .033), .7)))
        oro = m.mat('MULTIPLY', oro, m.rampa(m.ruido(p, 45, 4, .6), .36, .62))
        c = m.color(c, ribete[0], m.mat('MULTIPLY', banda, .35))
        c = m.color(c, ribete[1], oro)
        alto = m.mat('ADD', alto, m.mat('MULTIPLY', oro, .5))
        metal, rug = m.mat('MULTIPLY', oro, .65), m.mat('SUBTRACT', .9, m.mat('MULTIPLY', oro, .42))
    M.agrega(nombre, m, c, rug, metal, alto, .006, bisel=0)


def cuero(M, nombre, a=(.026, .018, .014), b=(.080, .052, .036), filo=(.20, .14, .10), acolchado=False):
    m = Mat(nombre)
    manchas, grano = m.ruido(m.pos, 14, 7, .65), m.ruido(m.pos, 170, 4, .6)
    c = m.color(a, b, m.rampa(manchas, .35, .68))
    alto = m.mat('ADD', m.mat('MULTIPLY', manchas, .5), m.mat('MULTIPLY', grano, .35))
    if acolchado:
        u, v, _ = m.ejes(m.loc)
        d1 = m.mat('PINGPONG', m.mat('DIVIDE', m.mat('ADD', u, v), .058), .5)
        d2 = m.mat('PINGPONG', m.mat('DIVIDE', m.mat('SUBTRACT', u, v), .058), .5)
        surco = m.mat('MAXIMUM', m.rampa(d1, .07, .0), m.rampa(d2, .07, .0))
        c = m.color(c, tuple(x * .3 for x in a), m.mat('MULTIPLY', surco, .8))
        alto = m.mat('SUBTRACT', alto, m.mat('MULTIPLY', surco, 1.6))
    c = m.color(c, filo, m.mat('MULTIPLY', m.orilla(.005), .75))
    c = m.color(c, tuple(x * .25 for x in a), m.mat('MULTIPLY', m.hueco(.04), .7))
    M.agrega(nombre, m, c, m.rampa(grano, .3, .7, .46, .72), 0.0, alto, .0030)


def metal(M, nombre, a, b, filo, rug=(.30, .55), brillo=.92, verdin=0.0):
    m = Mat(nombre)
    manchas, grano = m.ruido(m.pos, 11, 7, .65), m.ruido(m.pos, 70, 5, .7)
    c = m.color(a, b, m.rampa(manchas, .33, .67))
    if verdin:
        c = m.color(c, (.045, .075, .062), m.mat('MULTIPLY', m.rampa(manchas, .55, .7), verdin))
    c = m.color(c, filo, m.mat('MULTIPLY', m.orilla(.005), .8))
    c = m.color(c, tuple(x * .25 for x in a), m.mat('MULTIPLY', m.hueco(.03), .8))
    M.agrega(nombre, m, c, m.rampa(grano, .25, .75, *rug), brillo, m.mat('ADD', m.mat('MULTIPLY', manchas, .4), m.mat('MULTIPLY', grano, .2)), .003)


def madera(M, nombre='madera', a=(.040, .022, .013), b=(.115, .066, .038)):
    m = Mat(nombre)
    veta = m.ruido(m.escala(m.pos, (90, 14, 90)), 1.0, 5, .6, 1.2)
    c = m.color(a, b, m.rampa(veta, .32, .66))
    c = m.color(c, (.24, .155, .095), m.mat('MULTIPLY', m.orilla(.005), .7))
    M.agrega(nombre, m, c, m.rampa(veta, .3, .7, .62, .42), 0.0, veta, .0022)


def pelo(M, nombre='pelo', a=(.006, .0055, .007), b=(.036, .032, .034)):
    m = Mat(nombre)
    mechas = m.ruido(m.escala(m.loc, (260, 9, 1)), 1.0, 4, .6, .6)
    M.agrega(nombre, m, m.color(a, b, m.rampa(mechas, .42, .72)), .48, 0.0, mechas, .005, bisel=0)


def liso(M, nombre, a, b, rug, metalico=0.0, alto=.002, escala=30):
    m = Mat(nombre)
    n = m.ruido(m.pos, escala, 6, .65)
    c = m.color(m.color(a, b, m.rampa(n, .32, .68)), tuple(min(1, x * 2) for x in b), m.mat('MULTIPLY', m.orilla(.003), .5))
    M.agrega(nombre, m, m.color(c, tuple(x * .3 for x in a), m.mat('MULTIPLY', m.hueco(.03), .6)), rug, metalico, n, alto, bisel=.002)


def rostro(M, archivo, nombre='rostro', fuerza=.0022, nuca=None, tono=1.0):
    """El rostro de la ilustración; loc son las coordenadas dentro de esa imagen. nuca: colores de la piel donde la ilustración no llega."""
    m = Mat(nombre)
    n = m.t.nodes.new('ShaderNodeTexImage')
    n.image, n.extension = bpy.data.images.load(os.path.join(AQUI, 'texturas', archivo)), 'EXTEND'
    m.pon(n.inputs[0], m.loc)
    cara = n.outputs[0]
    if tono != 1:
        cara = m.color(cara, (tono, tono, tono), 1.0, 'MULTIPLY')
    if nuca:
        _, y, z = m.ejes(m.pos)
        lejos = m.mat('MAXIMUM', m.rampa(y, .022, .058), m.rampa(z, 1.655, 1.682))
        cara = m.color(cara, m.color(nuca[0], nuca[1], m.rampa(m.ruido(m.pos, 38, 6, .6), .3, .7)), lejos)
    gris = m.nodo('ShaderNodeRGBToBW', {0: cara})
    M.agrega(nombre, m, m.color(cara, (0, 0, 0), m.mat('MULTIPLY', m.hueco(.03), .35)), m.rampa(gris, .05, .4, .74, .60), 0.0, gris, fuerza, bisel=0)


def imagen(M, nombre, archivo, rug=.7, metalico=0.0, fuerza=.004):
    m = Mat(nombre)
    n = m.t.nodes.new('ShaderNodeTexImage')
    n.image, n.extension = bpy.data.images.load(os.path.join(AQUI, 'texturas', archivo)), 'EXTEND'
    m.pon(n.inputs[0], m.loc)
    M.agrega(nombre, m, n.outputs[0], rug, metalico, m.nodo('ShaderNodeRGBToBW', {0: n.outputs[0]}), fuerza, bisel=.002)


def luz(M, color=(1.0, .56, .14), fuerza=3.0):
    """Material que brilla solo. El dorado brillante se reserva para la voz y las brasas."""
    m = Mat('luz')
    M['luz'] = m.cerrar(tuple(x * .4 for x in color), .4, 0.0, bisel=0)
    m.bsdf.inputs['Emission Color'].default_value = (*color, 1)
    m.bsdf.inputs['Emission Strength'].default_value = fuerza
    M.mats['luz'] = m


def bordado(M, nombre='bordado', a=(.150, .088, .026), b=(.470, .300, .095), gasto=.55):
    """Hilo de oro viejo, gastado por el uso. El dorado que brilla se reserva para la voz."""
    m = Mat(nombre)
    u, v, _ = m.ejes(m.loc)
    puntada = m.mat('ADD', .5, m.mat('MULTIPLY', m.mat('SINE', m.mat('MULTIPLY', m.mat('ADD', u, m.mat('MULTIPLY', v, .45)), 2100.0)), .5))
    manchas, grano = m.ruido(m.pos, 42, 6, .7), m.ruido(m.pos, 170, 4, .7)
    c = m.color(a, b, m.rampa(m.mat('ADD', m.mat('MULTIPLY', manchas, .75), m.mat('MULTIPLY', puntada, .25)), .30, .62))
    c = m.color(c, tuple(x * .42 for x in a), m.mat('MULTIPLY', m.rampa(grano, .56, .70), gasto))
    c = m.color(c, (.62, .44, .19), m.mat('MULTIPLY', m.rampa(manchas, .60, .74), .5))
    M.agrega(nombre, m, c, m.rampa(grano, .3, .7, .40, .62), .55, m.mat('ADD', puntada, m.mat('MULTIPLY', grano, .8)), .0012, bisel=0)


def herrajes(M):
    """Lo que llevan todos: cuero, hierro, latón, lacre y pergamino."""
    cuero(M, 'cuero')
    metal(M, 'hierro', (.045, .043, .042), (.125, .118, .110), (.45, .43, .39))
    metal(M, 'laton', (.085, .055, .024), (.21, .140, .060), (.52, .37, .17), rug=(.32, .55), verdin=.35)
    metal(M, 'hilo_oro', (.15, .092, .032), (.33, .215, .080), (.50, .34, .14), rug=(.42, .6), brillo=.6)
    bordado(M)
    liso(M, 'lacre', (.13, .008, .008), (.30, .022, .018), .34)
    liso(M, 'pergamino', (.17, .135, .09), (.38, .32, .225), .9)
