import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { Campo } from '../src/mundo/campo.ts';
import { ensayarCosechaCon, ensayarElementos, ensayarMagmaCon } from '../src/mundo/pool/cartas.ts';
import type { Pool } from '../src/mundo/pool/pool.ts';

/** Un patio sin dibujo: guarda lo que se programa y lo hace en orden, para revisar qué pide cada carta. */
function ensayo(corre: (c: Campo, p: Pool, narrar: (t: string) => void) => void) {
  const pide: [string, ...unknown[]][] = [], dice: string[] = [], cola: [number, () => void][] = [];
  const nada: () => unknown = () => undefined, punto = () => new THREE.Vector3(), raiz = new THREE.Group();
  const heroe = { hacer: nada, mirar: nada, caminar: nada, sostener: nada }, yo = { raiz, heroe, get maza() { return punto(); }, get pecho() { return punto(); }, get escudo() { return punto(); } };
  const muneco = () => ({ raiz: new THREE.Group(), sacudir: nada }), efectos = { zona: nada, agregar: nada, voz: nada, estallido: nada };
  let fin = 0;
  const c = { yo, munecos: [muneco(), muneco()], efectos, situar: nada, mueve: nada, penumbra: nada, plano: nada, temblar: nada, detenerse: nada, destello: nada, decir: nada, embiste: nada, en: (t: number, f: () => void) => { cola.push([t, f]); }, ensayar: (g: (c: Campo) => number) => { fin = g(c as unknown as Campo); } };
  const anota = (n: string) => (_: unknown, ...a: unknown[]) => { pide.push([n, ...a]); return n === 'corazon' ? { cura: () => pide.push(['cura']), hiere: (i: number) => pide.push(['hiere', i]), fin: () => pide.push(['fin']) } : undefined; };
  const pool = { nombre: '', idea: '', tardaArea: .5, ...Object.fromEntries(['conjura', 'brota', 'rastro', 'escudo', 'area', 'terreno', 'carga', 'lanza', 'impacto', 'baja', 'corazon'].map((n) => [n, anota(n)])) } as unknown as Pool;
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
test('los tres elementos se ven juntos, uno por casilla', () => {
  const { pide } = ensayo((c, p, d) => ensayarElementos(c, p, d)); expect(pide.map((x) => x[2])).toEqual(['fuego', 'tierra', 'lava']); expect(new Set(pide.map((x) => (x[1] as THREE.Vector3).x)).size).toBe(3);
});
