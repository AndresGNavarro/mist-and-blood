"""Arma public/titulo.svg con los trazos de la letra IM Fell: «Mist &» sobre «Blood», con la campana a la izquierda. Se corre desde la carpeta del proyecto: python arte3d/titulo/titulo.py"""
import json, re
N = json.load(open('arte3d/titulo/letras-normal.json')); I = json.load(open('arte3d/titulo/letras-italic.json'))
def mueve(d, k, dx, dy):  # escala y traslada un trazo absoluto
    def par(m): x, y = map(float, m.group(0).split(' ')); return f'{x*k+dx:.1f} {y*k+dy:.1f}'.replace('.0 ', ' ').removesuffix('.0')
    return re.sub(r'-?[\d.]+ -?[\d.]+', par, d)
logo = open('public/logo.svg', encoding='utf-8').read(); camp, gota = re.findall(r'fill="#(?:efe6d4|d8342c)" d="([^"]+)"', logo)
K1, K2 = 1.0, 1.16; X = 172; Y1, Y2 = 74, 166
mist = ''.join(mueve(d, K1, X, Y1) for d in N['a']['letras'])
y = ''.join(mueve(d, .92, X + 197, Y1) for d in I['c']['letras'])
blood = ''.join(mueve(d, K2, X + 1, Y2) for d in N['b']['letras'])
x0, x1 = X - 9, X + 287
# el tajo: una hoja larga y delgada que cruza «Blood» de abajo a la izquierda hacia arriba a la derecha
ya, yb = Y2 + 1, Y2 - 71
mx, my = (x0 + x1) / 2, (ya + yb) / 2
tajo = f'M{x0} {ya}Q{mx-30} {my+3} {x1} {yb}Q{mx+30} {my+3.2} {x0} {ya}Z'
arriba = f'M{x0-20} {Y1+6}H{x1+20}V{yb-1}L{x1} {yb}Q{mx-30} {my+3} {x0} {ya}L{x0-20} {ya+2}Z'
abajo = f'M{x0-20} {ya+2}L{x0} {ya}Q{mx+30} {my+3.2} {x1} {yb}L{x1+20} {yb-1}V{Y2+40}H{x0-20}Z'
def jiron(x, y, l, g, c): return f'M{x} {y}C{x+l*.3:.1f} {y-c} {x+l*.62:.1f} {y+c} {x+l} {y-c*.3:.1f}C{x+l*.66:.1f} {y+c+g} {x+l*.3:.1f} {y-c+g*1.5:.1f} {x} {y}Z'
niebla = jiron(X-10, Y1-26, 128, 3.4, 4) + jiron(X+38, Y1-15.5, 158, 3.8, -4) + jiron(X-6, Y1-6.5, 112, 2.6, 2.5)
k = 1.66
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -8 474 188" role="img" aria-label="Mist &amp; Blood">
<defs><path id="c" d="{mueve(camp, k, -4, 2)}"/><path id="g" d="{mueve(gota, k, -4, 2)}"/><path id="m" d="{mist}"/><path id="y" d="{y}"/><path id="s" d="{blood}"/><path id="t" d="{tajo}"/>
<mask id="n" maskUnits="userSpaceOnUse" x="-20" y="-20" width="520" height="240"><path fill="#fff" d="M-20-20H500V220H-20Z"/><path d="{niebla}"/></mask><clipPath id="a"><path d="{arriba}"/></clipPath><clipPath id="b"><path d="{abajo}"/></clipPath></defs>
<g fill="#04090d" stroke="#04090d" stroke-width="9" stroke-linejoin="round"><use href="#c"/><use href="#g"/><use href="#m"/><use href="#y"/><use href="#s"/><use href="#s" x="-5" y="2.6" clip-path="url(#b)"/><use href="#t" stroke-width="5"/></g>
<g fill="#efe6d4"><use href="#c"/><g mask="url(#n)"><use href="#m"/></g><g clip-path="url(#a)"><use href="#s"/></g><g clip-path="url(#b)"><use href="#s" x="-5" y="2.6"/></g></g>
<g fill="#d8342c"><use href="#g"/><use href="#y"/><use href="#t"/></g>
</svg>
'''
open('public/titulo.svg', 'w', encoding='utf-8', newline='\n').write(svg); print(len(svg))
