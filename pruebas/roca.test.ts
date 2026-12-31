import { expect, test } from 'vitest';
import { erupcion, puedeErupcion, resolverErupcion } from '../src/reglas/erupcion.ts';
import { vecinas } from '../src/reglas/hexagonos.ts';
import { activar } from '../src/reglas/persistente.ts';
import { conjuroRoca, lanzarConRoca, pasosRoca, puedeLlegar, resolverRoca, roca, tomarUsadas, tomaRoca } from '../src/reglas/roca.ts';

const fila = (...x: number[]) => x.map((n) => ({ x: n, y: 0 }));
test('los números de Roca fundida salen de su carta', () => {
  expect(roca.iniciativa).toBe(79); expect(roca.superior.comun).toContain(`Vade ${pasosRoca}.`); expect(roca.inferior.texto).toContain(`Recipe ${tomaRoca} ex chartis tuis iam usis.`);
  expect(([1, 2, 3] as const).map(conjuroRoca).map((c) => [c.dano, c.elemento, c.hiere, c.pasos, c.salta])).toEqual([[3, '', false, 1, false], [3, 'fuego', true, 1, false], [3, 'lava', true, 2, true]]);
  expect(([1, 2, 3] as const).map((n) => [resolverRoca(n).golpe, resolverRoca(n).quema])).toEqual([[3, 0], [3, 0], [3, 1]]);
});
test('solo saltando pasa por encima de alguien, y nunca cae en una casilla ocupada', () => {
  expect([puedeLlegar(fila(1, 2), fila(1), false), puedeLlegar(fila(1, 2), fila(1), true), puedeLlegar(fila(1, 2), fila(2), true), puedeLlegar(fila(1), [], false)]).toEqual([false, true, false, true]);
});
test('toma dos usadas, y el segundo conjuro deja fuego en lugar de experiencia', () => {
  expect(tomarUsadas(['a', 'b', 'c'])).toEqual(['a', 'b']); expect(tomarUsadas(['a'])).toEqual(['a']);
  let e = activar(); const deja = [1, 2, 3].map(() => { const r = lanzarConRoca(e); e = r.estado; return [r.elemento, e.experiencia, e.furia]; });
  expect(deja).toEqual([['', 1, 1], ['fuego', 1, 2], ['', 2, 3]]); expect(e.olvidada).toBe(true); expect(lanzarConRoca(e)).toEqual({ estado: e, elemento: '' });
});
test('la Erupción pide los tres puntos, los gasta y alcanza a los seis de alrededor', () => {
  const yo = { x: 0, y: 0 }, todos = [...vecinas(yo), { x: 2, y: 0 }];
  expect([0, 1, 2, 3].map(puedeErupcion)).toEqual([false, false, false, true]); expect(resolverErupcion(yo, todos, 2)).toBeNull();
  const r = resolverErupcion(yo, todos, 3)!; expect(r.golpes.map((g) => g.dano)).toEqual(Array(6).fill(erupcion.valor)); expect([r.elemento, r.furia]).toEqual(['fuego', 0]);
  expect(resolverErupcion(yo, [{ ...todos[0], escudo: 1 }], 3)!.golpes[0].dano).toBe(1);
});
