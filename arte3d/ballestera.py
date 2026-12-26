"""La Ballestera: capucha verde, trenza, coraza de cuero y ballesta. Uso: npm run heroe -- ballestera"""
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, linea, mezcla, rango, simbolo, suave, tramos, vista, volteado  # noqa: E402
from habilidades_ballestera import habilidades  # noqa: E402
from persona import Persona, claves, espejo  # noqa: E402
from taller import exportar  # noqa: E402

P = Persona(hombro=.168, cadera=.092)
ARMA = Vector((0, -.45, 1.15))  # centro de la ballesta al modelarla, apuntando al frente
VIROTE = ARMA + Vector((0, -.14, .034))
P.extras = [('arma', ARMA, ARMA + Vector((0, 0, .12)), None), ('virote', VIROTE, VIROTE + Vector((0, 0, .08)), 'arma')]
# Rasgo (x, z) -> píxel en texturas/cara_ballestera.png; se ve su lado derecho y el izquierdo lo copia.
MARCAS = {(-.031, 0): (94.3, 65.7), (.031, 0): (128.6, 66.3), (-.010, .017): (115.7, 55.7), (0, -.040, 0): (134.3, 88), (0, -.052, 0): (125.7, 95.7), (0, -.068, 0): (127, 112.9),
          (-.023, -.067): (102.9, 113.7), (0, -.104, 0): (121.4, 137), (-.074, -.020, -1.5): (28.6, 97), (-.055, -.075, -1.25): (48.6, 122.9), (0, .062, 0): (114, 25.7)}


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    m.cuero(M, 'cuero', (.036, .025, .019), (.105, .069, .048), (.24, .17, .12))
    m.rostro(M, 'cara_ballestera.png')
    m.liso(M, 'piel', (.135, .076, .052), (.235, .135, .094), .55, alto=.001)
    m.pelo(M)
    m.tela(M, 'capa', (.020, .023, .012), (.058, .062, .031), (.135, .128, .070), lodo=.7)
    m.cuero(M, 'tunica', (.019, .013, .012), (.058, .039, .033), (.16, .112, .088))
    m.cuero(M, 'coraza', (.028, .018, .014), (.080, .052, .038), (.22, .15, .105))
    m.madera(M, a=(.022, .012, .008), b=(.066, .036, .021))
    m.metal(M, 'oro', (.16, .098, .034), (.34, .22, .080), (.60, .42, .18), rug=(.25, .42))
    return M, M.mats


def tenedor(c, nombre, base, eje, ancho, material, peso, largo=.13, alto=.06, r=.0034):
    """Virote en forma de diapasón."""
    b, e, a = Vector(base), Vector(eje).normalized(), Vector(ancho).normalized()
    q = b + e * largo
    w = .012
    c.tubo(nombre, [b, b + e * largo * .5, q], r, material, peso, 5)
    c.tubo(nombre, [q + a * w + e * alto, q + a * w + e * .012, q + a * w * .55 + e * .002, q, q - a * w * .55 + e * .002, q - a * w + e * .012, q - a * w + e * alto], r * .95, material, peso, 5)


