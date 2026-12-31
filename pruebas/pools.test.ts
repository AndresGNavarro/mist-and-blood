import * as THREE from 'three';
import { expect, test } from 'vitest';
import { Efectos } from '../src/mundo/efectos.ts';
import { armarRoca, rocaEnMaza } from '../src/mundo/pool/tallas.ts';
import type { Campo } from '../src/mundo/campo.ts';
import { ensayarAlud, ensayarBrasas, ensayarCarbon, ensayarCosechaCon, ensayarCrater, ensayarErupcion, ensayarMagmaCon, ensayarPuas, ensayarRoca, ensayarTemblor } from '../src/mundo/pool/cartas.ts';
import type { Pool } from '../src/mundo/pool/pool.ts';

/** Lo que devuelve un momento del pool que sigue vivo después de pedirlo. */
const VIVOS: Record<string, string[]> = { armarRoca: ['rompe'], corazon: ['cura', 'hiere', 'fin'], grieta: ['sacude', 'sube', 'fin'], persistente: ['usa', 'fin'], represalia: ['responde'], empala: ['rompe'], rodela: ['para', 'atraviesa'] };
const MOMENTOS = ['conjura', 'brota', 'rastro', 'escudo', 'area', 'terreno', 'carga', 'lanza', 'impacto', 'baja', 'corazon', 'grieta', 'tiembla', 'ventaja', 'boca', 'muerde', 'cura', 'traga', 'barre', 'golpea', 'cae', 'acumula', 'estado', 'persistente', 'alud', 'huella', 'represalia', 'empala', 'esquirlas', 'abanico', 'rodela', 'humo', 'sujeta', 'rocaEnMaza', 'armarRoca', 'recupera', 'comprime', 'erupcion'];

