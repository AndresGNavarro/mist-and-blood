import guion from '../datos/escenas/farolero.json' with { type: 'json' };
import { celda } from './encuentro.ts';
import type { Celda } from './hexagonos.ts';

/** Una criatura de la segunda fase y la casilla en que empieza. */
export type Acecho = { elite: boolean; va: Celda };
export const CAE = celda(guion.cae);

/** Las criaturas de la segunda fase según cuántos héroes hay. La primera, de élite, se queda donde cayó el último bandido. */
export function acechan(heroes: number, cae = CAE): Acecho[] {
  const { normal, elite } = guion.cuantos[String(heroes) as keyof typeof guion.cuantos] ?? guion.cuantos['2'];
  return [{ elite: true, va: cae }, ...guion.faroleros.slice(0, normal + elite - 1).map((c, i) => ({ elite: i >= normal, va: celda(c) }))];
}
