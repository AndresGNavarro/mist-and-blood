import type { Arco } from './cosecha.ts';
import { limitarFuria, mazoFuria } from './furia.ts';
import { vecinas, type Celda } from './hexagonos.ts';

export const temblor = mazoFuria.find((c) => c.castellano === 'Temblor')!;
export const topeDolor = 4;
export const pasosTemblor = 2;

/** Eliges cuánto pierden, hasta 4: lo mismo para ti y para un enemigo adyacente. No es un ataque, así que no tira dado ni lo para el escudo. */
export function compartirDolor(puntos: number, vida: number, vidaEnemigo: number, furia: number) {
  const elegido = Math.max(0, Math.min(topeDolor, puntos)), pierde = Math.min(vida, elegido);
  return { pierde, vida: vida - pierde, vidaEnemigo: Math.max(0, vidaEnemigo - elegido), furia: limitarFuria(furia + pierde), experiencia: temblor.superior.experiencia.valores[0]!, olvidada: temblor.superior.olvida };
}

/** Su original tiene un solo bono, así que el conjuro llega hasta el resonante. Un nivel mayor cuenta como ese. */
export const topeTemblor = temblor.inferior.niveles!.length as Arco;
export function conjuroTemblor(pedido: Arco) {
  const nivel = Math.min(pedido, topeTemblor);
  const versos = temblor.inferior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, dano: valor!, elemento, texto, ventaja: texto.includes('Avantagium'), propio: 1 };
}

/** Primero se mueve y luego tiembla. El elemento queda en su casilla, porque es un hechizo de área, y no en el recorrido.
 * Los aliados no reciben daño. La Ventaja es un estado que gana él para después. */
export function resolverTemblor(nivel: Arco, destino: Celda, enemigos: Celda[]) {
  const area = vecinas(destino);
  return { ...conjuroTemblor(nivel), area, alcanzados: enemigos.filter((e) => area.some((c) => c.x === e.x && c.y === e.y)) };
}
