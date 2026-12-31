import type { Campo } from './campo.ts';
import type { Criatura } from './grupo.ts';
import * as farolero from './guion_farolero.ts';
import * as surcador from './guion_surcador.ts';

/** Lo que cada criatura de la niebla enseña en el patio: el nombre de cada movimiento y cómo se hace. */
export const MOVIMIENTOS: Record<Criatura, { nombres: Record<string, string>; hace: Record<string, (c: Campo) => number> }> = {
  farolero: { nombres: farolero.GESTOS, hace: farolero.FAROLERO },
  surcador: { nombres: surcador.GESTOS, hace: surcador.SURCADOR },
};
