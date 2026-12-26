"""El Cronista: túnica índigo con su marca bordada, tres estolas, libro encadenado y aros de luz al recitar. Uso: npm run heroe -- cronista"""
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales as m  # noqa: E402
from comun import TAU, linea, mezcla, rango, rombo, simbolo, suave, vista, volteado  # noqa: E402
from habilidades_cronista import habilidades  # noqa: E402
from persona import Persona, claves  # noqa: E402
from taller import exportar  # noqa: E402

P = Persona(hombro=.182, cadera=.098, mandibula=1.12, barba=.020, craneo=.72)
LIBRO, AROS = Vector((0, -.50, 1.15)), Vector((-.55, -.35, 1.55))
P.extras = [('libro', LIBRO, LIBRO + Vector((0, 0, .1)), None)] + [(f'aro{i}', AROS, AROS + Vector((0, 0, .1)), None) for i in range(3)]
MARCAS = {(.031, 0): (87, 52.9), (-.031, 0): (48.6, 55.7), (0, -.040, 0): (53.4, 64.3), (0, -.052, 0): (57, 72.9), (0, -.068, 0): (51.4, 88.6), (.025, -.067): (70, 91.4), (0, -.107, 0): (36, 133),
          (.074, -.020, 1.5): (126, 99), (0, .1185, 0): (88.6, 21), (0, .019, 0): (67, 40), (.06, -.07, 1.3): (110, 116), (.05, .04, 2.1): (144, 62)}
LADO_FOTO = .75


def materiales():
    M = m.Muestrario()
    m.herrajes(M)
    oro = ((.018, .013, .012), (.23, .148, .058))
    m.rostro(M, 'cara_cronista.png', nuca=((.098, .053, .035), (.164, .091, .060)), tono=.92)
    m.liso(M, 'piel', (.080, .044, .029), (.152, .085, .056), .5, alto=.001)
    m.tela(M, 'tunica', (.017, .014, .018), (.050, .042, .053), (.098, .085, .100), lodo=.6)
    m.tela(M, 'tunica_b', (.017, .014, .018), (.050, .042, .053), (.098, .085, .100), lodo=.6, ribete=oro)
    m.tela(M, 'abrigo', (.013, .011, .015), (.040, .034, .046), (.085, .074, .090), lodo=.6, ribete=oro)
    m.tela(M, 'paño', (.020, .016, .021), (.057, .047, .060), (.108, .094, .110), lodo=.3)
    m.tela(M, 'estola', (.012, .010, .012), (.033, .027, .035), (.074, .062, .076), lodo=.3)
    m.cuero(M, 'pasta', (.028, .017, .011), (.080, .048, .029), (.22, .145, .09))
    m.luz(M, (1.0, .56, .15), 1.7)
    return M, M.mats


def campanita(c, M, p, peso, k=1.0):
    p = Vector(p)
    c.torno('campanita', [(.001, 0), (.006 * k, -.001), (.010 * k, -.008 * k), (.012 * k, -.022 * k), (.018 * k, -.038 * k), (.020 * k, -.042 * k), (.016 * k, -.042 * k), (.001, -.030 * k)], p, (0, 0, 1), M['laton'], peso, 12)
    c.torno('badajo', [(.001, -.052 * k), (.005 * k, -.048 * k), (.001, -.042 * k)], p, (0, 0, 1), M['laton'], peso, 6)
    c.tubo('anilla', [p + Vector((math.sin(a) * .006, 0, .005 + math.cos(a) * .006)) for a in rango(0, TAU, 8)], .0018, M['laton'], peso, 5)


