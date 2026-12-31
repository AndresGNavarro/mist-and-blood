"""Arma y compila los efectos «tinta viva» de Effekseer con los dibujos de `dibujos.py`.
Uso: python arte3d/efectos/tinta-viva/efectos.py [nombres]
Necesita el editor de Effekseer 1.80.8 (tmp/effekseer1808). Cada .efkefc lleva dentro su proyecto: se puede abrir y retocar en el editor."""
import subprocess, sys
import xml.etree.ElementTree as ET
from pathlib import Path

RAIZ = Path('public/effekseer/tinta').resolve(); EDITOR = Path('tmp/effekseer1808/Effekseer1.80.8Win/Tool/bin/Effekseer.exe').resolve()
def pon(el, o):
    if isinstance(o, dict): [pon(ET.SubElement(el, k), v) for k, v in o.items()]
    elif isinstance(o, list): [pon(ET.SubElement(el, 'Node'), v) for v in o]
    else: el.text = str(o)
def az(x): a, b = x if isinstance(x, tuple) else (x, x); return dict(Center=round((a + b) / 2, 6), Max=b, Min=a)
def vec(v, n='XYZ'): return {k: az(x) for k, x in zip(n, v)}
def rgba(c): return dict(zip('RGBA', bytes.fromhex(c)))
def eje(x): return (-x, x)
def tres(t): return t if isinstance(t, list) else [t] * 3
HOJAS = {**{k: (256, 1) for k in 'explosion humo polvo espuma bruma salpica lavazo llama'.split()}, 'canto': (128, 1), 'basalto': (128, 1)}
BULTO = set('explosion humo polvo espuma bruma salpica lavazo canto basalto'.split())
SUELTO = dict(LocationEffectType=1, RotationEffectType=1, ScaleEffectType=1)
def turbulencia(p=.1, grano=1.2, semilla=1): return dict(Type=1, Power=p, Turbulence=dict(Seed=semilla, FieldScale=grano))

def nodo(tex, vida, n=1, cada=0, demora=0, p=(0, 0, 0), v=(0, 0, 0), a=(0, 0, 0), tam=1, hasta=None, giro=0, rapidez=0, color='ffffffff', entra=0, sale=0, luz=1, radio=None, fuera=False, plano=3, suelto=False, paso=None, vueltas=False, desde=0, fuerza=None, ease=21, echado=False, pie=False, hijos=()):
    """Una familia de dibujos. `paso` son los cuadros que dura cada imagen; `fuera` lanza hacia afuera del círculo `radio`."""
    comun = dict(MaxGeneration=dict(Value=n), Life=az(vida), Generation=dict(GenerationTime=az(max(cada, .0001)), GenerationTimeOffset=az(demora))); comun.update(SUELTO if suelto else {})
    pinta = dict(ColorTexture=f'texturas/{tex}.png', AlphaBlend=1, EmissiveScaling=luz, Wrap=1)
    if sale: pinta.update(FadeOutType=1, FadeOut=dict(Frame=sale))
    if entra: pinta.update(FadeInType=1, FadeIn=dict(Frame=entra))
    if tex in HOJAS:
        lado, _ = HOJAS[tex]; media = vida[0] if isinstance(vida, tuple) else vida
        pinta.update(UV=2, UVAnimation=dict(AnimationParams=dict(Start=dict(X=0, Y=0), Size=dict(X=lado, Y=lado), FrameLength=dict(Value=paso or max(1, round(media / 16))), FrameCountX=4, FrameCountY=4, LoopType=1 if vueltas else 0, StartSheet=az((0, 15) if vueltas else desde)), FlipbookInterpolationType=0))
    # Escriben profundidad: el patio les traza su línea de tinta y tapan de verdad a quien queda detrás.
    if tex in BULTO: pinta.update(ZWrite=True)
    m = .5; cuerpo = dict(Billboard=2 if echado else plano)
    if pie: cuerpo.update(Position=1, Position_Fixed_LL=dict(X=-m, Y=0), Position_Fixed_LR=dict(X=m, Y=0), Position_Fixed_UL=dict(X=-m, Y=1), Position_Fixed_UR=dict(X=m, Y=1))
    gira = dict(Type=0, Fixed=dict(Rotation=dict(X=-90, Y=giro if not isinstance(giro, tuple) else 0, Z=0))) if echado else dict(Type=1, PVA=dict(Rotation=vec((0, 0, giro)), Velocity=vec((0, 0, rapidez))))
    o = dict(CommonValues=comun, LocationValues=dict(Type=1, PVA=dict(Location=vec(p), Velocity=vec(v), Acceleration=vec(a))), RotationValues=gira,
        ScalingValues=dict(Type=2, Easing=dict(Start=vec(tres(tam)), End=vec(tres(tam if hasta is None else hasta)), Type=1, StartSpeed=0 if ease == 0 else 30 if ease == 21 else -20, EndSpeed=0)),
        RendererCommonValues=pinta, DrawingValues=dict(Type=2, ColorAll=dict(Type=2, Easing=dict(Start=vec(rgba(color).values(), 'RGBA'), End=vec(rgba(color).values(), 'RGBA'))), Sprite=cuerpo), Name=tex, Children=list(hijos))
    # Las nubes se acercan un poco a la cámara: así el suelo no las corta en línea recta.
    if tex in ('explosion', 'humo', 'polvo', 'espuma', 'bruma'): o['DepthValues'] = dict(DepthOffset=dict(Value=.45))
    if tex in BULTO: o['AdvancedRendererCommonValuesValues'] = dict(AlphaCutoffParam=dict(Enabled=True, Type=0, Fixed=dict(Threshold=.5)))
    if fuerza: o['LocationAbsValues'] = {f'LocalForceField{i + 1}': f for i, f in enumerate(fuerza if isinstance(fuerza, list) else [fuerza])}
    if radio is not None: o['GenerationLocationValues'] = dict(EffectsRotation=fuera, Type=3, Circle=dict(AxisDirection=1, Division=90, Radius=az(radio), AngleStart=az(0), AngleEnd=az(360)))
    return o
