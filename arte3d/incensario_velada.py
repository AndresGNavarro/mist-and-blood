"""El incensario de la Velada: anilla, tres cadenas al aro y una a la tapa, domo calado, banda con su marca y cuenco de brasas.
Todo se mide hacia abajo desde CUELGA, el punto donde la anilla descansa en los dedos."""
import math
from mathutils import Vector
from comun import TAU, linea, mezcla, rango, rombo, simbolo, vista, volteado

CUELGA = Vector((-.50, -.45, 1.30))
ANILLA = .0205  # radio de la anilla que cierra la mano
CENTRO = .385  # de la mano al centro del cuerpo: es lo que pesa y lo que golpea
Z = Vector((0, 0, 1))
DOMO = [(.0995, -.336), (.0975, -.318), (.0900, -.299), (.0760, -.282), (.0560, -.269), (.0330, -.262), (.0200, -.260)]
CUENCO = [(.1010, -.446), (.0965, -.462), (.0850, -.479), (.0670, -.493), (.0450, -.503), (.0270, -.508)]


def sobre(perfil, a, t, sale=0.0):
    """Punto en el perfil de torno: a es el rumbo y t va de 0, en la orilla ancha, a 1."""
    x = max(0, min(1, t)) * (len(perfil) - 1)
    i = min(int(x), len(perfil) - 2)
    r, h = (mezcla(p, q, x - i) for p, q in zip(perfil[i], perfil[i + 1]))
    dr, dh = perfil[i + 1][0] - perfil[i][0], perfil[i + 1][1] - perfil[i][1]
    n = Vector((abs(dh), abs(dr) * (1 if dh > 0 else -1))).normalized()
    rumbo = Vector((math.sin(a), -math.cos(a), 0))
    return CUELGA + rumbo * (r + n.x * sale) + Z * (h + n.y * sale)


def cadena(c, material, ini, fin, eslabones, hueso='incensario', alambre=.0031):
    d = (fin - ini).normalized()
    u = d.cross(Vector((.21, -.93, .30))).normalized()
    v, paso = d.cross(u), (fin - ini).length / eslabones
    for j in range(eslabones):
        p, w = ini.lerp(fin, (j + .5) / eslabones), u if j % 2 else v
        medio, ancho = paso * .5 + alambre * 1.1, .0078
        c.tubo('eslabón', [p + d * (math.copysign(abs(math.cos(x)) ** .72, math.cos(x)) * medio) + w * (math.copysign(abs(math.sin(x)) ** .85, math.sin(x)) * ancho) for x in rango(0, TAU, 10)], alambre, material, hueso, 5)


