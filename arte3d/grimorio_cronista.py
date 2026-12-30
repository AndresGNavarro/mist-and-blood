"""Encuadernación, sellos de lacre, campanas y aros calados del Cronista."""
import math
from mathutils import Vector
from comun import TAU, linea, rango, rombo, simbolo, vista

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
LIBRO, AROS = Vector((0, -.50, 1.15)), Vector((-.55, -.35, 1.55))
ENGANCHE = LIBRO + Vector((-.119, -.047, -.020))


def campana(c, M, p, peso, k=1):
    def metal(nombre, perfil, mat):
        c.torno(nombre, [(r * .001 * k, -z * .001 * k) for r, z in perfil], p, Z, M[mat], peso, 16, angulo=48)
    metal('campana', [(1, 0), (7, 1), (11, 5), (12, 12), (13, 22), (16, 32), (21, 38), (21, 41), (18, 41), (10, 26), (2, 21)], 'laton')
    metal('pie de campana', [(16, 31), (18, 32), (18, 34), (17, 35)], 'hilo_oro')
    metal('corona', [(11, 8), (13, 9), (13, 11), (11, 12)], 'hilo_oro')
    metal('badajo', [(2, 23), (2, 41), (5, 44), (4, 49), (.2, 51)], 'laton')
    c.tubo('anilla', [p + (Z * (.005 + .006 * math.cos(a)) + X * (.006 * math.sin(a))) * k for a in rango(0, TAU, 10)], .0018 * k, M['hilo_oro'], peso, 5, angulo=80)


def sello(c, M, p, n, peso, r, largo, ancho):
    """Roseta hundida en cera roja. Las dos colas tienen cortes y largos distintos."""
    n = Vector(n).normalized()
    x = Z.cross(n).normalized()
    y = n.cross(x)
    centro = p + n * .006
    c.torno('montura del sello', [(r * .74, -.006), (r * 1.07, -.003), (r * 1.10, .001), (r, .005), (r * .87, .005)],
            centro, n, M['laton'], peso, 22)
    c.torno('lacre', [(.0001, .005), (r * .65, .005), (r * .75, .008), (r * .90, .009), (r, .005), (r, 0), (.001, -.002)],
            centro, n, M['lacre'], peso, 22)
    rosa = [centro + n * .0055 + (x * math.cos(t) + y * math.sin(t)) * (r * (.38 + .14 * math.cos(6 * t))) for t in rango(0, TAU, 36)]
    c.tubo('impronta', rosa, r * .055, M['hilo_oro'], peso, 4, angulo=95)
    c.remaches('centro', [(centro + n * .005, n)], M['hilo_oro'], peso, r * .12)
    for lado in (-1, 1):
        def cinta(u, t):
            h = .009 + t * largo * (.93 + lado * .07) - (.013 * (1 + math.sin(u * 23 + lado)) if t == 1 else 0)
            a = ancho * (lado * (.236 + .09 * t) + u * .52) + .003 * math.sin(6 * t)
            b = .003 + (.018 if peso == 'pecho' else .010) * t + .0025 * math.sin(t * 8 + u * 4)
            return p + a * x + n * b - Z * h, (a, h)
        c.superficie('pergamino', cinta, rango(-.5, .5, 7), rango(0, 1, 8), M['pergamino'], peso, mira=None, invertir=True)


def eslabon(c, M, centro, eje, lado, peso):
    pts = [centro + eje * (.014 * math.cos(a)) + lado * (.0075 * math.sin(a)) for a in rango(0, TAU, 10)]
    c.tubo('eslabón', pts, .00275, M['laton'], peso, 5, angulo=80)


