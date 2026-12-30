import type { Arco } from '../../reglas/cosecha.ts';
import { esInmune } from '../../reglas/elementos.ts';
import { topeFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { alcanceHumo, conjuroHumo, resolverCarbon, resolverHumo } from '../../reglas/carbon.ts';
import type { Campo } from '../campo.ts';
import { andar, camino, CENTRO, pares, punto } from './guion.ts';
import type { Elemento, Pool } from './pool.ts';

type Narrar = (texto: string) => void;
/** Gira el dibujo un sexto para que ningún enemigo tape al Baluarte. */
const GIRO = -1, ESCUDOS = [2, 4, 0];
/** Barre, saca dos chispas y barre, o choca los hierros en alto y los abre hacia el frente. */
const LANZA = [{ gesto: 'carbon_debil', carga: .32, espera: .10, suelta: .56 }, { gesto: 'carbon', carga: .88, espera: .16, suelta: 1.10 }, { gesto: 'carbon_potente', carga: .80, espera: .40, suelta: 1.20 }];

export function carbonArriba(c: Campo, pool: Pool, nivel: Arco, narrar: Narrar): number {
  const { yo, efectos: e } = c, rivales = resolverCarbon(nivel, CENTRO, [], 0, undefined, GIRO).area.map((a, i) => ({ ...a, escudo: ESCUDOS[i] })), r = resolverCarbon(nivel, CENTRO, rivales, 0, undefined, GIRO), { gesto, carga, espera, suelta } = LANZA[nivel - 1];
  const g = .35, sale = g + suelta + espera, vuelo = .30, llega = sale + vuelo, cuenta = llega + .85, cae = cuenta + .85, total = cae + 2.4;
  c.situar({ munecos: pares(rivales), mira: .1, lejos: 1.12 }); yo.heroe.mirar(2.05, true);
  c.penumbra(0, llega + 1.6, .54 + .11 * nivel); c.plano(0, llega + .2, (1.0 + .02 * nivel) * (pool.encuadre ?? 1), .05);
  const rodelas = rivales.map((x, i) => (x.escudo ? pool.rodela(c, c.munecos[i], llega + 1.5) : null)); rivales.forEach((x, i) => { if (x.escudo) c.en(.1 + i * .08, () => c.decir(`Escudo ${x.escudo}`, c.munecos[i].raiz, 2.0, '')); });
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.maza, nivel, c.camara, suelta + espera); pool.conjura(c, nivel, suelta + espera - .30 - .20 * nivel); yo.ardor?.hasta(.12 * nivel); }); // el sol se pone antes del golpe: detrás hay un enemigo
  if (nivel === 2) for (const t of [.38, .66]) c.en(g + t, () => pool.golpea(c, yo.escudo, 'fuego', 1)); // yesca
  if (nivel === 3) c.en(g + .60, () => { pool.golpea(c, yo.maza, 'lava', 2); c.temblar(.05); });
  c.en(g + carga, () => yo.heroe.sostener(espera)); c.en(sale, () => { pool.abanico(c, r.area.map(punto), nivel, vuelo); c.temblar(.03 * nivel); });
  c.en(llega, () => { c.temblar(.04 + .04 * nivel); c.detenerse(.03 + .025 * nivel); if (nivel === 3) c.destello(); });
  r.golpes.forEach(({ enemigo, dano }, i) => c.en(llega + i * .05, () => {
    const m = c.munecos[i], entero = r.dano; m.sacudir(punto(enemigo).normalize(), 1.5 + 1.2 * dano); c.decir(dano ? `−${dano}` : 'Escudo', m.raiz, 2.15, dano ? 'golpe-3' : '');
    if (enemigo.escudo) { if (r.ignora) rodelas[i]!.atraviesa(Math.min(1, r.ignora / enemigo.escudo)); else rodelas[i]!.para(); if (dano < entero) c.despues(.1, () => rodelas[i]!.para()); }
  }));
  const dice = `${r.dano} de daño a cada uno${r.ignora ? ` · Ignora ${r.ignora} de su escudo` : ', menos su escudo'}`; c.en(llega + .15, () => narrar(dice));
  r.golpes.forEach(({ enemigo }, i) => c.en(cuenta - .45 + i * .12, () => pool.acumula(c, punto(enemigo).setY(1.1))));
  c.en(cuenta + .25, () => { yo.ardor?.hasta(r.furia / topeFuria); c.decir(`+${r.furia} Furia`, yo.raiz, 2.25, 'voz-3'); narrar(`Tres enemigos: Furia ${r.furia}/${topeFuria} · +${r.experiencia} de experiencia · Se olvida la carta`); });
  if (r.elemento) c.en(cae, () => { pool.terreno(c, punto(CENTRO), r.elemento as Elemento, total - cae); c.temblar(.03); if (esInmune('baluarte', r.elemento as Elemento)) c.decir('Inmune', yo.raiz, 2.25, 'voz-2'); narrar(`${dice} · Deja ${r.elemento} bajo ti`); });
  return total;
}

