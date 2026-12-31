import type { Campo } from './campo.ts';
import type { Mesa } from './pool/sonido.ts';
import { voz } from './sonido_farolero.ts';

const LLEGA = 2 / (1.54 / 1.05) + 0.05, PASO = 1.05 / 2; // en qué segundo alcanza a su víctima, como en guiones_bandidos.ts, y cada cuánto pisa
const PEGA = 0.06, NUDO = 0.08, PASA = 0.15; // en qué segundo de su grabación llegan a su punto más fuerte el tajo y el embate, el nudo y el arma que pasa: es la `cumbre` de sus capas
const GRAVE = 0.6, SORDA = 0.5; // más despacio, el cascabel del collar suena grande y viejo, y las campanillas de su gente, envueltas en trapo
type Toca = ReturnType<typeof voz>['toca'];

/** Pisa lento y pesado. No se esconde: cada paso mueve la malla, y uno de cada dos, el cascabel. */
function camina(toca: Toca, hasta: number): void {
  for (let p = 0.3, i = 0; p < hasta; p += PASO, i++) { toca(p, 'pisada', 0.32, { rapidez: 0.85 }); toca(p + 0.02, 'jefe_malla', 0.3, { rapidez: i % 2 ? 0.9 : 1 }); if (i % 2 === 0) toca(p + 0.06, 'jefe_cascabel', 0.26, { rapidez: GRAVE }); }
}

/** Cómo suena el jefe de los bandidos. A diferencia de su gente, no calla nada: quiere que lo oigan llegar. */
export const SONIDO: Record<'golpe' | 'empellon' | 'soga' | 'llamar', (c: Campo, mesa: Mesa) => void> = {
  golpe(c, mesa) {
    const { toca } = voz(c, mesa), t = LLEGA;
    camina(toca, t); c.en(t, () => mesa.tensa(0.4, 0.8 / c.ritmo));
    toca(t + 0.12, 'jefe_malla', 0.4, { rapidez: 0.8 }); toca(t + 0.64, 'jefe_voz', 0.6, { rapidez: 0.92 }); toca(t + 0.8 - PASA, 'barrida', 0.75, { rapidez: 0.85 });
    c.en(t + 0.84, () => mesa.agacha(0.2, 0.8)); toca(t + 0.84 - PEGA, 'jefe_tajo', 1.18, { eco: 0.2, valle: 0.2, rapidez: 0.92 }); toca(t + 0.84, 'peso', 0.75, { eco: 0 });
    toca(t + 0.92 - PEGA, 'jefe_tajo', 0.8, { valle: 0.15, rapidez: 0.86 }); // el segundo héroe, en el mismo giro
    toca(t + 1.02, 'jefe_cascabel', 0.42, { rapidez: GRAVE }); toca(t + 1.5, 'jefe_malla', 0.26, { rapidez: 0.85 });
  },
  empellon(c, mesa) {
    const { toca } = voz(c, mesa), t = LLEGA;
    camina(toca, t); toca(t + 0.2, 'jefe_malla', 0.38, { rapidez: 0.9 }); toca(t + 0.44, 'jefe_voz', 0.55, { rapidez: 0.88 }); toca(t + 0.5, 'pisada', 0.5, { rapidez: 0.8 });
    c.en(t + 0.64, () => mesa.agacha(0.2, 0.8)); toca(t + 0.64 - PEGA, 'jefe_embate', 1.08, { eco: 0.2, valle: 0.2, rapidez: 0.9 }); toca(t + 0.64, 'peso', 0.72, { eco: 0 });
    toca(t + 0.7, 'arrastre', 0.42, { rapidez: 1.1, hasta: 0.5 / c.ritmo }); toca(t + 0.76, 'jefe_cascabel', 0.42, { rapidez: GRAVE }); // el otro sale empujado
    toca(t + 1.16, 'pisada', 0.3, { valle: 0.1 }); toca(t + 1.5, 'jefe_malla', 0.26, { rapidez: 0.85 });
  },
  soga(c, mesa) {
    const { toca } = voz(c, mesa);
    toca(0.08, 'jefe_malla', 0.34); toca(0.2, 'jefe_cascabel', 0.28, { rapidez: GRAVE }); mesa.tensa(0.4, 1.2 / c.ritmo);
    toca(0.34, 'ladron_cuerda', 0.4, { rapidez: 0.8, hasta: 0.6 / c.ritmo }); toca(0.74, 'ladron_cuerda', 0.5, { rapidez: 0.95, hasta: 0.4 / c.ritmo }); for (const [i, p] of [0.46, 0.72, 0.96].entries()) toca(p, 'barrida', 0.18 + 0.06 * i, { rapidez: 1.35 }); // el lazo gira sobre su cabeza
    toca(1.1, 'jefe_voz', 0.5); toca(1.18, 'latigo', 0.36, { rapidez: 1.1, hasta: 0.3 / c.ritmo });
    c.en(1.48, () => mesa.agacha(0.25, 0.8)); toca(1.48 - NUDO, 'jefe_nudo', 1.3, { eco: 0.15, valle: 0.15 }); toca(1.48, 'peso', 0.45, { eco: 0 });
    toca(1.98 - NUDO, 'jefe_nudo', 0.95, { rapidez: 0.86 }); toca(1.98, 'jefe_voz', 0.55, { rapidez: 0.9 }); toca(2.02, 'jefe_cascabel', 0.36, { rapidez: GRAVE }); // da el tirón
    for (const p of [2.55, 2.88, 3.2]) toca(p, 'jefe_nudo', 0.26, { rapidez: 0.75 }); // el otro forcejea y la cuerda cruje
  },
  llamar(c, mesa) {
    const { toca } = voz(c, mesa), CORRE = 4 / 2.5;
    mesa.tensa(0.35, 1.4 / c.ritmo);
    for (const [i, p] of [0.42, 0.74, 1.06].entries()) { toca(p, 'jefe_asta', 0.6 + 0.12 * i, { valle: 0.2, rapidez: 0.95 }); toca(p, 'peso', 0.3 + 0.08 * i, { eco: 0 }); toca(p + 0.05, 'jefe_cascabel', 0.22, { rapidez: GRAVE }); }
    toca(1.52, 'jefe_silbido', 0.75, { eco: 0.2, valle: 0.5 });
    for (const i of [0, 1]) { // los dos que acuden, uno detrás del otro
      const t = 1.75 + i * 0.16, pega = t + CORRE + 0.48;
      for (let p = t + 0.15; p < t + CORRE; p += 0.36) { toca(p, 'pisada', 0.16, { rapidez: 1.4 }); toca(p + 0.03, i ? 'ladron_cascabel' : 'ladron_harapos', 0.24, { rapidez: i ? SORDA : 1 }); }
      toca(pega - 0.16, 'ladron_jadeo', 0.45, { rapidez: 1 - 0.08 * i }); toca(pega - PEGA, 'ladron_tajo', 1.05 - 0.15 * i, { eco: 0.15, valle: 0.15 }); toca(pega, 'peso', 0.4, { eco: 0 });
      if (!i) c.en(pega, () => mesa.agacha(0.25, 0.8));
    }
  },
};
