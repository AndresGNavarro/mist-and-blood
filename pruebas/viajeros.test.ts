import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { Elenco } from '../src/mundo/gente.ts';
import { Viajero } from '../src/mundo/viajeros.ts';

function elenco(): Elenco {
  const hueso = (n: string, y: number, x = 0) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, 0); return b; };
  const raiz = hueso('raiz', 0), columna = hueso('columna', 1); raiz.add(columna); const huesos: THREE.Bone[] = [raiz, columna];
  for (const l of ['L', 'R']) { const s = l === 'L' ? 1 : -1, a = hueso(`brazo${l}`, 0.4, 0.2 * s), b = hueso(`antebrazo${l}`, -0.3), c = hueso(`mano${l}`, -0.3); a.add(b); b.add(c); columna.add(a); huesos.push(a, b, c); }
  const g = new THREE.BoxGeometry(), n = g.getAttribute('position').count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  const malla = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()), base = new THREE.Group(); malla.name = 'pescador'; base.add(raiz, malla); base.updateMatrixWorld(true); malla.bind(new THREE.Skeleton(huesos));
  // Una animación que no mueve la columna: su valor nunca cambia, y el mezclador deja de escribirlo.
  const clip = (nombre: string) => new THREE.AnimationClip(nombre, 2, huesos.map((h) => new THREE.QuaternionKeyframeTrack(`${h.name}.quaternion`, [0, 2], [0, 0, 0, 1, 0, 0, 0, 1])));
  return { base, clips: [clip('andar'), clip('escuchar')], utiles: new Map(), zancada: 1.1 };
}

test('quien se agacha no se dobla más en cada cuadro', () => {
  const v = new Viajero(elenco(), 'pescador', 1, () => 0), columna = v.modelo.getObjectByName('columna')!, toma = new THREE.Vector3(-0.2, 0.6, 0.5), sujeta = new THREE.Vector3(0.1, 0.9, 0.5);
  for (let i = 0; i < 30; i++) {
    v.poner({ x: 0, z: 0, rumbo: 0, t: i / 30, anda: 0, inclina: 0.6, toma, sujeta });
    expect(2 * Math.acos(Math.min(1, Math.abs(columna.quaternion.w)))).toBeCloseTo(0.6, 4);
  }
});
