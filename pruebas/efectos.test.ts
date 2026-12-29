import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import { AGUA, BRASA, Efectos, ORO } from '../src/mundo/efectos.ts';
import { arco, cinta, enviar, espiral, esquirlas, virote } from '../src/mundo/estelas.ts';
import { abrojos, lazo, mira, naipes } from '../src/mundo/utileria.ts';
import { alas, brote, huella, polillas } from '../src/mundo/materia.ts';

const origen = new THREE.Vector3(.2, 1.2, -.3), blanco = new THREE.Vector3(6, .56, 1.72);

test('los arcos conservan ambos extremos y desvían la trayectoria solo entre ellos', () => {
  const curva = arco(origen, blanco, 2, 1.2);
  expect(curva(0).distanceTo(origen)).toBeLessThan(1e-8);
  expect(curva(1).distanceTo(blanco)).toBeLessThan(1e-8);
  const centro = origen.clone().lerp(blanco, .5);
  expect(curva(.5).y - centro.y).toBeCloseTo(2);
  expect(curva(.5).setY(centro.y).distanceTo(centro)).toBeCloseTo(1.2);
});

test('el virote sigue la parábola a cualquier velocidad y llega al blanco al terminar el vuelo', () => {
  for (const pasos of [8, 20, 60]) {
    const e = new Efectos(), vuelo = .4, va = arco(origen, blanco, 1.9, -.4);
    virote(e, origen, blanco, ORO, vuelo, { alto: 1.9, lado: -.4 });
    const proyectil = e.grupo.children.find((o) => o instanceof THREE.Group)!;
    for (let i = 1; i <= pasos; i++) {
      e.actualizar(vuelo / pasos);
      expect(proyectil.position.distanceTo(va(i / pasos))).toBeLessThan(1e-7);
      expect(proyectil.quaternion.length()).toBeCloseTo(1);
    }
    e.actualizar(.3);
    expect(e.grupo.children).toHaveLength(2);
  }
});

test('la cuerda sigue a su blanco durante el tirón y se recoge sin dejar segmentos', () => {
  const e = new Efectos(), extremo = blanco.clone(), m = new THREE.Matrix4();
  lazo(e, () => origen, () => extremo, .2, 1.4, 'cuerda');
  const lote = e.grupo.children.find((o) => o instanceof THREE.InstancedMesh)!;
  e.actualizar(.5); const antes = lote.count;
  extremo.x -= 3; e.actualizar(.4);
  expect(lote.count).toBeLessThan(antes);
  lote.getMatrixAt(lote.count - 1, m);
  expect(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(extremo)).toBeLessThan(.12);
  e.actualizar(.6);
  expect(lote.parent).toBeNull();
});

test('las motas de una misma carga consultan una vez por cuadro la posición de la mano', () => {
  const e = new Efectos(), mano = vi.fn(() => blanco);
  e.soltar({ n: 40, en: origen, a: mano, color: AGUA });
  e.actualizar(.01);
  expect(mano).toHaveBeenCalledTimes(1);
  e.actualizar(.01);
  expect(mano).toHaveBeenCalledTimes(2);
  e.limpiar();
  e.actualizar(.01);
  expect(mano).toHaveBeenCalledTimes(2);
});

test('la salpicadura cae en el lugar de impacto aunque la corriente empuje al blanco', () => {
  const e = new Efectos(), objetivo = blanco.clone(), inicial = objetivo.clone().setY(0);
  huella(e, objetivo, 'agua', 2.4, 1.8);
  brote(e, objetivo, 'agua', 1.8, 2.2, .85);
  const [charco, cresta] = e.grupo.children.filter((o) => o instanceof THREE.Mesh);
  objetivo.x += 2; e.actualizar(.36);
  for (const m of [charco, cresta]) {
    expect(m.position.clone().setY(0)).toEqual(inicial);
    expect(m.material.uniforms.t.value).toBeCloseTo(.36);
  }
  e.actualizar(.55);
  expect(cresta.parent).toBeNull(); expect(charco.parent).toBe(e.grupo);
  e.actualizar(.9);
  expect(charco.parent).toBeNull();
});

test('las chispas siguen su velocidad y el rebote cambia la orientación', () => {
  const e = new Efectos(), nube = e.grupo.children.find((o) => o instanceof THREE.Points)!;
  const v = nube.geometry.getAttribute('velocidad');
  e.soltar({ n: 1, en: new THREE.Vector3(0, .3, 0), hacia: new THREE.Vector3(0, -1, 0),
    rapidez: [2, 2], abre: 0, cae: 0, dura: [1, 1], color: BRASA });
  e.actualizar(.05);
  const indice = Array.from({ length: v.count }, (_, i) => i).find((i) => v.getY(i) < 0)!;
  expect(v.getY(indice)).toBeCloseTo(-2);
  e.actualizar(.11);
  expect(v.getY(indice)).toBeCloseTo(.6);
  e.limpiar();
  expect(nube.geometry.getAttribute('dato').getX(indice)).toBe(0);
});

test('cambiar de carta o terminar la animación libera incluso las mallas compartidas y los lotes', () => {
  for (const interrumpir of [true, false]) {
    const e = new Efectos(), permanentes = [...e.grupo.children], camara = new THREE.PerspectiveCamera();
    cinta(e, arco(origen, blanco, .2), BRASA, .4, { ancho: .31 });
    enviar(e, origen, blanco, ORO, .51); espiral(e, origen, AGUA, .4, 1, .3, 2);
    esquirlas(e, blanco, BRASA, 1); abrojos(e, origen, blanco);
    lazo(e, () => origen, () => blanco, .18, 1, 'amarre');
    naipes(e, origen, camara, 2, ORO); mira(e, () => blanco, camara, AGUA, 1);
    e.fuego(origen, .55, 1, 1); e.agua(blanco, .62, 1); e.vapor(origen, 1, 1, 1, AGUA);
    for (const medio of ['brasa', 'voz', 'agua'] as const) {
      huella(e, origen, medio, 1.33); brote(e, origen, medio, 1.15, 1.5);
    }
    huella(e, origen, 'tierra', 1.28);
    huella(e, origen, 'vapor', .85); alas(e, blanco, camara, 3, .71); polillas(e, origen, AGUA, .78, 12, 1.6);
    e.alumbrar(origen, ORO, 3, .4);
    const recursos = new Set<THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh>();
    for (const o of e.grupo.children) if (!permanentes.includes(o)) o.traverse((h) => {
      if (h instanceof THREE.Mesh) { recursos.add(h.geometry); recursos.add(h.material); }
      if (h instanceof THREE.InstancedMesh) recursos.add(h);
    });
    const llamadas = Array.from(recursos, (r) => vi.spyOn(r, 'dispose'));
    for (let i = 0; i < (interrumpir ? 7 : 60); i++) e.actualizar(1 / 25);
    if (!interrumpir) expect(e.grupo.children).toEqual(permanentes);
    e.limpiar(); e.limpiar();
    expect(e.grupo.children).toEqual(permanentes);
    expect(e.luz.intensity).toBe(0);
    for (const fin of llamadas) expect(fin).toHaveBeenCalledTimes(1);
  }
});
