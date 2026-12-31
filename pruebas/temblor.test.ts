import { expect, test } from 'vitest';
import { topeFuria } from '../src/reglas/furia.ts';
import { vecinas } from '../src/reglas/hexagonos.ts';
import { compartirDolor, conjuroTemblor, pasosTemblor, resolverTemblor, temblor, topeDolor } from '../src/reglas/temblor.ts';

const destino = { x: 3, y: 1 };

test('los números de Temblor salen de su carta', () => {
  expect(temblor.iniciativa).toBe(52);
  expect(temblor.superior.texto).toContain(`pierden hasta ${topeDolor} de vida`);
  expect(temblor.inferior.comun).toBe(`Mover ${pasosTemblor}. Tú también recibes ${conjuroTemblor(1).propio} de daño.`);
  const niveles = ([1, 2] as const).map(conjuroTemblor);
  expect(niveles.map((n) => [n.versos.length, n.dano, n.elemento, n.ventaja])).toEqual([[1, 1, '', false], [2, 1, 'tierra', true]]);
  expect(conjuroTemblor(3)).toEqual(conjuroTemblor(2));
});
test('los dos pierden lo mismo, y cada punto propio es uno de Furia hasta tres', () => {
  for (const n of [1, 2, 3, 4]) expect(compartirDolor(n, 10, 6, 0)).toEqual({ pierde: n, vida: 10 - n, vidaEnemigo: 6 - n, furia: Math.min(topeFuria, n), experiencia: 2, olvidada: true });
  expect(compartirDolor(9, 10, 3, 1)).toMatchObject({ pierde: 4, vida: 6, vidaEnemigo: 0, furia: 3 });
  expect(compartirDolor(4, 2, 6, 0)).toMatchObject({ pierde: 2, vida: 0, vidaEnemigo: 2, furia: 2 });
});
test('el temblor alcanza las seis casillas vecinas y nada más', () => {
  const cerca = vecinas(destino), lejos = { x: 0, y: 1 };
  for (const nivel of [1, 2, 3] as const) { const r = resolverTemblor(nivel, destino, [...cerca, lejos, destino]); expect(r.area).toHaveLength(6); expect(r.alcanzados).toEqual(cerca); }
});
