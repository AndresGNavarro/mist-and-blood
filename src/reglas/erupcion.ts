import mazo from '../../impresion/baluarte/mazo.json' with { type: 'json' };
import { danoDe, leerDado, trasEscudo, type Tiro } from './combate.ts';
import { distancia, type Celda } from './hexagonos.ts';

export const erupcion = mazo.furia;
export const puedeErupcion = (furia: number): boolean => furia >= erupcion.gasto;

/** Gasta toda la Furia y ataca a cada enemigo adyacente. No usa carta. El fuego queda solo en su casilla. */
export function resolverErupcion(yo: Celda, enemigos: (Celda & { escudo?: number })[], furia: number, tiro: Tiro = leerDado(10)) {
  if (!puedeErupcion(furia)) return null;
  const golpes = enemigos.filter((e) => distancia(yo, e) === 1).map((enemigo) => ({ enemigo, dano: trasEscudo(danoDe(erupcion.valor, tiro), enemigo.escudo ?? 0) }));
  return { golpes, elemento: erupcion.elemento, furia: furia - erupcion.gasto };
}