def libro(c, M):
    p, piel, oro = LIBRO, M['pasta'], M['hilo_oro']
    # El papel queda en retranqueo entre dos tapas con el canto vuelto.
    c.caja('cuerpo del libro', p, (X, Y, Z), (.189, .054, .264), M['pergamino'], 'libro')
    for i in range(7):
        c.caja('cuadernillo', p + Y * ((i - 3) * .008), (X, Y, Z), (.191 + .001 * math.sin(i * 3), .006, .266 + .0014 * math.cos(i)), M['pergamino'], 'libro')
    for lado in (-1, 1):
        q = p + Y * (.033 * lado)
        tapa = c.caja('cubierta', q, (X, Y, Z), (.202, .011, .284), piel, 'libro')
        frente = vista(q, frente=Y * lado)
        guarda = []
        for d, ancho in ((.008, .0028), (.014, .0014)):
            x, z = .101 - d, .142 - d
            guarda += linea([(-x, z), (x, z), (x, -z), (-x, -z), (-x, z)], ancho)
        for i in (-1, 1):
            for j in (-1, 1):
                guarda += rombo(i * .076, j * .116, .0038)
                guarda += linea([(i * a, j * b) for a, b in ((.087, .085), (.078, .102), (.061, .115), (.033, .128))], .0023, 4, .4)
        c.calco('rueda dorada', tapa, guarda, oro, saca=.0012, **frente)
        c.calco('hierro del Cronista', tapa, simbolo('cronista', .099, (.007 * -lado, .055)), M['bordado'], saca=.0016, **frente)
        # Cantoneras en L, clavadas en ambos lados, y pliegue de la bisagra.
        for j in (-1, 1):
            x = j * .096
            for k in (-1, 1):
                z = .136 * k
                c.caja('esquinera', q + Vector((x, lado * .003, z - k * .011)), (X, Y, Z), (.014, .012, .036), M['laton'], 'libro')
                c.caja('esquinera', q + Vector((x - .016 * j, lado * .003, z)), (X, Y, Z), (.020, .012, .014), M['laton'], 'libro')
                c.remaches('clavo', [(q + Vector((x, lado * .009, z)), Y * lado)], oro, 'libro', .0045)
        c.tubo('bisagra', [q + Vector((-.079, lado * .005, z)) for z in (-.139, .139)], .0035, piel, 'libro', 8)
    def arco(z, a, d=0):
        return p + Vector((-.094 - (.023 + d) * math.cos(a), (.039 + d) * math.sin(a), z))
    vuelta = rango(-math.pi / 2, math.pi / 2, 12)
    c.superficie('lomo', lambda a, z: (arco(z, a), (.04 * a, z)), vuelta, [-.142, .142], piel, 'libro', mira=None, invertir=True)
    for z in (-.134, -.097, -.050, .023, .084, .134):
        c.tubo('nervio', [arco(z, a) for a in vuelta], .0056, piel, 'libro', 8, angulo=75)
        for h in (-.005, .005):
            c.tubo('dorado', [arco(z + h, a, .003) for a in vuelta], .00165, oro, 'libro', 5, angulo=80)

    # Los eslabones recorren toda la encuadernación. Repartirlos por longitud mantiene el paso en las esquinas.
    lazo = [Vector((x, y, .088 * x - .008 + .006 * math.cos(x * 19))) for x, y in
            ((-.119, -.047), (-.080, -.049), (0, -.050), (.092, -.049), (.110, -.041), (.113, -.022),
             (.113, .028), (.104, .046), (.084, .048), (-.090, .048), (-.116, .038), (-.128, .010), (-.127, -.018), (-.119, -.047))]
    largos = [(b - a).length for a, b in zip(lazo, lazo[1:])]
    for i in range(30):
        s = i * sum(largos) / 30
        j = 0
        while s > largos[j]:
            s -= largos[j]
            j += 1
        a, b = lazo[j:j + 2]
        d = (b - a).normalized()
        eslabon(c, M, p + a.lerp(b, s / largos[j]), d, Z if i % 2 else d.cross(Z).normalized(), 'libro')
    sello(c, M, p + Vector((.052, -.047, -.040)), -Y, 'libro', .020, .170, .031)
    for i in range(20):
        eslabon(c, M, ENGANCHE - Z * (.014 + .020 * i), Z, X if i % 2 else Y, 'cadena')
    campana(c, M, ENGANCHE - Z * .420, 'cadena', 1.08)


def aros(c, M):
    """Doble filo de luz sobre bandas abiertas de oro. Los signos están dentro de la banda."""
    for i, (radio, inicio) in enumerate(((.124, .5), (.164, 2.4), (.092, 4.0))):
        peso = f'aro{i}'
        def pos(a, h, d=0):
            return AROS + Vector((math.cos(a) * (radio + d), math.sin(a) * (radio + d), h))
        angulos = rango(inicio, inicio + TAU - .52, 56)
        c.superficie('laminilla', lambda a, h: (pos(a, h), (a * radio, h)), angulos, [-.0068, .0068], M['laton'], peso, mira=None)
        for h in (-.0067, .0067):
            c.tubo('filo incandescente', [pos(a, h) for a in angulos], .00165, M['luz'], peso, 4, angulo=94)
        for lado in (0, -1):
            a = angulos[lado]
            d = .013 / radio * (1 if lado else -1)
            c.tubo('punta', [pos(a, -.006), pos(a + d, 0), pos(a, .006)], .0022, M['luz'], peso, 5)
        # Puntos, horquillas y rombos, visibles por las dos caras del aro.
        n = round(radio * 245)
        glifos = [[(-1, .9), (0, -.8), (1, .9)], [(-.8, 0), (0, 1), (.8, 0), (0, -1), (-.8, 0)],
                  [(-1, -.9), (-.5, .9), (.5, -.9), (1, .9)], [(0, -.95), (0, .95)]]
        for j in range(n):
            a = inicio + (j + .5) * (TAU - .52) / n
            pts = [pos(a + u * .004 / radio, h * .0045) for u, h in glifos[(j + i) % 4]]
            c.tubo('runa', pts, .00125, M['luz'], peso, 4, angulo=96)
