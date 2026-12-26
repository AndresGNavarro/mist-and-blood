export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
export const suave = (a: number, b: number, v: number) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Azar repetible: el pueblo se ve igual en cada visita y en cada equipo. */
export function sembrar(semilla: number): () => number {
  let s = semilla * 7919 + 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function esquina(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido suave entre 0 y 1. */
export function ruido(x: number, y: number, z = 0): number {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
  const u = suave(0, 1, x - a), v = suave(0, 1, y - b), w = suave(0, 1, z - c);
  const cara = (k: number) => mezcla(mezcla(esquina(a, b, k), esquina(a + 1, b, k), u), mezcla(esquina(a, b + 1, k), esquina(a + 1, b + 1, k), u), v);
  return w ? mezcla(cara(c), cara(c + 1), w) : cara(c);
}

export const capas = (x: number, y: number) => ruido(x, y) * 0.57 + ruido(x * 2.1 + 7, y * 2.1) * 0.29 + ruido(x * 4.3, y * 4.3 + 3) * 0.14;
