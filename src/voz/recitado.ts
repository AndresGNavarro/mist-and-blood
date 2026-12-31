import { calificarSilabas, type Calificado } from './calificar.ts';
import type { Silaba } from './latin.ts';

export type Falla = '' | 'silaba' | 'sobra' | 'tiempo';
/** Lo que salió de recitar un conjuro. `nivel` es el verso al que se llegó, de 1 a 3; con `falla`, se quebró. */
export interface Recitado { oido: boolean; nivel: number; falla: Falla; versos: Calificado['silabas'][]; escuchado: string[]; puntaje: number; sobran: number; /** Con menos puntaje que esto, una sílaba quiebra el conjuro. */ limite: number }

// Medidos con las voces sintéticas de pruebas/medir_latin.ts. Falta ajustarlos con personas.
export const LIMITES = { silaba: 45, sobran: 2 };

/** Todo o nada: el conjuro se quiebra con una sola sílaba mal dicha, palabras de más o la brecha cerrada.
 *  `segundos` es cuánto se mantuvo el botón y `brecha`, en qué segundo se cierra en cada verso. */
export function juzgar(logits: Float32Array, cuadros: number, tokens: number, vocabulario: Record<string, number>, versos: Silaba[][], segundos = 0, brecha: number[] = []): Recitado {
  // Quien recita se planta donde quiere: se compara con uno, dos y tres versos, y vale el que más se parece.
  const intentos = versos.map((_, i) => calificarSilabas(logits, cuadros, tokens, vocabulario, versos.slice(0, i + 1).flat()));
  const mejor = intentos.reduce((m, r, i) => (r.puntaje > intentos[m].puntaje ? i : m), 0), r = intentos[mejor];
  let pos = 0;
  const falla: Falla = segundos > (brecha[mejor] ?? Infinity) ? 'tiempo' : r.silabas.some((s) => s.puntaje < LIMITES.silaba) ? 'silaba' : r.sobran > LIMITES.sobran ? 'sobra' : '';
  return { oido: r.oido, nivel: mejor + 1, falla, escuchado: r.escuchado, puntaje: r.puntaje, sobran: r.sobran, limite: LIMITES.silaba, versos: versos.slice(0, mejor + 1).map((v) => r.silabas.slice(pos, (pos += v.length))) };
}