def construir(c, M):
    tunica, abrigo, pano, cuero, laton = M['tunica'], M['abrigo'], M['paño'], M['cuero'], M['laton']
    P.cabeza(c, M, MARCAS, detras=True, reflejar=1, orejas=True)
    todo = (-math.pi, math.pi)
    # Túnica larga y tres capas rasgadas con ribete
    P.anillo(c, 'cuerpo', [(1.02, .162, .126, 0), (1.12, .160, .126, 0), (1.22, .172, .136, -.002), (1.32, .182, .136, 0), (1.41, .178, .114, .006), (1.455, .125, .092, .010), (1.475, .080, .076, .012)], tunica, P.peso_torso, 26, pliegue=.006)
    P.paño(c, 'tunica', [(1.06, .160, .124, 0), (.80, .198, .168, 0), (.45, .245, .222, .004), (.050, .290, .272, .015)], *todo, tunica, P.peso_ropa, 46, 9, roto=.05, semilla=3, ondas=12, onda=.040, alza=.06)
    P.paño(c, 'capa.a', [(1.07, .168, .132, 0), (.80, .212, .184, 0), (.50, .258, .240, .008), (.20, .290, .278, .015)], *todo, M['tunica_b'], P.peso_ropa, 44, 8, roto=.10, caida=.34, semilla=5, ondas=11, onda=.042, saca=.004, recto=.3, alza=.10)
    P.paño(c, 'abrigo', [(1.475, .140, .102, .012), (1.42, .214, .138, .010), (1.28, .226, .162, .006), (1.05, .226, .180, .006), (.70, .270, .232, .012), (.20, .335, .312, .035)], .50, TAU - .50, abrigo, P.peso_ropa, 42, 11, roto=.07, caida=.22, semilla=8, ondas=9, onda=.052, recto=.45, viento=(-.02, .03))
    P.paño(c, 'capa.b', [(1.40, .215, .145, .010), (1.20, .238, .180, .010), (.95, .252, .212, .012), (.62, .292, .262, .025)], 1.12, TAU - .72, abrigo, P.peso_ropa, 36, 8, roto=.10, caida=.42, semilla=12, ondas=8, onda=.042, saca=.016, recto=.3)
    # Peto con su marca; de ella bajan los trazos del relato
    oro = M['bordado']
    peto = P.estandarte(c, 'peto', [(1.43, .205, .150, .008), (1.28, .205, .160, .002), (1.06, .200, .168, 0), (.80, .240, .222, 0), (.60, .270, .260, .004)], 0, .25, .66, tunica, P.peso_ropa, 18, 12, roto=.10, semilla=4, saca=.004, sesgo=.16, flecos=34, hilacha=.022)
    frente = vista((0, 0, 1.275))
    c.calco('marca', peto, simbolo('cronista', .165), oro, **frente)
    c.calco('trazo', peto, linea([(0, -.094), (0, -.325)], .0042) + rombo(0, -.205, .0055, 2.2) + rombo(0, -.284, .0040) + rombo(0, -.328, .0045, 1.6), oro, **frente)
    for t in ([(-.106, -.022), (-.099, -.058), (-.050, -.086), (-.020, -.125), (-.011, -.168)], [(-.068, -.021), (-.057, -.058), (-.027, -.086), (-.012, -.119)], [(-.090, -.116), (-.072, -.102), (-.044, -.114), (-.022, -.142), (-.011, -.185)], [(-.054, -.160), (-.027, -.181), (-.011, -.220), (-.009, -.262)]):
        g = linea(t, .0040, 5, .5) + rombo(*t[0], .0042)
        c.calco('trazo', peto, g, oro, **frente)
        c.calco('trazo', peto, volteado(g), oro, **frente)
    # Tres estolas con doble filete, un trazo al centro y una flor en la punta
    cae = [(1.44, .196, .136, .010), (1.36, .240, .172, .008), (1.28, .246, .188, .004), (1.05, .264, .222, .004), (.70, .318, .296, .008), (.40, .344, .330, .018), (.10, .370, .360, .03)]
    for g, largo, sesgo, sem in ((-.98, 1.08, -.05, 2), (-.42, 1.06, .05, 5), (.66, 1.12, -.05, 8)):
        an = .078
        e = P.estandarte(c, 'estola', cae, g, an, largo, M['estola'], P.peso_ropa, 22, 5, roto=0, semilla=sem, onda=.004, sesgo=sesgo, flecos=0, grosor=.004)
        fin = lambda u: -largo * (1 - abs(sesgo) * (.5 - u * (1 if sesgo > 0 else -1)))
        for d in (.0045, .0105):
            x = an / 2 - d
            c.calco('filete', e, linea([(-x, -.02), (-x, fin(-.5) + d * 1.5), (x, fin(.5) + d * 1.5), (x, -.02)], .0026 if d < .006 else .0018), oro)
        y = max(fin(-.5), fin(.5)) + .035
        flor = linea([(0, y), (0, y + .062)], .0026) + rombo(0, y + .066, .0036, 1.7) + rombo(0, y - .003, .0036)
        for q in ([(0, y + .012), (.011, y + .024), (.015, y + .042), (.022, y + .038)], [(0, y + .008), (.013, y + .012), (.021, y + .022)]):
            f = linea(q, .0026, 4, .4)
            flor += f + volteado(f)
        flor += linea([(0, y + .075), (0, y + .13), (.013, y + .19), (.017, y + .235), (-.004, y + .29), (-.013, y + .335), (0, y + .39), (0, y + .62)], .0026, 5) + rombo(0, y + .62, .0040, 1.7) + rombo(0, y + .13, .0034, 1.7)
        c.calco('flor', e, flor, oro)
        if g < -.9:
            b = P.sobre_tela(-.5, 1)[0] + Vector((.008, 0, -.030))
            c.tubo('cordel', [b + Vector((0, 0, .045)), b + Vector((0, 0, .008))], .002, cuero, P.peso_ropa, 5)
            campanita(c, M, b, P.peso_ropa, 1.3)
    # Esclavina, sello y embozo
    P.paño(c, 'esclavina', [(1.488, .100, .092, .010), (1.468, .165, .124, .010), (1.43, .234, .160, .010), (1.365, .268, .190, .008)], -math.pi, math.pi, M['tunica_b'], P.peso_torso, 46, 7, diente=-1.0, roto=.05, semilla=6, ondas=7, onda=.012, recto=.7)
    P.sello(c, M, *P.en_tela(-.42, .72, .005), 'pecho', r=.025, largo=.16, ancho=.040)
    P.bufanda(c, 'embozo', [(1.487, .092, .025, .012, .012, .3), (1.466, .114, .031, .010, .018, 2.4), (1.438, .143, .028, .004, .020, 5.2)], pano)
    # Mangas anchas y manos
    P.manga(c, 'manga', [(-.050, .010, 0), (-.038, .042, 0), (-.012, .066, 0), (.03, .078, 0), (.12, .080, .005), (.22, .084, .02), (.31, .096, .05), (.39, .110, .10), (.455, .120, .15)], abrigo, 20, roto=.030, onda=.008, pesos=P.peso_manga)
    P.manga(c, 'forro', [(.30, .050, 0), (.38, .050, .01), (.45, .048, .02), (.492, .046, .02)], pano, 14, onda=.004)
    P.manga(c, 'muñeca', [(.40, .031, 0), (.46, .028, 0), (.52, .024, 0)], M['piel'], 10, onda=0)
    P.mano(c, M['piel'], 'L', abierta=True, k=.95)
    P.mano(c, M['piel'], 'R', abierta=True, k=.95)
    # Botas
    P.pierna(c, 'caña', [(.075, .048), (.10, .046), (.16, .047), (.25, .056), (.36, .062), (.44, .062)], cuero, 'pierna.L', 12, onda=.002)
    P.bota(c, cuero, cuero, 1.12)

    # Libro encadenado: la tapa mira al frente
    L, X, Y, Z = LIBRO, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    an, al, gr = .205, .275, .058
    c.caja('hojas', L, (X, Y, Z), (an - .012, gr - .010, al - .016), M['pergamino'], 'libro')
    for y in (-1, 1):
        tapa = c.caja('tapa', L + Y * y * gr / 2, (X, Y, Z), (an, .009, al), M['pasta'], 'libro')
        if y < 0:  # la marca y un filete sobre la tapa del frente
            x, z = an / 2 - .012, al / 2 - .012
            de_frente = vista(L - Y * gr / 2)
            c.calco('marca.l', tapa, simbolo('cronista', .118, (-.006, .052)), M['bordado'], saca=.0012, **de_frente)
            c.calco('filete.l', tapa, linea([(x, z), (-x, z), (-x, -z), (x, -z), (x, z)], .0024), M['bordado'], saca=.0012, **de_frente)
    c.superficie('lomo', lambda u, t: (L + Vector((an / 2 - .004 + math.cos(u) * .018, math.sin(u) * (gr / 2 + .004), t)), (u * .03, t)), rango(-math.pi / 2, math.pi / 2, 8), [-al / 2, al / 2], M['pasta'], 'libro', mira=None)
    for z in (-.09, -.03, .03, .09):
        c.tubo('nervio', [L + Vector((an / 2 - .004 + math.cos(a) * .020, math.sin(a) * (gr / 2 + .006), z)) for a in rango(-math.pi / 2, math.pi / 2, 6)], .0045, cuero, 'libro', 5)
    for x in (-1, 1):
        for z in (-1, 1):
            c.caja('esquina', L + Vector((x * (an / 2 - .018), -gr / 2 - .0055, z * (al / 2 - .018))), (X + Z * .0, Y, Z), (.038, .005, .038), laton, 'libro')
    vuelta = [Vector((x, y, z)) for x, y, z in ((-.108, .034, -.052), (-.108, -.036, -.046), (-.055, -.040, -.040), (0, -.040, -.034), (.055, -.040, -.028), (.112, -.036, -.022), (.122, .0, -.018), (.108, .036, -.016))]
    n = 17
    for i in range(n):
        x = i / (n - 1) * (len(vuelta) - 1)
        j = min(int(x), len(vuelta) - 2)
        p, d = L + vuelta[j].lerp(vuelta[j + 1], x - j), (vuelta[j + 1] - vuelta[j]).normalized()
        a = Z if i % 2 else d.cross(Z).normalized()
        c.tubo('eslabon', [p + d * math.cos(t) * .0145 + a * math.sin(t) * .0085 for t in rango(0, TAU, 8)], .0030, laton, 'libro', 4)
    P.sello(c, M, L + Vector((.030, -gr / 2 - .012, -.052)), (0, -1, 0), 'libro', r=.019, largo=.150, ancho=.030)
    # La cadena sobra y cuelga, con una campanita al final
    for i in range(17):
        p, a = L + Vector((-an / 2 - .008, -gr / 2 - .004, -.058 - i * .0225)), X if i % 2 else Y
        c.tubo('eslabon', [p + Z * math.cos(t) * .0145 + a * math.sin(t) * .0080 for t in rango(0, TAU, 7)], .0028, laton, 'libro', 4)
    campanita(c, M, L + Vector((-an / 2 - .008, -gr / 2 - .004, -.058 - 17 * .0225)), 'libro', 1.0)

    # Aros de luz con runas: solo aparecen al recitar
    for i, (r_, a0) in enumerate(((.165, .5), (.190, 2.4), (.125, 4.0))):
        def aro(u, k, r_=r_, a0=a0):
            a = a0 + u * (TAU - .55)
            y, z = [(-.0025, -.008), (.0025, -.008), (.0025, .008), (-.0025, .008), (-.0025, -.008)][k]
            return AROS + Vector((math.cos(a) * (r_ + y), math.sin(a) * (r_ + y), z)), (a * r_, z)
        c.superficie('aro', aro, rango(0, 1, 44), [0, 1, 2, 3, 4], M['luz'], f'aro{i}', mira=None)
        for j in range(11):
            a = a0 + .3 + j * .52
            c.caja('runa', AROS + Vector((math.cos(a) * (r_ + .004), math.sin(a) * (r_ + .004), .014)), ((math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0), (0, 0, 1)), (.003, .005 + .006 * (j % 3 == 0), .012 + .006 * (j % 2)), M['luz'], f'aro{i}')


