import estados from '../datos/estados.json' with { type: 'json' };
import type { Estado } from './estados.ts';

/** Una acción del mazo de un enemigo. La usan el simulador, el PDF y la pantalla de habilidades. */
export type AccionEnemiga = {
  nombre: string; iniciativa: number; mover: number; golpe: number; alcance: number; escudo?: number;
  /** Daño de más si otro Eco está junto al héroe. */
  grupo?: number;
  /** Daño de más si el héroe no tiene a un aliado junto. */
  solo?: number;
  /** Golpea a cada héroe adyacente, no solo a uno. */
  todos?: boolean;
  atrae?: number; empuja?: number;
  /** El héroe queda inmovilizado, pero un aliado puede soltarlo. */
  ata?: boolean;
  /** Lo que hace cada bandido cuando su jefe los llama. */
  llama?: { mover: number; golpe: number };
  especial?: boolean;
  /** Se grita: un enemigo silenciado no puede hacerla. */
  voz?: boolean;
  estado?: Estado;
};

/** Qué hace la acción, frase por frase. */
export function describe(a: AccionEnemiga): string[] {
  if (a.llama) return [`Cada bandido: <b>Mover ${a.llama.mover}</b> y <b>Golpear ${a.llama.golpe}</b> a un héroe adyacente. Si falta alguno, llega otro.`, '<b>Voz.</b> Se calla si en esta ronda el jefe ya recibió un hechizo normal o potente.'];
  const quien = a.todos ? 'a cada héroe adyacente' : a.alcance === 1 ? 'a un héroe adyacente' : `a ${a.alcance} casillas o menos, si lo ve`;
  return [
    a.voz ? '<b>Voz.</b>' : '',
    a.escudo ? `<b>Escudo ${a.escudo}</b> hasta el final de la ronda.` : '',
    a.mover ? `<b>Mover ${a.mover}.</b>` : '<b>No se mueve.</b>',
    `<b>Golpear ${a.golpe}</b> ${quien}.`,
    a.grupo ? `<b>+${a.grupo}</b> si otro Eco está junto a ese héroe.` : '',
    a.solo ? `<b>+${a.solo}</b> si ese héroe no tiene a un aliado junto.` : '',
    a.atrae ? `Lo atrae ${a.atrae} casillas.` : '',
    a.empuja ? `Lo empuja ${a.empuja} casillas.` : '',
    a.ata ? 'Queda <b>inmovilizado</b>. Si al empezar su turno tiene a un aliado al lado, se suelta.' : '',
    a.estado ? `Queda <b>${estados[a.estado].queda}</b>.` : '',
  ].filter(Boolean);
}

/** Los enemigos que ya tienen modelo. */
export type Rival = 'bandido' | 'jefe';
/** La animación de cada habilidad. Los nombres son los de arte3d/habilidades_bandidos.py. */
export const ANIMACIONES: Record<Rival, Record<string, string>> = {
  bandido: { Tajo: 'golpe', 'Cuerda con gancho': 'gancho', 'A traición': 'traicion' },
  jefe: { 'Tajo ancho': 'golpe', Empellón: 'empellon', 'Con la soga': 'soga', 'Llamar a la banda': 'llamar' },
};
