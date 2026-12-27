import estados from '../datos/estados.json' with { type: 'json' };

export type Estado = Exclude<keyof typeof estados, 'curar'>;
/** Cuántos finales de turno propio le faltan a cada estado. La herida y el veneno duran hasta curarse. */
export type Estados = Partial<Record<Estado, number>>;

/** Dura hasta el final del siguiente turno de quien lo recibe. Si lo recibe en su propio turno, ese no cuenta. */
export function dar(quien: Estados, estado: Estado, enSuTurno = false): void {
  quien[estado] = Math.max(quien[estado] ?? 0, estados[estado].clase === 'cura' ? Infinity : enSuTurno ? 2 : 1);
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
