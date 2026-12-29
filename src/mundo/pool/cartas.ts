import * as THREE from 'three';
import heroes from '../../datos/heroes.json' with { type: 'json' };
import { danoDe, leerDado } from '../../reglas/combate.ts';
import { conjuroCosecha, curarPorBaja, pasosCosecha, resolverCosecha, type Arco } from '../../reglas/cosecha.ts';
import { esInmune } from '../../reglas/elementos.ts';
import { topeFuria, type MitadFuria } from '../../reglas/furia.ts';
import { ANCHO, type Celda } from '../../reglas/hexagonos.ts';
import { activarCorazon, empezarTurno, golpeMagma, recibirDano, vidaMaxima, type Corazon as Estado } from '../../reglas/magma.ts';
import { lugar, parejo, type Campo } from '../campo.ts';
import { ASCUA, HUESO, ORO } from '../efectos.ts';
import { virote } from '../estelas.ts';
import { limitar, suave } from '../ruido.ts';
import { TAU, v3 } from './base.ts';
import type { Elemento, Pool } from './pool.ts';

type Narrar = (texto: string, estado?: Estado) => void;
const punto = ({ x, y }: Celda) => lugar(x, y), CENTRO = { x: 0, y: 0 };
const ENEMIGOS = [{ x: 1, y: 0 }, { x: 0, y: -1 }], BOTIN = [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

/** Las casillas que pisa al caminar hasta el centro, sin la de salida. */
const camino = (pasos: number): Celda[] => (pasos ? Array.from({ length: pasos }, (_, i) => ({ x: 1 + i - pasos, y: 0 })) : [CENTRO]);
/** Camina hasta el centro. `pisa` avisa al llegar al medio de cada casilla. Devuelve el segundo en que llega. */
function andar(c: Campo, pasos: number, pisa?: (i: number, t: number) => void): number {
  c.situar({ yo: [-pasos, 0], munecos: ENEMIGOS.map(({ x, y }) => [x, y]), lejos: 1.12, mira: .35 });
  if (!pasos) return .18;
  const dura = pasos * .62;
  c.efectos.zona(camino(pasos).map(punto), dura + .3, HUESO);
  if (pisa) for (let i = 0; i < pasos; i++) { const t = .12 + dura * (i + 1) / pasos; c.en(t, () => pisa(i, t)); }
  c.en(.12, () => c.yo.heroe.caminar(pasos * ANCHO / dura)); c.mueve(c.yo.raiz, punto(CENTRO), .12, dura, parejo); c.en(.12 + dura, () => c.yo.heroe.caminar(0));
  return .3 + dura;
}
/** La moneda espera en su casilla y entra girando al pecho. */
function moneda(c: Campo, casilla: Celda, desde: number): void {
  const en = punto(casilla).setY(.3), vuelo = .55, g = new THREE.Group();
  const oro = new THREE.MeshStandardMaterial({ color: '#ebad41', emissive: '#8c5016', metalness: .7, roughness: .38 }), canto = new THREE.MeshBasicMaterial({ color: ORO.clone().multiplyScalar(1.4) });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .04, 20).rotateX(Math.PI / 2), oro));
  for (const l of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .012).rotateZ(Math.PI / 4).translate(0, 0, l * .024), canto));
  c.efectos.agregar(g, desde + vuelo, (_, t) => {
    const k = limitar((t - desde) / vuelo), a = TAU * k * .6, p = en.clone().lerp(c.yo.pecho, k * k);
    p.x += Math.sin(a) * .5 * Math.sin(k * Math.PI); p.y += Math.sin(k * Math.PI) * .9 + .05 * Math.sin(t * 3) * (1 - k);
    g.position.copy(p); g.rotation.set(-.3, t * 2.6 + 9 * k, .2); g.scale.setScalar(1 - suave(.8, 1, k));
  });
  c.en(desde + vuelo, () => { c.efectos.estallido(c.yo.pecho, ORO, .3, .2); c.yo.ardor?.latir(.5); });
}

