import { expect, test } from 'vitest';
import { alud, atacarConAlud, bonoAlud, extraAlud, golpeAlud, resolverAlud, vidaDebil } from '../src/reglas/alud.ts';
import { leerDado } from '../src/reglas/combate.ts';
import { casillasDe, clave, distancia, vecinas } from '../src/reglas/hexagonos.ts';
import { activar } from '../src/reglas/persistente.ts';

const yo = { x: 0, y: 0 };
test('los números de Alud de piedra salen de su carta', () => {
  expect(alud.iniciativa).toBe(56); expect(alud.superior.titulo).toBe(`Golpear ${golpeAlud}`);
  expect(alud.superior.texto).toBe(`+${extraAlud} contra quien tenga ${vidaDebil} de vida o menos.`);
  expect(alud.inferior.texto).toBe(`+${bonoAlud} a todos tus ataques. | Las próximas 3 veces que venzas a un enemigo atacando, acumula furia.`);
});
test('las casillas de una carta caen junto a quien la usa, en filas pares e impares', () => {
  const todas = ['0,-1', '1,-1', '1,0', '0,1', '-1,1', '-1,0'];
  for (const c of [yo, { x: 3, y: 1 }, { x: -2, y: -3 }]) expect(casillasDe(todas, c).map(clave).sort()).toEqual(vecinas(c).map(clave).sort());
  const [a, b] = resolverAlud(yo, []).area; expect([a, b].map(clave)).toEqual(['0,-1', '1,0']); expect(distancia(a, b)).toBe(1);
});
test('pega en sus dos casillas, y con 2 más a quien tenga 3 de vida o menos', () => {
  const [a, b] = resolverAlud(yo, []).area;
  const { golpes } = resolverAlud(yo, [{ ...a, vida: 6 }, { ...b, vida: 3 }, { x: -1, y: 0, vida: 1 }]);
  expect(golpes.map((g) => [g.extra, g.dano, g.vida, g.vence])).toEqual([[0, 2, 4, false], [2, 4, 0, true]]);
  expect(resolverAlud(yo, [{ ...a, vida: 3, escudo: 3 }]).golpes[0]).toMatchObject({ dano: 1, vida: 2, vence: false });
  expect(resolverAlud(yo, [{ ...a, vida: 3 }], leerDado(1)).golpes[0]).toMatchObject({ dano: 0, vence: false });
});
test('la persistente suma a cada ataque y solo cuenta a quien vence', () => {
  let estado = activar(), r = atacarConAlud(estado, 2, 5); expect(r).toMatchObject({ dano: 3, vida: 2, estado: { usos: 0, furia: 0 } });
  for (const n of [1, 2, 3]) { r = atacarConAlud(estado, 2, 3); estado = r.estado; expect(estado).toEqual({ usos: n, furia: n, experiencia: n, olvidada: n === 3 }); }
  expect(atacarConAlud(estado, 2, 3)).toMatchObject({ dano: 2, vida: 1, estado: { usos: 3 } });
});
