import capas from '../../datos/capas.json' with { type: 'json' };
import type { Capa } from '../../musica.ts';
import type { Campo } from '../campo.ts';
import type { Elemento, Pool } from './pool.ts';

export type NombreCapa = keyof typeof capas;
/** Quien toca las capas. `agacha` baja la música de golpe y `tensa`, poco a poco mientras algo se carga. */
export interface Mesa { suena(capa: NombreCapa, como: Capa): void; agacha(queda: number, dura: number): void; tensa(queda: number, dura: number): void }

/** Las tomas de una capa se turnan, para que un golpe no suene igual dos veces. */
export function turnar(): (capa: NombreCapa) => string {
  const va = new Map<NombreCapa, number>();
  return (n) => { const { usa } = capas[n], i = va.get(n) ?? 0; va.set(n, i + 1); return `${n}-${usa[i % usa.length]}`; };
}
/** Todos los archivos que puede pedir un pool con sonido. */
export const archivos = Object.entries(capas).flatMap(([n, { usa }]) => usa.map((i) => `${n}-${i}`));

const BROTA: Partial<Record<Elemento, NombreCapa>> = { fuego: 'brota_fuego', tierra: 'brota_tierra', lava: 'brota_lava' };
const brota = (e: Elemento | ''): NombreCapa => (e && BROTA[e]) || 'brota_tierra';

/** El mismo pool, pero cada momento también se oye. El dibujo no cambia.
 *
 * Un golpe grande se arma como en el cine: algo crece y la música se retira, un instante de silencio, pega seco, el grave cae al fondo y la cola se pierde en un valle.
 * Lo pequeño (pisadas, estados, Furia) suena bajo a propósito: sin contraste, nada parece poderoso.
 * Cada nivel y cada punto de Furia suman capas, igual que en lo visual. */
