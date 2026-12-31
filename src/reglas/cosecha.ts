import { limitarFuria, mazoFuria } from './furia.ts';
import { distancia, vecinas, type Celda } from './hexagonos.ts';

export const cosecha = mazoFuria.find((c) => c.castellano === 'Cosecha de ceniza')!;
export type Arco = 1 | 2 | 3;
export const arcos = ['Base', 'Resonante', 'Arcano'] as const;
export const pasosCosecha = 3;


export function conjuroCosecha(nivel: Arco) {
  const versos = cosecha.superior.niveles!.slice(0, nivel);
  const { valor, elemento, texto } = versos[nivel - 1];
  return { versos, escudo: valor!, elemento, texto, pasos: nivel > 1 ? pasosCosecha : 0, dano: nivel === 3 ? 1 : 0 };
}

type Moneda = Celda & { visible: boolean };

/** Se resuelve desde la casilla final del movimiento. Recoger 1 mide distancia, no cantidad.
 * `recorrido` son las casillas que pisó al moverse, en orden y sin la de salida: en cada una queda el elemento.
 * Si no se mueve, queda en la suya. */
export function resolverCosecha(nivel: Arco, destino: Celda, monedas: Moneda[], enemigos: Celda[], furia: number, recorrido: Celda[] = [destino]) {
  const conjuro = conjuroCosecha(nivel);
  const rastro = conjuro.elemento ? recorrido : [];
  const recogidas = monedas.filter((m) => m.visible && distancia(destino, m) <= 1);
  // El mazo de prueba aún no dibuja una plantilla para el daño de esta carta.
  const area = conjuro.dano ? vecinas(destino) : [];
  // El anillo también queda imbuido. Una pisada que ya tiene lava se conserva una sola vez.
  const lavaAdicional = area.filter(c => !rastro.some(p => p.x === c.x && p.y === c.y));
  const alcanzados = enemigos.filter((e) => area.some((c) => c.x === e.x && c.y === e.y));
  return { ...conjuro, rastro, area, lavaAdicional, alcanzados, recogidas, furia: limitarFuria(furia + Number(recogidas.length >= 2)) };
}

/** La mitad inferior escucha cada baja de la ronda, también las que provocan los aliados. */
export function curarPorBaja(yo: Celda, baja: Celda, mismaRonda: boolean, vida: number, maxima: number) {
  return mismaRonda && distancia(yo, baja) === 1 ? Math.min(maxima, vida + 1) : vida;
}

