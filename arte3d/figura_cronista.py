"""Fisonomía y manos del Cronista. El rostro y los dedos se construyen en milímetros."""
import math
from mathutils import Matrix, Vector
from comun import Mat, TAU, azar, mezcla, rango, suave
from esculpir import Masa
from persona import D, F, espejo
import materiales as m

OJOS = 1.639


def pigmentos(M):
    # La primera coordenada local guarda el modelado de luz de la cara, independiente del atlas.
    for nombre, sombra, claro, rug, relieve in (
        ('tez', (.022, .008, .006), (.21, .102, .065), .57, .00042),
        ('canas', (.023, .018, .020), (.54, .515, .46), .82, .0013),
    ):
        mat = Mat(nombre)
        v = mat.ejes(mat.loc)[0]
        grano = mat.ruido(mat.pos, 275 if nombre == 'canas' else 155, 4, .65)
        t = mat.mat('ADD', v, mat.mat('MULTIPLY', mat.mat('SUBTRACT', grano, .5), .85 if nombre == 'canas' else .27))
        color = mat.color(sombra, claro, t)
        M.agrega(nombre, mat, color, rug, 0, grano, relieve, bisel=0)
    m.liso(M, 'piel', (.062, .026, .018), (.161, .078, .045), .56, alto=.0007)
    m.liso(M, 'marfil', (.35, .252, .162), (.77, .626, .39), .38, alto=0)
    m.liso(M, 'azabache', (.002, .001, .002), (.014, .006, .004), .47, alto=0)
    m.liso(M, 'labio', (.050, .014, .013), (.153, .050, .041), .52, alto=.0004)


# De la mandíbula a la coronilla. Altura desde el ojo, semiancho, frente y nuca.
CORTES = [
    (-101, 6, 67, -50), (-98, 25, 81, -34), (-93, 37, 89, -13), (-86, 47, 92, 12),
    (-78, 53, 92, 24), (-71, 57, 92, 35), (-66, 59, 93, 43), (-60, 61, 93, 54),
    (-53, 63, 92, 64), (-47, 64, 91, 71), (-43, 65, 90, 76), (-40, 66, 90, 79),
    (-36, 67, 89, 83), (-32, 68, 89, 86), (-26, 70, 89, 90), (-20, 71, 89, 94),
    (-14, 71, 88, 97), (-9, 71, 88, 99), (-5, 71, 87, 100), (0, 71, 87, 101),
    (5, 71, 87, 102), (10, 72, 88, 103), (15, 73, 89, 104), (21, 74, 88, 104),
    (27, 75, 86, 103), (32, 75, 85, 102), (39, 75, 84, 100), (47, 74, 82, 97),
    (56, 72, 78, 93), (65, 68, 72, 87), (74, 62, 64, 79), (82, 54, 55, 70),
    (89, 44, 43, 59), (95, 32, 30, 46), (99, 19, 16, 31), (101, 7, 2, 16), (101.3, .3, -7, 8),
]


def punto(x, y, z):
    return Vector((x * .001, y * .001, OJOS + z * .001))


