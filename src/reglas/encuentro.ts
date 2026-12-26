import guion from '../datos/escenas/encuentro.json' with { type: 'json' };
import misiones from '../datos/misiones.json' with { type: 'json' };
import type { Rival } from './enemigos.ts';
import type { Celda } from './hexagonos.ts';

export const celda = ([x, y]: number[]): Celda => ({ x, y });
/** Un rival, la casilla de la que sale y la que ocupa al empezar la misión. */
export type Puesto = { quien: Rival; sale: Celda; va: Celda };

/** Los rivales de la primera misión según cuántos héroes hay, con su lugar en la plazoleta. El primero es el jefe. */
export function puestos(heroes: number): Puesto[] {
  const { enemigos, conTres, conCuatro } = misiones.bandidos, lista = [...enemigos, ...(heroes > 2 ? conTres : []), ...(heroes > 3 ? conCuatro : [])].map(([q]) => q as Rival);
  let n = 0;
  return lista.map((quien) => { const { sale, va } = quien === 'jefe' ? guion.jefe : guion.bandidos[n++]; return { quien, sale: celda(sale), va: celda(va) }; });
}
export const JEFE = celda(guion.jefe.va), CERCA = guion.cerca;
export const FORMACION = guion.heroes.map(celda), VUELVEN = guion.vuelven.map(celda);
