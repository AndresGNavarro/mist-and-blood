import { conjuroBrasas, devolver, golpeBrasas, moverConBrasas, pasosBrasas, resolverBrasas } from '../../reglas/brasas.ts';
import type { Arco } from '../../reglas/cosecha.ts';
import { esInmune } from '../../reglas/elementos.ts';
import { topeFuria } from '../../reglas/furia.ts';
import { distancia, type Celda } from '../../reglas/hexagonos.ts';
import { activar } from '../../reglas/persistente.ts';
import type { Campo } from '../campo.ts';
import { camino, CENTRO, encarar, pares, pasear, punto } from './guion.ts';
import type { Elemento, Pool, Testigo } from './pool.ts';

type Narrar = (texto: string) => void;
const RIVAL: Celda = { x: 1, y: 0 };

/** Dos turnos de ejemplo. Cada vez que se mueve prende una de las tres brasas que lleva a los pies. */
export function brasasArriba(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, salida = { x: -4, y: 0 }, en = punto(RIVAL).setY(1.05); let estado = activar(), brasas: Testigo;
  const cada = .46, uno = 1.9, a = uno + cada * 2, dos = a + 1.0, b = dos + cada * pasosBrasas, golpe = b + .10 + .44, tres = golpe + 1.75, d = tres + cada * 2, fin = d + .75;
  c.situar({ yo: [-4, 0], munecos: pares([RIVAL]), mira: 1.2, lejos: 1.18 }); yo.heroe.mirar(Math.PI / 2, true); yo.heroe.hacer('avivar');
  c.penumbra(0, fin + 1.2, .62); c.plano(0, fin, 1.02 * (pool.encuadre ?? 1), .05);
  narrar(`Persistente en juego · Al final de tu turno, Mover ${pasosBrasas} y Golpear ${golpeBrasas}`);
  c.en(.42, () => { brasas = pool.persistente(c, 'brasas', fin + 1.3 - .42); c.temblar(.03); });
  // Cuenta cada movimiento completo, no cada casilla.
  const usa = (t: number, i: number, dice: string) => c.en(t, () => { estado = moverConBrasas(estado, 2); brasas.usa(i); pool.acumula(c, yo.raiz.position.clone().setY(.3)); c.decir('+1 Furia', yo.raiz, 2.2, 'voz-2'); yo.ardor?.hasta(estado.furia / topeFuria); narrar(`${dice} · Uso ${estado.usos}/3 · Furia ${estado.furia}/${topeFuria} · +1 de experiencia`); });
  const pisa = (ruta: Celda[]) => (i: number) => pool.huella(c, punto(ruta[i]));
  const ida = [{ x: -3, y: 0 }, { x: -2, y: 0 }], remate = [{ x: -1, y: 0 }, CENTRO], lado = [{ x: -1, y: 1 }, { x: 0, y: 1 }];
  c.en(uno, () => narrar('En tu turno, te mueves 2')); pasear(c, salida, ida, uno, cada, pisa(ida)); usa(a, 0, 'Te moviste en tu turno');
  c.en(dos - .1, () => narrar(`Final del turno: Mover ${pasosBrasas} y Golpear ${golpeBrasas}`)); pasear(c, ida[1], remate, dos, cada, pisa(remate)); usa(b, 1, 'Te moviste otra vez');
  c.en(b + .10, () => yo.heroe.hacer('reves')); c.en(golpe - .2, () => pool.barre(c, .32, '', 1));
  c.en(golpe, () => { pool.golpea(c, en, '', 1); m.sacudir(punto(RIVAL).normalize(), 3); c.temblar(.04); c.detenerse(.05); c.decir(`−${golpeBrasas}`, m.raiz, 2.15, 'golpe-3'); });
  c.en(tres - .1, () => narrar('Turno siguiente: te mueves de nuevo')); pasear(c, CENTRO, lado, tres, cada, pisa(lado)); usa(d, 2, 'Tercer movimiento'); c.en(d + .1, () => encarar(c, lado[1], RIVAL)); c.en(fin - .25, () => yo.heroe.mirar(1.0));
  c.en(fin, () => { brasas.fin(); c.temblar(.06); c.destello(); narrar(`Tercer uso · Furia ${estado.furia}/${topeFuria} · ${estado.experiencia} de experiencia · Se olvida la carta`); });
  return fin + 2.1;
}