def incensario(c, M):
    laton, negro, oro, luz = M['laton'], M['hierro_n'], M['bordado'], M['luz']
    H = 'incensario'
    torno = lambda nombre, perfil, material, lados=32: c.torno(nombre, perfil, CUELGA, Z, material, H, lados)
    # La anilla sigue a la mano; las cadenas, al peso.
    alto = CUELGA - Z * ANILLA
    c.tubo('anilla', [alto + Vector((math.sin(a), 0, math.cos(a))) * ANILLA for a in rango(0, TAU, 20)], .0032, laton, 'asa', 7)
    nudo = CUELGA - Z * (ANILLA * 2 + .004)

    # Cuerpo: fondo oscuro detrás de los calados y molduras gruesas arriba y abajo de la banda.
    torno('fondo.domo', [(r - .0035, h - .001) for r, h in DOMO], negro, 28)
    torno('aro.alto', [(.0960, -.330), (.1040, -.331), (.1090, -.336), (.1105, -.341), (.1085, -.346), (.1050, -.348), (.1065, -.352), (.1065, -.356), (.1015, -.359)], laton)
    banda = torno('banda', [(.1005, -.356), (.1020, -.360), (.1020, -.426), (.1005, -.430)], negro, 36)
    torno('aro.bajo', [(.1010, -.425), (.1065, -.427), (.1070, -.431), (.1050, -.434), (.1095, -.438), (.1105, -.443), (.1085, -.448), (.1010, -.450)], laton)
    torno('cuenco', [(r - .004, h) for r, h in CUENCO], negro, 28)
    torno('remate', [(.0200, -.500), (.0300, -.505), (.0310, -.510), (.0260, -.514), (.0170, -.520), (.0125, -.529), (.0120, -.534), (.0190, -.540), (.0240, -.549), (.0235, -.557), (.0165, -.566), (.0085, -.572), (.0070, -.577), (.0110, -.583), (.0105, -.589), (.0050, -.598), (.0005, -.607)], laton, 20)
    torno('cuello', [(.0360, -.264), (.0350, -.259), (.0270, -.256), (.0215, -.250), (.0170, -.244), (.0160, -.240), (.0215, -.236), (.0235, -.230), (.0215, -.224), (.0140, -.219), (.0005, -.217)], laton, 20)
    aro = CUELGA - Z * .2010
    c.tubo('argolla', [aro + Vector((math.sin(a), 0, math.cos(a))) * .0205 for a in rango(0, TAU, 18)], .0044, laton, H, 7)

    # Tracería del domo: ojivas, y dentro de cada una dos lancetas y un rombo.
    def trazo(perfil, puntos, r, sale=.0008, lados=5):
        c.tubo('tracería', [sobre(perfil, a, t, sale) for a, t in puntos], r, laton, H, lados)
    n = 10
    for i in range(n):
        a, w = i / n * TAU, TAU / n / 2
        arco = lambda s, ancho, base, alto_: [(a + s * ancho * math.cos(q) ** .75, mezcla(base, alto_, math.sin(q) ** 1.15)) for q in rango(0, math.pi / 2, 6)]
        for s in (-1, 1):
            trazo(DOMO, arco(s, w * .98, .02, .78), .0027)
            trazo(DOMO, [(a + s * w * .48 + k * w * .42 * math.cos(q), mezcla(.02, .36, math.sin(q))) for k, q in [(-1, 0), (-1, .55), (-1, 1.1), (0, math.pi / 2), (1, 1.1), (1, .55), (1, 0)]], .0017)
        trazo(DOMO, [(a, .40), (a + w * .26, .50), (a, .62), (a - w * .26, .50), (a, .40)], .0016)
        trazo(DOMO, [(a + w, .02), (a + w, .45), (a + w, .80), (a + w, .97)], .0025)
    # Nervios del cuenco y brasas en cada ventana.
    for i in range(12):
        a, w = i / 12 * TAU, TAU / 24
        trazo(CUENCO, [(a + w, t) for t in (.0, .2, .4, .6, .8, 1.0)], .0030)
        trazo(CUENCO, [(a - w, .16), (a - w * .6, .07), (a, .03), (a + w * .6, .07), (a + w, .16)], .0018)
        V = [sobre(CUENCO, a + x * w, t, -.0022) for x, t in ((-.72, .20), (0, .09), (.72, .20), (.62, .46), (0, .74), (-.62, .46))] + [sobre(CUENCO, a, .34, .0008)]
        c.malla('brasa', V, [(j, (j + 1) % 6, 6) for j in range(6)], [[(0, 0), (.01, 0), (.005, .01)]] * 6, luz, H, mira=None)

    # La marca a los cuatro rumbos, y entre ellas un tallo con hojas.
    for i in range(4):
        rumbo = Vector((math.sin(i * TAU / 4), -math.cos(i * TAU / 4), 0))
        c.calco('marca.i', banda, simbolo('velada', .060, curva=5), oro, saca=.0013, **vista(CUELGA - Z * .393, rumbo))
        lado = Vector((math.sin((i + .5) * TAU / 4), -math.cos((i + .5) * TAU / 4), 0))
        rama = linea([(0, -.031), (.0015, -.012), (0, .008), (0, .030)], .0022, 3, .5) + rombo(0, .029, .0030, 1.6)
        for h, l in ((-.020, .017), (-.003, .015), (.012, .011)):
            hoja = linea([(0, h), (l * .55, h + .004), (l, h + .013), (l * .72, h + .017)], .0020, 3, .4)
            rama += hoja + volteado(hoja)
        c.calco('rama.i', banda, rama, oro, saca=.0011, **vista(CUELGA - Z * .393, lado))

    # Tres cadenas al aro alto y una más corta a la argolla de la tapa.
    for a in (-1.36, 1.36, math.pi):
        rumbo = Vector((math.sin(a), -math.cos(a), 0))
        ojo = CUELGA + rumbo * .1130 - Z * .333
        lat = Z.cross(rumbo)
        c.tubo('orejeta', [ojo + (rumbo * math.cos(q) + Z * math.sin(q)) * .0088 for q in rango(0, TAU, 10)], .0030, laton, H, 6)
        c.caja('grapa', CUELGA + rumbo * .1065 - Z * .341, (lat, rumbo, Z), (.014, .008, .013), laton, H)
        cadena(c, laton, nudo + rumbo * .004, ojo + Z * .008, 12)
    cadena(c, laton, nudo, aro + Z * .0205, 5)
