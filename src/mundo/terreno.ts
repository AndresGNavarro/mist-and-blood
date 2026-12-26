import datos from '../datos/escenarios/junquera.json' with { type: 'json' };
import { capas, mezcla, suave } from './ruido.ts';

export const NIVEL_AGUA = -0.45;
const { puente, plaza } = datos;
/** El muelle y las pasarelas: lo que se pisa sobre el agua. */
export const muelles = [datos.muelle, ...datos.pasarelas];
const rad = Math.PI / 180;

function aLinea(x: number, z: number, linea: number[][]): number {
  let mejor = Infinity;
  for (let i = 1; i < linea.length; i++) {
    const [ax, az] = linea[i - 1], dx = linea[i][0] - ax, dz = linea[i][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const ex = x - ax - dx * t, ez = z - az - dz * t;
    mejor = Math.min(mejor, ex * ex + ez * ez);
  }
  return Math.sqrt(mejor);
}
export const alArroyo = (x: number, z: number) => Math.min(...datos.arroyo.map((l) => aLinea(x, z, l)));
export const alCamino = (x: number, z: number) => Math.min(...datos.caminos.map((l) => aLinea(x, z, l)));

/** Metros hacia dentro del lago; negativo en tierra. El lago rodea el pueblo por el este y el norte. */
export function lago(x: number, z: number): number {
  const este = x - (18.6 + 2 * Math.sin(z * 0.17 + 1) + 4 * suave(12, 32, z)), norte = -43 + 2 * Math.sin(x * 0.15) - z;
  return Math.max(este, norte);
}

/** Qué tan lejos queda del centro de la plazoleta; 1 es su orilla. */
export const enPlaza = (x: number, z: number) => Math.hypot((x - plaza.x) / (plaza.ancho / 2), (z - plaza.z) / (plaza.fondo / 2));

export function altura(x: number, z: number): number {
  let h = (capas(x * 0.17, z * 0.17) - 0.5) * 0.5;
  h += 6.5 * suave(17, 42, z) * (1 - 0.8 * suave(8, 26, x)); // la loma
  h += 8 * suave(-42, -66, x); // el cerro de donde baja el arroyo
  h -= 0.1 * (1 - suave(0.5, 1.7, alCamino(x, z)));
  h = mezcla(0.02, h, suave(0.75, 1.35, enPlaza(x, z))); // la plazoleta es pareja
  h = mezcla(-1.5, h, suave(1.2, 3.1, alArroyo(x, z)));
  return mezcla(h, -2.4, suave(-1.6, 5, lago(x, z)));
}

export const lomoDelPuente = (dz: number) => 0.2 + 0.85 * (1 - (dz / (puente.largo / 2)) ** 2);

export function enMuelle(x: number, z: number): boolean {
  return muelles.some((m) => {
    const a = m.giro * rad, dx = x - m.x, dz = z - m.z;
    return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < m.largo / 2 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < m.ancho / 2;
  });
}
export const enPuente = (x: number, z: number) => Math.abs(x - puente.x) < puente.ancho / 2 && Math.abs(z - puente.z) < puente.largo / 2;

/** Altura a la que se pisa, contando el puente y el muelle. */
export function piso(x: number, z: number): number {
  if (enPuente(x, z)) return Math.max(altura(x, z), lomoDelPuente(z - puente.z));
  return enMuelle(x, z) ? Math.max(altura(x, z), 0.12) : altura(x, z);
}
