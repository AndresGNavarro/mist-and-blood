import datos from '../datos/escenarios/taberna.json' with { type: 'json' };
import type { Frase, Habitante } from './escenario.ts';
import { camino, centro, clave, type Celda } from './hexagonos.ts';

/** Un mueble con su lugar en el mapa. Los redondos traen `radio`; los demás, `largo` y `ancho`. */
export type Mueble = { tipo: string; de?: string; x: number; z: number; giro?: number; largo?: number; ancho?: number; radio?: number };
export type Parroquiano = Habitante & { nombre: string; frases: Frase[] };

export const muebles = datos.muebles as Mueble[];
export const parroquianos = datos.gente as unknown as Parroquiano[];
export const sitios = datos.heroes;
/** Lo que sube quien se sienta en un banco alto. */
export const ALZADO = 0.3;
const CUERPO = 0.42; // lo que ocupa alguien quieto

/** ¿Ese punto cae sobre un mueble, contando un margen alrededor? */
export function enMueble(m: Mueble, x: number, z: number, margen = 0): boolean {
  const dx = x - m.x, dz = z - m.z;
  if (m.radio) return Math.hypot(dx, dz) < m.radio + margen;
  const a = ((m.giro ?? 0) * Math.PI) / 180, u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a);
  return Math.abs(u) < m.largo! / 2 + margen && Math.abs(v) < m.ancho! / 2 + margen;
}

/** Quien no se mueve de su lugar. */
const quietos = [...parroquianos.filter((p) => !p.ruta).map((p) => [p.x!, p.z!]), ...sitios.map((s) => [s.x, s.z])];

/** ¿Se puede estar de pie en esa casilla? */
export function libre(c: Celda): boolean {
  const [x, z] = centro(c), { limites } = datos;
  return x > limites.x[0] && x < limites.x[1] && z > limites.z[0] && z < limites.z[1] && !muebles.some((m) => enMueble(m, x, z, 0.3)) && !quietos.some(([a, b]) => Math.hypot(a - x, b - z) < CUERPO + 0.3);
}

/** Las casillas por las que se camina. Solo cuentan las que se alcanzan desde la puerta. */
export const libres = (() => {
  const todas = new Map<string, Celda>();
  for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) if (libre({ x, y })) todas.set(clave({ x, y }), { x, y });
  const llega = camino.bind(null, datos.puerta.celda);
  return new Map([...todas].filter(([, c]) => llega(c, (v) => todas.has(clave(v)))));
})();

/** La casilla libre más cercana a un punto, sin contar las que `ocupadas` ya tiene. */
export function cercana(x: number, z: number, ocupadas: Set<string> = new Set()): Celda {
  const lejos = (c: Celda) => { const [a, b] = centro(c); return Math.hypot(a - x, b - z); };
  return [...libres.values()].filter((c) => !ocupadas.has(clave(c))).reduce((a, b) => (lejos(b) < lejos(a) ? b : a));
}
