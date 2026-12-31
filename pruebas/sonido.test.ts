import { existsSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import capas from '../src/datos/capas.json';
import type { Campo } from '../src/mundo/campo.ts';
import { ensayarAlud, ensayarBrasas, ensayarCarbon, ensayarCosechaCon, ensayarCrater, ensayarErupcion, ensayarMagmaCon, ensayarPuas, ensayarRoca, ensayarTemblor } from '../src/mundo/pool/cartas.ts';
import { estampa } from '../src/mundo/pool/estampa.ts';
import type { Pool } from '../src/mundo/pool/pool.ts';
import { HUECO, archivos, conSonido, turnar, type NombreCapa } from '../src/mundo/pool/sonido.ts';
import { SONIDO as BANDIDO } from '../src/mundo/sonido_bandido.ts';
import { SONIDO } from '../src/mundo/sonido_farolero.ts';
import { SONIDO as JEFE } from '../src/mundo/sonido_jefe.ts';
import { SONIDO as SURCADOR } from '../src/mundo/sonido_surcador.ts';
import type { Capa } from '../src/musica.ts';

type Suena = { capa: NombreCapa; como: Capa; en: number };
const vivo = () => new Proxy({}, { get: () => () => undefined });
/** Un patio sin dibujo ni bocinas: hace lo que se programa en orden y anota cada sonido con su segundo. */
function oye(corre: (c: Campo, p: Pool) => unknown, ritmo = 1) {
  const suena: Suena[] = [], musica: string[] = [], pide: string[] = [], cola: [number, () => void][] = [], nada = () => undefined, punto = () => new THREE.Vector3();
  let ahora = 0, fin = Infinity; const muneco = () => ({ raiz: new THREE.Group(), sacudir: nada });
  const partes = { ritmo, munecos: [muneco(), muneco(), muneco(), muneco()], efectos: vivo(), yo: { raiz: new THREE.Group(), heroe: vivo(), get maza() { return punto(); }, get pecho() { return punto(); }, get escudo() { return punto(); } }, en: (t: number, f: () => void) => { cola.push([t, f]); }, despues: (t: number, f: () => void) => { cola.push([ahora + t, f]); }, ensayar: (g: (c: Campo) => number) => { fin = g(c); } };
  const c = new Proxy(partes, { get: (o, k) => (k in o ? o[k as keyof typeof o] : nada) }) as unknown as Campo;
  const mudo = { tardaArea: 0.3, ...Object.fromEntries(Object.entries(estampa).filter(([, f]) => typeof f === 'function').map(([n]) => [n, () => { pide.push(n); return vivo(); }])) } as unknown as Pool;
  corre(c, conSonido(mudo, { suena: (capa, como) => { suena.push({ capa, como, en: ahora }); }, agacha: () => { musica.push('agacha'); }, tensa: () => { musica.push('tensa'); } }));
  while (cola.length) { const [t, f] = cola.sort((a, b) => a[0] - b[0]).shift()!; ahora = t; f(); }
  return { suena, musica, pide, fin, de: (n: NombreCapa) => suena.filter((s) => s.capa === n), fuerza: suena.reduce((s, x) => s + x.como.fuerza!, 0) };
}
/** Los momentos que pegan: todos llevan golpe de cine y bajan la música, hasta en su nivel más chico. */
const GOLPES = ['brota', 'impacto', 'area', 'tiembla', 'muerde', 'alud', 'empala', 'esquirlas', 'abanico', 'armarRoca', 'erupcion'];
const v = () => new THREE.Vector3(), dice = () => undefined, niveles = [1, 2, 3] as const, mitades = ['superior', 'inferior'] as const;
const CARTAS: Record<string, (c: Campo, p: Pool, mitad: (typeof mitades)[number], n: 1 | 2 | 3) => unknown> = {
  cosecha: (c, p, m, n) => ensayarCosechaCon(c, p, m, n, 2, dice), magma: (c, p, m, n) => ensayarMagmaCon(c, p, m, n, dice), temblor: (c, p, m, n) => ensayarTemblor(c, p, m, n, dice),
  crater: (c, p, m, n) => ensayarCrater(c, p, m, n, dice), alud: (c, p, m) => ensayarAlud(c, p, m, dice), brasas: (c, p, m, n) => ensayarBrasas(c, p, m, n, dice),
  puas: (c, p, m, n) => ensayarPuas(c, p, m, n, dice), carbon: (c, p, m, n) => ensayarCarbon(c, p, m, n, dice), roca: (c, p, m, n) => ensayarRoca(c, p, m, n, dice),
};

test('cada toma que se usa tiene su archivo, y no sobra ninguno', () => {
  for (const n of archivos) expect(existsSync(`public/sonidos/capas/${n}.mp3`), n).toBe(true);
  expect(readdirSync('public/sonidos/capas').map((f) => f.replace('.mp3', '')).sort()).toEqual([...archivos].sort());
});
test.each([1, 2] as const)('Roca nivel %i suena al romperse y prende solo en Resonante', (nivel) => {
  const { de } = oye((c, p) => ensayarRoca(c, p, 'superior', nivel, dice));
  const golpes = de('mazazo');
  expect(de('crisol')).toHaveLength(0);
  expect(golpes).toHaveLength(nivel);
  expect(de('alud')[0].en).toBe(golpes.at(-1)!.en);
  if (nivel === 1) expect(de('brota_fuego')).toHaveLength(0);
  else expect(de('brota_fuego')[0].en).toBe(golpes[0].en);
});
test('Roca arcana reúne piedra en el salto y hace sonar la Lava al aterrizar, sin crisol', () => {
  const { de, pide } = oye((c, p) => ensayarRoca(c, p, 'superior', 3, dice));
  expect(pide).not.toContain('vierte');
  expect(de('crisol')).toHaveLength(0);
  expect(de('mazazo')).toHaveLength(1);
  const impacto = de('mazazo')[0].en;
  expect(de('piedra').some((s) => s.en < impacto)).toBe(true);
  expect(de('brota_lava').every((s) => s.en === impacto)).toBe(true);
  expect(de('brota_lava').length).toBeGreaterThan(0);
});
test('las tomas de una capa se turnan', () => {
  const toma = turnar(), dos = capas.maza.usa; expect([toma('maza'), toma('golpe'), toma('maza'), toma('maza')]).toEqual([`maza-${dos[0]}`, `golpe-${capas.golpe.usa[0]}`, `maza-${dos[1]}`, `maza-${dos[0]}`]);
});
for (const [carta, corre] of Object.entries(CARTAS)) test(`${carta}: las dos mitades suenan en cada nivel, sin pasarse del final`, () => {
  for (const mitad of mitades) for (const n of niveles) {
    const { suena, fin, musica, pide } = oye((c, p) => corre(c, p, mitad, n)), donde = `${mitad} ${n}`;
    expect(suena.length, donde).toBeGreaterThan(2); if (pide.some((x) => GOLPES.includes(x))) expect(musica, donde).toContain('agacha');
    for (const s of suena) { expect(s.en, `${donde} ${s.capa}`).toBeLessThanOrEqual(fin); expect(s.como.fuerza, s.capa).toBeGreaterThan(0); expect(s.como.fuerza, s.capa).toBeLessThan(2); expect(s.como.termina ?? 1, s.capa).toBeGreaterThan(0); }
  }
});
test('cada momento del pool tiene sonido, y lo que dibuja no cambia', () => {
  const con = conSonido(estampa, { suena: () => undefined, agacha: () => undefined, tensa: () => undefined });
  for (const [n, f] of Object.entries(estampa)) if (typeof f === 'function') expect(con[n as keyof Pool], n).not.toBe(f); else expect(con[n as keyof Pool], n).toBe(f);
  const { pide } = oye((c, p) => { p.carga(c, 3, 1); p.lanza(c, v(), 0.4, 3); p.impacto(c, v(), v(), 3); }); expect(pide).toEqual(['carga', 'lanza', 'impacto']);
});
test('más Furia y más arcano suenan más grandes', () => {
  const golpe = [0, 1, 2, 3].map((f) => oye((c, p) => p.impacto(c, v(), v(), f))), suelo = niveles.map((n) => oye((c, p) => p.brota(c, n)));
  for (const serie of [golpe, suelo]) for (let i = 1; i < serie.length; i++) expect(serie[i].fuerza).toBeGreaterThan(serie[i - 1].fuerza);
  expect(golpe[0].de('montana')).toHaveLength(1); expect(golpe[0].de('volcan')).toHaveLength(0); expect(golpe[3].de('volcan')).toHaveLength(1); expect(golpe[3].de('abismo')).toHaveLength(1);
});
test('lo que se carga se calla justo antes de que salga el golpe, también en cámara lenta', () => {
  for (const [ritmo, dura] of [[1, 1.5], [0.3, 5]]) expect(oye((c, p) => p.carga(c, 3, 1.5), ritmo).de('carga')[0].como.termina).toBeCloseTo(dura - HUECO);
});
test('la Erupción se carga hasta estallar y cada bomba se oye al caer', () => {
  const antes = oye((c, p) => p.comprime(c, 1.4)); expect(antes.suena.every((s) => s.en < 1.4)).toBe(true); for (const n of ['succion', 'carga', 'conjura'] as const) expect(antes.de(n)[0].como.termina).toBeCloseTo(1.4 - HUECO);
  const { suena, de } = oye((c, p) => p.erupcion(c, [v(), v(), v(), v()], 0.46)); expect(suena.filter((s) => !s.en).map((s) => s.capa)).toContain('erupcion');
  expect(de('brota_fuego').map((s) => +s.en.toFixed(2))).toEqual([0.46, 0.5, 0.54, 0.58]); expect(suena.at(-1)!.capa).toBe('cola');
  const entera = oye((c, p) => ensayarErupcion(c, p, dice)); expect(entera.suena.every((s) => s.en <= entera.fin)).toBe(true);
});
test('cada movimiento de El Farolero se oye, y al acecho suena mucho menos que al abrir las alas', () => {
  const FIN = { reposo: 5, caminar: 6.07, senuelo: 5.2, desplegar: 3.4, golpe: 2.6 }, oido: Record<string, { capa: NombreCapa; como: Capa; en: number }[]> = {};
  for (const [g, corre] of Object.entries(SONIDO)) {
    const suena: Suena[] = [], musica: number[] = [], cola: [number, () => void][] = []; let ahora = 0;
    corre({ ritmo: 1, en: (t: number, f: () => void) => { cola.push([t, f]); } } as unknown as Campo, { suena: (capa, como) => { suena.push({ capa, como, en: ahora }); }, agacha: () => { musica.push(ahora); }, tensa: () => undefined });
    for (const [t, f] of cola) { ahora = t; f(); }
    expect(suena.length, g).toBeGreaterThan(2); for (const s of suena) { expect(s.en, g).toBeGreaterThanOrEqual(0); expect(s.en, g).toBeLessThan(FIN[g as keyof typeof FIN]); }
    expect(musica.length > 0, g).toBe(g === 'desplegar' || g === 'golpe'); oido[g] = suena;
  }
  const alto = (g: string) => Math.max(...oido[g].map((s) => s.como.fuerza!)); expect(alto('reposo') * 2).toBeLessThan(alto('desplegar'));
  expect(oido.golpe.find((s) => s.capa === 'bestia_pico')!.en).toBe(1); // cuando llega el pico
});
test('cada movimiento de El Surcador se oye a tiempo, y al acecho suena mucho menos que en la cornada', () => {
  const FIN = { reposo: 5, caminar: 5.8, rastrear: 5, golpe: 2.8 }, oido: Record<string, Suena[]> = {};
  for (const [g, corre] of Object.entries(SURCADOR)) {
    const suena: Suena[] = [], musica: number[] = [], cola: [number, () => void][] = []; let ahora = 0;
    corre({ ritmo: 1, en: (t: number, f: () => void) => { cola.push([t, f]); } } as unknown as Campo, { suena: (capa, como) => { suena.push({ capa, como, en: ahora }); }, agacha: () => { musica.push(ahora); }, tensa: () => undefined });
    for (const [t, f] of cola) { ahora = t; f(); }
    expect(suena.length, g).toBeGreaterThan(2); for (const s of suena) { expect(s.en, g).toBeGreaterThanOrEqual(0); expect(s.en, g).toBeLessThan(FIN[g as keyof typeof FIN]); }
    expect(musica.length > 0, g).toBe(g === 'rastrear' || g === 'golpe'); oido[g] = suena;
  }
  const alto = (g: string) => Math.max(...oido[g].map((s) => s.como.fuerza!)); expect(alto('reposo') * 2).toBeLessThan(alto('golpe'));
  expect(oido.golpe.filter((s) => s.capa === 'surca_cornada').map((s) => s.en)).toEqual([.92, .92]); // cuando llegan los colmillos
  expect(oido.caminar.filter((s) => s.capa === 'surca_arrastre')).toHaveLength(2);
});
test('cada ataque del bandido se oye a tiempo, y a traición no suena ni una campanilla hasta que salta', () => {
  const LLEGA = 2 / (1.45 / 0.92) + 0.05, FIN = { golpe: LLEGA + 2, gancho: 3.3, traicion: LLEGA + 2.9 }, PEGA = 0.06, oido: Record<string, Suena[]> = {}; // tiempos de guiones_bandidos.ts
  for (const [g, corre] of Object.entries(BANDIDO)) {
    const suena: Suena[] = [], musica: number[] = [], cola: [number, () => void][] = []; let ahora = 0;
    corre({ ritmo: 1, en: (t: number, f: () => void) => { cola.push([t, f]); } } as unknown as Campo, { suena: (capa, como) => { suena.push({ capa, como, en: ahora }); }, agacha: () => { musica.push(ahora); }, tensa: () => undefined });
    for (const [t, f] of cola) { ahora = t; f(); }
    for (const s of suena) { expect(s.en, g).toBeGreaterThanOrEqual(0); expect(s.en, g).toBeLessThan(FIN[g as keyof typeof FIN]); }
    expect(musica, g).toHaveLength(1); oido[g] = suena;
  }
  const cuando = (g: string, capa: NombreCapa) => oido[g].filter((s) => s.capa === capa).map((s) => s.en);
  expect(Object.keys(oido).sort()).toEqual(['gancho', 'golpe', 'traicion']); expect([capas.ladron_tajo.cumbre, capas.ladron_garfio.cumbre]).toEqual([PEGA, PEGA]);
  expect(cuando('golpe', 'ladron_tajo')[0]).toBeCloseTo(LLEGA + 0.48 - PEGA); expect(cuando('gancho', 'ladron_garfio')[0]).toBeCloseTo(1.36 - PEGA); expect(cuando('traicion', 'ladron_tajo')[0]).toBeCloseTo(LLEGA + 1.13 - PEGA);
  expect(Math.min(...cuando('traicion', 'ladron_cascabel'))).toBeGreaterThan(LLEGA + 0.66); expect(Math.min(...cuando('golpe', 'ladron_cascabel'))).toBeLessThan(0.5);
});

test('cada ataque del jefe se oye a tiempo, y al llamar primero silba y después llega su gente', () => {
  const LLEGA = 2 / (1.54 / 1.05) + 0.05, FIN = { golpe: LLEGA + 2.6, empellon: LLEGA + 2.5, soga: 4, llamar: 5.4 }, oido: Record<string, Suena[]> = {}; // tiempos de guiones_bandidos.ts
  for (const [g, corre] of Object.entries(JEFE)) {
    const suena: Suena[] = [], musica: number[] = [], cola: [number, () => void][] = []; let ahora = 0;
    corre({ ritmo: 1, en: (t: number, f: () => void) => { cola.push([t, f]); } } as unknown as Campo, { suena: (capa, como) => { suena.push({ capa, como, en: ahora }); }, agacha: () => { musica.push(ahora); }, tensa: () => undefined });
    for (const [t, f] of cola) { ahora = t; f(); }
    for (const s of suena) { expect(s.en, g).toBeGreaterThanOrEqual(0); expect(s.en, g).toBeLessThan(FIN[g as keyof typeof FIN]); }
    expect(musica, g).toHaveLength(1); oido[g] = suena;
  }
  const cuando = (g: string, capa: NombreCapa) => oido[g].filter((s) => s.capa === capa).map((s) => s.en);
  expect(Object.keys(oido).sort()).toEqual(['empellon', 'golpe', 'llamar', 'soga']); expect([capas.jefe_tajo.cumbre, capas.jefe_embate.cumbre, capas.jefe_nudo.cumbre]).toEqual([0.06, 0.06, 0.08]);
  expect(cuando('golpe', 'jefe_tajo')[0]).toBeCloseTo(LLEGA + 0.84 - 0.06); expect(cuando('empellon', 'jefe_embate')[0]).toBeCloseTo(LLEGA + 0.64 - 0.06); expect(cuando('soga', 'jefe_nudo')[0]).toBeCloseTo(1.48 - 0.08);
  expect(cuando('llamar', 'jefe_asta')).toEqual([0.42, 0.74, 1.06]); expect(cuando('llamar', 'jefe_silbido')).toEqual([1.52]); expect(Math.min(...cuando('llamar', 'ladron_harapos'))).toBeGreaterThan(1.52);
});
