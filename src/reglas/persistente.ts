import { limitarFuria, type mazoFuria, type MitadFuria } from './furia.ts';

type Mitad = (typeof mazoFuria)[number][MitadFuria];
/** Una carta persistente en la mesa. */
export interface Persistente { usos: number; furia: number; experiencia: number; olvidada: boolean }
export const activar = (furia = 0): Persistente => ({ usos: 0, furia: limitarFuria(furia), experiencia: 0, olvidada: false });

/** Cumple su condición: acumula 1 de Furia y da lo que dice esa casilla. Con el último uso se olvida.
 * El segundo uso de algunas cartas deja un elemento en lugar de dar experiencia. */
export function usar(e: Persistente, { experiencia, olvida }: Mitad): { estado: Persistente; elemento: string } {
  if (e.olvidada) return { estado: e, elemento: '' };
  const usos = e.usos + 1;
  return {
    estado: { usos, furia: limitarFuria(e.furia + 1), experiencia: e.experiencia + (experiencia.valores[e.usos] ?? 0), olvidada: olvida && usos === experiencia.valores.length },
    elemento: ('elementos' in experiencia && experiencia.elementos?.[e.usos]) || '',
  };
}
