import { alud, atacarConAlud, bonoAlud, extraAlud, golpeAlud, resolverAlud } from '../../reglas/alud.ts';
import { topeFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { activar } from '../../reglas/persistente.ts';
import type { Campo } from '../campo.ts';
import { CENTRO, encarar, pares, punto } from './guion.ts';
import type { Pool, Testigo } from './pool.ts';

type Narrar = (texto: string) => void;
const VIDAS = [6, 3];

/** Dos casillas quedan bajo las piedras. A quien ya estaba débil le cae además un bloque entero. */
export function aludArriba(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo } = c, area = resolverAlud(CENTRO, []).area.map((a, i) => ({ ...a, vida: VIDAS[i] })), { golpes } = resolverAlud(CENTRO, area), espera = .32, suelta = .84 + espera, cae = suelta + .30, total = cae + 3.1;
  c.situar({ munecos: pares(area), mira: .8, lejos: 1.10 }); yo.heroe.mirar(1.95, true); yo.heroe.hacer('alud');
  c.en(.60, () => yo.heroe.sostener(espera));
  c.penumbra(0, cae + 1.4, .68); c.plano(0, cae + .2, 1.02 * (pool.encuadre ?? 1), .05);
  narrar(`${alud.superior.titulo} en dos casillas · +${extraAlud} contra quien tenga 3 de vida o menos`);
  area.forEach((a, i) => c.en(.15 + i * .1, () => c.decir(`Vida ${a.vida}`, c.munecos[i].raiz, 2.0, '')));
  c.en(suelta - .20, () => pool.barre(c, .34, '', 2)); c.en(suelta, () => { pool.alud(c, area.map((a, i) => ({ pie: punto(a), peso: golpes[i].extra > 0 })), 2.4); c.temblar(.05); });
  golpes.forEach((g, i) => c.en(cae + i * .12, () => {
    const m = c.munecos[i]; m.sacudir(punto(area[i]).normalize(), 3 + 1.4 * g.dano); c.temblar(.06 + .05 * i); c.detenerse(.05 + .03 * i); c.decir(`−${g.dano}`, m.raiz, 2.15, 'golpe-3');
    if (g.vence) pool.cae(c, m);
  }));
  c.en(cae + .5, () => narrar(`${golpeAlud} de daño al primero · ${golpeAlud} + ${extraAlud} al segundo, que tenía 3 de vida, y cae`));
  return total;
}

const TRIO: Celda[] = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 1 }];
/** Tres ataques de ejemplo, uno por uso. Cada golpe se lleva una de las piedras que giran a su alrededor. */
export function aludAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo } = c, ataque = 2, inicio = 2.0, cada = 1.75, fin = inicio + cada * TRIO.length + .15; let estado = activar(), piedras: Testigo;
  c.situar({ munecos: pares(TRIO), mira: .2, lejos: 1.12 }); yo.heroe.mirar(1.2, true); yo.heroe.hacer('izar');
  c.penumbra(0, fin + 1.2, .64); c.plano(0, fin + .4, 1.0 * (pool.encuadre ?? 1), .05);
  narrar(`Persistente en juego · +${bonoAlud} a todos tus ataques`);
  c.en(.62, () => { piedras = pool.persistente(c, 'alud', fin + 1.4 - .62); c.temblar(.04); });
  TRIO.forEach((celda, i) => {
    const t = inicio + i * cada, [gesto, pega] = i % 2 ? ['reves', .44] : ['mazazo', .50], golpe = t + pega, m = c.munecos[i], en = punto(celda).setY(1.05);
    c.en(t - .30, () => encarar(c, CENTRO, celda)); c.en(t, () => yo.heroe.hacer(gesto)); c.en(golpe - .20, () => pool.barre(c, .32, '', 1)); c.en(golpe - .16, () => piedras.usa(i, en));
    c.en(golpe, () => {
      const r = atacarConAlud(estado, ataque, 3); estado = r.estado; pool.golpea(c, en, '', 2); m.sacudir(punto(celda).normalize(), 6); c.temblar(.05); c.detenerse(.06); c.decir(`−${r.dano}`, m.raiz, 2.15, 'golpe-3');
      narrar(`Golpear ${ataque} + ${bonoAlud}: vences a un enemigo · Uso ${estado.usos}/3`); if (!r.vida) c.despues(.12, () => pool.cae(c, m));
    });
    c.en(golpe + .30, () => pool.acumula(c, en)); c.en(golpe + .74, () => { yo.ardor?.hasta(estado.furia / topeFuria); c.decir('+1 Furia', yo.raiz, 2.2, 'voz-2'); narrar(`Uso ${estado.usos}/3 · Furia ${estado.furia}/${topeFuria} · +1 de experiencia`); });
  });
  c.en(fin - .35, () => yo.heroe.mirar(.8)); c.en(fin, () => { piedras.fin(); c.temblar(.06); c.destello(); narrar(`Tercer uso · Furia ${estado.furia}/${topeFuria} · ${estado.experiencia} de experiencia · Se olvida la carta`); });
  return fin + 2.1;
}