/** Tres maneras de salir: barre la ceniza y anda, prende el escudo y anda, o agacha la cabeza y embiste. */
const GESTOS = [{ gesto: 'paso_debil', carga: .24, espera: .14, sale: .62, cada: .60 }, { gesto: 'paso', carga: .42, espera: .30, sale: .90, cada: .60 }, { gesto: 'paso_potente', carga: .72, espera: .45, sale: 1.10, cada: .34 }];
export function brasasAbajo(c: Campo, pool: Pool, nivel: Arco, narrar: Narrar): number {
  const { yo, munecos: [m], efectos: e } = c, { pasos } = conjuroBrasas(nivel), r = resolverBrasas(nivel, camino(pasos)), { gesto, carga, espera, sale, cada } = GESTOS[nivel - 1], g = .2, parte = g + sale + espera, llega = parte + cada * pasos, elemento = r.elemento as Elemento, en = punto(RIVAL).setY(1.05);
  const golpe = llega + .12 + .50, muro = llega + .15, ataca = muro + 1.55, total = r.golpe ? golpe + 2.6 : r.represalia ? ataca + 2.6 : llega + 1.7;
  c.situar({ yo: [-pasos, 0], munecos: pares([RIVAL]), mira: .7, lejos: 1.14 }); yo.heroe.mirar(Math.PI / 2, true);
  c.penumbra(0, total - .9, .52 + .10 * nivel); c.plano(0, llega, (1.0 + .03 * nivel) * (pool.encuadre ?? 1), .05);
  const dejo = r.elemento ? ` · Deja ${r.elemento} en cada casilla que pisa` : '', inmune = !!elemento && esInmune('baluarte', elemento);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.pecho, nivel, c.camara, sale + espera); pool.conjura(c, nivel, sale + espera - .1); yo.ardor?.hasta(.12 * nivel); });
  c.en(g + carga, () => yo.heroe.sostener(espera));
  c.en(parte, () => { narrar(`Mover ${pasos}${dejo}${inmune ? '. Es inmune: no le hace daño' : ''}`); c.temblar(.02 * nivel); if (nivel === 3) { pool.barre(c, cada * pasos, elemento, 3); c.destello(); } });
  pasear(c, { x: -pasos, y: 0 }, r.ruta, parte, cada, (i, t) => { if (elemento) pool.rastro(c, punto(r.rastro[i]), elemento, total - t); else pool.huella(c, punto(r.ruta[i])); c.temblar(.015 * nivel); if (!i && inmune) c.decir('Inmune', yo.raiz, 2.25, 'voz-2'); }, nivel === 3 ? 'cargar' : '');
  if (r.golpe) {
    c.en(llega + .12, () => yo.heroe.hacer('mazazo')); c.en(golpe - .22, () => pool.barre(c, .36, elemento, 3));
    c.en(golpe, () => { pool.golpea(c, en, elemento, 3); m.sacudir(punto(RIVAL).normalize(), 6); c.temblar(.10); c.detenerse(.08); c.decir(`−${r.golpe}`, m.raiz, 2.15, 'golpe-3'); narrar(`Mover ${pasos} · Golpear ${r.golpe}${dejo}`); });
  }
  if (r.represalia) {
    let corona: ReturnType<Pool['represalia']>; const dano = 2;
    c.en(muro, () => { corona = pool.represalia(c, total - muro - .1); yo.heroe.hacer('guardia'); c.decir(`Represalia ${r.represalia}`, yo.raiz, 2.25, 'voz-2'); narrar(`Esta ronda, quien te ataque de cerca recibe ${r.represalia} de daño`); });
    c.embiste(m, punto(CENTRO), ataca, .9);
    c.en(ataca, () => { yo.heroe.hacer('latido'); c.temblar(.04); c.decir(`−${dano} vida`, yo.raiz, 2.0, 'herida'); narrar(`El enemigo te ataca y recibe ${devolver(r.represalia, distancia(CENTRO, RIVAL), 10 - dano)} de daño`); });
    c.en(ataca + .30, () => corona.responde(en)); c.en(ataca + .48, () => { m.sacudir(punto(RIVAL).normalize(), 4); c.detenerse(.05); c.decir(`−${r.represalia}`, m.raiz, 2.15, 'golpe-3'); });
  }
  if (!r.elemento) c.en(llega + .1, () => narrar(`Mover ${pasos} · En base no deja elemento`));
  c.en(total - .6, () => yo.ardor?.hasta(0));
  return total;
}
