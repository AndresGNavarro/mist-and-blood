import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { Campo } from '../src/mundo/campo.ts';
import { ensayarCosechaCon, ensayarCrater, ensayarElementos, ensayarMagmaCon, ensayarTemblor } from '../src/mundo/pool/cartas.ts';
import type { Pool } from '../src/mundo/pool/pool.ts';

/** Un patio sin dibujo: guarda lo que se programa y lo hace en orden, para revisar qué pide cada carta. */
function ensayo(corre: (c: Campo, p: Pool, narrar: (t: string) => void) => void) {
  const pide: [string, ...unknown[]][] = [], dice: string[] = [], cola: [number, () => void][] = [];
  const nada: () => unknown = () => undefined, punto = () => new THREE.Vector3(), raiz = new THREE.Group();
  const heroe = { hacer: nada, mirar: nada, caminar: nada, sostener: nada }, yo = { raiz, heroe, get maza() { return punto(); }, get pecho() { return punto(); }, get escudo() { return punto(); } };
  const muneco = () => ({ raiz: new THREE.Group(), sacudir: nada }), efectos = { zona: nada, agregar: nada, voz: nada, estallido: nada };
  let fin = 0;
  const c = { yo, munecos: [muneco(), muneco()], efectos, situar: nada, mueve: nada, tramo: nada, penumbra: nada, plano: nada, temblar: nada, detenerse: nada, destello: nada, decir: nada, embiste: nada, en: (t: number, f: () => void) => { cola.push([t, f]); }, ensayar: (g: (c: Campo) => number) => { fin = g(c as unknown as Campo); } };
  const anota = (n: string) => (_: unknown, ...a: unknown[]) => { pide.push([n, ...a]); return n === 'corazon' ? { cura: () => pide.push(['cura']), hiere: (i: number) => pide.push(['hiere', i]), fin: () => pide.push(['fin']) } : n === 'grieta' ? { sacude: (i: number, f: number) => pide.push(['sacude', i, f]), sube: () => pide.push(['sube']), fin: () => pide.push(['fin']) } : undefined; };
  const pool = { nombre: '', idea: '', tardaArea: .5, ...Object.fromEntries(['conjura', 'brota', 'rastro', 'escudo', 'area', 'terreno', 'carga', 'lanza', 'impacto', 'baja', 'corazon', 'grieta', 'tiembla', 'ventaja', 'boca', 'muerde', 'cura', 'traga'].map((n) => [n, anota(n)])) } as unknown as Pool;
  corre(c as unknown as Campo, pool, (t) => dice.push(t));
  for (const [t, f] of cola.sort((a, b) => a[0] - b[0])) { expect(t).toBeLessThanOrEqual(fin); f(); }
  return { pide, dice, nombres: pide.map(([n]) => n) };
}

