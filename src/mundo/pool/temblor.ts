import type { Arco } from '../../reglas/cosecha.ts';
import { topeFuria } from '../../reglas/furia.ts';
import { clave, type Celda } from '../../reglas/hexagonos.ts';
import { compartirDolor, pasosTemblor, resolverTemblor, topeTemblor } from '../../reglas/temblor.ts';
import { vidaMaxima } from '../../reglas/magma.ts';
import type { Campo } from '../campo.ts';
import { andar, CENTRO, pares, punto } from './guion.ts';
import type { Elemento, Pool } from './pool.ts';

type Narrar = (texto: string) => void;
const VIDA_RIVAL = 6, BLANCO = { x: 1, y: 0 }, CERCA: Celda[] = [BLANCO, { x: 0, y: -1 }];

/** Clava la maza y el suelo repite el golpe: una réplica por cada punto de vida que decide perder. */
export function temblorArriba(c: Campo, pool: Pool, puntos: number, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, blanco = punto(BLANCO), golpe = .80, cada = .50, r = compartirDolor(puntos, vidaMaxima, VIDA_RIVAL, 0);
  const extra = cada * (r.pierde - 1), alza = 1.75 + extra, fin = alza + 2.1;
  c.situar({ munecos: pares([BLANCO]), mira: 1, lejos: 1.04 }); yo.heroe.mirar(Math.PI / 2, true); yo.heroe.hacer('quebranto');
  c.en(1.20, () => yo.heroe.sostener(extra)); // hincado hasta la última réplica
  c.penumbra(0, alza + 1.2, .74); c.plano(0, alza + .3, 1.14 * (pool.encuadre ?? 1), .06);
  narrar(`Eliges perder ${r.pierde} de vida. El enemigo pierde lo mismo.`);
  let grieta: ReturnType<Pool['grieta']>;
  c.en(golpe, () => { grieta = pool.grieta(c, blanco, fin - golpe - .2); });
  for (let i = 0; i < r.pierde; i++) {
    const t = golpe + .01 + i * cada, va = compartirDolor(i + 1, vidaMaxima, VIDA_RIVAL, 0), gana = va.furia > compartirDolor(i, vidaMaxima, VIDA_RIVAL, 0).furia;
    c.en(t, () => { grieta.sacude(i, va.furia); m.sacudir(blanco.clone().normalize(), 2.6 + .5 * i); c.temblar(.05 + .02 * i); c.detenerse(.05); narrar(`Los dos pierden ${va.pierde} de vida · Furia ${va.furia}/${topeFuria}`); });
    c.tramo(t, .24, (k) => { yo.raiz.position.y = m.raiz.position.y = .11 * Math.sin(Math.PI * k); });
    if (gana) { c.en(t + .06, () => grieta.sube()); c.en(t + .46, () => yo.ardor?.hasta(va.furia / topeFuria)); }
  }
  c.en(golpe + extra + .22, () => { c.decir(`−${r.pierde} vida`, yo.raiz, 1.75, 'herida'); c.decir(`−${r.pierde} vida`, m.raiz, 2.15, 'herida'); });
  c.en(alza, () => { grieta.fin(); c.destello(); c.temblar(.06); yo.ardor?.latir(1.5); c.decir(`+${r.furia} Furia`, yo.raiz, 2.25, 'voz-3'); narrar(`Vida ${r.vida}/${vidaMaxima} · Furia ${r.furia}/${topeFuria} · +${r.experiencia} de experiencia · Se olvida la carta`); });
  return fin;
}

/** Cada nivel tiene su gesto: pisotón, los dos hierros contra el suelo y un salto. `carga` es el segundo en que se detiene a tomar fuerza. */
const GESTOS = [{ gesto: 'temblor_debil', carga: .4, espera: 0, toca: .60 }, { gesto: 'temblor', carga: .6, espera: .22, toca: .92 }, { gesto: 'temblor_potente', carga: .5, espera: .5, toca: 1.12 }];

export function temblorAbajo(c: Campo, pool: Pool, pedido: Arco, narrar: Narrar): number {
  const nivel = Math.min(pedido, topeTemblor) as Arco;
  const g = andar(c, pasosTemblor, CERCA), r = resolverTemblor(nivel, CENTRO, CERCA), { yo, efectos: e } = c, { gesto, carga, espera, toca } = GESTOS[nivel - 1];
  const golpe = g + toca + espera, propio = golpe + .62, cae = golpe + 1.0, gana = cae + .75, total = r.ventaja ? gana + 2.1 : r.elemento ? cae + 2 : propio + 1.7;
  narrar(`Mover ${pasosTemblor}`);
  c.penumbra(g, golpe + 1.7 - g, .55 + .11 * nivel); c.plano(g, golpe + .9 - g, (.96 + .02 * nivel) * (pool.encuadre ?? 1), .04);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.pecho, nivel, c.camara, golpe - g); pool.conjura(c, nivel, golpe - g); yo.ardor?.hasta(.10 * nivel); });
  c.en(g + carga, () => yo.heroe.sostener(espera));
  // Quien está sobre una losa salta con ella.
  const encima = r.area.map((a) => c.munecos[r.alcanzados.findIndex((x) => clave(x) === clave(a))]);
  c.en(golpe, () => { pool.tiembla(c, r.area.map(punto), nivel, (i, y) => { if (encima[i]) encima[i].raiz.position.y = y; }); c.temblar(.04 + .04 * nivel); c.detenerse(.03 + .02 * nivel); if (nivel === 3) c.destello(); });
  r.alcanzados.forEach((x, i) => c.en(golpe + .10 + i * .07, () => { c.munecos[i].sacudir(punto(x).normalize(), 1.6 + 1.8 * nivel); c.decir(`−${r.dano}`, c.munecos[i].raiz, 2.15, 'golpe-3'); }));
  c.en(golpe + .12, () => narrar(`${r.dano} de daño a cada enemigo adyacente`));
  c.en(propio, () => { c.decir(`−${r.propio} vida`, yo.raiz, 2.1, 'herida'); yo.ardor?.latir(.9); narrar(`${r.dano} de daño a cada enemigo adyacente · Tú recibes ${r.propio}`); });
  if (r.elemento) c.en(cae, () => { pool.terreno(c, punto(CENTRO), r.elemento as Elemento, total - cae); c.temblar(.03); if (!r.ventaja) narrar(`${r.dano} de daño alrededor · Deja ${r.elemento} bajo ti`); });
  if (r.ventaja) c.en(gana, () => { pool.ventaja(c); c.decir('Ventaja', yo.raiz, 2.25, 'voz-2'); narrar(`${r.dano} de daño alrededor · Deja ${r.elemento} bajo ti · Ganas Ventaja: tiras dos d20 y usas el mejor`); });
  c.en(total - .6, () => yo.ardor?.hasta(0));
  return total;
}