def cara(a, z):
    """Relieve y pigmento sobre una misma superficie continua, también de perfil."""
    for i, (h, *fila) in enumerate(CORTES[1:]):
        if z <= h:
            h0, *antes = CORTES[i]
            r, frente, nuca = (mezcla(u, v, (z - h0) / (h - h0)) for u, v in zip(antes, fila))
            break
    co = math.cos(a)
    x = math.sin(a) * r
    u = abs(x)
    y = (nuca - frente - (nuca + frente) * co) / 2
    def masa(cx, cz, w, h):
        return math.exp(-((u - cx) / w) ** 2 - ((z - cz) / h) ** 2)
    # Pómulos altos, sien hundida, arco de las cejas y bolsas bajo el ojo.
    f = suave(.0, .65, co)
    orbita, ceja = masa(31, 0, 19, 10), masa(28, 14 + 3 * math.sin(u / 13), 23, 7)
    mejilla, sien = masa(45, -21, 17, 13), masa(61, 5, 10, 21)
    surco = masa(20 - (z + 40) * .41, -51, 2.5, 15)
    ojeras = masa(32, -12 + (u - 30) ** 2 * .019, 16, 2.4)
    relieve = 6.6 * ceja - 8 * orbita - 4 * sien + 7 * mejilla - 3 * masa(43, -44, 16, 12)
    relieve += 3 * masa(32, -8, 16, 4) - 1.4 * ojeras - 2.1 * surco + 4 * masa(0, -56, 22, 12)
    # Puente, punta, alas, filtrum y mentón.
    relieve += 14 * masa(0, -19, 10, 26) + 16 * masa(0, -34, 12, 9) + 10 * masa(12, -37, 7, 5)
    relieve += 6 * masa(0, -42, 5, 5) - 1.7 * masa(0, -50, 3, 5) + 4 * masa(0, -85, 18, 9)
    arruga = sum(masa(17, h + 1.8 * math.cos(u * .15) + .035 * u, 27, 1.9) for h in (26, 38))
    arruga += .8 * masa(50, -.43 * (u - 44) - 5, 9, 1.7) + .65 * masa(51, 3 + .35 * (u - 44), 9, 1.9)
    relieve -= arruga * .9 + masa(6, 20, 2, 8) * 1.7
    y -= f * relieve
    tinta = .46 + .034 * math.sin(3 * a + .2) + .12 * suave(18, 82, z)
    tinta += f * (.19 * mejilla + .23 * ceja - .32 * orbita - .13 * sien - .16 * ojeras - .17 * arruga
                  - .32 * surco + .26 * masa(0, -23, 7, 24) - .29 * masa(5, -42, 16, 5) - .18 * masa(0, -60, 25, 8))
    return punto(x, y, z), (tinta, z * .001)


def rostro(c, M):
    medios = [i * .052 for i in range(22)] + rango(1.17, math.pi, 12)
    c.superficie('cráneo', cara, [-a for a in medios[:0:-1]] + medios, [r[0] for r in CORTES],
                 M['tez'], 'cabeza', cu=True, angulo=82)

    def sobre(x, z, sale=0):
        r = next(f[1] for f in CORTES if f[0] >= z)
        p = cara(math.asin(x / r), z)[0]
        return punto(x, p.y * 1000 - sale, z)

    def curva(nombre, puntos, radios, material):
        c.tubo(nombre, [sobre(*p) for p in puntos], [r * .001 for r in radios], M[material], 'cabeza', 7, espejo=True, angulo=83)

    # Los párpados se encuentran en los dos lagrimales. La mirada sube ligeramente hacia la mano.
    def ojo(u, v):
        x = 31 + u * 13.4
        h = (1 - u * u) ** .78
        z = .85 * u + .65 + h * (-3.9 + v * 9)
        return sobre(x, z, 1.6 + h * (2.4 + 1.2 * math.sin(math.pi * v))), (u, v)
    c.superficie('ojo', ojo, rango(-1, 1, 12), rango(0, 1, 5), M['marfil'], 'cabeza', espejo=True, mira='eje', angulo=80)
    for v in (0, 1):
        pts = [ojo(u, v)[0] for u in rango(-1, 1, 12)]
        c.tubo('párpado', pts, [.0007 + .00085 * math.sin(math.pi * i / 12) for i in range(13)], M['azabache' if v else 'piel'], 'cabeza', 6, espejo=True, angulo=82)
    for lado in (-1, 1):
        x = 31 - 2.2 * lado
        centro = sobre(x, 1.5, 5.65)
        centro.x *= lado
        n = Vector((.35 * lado, -1, .06)).normalized()
        c.torno('iris', [(.0052, -.002), (.0048, 0), (.0029, .0008), (.0001, .0008)], centro, n, M['azabache'], 'cabeza', 12)
        c.torno('reflejo', [(.0012, 0), (.0001, .0004)], centro + n * .001 + Vector((-.00095, 0, .00125)), n, M['marfil'], 'cabeza', 7)
    curva('ceja', [(9, 10, .6), (15, 11, 1.6), (25, 15, 2), (34, 18, 2), (43, 17, 2), (51, 12, 1.8), (55, 9, 0)],
          [.6, 2.8, 3.4, 3.3, 2.6, 1.7, .25], 'azabache')
    curva('aleta', [(4, -41, .6), (7, -40, 1.7), (11, -39, 2), (14, -39, 1.1), (16, -41, 0)], [.5, 1.9, 2.1, 1.6, .3], 'azabache')
    curva('pliegue', [(16, -6, 0), (22, -10, .4), (31, -12, .4), (39, -11, .4), (48, -5, .3)], [.1, .5, .62, .55, .1], 'labio')

    def boca(u, t):
        x, b = u * 24, 1 - u * u
        z = -65 + 3 * b + b * (t * 5.5 + 1.45 * math.sin(7 * abs(u)) * max(0, t))
        return sobre(x, z, 1 + b * (2.3 + 2.5 * math.sin(math.pi * abs(t)))), (u, t)
    c.superficie('labios', boca, rango(-1, 1, 18), rango(-1, 1, 8), M['labio'], 'cabeza', mira='eje', angulo=78)
    c.tubo('boca', [boca(u, 0)[0] + Vector((0, -.0016, 0)) for u in rango(-1, 1, 18)],
           [.00045 + .00115 * (1 - u * u) for u in rango(-1, 1, 18)], M['azabache'], 'cabeza', 6, angulo=80)
    # El pabellón tiene hélix vuelto hacia dentro, concha, lóbulo y antihélix.
    def oreja(a, i):
        r, x, luz = [(.02, 68, .08), (.33, 72, .11), (.52, 77, .42), (.68, 75, .21), (.83, 81, .58),
                     (.96, 80, .64), (1, 76, .48), (.91, 72, .30), (.46, 64, .2)][i]
        y, z = 15 * math.cos(a) * r, 26 * math.sin(a) * r
        return punto(x + .32 * y + .09 * z, 3 + y + .25 * z, z - 19), (luz, a)
    c.superficie('oreja', oreja, rango(0, TAU, 20), range(9), M['tez'], 'cabeza', cu=True, espejo=True, angulo=72)
    barba(c, M)


