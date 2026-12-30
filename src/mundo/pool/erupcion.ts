import { erupcion, resolverErupcion } from '../../reglas/erupcion.ts';
import { topeFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import type { Campo } from '../campo.ts';
import { CENTRO, pares, punto } from './guion.ts';
import type { Elemento, Pool } from './pool.ts';

const RONDA: Celda[] = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 }, { x: -1, y: 1 }];

/** Gasta toda la Furia: se comprime, estalla y cada enemigo adyacente recibe una bomba. */
export function erupta(c: Campo, pool: Pool, narrar: (texto: string) => void): number {
  const { yo } = c, r = resolverErupcion(CENTRO, RONDA, topeFuria)!, espera = .45, estalla = 1.02 + espera, vuelo = .46, llega = estalla + vuelo, deja = llega + 1.0, total = deja + 2.6;
  c.situar({ munecos: pares(RONDA), mira: .1, lejos: 1.46 }); yo.heroe.mirar(.95, true); yo.heroe.hacer('erupcion'); yo.ardor?.hasta(1);
  c.en(.86, () => yo.heroe.sostener(espera)); c.penumbra(0, llega + 1.6, .86); c.plano(0, estalla - .05, 1.16 * (pool.encuadre ?? 1), .08);
  narrar(`${erupcion.habilidad} · Gastas ${erupcion.gasto} de Furia`);
  c.en(.10, () => pool.comprime(c, estalla - .10)); for (const t of [.5, .8, 1.1]) c.en(t, () => { yo.ardor?.latir(1.2); c.temblar(.02 + .02 * t); });
  c.en(estalla, () => { pool.erupcion(c, RONDA.map(punto), vuelo); c.temblar(.18); c.detenerse(.08); c.destello(); });
  r.golpes.forEach(({ enemigo, dano }, i) => c.en(llega, () => { const m = c.munecos[i]; m.sacudir(punto(enemigo).normalize(), 6); c.decir(`−${dano}`, m.raiz, 2.15, 'golpe-3'); if (!i) { c.temblar(.12); c.detenerse(.07); } }));
  c.en(llega + .1, () => narrar(`Atacas con ${erupcion.valor} a cada enemigo adyacente`)); c.en(llega + .6, () => yo.ardor?.hasta(0));
  c.en(deja, () => { pool.terreno(c, punto(CENTRO), r.elemento as Elemento, total - deja); c.temblar(.04); narrar(`${r.golpes.length} enemigos reciben ${erupcion.valor} · Deja ${r.elemento} bajo ti · Furia ${r.furia}/${topeFuria} · Sin usar carta`); });
  return total;
}