test('Cosecha: cada nivel pide su escudo, y solo el tercero daña en área', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { pide, nombres } = ensayo((c, p, d) => ensayarCosechaCon(c, p, 'superior', nivel, 2, d)), de = (n: string) => pide.find(([x]) => x === n);
    expect(de('escudo')?.[1]).toBe(nivel); expect(de('brota')?.slice(1)).toEqual([nivel]);
    expect(nombres.includes('area')).toBe(nivel === 3); if (nivel === 3) expect(de('area')?.[2]).toHaveLength(6);
  }
});
test('Cosecha: deja su elemento en cada casilla mientras camina, antes de golpear', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { pide, nombres } = ensayo((c, p, d) => ensayarCosechaCon(c, p, 'superior', nivel, 2, d)), rastro = pide.filter(([n]) => n === 'rastro');
    expect(rastro.map((x) => x[2])).toEqual(Array(nivel > 1 ? 3 : 0).fill(['', 'tierra', 'lava'][nivel - 1]));
    const x = rastro.map((r) => (r[1] as THREE.Vector3).x); expect(x).toEqual([...x].sort((a, b) => a - b)); expect(new Set(x).size).toBe(x.length); if (x.length) expect(x.at(-1)).toBe(0);
    expect(nombres.lastIndexOf('rastro')).toBeLessThan(nombres.indexOf('conjura'));
  }
});
test('Cosecha: con dos monedas sube la Furia, y cada baja cura uno', () => {
  expect(ensayo((c, p, d) => ensayarCosechaCon(c, p, 'superior', 3, 2, d)).dice.at(-1)).toContain('Furia 1/3');
  expect(ensayo((c, p, d) => ensayarCosechaCon(c, p, 'superior', 3, 1, d)).dice.at(-1)).toContain('Furia 0/3');
  expect(ensayo((c, p, d) => ensayarCosechaCon(c, p, 'inferior', 1, 0, d)).nombres).toEqual(['baja', 'baja']);
});
test('Corazón: el golpe pega con la Furia que hay y no deja elemento', () => {
  for (const furia of [0, 3]) { const { pide, dice, nombres } = ensayo((c, p, d) => ensayarMagmaCon(c, p, 'superior', furia, d)); expect(nombres).toEqual(['carga', 'lanza', 'impacto']); expect(pide[2].at(-1)).toBe(furia); expect(dice.at(-1)).toContain(`${2 + furia} de daño`); }
});
test('Corazón: tres heridas lo gastan, y solo entonces se apaga', () => {
  expect(ensayo((c, p, d) => ensayarMagmaCon(c, p, 'inferior', 0, d)).pide.slice(1)).toEqual([['cura'], ['hiere', 0], ['cura'], ['hiere', 1], ['cura'], ['hiere', 2], ['fin']]);
});
test('Temblor: una réplica por cada punto que pierden, y solo tres dan Furia', () => {
  for (const n of [1, 2, 3, 4]) {
    const { nombres, dice, pide } = ensayo((c, p, d) => ensayarTemblor(c, p, 'superior', n, d)), son = (x: string) => nombres.filter((y) => y === x).length;
    expect([son('sacude'), son('sube'), son('fin'), son('terreno')]).toEqual([n, Math.min(3, n), 1, 0]); expect(nombres.at(-1)).toBe('fin');
    expect(pide.filter(([x]) => x === 'sacude').map((x) => x[2])).toEqual([1, 2, 3, 3].slice(0, n)); expect(dice.at(-1)).toBe(`Vida ${10 - n}/10 · Furia ${Math.min(3, n)}/3 · +2 de experiencia · Se olvida la carta`);
  }
});
test('Temblor: sacude las seis casillas, y la tierra queda solo bajo él', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { pide, nombres } = ensayo((c, p, d) => ensayarTemblor(c, p, 'inferior', nivel, d)), tiembla = pide.find(([n]) => n === 'tiembla')!, terreno = pide.filter(([n]) => n === 'terreno');
    expect(tiembla[1]).toHaveLength(6); expect(tiembla[2]).toBe(nivel); expect(nombres).not.toContain('rastro');
    expect(terreno.map((x) => [(x[1] as THREE.Vector3).length(), x[2]])).toEqual(nivel === 1 ? [] : [[0, 'tierra']]); expect(nombres.includes('ventaja')).toBe(nivel === 3);
  }
});
test('Boca del cráter: un bocado por nivel, y el elemento cae solo bajo el primero', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { pide, dice } = ensayo((c, p, d) => ensayarCrater(c, p, 'superior', nivel, d)), de = (n: string) => pide.filter(([x]) => x === n), elemento = ['', 'fuego', 'lava'][nivel - 1];
    expect(de('muerde').map((x) => x[2])).toEqual(Array(nivel - 1).fill(elemento)); expect(de('terreno').map((x) => x[2])).toEqual(elemento ? [elemento] : []);
    if (elemento) expect(de('terreno')[0][1]).toEqual(de('muerde')[0][1]);
    expect(de('cura')[0][1]).toHaveLength(nivel - 1); expect(dice.at(-1)).toContain(`Te curas ${nivel + 3} · Vida ${nivel + 6}/10`);
  }
});
test('Boca del cráter: atrae dos casillas, cura dos y no deja elemento', () => {
  const { pide, dice, nombres } = ensayo((c, p, d) => ensayarCrater(c, p, 'inferior', 1, d));
  expect(nombres).toEqual(['traga', 'cura']); expect((pide[0][2] as THREE.Vector3[]).map((v) => v.x)).toEqual([4, 2]); expect(dice.at(-1)).toBe('Lo atraes 2 casillas · Te curas 2 · Vida 5/10');
});
test('los tres elementos se ven juntos, uno por casilla', () => {
  const { pide } = ensayo((c, p, d) => ensayarElementos(c, p, d)); expect(pide.map((x) => x[2])).toEqual(['fuego', 'tierra', 'lava']); expect(new Set(pide.map((x) => (x[1] as THREE.Vector3).x)).size).toBe(3);
});
