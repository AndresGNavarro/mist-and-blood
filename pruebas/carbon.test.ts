import { expect, test } from 'vitest';
import { alcanceHumo, carbon, conjuroCarbon, conjuroHumo, resolverCarbon, resolverHumo } from '../src/reglas/carbon.ts';
import { clave, girar } from '../src/reglas/hexagonos.ts';

const yo = { x: 0, y: 0 }, { area } = resolverCarbon(1, yo, [], 0), ruta = [1, 2, 3].map((x) => ({ x, y: 0 }));
test('los números de Carbón y piedra salen de su carta', () => {
  expect(carbon.iniciativa).toBe(73);
  expect(([1, 2, 3] as const).map(conjuroCarbon).map((c) => [c.dano, c.elemento, c.ignora])).toEqual([[4, '', 0], [4, 'fuego', 2], [4, 'lava', 4]]);
  expect(([1, 2, 3] as const).map(conjuroHumo).map((c) => [c.pasos, c.elemento, c.estados])).toEqual([[3, '', ['desventaja']], [3, 'tierra', ['desventaja', 'inmovil']], [3, 'lava', ['desventaja', 'inmovil', 'herido']]]);
  expect(carbon.inferior.comun).toContain(`Alcance ${alcanceHumo}`);
});
test('alcanza sus tres casillas, y cada enemigo da Furia y experiencia aunque su escudo aguante', () => {
  expect(area.map(clave)).toEqual(['0,-1', '1,0', '0,1']);
  const rivales = [{ ...area[0], escudo: 4 }, { ...area[1], escudo: 2 }, area[2], { x: -1, y: 0 }];
  expect(([1, 2, 3] as const).map((n) => resolverCarbon(n, yo, rivales, 0).golpes.map((g) => g.dano))).toEqual([[0, 2, 4], [2, 4, 4], [4, 4, 4]]);
  expect(resolverCarbon(1, yo, rivales, 0)).toMatchObject({ furia: 3, experiencia: 3, olvidada: true });
  expect(resolverCarbon(1, yo, rivales.slice(0, 1), 0)).toMatchObject({ furia: 1, experiencia: 1 }); expect(resolverCarbon(3, yo, rivales, 2).furia).toBe(3);
});
test('el dibujo se puede girar sin perder su forma', () => {
  expect(girar(['1,0'], 1)).toEqual(['0,1']); expect(girar(carbon.superior.area, 6)).toEqual(carbon.superior.area); expect(girar(carbon.superior.area, -1)).toEqual(['0,-1', '1,-1', '1,0']);
  expect(resolverCarbon(1, yo, [], 0, undefined, -1).area.map(clave)).toEqual(['-1,-1', '0,-1', '1,0']);
});
test('el humo se lanza al terminar de moverse, a dos casillas o menos', () => {
  expect(resolverHumo(3, ruta, { x: 5, y: 0 })).toMatchObject({ alcanza: true, estados: ['desventaja', 'inmovil', 'herido'] });
  expect(resolverHumo(3, ruta, { x: 6, y: 0 })).toMatchObject({ alcanza: false, estados: [] });
  expect(([1, 2, 3] as const).map((n) => resolverHumo(n, ruta, { x: 5, y: 0 }).rastro.length)).toEqual([0, 3, 3]);
});