# ---------- posturas ----------
def sujeta(p, M):
    C = M['pecho']
    r3 = C.to_3x3()
    pos, yaw, cae, ladea = p['libro']
    L = C @ Matrix.Translation(Vector(pos)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(cae), 4, 'X') @ Matrix.Rotation(math.radians(ladea), 4, 'Y') @ Matrix.Translation(-LIBRO)
    M['libro'] = L
    l3 = L.to_3x3()
    mano, dedos, palma = p['mano']
    d, q = r3 @ Vector(dedos), r3 @ Vector(palma)
    R = P.en_mano('R', C @ Vector(mano), d.cross(q), d)
    centro = R @ Vector((-P.PUNO.x, P.PUNO.y, P.PUNO.z))
    tam, giran, lejos = p.get('aros', (0, 0, 0))
    for i, (sube, tx, ty) in enumerate(((.13, 14, 10), (-.02, -12, 16), (-.16, 9, -14))):
        t = suave(.0 + i * .15, .7 + i * .15, tam) * (1 + lejos * .9)
        M[f'aro{i}'] = Matrix.Translation(centro + Vector((0, -lejos * .5, sube * (1 - lejos)))) @ Matrix.Rotation(math.radians(tx + lejos * 60), 4, 'X') @ Matrix.Rotation(math.radians(ty), 4, 'Y') @ Matrix.Rotation(giran * (1 if i % 2 else -1) * (1 + i * .3), 4, 'Z') @ Matrix.Scale(max(t, .001), 4) @ Matrix.Translation(-AROS)
    return {'R': R, 'L': P.en_mano('L', L @ (LIBRO + Vector((.045, -.052, -.095))), l3 @ Vector((.15, 0, 1)), l3 @ Vector((-1, -.05, .15)))}