def barba(c, M):
    # El mentón se redondea por debajo y vuelve a la mandíbula. Mechas más claras en el centro.
    def velo(a, t):
        u = abs(a) / 1.48
        z0 = -72 + 48 * u ** 1.32 - 5 * math.exp(-((u - .32) / .2) ** 2)
        z1 = -118 + 56 * u ** 1.7
        z = mezcla(z0, z1, t)
        p = cara(a, max(z0 - 18 * t, -88))[0]
        filo = suave(.56, 1, t)
        onda = azar(a * 12, t * 4, 33) * 2.5 + math.sin(a * 38 + t * 2) * 1.2
        n = 1.6 + 11 * math.sin(t * 2.6) + onda
        x = mezcla(p.x * 1000, math.sin(a) * 59, t) + math.sin(a) * (n - 6 * filo)
        y = mezcla(p.y * 1000, -95 * math.cos(a) - 4, t) - math.cos(a) * (n - 14 * filo)
        luz = .13 + .43 * (1 - u) * suave(0, .43, t) + .14 * math.sin(t * math.pi) + onda * .067 - .20 * filo
        return punto(x, y, z - onda * t), (luz, t)
    arcos = rango(-1.48, 1.48, 54)
    c.superficie('barba', velo, arcos, rango(0, 1, 10), M['canas'], 'cabeza', mira='eje', angulo=78)
    c.superficie('bajo barba', lambda a, t: (velo(a, 1)[0].lerp(punto(0, 0, -70), t), (.11, t)), arcos, [0, .45, 1], M['canas'], 'cabeza', mira=None, invertir=True)

    def mechon(a, t):
        raiz = .14 + .59 * (.5 + .5 * math.sin(a * 74)) if abs(a) < 1.38 else .1
        u = a - math.sin(a) * t * .04 + math.sin(t * 5 + a * 25) * .012
        p, (luz, _) = velo(u, min(1, raiz + t * .42))
        n = 1.7 + math.sin(4 * t) * 1.6
        p += Vector((math.sin(u) * n, -math.cos(u) * n, -t ** 3 * 6)) * .001
        return p, luz
    # Las puntas rompen la silueta sin cascarones concéntricos.
    for j, a in enumerate(rango(-1.43, 1.43, 48)):
        def cana(u, t):
            p, luz = mechon(a + .047 * u * (1 - t * .97), t)
            return p, (luz + .11 * (1 - abs(u)) + .12 * math.sin(j * 7), t)
        c.superficie('mecha', cana, [-1, 0, 1], [0, .38, .7, 1], M['canas'], 'cabeza', mira='eje', angulo=82)

    def bigote(u, t):
        x = .1 + u * 29
        z = -49 - 16 * u ** 2 + 2 * math.sin(u * 4) - t * (8 + 4 * u)
        p = cara(math.asin(x / 62), z)[0]
        p.y -= .001 * (3 + 3 * math.sin(t * 3.14) + .6 * math.sin(42 * u))
        return p, (.09 + .28 * (1 - u) + .08 * math.sin(u * 42), t)
    c.superficie('bigote', bigote, rango(0, 1, 18), rango(0, 1, 5), M['canas'], 'cabeza', espejo=True, mira='eje', angulo=76)



