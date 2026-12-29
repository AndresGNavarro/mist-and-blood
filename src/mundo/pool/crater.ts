import type { Arco } from '../../reglas/cosecha.ts';
import { alcanceCrater, atraer, curaCrater, curarse, resolverCrater, tiraCrater } from '../../reglas/crater.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { vidaMaxima } from '../../reglas/magma.ts';
import { vaiven, type Campo } from '../campo.ts';
import { CENTRO, pares, punto } from './guion.ts';
import type { Elemento, Pool } from './pool.ts';

type Narrar = (texto: string) => void;
const CERCA: Celda[] = [{ x: 1, y: 0 }, { x: 0, y: -1 }], HERIDO = vidaMaxima - 7;
/** Cada nivel tiene su gesto: tomar aliento, arrancar un bocado y cerrar los brazos como fauces. `bebe` es cuando la vida empieza a llegarle. */
const GESTOS = [{ gesto: 'crater_debil', carga: .46, espera: .1, muerde: 0, bebe: .60 }, { gesto: 'crater', carga: .42, espera: .22, muerde: .50, bebe: 1.0 }, { gesto: 'crater_potente', carga: .74, espera: .4, muerde: .76, bebe: 1.36 }];

/** El cráter se abre, muerde a uno o dos enemigos y su vida vuelve al pecho. */
export function craterArriba(c: Campo, pool: Pool, nivel: Arco, narrar: Narrar): number {
  const { yo, efectos: e } = c, r = resolverCrater(nivel, CENTRO, CERCA, HERIDO, vidaMaxima), { gesto, carga, espera, muerde, bebe } = GESTOS[nivel - 1];
  const g = .2, muerdeEn = g + muerde + espera, bebeEn = g + bebe + espera, dura = .85, sana = bebeEn + dura, total = sana + 2.4;
  c.situar({ munecos: pares(CERCA), mira: .35, lejos: 1.06 }); yo.heroe.mirar(r.mordidos.length > 1 ? 1.8 : Math.PI / 2, true); // con dos, queda entre ambos
  c.penumbra(0, sana + .8, .55 + .11 * nivel); c.plano(0, sana - .1, (1.08 + .06 * nivel) * (pool.encuadre ?? 1), .06);
  narrar(`Vida ${HERIDO}/${vidaMaxima}`);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.pecho, nivel, c.camara, (muerde || bebe) + espera); pool.conjura(c, nivel, (muerde || bebe) + espera); });
  c.en(g + carga, () => yo.heroe.sostener(espera));
  c.en(g + .15, () => pool.boca(c, nivel, sana - g));
  r.mordidos.forEach(({ celda, dano, quema }, i) => {
    const m = c.munecos[CERCA.indexOf(celda)], t = muerdeEn + i * .18, pie = punto(celda);
    c.en(t, () => pool.muerde(c, pie, r.elemento as Elemento, nivel));
    c.en(t + .24, () => { m.sacudir(pie.clone().normalize(), -3.4); c.temblar(.05 + .02 * nivel); c.detenerse(.06); c.decir(`−${dano}`, m.raiz, 2.15, 'golpe-3'); });
    if (!i) c.en(t + .95, () => { pool.terreno(c, pie, r.elemento as Elemento, total - t - .95); if (quema) { m.sacudir(pie.clone().normalize(), 2); c.decir(`−${quema} Lava`, m.raiz, 2.15, 'herida'); } });
  });
  const bocado = r.mordidos.length ? `${r.dano} de daño a ${r.mordidos.length === 1 ? 'un enemigo' : `${r.mordidos.length} enemigos`} · Deja ${r.elemento} bajo ${r.mordidos.length === 1 ? 'él' : 'uno'}` : '';
  if (bocado) c.en(muerdeEn + .3, () => narrar(`${bocado}.`));
  c.en(bebeEn, () => pool.cura(c, r.mordidos.map(({ celda }) => punto(celda)), nivel, dura));
  c.en(sana, () => { c.decir(`+${r.vida - HERIDO} vida`, yo.raiz, 2.25, 'curacion'); narrar([`Te curas ${r.cura} · Vida ${r.vida}/${vidaMaxima}`, bocado].filter(Boolean).join(' · ')); });
  return total;
}

/** Una boca de ceniza engancha a un enemigo lejano, lo arrastra y lo deja junto al Baluarte. */
export function craterAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, lejos = { x: alcanceCrater, y: 0 }, ruta = atraer(CENTRO, lejos, tiraCrater).map(punto);
  const suelta = .52, llega = .24, espera = .3, jala = .84 + espera, arrastre = .78, junto = jala + arrastre, bebe = junto + .15, dura = .75, sana = bebe + dura, total = sana + 2;
  c.situar({ munecos: pares([lejos]), mira: 3, lejos: 1.34 }); yo.heroe.mirar(Math.PI / 2, true); yo.heroe.hacer('tragar');
  c.penumbra(0, sana + .7, .7); c.plano(0, sana, 1.06 * (pool.encuadre ?? 1), .08);
  narrar(`Atraer ${tiraCrater} · Alcance ${alcanceCrater}`);
  c.en(.80, () => yo.heroe.sostener(espera));
  c.en(suelta, () => pool.traga(c, m, ruta, llega, junto - suelta + .1));
  c.en(suelta + llega, () => { m.sacudir(ruta[0].clone().normalize(), 2.4); c.temblar(.04); });
  c.en(jala, () => m.sacudir(ruta[0].clone().normalize(), 4.5)); // se resiste: el cuerpo se queda atrás
  c.mueve(m.raiz, ruta[ruta.length - 1], jala, arrastre, vaiven);
  c.en(junto, () => { m.sacudir(ruta[0].clone().normalize(), -4); c.temblar(.07); c.decir(`Atraer ${ruta.length}`, m.raiz, 2.15, 'voz-2'); narrar(`Lo atraes ${ruta.length} casillas y queda junto a ti.`); });
  c.en(bebe, () => pool.cura(c, [m.raiz.position.clone()], 1, dura));
  c.en(sana, () => { const vida = curarse(HERIDO, vidaMaxima); c.decir(`+${vida - HERIDO} vida`, yo.raiz, 2.25, 'curacion'); narrar(`Lo atraes ${ruta.length} casillas · Te curas ${curaCrater} · Vida ${vida}/${vidaMaxima}`); });
  return total;
}
