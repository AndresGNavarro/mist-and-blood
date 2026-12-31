import { expect, test } from 'vitest';
import { terminarTurno, tirarConEstados, type Estados } from '../src/reglas/estados.ts';
import { TerrenosSimulador } from './terrenosSimulador.ts';

for (const [otro, compuesto, estado, caras] of [
  ['fuego', 'fulgor', 'bendicion', [18, 19, 20]],
  ['oscuridad', 'eclipse', 'maldicion', [1, 2, 3]],
] as const) {
  test(`${compuesto} se forma en ambos órdenes, afecta al ocupante y a quien entra después`, () => {
    for (const [a, b] of [['luz', otro], [otro, 'luz']] as const) {
      const suelo = new TerrenosSimulador(), ocupante: Estados = {}, visitante: Estados = {};
      suelo.dejar(2, 'agua', 1, 1);
      expect(suelo.dejar(1, a, 1, 2)).toBeUndefined();
      const creado = suelo.dejar(1, b, 1, 3);
      expect(creado).toBe(compuesto);
      expect(suelo.base(2)).toBe('agua');
      expect(suelo.aplicar(1, ocupante, creado)).toEqual([estado]);
      suelo.terminarRonda(1);
      expect(suelo.aplicar(1, visitante)).toEqual([estado]);
      suelo.terminarRonda(2);
      expect(suelo.aplicar(1, {})).toEqual([]);
      for (const quien of [ocupante, visitante]) {
        terminarTurno(quien);
        expect([0, 0.5, 0.99].map(x => tirarConEstados({ ...quien }, false, () => x))).toEqual(caras);
        expect(tirarConEstados(quien, false, () => 0.5)).toBe(caras[1]);
        expect(tirarConEstados(quien, false, () => 0.5)).toBe(11);
      }
    }
  });
}

test('renovar no vuelve a aplicar el estado y gastar un compuesto conserva el otro', () => {
  const suelo = new TerrenosSimulador(), quien: Estados = {};
  suelo.dejar(1, 'luz', 1, 1);
  suelo.dejar(1, 'fuego', 1, 2);
  suelo.dejar(1, 'luz', 1, 3);
  const nuevo = suelo.dejar(1, 'oscuridad', 1, 4);
  expect(suelo.aplicar(1, {}, nuevo)).toEqual(['maldicion']);
  expect(suelo.aplicar(1, quien)).toEqual(['bendicion', 'maldicion']);
  expect(tirarConEstados(quien, false, () => 0.5)).toBe(11);
  expect(quien).toEqual({});
  suelo.dejar(1, 'fuego', 2, 5);
  expect(suelo.dejar(1, 'luz', 2, 6)).toBeUndefined();
  expect(suelo.gastable(6, () => true, 'fuego')).toBeUndefined();
  suelo.quitar(suelo.gastable(6, () => true, 'oscuridad')!);
  suelo.terminarRonda(2);
  expect(suelo.aplicar(1, {})).toEqual(['bendicion']);
  suelo.terminarRonda(3);
  expect(suelo.casillas.size).toBe(0);
});
