import type { Arco } from './cosecha.ts';
import { mazoFuria } from './furia.ts';
import type { Celda } from './hexagonos.ts';
import { usar, type Persistente } from './persistente.ts';

export const brasas = mazoFuria.find((c) => c.nombre === 'Paso de brasas')!;
export const pasosBrasas = 2, golpeBrasas = 1;

/** La carta cuenta cada vez que se mueve en su turno, no cada casilla. Quedarse quieto no gasta un uso. */
export const moverConBrasas = (estado: Persistente, casillas: number): Persistente => (casillas > 0 ? usar(estado, brasas.superior).estado : estado);

export function conjuroBrasas(nivel: Arco) {
  const versos = brasas.inferior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, pasos: valor!, elemento, texto, represalia: Number(/represalia (\d)/.exec(texto)?.[1] ?? 0), golpe: Number(/Golpear (\d)/.exec(texto)?.[1] ?? 0) };
}
/** El elemento queda en cada casilla que pisa, sin la de salida. */
export function resolverBrasas(nivel: Arco, recorrido: Celda[]) {
  const c = conjuroBrasas(nivel), ruta = recorrido.slice(0, c.pasos);
  return { ...c, ruta, rastro: c.elemento ? ruta : [] };
}

/** Lo que recibe quien ataca desde una casilla adyacente, si el atacado sigue en pie. No tira dado ni lo para el escudo. */
export const devolver = (represalia: number, distancia: number, vidaTrasElAtaque: number): number => (distancia === 1 && vidaTrasElAtaque > 0 ? represalia : 0);
