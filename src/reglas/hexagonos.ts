/** Hexágonos con la punta hacia arriba, 2 metros de lado a lado. Las filas impares van corridas media casilla. */
export type Celda = { x: number; y: number };

export const ANCHO = 2;
export const RADIO = ANCHO / Math.sqrt(3);
const FILA = RADIO * 1.5;

export const clave = (c: Celda) => `${c.x},${c.y}`;
export const centro = (c: Celda): [number, number] => [(c.x + (c.y & 1) / 2) * ANCHO, c.y * FILA];

const cubo = (c: Celda) => { const q = c.x - (c.y - (c.y & 1)) / 2; return [q, c.y, -q - c.y]; };

export function celdaEn(x: number, z: number): Celda {
  const r = z / FILA, q = x / ANCHO - r / 2, crudo = [q, r, -q - r], entero = crudo.map(Math.round);
  const error = crudo.map((v, i) => Math.abs(v - entero[i])), k = error.indexOf(Math.max(...error));
  entero[k] = -entero[(k + 1) % 3] - entero[(k + 2) % 3];
  const y = entero[1];
  return { x: entero[0] + (y - (y & 1)) / 2, y };
}

export function distancia(a: Celda, b: Celda): number {
  const p = cubo(a), q = cubo(b);
  return Math.max(...p.map((v, i) => Math.abs(v - q[i])));
}

export function vecinas({ x, y }: Celda): Celda[] {
  const d = y & 1;
  return [[x + 1, y], [x - 1, y], [x + d, y - 1], [x + d - 1, y - 1], [x + d, y + 1], [x + d - 1, y + 1]].map(([a, b]) => ({ x: a, y: b }));
}

/** El camino más corto, sin la casilla de salida. Devuelve null si no se puede llegar. */
export function camino(desde: Celda, hasta: Celda, libre: (c: Celda) => boolean): Celda[] | null {
  if (!libre(hasta)) return null;
  const antes = new Map<string, Celda | null>([[clave(desde), null]]), cola = [desde];
  for (const c of cola) {
    if (c.x === hasta.x && c.y === hasta.y) {
      const ruta: Celda[] = [];
      for (let p: Celda | null = c; p && clave(p) !== clave(desde); p = antes.get(clave(p)) ?? null) ruta.unshift(p);
      return ruta;
    }
    // Primero las que acercan en línea recta, para que la ruta se vea natural.
    for (const v of vecinas(c).sort((a, b) => recta(a, hasta) - recta(b, hasta))) if (!antes.has(clave(v)) && libre(v)) { antes.set(clave(v), c); cola.push(v); }
  }
  return null;
}

function recta(a: Celda, b: Celda): number {
  const p = centro(a), q = centro(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
}
