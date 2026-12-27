import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import apertura from '../src/datos/escenas/apertura.json';
import guion from '../src/datos/escenas/encuentro.json';
import presentacion from '../src/datos/escenas/presentacion.json';
import voces from '../src/datos/voces.json';
import { CERCA } from '../src/reglas/encuentro.ts';
import { archivo, lectura } from '../src/reglas/narracion.ts';

const pueblo = [...guion.camino.map((c) => c.texto), ...Object.values(guion.narracion)];
const todo: { texto: string; quien?: string }[] = [...presentacion.momentos, ...apertura.momentos, ...pueblo.map((texto) => ({ texto }))];

test('cada texto del narrador se lee de un vistazo y tiene su propia grabación', () => {
  for (const t of pueblo) expect(t.length, t).toBeLessThanOrEqual(100);
  expect(new Set(todo.map((m) => archivo(m.texto, m.quien))).size).toBe(todo.length);
});
test('da tiempo de leer: nunca más de 17 letras por segundo', () => {
  for (const { texto } of todo) { expect(lectura(texto)).toBeGreaterThanOrEqual(2.4); expect(texto.length / lectura(texto), texto).toBeLessThan(17); }
});
test('por el camino, los textos salen en orden y antes del encuentro', () => {
  const faltan = guion.camino.map((c) => c.faltan);
  expect(faltan).toEqual([...faltan].sort((a, b) => b - a)); for (const f of faltan) expect(f).toBeGreaterThan(CERCA + 2);
  expect(Object.keys(guion.narracion)).toEqual(Object.keys(guion.tomas));
});
test('las grabaciones que hay corresponden a un texto y su archivo existe', () => {
  const claves = new Set(todo.map((m) => archivo(m.texto, m.quien)));
  for (const v of Object.keys(voces)) { expect(claves.has(v), v).toBe(true); expect(existsSync(`public/voces/${v}.mp3`), v).toBe(true); }
});
