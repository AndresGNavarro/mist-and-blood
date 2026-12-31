import heroes from '../datos/heroes.json' with { type: 'json' };
import { limitarFuria, mazoFuria } from './furia.ts';

export const magma = mazoFuria.find((c) => c.castellano === 'Corazón de magma')!;
export const experienciaPorUso = magma.inferior.experiencia.valores;
export const vidaMaxima = heroes.baluarte.vida;

/** El bono se suma al ataque antes del dado. No gasta Furia ni amplía el alcance. */
export function golpeMagma(puntos: number) {
  const furia = limitarFuria(puntos);
  return { ataque: 2 + furia, alcance: 2, furia };
}

export function activarCorazon(vida: number, furia: number) {
  return { vida, furia: limitarFuria(furia), experiencia: 0, usos: 0, olvidada: false };
}
export type Corazon = ReturnType<typeof activarCorazon>;

/** La curación ocurre cada turno mientras siga en mesa y no consume un uso. */
export function empezarTurno(c: Corazon): Corazon {
  if (c.olvidada || c.vida <= 0) return c;
  return { ...c, vida: Math.min(vidaMaxima, c.vida + 2) };
}

/** Se recibe el daño efectivo, una vez descontado el escudo. Cuenta el golpe y no cada punto. */
export function recibirDano(c: Corazon, dano: number): Corazon {
  if (dano <= 0 || c.vida <= 0) return c;
  const vida = Math.max(0, c.vida - dano);
  if (c.olvidada) return { ...c, vida };
  const usos = c.usos + 1;
  return {
    vida, usos, furia: limitarFuria(c.furia + 1),
    experiencia: c.experiencia + (experienciaPorUso[c.usos] ?? 0),
    olvidada: usos === experienciaPorUso.length && magma.inferior.olvida,
  };
}
