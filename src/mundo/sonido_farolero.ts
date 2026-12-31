import type { Capa } from '../musica.ts';
import type { Campo } from './campo.ts';
import type { Gesto } from './guion_farolero.ts';
import type { Mesa, NombreCapa } from './pool/sonido.ts';

const CICLO = 1.55, ANDA = 6 / (1.70 / CICLO); // segundos por ciclo de caminar, con una pisada cada medio ciclo, y cuánto camina en el patio, como en guion_farolero.ts
const ALA = 0.25; // las alas llegan a su punto más fuerte en este segundo de la grabación: es la `cumbre` de su capa

/** Lo que hace falta para que suene a tiempo, en el patio o en una escena. */
export type Compas = Pick<Campo, 'en' | 'ritmo'>;
/** Cómo suena El Farolero. Al acecho casi no se oye, para que asuste cuando abre las alas. */
export const SONIDO: Record<Gesto, (c: Compas, mesa: Mesa) => void> = {
  reposo(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.3, 'bestia_acecho', 0.5, { valle: 0.12 }); toca(1.7, 'bestia_farol', 0.16, { valle: 0.05 }); toca(3.1, 'bestia_acecho', 0.3, { valle: 0.2, rapidez: 0.9 });
  },
  caminar(c, mesa) {
    const { toca } = voz(c, mesa);
    for (let t = CICLO / 2, i = 0; t < ANDA; t += CICLO / 2, i++) { toca(t, 'bestia_garra', i % 2 ? 0.55 : 0.7, { valle: 0.05, rapidez: 0.85 }); if (i % 3 === 1) toca(t + 0.2, 'bestia_farol', 0.14); }
    toca(1.2, 'bestia_acecho', 0.32, { valle: 0.15 });
  },
  senuelo(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.5, 'bestia_farol', 0.4, { valle: 0.12 }); toca(0.8, 'bestia_arrullo', 0.55, { valle: 0.3, hasta: 2.9 / c.ritmo }); toca(2.4, 'bestia_farol', 0.3, { valle: 0.12, rapidez: 1.06 });
    toca(3.6, 'bestia_acecho', 0.45, { valle: 0.1, rapidez: 0.88 }); // la presa ya está cerca: ladea la cabeza
  },
  desplegar(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0, 'bestia_acecho', 0.35, { rapidez: 0.8, hasta: 0.4 / c.ritmo }); mesa.tensa(0.25, 0.7 / c.ritmo);
    c.en(0.8, () => mesa.agacha(0.12, 1.6)); toca(0.8 - ALA, 'bestia_alas', 1.1, { valle: 0.25 }); toca(0.86, 'bestia_chillido', 1.15, { eco: 0.25, valle: 0.5, rapidez: 0.92 }); toca(0.86, 'rugido', 0.4, { valle: 0.2, rapidez: 0.8 });
  },
  golpe(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.05, 'bestia_acecho', 0.45, { rapidez: 1.15, hasta: 0.35 / c.ritmo }); toca(0.48 - ALA, 'bestia_alas', 0.75, { valle: 0.15, rapidez: 1.1 }); toca(0.8, 'barrida', 0.45, { rapidez: 1.15 });
    c.en(1, () => mesa.agacha(0.3, 0.5)); toca(1, 'bestia_pico', 1.15, { eco: 0.2, valle: 0.2 }); toca(1, 'peso', 0.45, { eco: 0 }); toca(1.25, 'bestia_chillido', 0.4, { valle: 0.3, rapidez: 1.12, hasta: 0.8 / c.ritmo });
  },
};

/** Para programar los sonidos de una criatura en el segundo de su movimiento. */
export function voz(c: Compas, mesa: Mesa) {
  const lento = () => (c.ritmo < 1 ? 0.6 : 1), azar = () => 0.97 + Math.random() * 0.06; // en cámara lenta suena más grave, y ninguna vez sale idéntica
  return { toca: (t: number, capa: NombreCapa, fuerza: number, { rapidez = 1, ...como }: Capa = {}) => c.en(t, () => mesa.suena(capa, { fuerza, ...como, rapidez: rapidez * azar() * lento() })) };
}