function cosechaArriba(c: Campo, pool: Pool, nivel: Arco, cantidad: number, narrar: Narrar): number {
  const r = resolverCosecha(nivel, CENTRO, BOTIN.slice(0, cantidad).map((p) => ({ ...p, visible: true })), ENEMIGOS, 0, camino(conjuroCosecha(nivel).pasos)), { yo, efectos: e } = c, pie = punto(CENTRO), elemento = r.elemento as Elemento;
  // Cuanto más fuerte el conjuro, más sostiene la maza en alto antes de golpear.
  const g = andar(c, r.pasos, (i, t) => { if (r.rastro[i]) { pool.rastro(c, punto(r.rastro[i]), elemento, total - t); c.temblar(.02); if (!i && esInmune('baluarte', elemento)) c.decir('Inmune', yo.raiz, 2.25, 'voz-2'); } }), espera = [0, .22, .55][nivel - 1], golpe = g + .88 + espera, area = golpe + pool.tardaArea, escudo = golpe + 1.3, recoger = escudo + .5, fin = recoger + .62 + .16 * Math.max(0, r.recogidas.length - 1), total = fin + 2.3;
  r.recogidas.forEach((m, i) => moneda(c, m, recoger + i * .16));
  if (r.pasos) narrar(`Mover ${r.pasos} · Deja ${elemento} en cada casilla que pisa${esInmune('baluarte', elemento) ? '. Es inmune: no le hace daño' : ''}.`);
  c.penumbra(g, golpe + 2.2 - g, .55 + .13 * nivel); c.plano(g, golpe + (nivel === 3 ? .75 : 1.4) - g, (1.10 + .09 * nivel) * (pool.encuadre ?? 1), .10 + .05 * nivel);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer('cosecha'); e.voz(() => yo.maza, nivel, c.camara, golpe - g); pool.conjura(c, nivel, golpe - g); yo.ardor?.hasta(.12 * nivel); });
  c.en(g + .5, () => yo.heroe.sostener(espera));
  c.en(golpe, () => { pool.brota(c, nivel); c.temblar(.02 + .025 * nivel); if (nivel > 1) c.detenerse(.03 * nivel); });
  if (r.dano) c.en(area, () => {
    pool.area(c, pie, r.area.map(punto)); c.temblar(.13); c.detenerse(.07); c.destello();
    for (const rival of r.alcanzados) { const m = c.munecos[ENEMIGOS.indexOf(rival)]; m.sacudir(punto(rival).normalize(), 6); c.decir(`−${r.dano}`, m.raiz, 1.95, 'golpe-3'); }
  });
  const resultado = [`Escudo ${r.escudo}`, r.elemento && `Deja ${r.elemento}`, r.dano ? `${r.alcanzados.length} enemigos reciben ${r.dano} de daño` : ''].filter(Boolean).join(' · ');
  c.en(escudo, () => { pool.escudo(c, r.escudo, total - escudo - .2); c.decir(`Escudo ${r.escudo}`, yo.raiz, 2.25, 'voz-2'); narrar(`${resultado} · Recoger 1`); });
  c.en(fin, () => {
    const n = r.recogidas.length;
    yo.ardor?.hasta(r.furia ? .34 : 0); if (r.furia) { yo.ardor?.latir(1.4); c.decir('+1 Furia', yo.raiz, 2.2, 'voz-3'); }
    narrar(`${resultado} · ${n} ${n === 1 ? 'moneda' : 'monedas'} · Furia ${r.furia}/${topeFuria}`);
  });
  return total;
}

function cosechaAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, efectos: e } = c, g = andar(c, pasosCosecha), maxima = heroes.baluarte.vida; let vida = maxima - ENEMIGOS.length;
  narrar(`Mover ${pasosCosecha} · Vida ${vida}/${maxima}`);
  c.en(g, () => narrar('Un aliado derriba a dos enemigos junto al Baluarte en la misma ronda.'));
  c.penumbra(g + .2, 5.2, .62); c.plano(g + .2, 5, 1.16 * (pool.encuadre ?? 1), .12);
  // Las bajas son parte de la demostración. Mover no inflige daño.
  ENEMIGOS.forEach((baja, i) => {
    const t = g + .75 + 2.1 * i, m = c.munecos[i], blanco = punto(baja).setY(1.1), dura = 1.75;
    c.en(t - .4, () => virote(e, v3(-5, 1.65, -3), blanco, HUESO, .4, { alto: .4 }));
    c.en(t, () => { c.detenerse(.05); c.temblar(.03); m.sacudir(blanco.clone().setY(0).normalize(), 2); pool.baja(c, m, dura); });
    c.en(t + dura - .2, () => { vida = curarPorBaja(CENTRO, baja, true, vida, maxima); yo.ardor?.aliviar(); c.decir('+1 vida', yo.raiz, 2.2, 'curacion'); narrar(`${i + 1} ${i ? 'bajas adyacentes' : 'baja adyacente'} · Vida ${vida}/${maxima}`); });
  });
  return g + 6.2;
}

