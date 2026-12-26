import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import datos from '../src/datos/escenarios/taberna.json' with { type: 'json' };
import { gente } from '../src/reglas/escenario.ts';
import { camino, centro, clave } from '../src/reglas/hexagonos.ts';
import { cercana, enMueble, libres, muebles, parroquianos, sitios } from '../src/reglas/taberna.ts';

/** Lo que trae un modelo, leído del encabezado del archivo. */
function modelo(archivo: string): { animations: { name: string }[]; nodes: { name: string; extras?: Record<string, unknown> }[] } {
  const b = readFileSync(`public/heroes/${archivo}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
}

test('cada héroe tiene mesa propia y puede llegar a la puerta', () => {
  expect(sitios).toHaveLength(4);
  for (const { x, z } of sitios) {
    expect(muebles.filter((m) => m.de && Math.hypot(m.x - x, m.z - z) < 1)).toHaveLength(1);
    const sale = cercana(x, z), [a, b] = centro(sale);
    expect(Math.hypot(a - x, b - z)).toBeLessThan(2.4);
    expect(camino(sale, datos.puerta.celda, (c) => libres.has(clave(c)))).not.toBeNull();
  }
});

test('hay lugar para que los cuatro se levanten a la vez', () => {
  const ocupadas = new Set<string>();
  for (const { x, z } of sitios) ocupadas.add(clave(cercana(x, z, ocupadas)));
  expect(ocupadas.size).toBe(4);
});

test('nadie está encima de un mueble ni de otra persona, y quien va y viene no los atraviesa', () => {
  const quietos = [...parroquianos.filter((p) => !p.ruta).map((p) => ({ n: p.nombre, x: p.x!, z: p.z! })), ...sitios.map((s, i) => ({ n: `héroe ${i}`, ...s }))];
  for (const p of quietos) {
    expect(muebles.filter((m) => m.tipo !== 'banca' && enMueble(m, p.x, p.z)).map((m) => `${p.n} en ${m.tipo}`)).toEqual([]);
    expect(quietos.filter((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 0.7).map((q) => `${p.n} con ${q.n}`)).toEqual([]);
  }
  for (const p of parroquianos.filter((q) => q.ruta)) for (let i = 1; i < p.ruta!.length; i++) for (let t = 0; t <= 1; t += 0.05) {
    const [a, b] = [p.ruta![i - 1], p.ruta![i]], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    expect(muebles.filter((m) => enMueble(m, x, z, 0.15)).map((m) => `${p.nombre} cruza ${m.tipo}`)).toEqual([]);
    expect(quietos.filter((q) => Math.hypot(q.x - x, q.z - z) < 0.6).map((q) => `${p.nombre} choca con ${q.n}`)).toEqual([]);
  }
});

test('todos los del pueblo y la taberna tienen algo que decir, y cabe en su ventanita', () => {
  for (const p of [...gente, ...parroquianos, { nombre: 'El gato', frases: datos.gato.frases }]) {
    expect(p.nombre, JSON.stringify(p)).toBeTruthy(); expect(p.frases!.length).toBeGreaterThanOrEqual(2);
    for (const [modo, texto] of p.frases!) { expect(['dice', 'piensa']).toContain(modo); expect(texto.length, texto).toBeLessThanOrEqual(76); }
  }
});

test('los modelos traen a cada quien y todo lo que hacen', () => {
  const m = modelo('parroquianos'), clips = m.animations.map((a) => a.name), nodos = m.nodes.map((n) => n.name);
  for (const p of parroquianos) { expect(nodos).toContain(p.quien); expect(clips).toContain(p.hace); if (p.espera) expect(clips).toContain(p.espera); }
  for (const h of ['baluarte', 'ballestera', 'cronista', 'velada']) expect(modelo(`sentado_${h}`).animations.map((a) => a.name)).toEqual(['sentado']);
});
