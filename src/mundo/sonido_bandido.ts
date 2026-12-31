import type { Campo } from './campo.ts';
import type { Mesa } from './pool/sonido.ts';
import { voz } from './sonido_farolero.ts';

const LLEGA = 2 / (1.45 / 0.92) + 0.05, PASO = 0.46; // en qué segundo alcanza a su víctima, como en guiones_bandidos.ts, y cada cuánto pisa
const PEGA = 0.06; // el tajo y el gancho llegan a su punto más fuerte en este segundo de la grabación: es la `cumbre` de sus capas
const SORDA = 0.5; // a media velocidad, las campanillas suenan envueltas en trapo y no a cascabel

/** Cómo suena el bandido. Lo delatan las campanillas robadas que lleva al cinto; a traición las calla con la mano, y por eso no se oye venir. */
export const SONIDO: Record<'golpe' | 'gancho' | 'traicion', (c: Campo, mesa: Mesa) => void> = {
  golpe(c, mesa) {
    const { toca } = voz(c, mesa), t = LLEGA;
    for (let p = 0.3; p < t; p += PASO) { toca(p, 'pisada', 0.16, { rapidez: 1.4 }); toca(p, 'ladron_harapos', 0.24); toca(p + 0.04, 'ladron_cascabel', 0.42, { rapidez: SORDA }); }
    toca(t + 0.3, 'ladron_jadeo', 0.55); toca(t + 0.34, 'barrida', 0.4, { rapidez: 1.4 });
    c.en(t + 0.48, () => mesa.agacha(0.25, 0.5)); toca(t + 0.48 - PEGA, 'ladron_tajo', 1.3, { eco: 0.15, valle: 0.15 }); toca(t + 0.48, 'peso', 0.5, { eco: 0 });
    toca(t + 0.56, 'ladron_cascabel', 0.5, { rapidez: SORDA }); toca(t + 1.0, 'ladron_harapos', 0.22, { rapidez: 0.9 });
  },
  gancho(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.1, 'ladron_harapos', 0.26); toca(0.24, 'ladron_cascabel', 0.42, { rapidez: SORDA }); mesa.tensa(0.4, 1.1 / c.ritmo);
    toca(0.32, 'ladron_cuerda', 0.42, { rapidez: 0.95, hasta: 0.55 / c.ritmo }); toca(0.4, 'barrida', 0.18, { rapidez: 1.6 }); toca(0.66, 'barrida', 0.24, { rapidez: 1.7 }); toca(0.72, 'ladron_cuerda', 0.5, { rapidez: 1.15, hasta: 0.4 / c.ritmo }); toca(0.86, 'barrida', 0.3, { rapidez: 1.8 }); // cada vuelta, más rápida
    toca(1.0, 'ladron_jadeo', 0.5); toca(1.06, 'latigo', 0.4, { rapidez: 1.3, hasta: 0.4 / c.ritmo });
    c.en(1.36, () => mesa.agacha(0.25, 0.8)); toca(1.36 - PEGA, 'ladron_garfio', 1.35, { eco: 0.15, valle: 0.15 }); toca(1.36, 'peso', 0.45, { eco: 0 });
    toca(1.5 - PEGA, 'ladron_garfio', 0.7, { rapidez: 0.9 }); toca(1.5, 'ladron_jadeo', 0.6, { rapidez: 0.94 }); toca(1.52, 'arrastre', 0.4, { rapidez: 1.2, hasta: 0.6 / c.ritmo }); // jala y lo trae a rastras
    toca(2.02, 'pisada', 0.3, { valle: 0.1, rapidez: 1.2 }); toca(2.3, 'ladron_cascabel', 0.34, { rapidez: SORDA });
  },
  traicion(c, mesa) {
    const { toca } = voz(c, mesa), t = LLEGA;
    for (let p = 0.3; p < t; p += PASO) { toca(p, 'pisada', 0.06, { rapidez: 1.6 }); toca(p, 'ladron_harapos', 0.12, { rapidez: 0.85 }); } // ni una campanilla
    toca(t + 0.12, 'ladron_harapos', 0.16, { rapidez: 0.8 }); c.en(t, () => mesa.tensa(0.2, 1.1 / c.ritmo));
    toca(t + 0.66, 'ladron_harapos', 0.6, { rapidez: 1.1 }); toca(t + 0.7, 'ladron_cascabel', 0.6, { rapidez: SORDA }); // salta y las suelta: ya es tarde
    toca(t + 0.94, 'ladron_jadeo', 0.6, { rapidez: 1.06 }); toca(t + 0.98, 'barrida', 0.4, { rapidez: 1.3 });
    c.en(t + 1.13, () => mesa.agacha(0.12, 1)); toca(t + 1.13 - PEGA, 'ladron_tajo', 1.2, { eco: 0.2, valle: 0.25 }); toca(t + 1.13 - PEGA, 'ladron_tajo', 0.8, { rapidez: 0.85 }); toca(t + 1.13, 'peso', 0.55, { eco: 0 });
    toca(t + 1.2, 'ladron_cascabel', 0.45, { rapidez: SORDA }); toca(t + 1.7, 'ladron_harapos', 0.24); toca(t + 2.05, 'pisada', 0.16, { rapidez: 1.4 });
  },
};
