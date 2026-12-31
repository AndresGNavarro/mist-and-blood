import comunes from '../datos/estados.json' with { type: 'json' };
import deTirada from '../datos/vigente/estados.json' with { type: 'json' };
import { tirar } from './combate.ts';

export const estados = { ...comunes, ...deTirada };
export type Estado = Exclude<keyof typeof estados, 'curar'>;
/** Finales de turno restantes. Los estados que terminan al curarse o al tirar duran hasta ese evento. */
export type Estados = Partial<Record<Estado, number>>;

/** Dura hasta el final del siguiente turno de quien lo recibe. Si lo recibe en su propio turno, ese no cuenta. */
export function dar(quien: Estados, estado: Estado, enSuTurno = false): void {
  quien[estado] = Math.max(quien[estado] ?? 0, estados[estado].clase === 'dura' ? (enSuTurno ? 2 : 1) : Infinity);
}

/** Se llama al terminar el turno de quien lleva los estados. */
export function terminarTurno(quien: Estados): void {
  for (const e of Object.keys(quien) as Estado[]) if (!(quien[e]! > 1)) delete quien[e]; else quien[e]!--;
}

/** Quita la herida y el veneno. Devuelve cuánta vida recupera: ninguna si estaba envenenado. */
export function sanar(quien: Estados, cuanto: number): number {
  const envenenado = !!quien.veneno;
  delete quien.herido; delete quien.veneno;
  return envenenado ? 0 : cuanto;
}

/** 1 con ventaja, -1 con desventaja y 0 si no tiene ninguna o tiene las dos. */
export const modo = (quien: Estados, estorbo = false): -1 | 0 | 1 => ((quien.ventaja ? 1 : 0) - (quien.desventaja || estorbo ? 1 : 0)) as -1 | 0 | 1;

/** Consultar las caras para valorar un ataque no consume el estado. */
export function estadoDeTirada(quien: Estados): keyof typeof deTirada | undefined {
  return !!quien.bendicion === !!quien.maldicion ? undefined : quien.bendicion ? 'bendicion' : 'maldicion';
}

/** Ambos dados de una tirada usan las mismas caras. Si coinciden los dos estados, se anulan. */
export function tirarConEstados(quien: Estados, estorbo = false, azar = Math.random): number {
  const estado = estadoDeTirada(quien);
  const resultado = tirar(modo(quien, estorbo), azar, estado && deTirada[estado].caras);
  delete quien.bendicion;
  delete quien.maldicion;
  return resultado;
}
