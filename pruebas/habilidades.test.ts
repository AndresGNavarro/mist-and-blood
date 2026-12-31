import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import cartas from '../src/datos/cartas.json';
import enemigos from '../src/datos/enemigos.json';
import { animacion, type Accion, type Practicante } from '../src/reglas/acciones.ts';
import { ANIMACIONES } from '../src/reglas/enemigos.ts';

const animaciones = (heroe: string): string[] => {
  const b = readFileSync(`public/heroes/${heroe}.glb`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).animations.map((a: { name: string }) => a.name);
};
const mitades = (heroe: Practicante) => cartas[heroe].flatMap((c) => [c.superior, c.inferior] as Accion[]);

test('cada mitad de las cartas del Baluarte tiene su propia animación', () => {
  const nombres = mitades('baluarte').map((a) => animacion('baluarte', a));
  expect(new Set(nombres).size).toBe(nombres.length);
  expect(animaciones('baluarte')).toEqual(expect.arrayContaining([...nombres, 'firme', 'cosecha', 'magma', 'corazon', 'latido', 'quebranto', 'tragar', 'alud', 'izar', 'mazazo', 'reves', 'avivar', 'empalar', 'erizar', 'fraguar', 'erupcion', ...['temblor', 'crater', 'paso', 'carbon', 'humo', 'roca'].flatMap((n) => [`${n}_debil`, n, `${n}_potente`])]));
});
test('las cartas del Cronista solo repiten animación cuando dicen lo mismo', () => {
  const dicen = new Map<string, string>();
  for (const a of mitades('cronista')) { const n = animacion('cronista', a), igual = JSON.stringify(a); expect(dicen.get(n) ?? igual).toBe(igual); dicen.set(n, igual); }
  expect(dicen.size).toBe(13);
  expect(animaciones('cronista')).toEqual(expect.arrayContaining([...dicen.keys()]));
});
test('cada mitad de las cartas de la Ballestera y la Velada tiene su propia animación', () => {
  for (const h of ['ballestera', 'velada'] as const) {
    const nombres = mitades(h).map((a) => animacion(h, a));
    expect(new Set(nombres).size).toBe(16);
    expect(animaciones(h)).toEqual(expect.arrayContaining(nombres));
  }
});
test('cada hechizo tiene un gesto para la voz débil, otro para la normal y otro para la potente', () => {
  for (const h of ['baluarte', 'cronista', 'ballestera', 'velada'] as const) {
    const n = mitades(h).filter((a) => a.tipo === 'hechizo').map((a) => animacion(h, a));
    expect(animaciones(h)).toEqual(expect.arrayContaining(n.flatMap((x) => [`${x}_debil`, x, `${x}_potente`])));
  }
});
test('todos los personajes traen las tres animaciones básicas', () => {
  for (const h of ['baluarte', 'ballestera', 'cronista', 'velada', 'bandido', 'jefe', 'farolero', 'surcador']) expect(animaciones(h)).toEqual(expect.arrayContaining(['reposo', 'caminar', 'golpe']));
});
test('cada habilidad del bandido y de su jefe tiene su propia animación', () => {
  for (const q of ['bandido', 'jefe'] as const) {
    const nombres = [...new Set(enemigos[q].acciones.map((a) => a.nombre))], hace = nombres.map((n) => ANIMACIONES[q][n]);
    expect(Object.keys(ANIMACIONES[q]).sort()).toEqual(nombres.sort());
    expect(new Set(hace).size).toBe(nombres.length);
    expect(animaciones(q)).toEqual(expect.arrayContaining(hace));
  }
});
