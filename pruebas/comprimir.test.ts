import { readFileSync } from 'node:fs';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, expect, test } from 'vitest';
import { comprimir } from '../arte3d/comprimir.ts';

let io: NodeIO;
beforeAll(async () => { await MeshoptDecoder.ready; io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); });
const abrir = async (archivo: string) => {
  const crudo = new Uint8Array(readFileSync(`public/heroes/${archivo}.glb`)), chico = await comprimir(crudo);
  return { crudo, chico, antes: await io.readBinary(crudo), ahora: await io.readBinary(chico) };
};
const raiz = (d: Document) => d.getRoot(), nodos = (d: Document) => raiz(d).listNodes().map((n) => n.getName()).sort();
const clips = (d: Document) => raiz(d).listAnimations().map((a) => [a.getName(), Math.max(...a.listSamplers().map((s) => s.getInput()!.getMax([])[0])).toFixed(3)]);
const piezas = (d: Document) => raiz(d).listMeshes().flatMap((m) => m.listPrimitives());

test('un personaje comprimido pesa menos y conserva triángulos, texturas, huesos y animaciones', async () => {
  const { crudo, chico, antes, ahora } = await abrir('ballestera');
  expect(chico.length).toBeLessThan(crudo.length * 0.7);
  expect(nodos(ahora)).toEqual(nodos(antes));
  expect(clips(ahora)).toEqual(clips(antes));
  expect(piezas(ahora).map((p) => p.getIndices()!.getCount())).toEqual(piezas(antes).map((p) => p.getIndices()!.getCount()));
  expect(raiz(ahora).listTextures().map((t) => Buffer.from(t.getImage()!).toString('base64'))).toEqual(raiz(antes).listTextures().map((t) => Buffer.from(t.getImage()!).toString('base64')));
  expect(raiz(ahora).listNodes().map((n) => n.getExtras()).find((e) => e.zancada)).toEqual(raiz(antes).listNodes().map((n) => n.getExtras()).find((e) => e.zancada));
});

test('las matrices de los huesos no cambian: de ellas depende de dónde salen los efectos', async () => {
  const { antes, ahora } = await abrir('ballestera'), matrices = (d: Document) => raiz(d).listSkins().map((s) => [...s.getInverseBindMatrices()!.getArray()!]);
  expect(matrices(ahora)).toEqual(matrices(antes));
  for (const p of piezas(ahora)) expect(p.getAttribute('POSITION')!.getArray()).toBeInstanceOf(Float32Array);
});

test('los archivos que solo traen movimiento también se comprimen y conservan sus animaciones', async () => {
  const { crudo, chico, antes, ahora } = await abrir('sentado_velada');
  expect(chico.length).toBeLessThan(crudo.length);
  expect(nodos(ahora)).toEqual(nodos(antes)); expect(clips(ahora)).toEqual(clips(antes));
});
