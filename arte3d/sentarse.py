"""Sentarse: la tela que cubre los muslos se tiende sobre ellos y cae por delante de las rodillas."""
import math
from mathutils import Vector
from comun import suave
from taller import giro

BAJA = -.42  # lo que baja la cadera para quedar sobre un asiento de 40 cm


def tender(M, telas, r0=96.0, r1=-90.0):
    """Recoloca las cadenas de tela de M. telas: [(nombres de los huesos, puntos donde giran, dirección hacia afuera)], con el frente en -y."""
    for nombres, giran, n in telas:
        w = suave(.15, .80, -n.y)
        h = Vector((n.x, n.y - 1.4 * w, 0)).normalized()  # lo que cubre los muslos avanza al frente, no a los lados
        eje, antes = Vector((0, 0, -1)).cross(h), M['cadera']
        for nombre, p, grados in zip(nombres, giran, (r0 * w, r1 * w, 0)):
            antes = M[nombre] = antes @ giro(eje, grados, p)


def telas_de_persona():
    lista = []
    for i in range(8):
        n = Vector((math.sin(i * math.tau / 8), -math.cos(i * math.tau / 8), 0))
        lista.append(([f'tela{i}{c}' for c in 'abc'], [Vector((n.x * r, n.y * r * .85, z)) for r, z in ((.17, .97), (.21, .64), (.25, .31))], n))
    return lista
