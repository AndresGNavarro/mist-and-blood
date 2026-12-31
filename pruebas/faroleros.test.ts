import { existsSync, readFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import guion from '../src/datos/escenas/farolero.json';
import { sostenido } from '../src/mundo/desarmar.ts';
import { turnar } from '../src/mundo/pool/sonido.ts';
import { FORMACION } from '../src/reglas/encuentro.ts';
import { acechan, CAE } from '../src/reglas/faroleros.ts';
import { libre } from '../src/reglas/escenario.ts';
import { clave, distancia } from '../src/reglas/hexagonos.ts';
import { lectura } from '../src/reglas/narracion.ts';

const clips = (q: string) => { const b = readFileSync(`public/heroes/${q}.glb`), n = b.readUInt32LE(12); return (JSON.parse(b.toString('utf8', 20, 20 + n)).animations as { name: string }[]).map((a) => a.name); };

describe('La luz: llega El Farolero', () => {
  it('trae más criaturas con más héroes, y la primera es de élite', () => {
    expect([2, 3, 4].map((n) => acechan(n).map((f) => (f.elite ? 'E' : 'n')).join(''))).toEqual(['En', 'Enn', 'EnnE']);
  });
  it('pone a cada criatura en una casilla libre, sola y lejos de los héroes', () => {
    const son = acechan(4).map((f) => f.va); for (const c of son) expect(libre(c), clave(c)).toBe(true);
    expect(new Set([...son, ...FORMACION].map(clave)).size).toBe(son.length + FORMACION.length);
    for (const c of son.slice(1)) for (const h of FORMACION) expect(distancia(c, h)).toBeGreaterThanOrEqual(3);
  });
  it('la primera se queda donde haya caído el último bandido', () => {
    const otra = { x: -1, y: -4 }; expect(acechan(3, otra)[0].va).toEqual(otra); expect(acechan(3)[0].va).toEqual(CAE);
  });
  it('sus textos se leen de un vistazo', () => {
    for (const t of Object.values(guion.narracion)) { expect(t.length, t).toBeLessThanOrEqual(100); expect(t.length / lectura(t), t).toBeLessThan(17); }
  });
  it('usa movimientos y sonidos que existen', () => {
    expect(clips('caida_bandido')).toEqual(expect.arrayContaining(['cae', 'rendido', 'nota', 'arrastra', 'implora', 'encoge']));
    expect(clips('farolero')).toEqual(expect.arrayContaining(['reposo', 'senuelo', 'desplegar', 'golpe']));
    const toma = turnar(); for (const s of ['bestia_farol', 'bestia_alas', 'bestia_pico', 'pisada', 'bloqueo', 'ladron_jadeo', 'ladron_harapos'] as const) expect(existsSync(`public/sonidos/capas/${toma(s)}.mp3`), s).toBe(true);
  });
});

it('al soltar el arma, la mano se queda en su lugar', () => {
  // Una mano de tres caras, un arma de una y un brazo que sigue a otro hueso.
  const caras = [[0, 0, 0, 1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 1, 0, 1, 1, 0], [1, 1, 0, 0, 1, 0, 1, 2, 0], [5, 5, 5, 6, 5, 5, 5, 6, 5], [9, 9, 9, 8, 9, 9, 9, 8, 9]], g = new BufferGeometry(), n = caras.length * 3;
  g.setAttribute('position', new BufferAttribute(new Float32Array(caras.flat()), 3)); g.setIndex(Array.from({ length: n }, (_, i) => i));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(Array.from({ length: n }, (_, i) => [i < 12 ? 7 : 2, 0, 0, 0]).flat()), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [1, 0, 0, 0]).flat()), 4));
  expect(sostenido(g, 7)).toEqual({ suyas: [9, 10, 11], resto: [12, 13, 14, 0, 1, 2, 3, 4, 5, 6, 7, 8] });
});