def construir(c, M):
    capa, tunica, cuero, piel, laton, hierro = M['capa'], M['tunica'], M['cuero'], M['piel'], M['laton'], M['hierro']
    P.cabeza(c, M, MARCAS, detras=False, reflejar=-1)
    # Cabello: mechones junto a la cara y trenza sobre el hombro derecho
    for s in (-1, 1):
        for k, (x, y, r) in enumerate(((.050, -.074, .012), (.062, -.058, .014), (.068, -.034, .014))):
            c.tubo('mecha', [(s * x * .55, y - .030, 1.722), (s * x, y - .010, 1.695), (s * (x + .008), y, 1.645), (s * (x + .006), y - .004, 1.585), (s * (x - .002), y - .010, 1.535 + .012 * k)], [r * .5, r, r * .9, r * .6, r * .12], M['pelo'], 'cabeza', 6)
    camino = [Vector(v) for v in ((-.056, -.050, 1.560), (-.080, -.112, 1.515), (-.098, -.166, 1.455), (-.104, -.198, 1.39), (-.104, -.218, 1.32), (-.102, -.232, 1.25))]
    pts, rad = [], []
    for i in rango(0, 1, 26):
        x = i * (len(camino) - 1)
        j = min(int(x), len(camino) - 2)
        pts.append(camino[j].lerp(camino[j + 1], x - j) + Vector((.0045 * math.sin(i * 40), 0, 0)))
        rad.append((.0185 - .005 * i) * (1 + .24 * abs(math.sin(i * 26))))
    trenza = lambda p: {'cabeza': suave(1.44, 1.54, p.z), 'pecho': 1 - suave(1.44, 1.54, p.z)}
    c.tubo('trenza', pts, rad, M['pelo'], trenza, 8)
    c.torno('argolla', [(.015, -.013), (.018, -.012), (.018, .012), (.015, .013)], camino[-1] + Vector((0, 0, .004)), (0, 0, 1), laton, 'pecho', 10)
    c.tubo('punta', [camino[-1] + Vector((0, 0, -.004)), camino[-1] + Vector((-.004, -.002, -.05)), camino[-1] + Vector((.004, 0, -.105))], [.012, .016, .002], M['pelo'], 'pecho', 7)

    # Cuerpo
    P.anillo(c, 'coraza', [(.97, .152, .114, 0), (1.03, .139, .106, 0), (1.09, .130, .101, 0), (1.16, .136, .108, -.002), (1.22, .151, .124, -.008), (1.28, .159, .131, -.010), (1.34, .163, .122, -.003), (1.40, .162, .104, .005), (1.455, .118, .088, .010), (1.49, .070, .068, .012)], M['coraza'], P.peso_torso, 28)
    for z in (1.135, 1.185, 1.235, 1.285):
        for s in (-1, 1):
            c.tubo('cordon', [(s * .062, -.122 - .22 * (z - 1.135), z - .004), (s * .030, -.131 - .22 * (z - 1.135), z + .018), (-s * .030, -.131 - .22 * (z - 1.135), z + .032), (-s * .062, -.122 - .22 * (z - 1.135), z + .052)], .0036, cuero, P.peso_torso, 5)
    for z, rx, ry, hue in ((1.105, .134, .106, -.22), (1.215, .152, .126, None)):
        P.cinturon(c, 'correa.c', z, rx, ry, .028, cuero, P.peso_torso, cae=.012, lado=.8, dy=-.004, hebilla=hue, metal=hierro)
    P.paño(c, 'faldon', [(1.03, .146, .112, 0), (.93, .172, .136, 0), (.80, .186, .156, 0), (.60, .196, .172, 0)], -math.pi, math.pi, M['coraza'], P.peso_ropa, 34, 6, diente=-1.0, roto=.22, semilla=4, onda=.026, ondas=9)
    P.manga(c, 'manga', [(-.045, .008, 0), (-.034, .036, 0), (-.010, .056, 0), (.02, .062, 0), (.09, .060, 0), (.17, .053, 0), (.25, .049, 0), (.31, .048, 0), (.38, .043, 0), (.46, .036, 0)], tunica, onda=.005)
    P.manga(c, 'brazal', [(.315, .049, 0), (.320, .055, 0), (.37, .053, 0), (.43, .046, 0), (.490, .040, 0), (.500, .035, 0)], cuero, 14, onda=.0015)
    for s, r in ((.345, .0565), (.40, .052), (.455, .0455)):
        P.manga(c, 'correa', [(s - .008, r - .003, 0), (s - .006, r, 0), (s + .006, r - .001, 0), (s + .008, r - .004, 0)], M['coraza'], 14, onda=0)
    P.mano(c, piel, 'L')
    P.mano(c, piel, 'R')
    for z, cae, hue in ((1.055, 0, .10), (1.005, .035, -.35)):
        P.cinturon(c, 'cinto', z, .147 + (1.055 - z) * .22, .113 + (1.055 - z) * .22, .030, cuero, cae=cae, lado=1.2, hebilla=hue, metal=hierro)
    c.caja('bolsa', (.105, -.128, .965), ((.8, .6, 0), (0, 0, 1), (.6, -.8, 0)), (.070, .075, .040), cuero, 'tela1a')
    c.caja('tapa', (.112, -.139, .986), ((.8, .6, 0), (0, 0, 1), (.6, -.8, 0)), (.076, .040, .030), M['coraza'], 'tela1a')

    # Piernas
    rodilla = lambda p: {'pierna.L': 1 - suave(.44, .53, p.z), 'muslo.L': suave(.44, .53, p.z)}
    P.pierna(c, 'calzas', [(.43, .058), (.47, .064), (.51, .067), (.57, .071), (.66, .077), (.76, .084), (.86, .089), (.95, .080)], tunica, rodilla, 14, onda=.006)
    P.pierna(c, 'caña', [(.075, .044), (.10, .042), (.13, .0415), (.18, .044), (.25, .052), (.32, .058), (.39, .060), (.44, .060)], cuero, 'pierna.L', 14, onda=.0018)
    P.pierna(c, 'vuelta', [(.375, .064), (.372, .070), (.385, .073), (.43, .075), (.468, .079), (.472, .074), (.46, .064)], M['coraza'], 'pierna.L', 14)
    for z, r in ((.16, .047), (.235, .054), (.31, .061)):
        P.pierna(c, 'correa.b', [(z - .010, r - .002), (z - .008, r + .003), (z + .008, r + .004), (z + .010, r - .001)], M['coraza'], 'pierna.L', 14)
    for lado in (-1, 1):
        for z0, z1 in ((.155, .235), (.235, .312), (.312, .375)):
            pts = []
            for i in range(7):
                z, g = mezcla(z0, z1, i / 6), lado * mezcla(-1.1, 1.1, i / 6)
                t, r_ = (z - P.TOBILLO.z) / (P.RODILLA.z - P.TOBILLO.z), tramos(z, [(.13, .0415), (.18, .044), (.25, .052), (.32, .058), (.39, .060)]) + .003
                pts.append(P.TOBILLO.lerp(P.RODILLA, t) + Vector((math.sin(g) * r_, -math.cos(g) * r_ * 1.06, 0)))
            c.tubo('cruz', pts, .0036, M['coraza'], 'pierna.L', 4, espejo=True)
    P.bota(c, cuero, cuero)

    # Capa larga, esclavina rasgada y capucha
    manto = P.paño(c, 'capa', [(1.47, .150, .105, .02), (1.41, .232, .140, .022), (1.24, .255, .180, .035), (1.02, .275, .215, .045), (.74, .305, .260, .06), (.36, .345, .325, .085)], .90, TAU - .90, capa, P.peso_ropa, 48, 10, flecos=90, hilacha=.045, roto=.40, semilla=2, ondas=9, onda=.070, viento=(-.03, .05), recto=.35)
    P.paño(c, 'capa2', [(1.43, .225, .135, .024), (1.24, .262, .188, .037), (1.02, .285, .226, .048), (.70, .318, .275, .066)], 1.15, TAU - 1.10, capa, P.peso_ropa, 40, 7, flecos=80, hilacha=.04, roto=.44, semilla=7, ondas=9, onda=.066, saca=.010, viento=(-.03, .04), recto=.3)
    for g0, g1, sem in ((-1.50, -.98, 3), (.98, 1.50, 5)):  # jirones que asoman bajo la esclavina
        P.paño(c, 'jiron', [(1.36, .262, .176, .014), (1.20, .288, .206, .022), (1.02, .300, .226, .030)], g0, g1, capa, P.peso_ropa, 10, 5, flecos=20, hilacha=.04, roto=.45, semilla=sem, ondas=9, onda=.022, recto=.2)
    escl = P.paño(c, 'esclavina', [(1.545, .078, .084, .010), (1.505, .126, .112, .012), (1.465, .200, .140, .010), (1.42, .243, .166, .006), (1.35, .276, .190, .004), (1.27, .300, .206, .004), (1.215, .312, .214, .004)], -.42, TAU - .30, capa, P.peso_torso, 52, 10, flecos=130, hilacha=.022, diente=-1.0, roto=.20, semilla=9, ondas=6, onda=.013, recto=.35)
    # Su marca al frente y tres trazos de viento hacia cada hombro
    frente = vista((.022, 0, 1.362))
    c.calco('marca', escl, simbolo('ballestera', .176), M['bordado'], **frente)
    viento = [[(.040, -.074), (.092, -.060), (.144, -.040), (.190, -.042), (.236, -.082)], [(.058, -.052), (.102, -.022), (.152, .003), (.192, -.008), (.228, -.052)], [(.076, -.034), (.114, .008), (.156, .030), (.196, .012)]]
    for t in viento:
        c.calco('viento', escl, linea(t, .0062, 6, .25), M['bordado'], **frente)
        c.calco('viento', escl, linea([(-x - .062, y) for x, y in t], .0062, 6, .25), M['bordado'], **frente)
    # Y dos más en cada orilla de la capa
    for lado in (-1, 1):
        borde = lado * .90 * .22 + (TAU * .22 if lado < 0 else 0) + 2 * .31
        for t in ([(.020, .50), (.026, .43), (.060, .35), (.082, .28)], [(.046, .53), (.054, .46), (.086, .39), (.104, .33)]):
            c.calco('viento', manto, linea([(lado * (x + .045), y - .06) for x, y in t], .0064, 6, .25), M['bordado'], plano=lambda p, l, b=borde: (l[0] - b, l[1]))
    P.bufanda(c, 'cuello.capa', [(1.515, .082, .026, .012, .012, .4), (1.488, .104, .028, .010, .016, 2.6)], capa)
    P.capucha(c, 'capucha', [(1.800, .006, .006, .050, 0), (1.796, .024, .034, .040, 0), (1.782, .048, .066, .026, 0), (1.762, .070, .096, .014, 0), (1.742, .085, .118, .010, .24), (1.712, .096, .128, .014, .62), (1.665, .102, .128, .022, .88), (1.605, .100, .124, .028, 1.00), (1.55, .099, .116, .026, .96), (1.495, .116, .114, .018, .80)], capa, lambda p: {'cabeza': suave(1.50, 1.58, p.z), 'pecho': 1 - suave(1.50, 1.58, p.z)}, 28, pico=((0, .115, 1.74), (.020, .118, .018), .052), cae=.30)

    # Carcaj: cuatro estuches en fila sobre la cadera derecha, con un diapasón en cada uno
    q0, l_, e = Vector((-.215, -.232, .800)), Vector((.80, -.60, 0)).normalized(), Vector((.05, .05, 1)).normalized()
    n_ = l_.cross(e).normalized()
    for k in range(4):
        q = q0 + l_ * (k - 1.5) * .043 + e * (.006 * (k % 2))
        c.torno('carcaj', [(.001, 0), (.0205, .001), (.0225, .006), (.0225, .150), (.0245, .152), (.0245, .172), (.0215, .173), (.018, .168), (.001, .150)], q, e, cuero, 'tela7a', 10)
        c.torno('anillo.c', [(.0225, .018), (.0245, .020), (.0245, .032), (.0225, .034)], q, e, M['coraza'], 'tela7a', 10)
        tenedor(c, 'virote.c', q + e * .12, e + l_ * .03 * (k - 1.5), l_, M['oro'], 'tela7a', largo=.085 + .010 * (k % 2), alto=.072, r=.0044)
    for h in (.060, .125):
        c.caja('fleje', q0 + e * h - n_ * .0 + Vector((0, 0, 0)), (l_, e, n_), (.180, .014, .050), M['coraza'], 'tela7a')
    c.caja('trabilla', q0 + e * .185 + Vector((.02, .045, 0)), (l_, e, n_), (.040, .090, .008), cuero, 'tela7a')

    # Ballesta
    A = ARMA

    def cureña(u, i):
        y, w, h, z = [(.300, .010, .020, -.012), (.292, .017, .031, -.012), (.20, .017, .027, -.006), (.08, .019, .024, 0), (-.10, .020, .023, 0), (-.26, .018, .021, 0), (-.292, .013, .015, 0)][i]
        g = u * TAU
        q = (abs(math.cos(g)) ** 4 + abs(math.sin(g)) ** 4) ** (-1 / 4)
        return A + Vector((math.cos(g) * q * w, y, z + math.sin(g) * q * h)), (g * .02, y)
    c.superficie('cureña', cureña, rango(0, 1, 12), list(range(7)), M['madera'], 'arma', cu=True, angulo=40)
    c.caja('riel', A + Vector((0, -.09, .024)), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.018, .36, .008), hierro, 'arma')
    c.caja('gatillo', A + Vector((0, .06, -.034)), ((1, 0, 0), (0, 1, .25), (0, -.25, 1)), (.008, .11, .008), hierro, 'arma')
    c.torno('nuez', [(.001, -.012), (.013, -.012), (.013, .012), (.001, .012)], A + Vector((0, .045, .026)), (1, 0, 0), hierro, 'arma', 10)
    pala = lambda x: A + Vector((x, -.262 + .115 * (abs(x) / .33) ** 1.8, .002 + .014 * (abs(x) / .33) ** 2))
    xs = rango(-.33, .33, 20)

    def tabla(u, i):
        x = xs[i]
        k = abs(x) / .33
        g, al, gr = u * TAU, mezcla(.030, .0095, k ** 1.5) * (1 + .22 * math.exp(-((k - .30) / .16) ** 2)), mezcla(.0115, .0065, k)
        q = (abs(math.cos(g)) ** 4 + abs(math.sin(g)) ** 4) ** (-1 / 4)
        d = (pala(x + .004) - pala(x - .004)).normalized()
        return pala(x) + Vector((d.y, -d.x, 0)) * math.cos(g) * q * gr + Vector((0, 0, 1)) * math.sin(g) * q * al, (g * .02, x)
    arco = c.superficie('pala', tabla, rango(0, 1, 12), list(range(21)), M['madera'], 'arma', cu=True, angulo=40)
    c.calco('marca.arco', arco, simbolo('ballestera', .056, curva=5), M['bordado'], saca=.0012, **vista(A + Vector((-.128, -.26, .004)), (-.12, -1, 0)))
    c.caja('testera', A + Vector((0, -.276, .002)), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.052, .046, .062), hierro, 'arma', angulo=30)
    for s in (-1, 1):
        c.torno('puntera', [(.001, -.020), (.0145, -.018), (.0165, 0), (.0145, .016), (.001, .019)], pala(s * .322), (s, .6, 0), hierro, 'arma', 8)
        c.torno('atadura', [(.036, -.009), (.039, -.007), (.039, .007), (.036, .009)], pala(s * .046), (1, 0, 0), cuero, 'arma', 10)
    c.tubo('cuerda', [pala(-.322), A + Vector((0, .036, .032)), pala(.322)], .0034, M['pergamino'], 'arma', 5)
    c.tubo('estribo', [A + Vector(v) for v in ((.017, -.27, 0), (.022, -.31, 0), (.040, -.372, 0), (.032, -.384, 0), (-.032, -.384, 0), (-.040, -.372, 0), (-.022, -.31, 0), (-.017, -.27, 0))], .0052, hierro, 'arma', 6)
    tenedor(c, 'virote', A + Vector((0, .030, .036)), (0, -1, 0), (1, 0, 0), M['oro'], 'virote', largo=.30, alto=.075, r=.0042)


