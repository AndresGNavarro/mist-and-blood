import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import taberna from '../src/datos/escenarios/taberna.json';
import guion from '../src/datos/escenas/apertura.json';
import type { Momento, Suceso } from '../src/mundo/apertura.ts';
import { parroquianos } from '../src/reglas/taberna.ts';

const momentos = guion.momentos as Momento[];
const clips = (archivo: string): string[] => { const b = readFileSync(`public/heroes/${archivo}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')).animations.map((a: { name: string }) => a.name); };
const SUCESOS: Record<Suceso, true> = { cena: true, pregunta: true, golpe: true, ventana: true, niebla: true, soplo: true, acero: true, miradas: true, quinta: true, cuida: true, atranca: true, amenaza: true, aleja: true, acude: true, planta: true };

test('cada momento tiene un texto que se lee de un vistazo y lo dice alguien que está en la escena', () => {
  for (const { texto, quien } of momentos) {
    expect(texto.length, texto).toBeGreaterThan(0); expect(texto.length, texto).toBeLessThanOrEqual(quien ? 110 : 150);
    if (quien) expect(['Mencía', 'Baluarte', 'Ballestera', 'Cronista', 'Velada', 'Alguien'], texto).toContain(quien);
  }
});

test('todo lo que pasa se sabe hacer, pasa una vez y en su orden', () => {
  const pasa = momentos.flatMap((m) => m.pasa ?? []);
  for (const s of pasa) expect(Object.keys(SUCESOS)).toContain(s);
  for (const s of Object.keys(SUCESOS)) expect(pasa.filter((p) => p === s).length, s).toBeGreaterThanOrEqual(1);
  const orden = (['golpe', 'niebla', 'soplo', 'acero', 'quinta', 'atranca', 'amenaza', 'aleja', 'acude', 'planta'] as Suceso[]).map((s) => pasa.indexOf(s));
  expect(orden).toEqual([...orden].sort((a, b) => a - b));
});

test('la cámara empieza colocada y nunca se mete en el piso ni se va del cuarto', () => {
  expect(momentos[0].toma).toBeDefined();
  for (const { toma: t, texto } of momentos) if (t) {
    expect(t.mira, texto).toHaveLength(3); expect(t.alza, texto).toBeGreaterThan(2); expect(t.alza, texto).toBeLessThan(80);
    expect(t.lejos + (t.entra ?? 0), texto).toBeGreaterThan(3); expect(t.lejos, texto).toBeLessThan(45);
    expect(Math.abs(t.mira[0]), texto).toBeLessThan(taberna.cuarto.ancho / 2 + 1); expect(Math.abs(t.mira[2]), texto).toBeLessThan(taberna.cuarto.fondo / 2 + 1);
  }
});

test('están todos los gestos y sonidos de la escena', () => {
  for (const c of ['susto', 'encoger', 'callar', 'helarse', 'poner', 'asomarse', 'tapar', 'cerrojo']) expect(clips('apertura_gente')).toContain(c);
  for (const h of ['baluarte', 'ballestera', 'cronista', 'velada']) expect(clips(`apertura_${h}`)).toContain('alerta');
  expect(clips('apertura_ballestera')).toContain('detener');
  for (const s of ['golpe', 'quiebre', 'ventana', 'soplo', 'acero', 'botas', 'cuerda']) expect(existsSync(`public/sonidos/${s}.mp3`), s).toBe(true);
});

test('después de la escena todos tienen algo nuevo que decir, y cabe en su ventanita', () => {
  for (const p of [...parroquianos, { nombre: 'El gato', ...taberna.gato }]) {
    expect(p.tras?.length, p.nombre).toBeGreaterThanOrEqual(2);
    for (const [modo, texto] of p.tras!) { expect(['dice', 'piensa']).toContain(modo); expect(texto.length, texto).toBeLessThanOrEqual(76); expect(p.frases!.map((f) => f[1])).not.toContain(texto); }
  }
});
