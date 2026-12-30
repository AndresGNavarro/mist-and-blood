import { expect, test } from 'vitest';
import { leerDado } from '../src/reglas/combate.ts';
import { vecinas } from '../src/reglas/hexagonos.ts';
import { clavar, danoEsquirla, esquirlas, furiaPuas, golpePuas, pasosPuas, puas, romperPuas } from '../src/reglas/puas.ts';

const yo = { x: 0, y: 0 };
test('los números de Púas de obsidiana salen de su carta', () => {
  expect(puas.iniciativa).toBe(65); expect(puas.superior.titulo).toBe(`Golpear ${golpePuas}`); expect(puas.inferior.titulo).toBe(`Mover ${pasosPuas}`);
  expect(puas.superior.texto).toBe(`El enemigo queda herido y no puede curarse. | Acumula ${furiaPuas} de furia y, cuando muera, acumula furia otra vez.`);
  expect(puas.inferior.texto).toBe(`| 1 enemigo adyacente recibe ${danoEsquirla} de daño, y otro más por cada punto de furia que tengas.`);
});
test('clava, hiere, y da la tercera Furia cuando el enemigo muere', () => {
  const r = clavar(0, 8); expect(r).toEqual({ dano: 5, vida: 3, herido: true, puedeCurarse: false, furia: 2, experiencia: 2, olvidada: false });
  expect(romperPuas(r.furia)).toEqual({ furia: 3, olvidada: true });
  expect(clavar(0, 5)).toMatchObject({ vida: 0, furia: 3, olvidada: true }); expect(clavar(2, 8).furia).toBe(3);
  expect(clavar(0, 8, leerDado(1))).toMatchObject({ dano: 0, vida: 8, furia: 2 });
});
test('alcanza a uno, y a otro más por punto de Furia, solo entre los adyacentes', () => {
  const cerca = vecinas(yo), lejos = { x: 2, y: 0 };
  expect([0, 1, 2, 3].map((f) => esquirlas(yo, cerca, f).length)).toEqual([1, 2, 3, 4]);
  expect(esquirlas(yo, [lejos, cerca[0]], 3)).toEqual([cerca[0]]);
});
