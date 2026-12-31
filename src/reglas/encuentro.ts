import guion from '../datos/escenas/encuentro.json' with { type: 'json' };
import type { Rival } from './enemigos.ts';
import type { Celda } from './hexagonos.ts';
import { puestosDe } from './misiones.ts';

export const celda = ([x, y]: number[]): Celda => ({ x, y });
/** Un rival, la casilla de la que sale y la que ocupa al empezar la misión. */
export type Puesto = { quien: Rival; sale: Celda; va: Celda };

/** Los rivales de la primera misión según cuántos héroes hay, con su lugar en la plazoleta. El primero es el jefe. */
export function puestos(heroes: number): Puesto[] {
  const lista = puestosDe('bandidos', heroes).map((p) => p.tipo as Rival);
  let n = 0;
  return lista.map((quien) => { const { sale, va } = quien === 'jefe' ? guion.jefe : guion.bandidos[n++]; return { quien, sale: celda(sale), va: celda(va) }; });
}
export const JEFE = celda(guion.jefe.va), CERCA = guion.cerca;
/** Qué lugar de la formación toca a cada quien: primero los que pelean, en su orden, y luego los que solo salen en la escena. */
export const formar = (pelean: number[], cuantos: number): number[] => {
  const orden = [...pelean, ...Array.from({ length: cuantos }, (_, i) => i).filter((i) => !pelean.includes(i))];
  return Array.from({ length: cuantos }, (_, i) => orden.indexOf(i));
};
export const FORMACION = guion.heroes.map(celda), VUELVEN = guion.vuelven.map(celda);
