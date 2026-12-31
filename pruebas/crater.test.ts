import { expect, test } from 'vitest';
import { alcanceCrater, atraer, conjuroCrater, crater, curaCrater, curarse, resolverCrater, tiraCrater } from '../src/reglas/crater.ts';
import { distancia, vecinas } from '../src/reglas/hexagonos.ts';

const yo = { x: 0, y: 0 }, [a, b, c] = vecinas(yo), lejos = { x: 2, y: 0 };

test('los números de Boca del cráter salen de su carta', () => {
  expect(crater.iniciativa).toBe(53);
  expect(([1, 2, 3] as const).map(conjuroCrater).map((n) => [n.versos.length, n.cura, n.bocados, n.dano, n.elemento])).toEqual([[1, 4, 0, 0, ''], [2, 5, 1, 1, 'fuego'], [3, 6, 2, 1, 'lava']]);
  expect(crater.inferior.titulo).toBe(`Atraer ${tiraCrater}`);
  expect(crater.inferior.texto).toBe(`A un enemigo a ${alcanceCrater} casillas o menos. | Cúrate ${curaCrater}.`);
});
test('cura sin pasar de la vida máxima, aunque no haya a quién morder', () => {
  expect(([1, 2, 3] as const).map((n) => resolverCrater(n, yo, [], 2, 10).vida)).toEqual([6, 7, 8]);
  expect(resolverCrater(3, yo, [a, b], 8, 10).vida).toBe(10);
  expect(resolverCrater(3, yo, [lejos], 2, 10)).toMatchObject({ mordidos: [], terreno: undefined });
  expect([curarse(5, 10), curarse(9, 10)]).toEqual([7, 10]);
});
test('muerde a ninguno, a uno o a dos, y el elemento cae solo bajo el primero', () => {
  expect(resolverCrater(1, yo, [a, b, c], 2, 10)).toMatchObject({ mordidos: [], terreno: undefined });
  expect(resolverCrater(2, yo, [a, b, c], 2, 10)).toMatchObject({ mordidos: [{ celda: a, dano: 1, quema: 0 }], terreno: 'fuego' });
  expect(resolverCrater(3, yo, [lejos, a, b, c], 2, 10)).toMatchObject({ mordidos: [{ celda: a, dano: 1, quema: 1 }, { celda: b, dano: 1, quema: 0 }], terreno: 'lava' });
});
test('atraer acerca un paso a la vez y se detiene junto al Baluarte o ante lo que estorba', () => {
  expect(atraer(yo, { x: 3, y: 0 }, tiraCrater)).toEqual([{ x: 2, y: 0 }, { x: 1, y: 0 }]);
  expect(atraer(yo, { x: 2, y: 0 }, tiraCrater)).toEqual([{ x: 1, y: 0 }]);
  expect(atraer(yo, a, tiraCrater)).toEqual([]);
  expect(atraer(yo, { x: 3, y: 0 }, tiraCrater, (p) => p.x !== 1)).toHaveLength(1);
  for (const v of vecinas({ x: 2, y: 2 })) { const r = atraer(yo, v, 2); r.forEach((p, i) => expect(distancia(p, yo)).toBe(distancia(v, yo) - i - 1)); }
});
