import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import cartas from '../src/datos/cartas.json';
import { animacion, type Accion } from '../src/reglas/acciones.ts';

const animaciones = (heroe: string): string[] => {
  const b = readFileSync(`public/heroes/${heroe}.glb`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).animations.map((a: { name: string }) => a.name);
};
const mitades = cartas.baluarte.flatMap((c) => [c.superior, c.inferior] as Accion[]);

test('cada mitad de las cartas del Baluarte tiene su propia animación', () => {
  const nombres = mitades.map(animacion);
  expect(new Set(nombres).size).toBe(mitades.length);
  expect(animaciones('baluarte')).toEqual(expect.arrayContaining([...nombres, 'firme']));
});
test('todos los personajes traen las tres animaciones básicas', () => {
  for (const h of ['baluarte', 'ballestera', 'cronista', 'velada']) expect(animaciones(h)).toEqual(expect.arrayContaining(['reposo', 'caminar', 'golpe']));
});