def mudo(hijos, vida, n=1, cada=0, demora=0, p=(0, 0, 0), v=(0, 0, 0), a=(0, 0, 0), gira=0, desde=0, quita=False):
    """Un punto invisible que se mueve o gira y lleva a sus hijos."""
    return dict(CommonValues=dict(MaxGeneration=dict(Value=n), Life=az(vida), Generation=dict(GenerationTime=az(max(cada, .0001)), GenerationTimeOffset=az(demora))), LocationValues=dict(Type=1, PVA=dict(Location=vec(p), Velocity=vec(v), Acceleration=vec(a))),
        RotationValues=dict(Type=1, PVA=dict(Rotation=vec((0, desde, 0)), Velocity=vec((0, gira, 0)))), DrawingValues=dict(Type=0), Name='Guía', Children=hijos)
def faja(tex, vida, r1, y1, r2, y2, demora=0, corre=14, crece=(.5, 1), alto=(.5, 1), entra=6, sale=10, largo=1024, luz=1, gira=0, desde=0, v=(0, 0, 0)):
    """Una banda de viento o de agua entre dos aros, con el dibujo corriendo alrededor."""
    c = rgba('ffffffff'); aro = dict(CommonValues=dict(Life=az(vida)), RotationValues=dict(Type=0, Fixed=dict(Rotation=dict(X=-90, Y=0, Z=0))),
        ScalingValues=dict(Type=2, Easing=dict(Start=vec([crece[0], crece[0], alto[0]]), End=vec([crece[1], crece[1], alto[1]]), Type=1, StartSpeed=30, EndSpeed=0)),
        RendererCommonValues=dict(ColorTexture=f'texturas/{tex}.png', AlphaBlend=1, EmissiveScaling=luz, Wrap=0, FadeInType=1, FadeIn=dict(Frame=entra), FadeOutType=1, FadeOut=dict(Frame=sale), UV=3, UVScroll=dict(Start=vec((desde * 3, 40), 'XY'), Size=vec((largo * .7, 150), 'XY'), Speed=vec((corre, 0), 'XY'))),
        DrawingValues=dict(Type=4, Ring=dict(Billboard=2, VertexCount=64, Outer_Fixed=dict(Location=dict(X=r2, Y=y2)), Inner_Fixed=dict(Location=dict(X=r1, Y=y1)), OuterColor_Fixed=c, CenterColor_Fixed=c, InnerColor_Fixed=c)), Name=tex, Children=[])
    return mudo([aro], vida + 1, demora=demora, gira=gira, desde=desde, v=v)

