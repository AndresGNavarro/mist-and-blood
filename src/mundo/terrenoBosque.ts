import datos from '../datos/escenarios/bosque.json' with { type: 'json' };
import { camino, centro, clave, type Celda } from '../reglas/hexagonos.ts';
import { aLinea, type Geografia } from './geografia.ts';
import { capas, mezcla, suave } from './ruido.ts';

export { datos };
const { puente, santuario, carreta, roble, limites } = datos;
// Se conserva el perfil de espuma y juncos de la biblioteca en un río más ancho.
export const alArroyo = (x: number, z: number) => aLinea(x, z, datos.rio) * (0.62 + 0.045 * Math.sin(x * 0.35));
export const alCamino = (x: number, z: number) => aLinea(x, z, datos.camino);
export const enPlaza = (x: number, z: number) => Math.hypot(x - santuario.x, z - santuario.z) / santuario.radio;
export const enPuente = (x: number, z: number) => Math.abs(x - puente.x) <= puente.ancho / 2 && Math.abs(z - puente.z) <= puente.largo / 2;
export const tablero = (z: number) => 0.14 + 0.36 * (1 - ((2 * (z - puente.z)) / puente.largo) ** 2);

/** Distancia firmada al contorno de los claros. Se usa para el paso, las laderas y la vegetación. */
export function margenClaro(x: number, z: number): number {
  let borde = Infinity;
  for (const p of datos.claros) {
    const dx = (x - p.x) / p.rx,
      dz = (z - p.z) / p.rz;
    borde = Math.min(borde, (Math.sqrt(dx * dx + dz * dz) - 1) * Math.min(p.rx, p.rz));
  }
  return borde + 1.9 * (capas(x * 0.25, z * 0.25) - 0.5);
}

export function altura(x: number, z: number): number {
  const margen = suave(2.8, 10, alCamino(x, z)) * suave(0, 5, margenClaro(x, z)),
    grano = capas(x * 0.21, z * 0.21);
  const ladera = margen * (0.32 + 2.8 * capas(x * 0.085, z * 0.085) ** 2 + 3 * suave(10, 24, Math.abs(x)));
  const h = mezcla(0.05, (grano - 0.5) * (0.4 + margen) + ladera, suave(0.84, 1.7, enPlaza(x, z)));
  return mezcla(-1.6, h, suave(1.23, 3.3, alArroyo(x, z) + (grano - 0.5) * 0.46));
}
export const piso = (x: number, z: number) => (enPuente(x, z) ? tablero(z) : altura(x, z));
export const geografia: Geografia = { altura, piso, alArroyo, alCamino, enPlaza, lago: () => -100, NIVEL_AGUA: -0.53 };

/** Una sola garganta central. Ni la orilla ni los claros pueden crear un segundo paso. */
export function libre(c: Celda): boolean {
  const [x, z] = centro(c);
  if (x < limites.x[0] || x > limites.x[1] || z < limites.z[0] || z > limites.z[1]) return false;
  if (enPuente(x, z)) return Math.abs(x - puente.x) < puente.ancho / 2 - 0.56;
  if (alArroyo(x, z) < 3.2 || Math.hypot(x - carreta.x, z - carreta.z) < 2.45 || Math.hypot(x - roble.x, z - roble.z) < 2.4) return false;
  const bordeArco = Math.abs(x - santuario.x);
  if (Math.abs(z - santuario.z) < 1.32 && bordeArco > 1.65 && bordeArco < 7.1) return false;
  if (datos.arboles.some(([u, v, e]) => (x - u) ** 2 + (z - v) ** 2 < (0.7 + 0.8 * e) ** 2)) return false;
  if (Math.hypot(x - datos.farolCarreta.x, z - datos.farolCarreta.z) < 0.85) return false;
  if (Math.hypot(bordeArco - 4.36, z - santuario.z - 1.88) < 0.85) return false;
  if (z < santuario.z - 3.6) return false;
  if (datos.obstaculos.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < p.radio ** 2)) return false;
  return alCamino(x, z) < 2.7 || enPlaza(x, z) < 0.82 || margenClaro(x, z) < 0;
}

/** El paseo guiado sigue las curvas. Desde un claro se permite atajar para volver al sendero. */
export function paseo(desde: Celda, hasta: Celda, disponible: (c: Celda) => boolean = libre) {
  return camino(desde, hasta, (c) => alCamino(...centro(c)) < 2.7 && disponible(c)) ?? camino(desde, hasta, disponible);
}

export function casillas(ocupantes: Celda[] = []): Map<string, Celda> {
  const mapa = new Map<string, Celda>();
  for (let y = Math.floor(limites.z[0]); y <= limites.z[1]; y++)
    for (let x = Math.floor(limites.x[0]); x <= limites.x[1]; x++) {
      if (libre({ x, y })) mapa.set(clave({ x, y }), { x, y });
    }
  for (const c of ocupantes) mapa.delete(clave(c));
  return mapa;
}
