import type { Terreno } from '../../reglas/losetas.ts';
import type { Capa } from '../../musica.ts';
import type { Campo } from '../campo.ts';
import type { Grimorio } from './momentosCronista.ts';
import { HUECO, type Mesa, type NombreCapa } from './sonido.ts';

/** Con qué suena cada elemento, con las capas que ya hay. Agua, aire y hielo todavía no tienen grabación propia. */
const BROTA: Partial<Record<Terreno, [NombreCapa, number]>> = {
  fuego: ['brota_fuego', 1], incendio: ['brota_fuego', 0.86], lava: ['brota_lava', 1], tierra: ['brota_tierra', 1], lodo: ['materia', 0.82],
  agua: ['materia', 1.25], aire: ['barrida', 0.85], remolino: ['barrida', 0.75], escarcha: ['cristal', 1.1], vapor: ['humo', 1.15], luz: ['sello', 1.25], oscuridad: ['humo', 0.8],
};

/** El mismo grimorio, pero cada momento también se oye: papel y filo donde el Baluarte es piedra. Cada verso suma capas. */
export function conSonidoDelGrimorio(g: Grimorio, mesa: Mesa): Grimorio {
  const lento = (c: Campo) => (c.ritmo < 1 ? 0.6 : 1), azar = () => 0.97 + Math.random() * 0.06;
  const toca = (c: Campo, capa: NombreCapa, fuerza: number, { rapidez = 1, ...como }: Capa = {}) => mesa.suena(capa, { fuerza, ...como, rapidez: rapidez * azar() * lento(c) });
  /** Crece y se calla un instante antes del golpe. */
  const junta = (c: Campo, capa: NombreCapa, fuerza: number, dura: number, { rapidez = 1, ...como }: Capa = {}) => mesa.suena(capa, { fuerza, ...como, rapidez: rapidez * lento(c), termina: Math.max(0.1, dura - HUECO * c.ritmo) / c.ritmo });
  const elemento = (c: Campo, t: Terreno | null, f: number) => { const [capa, rapidez] = (t && BROTA[t]) ?? ['carta', 1.1]; toca(c, capa, f, { rapidez, eco: 0.2, valle: 0.12 }); };
  const cine = (c: Campo, capa: 'volcan' | 'montana' | 'terremoto', f: number) => {
    toca(c, 'golpe', 0.7 * f, { eco: 0.2, valle: 0.25 * f }); toca(c, capa, 1.05 * f, { valle: 0.4 * f, rapidez: 1.16 - 0.08 * f }); toca(c, 'abismo', f, { eco: 0, rapidez: 1.18 - 0.12 * f });
    mesa.agacha(Math.max(0.1, 0.55 - 0.35 * f), 0.3 + 0.5 * f);
  };
  const pega = (c: Campo, t: Terreno | null, f: 1 | 2 | 3) => { toca(c, 'dagas', 0.3 + 0.12 * f, { rapidez: 1.2 - 0.07 * f }); elemento(c, t, 0.3 + 0.17 * f); };
  const papel = (c: Campo, f: number, rapidez = 1.2) => toca(c, 'carta', f, { rapidez, valle: 0.08 });
  return {
    ...g,
    conjura(c, nivel, t, dura) {
      g.conjura(c, nivel, t, dura); mesa.tensa(0.62 - 0.12 * nivel, dura / c.ritmo); junta(c, 'conjura', 0.26 + 0.09 * nivel, dura, { rapidez: 1.2 - 0.06 * nivel });
      for (let i = 0; i < nivel; i++) c.despues(0.1 + i * dura * 0.26, () => papel(c, 0.3 + 0.06 * nivel, 1.35 - 0.1 * i));
      if (nivel > 1) junta(c, 'succion', 0.12 * nivel, dura); if (nivel > 2) toca(c, 'rugido', 0.36, { rapidez: 1.05, hasta: Math.max(0.1, dura / c.ritmo - 0.42) });
    },
    junta(c, uno, otro, dura) { g.junta(c, uno, otro, dura); mesa.tensa(0.45, dura / c.ritmo); junta(c, 'succion', 0.26, dura); junta(c, 'carga', 0.3, dura, { rapidez: 1.1 }); papel(c, 0.4); elemento(c, uno, 0.2); c.despues(0.24, () => elemento(c, otro, 0.2)); },
    golpea(c, en, t, f) { g.golpea(c, en, t, f); pega(c, t, f); toca(c, 'golpe', 0.3 + 0.12 * f); },
    remata(c, ens, t, f) { g.remata(c, ens, t, f); pega(c, t, f); cine(c, f > 2 && (t === 'incendio' || t === 'lava' || t === 'fuego') ? 'volcan' : 'montana', [0.42, 0.68, 1][f - 1]); if (f > 2) c.despues(0.18, () => toca(c, 'cola', 0.45, { valle: 0.3 })); },
    deja(c, pie, t, dura) { g.deja(c, pie, t, dura); elemento(c, t, 0.62); toca(c, 'peso', 0.24, { eco: 0 }); },
    une(c, pie, da, dura) { g.une(c, pie, da, dura); toca(c, 'barrida', 0.24, { rapidez: 1.2 }); c.despues(0.28, () => { elemento(c, da, 0.6); toca(c, 'peso', 0.35, { eco: 0 }); }); },
    pisa(c, pie, t, dura) { g.pisa(c, pie, t, dura); papel(c, 0.3, 1.35); toca(c, 'pisada', 0.3, { rapidez: 1.15 }); c.despues(0.22, () => elemento(c, t, 0.45)); },
    estado(c, sigue, cual, dura) { g.estado(c, sigue, cual, dura); toca(c, 'sello', 0.42); },
    aturde(c, sigue, dura) { g.aturde(c, sigue, dura); toca(c, 'cristal', 0.45, { rapidez: 1.3, valle: 0.25 }); toca(c, 'sello', 0.35, { rapidez: 1.25 }); },
    cercar(c, radio, llega, dura) { g.cercar(c, radio, llega, dura); toca(c, 'barrida', 0.7, { rapidez: 0.85, valle: 0.2 }); toca(c, 'fuego', 0.75); toca(c, 'brota_fuego', 0.6, { valle: 0.2 }); },
    raja(c, blancos, llega, dura) { g.raja(c, blancos, llega, dura); toca(c, 'mazazo', 0.75); toca(c, 'grieta', 0.95, { valle: 0.3 }); toca(c, 'terremoto', 0.4, { rapidez: 1.1 }); },
    geiser(c, pie) { g.geiser(c, pie); toca(c, 'brota_lava', 0.42, { valle: 0.15 }); },
    sopla(c, blancos, nivel, vuelo, t) { g.sopla(c, blancos, nivel, vuelo, t); for (let i = 0; i < nivel + 1; i++) c.despues(i * 0.05, () => toca(c, 'barrida', 0.34 + 0.1 * nivel, { rapidez: 1.25 - 0.1 * nivel })); papel(c, 0.35); },
    torbellino(c, centro, dura, t) { g.torbellino(c, centro, dura, t); toca(c, 'arrastre', 0.6, { rapidez: 1.1, valle: 0.2, hasta: dura / c.ritmo }); toca(c, 'barrida', 0.6, { rapidez: 0.8, valle: 0.25 }); },
    nubla(c, pie, nivel, dura) { g.nubla(c, pie, nivel, dura); toca(c, 'humo', 0.35 + 0.1 * nivel, { valle: 0.2, rapidez: 0.9 }); toca(c, 'rugido', 0.18 * nivel, { rapidez: 0.9, valle: 0.2 }); },
    graniza(c, pie, nivel, golpe) { g.graniza(c, pie, nivel, golpe); const n = 3 + 3 * nivel; for (let i = 0; i < n; i++) c.despues(0.2 + golpe * i / n * 0.9, () => toca(c, i % 2 ? 'esquirlas' : 'cristal', 0.24 + 0.04 * nivel, { rapidez: 1.2 })); if (nivel > 1) c.despues(golpe, () => { toca(c, 'cristal', 1, { valle: 0.3 }); toca(c, 'mazazo', 0.7); }); },
    embate(c, blancos, nivel, llega) { g.embate(c, blancos, nivel, llega); toca(c, 'arrastre', 0.5 + 0.15 * nivel, { rapidez: 1.15, hasta: (llega + 0.15) / c.ritmo }); if (nivel > 1) toca(c, 'alud', 0.6, { valle: 0.2 }); c.despues(llega, () => toca(c, 'materia', 0.6 + 0.2 * nivel, { rapidez: 1.15, valle: 0.2 })); },
    resaca(c, centro, hasta, ms, dura) { g.resaca(c, centro, hasta, ms, dura); toca(c, 'latigo', 0.7); toca(c, 'arrastre', 0.9, { hasta: dura / c.ritmo }); c.despues(dura, () => toca(c, 'materia', 0.8, { rapidez: 1.15 })); },
    congela(c, pie, dura) { g.congela(c, pie, dura); c.despues(0.28, () => { toca(c, 'cristal', 0.5, { valle: 0.2 }); toca(c, 'esquirlas', 0.3); }); },
    fatuos(c, blancos, nivel, vuelo, t) { g.fatuos(c, blancos, nivel, vuelo, t); blancos.forEach((_, i) => c.despues(i * 0.06, () => toca(c, 'fuego', 0.18 + 0.12 * nivel, { rapidez: 1.35 - 0.1 * nivel }))); toca(c, 'barrida', 0.25, { rapidez: 1.35 }); },
    cepo(c, sigue, dura) { g.cepo(c, sigue, dura); toca(c, 'fauces', 0.6); toca(c, 'materia', 0.85, { rapidez: 0.85, valle: 0.15 }); c.despues(0.3, () => toca(c, 'latigo', 0.6, { rapidez: 0.9 })); },
    escribe(c, escritos, hacia, nivel, dura) { g.escribe(c, escritos, hacia, nivel, dura); for (let i = 0; i <= nivel; i++) c.despues(dura * (0.2 + 0.16 * i), () => toca(c, 'sello', 0.2 + 0.05 * nivel, { rapidez: 1.4 - 0.08 * i })); },
    vuela(c, en, nivel, vuelo, t) { g.vuela(c, en, nivel, vuelo, t); papel(c, 0.5, 1.3); toca(c, 'barrida', 0.28 + 0.12 * nivel, { rapidez: 1.35 - 0.1 * nivel }); },
    deshoja(c, en, nivel, t) { g.deshoja(c, en, nivel, t); papel(c, 0.35 + 0.1 * nivel, 1.1); },
    hojaViva(c, dura) {
      const h = g.hojaViva(c, dura); papel(c, 0.8, 1); toca(c, 'sello', 0.6, { valle: 0.25 });
      return { sitio: h.sitio, absorbe(t) { h.absorbe(t); elemento(c, t, 0.5); toca(c, 'sello', 0.45, { rapidez: 1.2 }); }, gasta() { h.gasta(); toca(c, 'succion', 0.3); papel(c, 0.5); } };
    },
    tablilla(c, en, nivel, carga, vuelo) { g.tablilla(c, en, nivel, carga, vuelo); toca(c, 'piedra', 0.3 + 0.12 * nivel); if (nivel > 2) c.despues(carga * 0.4, () => toca(c, 'terremoto', 0.35, { rapidez: 0.95 })); c.despues(carga, () => toca(c, 'barrida', 0.3 + 0.12 * nivel, { rapidez: 1.2 - 0.12 * nivel })); },
    quiebra(c, en, pie, nivel) { g.quiebra(c, en, pie, nivel); toca(c, nivel > 1 ? 'alud' : 'piedra', 0.4 + 0.15 * nivel, { valle: 0.15 }); if (nivel > 2) toca(c, 'materia', 0.9, { rapidez: 0.8, valle: 0.2 }); },
    lame(c, m, nivel, llega, dura, t) { g.lame(c, m, nivel, llega, dura, t); toca(c, 'latigo', 0.35 + 0.15 * nivel, { rapidez: 1.2 - 0.08 * nivel }); if (nivel > 1) toca(c, 'fuego', 0.35 * nivel, { valle: 0.1, hasta: dura / c.ritmo }); if (nivel > 2) toca(c, 'rugido', 0.6, { valle: 0.3, rapidez: 1.1 }); },
    marca(c, vientos, nivel, detiene, dura, hacia) { g.marca(c, vientos, nivel, detiene, dura, hacia); for (let i = 0; i < 6; i++) c.despues(detiene * (1 - (1 - i / 6) ** 1.6), () => toca(c, 'escudo', 0.12 + 0.02 * i, { rapidez: 1.9 - 0.06 * i })); c.despues(detiene, () => toca(c, 'sello', 0.6, { rapidez: 1.1, valle: 0.2 })); },
    aguja(c, blancos, vientos, vuelo) { g.aguja(c, blancos, vientos, vuelo); toca(c, 'esquirlas', 0.4, { rapidez: 1.2 }); vientos.forEach((v) => elemento(c, v, 0.25)); },
    brujula(c, dura) {
      const b = g.brujula(c, dura); toca(c, 'sello', 0.7, { valle: 0.25 }); papel(c, 0.6);
      return { senala(en, t, vuelo) { b.senala(en, t, vuelo); toca(c, 'escudo', 0.25, { rapidez: 1.7 }); c.despues(0.32, () => toca(c, 'barrida', 0.4, { rapidez: 1.3 })); c.despues(0.32 + vuelo, () => elemento(c, t, 0.65)); } };
    },
    viaja(c, cual, nivel, ruta, dura) { g.viaja(c, cual, nivel, ruta, dura); if (nivel === 1) papel(c, 0.5, 1); else toca(c, cual === 'tablilla' ? 'barrida' : 'arrastre', 0.35 + 0.1 * nivel, { rapidez: cual === 'tablilla' ? 0.8 : 1.15, hasta: (dura + 0.2) / c.ritmo }); if (cual === 'tablilla' && nivel > 2) toca(c, 'fuego', 0.7, { valle: 0.1 }); },
    zancada(c, cual, nivel, de, a, cada) { g.zancada(c, cual, nivel, de, a, cada); toca(c, 'pisada', 0.24 + 0.05 * nivel, { rapidez: 1.15 }); },
  };
}