function magmaArriba(c: Campo, pool: Pool, puntos: number, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, { ataque, alcance, furia } = golpeMagma(puntos), pie = lugar(alcance, 0), en = pie.clone().setY(1.05);
  // En el patio el dado es neutro para comparar el bono de Furia entre ensayos.
  const dano = danoDe(ataque, leerDado(10)), espera = .10 + .13 * furia, suelta = 1.25 + espera, vuelo = .46, llega = suelta + vuelo;
  c.situar({ munecos: [[alcance, 0]], mira: pie.x / 2 + .2, lejos: 1.16 }); yo.heroe.mirar(Math.PI / 2, true); yo.heroe.hacer('magma'); yo.ardor?.hasta(furia / 3);
  c.en(.84, () => yo.heroe.sostener(espera));
  c.penumbra(0, llega + .9, .72 + .06 * furia); c.plano(0, llega - .1, 1.12 * (pool.encuadre ?? 1), .16);
  narrar(`Golpear 2 + ${furia} de Furia · Alcance ${alcance}`);
  c.efectos.zona([pie], llega, ASCUA);
  c.en(.02, () => pool.carga(c, furia, suelta - .02));
  c.en(suelta, () => { pool.lanza(c, en, vuelo, furia); c.temblar(.03); });
  c.en(llega, () => {
    pool.impacto(c, pie, en, furia); m.sacudir(pie.clone().normalize(), 2.5 + dano); c.temblar(.06 + .03 * furia); c.detenerse(.06 + .015 * furia); if (furia > 1) c.destello(); yo.ardor?.latir();
    c.decir(`−${dano}`, m.raiz, 2.15, 'golpe-3'); narrar(`${dano} de daño a ${alcance} casillas · Conservas ${furia} de Furia`);
  });
  return llega + 2.5;
}

function magmaAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, pie = lugar(0, 0);
  c.situar({ munecos: [[1, 0]], mira: .5, lejos: 1.24 }); yo.heroe.mirar(1.05, true);
  // Tres turnos de ejemplo. La duración real depende de los daños recibidos.
  const golpes = [3, 1, 2], paso = 2.75, inicio = .9, fin = inicio + paso * golpes.length + .25; let estado = activarCorazon(vidaMaxima - 4, 0);
  c.penumbra(0, fin + 1.2, .66); c.plano(.1, fin + .6, 1.05 * (pool.encuadre ?? 1), .14);
  narrar('Persistente en juego · Comienza el ensayo', estado);
  const corazon = pool.corazon(c, fin + 2.2);
  golpes.forEach((dano, i) => {
    const t = inicio + i * paso, cura = t + .54, golpe = t + 1.62;
    c.en(t, () => yo.heroe.hacer('corazon'));
    c.en(cura, () => { const antes = estado.vida; estado = empezarTurno(estado); const n = estado.vida - antes; corazon.cura(); c.decir(`+${n} vida`, yo.raiz, 2.2, 'curacion'); narrar(`Turno ${i + 1} · Recuperas ${n} de vida`, estado); });
    c.embiste(m, pie, golpe, 1.0);
    c.en(golpe, () => { estado = recibirDano(estado, dano); yo.heroe.hacer('latido'); corazon.hiere(i); c.temblar(.04 + .02 * i); c.detenerse(.05); c.decir(`−${dano} vida`, yo.raiz, 2, 'herida'); narrar(`Recibes ${dano} de daño · +1 Furia · +1 experiencia`, estado); });
    c.en(golpe + .45, () => c.decir(`Furia ${i + 1}`, yo.raiz, 2.2, 'voz-2'));
  });
  c.en(fin, () => { corazon.fin(); c.temblar(.08); c.destello(); narrar('Tercer uso · Se olvida la carta', estado); });
  return fin + 2.2;
}

/** Los elementos del Baluarte, uno por casilla, para verlos juntos. */
function elementos(c: Campo, pool: Pool, narrar: (t: string) => void): number {
  const sitios: [Elemento, number][] = [['fuego', 0], ['tierra', 1], ['lava', 2]];
  c.situar({ yo: [-1, 0], mira: 3.6, lejos: 1.3 }); c.penumbra(0, 6, .62); c.plano(0, 6, 1.1 * (pool.encuadre ?? 1), .1);
  sitios.forEach(([el, x], i) => c.en(.4 + i * .75, () => { c.yo.heroe.hacer('cosecha'); pool.terreno(c, lugar(x, 0), el, 6.4 - i * .75); c.temblar(.04); narrar(sitios.slice(0, i + 1).map(([n]) => n[0].toUpperCase() + n.slice(1)).join(' · ')); }));
  return 7;
}

// El pool trae sus propios trazos de maza: los de siempre se apagan.
export const ensayarElementos = (c: Campo, pool: Pool, narrar: (t: string) => void) => c.ensayar((p) => elementos(p, pool, narrar), false);
export const ensayarCosechaCon = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, monedas: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? cosechaArriba(p, pool, nivel, monedas, narrar) : cosechaAbajo(p, pool, narrar)), false);
export const ensayarMagmaCon = (c: Campo, pool: Pool, mitad: MitadFuria, furia: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? magmaArriba(p, pool, furia, narrar) : magmaAbajo(p, pool, narrar)), false);
/** Todo lo que pinta un pool, para tenerlo listo antes de que alguien lo pida. */
export const repertorio = (pool: Pool): ((c: Campo) => number)[] => {
  const calla = () => {};
  return [(c) => cosechaArriba(c, pool, 3, 0, calla), (c) => cosechaAbajo(c, pool, calla), (c) => magmaArriba(c, pool, 3, calla), (c) => magmaAbajo(c, pool, calla), (c) => elementos(c, pool, calla)];
};
