import * as T from 'three';
import type { Campo } from '../campo.ts';
import { Piloto } from '../piloto.ts';
import { ANCHO } from '../../reglas/hexagonos.ts';
import { suave } from '../ruido.ts';
import { v3 } from '../pool/base.ts';
import { hojas, paleta } from '../pool/grimorio.ts';
import type { Grimorio } from '../pool/momentosCronista.ts';
import type { Pool } from '../pool/pool.ts';
import { BRASA, CIELO, haciaCamara, OCRE } from './bulto.ts';

/** Propuesta B, «Tinta viva»: Effekseer con secuencias dibujadas a tinta, turbulencia, rebotes y estelas. */
const EFECTOS = ['volcan_carga', 'volcan', 'bomba', 'reventon', 'temblor', 'tornado', 'golpe_aire', 'ola', 'golpe_agua', 'recita_aire', 'recita_agua', 'asienta', 'pavesas', 'polvareda', 'rocio_fino'] as const;
type Efecto = (typeof EFECTOS)[number];
let motor: Piloto | undefined;
export async function prepararViva(c: Campo): Promise<void> { motor ??= c['particulas'] = await Piloto.cargar(c['render'], c['escena'], EFECTOS.map((n) => `tinta/${n}`)); }
/** Lanza un efecto. `sigue` lo lleva por el patio mientras dura; `gira` lo orienta. */
export function viva(c: Campo, n: Efecto, p: T.Vector3, { escala = 1, gira = 0, rapidez = 1, sigue, dura = 0 }: { escala?: number; gira?: number; rapidez?: number; sigue?: (s: number) => T.Vector3; dura?: number } = {}): void {
  const h = motor?.lanzar(`tinta/${n}`, p, escala, rapidez); if (!h) return; h.setRotation(0, gira, 0);
  if (sigue) c.tramo(c['reloj'], dura, (k) => { if (!h.exists) return; const q = sigue(k * dura); h.setLocation(q.x, q.y, q.z); });
}
const rumbo = (de: T.Vector3, a: T.Vector3) => Math.atan2(-(a.z - de.z), a.x - de.x);
const centroDe = (b: T.Vector3[]) => b.reduce((s, q) => s.add(q), v3()).divideScalar(b.length).setY(0);

export const vivaPool: Pick<Pool, 'comprime' | 'erupcion' | 'tiembla'> = {
  comprime(c, dura) { const pie = c.yo.raiz.position.clone().setY(0); viva(c, 'volcan_carga', pie, { rapidez: 82 / 60 / dura }); c.efectos.arder(() => pie.clone().setY(.9), BRASA, 11, dura + .1, dura * .85, .05); },
  erupcion(c, blancos, vuela) {
    const pie = c.yo.raiz.position.clone().setY(0), boca = pie.clone().addScaledVector(haciaCamara(c, pie), -.85), alta = boca.clone().setY(3.3);
    c.corte.golpear(pie.clone().setY(1.1)); viva(c, 'volcan', boca); c.efectos.alumbrar(pie.clone().setY(2.2), BRASA, 26, 1.9);
    for (const b of blancos) { viva(c, 'bomba', alta, { rapidez: 40 / 60 / vuela, dura: vuela, sigue: (s) => { const q = s / vuela; return alta.clone().lerp(b, q).setY(alta.y * (1 - q) + .7 * q + 2.6 * q * (1 - q)); } }); c.despues(vuela, () => viva(c, 'reventon', b)); }
  },
  tiembla(c, celdas, nivel, sube) {
    const pie = c.yo.raiz.position.clone().setY(0); viva(c, 'temblor', pie, { escala: [.62, 1, 1.25][nivel - 1] }); c.corte.impacto([pie.clone().setY(.5)], .46 + .18 * nivel); c.efectos.alumbrar(pie.clone().setY(.6), OCRE, 16, .5);
    c.tramo(c['reloj'], .62, (k) => celdas.forEach((_, i) => sube(i, [.12, .34, .55][nivel - 1] * Math.sin(Math.PI * Math.min(1, k * 1.15 + .02 * (i % 3))) * Number(k < .98))));
  },
};
export const vivaGrimorio = (g: Grimorio): Grimorio => ({
  ...g,
  conjura(c, nivel, t, dura) { const p = c.yo.raiz.position.clone().setY(0); viva(c, t === 'aire' ? 'recita_aire' : 'recita_agua', p, { rapidez: 84 / 60 / dura, escala: .82 + .12 * nivel }); hojas(c, [4, 9, 16][nivel - 1], dura, paleta(t), { radio: .5 + .16 * nivel, tam: .82 + .12 * nivel }); c.efectos.arder(() => c.yo.mano, t === 'aire' ? CIELO : paleta(t)[1], 2 + 3 * nivel, dura, dura * .8, .05); },
  sopla(c, blancos, nivel, vuelo) {
    const de = c.yo.raiz.position.clone().setY(0), a = centroDe(blancos), eje = a.clone().sub(de).normalize(), total = vuelo + 1.45, va = (s: number) => de.clone().addScaledVector(eje, .9).lerp(a, suave(0, vuelo, s)).addScaledVector(eje, nivel > 1 ? 2 * ANCHO * suave(vuelo + .14, vuelo + .62, s) : 0);
    viva(c, 'tornado', va(0), { escala: .85 + .2 * nivel, sigue: va, dura: total }); hojas(c, 14, total, paleta('aire'), { radio: 1.9, tam: 1.05, sale: () => va(0).setY(1), llega: () => va(total).setY(3.2) }); c.efectos.alumbrar(a.clone().setY(1.4), CIELO, 12, total);
  },
  torbellino() {},
  arrastra() {},
  embate(c, blancos, nivel, llega) { const de = c.yo.raiz.position.clone().setY(0), a = centroDe(blancos); viva(c, 'ola', de, { gira: rumbo(de, a), rapidez: .4 / llega, escala: nivel > 1 ? 1 : .62 }); c.efectos.alumbrar(a.clone().setY(1.6), CIELO, 18, 1.2); },
  remata(c, ens, t, fuerza) { const agua = t === 'tierra' || t === 'agua' || t === 'lodo'; for (const en of ens) viva(c, agua ? 'golpe_agua' : 'golpe_aire', en.clone().setY(0)); c.corte.impacto(ens, .4 + .18 * fuerza, paleta(t)[1]); },
  deja(c, pie, t, dura) { g.deja(c, pie, t, dura); if (t === 'tierra') viva(c, 'asienta', pie); },
});