P.sujeta = sujeta
REPOSO = dict(cadera=(.008, 0, -.012), yaw=-6, torso=-4, inclina=2, ladea=1.2, cabeza=-10, mira=-5, ladeo=0, respira=0, pie_i=((.140, .070, .087), 0.0, 20.0), pie_d=((-.135, -.085, .087), 0.0, 12.0),
              libro=((.180, -.215, 1.125), 24.0, -6.0, 14.0), mano=((-.315, -.330, 1.225), (-.18, -.85, .45), (.05, .45, .90)), codo_L=(.75, .45, -.55), codo_R=(-.60, .50, -.70), aros=(0.0, 0.0, 0.0))


def reposo(k):
    s, s2 = math.sin(k * TAU), math.sin(k * TAU - .9)
    q = dict(REPOSO, t=k, respira=1.1 * s, cabeza=-10 + 7 * math.sin(k * TAU + .8), mira=-5 + 2 * s2)
    q['cadera'] = (.008 + .005 * s2, 0, -.012 + .003 * s)
    q['mano'] = ((-.315, -.330 + .006 * s2, 1.225 + .014 * s), *REPOSO['mano'][1:])
    return q


LARGO = .63


def caminar(k):
    a = k * TAU
    s, co = math.sin(a), math.cos(a)
    return dict(REPOSO, t=k, cadera=(.012 * co, -.015, -.026 + .012 * math.cos(2 * a + .6)), yaw=5 * co, torso=-8 * co, inclina=6, ladea=1.8 * s, cabeza=3 * co, mira=-3, pie_i=P.paso(k, 1, LARGO, sube=.07), pie_d=P.paso(k + .5, -1, LARGO, sube=.07),
                mano=((-.300, -.110 - .13 * co, .985 + .03 * abs(s)), (-.10, -.35 - .25 * co, -.90), (.92, -.10, -.05)), viento=1.3, arrastre=14)