/** El silencio justo antes de un golpe, en segundos: es lo que más lo agranda. */
export const HUECO = 0.08;
export function conSonido(pool: Pool, mesa: Mesa): Pool {
  // En cámara lenta todo suena más grave, sin perder el cuadro que lo causa.
  const lento = (c: Campo) => (c.ritmo < 1 ? 0.6 : 1), azar = () => 0.97 + Math.random() * 0.06;
  const toca = (c: Campo, capa: NombreCapa, fuerza: number, { rapidez = 1, ...como }: Capa = {}) => mesa.suena(capa, { fuerza, ...como, rapidez: rapidez * azar() * lento(c) });
  /** Crece durante `dura` y termina justo cuando llega lo que sigue. */
  const crece = (c: Campo, capa: NombreCapa, fuerza: number, dura: number, { rapidez = 1, ...como }: Capa = {}) => mesa.suena(capa, { fuerza, ...como, rapidez: rapidez * lento(c), termina: dura / c.ritmo });
  /** Lo que se carga antes de un golpe se calla un instante antes de que pegue. */
  const junta = (c: Campo, capa: NombreCapa, fuerza: number, dura: number, como?: Capa) => crece(c, capa, fuerza, Math.max(0.1, dura - HUECO * c.ritmo), como);
  const amenaza = (c: Campo, fuerza: number, dura: number, rapidez: number) => toca(c, 'rugido', fuerza, { valle: 0.06, rapidez, hasta: Math.max(0.1, dura / c.ritmo - 0.42) });
  /** El golpe de cine: ataque, cuerpo, caída del grave y cola enorme. `f` va de 0.4, un golpe serio, a 1.3, el más grande del juego. */
  const cine = (c: Campo, capa: 'volcan' | 'montana' | 'erupcion' | 'terremoto', f: number) => {
    toca(c, 'golpe', 0.8 * f, { eco: 0.2, valle: 0.25 * f }); toca(c, capa, 1.25 * f, { valle: 0.4 * f, rapidez: 1.06 - 0.08 * f }); toca(c, 'abismo', 1.1 * f, { eco: 0, rapidez: 1.1 - 0.12 * f });
    mesa.agacha(Math.max(0.08, 0.5 - 0.35 * f), 0.35 + 0.6 * f);
  };
  const maza = (c: Campo, f: number) => { toca(c, 'mazazo', 1.1 * f, { eco: 0.2, valle: 0.12 * f, rapidez: 1.08 - 0.08 * f }); toca(c, 'golpe', 0.6 * f); };
  const elemento = (c: Campo, e: Elemento | '', f: number) => toca(c, brota(e), f, { eco: 0.2, valle: 0.1 });

  return {
    ...pool,
    // ---------- recitar y cargar ----------
    conjura(c, nivel, dura) {
      pool.conjura(c, nivel, dura); mesa.tensa(0.6 - 0.12 * nivel, dura / c.ritmo);
      junta(c, 'conjura', 0.24 + 0.09 * nivel, dura, { rapidez: 1.12 - 0.06 * nivel });
      if (nivel > 1) junta(c, 'succion', 0.11 * nivel, dura); if (nivel > 2) amenaza(c, 0.42, dura, 0.9);
    },
    carga(c, furia, dura) {
      pool.carga(c, furia, dura); mesa.tensa(0.6 - 0.12 * furia, dura / c.ritmo);
      junta(c, 'carga', 0.26 + 0.09 * furia, dura, { rapidez: 1.08 - 0.05 * furia }); if (furia) c.despues(0.2, () => toca(c, 'piedra', 0.12 + 0.06 * furia));
      if (furia > 1) junta(c, 'succion', 0.12 * furia, dura); if (furia > 2) amenaza(c, 0.45, dura, 0.88);
    },
    comprime(c, dura) {
      pool.comprime(c, dura); mesa.tensa(0.06, dura / c.ritmo);
      junta(c, 'succion', 0.55, dura); junta(c, 'carga', 0.42, dura, { rapidez: 0.9 }); junta(c, 'conjura', 0.32, dura); amenaza(c, 0.5, dura, 0.8);
      [0.40, 0.70, 1.0].forEach((t, i) => c.despues(t, () => toca(c, 'latido', 0.45 + 0.12 * i, { eco: 0, rapidez: 1 + 0.06 * i })));
    },
    // ---------- golpes ----------
    brota(c, nivel) {
      pool.brota(c, nivel); maza(c, 0.6 + 0.15 * nivel);
      cine(c, nivel > 2 ? 'volcan' : 'montana', [0.42, 0.68, 1][nivel - 1] ?? 1); if (nivel > 2) c.despues(0.2, () => toca(c, 'cola', 0.5, { valle: 0.3 }));
    },
    area(c, ...args) { pool.area(c, ...args); cine(c, 'volcan', 1.1); for (const t of [0.04, 0.2]) c.despues(t, () => toca(c, 'brota_lava', 0.75, { valle: 0.2 })); c.despues(0.3, () => toca(c, 'cola', 0.5, { valle: 0.3 })); },
    lanza(c, blanco, vuelo, furia) { pool.lanza(c, blanco, vuelo, furia); toca(c, 'barrida', 0.34 + 0.08 * furia, { rapidez: 1.12 - 0.06 * furia }); toca(c, 'fuego', 0.18 + 0.1 * furia, { eco: 0.25 }); },
    impacto(c, pie, en, furia) {
      pool.impacto(c, pie, en, furia); maza(c, 0.75 + 0.09 * furia);
      cine(c, furia > 2 ? 'volcan' : 'montana', [0.4, 0.54, 0.76, 1.15][furia] ?? 1.15); if (furia > 0) toca(c, 'materia', 0.4 + 0.1 * furia); if (furia > 1) toca(c, 'brota_fuego', 0.3 * furia, { valle: 0.2 });
      if (furia > 2) c.despues(0.16, () => toca(c, 'cola', 0.6, { valle: 0.35 }));
    },
    tiembla(c, celdas, nivel, sube) {
      pool.tiembla(c, celdas, nivel, sube); maza(c, 0.5 + 0.12 * nivel); cine(c, 'terremoto', 0.35 + 0.28 * nivel);
      if (nivel > 1) toca(c, 'montana', 0.35 * nivel, { valle: 0.3 }); if (nivel > 2) c.despues(0.55, () => toca(c, 'alud', 0.7, { valle: 0.25 }));
    },
    barre(c, dura, e, fuerza) { pool.barre(c, dura, e, fuerza); toca(c, 'barrida', 0.28 + 0.1 * fuerza, { rapidez: 1.18 - 0.09 * fuerza }); if (e === 'fuego' || e === 'lava') toca(c, 'fuego', 0.15 * fuerza); },
    golpea(c, en, e, fuerza) {
      pool.golpea(c, en, e, fuerza); maza(c, 0.45 + 0.2 * fuerza); if (e) elemento(c, e, 0.2 + 0.15 * fuerza);
      if (fuerza > 1) { toca(c, 'peso', 0.3 * fuerza, { eco: 0 }); mesa.agacha(0.5, 0.25); } if (fuerza > 2) cine(c, e ? 'volcan' : 'montana', 0.75);
    },
    // ---------- elementos y suelo ----------
    rastro(c, pie, e, dura) { pool.rastro(c, pie, e, dura); toca(c, 'pisada', 0.4); elemento(c, e, 0.42); },
    terreno(c, pie, e, dura) { pool.terreno(c, pie, e, dura); elemento(c, e, 0.75); toca(c, 'peso', 0.45, { eco: 0 }); },
    huella(c, pie) { pool.huella(c, pie); toca(c, 'pisada', 0.45); },
    grieta(c, a, dura) {
      const g = pool.grieta(c, a, dura); toca(c, 'grieta', 0.9, { valle: 0.3 });
      return {
        sacude(i, furia) { g.sacude(i, furia); maza(c, 0.55 + 0.08 * i); cine(c, 'montana', 0.5 + 0.13 * i); },
        sube() { g.sube(); crece(c, 'furia', 0.45, 0.42); },
        fin() { g.fin(); toca(c, 'rugido', 0.9, { valle: 0.35 }); cine(c, 'volcan', 0.75); },
      };
    },
    alud(c, celdas, dura) {
      pool.alud(c, celdas, dura); toca(c, 'colmillos', 0.4);
      celdas.forEach(({ peso }, i) => c.despues(i * 0.09 + 0.28, () => { toca(c, 'alud', peso ? 1 : 0.8, { valle: 0.2 }); if (peso) cine(c, 'montana', 1.05); else maza(c, 0.55); }));
      c.despues(0.8, () => toca(c, 'cola', 0.5, { valle: 0.3 }));
    },
    // ---------- protegerse y curarse ----------
    escudo(c, piezas, dura) { pool.escudo(c, piezas, dura); for (let i = 0; i < piezas; i++) c.despues(i * 0.1, () => toca(c, 'escudo', 0.75 + 0.1 * i, { valle: 0.22, rapidez: 1.12 - 0.1 * i })); if (piezas > 1) toca(c, 'peso', 0.25 * piezas, { eco: 0 }); },
    ventaja(c) { pool.ventaja(c); toca(c, 'sello', 0.7, { valle: 0.2 }); toca(c, 'rugido', 0.6, { valle: 0.3, rapidez: 1.15 }); toca(c, 'escudo', 0.4, { valle: 0.3, rapidez: 1.3 }); },
    cura(c, de, nivel, dura) { pool.cura(c, de, nivel, dura); crece(c, 'vida', 0.5 + 0.12 * nivel, dura, { valle: 0.25 }); c.despues(dura, () => { toca(c, 'latido', 0.6 + 0.12 * nivel, { valle: 0.1 }); toca(c, 'abismo', 0.2 * nivel, { eco: 0, rapidez: 1.2 }); }); },
    corazon(c, dura) {
      const h = pool.corazon(c, dura); toca(c, 'latido', 0.9); toca(c, 'rugido', 0.6, { valle: 0.3 }); elemento(c, 'fuego', 0.4);
      return {
        cura() { h.cura(); toca(c, 'latido', 0.7); crece(c, 'vida', 0.45, 0.5); },
        hiere(uso) { h.hiere(uso); maza(c, 0.6 + 0.1 * uso); elemento(c, 'fuego', 0.45 + 0.15 * uso); cine(c, 'montana', 0.35 + 0.12 * uso); c.despues(0.4, () => toca(c, 'latido', 0.6 + 0.15 * uso, { rapidez: 1 + 0.08 * uso })); },
        fin() { h.fin(); cine(c, 'volcan', 1); elemento(c, 'lava', 0.7); toca(c, 'rugido', 0.8, { valle: 0.4, rapidez: 0.85 }); },
      };
    },
    acumula(c, de) { pool.acumula(c, de); crece(c, 'furia', 0.42, 0.44); c.despues(0.44, () => toca(c, 'latido', 0.5, { eco: 0.05 })); },
    // ---------- cráter ----------
    boca(c, nivel, dura) { pool.boca(c, nivel, dura); toca(c, 'colmillos', 0.4 + 0.09 * nivel, { valle: 0.1 }); if (nivel > 1) toca(c, 'terremoto', 0.12 * nivel, { rapidez: 0.9 }); },
    muerde(c, pie, e, nivel) { pool.muerde(c, pie, e, nivel); toca(c, 'barrida', 0.5); c.despues(0.2, () => { toca(c, 'fauces', 1.1, { valle: 0.2 }); elemento(c, e, 0.6); cine(c, 'montana', 0.35 + 0.17 * nivel); }); },
    traga(c, m, camino, llega, dura) {
      pool.traga(c, m, camino, llega, dura); toca(c, 'barrida', 0.6, { rapidez: 1.1 });
      c.despues(llega, () => { toca(c, 'latigo', 1, { valle: 0.15 }); toca(c, 'fauces', 0.7); toca(c, 'peso', 0.6, { eco: 0 }); });
      c.despues(Math.max(llega, dura - 0.88), () => { toca(c, 'arrastre', 0.95, { hasta: 0.8 / c.ritmo }); toca(c, 'colmillos', 0.6); }); c.despues(dura - 0.1, () => { maza(c, 0.6); cine(c, 'montana', 0.55); });
    },
    // ---------- enemigos ----------
    baja(c, m, dura) { pool.baja(c, m, dura); maza(c, 0.6); toca(c, 'ceniza', 0.9, { valle: 0.2 }); c.despues(0.25, () => crece(c, 'vida', 0.5, dura - 0.45, { valle: 0.2 })); c.despues(dura - 0.2, () => toca(c, 'latido', 0.7)); },
    cae(c, m) { pool.cae(c, m); toca(c, 'ceniza', 0.9, { valle: 0.25 }); toca(c, 'peso', 0.5, { eco: 0 }); },
    estado(c, sigue, cual, dura, puesto) { pool.estado(c, sigue, cual, dura, puesto); toca(c, 'sello', 0.4, { rapidez: 1.08 - 0.08 * (puesto ?? 0) }); },
    rodela(c, m, dura) {
      const r = pool.rodela(c, m, dura);
      return { para() { r.para(); toca(c, 'bloqueo', 0.8); }, atraviesa(cuanto) { r.atraviesa(cuanto); toca(c, 'bloqueo', 0.6); toca(c, 'madera', 0.4 + 0.6 * cuanto, { valle: 0.1 }); } };
    },
    humo(c, m, llega, dura) { pool.humo(c, m, llega, dura); toca(c, 'barrida', 0.4); c.despues(llega * 0.6, () => { toca(c, 'humo', 1, { valle: 0.25 }); toca(c, 'peso', 0.4, { eco: 0 }); }); },
    sujeta(c, m, e, dura) { pool.sujeta(c, m, e, dura); c.despues(0.2, () => { toca(c, 'cadenas', 1.05, { valle: 0.2 }); elemento(c, e, 0.4); cine(c, 'montana', 0.5); }); },
    // ---------- armas del volcán ----------
    persistente(c, cual, dura) {
      const t = pool.persistente(c, cual, dura); toca(c, 'rugido', 0.65, { valle: 0.3 }); toca(c, cual === 'alud' ? 'colmillos' : cual === 'roca' ? 'sello' : 'brota_fuego', 0.7, { valle: 0.15 }); toca(c, 'latido', 0.6);
      return {
        usa(i, a) { t.usa(i, a); if (cual === 'alud') { toca(c, 'fuego', 0.3); c.despues(0.16, () => toca(c, 'alud', 0.45, { rapidez: 1.15 })); } else if (cual === 'brasas') elemento(c, 'fuego', 0.55 + 0.1 * i); else { toca(c, 'materia', 0.55); toca(c, 'sello', 0.5); } },
        fin() { t.fin(); cine(c, 'volcan', 0.9); toca(c, 'rugido', 0.8, { valle: 0.35, rapidez: 0.88 }); },
      };
    },
    represalia(c, dura) {
      const r = pool.represalia(c, dura); toca(c, 'dagas', 1, { valle: 0.2 }); elemento(c, 'fuego', 0.55); toca(c, 'peso', 0.5, { eco: 0 });
      return { responde(a) { r.responde(a); toca(c, 'barrida', 0.45, { rapidez: 1.2 }); c.despues(0.18, () => { toca(c, 'dagas', 0.7, { rapidez: 1.12 }); maza(c, 0.6); elemento(c, 'fuego', 0.7); cine(c, 'montana', 0.45); }); } };
    },
    empala(c, m, dura) {
      const p = pool.empala(c, m, dura); c.despues(0.05, () => { toca(c, 'obsidiana', 1.15, { valle: 0.2 }); maza(c, 0.7); cine(c, 'montana', 1); });
      return { rompe() { p.rompe(); toca(c, 'cristal', 1, { valle: 0.25 }); cine(c, 'montana', 0.55); c.despues(0.16, () => crece(c, 'furia', 0.5, 0.5)); } };
    },
    esquirlas(c, blancos, carga, vuela) {
      const n = blancos.length; pool.esquirlas(c, blancos, carga, vuela); mesa.tensa(0.4, carga / c.ritmo);
      junta(c, 'succion', 0.26 + 0.05 * n, carga); junta(c, 'carga', 0.22 + 0.05 * n, carga); toca(c, 'piedra', 0.35);
      c.despues(carga, () => { toca(c, 'esquirlas', 0.5 + 0.06 * n, { valle: 0.1 }); toca(c, 'barrida', 0.35); }); c.despues(carga + vuela, () => { cine(c, 'montana', 0.35 + 0.13 * n); blancos.forEach((_, i) => c.despues(i * 0.03, () => toca(c, i % 2 ? 'obsidiana' : 'cristal', 0.75, { valle: 0.15 }))); });
    },
    abanico(c, celdas, nivel, vuela) {
      pool.abanico(c, celdas, nivel, vuela); toca(c, 'barrida', 0.34 + 0.07 * nivel, { rapidez: 1.1 - 0.06 * nivel }); toca(c, nivel > 1 ? 'carbones' : 'cola', 0.3 + 0.08 * nivel);
      celdas.forEach((_, i) => c.despues(vuela + i * 0.05, () => { if (nivel > 1) elemento(c, nivel > 2 ? 'lava' : 'fuego', 0.5 + 0.08 * nivel); else toca(c, 'alud', 0.4, { rapidez: 1.2 }); }));
      c.despues(vuela, () => { maza(c, 0.45 + 0.1 * nivel); cine(c, nivel > 2 ? 'volcan' : 'montana', [0.42, 0.68, 1.1][nivel - 1] ?? 1.1); });
    },
    rocaEnMaza(c, pie, dura, avance) {
      pool.rocaEnMaza(c, pie, dura, avance);
      toca(c, 'piedra', .58, { rapidez: 1.12, hasta: dura / c.ritmo });
    },
    vierte(c, pie, nivel, dura) {
      pool.vierte(c, pie, nivel, dura); toca(c, 'piedra', 0.5);
      if (nivel > 1) c.despues(0.2, () => toca(c, 'crisol', 0.55 + 0.15 * nivel, { valle: 0.15, hasta: dura / c.ritmo }));
      c.despues(0.36, () => { if (nivel > 1) elemento(c, nivel > 2 ? 'lava' : 'fuego', 0.3 * nivel); else { toca(c, 'alud', 0.8, { valle: 0.15 }); maza(c, 0.6); } cine(c, nivel > 2 ? 'volcan' : 'montana', [0.45, 0.72, 1.15][nivel - 1] ?? 1.15); });
    },
    recupera(c, i, dura) { pool.recupera(c, i, dura); maza(c, 0.55); toca(c, 'escudo', 0.4, { rapidez: 1.15 }); toca(c, 'carta', 0.75, { valle: 0.2 }); },
    erupcion(c, blancos, vuela) {
      pool.erupcion(c, blancos, vuela); cine(c, 'erupcion', 1.3); toca(c, 'volcan', 1.1, { valle: 0.4 }); toca(c, 'brota_lava', 0.9, { valle: 0.2 }); mesa.agacha(0.05, 2.4);
      c.despues(vuela, () => { cine(c, 'montana', 1); mesa.agacha(0.05, 2); }); blancos.forEach((_, i) => c.despues(vuela + i * 0.04, () => { elemento(c, 'fuego', 0.6); if (i % 2) toca(c, 'mazazo', 0.7, { valle: 0.2 }); })); c.despues(vuela + 0.35, () => toca(c, 'cola', 0.7, { valle: 0.4 }));
    },
  };
}
