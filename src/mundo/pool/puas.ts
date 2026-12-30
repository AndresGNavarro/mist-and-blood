import { topeFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { clavar, danoEsquirla, esquirlas, golpePuas, pasosPuas, romperPuas } from '../../reglas/puas.ts';
import type { Campo } from '../campo.ts';
import { HUESO } from '../efectos.ts';
import { virote } from '../estelas.ts';
import { v3 } from './base.ts';
import { andar, CENTRO, pares, punto } from './guion.ts';
import type { Pool } from './pool.ts';

type Narrar = (texto: string) => void;
const BLANCO: Celda = { x: 1, y: 0 }, VIDA = 8;

/** Las púas salen del suelo con la maza y se quedan clavadas. Cuando el enemigo muere, estallan y le devuelven Furia. */
export function puasArriba(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, munecos: [m], efectos: e } = c, r = clavar(0, VIDA), pie = punto(BLANCO), en = pie.clone().setY(1.05), espera = .34, golpe = .98 + espera, turno = golpe + 2.1, cae = turno + 1.5, fin = cae + .75, total = fin + 2.0;
  c.situar({ munecos: pares([BLANCO]), mira: .9, lejos: 1.02 }); yo.heroe.mirar(Math.PI / 2, true); yo.heroe.hacer('empalar');
  c.en(.72, () => yo.heroe.sostener(espera)); c.penumbra(0, fin + .8, .70); c.plano(0, cae, 1.08 * (pool.encuadre ?? 1), .08);
  narrar(`Golpear ${golpePuas}`); c.en(golpe - .26, () => pool.barre(c, .40, '', 3));
  let puas: ReturnType<Pool['empala']>;
  c.en(golpe - .06, () => { puas = pool.empala(c, m, total - golpe); });
  c.en(golpe, () => { m.sacudir(pie.clone().normalize(), 5); c.temblar(.12); c.detenerse(.10); c.destello(); c.decir(`−${r.dano}`, m.raiz, 2.15, 'golpe-3'); narrar(`${r.dano} de daño · Queda herido y no puede curarse`); });
  c.en(golpe + .45, () => pool.estado(c, () => m.raiz.position, 'herido', cae - golpe - .4)); c.en(golpe + .65, () => pool.estado(c, () => m.raiz.position, 'sincura', cae - golpe - .6, 1));
  for (let i = 0; i < r.furia; i++) c.en(golpe + .75 + i * .16, () => pool.acumula(c, en));
  c.en(golpe + 1.25, () => { yo.ardor?.hasta(r.furia / topeFuria); c.decir(`+${r.furia} Furia`, yo.raiz, 2.2, 'voz-3'); narrar(`Furia ${r.furia}/${topeFuria} · +${r.experiencia} de experiencia · La carta sigue en la mesa hasta que muera`); });
  // El resto es parte de la demostración: la herida le quita 1 en su turno y un aliado lo vence.
  c.en(turno, () => { m.sacudir(v3(0, 0, 1), 1.8); c.decir('−1 herida', m.raiz, 2.15, 'herida'); narrar(`Empieza su turno: la herida le quita 1 · Vida ${r.vida - 1}/${VIDA}`); });
  c.en(cae - .4, () => virote(e, v3(-4, 1.65, -4), en, HUESO, .4, { alto: .4 }));
  c.en(cae, () => { const f = romperPuas(r.furia); puas.rompe(); pool.cae(c, m); c.temblar(.08); c.detenerse(.06); narrar(`Un aliado lo vence: las púas se rompen · Furia ${f.furia}/${topeFuria}`); });
  c.en(fin, () => { yo.ardor?.hasta(1); yo.ardor?.latir(1.4); c.decir('+1 Furia', yo.raiz, 2.2, 'voz-3'); narrar(`Furia ${romperPuas(r.furia).furia}/${topeFuria} · Se olvida la carta`); });
  return total;
}

const RONDA: Celda[] = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 }, { x: -1, y: 1 }];
/** Se encoge, se abre, y sale una púa por enemigo: uno, y otro más por cada punto de Furia. */
export function puasAbajo(c: Campo, pool: Pool, furia: number, narrar: Narrar): number {
  const { yo } = c, g = andar(c, pasosPuas, RONDA, (i) => pool.huella(c, punto({ x: 1 + i - pasosPuas, y: 0 }))), blancos = esquirlas(CENTRO, RONDA, furia), espera = .22 + .08 * furia, suelta = g + .74 + espera, vuelo = .20, llega = suelta + vuelo, total = llega + 2.4;
  narrar(`Mover ${pasosPuas} · Furia ${furia}/${topeFuria}`); c.en(0, () => yo.ardor?.hasta(furia / topeFuria));
  c.penumbra(g, llega + 1.1 - g, .66); c.plano(g, llega - g, 1.06 * (pool.encuadre ?? 1), .05);
  c.en(g, () => { yo.heroe.hacer('erizar'); yo.heroe.mirar(1.2); pool.esquirlas(c, blancos.map(punto), suelta - g, vuelo); narrar(`1 enemigo${furia ? ` y ${furia} más, uno por punto de Furia` : ''}`); });
  c.en(g + .58, () => yo.heroe.sostener(espera)); c.en(suelta, () => c.temblar(.05));
  blancos.forEach((b, i) => c.en(llega + i * .03, () => { const m = c.munecos[RONDA.indexOf(b)]; m.sacudir(punto(b).normalize(), 3.4); c.decir(`−${danoEsquirla}`, m.raiz, 2.15, 'golpe-3'); if (!i) { c.temblar(.05 + .015 * furia); c.detenerse(.05); } }));
  c.en(llega + .3, () => narrar(`${blancos.length === 1 ? 'Un enemigo recibe' : `${blancos.length} enemigos reciben`} ${danoEsquirla} de daño · Conservas ${furia} de Furia`));
  return total;
}