g = 1 / 3600  # de metros por segundo² a metros por cuadro²
EFECTOS = {
    # Baluarte: Erupción
    'volcan_carga': (86, [
        nodo('grieta_lava', 86, p=(0, .035, 0), tam=.4, hasta=3.0, echado=True, entra=4, sale=5), nodo('polvo', (34, 46), n=10, radio=1.1, p=(0, .2, 0), v=(0, .003, .012), fuera=True, color='a89a90ff', tam=(.5, .8), hasta=(1.0, 1.4), giro=eje(28)),
        nodo('llama', (26, 38), n=28, cada=2.4, demora=6, radio=(.98, 1.2), v=(0, .003, 0), tam=[(.35, .5), (.35, .6), 1], hasta=[(.6, .85), (.9, 1.5), 1], pie=True, plano=1, paso=2, vueltas=True, entra=3, sale=7), faja('colada', 80, 1.25, .04, 1.62, .42, demora=4, corre=17, crece=(1.5, .82), sale=8),
        nodo('gota_lava', (34, 60), n=90, cada=.75, demora=4, radio=(.6, 1.7), v=(eje(.004), (.012, .034), eje(.004)), tam=(.05, .12), hasta=.02, fuerza=turbulencia(.12, 1.1), suelto=True), nodo('explosion', (24, 34), n=9, cada=4.2, demora=42, radio=1.15, p=(0, .2, 0), v=(0, .010, 0), tam=(.4, .6), hasta=(.8, 1.1), giro=eje(28))]),
    'volcan': (170, [
        nodo('aro', 24, p=(0, .06, 0), tam=.6, hasta=8.4, echado=True, color='ffb347ff', sale=10), nodo('aro', 30, demora=5, p=(0, .05, 0), tam=.4, hasta=6.0, echado=True, color='ff6a14ff', sale=12), nodo('grieta_lava', 105, p=(0, .035, 0), tam=2.6, hasta=6.4, echado=True, sale=26),
        # El chorro: llamaradas largas que se empujan hacia arriba.
        nodo('llama', (22, 30), n=24, cada=3.3, p=(eje(.08), -.1, eje(.08)), v=(eje(.003), (.070, .10), eje(.003)), tam=[(1.5, 1.8), (2.0, 2.6), 1], hasta=[(2.1, 2.7), (3.2, 4.0), 1], pie=True, plano=1, paso=1, vueltas=True, entra=2, sale=9, luz=1.35, suelto=True),
        nodo('explosion', (66, 90), n=14, cada=3, demora=5, p=(eje(.35), (2.5, 3.4), eje(.35)), v=(eje(.020), (.014, .032), eje(.020)), a=(0, -.00010, 0), tam=(1.4, 1.9), hasta=(3.2, 4.4), giro=eje(28), rapidez=eje(.5), suelto=True, luz=1.2), nodo('humo', (80, 110), n=8, cada=8, demora=26, p=(eje(.4), (2.2, 3.8), eje(.4)), v=(eje(.007), (.012, .022), eje(.007)), tam=(1.4, 1.8), hasta=(3.0, 3.8), giro=eje(28), rapidez=eje(.4), suelto=True, fuerza=turbulencia(.03, 2)),
        nodo('explosion', (46, 62), n=15, radio=1.1, p=(0, .34, 0), v=(0, .003, (.030, .046)), fuera=True, tam=(.9, 1.2), hasta=(1.7, 2.4), giro=eje(28)), nodo('gota_lava', (62, 90), n=70, cada=.55, p=(0, 2.6, 0), v=(eje(.05), (.05, .115), eje(.05)), a=(0, -.0034, 0), tam=(.10, .24), hasta=.08, plano=4, suelto=True, luz=1.3),
        nodo('basalto', (60, 78), n=16, cada=1.2, p=(0, 1.8, 0), v=(eje(.052), (.06, .11), eje(.052)), a=(0, -.0036, 0), tam=(.18, .42), giro=(0, 360), rapidez=eje(6), vueltas=True, paso=2, sale=8, suelto=True), nodo('gota_lava', (70, 120), n=110, cada=.8, radio=(0, 2.2), p=(0, (.2, 3.6), 0), v=(0, (.004, .022), 0), tam=(.04, .09), hasta=.015, fuerza=turbulencia(.16, .9, 5), suelto=True, luz=1.6)]),
    'bomba': (40, [nodo('explosion', (24, 32), n=13, cada=2.1, tam=(.45, .6), hasta=(.8, 1.1), giro=eje(28), v=(eje(.004), (.002, .010), eje(.004)), suelto=True), nodo('basalto', 40, tam=.62, giro=(0, 360), rapidez=9, vueltas=True, paso=2), nodo('gota_lava', (18, 30), n=30, cada=.9, v=(eje(.02), (0, .03), eje(.02)), a=(0, -.0026, 0), tam=(.08, .15), hasta=.03, plano=4, suelto=True, luz=1.4)]),
    'reventon': (80, [nodo('lavazo', 40, p=(-.1, 0, -.35), tam=[2.2, 1.8, 1], hasta=[2.9, 2.5, 1], pie=True, plano=1, luz=1.2), nodo('explosion', (40, 54), n=6, radio=.5, p=(0, .4, 0), v=(0, .012, .016), fuera=True, tam=(.7, .9), hasta=(1.4, 1.9), giro=eje(28)), nodo('gota_lava', (36, 52), n=26, p=(0, .6, 0), v=(eje(.045), (.04, .09), eje(.045)), a=(0, -.0038, 0), tam=(.09, .2), hasta=.05, plano=4, luz=1.3), nodo('aro', 20, p=(0, .06, 0), tam=.4, hasta=3.4, echado=True, color='ffa23aff', sale=9), nodo('grieta_lava', 78, p=(0, .04, 0), tam=1.0, hasta=2.6, echado=True, sale=24)]),
    # Baluarte: Temblor
    'temblor': (110, [
        nodo('grieta', 105, p=(0, .035, 0), tam=1.4, hasta=7.4, echado=True, sale=30), nodo('aro', 26, p=(0, .06, 0), tam=.6, hasta=8.2, echado=True, color='d9b27cff', sale=10), nodo('aro', 28, demora=9, p=(0, .05, 0), tam=.5, hasta=6.4, echado=True, color='a87a48ff', sale=12),
        nodo('polvo', (52, 72), n=18, radio=(1.0, 1.3), p=(0, .36, 0), v=(0, .003, (.030, .048)), fuera=True, color='b8a898ff', tam=(.9, 1.3), hasta=(1.8, 2.7), giro=eje(28)), nodo('polvo', (46, 64), n=12, radio=(1.4, 3.0), demora=(2, 9), cada=.2, p=(0, .3, 0), v=(0, (.012, .026), 0), a=(0, -.0004, 0), color='8f8074ff', tam=(.7, 1.0), hasta=(1.5, 2.2), giro=eje(28)),
        nodo('canto', (40, 56), n=34, cada=.12, radio=(1.0, 3.1), p=(0, .1, 0), v=(eje(.008), (.05, .105), eje(.008)), a=(0, -.0040, 0), tam=(.16, .50), giro=(0, 360), rapidez=eje(5), vueltas=True, paso=2, sale=6), nodo('canto', (34, 48), n=50, cada=.1, radio=(.9, 3.3), v=(eje(.02), (.04, .09), eje(.02)), a=(0, -.0042, 0), tam=(.06, .14), giro=(0, 360), rapidez=eje(8), vueltas=True, paso=1, sale=6),
        nodo('polvo', (30, 44), n=9, radio=(1.0, 3.0), demora=(36, 44), p=(0, .2, 0), color='b8a898ff', tam=(.5, .8), hasta=(1.0, 1.5), giro=eje(28))]),
    # Cronista
    'tornado': (128, [
        *[faja('viento', 116, .12 + .95 * h ** 1.4, .1 + 3.5 * h, .12 + .95 * (h + .30) ** 1.4 + .14, .1 + 3.5 * (h + .30), corre=20 - 2 * i, crece=(.45, 1), alto=(.6, 1), desde=i * 67, entra=5, sale=16) for i, h in enumerate((0, .17, .34, .51, .70))],
        *[faja('viento', 112, .22 + 1.25 * h ** 1.4, .1 + 3.6 * h, .22 + 1.25 * (h + .24) ** 1.4 + .3, .2 + 3.6 * (h + .24), demora=3, corre=15, largo=700, crece=(.45, 1), alto=(.6, 1), desde=i * 101 + 40, entra=6, sale=14) for i, h in enumerate((.02, .36, .72))],
        nodo('bruma', (26, 36), n=30, cada=3.4, radio=(.6, 1.0), p=(0, .28, 0), v=(.012, .004, .014), fuera=True, tam=(.6, .9), hasta=(1.2, 1.7), giro=eje(28), suelto=True),
        mudo([nodo('canto', (44, 70), n=34, cada=3, radio=(.5, .9), p=(0, .1, 0), v=(0, (.036, .056), .010), fuera=True, tam=(.07, .20), giro=(0, 360), rapidez=eje(8), vueltas=True, paso=2, entra=3, sale=8)], 124, gira=9)]),
    'golpe_aire': (50, [nodo('aro', 20, p=(0, .07, 0), tam=.4, hasta=3.4, echado=True, color='bff8f0ff', sale=9), nodo('bruma', (26, 38), n=8, radio=.35, p=(0, .4, 0), v=(0, .010, .022), fuera=True, tam=(.35, .5), hasta=(.7, 1.0), giro=eje(28)), faja('viento', 26, .5, .5, .95, 1.15, corre=26, crece=(.6, 1.5), sale=12)]),
    # La ola corre hacia +x: golpes de agua que se alcanzan unos a otros, con la espuma por delante.
    'ola': (100, [
        *[mudo([nodo('salpica', 26, n=5, cada=5, p=(eje(.06), 0, eje(.08)), tam=[1.5, 1.8 * h, 1], hasta=[1.9, 3.0 * h, 1], pie=True, plano=1, suelto=True)], 26, p=(1.05 - .30 * abs(z), 0, z), v=(.092, 0, 0), demora=1.5 * abs(z)) for z, h in ((-1.35, .72), (-.70, .95), (0, 1.12), (.70, .92), (1.35, .66))],
        mudo([nodo('espuma', (34, 46), n=20, cada=1.25, p=((.1, .5), (.15, .30), eje(1.7)), v=((.02, .05), (.002, .022), eje(.006)), a=(0, -.0006, 0), tam=(.5, .75), hasta=(1.0, 1.5), giro=eje(28), suelto=True), nodo('gota_agua', (34, 54), n=80, cada=.32, p=(.2, (.6, 1.7), eje(1.5)), v=((.02, .075), (.02, .075), eje(.022)), a=(0, -.0040, 0), tam=(.08, .20), hasta=.05, plano=4, suelto=True)], 26, p=(.6, 0, 0), v=(.108, 0, 0)),
        nodo('canto', (36, 50), n=16, demora=(4, 18), p=((.8, 2.4), .3, eje(1.3)), v=((.03, .06), (.05, .09), eje(.012)), a=(0, -.0040, 0), tam=(.16, .38), giro=(0, 360), rapidez=eje(6), vueltas=True, paso=2, sale=6), nodo('espuma', (44, 60), n=12, demora=(22, 32), p=((1.4, 4.4), .10, eje(1.8)), v=(.008, 0, 0), tam=(.4, .6), hasta=(.8, 1.2), giro=eje(28))]),
    'golpe_agua': (60, [nodo('salpica', 36, p=(0, 0, -.2), tam=[1.6, 1.6, 1], hasta=[2.3, 2.5, 1], pie=True, plano=1), nodo('gota_agua', (32, 50), n=30, p=(0, .7, 0), v=(eje(.05), (.03, .09), eje(.05)), a=(0, -.0040, 0), tam=(.08, .20), hasta=.05, plano=4), nodo('aro', 24, p=(0, .06, 0), tam=.5, hasta=3.2, echado=True, color='9fe0ffff', sale=10), nodo('espuma', (34, 46), n=9, radio=.5, p=(0, .15, 0), v=(0, .003, .018), fuera=True, tam=(.3, .45), hasta=(.6, .9), giro=eje(28))]),
    'recita_aire': (84, [faja('viento', 78, .85, .05, 1.35, .75, corre=16, crece=(1.5, .72), sale=8), faja('viento', 72, .7, .8, .95, 1.7, demora=8, corre=20, desde=120, crece=(1.6, .65), sale=8), nodo('bruma', (24, 34), n=26, cada=2.4, radio=(.9, 1.3), p=(0, .14, 0), v=(.010, .003, -.008), fuera=True, tam=(.2, .3), hasta=(.4, .6), giro=eje(28))]),
    'recita_agua': (84, [faja('corriente', 78, .85, .05, 1.35, .70, corre=16, crece=(1.5, .72), sale=8), faja('corriente', 72, .7, .8, .95, 1.6, demora=8, corre=20, desde=120, crece=(1.6, .65), sale=8), nodo('gota_agua', (34, 56), n=70, cada=.9, radio=(.7, 1.3), v=(0, (.014, .034), 0), tam=(.05, .13), hasta=.03, fuerza=turbulencia(.10, 1.1))]),
    # Lo que se suma a los cuerpos 3D cuando el patio reacciona
    'pavesas': (300, [nodo('gota_lava', (90, 170), n=130, cada=1.1, p=(eje(3.4), (.2, 3.6), eje(3.0)), v=(eje(.004), (.004, .020), eje(.004)), tam=(.035, .085), hasta=.012, fuerza=turbulencia(.14, .8, 5), luz=1.6), nodo('ceniza', (150, 230), n=90, cada=1.1, demora=40, p=(eje(4.2), (2.6, 4.4), eje(3.4)), v=(eje(.004), (-.024, -.013), eje(.004)), tam=(.04, .10), giro=(0, 360), rapidez=eje(3), entra=14, sale=30, fuerza=turbulencia(.05, .7, 9))]),
    'polvareda': (128, [nodo('bruma', (26, 36), n=22, cada=4.6, radio=(.8, 1.2), p=(0, .26, 0), v=(.014, .004, .012), fuera=True, tam=(.5, .75), hasta=(1.0, 1.5), giro=eje(28), suelto=True), mudo([nodo('ceniza', (40, 64), n=70, cada=1.5, radio=(.6, 1.7), p=(0, .1, 0), v=(0, (.03, .06), .008), fuera=True, tam=(.05, .12), giro=(0, 360), rapidez=eje(9), entra=3, sale=8)], 124, gira=11), faja('viento', 112, .9, .06, 2.1, .26, corre=15, crece=(.5, 1.15), alto=(1, 1), desde=40, entra=8, sale=16)]),
    'rocio_fino': (80, [nodo('gota_agua', (34, 60), n=90, cada=.25, p=(eje(1.5), (.5, 2.2), eje(1.7)), v=((.01, .05), (.02, .07), eje(.02)), a=(0, -.0030, 0), tam=(.04, .11), hasta=.03, plano=4), nodo('espuma', (40, 60), n=12, demora=(2, 14), p=(eje(1.7), .14, eje(1.8)), v=(.010, 0, 0), tam=(.35, .5), hasta=(.7, 1.0), giro=eje(28))]),
    'asienta': (60, [nodo('polvo', (34, 50), n=11, radio=.85, p=(0, .14, 0), v=(0, .003, .008), fuera=True, tam=(.28, .42), hasta=(.6, .85), giro=eje(28)), nodo('canto', (26, 40), n=12, radio=(.4, .9), v=(eje(.008), (.03, .055), eje(.008)), a=(0, -.0038, 0), tam=(.07, .18), giro=(0, 360), rapidez=eje(6), vueltas=True, paso=2, sale=5)]),
}
def compila(nombre):
    dura, hijos = EFECTOS[nombre]; r = ET.Element('EffekseerProject'); pon(r, dict(Root=dict(Name='Root', Children=hijos), ToolVersion='1.80.8', Version=3, StartFrame=0, EndFrame=dura, IsLoop=True)); p = RAIZ / f'{nombre}.efkproj'; ET.ElementTree(r).write(p, encoding='utf-8', xml_declaration=True)
    sale = RAIZ / f'{nombre}.efkefc'; antes = sale.stat().st_mtime_ns if sale.exists() else 0
    q = subprocess.run([str(EDITOR), '-cui', '-in', str(p), '-o', str(sale)], capture_output=True, text=True, timeout=60, cwd=EDITOR.parent); p.unlink(); print(nombre, sale.stat().st_size if sale.exists() and sale.stat().st_mtime_ns != antes else 'NO SE COMPILÓ ' + q.stdout[-300:] + q.stderr[-300:])
if __name__ == '__main__': [compila(n) for n in sys.argv[1:] or EFECTOS]
