import { accionDe, alcanceRosa, bonoPagina, conjuroDe, penaRosa, recorridoCronista, resolverCamino, resolverCerco, resolverDano, resolverOla, resolverPagina, resolverQuemada, resolverResaca, resolverRosa, resolverVendaval, type IdCarta, type MitadCronista, type Nivel } from '../../reglas/cronista.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { caer, nombre, type Simple } from '../../reglas/losetas.ts';
import { hacia, type Campo } from '../campo.ts';
import type { Muneco } from '../muneco.ts';
import { suave } from '../ruido.ts';
import { andar, camino, CENTRO, encarar, pares, pasear, punto } from './guion.ts';
import { imbuir, type Imbuida } from './losetas.ts';
import type { Grimorio } from './momentosCronista.ts';
import { rodela } from './tallas.ts';

/** Las escenas de las diez cartas del Cronista. Las reglas dicen qué pasa; aquí se ponen los gestos, los tiempos y la cámara. */
export type Eleccion = { nivel: Nivel; /** los dos elementos que escribe en la página */ escribe: [Simple, Simple]; /** los dos vientos que elige */ vientos: [Simple, Simple]; /** dos ejemplos consecutivos de la persistente */ turnos?: [Simple, Simple] };
type Narrar = (texto: string) => void;
type Escena = (c: Campo, g: Grimorio, o: Eleccion, narrar: Narrar) => number;

/** Cuándo suelta el conjuro cada gesto con voz normal. Son los de `arte3d/habilidades_cronista.py`. */
const SUELTA = { dardo: .98, circulo: 1.06, lanza: 1.0, manto: 1.30, palabra: 1.12, escribe: 1.15, rosa: 1.15 };
/** Recita desde el segundo `t` y devuelve cuándo lo suelta. Débil, de prisa; potente, carga medio segundo más. */
function recita(c: Campo, g: Grimorio, t: number, gesto: keyof typeof SUELTA, nivel: Nivel, verso: string, elemento: Parameters<Grimorio['conjura']>[2], narrar: Narrar): number {
  const suelta = [SUELTA[gesto] * .8, SUELTA[gesto], SUELTA[gesto] + .5][nivel - 1];
  c.en(t, () => { narrar(verso); c.yo.heroe.hacer(gesto + ['_debil', '', '_potente'][nivel - 1]); c.efectos.voz(() => c.yo.mano, nivel, c.camara, suelta); g.conjura(c, nivel, elemento, suelta); });
  c.penumbra(t, suelta + 1.5, .46 + .12 * nivel);
  c.plano(t, suelta + .35, 1.02 + .05 * nivel, .03 * nivel);
  c.en(t + suelta, () => c.temblar(.02 * nivel));
  return t + suelta;
}
/** El golpe se siente más con cada verso. */
const pesa = (c: Campo, nivel: Nivel) => { c.temblar(.03 + .04 * nivel); c.detenerse(.025 + .022 * nivel); if (nivel === 3) c.destello(); };
const hiere = (c: Campo, m: Muneco, dano: number, desde = c.yo.raiz.position) => { m.sacudir(m.raiz.position.clone().sub(desde).setY(0).normalize(), 1.4 + 1.1 * dano); c.decir(dano ? `−${dano}` : 'Escudo', m.raiz, 2.15, dano ? 'golpe-3' : ''); };
const pecho = (p: Celda) => punto(p).setY(1.05);
const lleva = (c: Campo, m: Muneco, ruta: Celda[], t: number, cada: number) => ruta.forEach((q, i) => c.mueve(m.raiz, punto(q), t + i * cada, cada, (k) => k));
const deja = (t: string, donde = 'bajo el enemigo') => ` · Deja ${t} ${donde}`;
const premio = (n: number) => (n ? ` · +${n} de experiencia` : '');