# ---------- posturas ----------
def sujeta(p, M):
    """La ballesta va anclada al pecho; las manos van a donde está la ballesta, salvo que alguna quede libre."""
    pos, fr, ar = M['pecho'] @ Vector(p['arma']), Vector(p['frente']).normalized(), Vector(p['arriba'])
    ar = (ar - fr * ar.dot(fr)).normalized()
    R = Matrix(((-fr).cross(ar), -fr, ar)).transposed().to_4x4()
    A = Matrix.Translation(pos) @ R @ Matrix.Translation(-ARMA)
    M['arma'] = A
    lejos, tam = p.get('virote', (0, 1))
    M['virote'] = A @ Matrix.Translation(VIROTE + Vector((0, -lejos, 0))) @ Matrix.Scale(max(tam, .001), 4) @ Matrix.Translation(-VIROTE)
    r3 = A.to_3x3()
    manos = {'R': P.en_mano('R', A @ (ARMA + Vector((-.004, .135, -.008))), r3 @ Vector((-.10, -.80, .45)), r3 @ Vector((.40, -.55, -.75))),
            'L': P.en_mano('L', A @ (ARMA + Vector((.004, -.150, -.020))), r3 @ Vector((.10, -1, .05)), r3 @ Vector((-1, -.15, .25)))}
    for l in 'LR':
        libre = p.get('libre_' + l, 0)
        if libre > .001:
            mano, dedos, palma = p['mano_' + l]
            c3 = M['pecho'].to_3x3()
            d, q = c3 @ Vector(dedos).normalized(), c3 @ Vector(palma).normalized()
            manos[l] = manos[l].lerp(P.en_mano(l, M['pecho'] @ Vector(mano), d.cross(q) if l == 'R' else q.cross(d), d), libre)
    return manos