def agarre(P, libro):
    """Movimiento que apoya el talón de la mano en el canto inferior, por detrás de la tapa."""
    R = P.en_mano('L', libro, (.94, -.39, 0), (-.39, -.94, -.18))
    return Matrix.Translation(libro + Vector((.059, .064, -.139)) - R @ P.MUNECA) @ R


def manos(c, M, P, libro):
    # Cada mano se funde en una sola piel para que no se corten las falanges en los nudillos.
    def piel(masa, lado, al_modelo, caras):
        v, f = masa.piel(caras)
        pts = [al_modelo(p * .001) for p in v]
        if lado == 'R':
            f = [q[::-1] for q in f]
        c.malla('mano.' + lado, pts, f, [[(v[i].x * .001, v[i].z * .001) for i in q] for q in f],
                M['piel'], 'mano.' + lado, angulo=76, mira=None)

    # Mano de la voz. X apunta al pulgar, Y hacia la palma y Z a los dedos.
    A = Masa((-74, -37, -26), (88, 78, 185), 2.45)
    A.pon(A.huevo((0, 0, 12), (28, 21, 34)))
    A.pon(A.huevo((0, 1, 50), (39, 17.5, 43)), 10)
    A.pon(A.huevo((21, 9, 39), (18, 15, 29)), 7)
    for i, (x, largo, abre, giro, r) in enumerate([
        (-28, 56, -21, .96, 7.6), (-10, 71, -12, .71, 8.5), (10, 82, 6, .46, 9.1), (29, 83, 22, .08, 8.6)
    ]):
        z = [72, 80, 84, 81][i]
        pts = [(x * .8, 0, 44), (x, .2, z)]
        for j, (fraccion, dobla) in enumerate(((.45, -.20), (.32, .30), (.23, .63))):
            a = giro + dobla
            u, v, h = pts[-1]
            pts.append((u + abre * fraccion, v + largo * fraccion * math.sin(a), h + largo * fraccion * math.cos(a)))
        A.pon(A.cordon(pts, [12, r * 1.11, r, r * .86, r * .75]), 5)
    A.pon(A.cordon([(23, 9, 26), (38, 18, 50), (54, 31, 65), (61, 45, 80), (62, 54, 91)], [15, 13, 10.6, 9, 7.8]), 7)
    d = espejo(D)
    piel(A, 'R', lambda v: espejo(P.MUNECA) + F * v.x + F.cross(d) * v.y + d * v.z, 2380)

    # Mano del libro. Aquí se esculpe ya cerrada sobre el volumen, luego se devuelve al esqueleto.
    B = Masa((-55, -69, -191), (122, 94, -60), 2.55)
    B.pon(B.cordon([(65, 74, -136), (50, 44, -149), (30, 19, -155)], [23, 23, 18]))
    B.pon(B.huevo((28, 14, -155), (39, 33, 16)), 9)
    for i in range(4):
        x = -7 + 18.5 * i
        f = abs(i - 1.7)
        pts = [(x + 10, 23, -154), (x, -6, -154), (x - 8, -31, -151), (x - 11, -42, -141), (x - 13, -44, -120 - f * 7)]
        B.pon(B.cordon(pts, [12, 10, 8.6, 8.1, 7.2]), 4)
    B.pon(B.cordon([(52, 36, -145), (77, 26, -134), (99, 12, -121), (106, -3, -102), (106, -15, -88)], [17, 14, 11, 9.5, 8]), 8)
    inversa = agarre(P, libro).inverted()
    piel(B, 'L', lambda v: inversa @ (libro + v), 1800)
