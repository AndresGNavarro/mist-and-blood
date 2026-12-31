import * as THREE from 'three';
import { danoDe, leerDado } from '../../reglas/combate.ts';
import { conjuroCosecha, curarPorBaja, pasosCosecha, resolverCosecha, type Arco } from '../../reglas/cosecha.ts';
import { esInmune } from '../../reglas/elementos.ts';
import { topeFuria, type MitadFuria } from '../../reglas/furia.ts';
import type { Celda } from '../../reglas/hexagonos.ts';
import { activarCorazon, empezarTurno, golpeMagma, recibirDano, vidaMaxima, type Corazon as Estado } from '../../reglas/magma.ts';
import { lugar, type Campo } from '../campo.ts';
import { ASCUA, HUESO, ORO } from '../efectos.ts';
import { virote } from '../estelas.ts';
import { limitar, suave } from '../ruido.ts';
import { aludAbajo, aludArriba } from './alud.ts';
import { TAU, v3 } from './base.ts';
import { brasasAbajo, brasasArriba } from './brasas.ts';
import { carbonAbajo, carbonArriba } from './carbon.ts';
import { craterAbajo, craterArriba } from './crater.ts';
import { erupta } from './erupcion.ts';
import { andar, camino, CENTRO, punto } from './guion.ts';
import { todasLasLosetas } from './losetas.ts';
import type { Elemento, Pool } from './pool.ts';
import { puasAbajo, puasArriba } from './puas.ts';
import { rocaAbajo, rocaArriba } from './roca.ts';
import { temblorAbajo, temblorArriba } from './temblor.ts';

type Narrar = (texto: string, estado?: Estado) => void;
const ENEMIGOS = [{ x: 1, y: 0 }, { x: 0, y: -1 }], BOTIN = [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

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
  const g = andar(c, r.pasos, ENEMIGOS, (i, t) => {
    if (!r.rastro[i]) return;
    pool.rastro(c, punto(r.rastro[i]), elemento, total - t);
    c.temblar(.02);
    if (!i && esInmune('baluarte', elemento)) c.decir('Inmune', yo.raiz, 2.25, 'voz-2');
  }, r.dano ? { lejos: 1.46, mira: 0 } : undefined);
  const espera = [0, .22, .55][nivel - 1], golpe = g + .88 + espera, area = golpe + pool.tardaArea, escudo = golpe + 1.3, recoger = escudo + .5, fin = recoger + .62 + .16 * Math.max(0, r.recogidas.length - 1), total = fin + 2.3;
  r.recogidas.forEach((m, i) => moneda(c, m, recoger + i * .16));
  if (r.pasos) narrar(`Mover ${r.pasos} · Deja ${elemento} en cada casilla que pisa${esInmune('baluarte', elemento) ? '. Es inmune: no le hace daño' : ''}.`);
  c.penumbra(g, golpe + 2.2 - g, .55 + .13 * nivel);
  if (nivel > 1) c.plano(g, golpe + (nivel === 3 ? .75 : 1.4) - g, (1.10 + .09 * nivel) * (pool.encuadre ?? 1), .10 + .05 * nivel);
  c.en(g, () => { narrar(r.versos[r.versos.length - 1].verso); yo.heroe.hacer('cosecha'); e.voz(() => yo.maza, nivel, c.camara, golpe - g); pool.conjura(c, nivel, golpe - g); yo.ardor?.hasta(.12 * nivel); });
  c.en(g + .5, () => yo.heroe.sostener(espera));
  c.en(golpe, () => { pool.brota(c, nivel); if (nivel > 1) { c.temblar(.02 + .025 * nivel); c.detenerse(.03 * nivel); } });
  if (r.dano) c.en(area, () => {
    pool.area(c, pie, r.area.map(punto), r.lavaAdicional.map(punto), total - area); c.temblar(.13); c.detenerse(.07); c.destello();
    for (const rival of r.alcanzados) { const m = c.munecos[ENEMIGOS.indexOf(rival)]; m.sacudir(punto(rival).normalize(), 6); c.decir(`−${r.dano}`, m.raiz, 1.95, 'golpe-3'); }
  });
  const resultado = [`Escudo ${r.escudo}`, r.dano ? 'Lava en el recorrido y las 6 casillas adyacentes' : r.elemento && `Deja ${r.elemento}`, r.dano ? `${r.alcanzados.length} enemigos reciben ${r.dano} de daño` : ''].filter(Boolean).join(' · ');
  c.en(escudo, () => { pool.escudo(c, r.escudo, total - escudo - .2); c.decir(`Escudo ${r.escudo}`, yo.raiz, 2.25, 'voz-2'); narrar(`${resultado} · Recoger 1`); });
  c.en(fin, () => {
    const n = r.recogidas.length;
    yo.ardor?.hasta(r.furia ? .34 : 0); if (r.furia) { yo.ardor?.latir(1.4); c.decir('+1 Furia', yo.raiz, 2.2, 'voz-3'); }
    narrar(`${resultado} · ${n} ${n === 1 ? 'moneda' : 'monedas'} · Furia ${r.furia}/${topeFuria}`);
  });
  return total;
}

function cosechaAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, efectos: e } = c, maxima = vidaMaxima;
  // El plano de la acción incluye tanto la salida como las dos bajas del ejemplo.
  // Cae primero el del fondo para que la segunda corriente no tape a un enemigo vivo.
  const ruta = camino(pasosCosecha), blancos = [...ENEMIGOS].reverse();
  const g = andar(c, pasosCosecha, blancos, (i) => {
    if (e.corteDeTinta) pool.huella(c, punto(ruta[i]));
  }, { seguir: false, lejos: 1.68, mira: 4.45 });
  let vida = maxima - ENEMIGOS.length;
  narrar(`Mover ${pasosCosecha} · Vida ${vida}/${maxima}`);
  c.en(g, () => narrar('Un aliado derriba a dos enemigos junto al Baluarte en la misma ronda.'));
  c.penumbra(g + .2, 5.2, .62);
  // Las bajas son parte de la demostración. Mover no inflige daño.
  blancos.forEach((baja, i) => {
    const t = g + .75 + 2.1 * i, m = c.munecos[i], blanco = punto(baja).setY(1.1), dura = 1.75;
    c.en(t - .4, () => virote(e, v3(-5, 1.65, -3), blanco, HUESO, .4, { alto: .4 }));
    c.en(t, () => { c.detenerse(.05); m.sacudir(blanco.clone().setY(0).normalize(), 2); pool.baja(c, m, dura); });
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
  c.penumbra(0, llega + .9, .72 + .06 * furia);
  narrar(`Golpear 2 + ${furia} de Furia · Alcance ${alcance}`);
  c.efectos.zona([pie], llega, ASCUA);
  c.en(.02, () => pool.carga(c, furia, suelta - .02));
  c.en(suelta, () => { pool.lanza(c, en, vuelo, furia); });
  c.en(llega, () => {
    pool.impacto(c, pie, en, furia); m.sacudir(pie.clone().normalize(), 2.5 + dano); c.detenerse(.06 + .015 * furia); if (furia > 1) c.destello(); yo.ardor?.latir();
    c.decir(`−${dano}`, m.raiz, 2.15, 'golpe-3'); narrar(`${dano} de daño a ${alcance} casillas · Conservas ${furia} de Furia`);
  });
  return llega + 2.5;
}

function magmaAbajo(c: Campo, pool: Pool, narrar: Narrar): number {
  const { yo, munecos: [m] } = c, pie = lugar(0, 0);
  c.situar({ munecos: [[1, 0]], mira: .5, lejos: 1.24 }); yo.heroe.mirar(1.05, true);
  // Tres turnos de ejemplo. La duración real depende de los daños recibidos.
  const golpes = [3, 1, 2], paso = 2.75, inicio = .9, fin = inicio + paso * golpes.length + .25; let estado = activarCorazon(vidaMaxima - 4, 0);
  c.penumbra(0, fin + 1.2, .66);
  narrar('Persistente en juego · Comienza el ensayo', estado);
  const corazon = pool.corazon(c, fin + 2.2);
  golpes.forEach((dano, i) => {
    const t = inicio + i * paso, cura = t + .54, golpe = t + 1.62;
    c.en(t, () => yo.heroe.hacer('corazon'));
    c.en(cura, () => { const antes = estado.vida; estado = empezarTurno(estado); const n = estado.vida - antes; corazon.cura(); c.decir(`+${n} vida`, yo.raiz, 2.2, 'curacion'); narrar(`Turno ${i + 1} · Recuperas ${n} de vida`, estado); });
    c.embiste(m, pie, golpe, 1.0);
    c.en(golpe, () => { estado = recibirDano(estado, dano); yo.heroe.hacer('latido'); corazon.hiere(i); c.detenerse(.05); c.decir(`−${dano} vida`, yo.raiz, 2, 'herida'); narrar(`Recibes ${dano} de daño · +1 Furia · +1 experiencia`, estado); });
    c.en(golpe + .45, () => c.decir(`Furia ${i + 1}`, yo.raiz, 2.2, 'voz-2'));
  });
  c.en(fin, () => { corazon.fin(); c.destello(); narrar('Tercer uso · Se olvida la carta', estado); });
  return fin + 2.2;
}

// El pool trae sus propios trazos de maza: los de siempre se apagan.
export const ensayarCosechaCon = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, monedas: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? cosechaArriba(p, pool, nivel, monedas, narrar) : cosechaAbajo(p, pool, narrar)), false);
export const ensayarMagmaCon = (c: Campo, pool: Pool, mitad: MitadFuria, furia: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? magmaArriba(p, pool, furia, narrar) : magmaAbajo(p, pool, narrar)), false);
/** `cuanto` es la vida que decide perder en la mitad superior y el nivel del conjuro en la inferior. */
export const ensayarTemblor = (c: Campo, pool: Pool, mitad: MitadFuria, cuanto: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? temblorArriba(p, pool, cuanto, narrar) : temblorAbajo(p, pool, cuanto as Arco, narrar)), false);
export const ensayarCrater = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? craterArriba(p, pool, nivel, narrar) : craterAbajo(p, pool, narrar)), false);
export const ensayarAlud = (c: Campo, pool: Pool, mitad: MitadFuria, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? aludArriba : aludAbajo)(p, pool, narrar), false);
export const ensayarBrasas = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? brasasArriba(p, pool, narrar) : brasasAbajo(p, pool, nivel, narrar)), false);
export const ensayarPuas = (c: Campo, pool: Pool, mitad: MitadFuria, furia: number, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? puasArriba(p, pool, narrar) : puasAbajo(p, pool, furia, narrar)), false);
export const ensayarCarbon = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? carbonArriba : carbonAbajo)(p, pool, nivel, narrar), false);
export const ensayarRoca = (c: Campo, pool: Pool, mitad: MitadFuria, nivel: Arco, narrar: Narrar) => c.ensayar((p) => (mitad === 'superior' ? rocaArriba(p, pool, nivel, narrar) : rocaAbajo(p, pool, narrar)), false);
export const ensayarErupcion = (c: Campo, pool: Pool, narrar: Narrar) => c.ensayar((p) => erupta(p, pool, narrar), false);
const prepararCosechaYMagma = (pool: Pool): ((c: Campo) => number)[] => {
  const calla = () => {};
  return [(c) => cosechaArriba(c, pool, 3, 1, calla), (c) => cosechaAbajo(c, pool, calla),
    (c) => magmaArriba(c, pool, 3, calla), (c) => magmaAbajo(c, pool, calla)];
};
/** Todo lo que pinta un pool, para tenerlo listo antes de que alguien lo pida. */
export const repertorio = (pool: Pool): ((c: Campo) => number)[] => {
  const calla = () => {};
  return [...prepararCosechaYMagma(pool),
    (c) => temblorArriba(c, pool, 4, calla), (c) => temblorAbajo(c, pool, 1, calla), (c) => temblorAbajo(c, pool, 2, calla), (c) => craterArriba(c, pool, 2, calla), (c) => craterArriba(c, pool, 3, calla), (c) => craterAbajo(c, pool, calla),
    (c) => aludArriba(c, pool, calla), (c) => aludAbajo(c, pool, calla), (c) => brasasArriba(c, pool, calla), (c) => brasasAbajo(c, pool, 2, calla), (c) => puasArriba(c, pool, calla), (c) => puasAbajo(c, pool, 1, calla), (c) => carbonArriba(c, pool, 3, calla), (c) => carbonAbajo(c, pool, 3, calla),
    (c) => rocaArriba(c, pool, 1, calla), (c) => rocaArriba(c, pool, 2, calla), (c) => rocaArriba(c, pool, 3, calla), (c) => rocaAbajo(c, pool, calla), (c) => erupta(c, pool, calla), todasLasLosetas];
};