P.sujeta = sujeta
REPOSO = dict(cadera=(.012, 0, -.022), yaw=8, torso=6, inclina=4, ladea=-1.5, cabeza=16, mira=2, ladeo=0, respira=0, pie_i=((.155, -.115, .087), 0.0, 14.0), pie_d=((-.150, .130, .087), 0.0, 24.0),
              arma=(-.005, -.285, 1.085), frente=(.62, -.55, -.40), arriba=(.20, -.25, .95), codo_L=(.75, .35, -.55), codo_R=(-.80, .50, -.35), virote=(0.0, 1.0))


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=16 + 9 * math.sin(k * TAU + .6), mira=2 + 1.5 * s2, viento=1.3)
    q['cadera'] = (.012 + .006 * s2, 0, -.022 + .003 * s)
    q['arma'] = (-.005, -.285, 1.085 + .005 * s)
    return q


LARGO = .66


def caminar(k):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(REPOSO, t=k, cadera=(.014 * co, -.02, -.040 + .018 * math.cos(2 * a + .6)), yaw=6 * co, torso=-9 * co, inclina=9, ladea=2.4 * s, cabeza=4 * co, mira=-6, pie_i=P.paso(k, 1, LARGO), pie_d=P.paso(k + .5, -1, LARGO),
                arma=(-.005 + .012 * co, -.285, 1.090 + .010 * math.cos(2 * a)), frente=(.66, -.52, -.34 + .04 * s), viento=1.6, arrastre=16)