// ---------- Cerco de llamas ----------
const cerco: Escena = (c, g, _, narrar) => {
  const enemigos = [{ x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 0 }, { x: -1, y: 1 }], r = resolverCerco(CENTRO, enemigos), t = .3, sale = t + 1.02, llega = sale + .42, cae = llega + .62, total = cae + 3;
  c.situar({ munecos: pares(enemigos), mira: .25, lejos: 1.86 }); c.yo.heroe.mirar(.7, true);
  c.penumbra(0, llega + 1.8, .72);
  narrar(`Golpear ${r.ataque} a todos los que estén justo a ${r.alcance} casillas`);
  c.en(t, () => { c.yo.heroe.hacer('desata'); g.junta(c, 'fuego', 'aire', sale - t); });
  c.en(sale, () => { g.cercar(c, 3.75, llega - sale, 1.5); c.temblar(.05); });
  c.en(llega, () => { g.remata(c, r.alcanzados.map(pecho), 'incendio', 3); pesa(c, 2); for (const e of r.alcanzados) hiere(c, c.munecos[enemigos.indexOf(e)], r.dano); });
  c.en(llega + .3, () => { c.decir('Muy cerca', c.munecos[3].raiz, 2.05, ''); });
  c.en(cae, () => { for (const e of r.siembra) g.une(c, punto(e), r.elemento!, total - cae); });
  c.en(cae + .5, () => narrar(`${r.alcanzados.length} enemigos · Fuego y aire se combinan en ${nombre(r.elemento!)} bajo cada uno${premio(r.experiencia)} · Se olvida la carta`));
  return total;
};
// ---------- Tierra quemada ----------
const quemada: Escena = (c, g, _, narrar) => {
  const enemigos = [{ x: 2, y: 0 }, { x: 1, y: -2 }, { x: -2, y: -1 }, { x: 0, y: 2 }], r = resolverQuemada(CENTRO, enemigos), t = .3, sale = t + 1.02, llega = sale + .5, cae = llega + .55, total = cae + 3;
  c.situar({ munecos: pares(enemigos), mira: .2, lejos: 1.99 }); c.yo.heroe.mirar(1.2, true);
  c.penumbra(0, llega + 1.8, .72);
  narrar(`Golpear ${r.ataque} a todos los enemigos a ${r.alcance} casillas o menos`);
  c.en(t, () => { c.yo.heroe.hacer('librazo'); g.junta(c, 'fuego', 'tierra', sale - t); });
  c.en(sale, () => { g.raja(c, r.alcanzados.map(punto), llega - sale, total - sale - .4); c.temblar(.08); c.detenerse(.05); });
  c.en(llega, () => { for (const e of r.alcanzados) { g.geiser(c, punto(e)); hiere(c, c.munecos[enemigos.indexOf(e)], r.dano); } g.remata(c, r.alcanzados.map(pecho), 'lava', 2); pesa(c, 2); });
  c.en(cae, () => { for (const e of r.siembra) g.une(c, punto(e), r.elemento!, total - cae); });
  c.en(cae + .5, () => narrar(`${r.alcanzados.length} enemigos · Fuego y tierra se combinan en ${nombre(r.elemento!)} bajo cada uno${premio(r.experiencia)} · Se olvida la carta`));
  return total;
};
// ---------- Vendaval ----------
const TRIO = [{ x: 2, y: 0 }, { x: 2, y: -1 }, { x: 3, y: 0 }];
const centroDe = (cs: Celda[]) => cs.map(punto).reduce((s, q) => s.add(q)).divideScalar(cs.length);
const vendaval: Escena = (c, g, { nivel }, narrar) => {
  const r = resolverVendaval(nivel, CENTRO, TRIO), t = .3, vuelo = .36, cada = .24;
  c.situar({ munecos: pares(TRIO), mira: r.empuja ? 4.15 : 3.3, lejos: r.empuja ? 1.98 : 1.78 }); encarar(c, CENTRO, TRIO[0], true);
  const sale = recita(c, g, t, 'manto', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, empuje = llega + .14, cae = empuje + cada * r.empuja + .2, total = (r.elemento ? cae + 2.6 : llega + 2.2);
  c.en(sale, () => g.sopla(c, TRIO.map(pecho), r.nivel, vuelo, r.elemento));
  c.en(llega, () => { g.remata(c, TRIO.map(pecho), r.elemento, r.nivel); pesa(c, r.nivel); if (r.empuja) g.torbellino(c, centroDe(TRIO), .95, r.elemento); c.munecos.slice(0, 3).forEach((m) => hiere(c, m, r.dano)); narrar(`${r.dano} de daño a cada uno`); });
  if (r.empuja) {
    r.rutas.forEach((ruta, i) => lleva(c, c.munecos[i], ruta, empuje, cada));
    c.en(empuje, () => r.quedan.forEach((q, i) => g.arrastra(c, punto(TRIO[i]), punto(q), cada * r.empuja, r.elemento!)));
  }
  if (r.elemento) c.en(cae, () => { for (const q of r.siembra) g.deja(c, punto(q), r.elemento!, total - cae); narrar(`${r.dano} de daño · Empujar ${r.empuja}${deja(r.elemento!, 'donde terminó cada uno')}${premio(r.experiencia)}`); });
  return total;
};
// ---------- Granizo ----------
const granizo: Escena = (c, g, { nivel }, narrar) => {
  const blanco = { x: 3, y: 0 }, r = resolverDano('granizo', nivel, [blanco]), m = c.munecos[0], pie = punto(blanco), t = .3, tanda = r.aturde ? .92 : .5;
  c.situar({ munecos: [[3, 0]], mira: 3.2, lejos: 1.86 }); encarar(c, CENTRO, blanco, true);
  c.en(t + .1, () => g.nubla(c, pie, r.nivel, sale - t + tanda + .75));
  const sale = recita(c, g, t, 'circulo', r.nivel, r.verso, r.elemento, narrar), llega = sale + tanda, cae = llega + .7, total = r.elemento ? cae + 2.6 : llega + 2.1;
  c.en(sale, () => g.graniza(c, pie, r.nivel, tanda));
  for (let i = 1; i < 5; i++) c.en(sale + tanda * i / 5 + .1, () => m.sacudir(punto({ x: i % 2 ? 1 : 0, y: 1 }).normalize(), 1.1));
  c.en(llega, () => { g.remata(c, [pecho(blanco)], r.aturde ? 'escarcha' : null, r.nivel); pesa(c, r.nivel); hiere(c, m, r.dano); narrar(`${r.dano} de daño`); });
  if (r.aturde) c.en(llega + .4, () => { g.aturde(c, () => m.raiz.position, total - llega - .5); c.decir('Aturdido', m.raiz, 2.5, 'voz-2'); });
  if (r.elemento) c.en(cae, () => { g.deja(c, pie, r.elemento!, total - cae); narrar(`${r.dano} de daño · Aturdir${deja(r.elemento!)}${premio(r.experiencia)}`); });
  return total;
};
// ---------- Crecida ----------
const crecida: Escena = (c, g, { nivel }, narrar) => {
  // En Base el único objetivo es el que no lleva escudo. El daño siempre sale de la misma resolución.
  const base = nivel === 1, unico = { x: 0, y: -1, escudo: 0 };
  const enemigos = base ? [unico] : [{ x: 1, y: 0, escudo: 2 }, unico];
  const r = resolverOla(nivel, enemigos), t = .35, vuelo = .4, van = r.golpes.map((x) => x.enemigo);
  c.situar({ munecos: pares(van), mira: .7, lejos: 1.16 });
  c.yo.heroe.mirar(van.reduce((s, q) => s + hacia(punto(CENTRO), punto(q)), 0) / van.length, true);
  const sale = recita(c, g, t, 'lanza', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, cae = llega + .75, total = r.elemento ? cae + 2.6 : llega + 2.2;
  const escudo = base ? null : rodela(c, () => c.munecos[0].raiz.position, punto(CENTRO), llega + .9); if (escudo) c.en(.1, () => c.decir(`Escudo ${enemigos[0].escudo}`, c.munecos[0].raiz, 2, ''));
  c.en(sale, () => g.embate(c, van.map(punto), r.nivel, vuelo));
  c.en(llega, () => {
    g.remata(c, van.map(pecho), r.elemento ?? null, r.nivel === 2 ? 3 : 2); pesa(c, r.nivel); if (escudo) { escudo.golpea(); escudo.pasa = 1; }
    r.golpes.forEach(({ dano }, i) => hiere(c, c.munecos[i], dano));
    narrar(`${r.valor} de daño${base ? '' : ` a ${r.objetivos} enemigos · Ignora ${r.ignora} de escudo`}`);
  });
  if (r.elemento) c.en(cae, () => { for (const e of r.siembra) g.deja(c, punto(e), r.elemento!, total - cae); narrar(`${r.valor} de daño a ${r.objetivos} · Ignora ${r.ignora} de escudo${deja(r.elemento!, 'bajo cada uno')}${premio(r.experiencia)}`); });
  return total;
};
const LEJOS = [{ x: 3, y: 0 }, { x: 3, y: -1 }, { x: 4, y: 0 }];
const resaca: Escena = (c, g, _, narrar) => {
  const r = resolverResaca(CENTRO, LEJOS), t = .3, agarra = t + .72, jala = .62, llega = agarra + jala, cae = llega + .5, total = cae + 3, ms = c.munecos.slice(0, 3);
  c.situar({ munecos: pares(LEJOS), mira: 4.1, lejos: 1.88 }); encarar(c, CENTRO, LEJOS[0], true); c.penumbra(0, cae + 1.2, .64);
  narrar(`Golpear ${r.ataque} · Alcance ${r.alcance}`);
  c.en(t, () => { c.yo.heroe.hacer('tira'); g.junta(c, 'agua', 'aire', agarra - t); });
  c.en(agarra - .06, () => g.resaca(c, centroDe(LEJOS), punto(CENTRO), ms, jala + .06));
  c.en(agarra, () => { g.remata(c, LEJOS.map(pecho), 'agua', 2); pesa(c, 1); ms.forEach((m) => { m.sacudir(punto({ x: -1, y: 0 }).normalize(), 3); c.decir(`−${r.dano}`, m.raiz, 2.15, 'golpe-3'); }); });
  r.rutas.forEach((ruta, i) => lleva(c, ms[i], ruta, agarra + .06, (jala - .06) / r.atrae));
  c.en(llega, () => { c.temblar(.05); ms.forEach((m) => m.sacudir(punto({ x: -1, y: 0 }).normalize(), 2.4)); narrar(`${r.dano} de daño · Atraer ${r.atrae}`); });
  c.en(cae, () => { for (const q of r.siembra) g.congela(c, punto(q), total - cae); });
  c.en(cae + .5, () => narrar(`Agua y aire se combinan en ${nombre(r.elemento!)} donde terminó cada uno${premio(r.experiencia)} · Se olvida la carta`));
  return total;
};
// ---------- Fuego fatuo ----------
const fatuo: Escena = (c, g, { nivel }, narrar) => {
  const r = resolverDano('fatuo', nivel, TRIO), t = .3, vuelo = .62 + .16 * r.nivel;
  c.situar({ munecos: pares(TRIO), mira: 2.9, lejos: 1.64 }); encarar(c, CENTRO, TRIO[0], true);
  const sale = recita(c, g, t, 'dardo', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, cae = llega + .7, total = r.elemento ? cae + 2.6 : llega + 2.2;
  c.en(sale, () => g.fatuos(c, TRIO.map(punto), r.nivel, vuelo, r.elemento));
  c.en(llega, () => {
    g.remata(c, TRIO.map(pecho), r.elemento, r.nivel); pesa(c, r.nivel); narrar(`${r.dano} de daño a cada uno`);
    // El segundo les da por la espalda: caen hacia quien los mandó.
    c.munecos.slice(0, 3).forEach((m) => { hiere(c, m, r.dano); if (r.hiere) m.sacudir(punto({ x: -1, y: 0 }).normalize(), 7); });
  });
  if (r.hiere) c.en(llega + .4, () => c.munecos.slice(0, 3).forEach((m) => { g.estado(c, () => m.raiz.position, 'herido', total - llega - .5); c.decir('Herido', m.raiz, 2.5, 'herida'); }));
  if (r.elemento) c.en(cae, () => { for (const e of r.siembra) g.deja(c, punto(e), r.elemento!, total - cae); narrar(`${r.dano} de daño · Herir${deja(r.elemento!, 'bajo cada uno')}${premio(r.experiencia)}`); });
  return total;
};
const cepo: Escena = (c, g, _, narrar) => {
  const r = accionDe('fatuo', 'inferior'), blanco = { x: 3, y: 0 }, m = c.munecos[0], pie = punto(blanco), t = .3, brota = t + .82, aprieta = brota + .34, cae = aprieta + .6, total = cae + 3;
  c.situar({ munecos: [[3, 0]], mira: 3, lejos: 1.54 }); encarar(c, CENTRO, blanco, true); c.penumbra(0, cae + 1.2, .66);
  narrar(`Golpear ${r.ataque} · Alcance ${r.alcance}`);
  c.en(t, () => { c.yo.heroe.hacer('aferra'); g.junta(c, 'agua', 'tierra', brota - t); });
  c.en(brota, () => { g.cepo(c, () => m.raiz.position, total - brota); c.temblar(.05); });
  c.en(aprieta, () => { g.remata(c, [pecho(blanco)], 'lodo', 3); pesa(c, 2); hiere(c, m, r.ataque); m.freno = 16; });
  c.en(aprieta + .4, () => { g.estado(c, () => m.raiz.position, 'inmovil', total - aprieta - .5); c.decir('Inmovilizado', m.raiz, 2.5, 'voz-2'); narrar(`${r.ataque} de daño · Queda inmovilizado`); });
  c.en(cae, () => g.une(c, pie, r.elemento!, total - cae));
  c.en(cae + .5, () => narrar(`${r.ataque} de daño · Inmovilizado · Agua y tierra se combinan en ${nombre(r.elemento!)} bajo él${premio(r.experiencia)} · Se olvida la carta`));
  return total;
};
// ---------- Página en blanco ----------
const paginaArriba: Escena = (c, g, { nivel, escribe: [uno, otro] }, narrar) => {
  const r = resolverPagina(nivel, uno, otro), blanco = { x: r.alcance, y: 0 }, m = c.munecos[0], pie = punto(blanco), en = pecho(blanco), t = .3, vuelo = .24 + .05 * r.alcance;
  c.situar({ munecos: [[blanco.x, 0]], mira: blanco.x * .95, lejos: .84 + .28 * blanco.x }); encarar(c, CENTRO, blanco, true);
  const sale = recita(c, g, t, 'escribe', r.nivel, r.verso, r.elemento, narrar), llega = sale + .08 + vuelo, cae = llega + .6, total = r.elemento ? cae + 2.7 : llega + 2.1;
  c.en(t + .06, () => g.escribe(c, r.escritos, pie, r.nivel, sale - t - .1));
  c.en(sale + .06, () => g.vuela(c, en, r.nivel, vuelo, r.elemento));
  c.en(llega, () => { g.remata(c, [en], r.elemento, r.nivel); g.deshoja(c, en, r.nivel, r.elemento); pesa(c, r.nivel); hiere(c, m, r.dano); narrar(`${r.dano} de daño a ${r.alcance} casillas`); });
  if (r.elemento) c.en(cae, () => { if (r.escritos.length > 1) g.une(c, pie, r.elemento!, total - cae); else g.deja(c, pie, r.elemento!, total - cae); narrar(`${r.dano} de daño a ${r.alcance} casillas${deja(nombre(r.elemento!))}${premio(r.experiencia)}`); });
  return total;
};
const paginaAbajo: Escena = (c, g, { turnos = ['fuego', 'agua'] }, narrar) => {
  const r = accionDe('pagina', 'inferior'), m = c.munecos[0], blanco = { x: 1, y: 0 }, total = 9.2, GASTA: [Celda, Simple][] = [[{ x: 0, y: 1 }, turnos[0]], [{ x: -1, y: -1 }, turnos[1]]], ataque = 2; let casillas: Imbuida[] = [];
  c.situar({ munecos: [[1, 0]], mira: .6, lejos: 1.24 }); encarar(c, CENTRO, blanco, true); c.penumbra(0, total - 1, .5);
  narrar(`Persistente en juego toda la misión${premio(r.experiencia)}`);
  c.en(.1, () => { casillas = GASTA.map(([q, e]) => imbuir(c, punto(q), total - .3, [{ terreno: e, ultima: false }])); });
  let hoja!: ReturnType<Grimorio['hojaViva']>; c.en(.35, () => { c.yo.heroe.hacer('leer', 'reposo'); hoja = g.hojaViva(c, total - .6); });
  GASTA.forEach(([, e], i) => {
    const t = 1.7 + 3.5 * i, golpe = t + 1.0 + 1.04;
    c.en(t, () => { narrar(`Ataque ${i + 1} · Gasta ${nombre(e).toLowerCase()} de una casilla cercana`); casillas[i].gasta(e, e, hoja.sitio); });
    c.en(t + .62, () => hoja.absorbe(e));
    c.en(t + 1.0, () => c.yo.heroe.hacer('librazo'));
    c.en(t + 1.55, () => hoja.gasta());
    c.en(golpe, () => { g.remata(c, [pecho(blanco)], e, 2); pesa(c, 1); hiere(c, m, ataque + bonoPagina); narrar(`Golpear ${ataque} + ${bonoPagina} · Una vez por ataque, y no con lo que él dejó este turno`); });
  });
  return total;
};
// ---------- Tablilla de barro ----------
const tablillaArriba: Escena = (c, g, { nivel }, narrar) => {
  const blanco = { x: 3, y: 0 }, r = resolverDano('tablilla', nivel, [blanco]), m = c.munecos[0], pie = punto(blanco), t = .3, vuelo = [.34, .38, .3][r.nivel - 1], en = pecho(blanco);
  c.situar({ munecos: [[3, 0]], mira: 3.15, lejos: r.nivel > 2 ? 2.04 : 1.56 }); encarar(c, CENTRO, blanco, true);
  const sale = recita(c, g, t, r.nivel === 3 ? 'circulo' : 'dardo', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, cae = llega + .65, total = r.elemento ? cae + 2.7 : llega + 2.1;
  c.en(t + .04, () => g.tablilla(c, en, r.nivel, sale - t - .04, vuelo));
  c.en(llega, () => { g.remata(c, [en], r.elemento, r.nivel); g.quiebra(c, en, pie, r.nivel); pesa(c, r.nivel); hiere(c, m, r.dano); narrar(`${r.dano} de daño`); });
  if (r.elemento) c.en(cae, () => { g.deja(c, pie, r.elemento!, total - cae); narrar(`${r.dano} de daño${deja(r.elemento!)}${premio(r.experiencia)}`); });
  return total;
};
// ---------- Lengua de fuego ----------
const lenguaArriba: Escena = (c, g, { nivel }, narrar) => {
  const blanco = { x: 3, y: 0 }, r = resolverDano('lengua', nivel, [blanco]), m = c.munecos[0], pie = punto(blanco), en = pecho(blanco), t = .3, vuelo = .26, lame = .34 + .16 * r.nivel;
  c.situar({ munecos: [[3, 0]], mira: 3, lejos: 1.48 + .04 * r.nivel }); encarar(c, CENTRO, blanco, true);
  const sale = recita(c, g, t, 'palabra', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, cae = llega + lame + .35, total = r.elemento ? cae + 2.7 : llega + 2.2;
  c.en(sale, () => { g.lame(c, m, r.nivel, vuelo, vuelo + lame + .3, r.elemento); c.yo.heroe.sostener(lame * .6); });
  c.en(llega, () => { g.remata(c, [en], r.elemento, r.nivel); pesa(c, r.nivel); hiere(c, m, r.dano); narrar(`${r.dano} de daño`); });
  // Lame: cada pasada lo sacude hacia un lado.
  for (let i = 1; i <= r.nivel; i++) c.en(llega + lame * i / (r.nivel + 1) + .05, () => m.sacudir(punto({ x: 0, y: i % 2 ? 1 : -1 }).normalize(), 2.2));
  if (r.elemento) c.en(cae, () => { g.deja(c, pie, r.elemento!, total - cae); narrar(`${r.dano} de daño${deja(r.elemento!)}${premio(r.experiencia)}`); });
  return total;
};
// ---------- Rosa de los vientos ----------
const rosaArriba: Escena = (c, g, { nivel, vientos }, narrar) => {
  // Con viento salen volando tres casillas: empiezan cerca para que se vea dónde caen.
  const lejos = [{ x: 3, y: 0 }, { x: 2, y: -1 }], enemigos = resolverRosa(nivel, vientos, CENTRO, lejos).empuja ? [{ x: 1, y: 0 }, { x: 1, y: -1 }] : lejos, r = resolverRosa(nivel, vientos, CENTRO, enemigos), t = .3, vuelo = .34, cada = .17;
  c.situar({ munecos: pares(enemigos), mira: r.empuja ? 4.2 : 2.8, lejos: r.empuja ? 2.1 : 1.6 }); encarar(c, CENTRO, enemigos[0], true);
  const sale = recita(c, g, t, 'rosa', r.nivel, r.verso, r.elemento, narrar), llega = sale + vuelo, empuje = llega + .16, cae = empuje + cada * r.empuja + .5, total = r.elemento ? cae + 2.8 : llega + 2.2, ens = r.blancos.map(pecho), ms = r.blancos.map((_, i) => c.munecos[i]);
  c.en(t + .04, () => g.marca(c, r.vientos, r.nivel, (sale - t) * .8, llega + .5 - t, punto(enemigos[0])));
  c.en(sale, () => g.aguja(c, ens, r.vientos, vuelo));
  c.en(llega, () => { g.remata(c, ens, r.vientos.includes('fuego') ? 'fuego' : r.vientos[0] ?? null, r.nivel); pesa(c, r.nivel); ms.forEach((m) => hiere(c, m, r.dano)); narrar(`${r.dano} de daño${r.blancos.length > 1 ? ` a ${r.blancos.length} enemigos` : ''}`); });
  if (r.empuja) { r.rutas.forEach((ruta, i) => lleva(c, ms[i], ruta, empuje, cada)); c.en(empuje, () => r.quedan.forEach((q, i) => g.arrastra(c, punto(r.blancos[i]), punto(q), cada * r.empuja, 'aire'))); }
  if (r.aturde) c.en(llega + .4, () => ms.forEach((m) => { g.aturde(c, () => m.raiz.position, total - llega - .5); c.decir('Aturdido', m.raiz, 2.5, 'voz-2'); }));
  const dice = [`${r.dano} de daño`, r.blancos.length > 1 ? `${r.blancos.length} objetivos` : '', r.empuja ? `Empujar ${r.empuja}` : '', r.aturde ? 'Aturdir' : ''].filter(Boolean).join(' · ');
  if (r.elemento) c.en(cae, () => { for (const q of r.quedan) if (r.vientos.length > 1) g.une(c, punto(q), r.elemento!, total - cae); else g.deja(c, punto(q), r.elemento!, total - cae); narrar(`${dice}${deja(nombre(r.elemento!), r.quedan.length > 1 ? 'bajo cada uno' : 'bajo el enemigo')}${premio(r.experiencia)}`); });
  else c.en(llega + .6, () => narrar(`${dice}${premio(r.experiencia)}`));
  return total;
};
const rosaAbajo: Escena = (c, g, { turnos: van = ['fuego', 'agua'] }, narrar) => {
  const lejos = { x: 3, y: -2 }, blanco = { x: 1, y: 0 }, m = c.munecos[0], total = 9.6, ataque = 2; let rosa!: ReturnType<Grimorio['brujula']>, casilla!: Imbuida;
  c.situar({ munecos: [[1, 0]], mira: 2.7, lejos: 1.72 }); encarar(c, CENTRO, blanco, true); c.penumbra(0, total - 1, .5);
  narrar('Persistente en juego toda la misión');
  c.en(.1, () => { casilla = imbuir(c, punto(lejos), total - .3); }); c.en(.35, () => { rosa = g.brujula(c, total - .6); });
  van.forEach((e, i) => {
    const t = 1.3 + 3.6 * i, golpe = t + 1.04, fin = golpe + .95;
    c.en(t, () => { encarar(c, CENTRO, blanco); c.yo.heroe.hacer('librazo'); narrar(`Turno ${i + 1} · Golpear ${ataque} − ${penaRosa}`); });
    c.en(golpe, () => { g.golpea(c, pecho(blanco), null, 1); hiere(c, m, ataque - penaRosa); });
    c.en(fin, () => { encarar(c, CENTRO, lejos); c.yo.heroe.hacer('rosa_debil'); rosa.senala(punto(lejos), e, .42); narrar(`Fin del turno · Deja ${nombre(e).toLowerCase()} a ${alcanceRosa} casillas o menos`); });
    c.en(fin + .76, () => { const antes = casilla.ahora, da = caer(antes, e).terreno; casilla.cae(e); if (i && van[0] === e) narrar(`Se renueva ${nombre(e).toLowerCase()} en la casilla`); else if (i) narrar(`${nombre(van[0])} y ${nombre(e).toLowerCase()} se combinan en ${nombre(da)}`); });
  });
  return total;
};
// ---------- moverse ----------
const mover = (id: IdCarta): Escena => (c, g, _, narrar) => {
  const { pasos, elemento } = accionDe(id, 'inferior'), e = elemento as Simple, ruta = camino(pasos);
  narrar(`Mover ${pasos} · Deja ${e} en cada casilla que pisa`);
  const llega = andar(c, pasos, [], (i, t) => g.pisa(c, punto(ruta[i]), e, total - t), { lejos: 1.18, mira: .3 }), total: number = llega + 2.9;
  return total;
};
/** Rodea a un enemigo: la ruta larga se recorta por los dos lados para las cortas. */
const RUTA = [[-3, 0], [-2, 0], [-1, 0], [-1, 1], [0, 1], [1, 0], [2, 0], [3, 0]].map(([x, y]) => ({ x, y }));
const correr = (id: 'tablilla' | 'lengua'): Escena => (c, g, { nivel }, narrar) => {
  const { valor } = conjuroDe(id, 'inferior', nivel), sobra = Math.floor((RUTA.length - 1 - valor) / 2), desde = RUTA[sobra], r = resolverCamino(id, nivel, RUTA.slice(sobra + 1, sobra + 1 + valor)), t = .3, cada = [.36, .27, .22][r.nivel - 1];
  c.situar({ yo: [desde.x, desde.y], munecos: [[0, 0]], mira: -punto(desde).x + (r.nivel === 3 ? .75 : .3), lejos: [1.44, 1.86, 2.64][r.nivel - 1], seguir: false }); encarar(c, desde, r.ruta[0], true);
  const suelta = recita(c, g, t, id === 'tablilla' ? 'manto' : 'palabra', r.nivel, r.verso, r.elemento, narrar), sale = suelta + .22, dura = cada * valor, nodos = [desde, ...r.ruta], y = r.nivel === 2 ? (id === 'tablilla' ? .22 : .42) : 0;
  c.en(sale - .06, () => { g.viaja(c, id, r.nivel, nodos.map(punto), dura + .06); narrar(`Mover ${valor}${r.elemento ? ` · Deja ${nombre(r.elemento)} en el recorrido${id === 'tablilla' ? ', menos donde termina' : ''}` : ''}`); });
  nodos.slice(1).forEach((q, i) => c.en(sale + cada * i, () => g.zancada(c, id, r.nivel, punto(nodos[i]), punto(q), cada)));
  const llega = pasear(c, desde, r.ruta, sale, cada, (i, ahora) => { if (r.siembra.includes(r.ruta[i])) g.deja(c, punto(r.ruta[i]), r.elemento!, total - ahora); }, r.nivel === 1 ? 'apurar' : y ? 'guardia' : 'correr'), total: number = llega + (r.elemento ? 2.9 : 1.8);
  if (y) c.tramo(sale, dura, (k) => { c.yo.raiz.position.y = y * suave(0, .12, k) * suave(1, .9, k); });
  c.en(llega, () => { c.yo.raiz.position.y = 0; c.temblar(.02 * r.nivel); });
  c.en(llega + .5, () => narrar(`Mover ${valor}${r.elemento ? deja(nombre(r.elemento), id === 'tablilla' ? 'en el recorrido, menos donde terminas' : 'en todo el recorrido') : ' · En base no deja elemento'}${premio(r.experiencia)}`));
  return total;
};

export const ESCENAS: Record<IdCarta, Record<MitadCronista, Escena>> = {
  cerco: { superior: cerco, inferior: mover('cerco') }, quemada: { superior: quemada, inferior: mover('quemada') },
  vendaval: { superior: vendaval, inferior: mover('vendaval') }, granizo: { superior: granizo, inferior: mover('granizo') },
  crecida: { superior: crecida, inferior: resaca }, fatuo: { superior: fatuo, inferior: cepo },
  pagina: { superior: paginaArriba, inferior: paginaAbajo }, tablilla: { superior: tablillaArriba, inferior: correr('tablilla') },
  lengua: { superior: lenguaArriba, inferior: correr('lengua') }, rosa: { superior: rosaArriba, inferior: rosaAbajo },
};
/** Los trazos de Corte de tinta son del grimorio: los de siempre se apagan. */
export const ensayarCronista = (c: Campo, g: Grimorio, id: IdCarta, mitad: MitadCronista, o: Eleccion, narrar: Narrar) => c.ensayar((p) => { p.efectos.corteDeTinta = true; return ESCENAS[id][mitad](p, g, o, narrar); }, false);
/** Lo que hay que ver una vez para que nada se trabe después. */
export const repertorioCronista = (g: Grimorio): ((c: Campo) => number)[] => {
  const calla = () => {};
  return recorridoCronista.map(([id, mitad, nivel]) => (c: Campo) =>
    ESCENAS[id][mitad](c, g, { nivel, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'] }, calla));
};
