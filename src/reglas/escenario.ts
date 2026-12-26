import datos from '../datos/escenarios/junquera.json' with { type: 'json' };
import { altura, enMuelle, enPuente, NIVEL_AGUA } from '../mundo/terreno.ts';
import { centro, type Celda } from './hexagonos.ts';

export type Pieza = { tipo: string; x: number; z: number; giro?: number; largo?: number; ancho?: number; radio?: number; escala?: number; semilla?: number; alda?: boolean; clase?: string; /** Solo la guirnalda: a qué altura empieza, y dónde termina. */ alto?: number; x2?: number; z2?: number; alto2?: number };
export const piezas = datos.piezas as Pieza[];
/** Lo que alguien dice en voz alta o piensa cuando se le pone el puntero encima. */
export type Frase = ['dice' | 'piensa', string];
/** Alguien del pueblo o de la taberna. Con `ruta` va y viene por esos puntos; si no, se queda en su sitio y ocupa su casilla.
 * `espera` es lo que hace al detenerse. Con `frente`, se detiene en cada punto de la ruta y voltea hacia allá. */
export type Habitante = { quien: string; hace: string; x?: number; z?: number; giro?: number; escala?: number; tono?: string; ruta?: [number, number][]; espera?: string; frente?: number; asiento?: 'taburete' | 'alto' | 'banca' | 'cajon'; nombre?: string; frases?: Frase[]; /** Lo que dice cuando ya entró la niebla. */ tras?: Frase[] };
export const gente = datos.gente as Habitante[];
/** Lo que se construye en Blender y viene en `edificios.glb`. */
export const MODELADAS = ['casa', 'casona', 'molino', 'capilla', 'taberna', 'cordeleria', 'palafito', 'ahumadero', 'atalaya', 'puesto', 'pozo', 'brasero', 'horno', 'huerto', 'espantapajaros', 'farol', 'banca'];
/** Los que están sobre el agua y se apoyan a su nivel. */
export const SOBRE_AGUA = ['taberna', 'palafito'];
/** Hasta dónde sube el techo de cada uno, en metros. */
export const TECHO = { casona: 10, atalaya: 11, ahumadero: 7, cordeleria: 6 } as Record<string, number>;
/** Nombre dentro de `edificios.glb`. El de un edificio lleva sus medidas en decímetros y su semilla. */
export const nombreDe = (p: Pieza) => (p.clase ? `${p.tipo}_${p.clase}` : p.largo ? `${p.tipo}_${Math.round(p.largo * 10)}x${Math.round(p.ancho! * 10)}_${p.semilla ?? 4}` : p.tipo);

/** Altura en la que se apoya un edificio. La taberna es una barcaza: flota. */
export const base = (p: Pieza): number => (SOBRE_AGUA.includes(p.tipo) ? NIVEL_AGUA : altura(p.x, p.z));

const FONDO = { muro: 0.8, cerca: 0.4, redes: 0.8, barca: 1.4, mesa: 0.9, carreta: 1.4, lapida: 0.6, puesto: 2, banca: 0.5, huerto: 2.8 } as Record<string, number>;
const RADIO = { sauce: 0.7, arbol: 0.6, gavilla: 0.55, barril: 0.45, pozo: 1.05, brasero: 0.75, farol: 0.2, horno: 1.4, espantapajaros: 0.4 } as Record<string, number>;

/** Lo que una casa guarda contra uno de sus costados: leña, tejabán o escalera. Cuántos metros sale y hacia qué lado. Lo mismo que `arrimos` en arte3d/barrio.py. */
export function arrimo({ tipo, semilla = 1, alda }: Pieza): [number, number] {
  if (tipo === 'cordeleria') return [1, 1];
  if (tipo !== 'casa' || alda) return [0, 1];
  return [[1.45, 0.85, 1.35, 1.45, 1.25][semilla % 5], Math.floor(semilla / 5) % 2 ? 1 : -1];
}

/** Lo que ocupa una pieza en el suelo, con un margen para el cuerpo de quien camina. */
export function ocupa(p: Pieza, x: number, z: number, margen = 0.35): boolean {
  if (p.tipo === 'guirnalda') return false; // cuelga por encima de todos
  const dx = x - p.x, dz = z - p.z, r = p.radio ?? (RADIO[p.tipo] ? RADIO[p.tipo] * (p.escala ?? 1) : 0);
  if (r) return Math.hypot(dx, dz) < r + margen;
  const a = ((p.giro ?? 0) * Math.PI) / 180, largo = p.largo ?? { barca: 3.6, mesa: 2.4, carreta: 2.6, puesto: 2.9, banca: 1.6, huerto: 3.6 }[p.tipo] ?? 0.9;
  const u = dx * Math.cos(a) - dz * Math.sin(a), [sale, lado] = arrimo(p);
  return Math.abs(u) < largo / 2 + margen + (u * lado > 0 ? sale : 0) && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < (p.ancho ?? FONDO[p.tipo]) / 2 + margen;
}

export function libre(c: Celda): boolean {
  const [x, z] = centro(c), { limites } = datos;
  if (x < limites.x[0] || x > limites.x[1] || z < limites.z[0] || z > limites.z[1]) return false;
  if (enPuente(x, z) || enMuelle(x, z)) return true;
  return altura(x, z) > -0.32 && !piezas.some((p) => ocupa(p, x, z)) && !gente.some((g) => !g.ruta && Math.hypot(g.x! - x, g.z! - z) < 0.75);
}
