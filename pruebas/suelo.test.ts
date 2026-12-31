import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { Campo } from '../src/mundo/campo.ts';
import { Efectos } from '../src/mundo/efectos.ts';
import type { Vida } from '../src/mundo/pool/grabado.ts';
import { suelosVivos } from '../src/mundo/pool/suelos/casillas.ts';
import { COMPUESTOS, type Basico } from '../src/mundo/pool/suelos/compuestos.ts';
import { PENUMBRA, type Penumbra } from '../src/mundo/pool/suelos/penumbra.ts';
import { ASPECTOS } from '../src/mundo/pool/elementos.ts';
import { SIMPLES } from '../src/reglas/losetas.ts';

/** Un patio sin dibujo que guarda las mallas y lo que hace cada una en su cuadro. */
function patio() {
  const van = new Map<THREE.Object3D, (k: number, s: number) => void>(), efectos = { suelos: suelosVivos, agregar: (o: THREE.Object3D, _: number, f: (k: number, s: number) => void) => { van.set(o, f); }, retirar: (o: THREE.Object3D) => { van.delete(o); } };
  return { van, c: { efectos, piso: new THREE.MeshStandardMaterial() } as unknown as Campo };
}
const pie = new THREE.Vector3(2, 0, 0), alcance = (m: THREE.Object3D) => { const p = (m as THREE.Mesh).geometry.getAttribute('position'); let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.abs(p.getX(i)), Math.abs(p.getX(i) / 2 + p.getZ(i) * .8660254), Math.abs(p.getX(i) / 2 - p.getZ(i) * .8660254)); return r; };
const losas = (van: Map<THREE.Object3D, unknown>) => [...van.keys()].filter((m) => (m as THREE.Mesh).geometry.hasAttribute('losa'));

const PARES = [...(Object.keys(COMPUESTOS) as Basico[]), ...(Object.keys(PENUMBRA) as Penumbra[])], TODOS = [...SIMPLES, ...PARES];
test('Los seis elementos y los quince compuestos tienen suelo propio; la ceniza y los demás tintes, no', () => {
  const { c, van } = patio(), mas = { alto: 0 };
  for (const t of TODOS) { expect(suelosVivos.loseta(c.efectos, pie, t, 5, mas)).toBe(true); expect(suelosVivos.figuras(c, pie, t, 5)).toBe(true); }
  expect([...TODOS].sort()).toEqual(Object.keys(ASPECTOS).sort()); const n = van.size; for (const t of ['ceniza', 'carbon'] as const) expect(suelosVivos.loseta(c.efectos, pie, t, 5, mas)).toBe(false); expect(van.size).toBe(n);
});
test('Las losas no se salen de su casilla, entera, en mitades o en un gajo', () => {
  for (const gajo of [undefined, { centro: 1.2, medio: .46 }, { centro: -2, medio: 1.1 }, { centro: .4, medio: 1.57 }, { centro: 0, medio: 2.68 }]) for (const parte of gajo ? [0] : [-1, 0, 1]) {
    const { c, van } = patio(); suelosVivos.figuras(c, pie, parte ? 'tierra' : 'lodo', 5, undefined, parte, gajo); const l = losas(van); expect(l).toHaveLength(1); expect(alcance(l[0])).toBeLessThan(1);
  }
});
test('Al gastarse no queda nada en el suelo', () => {
  for (const t of TODOS) { const { c, van } = patio(), vida: Vida = { mengua: 0, late: 0, fuera: 0 }; suelosVivos.loseta(c.efectos, pie, t, 5, { vida }); suelosVivos.figuras(c, pie, t, 5, vida); for (const f of van.values()) f(0, 1); expect(van.size).toBeGreaterThan(2); vida.fuera = 1; for (const f of [...van.values()]) f(0, 2); expect(van.size).toBe(0); }
});
test('Cada compuesto cabe en cualquier gajo, hasta seis por casilla', () => {
  for (const t of PARES) for (const n of [2, 3, 4, 5, 6]) { const { c, van } = patio(); suelosVivos.figuras(c, pie, t, 5, undefined, 0, { centro: 1, medio: Math.PI / n }); expect(losas(van)).toHaveLength(1); expect(van.size).toBeGreaterThan(1); }
});
test('Una casilla usa los mismos dibujos entera o compartida, para no trabarse al acomodarse', () => {
  const programas = (t: Basico | Penumbra, gajo?: { centro: number; medio: number }) => { const { c, van } = patio(); suelosVivos.figuras(c, pie, t, 5, undefined, 0, gajo); return [...van.keys()].map((m) => (m as THREE.Mesh).material as THREE.ShaderMaterial).filter((m) => m.isShaderMaterial).map((m) => m.vertexShader + m.fragmentShader); };
  for (const t of PARES) { const entera = new Set(programas(t)); for (const n of [2, 4, 6]) for (const p of programas(t, { centro: 1, medio: Math.PI / n })) expect(entera.has(p), `${t} en ${n}`).toBe(true); }
});
test('Los suelos con cuerpo van con Corte de tinta; Estampa conserva su dibujo', () => {
  const e = new Efectos(); e.suelos = suelosVivos; expect(e.conCuerpo).toBeNull(); e.corteDeTinta = true; expect(e.conCuerpo).toBe(suelosVivos);
});
