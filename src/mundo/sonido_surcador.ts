import type { Campo } from './campo.ts';
import type { Gesto } from './guion_surcador.ts';
import type { Mesa } from './pool/sonido.ts';
import { voz } from './sonido_farolero.ts';

const PASO = 1.16 / 2, ANDA = 5.8; // dos veces por ciclo caen tres patas casi juntas; cuánto camina en el patio, como en guion_surcador.ts

/** Cómo suena El Surcador. Sus colmillos arrastrando recuerdan a una carreta, que es con lo que los viajeros lo confunden. */
export const SONIDO: Record<Gesto, (c: Campo, mesa: Mesa) => void> = {
  reposo(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.2, 'surca_aliento', 0.45, { valle: 0.12 }); toca(1.5, 'surca_filamentos', 0.2, { valle: 0.05 }); toca(2.9, 'surca_filamentos', 0.14, { rapidez: 0.9 }); toca(3.1, 'surca_aliento', 0.32, { valle: 0.18, rapidez: 0.9 });
  },
  caminar(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.3, 'surca_arrastre', 0.5, { valle: 0.1 }); toca(2.9, 'surca_arrastre', 0.5, { valle: 0.1, hasta: (ANDA - 2.9) / c.ritmo }); // la segunda entra antes de que se apague la primera
    for (let t = PASO, i = 0; t < ANDA; t += PASO, i++) { toca(t - 0.07, 'surca_pata', i % 2 ? 0.5 : 0.62, { valle: 0.06 }); toca(t + 0.03, 'surca_pata', 0.24, { rapidez: 1.2 }); }
    toca(1.9, 'surca_aliento', 0.28, { valle: 0.15 });
  },
  rastrear(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.1, 'surca_aliento', 0.4, { valle: 0.12, hasta: 1.6 / c.ritmo }); mesa.tensa(0.35, 2.4 / c.ritmo);
    toca(0.55, 'surca_filamentos', 0.32); toca(1.2, 'surca_filamentos', 0.42); toca(1.75, 'surca_filamentos', 0.36, { rapidez: 1.1, hasta: 0.45 / c.ritmo });
    toca(1.45, 'pisada', 0.16, { valle: 0.1, rapidez: 1.3 }); toca(1.95, 'pisada', 0.2, { valle: 0.1, rapidez: 1.25 }); toca(2.4, 'pisada', 0.3, { valle: 0.2, rapidez: 1.2 }); // quien camina cerca
    c.en(2.55, () => mesa.agacha(0.12, 1.4)); toca(2.55, 'surca_alerta', 1.05, { eco: 0.2, valle: 0.3 }); toca(2.55, 'peso', 0.25, { eco: 0 });
  },
  golpe(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.02, 'surca_aliento', 0.4, { rapidez: 1.25, hasta: 0.4 / c.ritmo }); toca(0.2, 'surca_arrastre', 0.65, { rapidez: 1.45, hasta: 0.55 / c.ritmo }); toca(0.72, 'barrida', 0.5, { rapidez: 1.1 });
    c.en(0.92, () => mesa.agacha(0.15, 0.9)); toca(0.92, 'surca_cornada', 1.2, { eco: 0.2, valle: 0.25 }); toca(0.92, 'surca_cornada', 0.9, { eco: 0.2 }); toca(0.92, 'peso', 0.5, { eco: 0 });
    toca(0.98, 'surca_bramido', 0.85, { valle: 0.45, rapidez: 0.94, hasta: 1.4 / c.ritmo }); toca(1.43, 'pisada', 0.35, { valle: 0.15 }); // y a quien golpeó le toca caer
  },
};
