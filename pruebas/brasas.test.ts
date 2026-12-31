import { expect, test } from 'vitest';
import { brasas, conjuroBrasas, devolver, golpeBrasas, moverConBrasas, pasosBrasas, resolverBrasas } from '../src/reglas/brasas.ts';
import { activar } from '../src/reglas/persistente.ts';

const ruta = [1, 2, 3, 4].map((x) => ({ x, y: 0 }));
test('los números de Paso de brasas salen de su carta', () => {
  expect(brasas.iniciativa).toBe(60);
  expect(brasas.superior.texto).toBe(`Al final de tu turno, Mover ${pasosBrasas} y Golpear ${golpeBrasas}. | Las próximas 3 veces que te muevas en tu turno, acumula furia.`);
  expect(([1, 2, 3] as const).map(conjuroBrasas).map((c) => [c.pasos, c.elemento, c.represalia, c.golpe])).toEqual([[2, '', 0, 0], [2, 'fuego', 1, 0], [3, 'lava', 0, 2]]);
});
test('el elemento queda en cada casilla que pisa, sin la de salida', () => {
  expect(([1, 2, 3] as const).map((n) => resolverBrasas(n, ruta).rastro.map((c) => c.x))).toEqual([[], [1, 2], [1, 2, 3]]);
});
test('cada movimiento cuenta una vez, y quedarse quieto no gasta un uso', () => {
  let e = moverConBrasas(activar(), 0); expect(e.usos).toBe(0);
  for (const pasos of [3, 1, 2]) e = moverConBrasas(e, pasos);
  expect(e).toEqual({ usos: 3, furia: 3, experiencia: 3, olvidada: true }); expect(moverConBrasas(e, 2)).toBe(e);
});
test('la represalia solo alcanza a quien ataca de cerca, si él sigue en pie', () => {
  expect([devolver(1, 1, 5), devolver(1, 2, 5), devolver(1, 1, 0), devolver(0, 1, 5)]).toEqual([1, 0, 0, 0]);
});