APUNTA = dict(cadera=(0, -.02, -.055), yaw=-20, torso=-14, inclina=5, cabeza=30, mira=3, ladeo=9, arma=(-.115, -.400, 1.445), frente=(.0, -1, .0), arriba=(0, 0, 1), codo_L=(.35, .1, -.95), codo_R=(-.95, .25, -.25))


def golpe(k):
    q = claves([(0, {}), (.45, APUNTA), (.70, APUNTA), (.76, dict(APUNTA, arma=(-.120, -.345, 1.460), frente=(0, -1, .13), inclina=1, torso=-17)), (.98, dict(APUNTA, frente=(0, -1, .02))), (1.15, APUNTA), (1.7, {})], k, 1.7, REPOSO, {2: lambda t: 1 - (1 - t) ** 2})
    s = k * 1.7
    # El virote sale disparado y uno nuevo aparece al bajar el arma
    q['virote'] = (0.0, 1.0) if s < .70 else ((s - .70) * 14, 1.0 if s < .98 else 0.0) if s < 1.02 else (0.0, suave(1.35, 1.6, s))
    q.update(t=k, viento=1.2)
    return q


ANIMACIONES = {'reposo': (reposo, 4.0), 'caminar': (caminar, 1.0), 'golpe': (golpe, 1.7), **habilidades(P, REPOSO)}

if __name__ == '__main__':
    exportar('ballestera', materiales, construir, P.huesos(), P.pose, ANIMACIONES, LARGO * 2, crecen=('virote',))
