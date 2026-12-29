import { expect, test } from 'vitest';
import heroes from '../src/datos/heroes.json';
import niveles from '../src/datos/niveles.json';
import { nivelDe, nivelDeMision, nivelMaximo, pagoDeMision, valoresDeMision, vidaEnNivel, type Dificultad } from '../src/reglas/niveles.ts';

test('el Baluarte empieza con 10 de vida y gana 2 por nivel hasta 26', () => {
  const vidas = Array.from({ length: nivelMaximo }, (_, i) => vidaEnNivel('baluarte', i + 1));
  expect(vidas).toEqual([10, 12, 14, 16, 18, 20, 22, 24, 26]);
  expect(heroes.baluarte.vida).toBe(heroes.baluarte.vidaPorNivel[0]);
});

test('un héroe sin tabla solo tiene vida en el nivel 1', () => {
  expect(vidaEnNivel('cronista', 1)).toBe(heroes.cronista.vida);
  expect(() => vidaEnNivel('cronista', 2)).toThrow('Cronista');
  expect(() => vidaEnNivel('baluarte', 10)).toThrow(RangeError);
  expect(() => vidaEnNivel('baluarte', 0)).toThrow(RangeError);
});

test('se sube justo al llegar a la cantidad y el nivel 9 es el último', () => {
  expect([0, 44, 45, 94, 95, 499, 500, 9999].map(nivelDe)).toEqual([1, 1, 2, 2, 3, 8, 9, 9]);
});

test('el nivel de la misión sale del promedio del grupo entre dos, hacia arriba', () => {
  expect(nivelDeMision([1])).toBe(1);
  expect(nivelDeMision([6, 4, 4, 3])).toBe(3);
  expect((['facil', 'normal', 'dificil', 'muyDificil'] as const).map((d) => nivelDeMision([1, 1], d))).toEqual([0, 1, 2, 3]);
  expect(() => nivelDeMision([])).toThrow(RangeError);
});

test('todo grupo posible, en cualquier dificultad, cae en un nivel con valores', () => {
  for (let n = 1; n <= nivelMaximo; n++)
    for (const d of Object.keys(niveles.dificultad) as Dificultad[]) expect(valoresDeMision(nivelDeMision([n], d))).toBeDefined();
  expect(() => valoresDeMision(8)).toThrow(RangeError);
  niveles.mision.forEach((v, nivel) => expect([v.trampa, v.experiencia]).toEqual([2 + nivel, 4 + 2 * nivel]));
});

test('al terminar, las monedas valen según el nivel y el bono de experiencia es solo por ganar', () => {
  const ganado = { monedas: 3, experiencia: 5 };
  expect(pagoDeMision(1, { ...ganado, gana: true })).toEqual({ oro: 6, experiencia: 11 });
  expect(pagoDeMision(1, { ...ganado, gana: false })).toEqual({ oro: 6, experiencia: 5 });
  expect(pagoDeMision(7, { ...ganado, gana: true })).toEqual({ oro: 18, experiencia: 23 });
});
