import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import efectos from '../src/datos/efectos.json';
import { EN_PARAJE, EN_PUEBLO, FRENA, TANIDOS, VEN } from '../src/mundo/puestas.ts';
import { cortes, paradas } from '../src/mundo/recorrido.ts';
import { archivo } from '../src/reglas/narracion.ts';
import voces from '../src/datos/voces.json';

const voz = (texto: string) => (voces as Record<string, number>)[archivo(texto)] + 0.7; // lo que dura de verdad, con su grabación

test('cada toma tiene su corte, en orden, y dura lo suficiente para verse', () => {
  for (const p of paradas) {
    const c = [...cortes(p), 1], dura = voz(p.texto); expect(c.length, p.texto).toBe(p.tomas.length + 1);
    for (let i = 1; i < c.length; i++) expect((c[i] - c[i - 1]) * dura, p.texto).toBeGreaterThan(1);
  }
});
test('todas las puestas en escena existen y se usan', () => {
  const usadas = paradas.flatMap((p) => p.tomas.map((t) => t.puesta)).filter((p) => p !== undefined);
  expect([...new Set(usadas)].sort()).toEqual([...EN_PARAJE, ...EN_PUEBLO].sort());
});
test('lo que pasa en una toma cabe antes de que cambie', () => {
  const dura = (puesta: string) => { const p = paradas.find((q) => q.tomas.some((t) => t.puesta === puesta))!, i = p.tomas.findIndex((t) => t.puesta === puesta), c = [...cortes(p), 1]; return (c[i + 1] - c[i]) * (voz(p.texto) + (p.pausa ?? 0)); };
  expect(dura('silueta')).toBeGreaterThan(VEN + 3); expect(dura('campana')).toBeGreaterThan(TANIDOS.at(-1)! + 0.5); expect(dura('puente')).toBeGreaterThan(FRENA + 1);
});
test('cada efecto y cada ambiente tiene su archivo', () => {
  for (const n of [...Object.keys(efectos.ambientes), ...Object.keys(efectos.sonidos)]) expect(existsSync(`public/sonidos/${n}.mp3`), n).toBe(true);
  for (const p of paradas) if (p.ambiente) expect(Object.keys(efectos.ambientes)).toContain(p.ambiente);
});
