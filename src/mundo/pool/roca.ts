import type { Arco } from '../../reglas/cosecha.ts';
import { topeFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { activar } from '../../reglas/persistente.ts';
import { lanzarConRoca, resolverRoca, tomarUsadas, tomaRoca } from '../../reglas/roca.ts';
import type { Campo } from '../campo.ts';
import { andar, CENTRO, pares, punto } from './guion.ts';
import type { Elemento, Pool, Testigo } from './pool.ts';

type Narrar = (texto: string) => void;
const BLANCO: Celda = { x: 1, y: 0 }, ESTORBO: Celda = { x: -1, y: 0 };
/** Un empujón, dos martillazos, o un salto con giro por encima de quien estorbe. */
const GESTOS = [{ gesto: 'roca_debil', carga: .30, espera: .12, golpe: .50 }, { gesto: 'roca', carga: .78, espera: .26, golpe: .98 }, { gesto: 'roca_potente', carga: .44, espera: .45, golpe: 1.12 }];

/** En Arcano la roca se forma en la maza y se funde al aterrizar. */
export function rocaArriba(c: Campo, pool: Pool, nivel: Arco, narrar: Narrar): number {
  const { yo, munecos: [m, estorbo], efectos: e } = c, r = resolverRoca(nivel), { gesto, carga, espera, golpe } = GESTOS[nivel - 1], pie = punto(BLANCO), en = pie.clone().setY(1.05), elemento = r.elemento as Elemento;
  // Con salto no camina: el mismo gesto lo lleva dos casillas y lo deja caer sobre el golpe.
  let g = .25; if (r.salta) { c.situar({ yo: [-r.pasos, 0], munecos: pares([BLANCO, ESTORBO]), mira: 3.25, alto: 1.74, lejos: 1.68, seguir: false }); yo.heroe.mirar(Math.PI / 2, true); } else g = andar(c, r.pasos, [BLANCO], () => pool.huella(c, punto(CENTRO)), { lejos: 1.32, mira: .6 });
  const despegue = g + espera + .60, pega = g + golpe + espera, vierte = pega + .10;
  const llega = r.salta ? pega : vierte + .36, deja = r.salta ? pega : llega + .75;
  const anuncia = r.salta ? pega + .62 : deja, total = (elemento ? anuncia : llega) + 2.5;
  narrar(r.salta ? `Mover ${r.pasos} y saltar` : `Mover ${r.pasos}`); c.penumbra(g, llega + 1.4 - g, .54 + .11 * nivel); c.plano(g, llega + .5 - g, .98 * (pool.encuadre ?? 1), -.04);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer(gesto); e.voz(() => yo.maza, nivel, c.camara, r.salta ? despegue - g : golpe + espera); pool.conjura(c, nivel, r.salta ? carga + espera - .45 : golpe + espera); yo.ardor?.hasta(.14 * nivel); });
  c.en(g + carga, () => yo.heroe.sostener(espera));
  if (r.salta) {
    const sale = despegue, dura = pega - sale;
    let avance = 0;
    c.mueve(yo.raiz, punto(CENTRO), sale, dura, (k) => k);
    c.tramo(sale, dura, (k) => {
      avance = k;
      yo.raiz.position.y = k === 1 ? 0 : 1.55 * Math.sin(Math.PI * k) ** .8;
    });
    c.en(sale, () => {
      pool.huella(c, yo.raiz.position.clone());
      pool.rocaEnMaza(c, pie, dura, () => avance);
      narrar(`Mover ${r.pasos}: salta por encima de un enemigo`);
    });
    c.en(sale + dura * .5, () => estorbo.sacudir(punto(CENTRO).sub(punto(ESTORBO)).normalize(), 1.4));
    // La estela sigue el descenso. Durante la subida se ve la piedra sin tapar la maza.
    c.en(pega - .18, () => pool.barre(c, .28, elemento, 2));
  } else c.en(pega - .20, () => pool.barre(c, .34, elemento, nivel));
  if (nivel === 2) c.en(g + .44, () => { pool.golpea(c, en, elemento, 1); m.sacudir(pie.clone().normalize(), 1.2); });
  c.en(pega, () => {
    pool.golpea(c, en, elemento, nivel);
    c.detenerse(.04 + .02 * nivel);
    if (!r.salta) { m.sacudir(pie.clone().normalize(), 2); c.temblar(.04 + .03 * nivel); }
  });
  if (!r.salta) c.en(vierte, () => pool.vierte(c, pie, nivel, 1.35 + .15 * nivel));
  c.en(llega, () => {
    m.sacudir(pie.clone().normalize(), 2.5 + r.golpe);
    c.temblar(.05 + .03 * nivel);
    if (r.salta) c.destello(); else c.detenerse(.05);
    c.decir(`−${r.golpe}`, m.raiz, 2.15, 'golpe-3');
    narrar(`${r.golpe} de daño a un enemigo adyacente`);
  });
  if (elemento) {
    c.en(deja, () => pool.terreno(c, pie, elemento, total - deja));
    // La casilla cambia al golpear. Separar los rótulos para poder leer ambos daños.
    c.en(anuncia, () => {
      if (r.quema) {
        c.decir(`−${r.quema} Lava`, m.raiz, 2.15, 'herida');
      }
      narrar(`${r.golpe} de daño${r.quema ? ` y ${r.quema} de la Lava` : ''} · Herido · Deja ${r.elemento} bajo el enemigo`);
    });
  }
  if (r.hiere) c.en(anuncia + .35, () => { c.decir('Herido', m.raiz, 2.35, 'herida'); pool.estado(c, () => m.raiz.position, 'herido', total - anuncia - .4); });
  if (!elemento) c.en(llega + .6, () => narrar(`Mover ${r.pasos} · ${r.golpe} de daño · En base no deja elemento`));
  c.en(total - .6, () => yo.ardor?.hasta(0));
  return total;
}