/** Un patio sin dibujo: guarda lo que se programa y lo hace en orden, para revisar qué pide cada carta. */
function ensayo(corre: (c: Campo, p: Pool, narrar: (t: string) => void) => void) {
  const pide: [string, ...unknown[]][] = [], dice: string[] = [], cola: [number, () => void][] = [];
  const nada: () => unknown = () => undefined, punto = () => new THREE.Vector3(), raiz = new THREE.Group();
  const heroe = { hacer: nada, mirar: nada, caminar: nada, sostener: nada, reposar: nada }, yo = { raiz, heroe, get maza() { return punto(); }, get pecho() { return punto(); }, get escudo() { return punto(); } };
  const muneco = () => ({ raiz: new THREE.Group(), sacudir: nada }), efectos = { zona: nada, agregar: nada, voz: nada, estallido: nada };
  let fin = 0, ahora = 0;
  const c = { yo, munecos: [muneco(), muneco(), muneco(), muneco()], efectos, situar: nada, mueve: nada, tramo: nada, penumbra: nada, plano: nada, temblar: nada, detenerse: nada, destello: nada, decir: nada, embiste: nada, en: (t: number, f: () => void) => { cola.push([t, f]); }, despues: (t: number, f: () => void) => { cola.push([ahora + t, f]); }, ensayar: (g: (c: Campo) => number) => { fin = g(c as unknown as Campo); } };
  const anota = (n: string) => (_: unknown, ...a: unknown[]) => { pide.push([n, ...a]); return VIVOS[n] && Object.fromEntries(VIVOS[n].map((x) => [x, (...b: unknown[]) => { pide.push([x, ...b]); }])); };
  const pool = { nombre: '', idea: '', tardaArea: .5, ...Object.fromEntries(MOMENTOS.map((n) => [n, anota(n)])) } as unknown as Pool;
  corre(c as unknown as Campo, pool, (t) => dice.push(t));
  while (cola.length) { const [t, f] = cola.sort((a, b) => a[0] - b[0]).shift()!; expect(t).toBeLessThanOrEqual(fin); ahora = t; f(); }
  const nombres = pide.map(([n]) => n);
  return { pide, dice, nombres, de: (n: string) => pide.filter(([x]) => x === n), son: (n: string) => nombres.filter((x) => x === n).length };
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
test('Mover 3 con Corte de tinta mantiene el plano fijo y separa las huellas de las curaciones', () => {
  const { nombres, dice } = ensayo((c, pool, narrar) => {
    c.efectos.corteDeTinta = true;
    c.situar = ({ seguir }) => { expect(seguir).toBe(false); };
    c.plano = c.temblar = () => { throw new Error('La acción inferior no mueve la cámara'); };
    ensayarCosechaCon(c, pool, 'inferior', 3, 0, narrar);
  });
  expect(nombres).toEqual(['huella', 'huella', 'huella', 'baja', 'baja']);
  expect(dice.filter(t => t.includes('Vida')).map(t => t.split('Vida ')[1])).toEqual(['8/10', '9/10', '10/10']);
});
test('Cosecha mantiene la lava del anillo hasta que termina el rastro', () => {
  const { de } = ensayo((c, p, d) => ensayarCosechaCon(c, p, 'superior', 3, 2, d));
  const [, , celdas, lava, dura] = de('area')[0];
  const terreno = [...de('rastro').map(x => x[1]), ...lava as THREE.Vector3[]];
  expect(terreno).toHaveLength(8);
  for (const vecina of celdas as THREE.Vector3[]) expect(terreno.filter(p => vecina.equals(p as THREE.Vector3))).toHaveLength(1);
  expect(dura).toBeGreaterThan(4);
});

function camaraFija(c: Campo) {
  c.plano = c.temblar = () => { throw new Error('Las acciones de Corazón de magma no mueven la cámara'); };
}

test('Corazón: el golpe pega con la Furia que hay y no deja elemento ni mueve la cámara', () => {
  for (const furia of [0, 1, 2, 3]) {
    const { pide, dice, nombres } = ensayo((c, p, d) => {
      camaraFija(c);
      ensayarMagmaCon(c, p, 'superior', furia, d);
    });
    expect(nombres).toEqual(['carga', 'lanza', 'impacto']);
    expect(pide[2].at(-1)).toBe(furia);
    expect(dice.at(-1)).toContain(`${2 + furia} de daño a 2 casillas · Conservas ${furia} de Furia`);
  }
});
test('Corazón: tres heridas lo gastan, y solo entonces se apaga', () => {
  const { pide } = ensayo((c, p, d) => {
    camaraFija(c);
    ensayarMagmaCon(c, p, 'inferior', 0, d);
  });
  expect(pide.slice(1)).toEqual([['cura'], ['hiere', 0], ['cura'], ['hiere', 1], ['cura'], ['hiere', 2], ['fin']]);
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
    expect(tiembla[1]).toHaveLength(6); expect(tiembla[2]).toBe(Math.min(2, nivel)); expect(nombres).not.toContain('rastro');
    expect(terreno.map((x) => [(x[1] as THREE.Vector3).length(), x[2]])).toEqual(nivel === 1 ? [] : [[0, 'tierra']]); expect(nombres.includes('ventaja')).toBe(nivel > 1);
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

const largo = (v: unknown) => (v as THREE.Vector3).length(), LAVA = ['', 'fuego', 'lava'];
test('Alud de piedra: el bloque cae solo sobre quien tenía 3 de vida o menos', () => {
  const { de, son, dice } = ensayo((c, p, d) => ensayarAlud(c, p, 'superior', d));
  expect((de('alud')[0][1] as { peso: boolean }[]).map((x) => x.peso)).toEqual([false, true]); expect([son('cae'), son('terreno'), son('acumula')]).toEqual([1, 0, 0]); expect(dice.at(-1)).toContain('2 + 2 al segundo');
});
test('Alud de piedra: cada baja gasta una piedra y da Furia; la tercera olvida la carta', () => {
  const { de, son, dice, nombres } = ensayo((c, p, d) => ensayarAlud(c, p, 'inferior', d));
  expect(de('usa').map((x) => x[1])).toEqual([0, 1, 2]); expect([son('golpea'), son('cae'), son('acumula'), son('fin')]).toEqual([3, 3, 3, 1]); expect(nombres.at(-1)).toBe('fin'); expect(dice.at(-1)).toBe('Tercer uso · Furia 3/3 · 3 de experiencia · Se olvida la carta');
});
test('Paso de brasas: un uso por movimiento, no por casilla, y sin dejar elemento', () => {
  const { de, son, dice } = ensayo((c, p, d) => ensayarBrasas(c, p, 'superior', 1, d));
  expect(de('usa').map((x) => x[1])).toEqual([0, 1, 2]); expect([son('huella'), son('golpea'), son('rastro'), son('terreno'), son('fin')]).toEqual([6, 1, 0, 0, 1]); expect(dice.at(-1)).toContain('Furia 3/3 · 3 de experiencia');
});
test('Paso de brasas: el elemento cae al caminar; Represalia solo en el 2 y golpe solo en el 3', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { de, son, nombres } = ensayo((c, p, d) => ensayarBrasas(c, p, 'inferior', nivel, d)), x = de('rastro').map((r) => (r[1] as THREE.Vector3).x);
    expect(de('rastro').map((r) => r[2])).toEqual(Array([0, 2, 3][nivel - 1]).fill(LAVA[nivel - 1])); expect(x).toEqual([...x].sort((a, b) => a - b)); expect(new Set(x).size).toBe(x.length);
    expect([son('represalia'), son('responde'), son('golpea'), son('terreno')]).toEqual([Number(nivel === 2), Number(nivel === 2), Number(nivel === 3), 0]); if (nivel === 3) expect(nombres.lastIndexOf('rastro')).toBeLessThan(nombres.indexOf('golpea'));
  }
});
test('Púas de obsidiana: hiere, impide curarse y da 2 de Furia; al morir da el tercero', () => {
  const { de, son, dice, nombres } = ensayo((c, p, d) => ensayarPuas(c, p, 'superior', 0, d));
  expect(de('estado').map((x) => x[2])).toEqual(['herido', 'sincura']); expect([son('empala'), son('acumula'), son('rompe'), son('cae')]).toEqual([1, 2, 1, 1]); expect(nombres.lastIndexOf('acumula')).toBeLessThan(nombres.indexOf('rompe'));
  expect(dice.find((x) => x.includes('experiencia'))).toContain('Furia 2/3 · +2 de experiencia'); expect(dice.at(-1)).toBe('Furia 3/3 · Se olvida la carta');
});
test('Púas de obsidiana: una púa por enemigo, y uno más por punto de Furia', () => {
  for (const furia of [0, 1, 2, 3]) { const { de, son, dice } = ensayo((c, p, d) => ensayarPuas(c, p, 'inferior', furia, d)); expect(de('esquirlas')[0][1]).toHaveLength(furia + 1); expect([son('barre'), son('golpea'), son('huella'), son('acumula')]).toEqual([0, 0, 3, 0]); expect(dice.at(-1)).toContain(`Conservas ${furia} de Furia`); }
});
test('Carbón y piedra: tres casillas, escudo ignorado por nivel y el elemento solo bajo él', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { de, son, dice } = ensayo((c, p, d) => ensayarCarbon(c, p, 'superior', nivel, d));
    expect(de('abanico')[0][1]).toHaveLength(3); expect(de('abanico')[0][2]).toBe(nivel); expect(de('atraviesa').map((x) => x[1])).toEqual([[], [1, .5], [1, 1]][nivel - 1]);
    expect(de('terreno').map((x) => [largo(x[1]), x[2]])).toEqual(nivel === 1 ? [] : [[0, LAVA[nivel - 1]]]); expect([son('rastro'), son('acumula')]).toEqual([0, 3]); expect(dice.some((x) => x.includes('Furia 3/3 · +3 de experiencia'))).toBe(true);
  }
});
test('Carbón y piedra: el humo suma un estado por nivel y el rastro cae antes de recitar', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { de, son, nombres } = ensayo((c, p, d) => ensayarCarbon(c, p, 'inferior', nivel, d));
    expect(de('estado').map((x) => x[2])).toEqual(['desventaja', 'inmovil', 'herido'].slice(0, nivel)); expect(de('rastro').map((x) => x[2])).toEqual(Array(nivel > 1 ? 3 : 0).fill(['', 'tierra', 'lava'][nivel - 1]));
    expect(son('sujeta')).toBe(Number(nivel > 1)); expect(son('terreno')).toBe(0); expect(nombres.lastIndexOf('rastro')).toBeLessThan(nombres.indexOf('conjura'));
  }
});
test('Roca fundida: el ataque deja su elemento bajo el enemigo, y desde el 2 lo hiere', () => {
  for (const nivel of [1, 2, 3] as const) {
    const { de, dice } = ensayo((c, p, d) => ensayarRoca(c, p, 'superior', nivel, d));
    expect(de('terreno').map((x) => x[2])).toEqual(nivel === 1 ? [] : [LAVA[nivel - 1]]);
    expect(de('golpea')).toHaveLength(nivel === 2 ? 2 : 1);
    expect(de('rocaEnMaza')).toHaveLength(nivel === 3 ? 1 : 0);
    expect(de('armarRoca')).toHaveLength(nivel === 3 ? 0 : 1);
    expect(de('rompe')).toHaveLength(nivel === 3 ? 0 : 1);
    if (nivel === 3) expect(de('terreno')[0][1]).toEqual(de('rocaEnMaza')[0][1]);
    else expect(de('armarRoca')[0][2]).toBe(nivel === 2 ? .44 : undefined);
    if (nivel === 2) {
      const blanco = de('golpea')[1][1] as THREE.Vector3;
      expect(de('terreno')[0][1]).toEqual(blanco.clone().setY(0));
    }
    expect(de('estado').map((x) => x[2])).toEqual(nivel === 1 ? [] : ['herido']); expect(dice.some((x) => x.includes('salta'))).toBe(nivel === 3);
  }
});
test.each([1, 2])('Roca nivel %i se quiebra al contacto y las esquirlas se separan del arma', (nivel) => {
  const efectos = new Efectos(), maza = new THREE.Vector3(.5, 1.4, 0), llama = nivel === 2;
  const c = { efectos, yo: { maza, raiz: new THREE.Group() }, despues: () => {} } as unknown as Campo;
  const piedra = armarRoca(c, .9, llama ? .44 : undefined);
  const m = efectos.grupo.children.find((o) => o instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  const matriz = new THREE.Matrix4(), posicion = (i: number) => {
    m.getMatrixAt(i, matriz);
    return new THREE.Vector3().setFromMatrixPosition(matriz);
  };
  const calor = () => (m.material as THREE.ShaderMaterial).uniforms.brasa.value;
  efectos.actualizar(.38); expect(calor()).toBe(0);
  maza.set(1, 1.1, 0); efectos.actualizar(.44);
  expect(posicion(0).distanceTo(maza)).toBeLessThan(.001);
  expect(calor() > 0).toBe(llama);
  piedra.rompe(); efectos.actualizar(.08);
  posicion(0); expect(new THREE.Vector3().setFromMatrixScale(matriz).x).toBeLessThan(.001);
  const antes = posicion(1);
  maza.x = -4; efectos.actualizar(.12);
  expect(posicion(1).distanceTo(antes)).toBeGreaterThan(.05);
  expect(posicion(1).distanceTo(maza)).toBeGreaterThan(3);
  efectos.actualizar(2); expect(m.parent).toBeNull();
});
test('Roca arcana sigue el arma hasta el contacto y se funde sobre la casilla aunque se retire la maza', () => {
  const efectos = new Efectos(), maza = new THREE.Vector3(-2, 3, .4), pie = new THREE.Vector3(2, 0, 0);
  const c = { efectos, yo: { maza, raiz: new THREE.Group() } } as unknown as Campo;
  let k = 0;
  rocaEnMaza(c, pie, .52, () => k);
  const m = efectos.grupo.children.find((o) => o instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  const matriz = new THREE.Matrix4(), centro = new THREE.Vector3();
  const actualiza = (dt: number) => {
    efectos.actualizar(dt); m.getMatrixAt(0, matriz); centro.setFromMatrixPosition(matriz);
  };
  k = .5; actualiza(.26); expect(centro.distanceTo(maza)).toBeLessThan(.001);
  maza.set(1, .52, -.3); k = 1; actualiza(.26); expect(centro.distanceTo(maza)).toBeLessThan(.001);
  maza.set(-1, 2, 0); actualiza(.28);
  expect(centro.distanceTo(pie)).toBeLessThan(.1);
  const tam = new THREE.Vector3().setFromMatrixScale(matriz);
  expect(tam.y).toBeLessThan(tam.x * .15);
  actualiza(1); expect(m.parent).toBeNull();
});
test('Roca fundida: toma dos cartas, y solo el segundo conjuro deja Fuego bajo él', () => {
  const { de, son, pide, dice } = ensayo((c, p, d) => ensayarRoca(c, p, 'inferior', 1, d)), en = pide.findIndex(([n]) => n === 'terreno');
  expect([son('recupera'), son('usa'), son('fin')]).toEqual([2, 3, 1]); expect(de('terreno').map((x) => [largo(x[1]), x[2]])).toEqual([[0, 'fuego']]); expect(pide.slice(0, en).filter(([n]) => n === 'usa')).toHaveLength(2); expect(dice.at(-1)).toContain('Furia 3/3 · 2 de experiencia');
});
test('Erupción: una bomba por enemigo adyacente, Fuego bajo él y la Furia en cero', () => {
  const { de, dice, nombres } = ensayo((c, p, d) => ensayarErupcion(c, p, d));
  expect(nombres.slice(0, 2)).toEqual(['comprime', 'erupcion']); expect(de('erupcion')[0][1]).toHaveLength(4); expect(de('terreno').map((x) => [largo(x[1]), x[2]])).toEqual([[0, 'fuego']]); expect(dice.at(-1)).toContain('Furia 0/3 · Sin usar carta');
});
