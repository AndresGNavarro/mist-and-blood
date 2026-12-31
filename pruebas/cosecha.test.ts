import { expect, test } from 'vitest';
import { cosecha, conjuroCosecha, curarPorBaja, pasosCosecha, resolverCosecha } from '../src/reglas/cosecha.ts';
import { vecinas } from '../src/reglas/hexagonos.ts';

const destino = { x: 3, y: 1 }, alrededor = vecinas(destino);
const lejos = { x: 0, y: 1 };
const monedas = [destino, ...alrededor, lejos].map((c) => ({ ...c, visible: true }));

test('la iniciativa, los versos acumulados y los bonos coinciden con la carta de Furia', () => {
  expect(cosecha.iniciativa).toBe(41);
  expect(cosecha.inferior.titulo).toBe(`Mover ${pasosCosecha}`);
  const niveles = ([1, 2, 3] as const).map(conjuroCosecha);
  expect(niveles.map((n) => [n.versos.length, n.escudo, n.pasos, n.dano, n.elemento])).toEqual([
    [1, 1, 0, 0, ''], [2, 2, 3, 0, 'tierra'], [3, 3, 3, 1, 'lava'],
  ]);
  expect(niveles[2].versos.slice(0, 2)).toEqual(niveles[1].versos);
  expect(niveles[2].texto).toBe('+ Mover 3\n+ Daño 1 en área');
});

test('Recoger 1 parte del destino e incluye su casilla y toda moneda visible adyacente', () => {
  const oculta = { ...alrededor[2], visible: false };
  const r = resolverCosecha(3, destino, [...monedas, oculta], [], 0);
  expect(r.recogidas).toEqual(monedas.slice(0, -1));
  expect(r.furia).toBe(1);
});

test('el elemento queda en cada casilla que pisa, y en la suya si no se mueve', () => {
  const recorrido = [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, destino].slice(-pasosCosecha);
  const rastro = (n: 1 | 2 | 3, ...camino: (typeof recorrido)[]) => resolverCosecha(n, destino, [], [], 0, ...camino).rastro;
  expect(rastro(1, recorrido)).toEqual([]);
  expect(rastro(2, recorrido)).toEqual(recorrido);
  expect(rastro(3, recorrido)).toEqual(recorrido);
  expect(rastro(3)).toEqual([destino]);
  expect(cosecha.superior.comun).toContain('El elemento queda en tu recorrido.');
});

test('dos o más monedas dan un punto de Furia por conjuro, hasta tres', () => {
  for (const nivel of [1, 2, 3] as const) {
    const furia = (cantidad: number, previa: number) => resolverCosecha(nivel, destino, monedas.slice(0, cantidad), [], previa).furia;
    expect([0, 1, 2, 3].map((n) => furia(n, 1))).toEqual([1, 1, 2, 2]);
    expect(furia(2, 3)).toBe(3);
  }
});

test('solo el arco final alcanza a los enemigos adyacentes', () => {
  const enemigos = [...alrededor, lejos];
  const afectados = (n: 1 | 2 | 3) => resolverCosecha(n, destino, [], enemigos, 0).alcanzados;
  expect(afectados(1)).toEqual([]);
  expect(afectados(2)).toEqual([]);
  expect(afectados(3)).toEqual(alrededor);
});

test('la Lava del Arcano cubre el área de daño completa y conserva las pisadas sin superponerlas', () => {
  const ruta = [lejos, alrededor[0], destino];
  for (const nivel of [1, 2] as const) {
    expect(resolverCosecha(nivel, destino, [], [], 0, ruta).lavaAdicional).toEqual([]);
  }
  const r = resolverCosecha(3, destino, [], alrededor, 0, ruta);
  expect(r.lavaAdicional).toEqual(alrededor.slice(1));
  const lava = [...r.rastro, ...r.lavaAdicional];
  expect(lava).toHaveLength(8);
  for (const c of [lejos, destino, ...r.area]) expect(lava).toContainEqual(c);
  expect(r.alcanzados).toHaveLength(6);
  expect(resolverCosecha(3, destino, [], [], 0).lavaAdicional).toEqual(alrededor);
});

test('la acción inferior cura por cada baja adyacente de esa ronda sin exceder la vida máxima', () => {
  let vida = 14;
  for (const [i, esperada] of [15, 16, 16].entries()) {
    vida = curarPorBaja(destino, alrededor[i], true, vida, 16);
    expect(vida).toBe(esperada);
  }
  expect(curarPorBaja(destino, lejos, true, 10, 16)).toBe(10);
  expect(curarPorBaja(destino, alrededor[0], false, 10, 16)).toBe(10);
});

