import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import mazo from '../impresion/baluarte/mazo.json';
import cronista from '../impresion/cronista/mazo.json';
import actuales from '../src/datos/estados.json';
import botin from '../src/datos/vigente/botin.json';
import { combinaciones, solos } from '../src/datos/vigente/combinaciones.json';
import conjuros from '../src/datos/vigente/conjuros.json';
import estados from '../src/datos/vigente/estados.json';

// Las reglas del manual vigente viven aquí y en el GDD. Si solo se cambia una, estas pruebas avisan.
const gdd = readFileSync('GDD.md', 'utf8'), par = (de: string[]) => [...de].sort().join('+');
const celdas = (l: string) => l.split('|').slice(1, -1).map((c) => c.trim());

test('cada pareja de elementos da una combinación, y solo una', () => {
  const seis = ['fuego', 'agua', 'tierra', 'aire', 'luz', 'oscuridad'];
  const parejas = seis.flatMap((a, i) => seis.slice(i + 1).map((b) => par([a, b])));
  expect(combinaciones.map((c) => par(c.de)).sort()).toEqual(parejas.sort());
  expect(new Set(combinaciones.map((c) => c.id)).size).toBe(15);
  for (const c of combinaciones) expect(!!c.despues, c.id).toBe(c.de.includes('luz') || c.de.includes('oscuridad'));
});

test('todo estado que da el terreno existe', () => {
  const hay = { ...actuales, ...estados };
  type Cuando = { estado?: string; quita?: string };
  const terrenos: { id: string; alFormarse?: Cuando; alEntrar?: Cuando; alTerminar?: Cuando }[] = [...solos, ...combinaciones];
  for (const t of terrenos) for (const e of [t.alFormarse, t.alEntrar, t.alTerminar]) if (e?.estado) expect(hay, t.id).toHaveProperty(e.estado);
  expect(Object.keys(estados).filter((e) => e in actuales)).toEqual([]);
});

test('las combinaciones coinciden con el GDD', () => {
  const filas = gdd.split('\n').filter((l) => /^\| \p{L}+ \+ \p{L}+ \|/u.test(l)).map(celdas);
  expect(filas).toHaveLength(15);
  for (const [mezcla, nombre] of filas) expect(combinaciones.find((c) => par(c.de) === par(mezcla.toLowerCase().split(' + ')))?.nombre, mezcla).toBe(nombre);
});

test('el daño y el escudo por verso coinciden con el GDD', () => {
  for (const n of conjuros.niveles) {
    const fila = gdd.split('\n').filter((l) => l.startsWith(`| ${n.nombre} |`)).map(celdas);
    expect(fila).toHaveLength(1);
    expect(fila[0].slice(2).map(Number)).toEqual([n.proyectil, n.escudo, n.area]);
  }
});

test('Maldición y Bendición ponen los límites que dice el GDD', () => {
  expect(gdd).toContain(`no puede sacar más de ${estados.maldicion.maximo};`);
  expect(gdd).toContain(`no puede sacar menos de ${estados.bendicion.minimo};`);
});

test('las cartas de los héroes solo dejan terreno que existe', () => {
  const terreno = new Set(['', 'eleccion', ...combinaciones.flatMap((c) => [c.id, ...c.de])]);
  type Mitad = { elemento?: string; niveles?: { elemento: string }[] };
  for (const c of [...mazo.cartas, ...cronista.cartas]) for (const m of [c.superior, c.inferior] as Mitad[])
    for (const e of [m.elemento ?? '', ...(m.niveles ?? []).map((n) => n.elemento)]) expect(terreno.has(e), c.nombre).toBe(true);
});

test('cada verso de los héroes lleva su pronunciación y su significado', () => {
  type Mitad = { tipo?: string; niveles?: { verso: string; lectura: string; significado: string }[] };
  for (const c of [...mazo.cartas, ...cronista.cartas]) for (const m of [c.superior, c.inferior] as Mitad[])
    if (m.tipo === 'conjuro') for (const n of m.niveles!) for (const k of ['verso', 'lectura', 'significado'] as const) expect(n[k], `${c.nombre}: ${n.verso}`).toMatch(/\S/);
});

test('una mitad solo se recita si los versos la mejoran', () => {
  type Mitad = { tipo?: string; niveles?: { valor: number; texto: string }[] };
  for (const c of [...mazo.cartas, ...cronista.cartas]) for (const m of [c.superior, c.inferior] as Mitad[])
    if (m.tipo === 'conjuro') expect([m.niveles!.at(-1)!.valor, m.niveles!.at(-1)!.texto], c.nombre).not.toEqual([m.niveles![0].valor, m.niveles![0].texto]);
});

test('una moneda pide terminar el turno; un cofre se abre con entrar', () => {
  expect([botin.monedas.alEntrar, botin.monedas.alTerminarTurno]).toEqual([false, true]);
  expect([botin.cofres.alEntrar, botin.cofres.losAbrenEnemigos]).toEqual([true, false]);
});