ALZA = dict(yaw=-10, torso=-10, inclina=-6, cabeza=-22, mira=-17, mano=((-.330, -.215, 1.735), (-.05, -.18, .98), (.35, -.90, -.15)), codo_R=(-.95, .10, -.35))
LANZA = dict(cadera=(.010, -.070, -.050), yaw=10, torso=14, inclina=11, cabeza=-10, mira=-3, mano=((-.120, -.505, 1.445), (.05, -.25, .96), (.05, -.97, -.22)), codo_R=(-.70, .30, -.65))


def golpe(k):
    s = k * 2.2
    q = claves([(0, {}), (.55, ALZA), (1.15, ALZA), (1.36, LANZA), (1.62, LANZA), (2.2, {})], k, 2.2, REPOSO, {2: lambda t: t * t})
    q['aros'] = (suave(.25, .85, s) if s < 1.72 else 0.0, s * 5.0, suave(1.15, 1.70, s)) if s < 1.74 else (0.0, 0.0, 0.0)
    q.update(t=k, viento=1.0 + 1.6 * suave(.5, 1.2, s) * suave(2.0, 1.5, s))
    return q


ANIMACIONES = {'reposo': (reposo, 4.5), 'caminar': (caminar, 1.0), 'golpe': (golpe, 2.2), **habilidades(P, REPOSO)}
TOMAS = [('reposo', .5, 1), ('caminar', 0, 1), ('caminar', .25, 0), ('caminar', .5, 1), ('golpe', .25, 0), ('golpe', .5, 0), ('golpe', .5, 1), ('golpe', .66, 1)]

if __name__ == '__main__':
    exportar('cronista', materiales, construir, P.huesos(), P.pose, ANIMACIONES, LARGO * 2, crecen=('aro0', 'aro1', 'aro2'))
