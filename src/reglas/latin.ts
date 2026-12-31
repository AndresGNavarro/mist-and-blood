import type { Terreno } from './losetas.ts';

/** Cómo se dice en latín lo que el patio agrega a los textos de las cartas. En los mazos, el efecto y el elemento son claves en español. */
export const EFECTO_LATIN: Record<string, string> = { Escudo: 'Scutum', 'Daño': 'Dampnum', Curar: 'Sana', Mover: 'Vade' };
const ELEMENTO_LATIN: Partial<Record<Terreno, string>> = {
  fuego: 'Ignis', agua: 'Aqua', tierra: 'Terra', aire: 'Aer', luz: 'Lux', oscuridad: 'Tenebre',
  vapor: 'Vapor', lodo: 'Lutum', incendio: 'Incendium', lava: 'Petra ardens', escarcha: 'Pruina', remolino: 'Turbo',
};
export const elementoLatin = (e: string): string => ELEMENTO_LATIN[e as Terreno] ?? e;
/** «Manet: Ignis», lo que queda en la casilla. */
export const dejaLatin = (e: string): string => `Manet: ${elementoLatin(e)}`;
/** Cambia «[fuego]» por el nombre del elemento, para leer una carta sin sus fichas. */
export const conElementos = (t: string): string => t.replace(/\[(\w+)\]/g, (_, e: string) => elementoLatin(e));