const PASO = 3, BLANCO: Celda = { x: alcanceHumo, y: 0 };
/** Empuja el humo, clava la maza para llamar a la piedra, o lanza y cierra el puño. `ata` es cuando la cadena lo aprieta. */
const HUMO = [{ gesto: 'humo_debil', carga: .26, espera: .10, suelta: .50, ata: 0 }, { gesto: 'humo', carga: .38, espera: .24, suelta: .62, ata: 1.12 }, { gesto: 'humo_potente', carga: .66, espera: .34, suelta: .92, ata: 1.40 }];
export function carbonAbajo(c: Campo, pool: Pool, nivel: Arco, narrar: Narrar): number {
  const { pasos } = conjuroHumo(nivel), r = resolverHumo(nivel, camino(pasos), BLANCO), elemento = r.elemento as Elemento, inmune = !!elemento && esInmune('baluarte', elemento), { gesto, carga, espera, suelta, ata } = HUMO[nivel - 1], { yo, munecos: [m], efectos: e } = c, pie = punto(BLANCO);
  const g = andar(c, PASO, [BLANCO], (i, t) => { if (elemento) pool.rastro(c, punto(r.rastro[i]), elemento, total - t); else pool.huella(c, punto(r.ruta[i])); if (!i && inmune) c.decir('Inmune', yo.raiz, 2.25, 'voz-2'); }, { lejos: 1.40, mira: 2.1 }), sale = g + suelta + espera, vuelo = .30, llega = sale + vuelo, aprieta = g + ata + espera, listo = (ata ? aprieta + .3 : llega) + .2, total = listo + 2.8, sigue = () => m.raiz.position;
  narrar(`Mover ${pasos}${elemento ? ` · Deja ${elemento} en cada casilla que pisa${inmune ? '. Es inmune: no le hace daño' : ''}` : ''}`);
  c.penumbra(g, listo + 1.2 - g, .50 + .11 * nivel); c.plano(g, listo - g, (1.0 + .02 * nivel) * (pool.encuadre ?? 1), .05);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.pecho, nivel, c.camara, suelta + espera); pool.conjura(c, nivel, suelta + espera); yo.ardor?.hasta(.12 * nivel); });
  c.en(g + carga, () => yo.heroe.sostener(espera)); c.en(sale, () => { pool.humo(c, m, vuelo, total - sale); c.temblar(.02 * nivel); });
  c.en(llega, () => { m.sacudir(pie.clone().normalize(), 1.6); c.decir('Desventaja', m.raiz, 2.35, 'voz-2'); narrar(`Desventaja a un enemigo a ${alcanceHumo} casillas o menos`); }); c.en(llega + .35, () => pool.estado(c, sigue, 'desventaja', total - llega - .4));
  if (ata) {
    c.en(aprieta - .20, () => pool.sujeta(c, m, elemento, total - aprieta + .15)); c.en(aprieta + .04, () => { m.freno = 16; m.sacudir(pie.clone().normalize(), -3.5); c.temblar(.05 + .02 * nivel); c.detenerse(.05); c.decir('Inmovilizado', m.raiz, 2.35, 'voz-2'); });
    c.en(aprieta + .40, () => pool.estado(c, sigue, 'inmovil', total - aprieta - .45, 1));
  }
  if (r.estados.includes('herido')) { c.en(aprieta + .55, () => { pool.golpea(c, pie.clone().setY(1), elemento, 2); m.sacudir(pie.clone().normalize(), 3); c.decir('Herido', m.raiz, 2.35, 'herida'); }); c.en(aprieta + .80, () => pool.estado(c, sigue, 'herido', total - aprieta - .85, 2)); }
  c.en(listo + .5, () => narrar(`${['Desventaja', ...(ata ? ['Inmovilizar'] : []), ...(r.estados.includes('herido') ? ['Herir'] : [])].join(' · ')}${elemento ? ` · Deja ${elemento} en tu recorrido` : ' · En base no deja elemento'}`));
  c.en(total - .6, () => yo.ardor?.hasta(0));
  return total;
}
