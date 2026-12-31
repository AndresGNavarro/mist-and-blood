import type { Arco } from './cosecha.ts';
import { danoDeTerreno, type Terreno } from './elementos.ts';
import { mazoFuria } from './furia.ts';
import { clave, distancia, vecinas, type Celda } from './hexagonos.ts';

export const crater = mazoFuria.find((c) => c.castellano === 'Boca del cráter')!;
export const alcanceCrater = 3, tiraCrater = 2, curaCrater = 2;

export function conjuroCrater(nivel: Arco) {
  const versos = crater.superior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, cura: valor!, elemento, texto, bocados: nivel - 1, dano: nivel > 1 ? 1 : 0 };
}

/** Muerde a uno o dos enemigos adyacentes, en el orden en que se eligen. El elemento cae bajo el primero.
 * Si es Lava, además lo quema al formarse. La curación no depende de morder a alguien. */
export function resolverCrater(nivel: Arco, yo: Celda, elegidos: Celda[], vida: number, maxima: number) {
  const conjuro = conjuroCrater(nivel), mordidos = elegidos.filter((e) => distancia(yo, e) === 1).slice(0, conjuro.bocados);
  const terreno = mordidos.length && conjuro.elemento ? (conjuro.elemento as Terreno) : undefined;
  return { ...conjuro, terreno, vida: Math.min(maxima, vida + conjuro.cura), mordidos: mordidos.map((celda, i) => ({ celda, dano: conjuro.dano, quema: i ? 0 : danoDeTerreno(terreno) })) };
}

/** Las casillas por las que pasa quien es atraído. Cada paso lo acerca y solo entra en casillas libres. */
export function atraer(hacia: Celda, desde: Celda, pasos: number, libre: (c: Celda) => boolean = () => true): Celda[] {
  const ruta: Celda[] = [];
  for (let en = desde; ruta.length < pasos;) {
    const sigue = vecinas(en).find((c) => distancia(c, hacia) < distancia(en, hacia) && clave(c) !== clave(hacia) && libre(c));
    if (!sigue) break;
    ruta.push(en = sigue);
  }
  return ruta;
}

export const curarse = (vida: number, maxima: number, puntos = curaCrater): number => Math.min(maxima, vida + puntos);
