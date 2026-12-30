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

/** Las casillas que dibuja una carta, como «1,-1», puestas alrededor de `yo`. */
export const casillasDe = (area: string[], yo: Celda): Celda[] => area.map((par) => {
  const [q, r] = par.split(',').map(Number), y = yo.y + r;
  return { x: cubo(yo)[0] + q + (y - (y & 1)) / 2, y };
});

/** El mismo dibujo girado en pasos de 60 grados: quien lo usa elige hacia dónde. */
export const girar = (area: string[], pasos: number): string[] => area.map((par) => {
  let [q, r] = par.split(',').map(Number);
  for (let i = 0; i < ((pasos % 6) + 6) % 6; i++) [q, r] = [-r, q + r];
  return `${q},${r}`.replaceAll('-0', '0');
});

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

export const ESQUINAS = Array.from({ length: 6 }, (_, i) => [Math.sin((i * Math.PI) / 3) * RADIO, Math.cos((i * Math.PI) / 3) * RADIO]);

/** Si el segmento toca el hexágono, aunque sea por la orilla o la punta. */
export function toca([ax, az]: number[], [bx, bz]: number[], c: Celda): boolean {
  const [cx, cz] = centro(c);
  let de = 0, a = 1;
  for (let i = 0; i < 3; i++) { // tres pares de lados paralelos
    const g = (i * Math.PI) / 3, nx = Math.cos(g), nz = Math.sin(g), p = (ax - cx) * nx + (az - cz) * nz, d = (bx - ax) * nx + (bz - az) * nz, r = ANCHO / 2 + 1e-6;
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) > r) return false; continue; }
    const t = [(-r - p) / d, (r - p) / d].sort((x, y) => x - y);
    de = Math.max(de, t[0]); a = Math.min(a, t[1]);
  }
  return de <= a;
}

/** Las casillas que toca cada una de las 36 rectas entre una esquina de `a` y una de `b`, sin repetir. */
export function rectas(a: Celda, b: Celda): Celda[][] {
  const [ax, az] = centro(a), [bx, bz] = centro(b), d = distancia(a, b), cerca: Celda[] = [];
  for (let y = Math.min(a.y, b.y) - 1; y <= Math.max(a.y, b.y) + 1; y++) for (let x = Math.min(a.x, b.x) - 2; x <= Math.max(a.x, b.x) + 2; x++) {
    const c = { x, y }, da = distancia(a, c), db = distancia(b, c);
    if (da && db && da + db <= d + 2) cerca.push(c);
  }
  const vistas = new Map<string, Celda[]>();
  for (const [px, pz] of ESQUINAS) for (const [qx, qz] of ESQUINAS) {
    const l = cerca.filter((c) => toca([ax + px, az + pz], [bx + qx, bz + qz], c));
    vistas.set(l.map(clave).join(), l);
  }
  return [...vistas.values()];
}

/** Hay vista si alguna recta de esquina a esquina no toca nada que tape. Las casillas vecinas siempre se ven. */
export const seVen = (a: Celda, b: Celda, tapa: (c: Celda) => boolean): boolean => distancia(a, b) <= 1 || rectas(a, b).some((l) => !l.some(tapa));