const CONJUROS = ['crater_debil', 'humo_debil', 'crater_debil'];
/** Recupera dos cartas a martillazos y lanza tres conjuros de ejemplo. Cada uno derrite un lingote. */
export function rocaAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, efectos: e } = c, toques = [.52, .92].slice(0, tomarUsadas(['una', 'otra', 'tercera']).length), inicio = 3.3, cada = 2.0, fin = inicio + cada * CONJUROS.length + .1, total = fin + 2.2; let estado = activar(), lingotes: Testigo;
  c.situar({ mira: 0, lejos: 1.02 }); yo.heroe.mirar(.95, true); yo.heroe.hacer('fraguar'); c.penumbra(0, fin + 1.2, .64); c.plano(0, fin + .4, .98 * (pool.encuadre ?? 1), 0);
  narrar(`Toma ${tomaRoca} de tus cartas usadas`);
  toques.forEach((t, i) => c.en(t, () => { pool.recupera(c, i, 2.05 - t); c.temblar(.03); c.detenerse(.03); })); c.en(1.95, () => { c.decir(`+${tomaRoca} cartas`, yo.raiz, 2.2, 'curacion'); });
  c.en(2.15, () => { lingotes = pool.persistente(c, 'roca', fin + 1.3 - 2.15); narrar('Persistente en juego · Los próximos 3 conjuros que lances acumulan Furia'); });
  CONJUROS.forEach((gesto, i) => {
    const t = inicio + i * cada, uso = t + .95;
    c.en(t, () => { yo.heroe.hacer(gesto); e.voz(() => yo.pecho, 1, c.camara, .8); pool.conjura(c, 1, .7); narrar(`Lanzas tu conjuro ${i + 1}`); });
    c.en(uso, () => {
      const antes = estado.experiencia, r = lanzarConRoca(estado); estado = r.estado; lingotes.usa(i); c.temblar(.03); const gana = estado.experiencia - antes;
      c.despues(.34, () => { yo.ardor?.latir(1.2); yo.ardor?.hasta(estado.furia / topeFuria); c.decir('+1 Furia', yo.raiz, 2.0, 'voz-2'); narrar(`Uso ${estado.usos}/3 · Furia ${estado.furia}/${topeFuria}${gana ? ` · +${gana} de experiencia` : ` · Deja ${r.elemento} bajo ti`}`); if (r.elemento) { pool.terreno(c, punto(CENTRO), r.elemento as Elemento, total - uso - .4); c.temblar(.04); } });
    });
  });
  c.en(fin, () => { lingotes.fin(); c.temblar(.06); c.destello(); narrar(`Tercer uso · Furia ${estado.furia}/${topeFuria} · ${estado.experiencia} de experiencia · Se olvida la carta`); });
  return total;
}
