import * as THREE from 'three';
import { caer, compuestos, nombre, padres, pasaRonda, quitar, SIMPLES, sirveDe, suelto, type Caida, type Loseta, type Simple, type Terreno } from '../../reglas/losetas.ts';
import { lugar, type Campo } from '../campo.ts';
import { BRASA } from '../efectos.ts';
import { v3 } from './base.ts';
import { ASPECTOS } from './elementos.ts';
import { estallidoLocal } from './cortes.ts';
import { ENTERO, figuras, loseta, oleada, siembra, trazo, type Gajo, type Vida } from './grabado.ts';
import type { Elemento } from './pool.ts';

const ESPERA = .46, altura = (t: Terreno) => (t === 'remolino' ? 2.05 : ASPECTOS[t].ronda?.[2] ?? 0);
/** Cómo se reparten la casilla: un gajo igual por compuesto, y el elemento que espera, en una cuña enfrente. Los bajos van adelante y los altos, detrás de quien esté en medio. */
export function repartir(l: Loseta, frente: number): Map<Terreno, Gajo> {
  const solo = suelto(l)?.terreno, van = compuestos(l).map((f) => f.terreno).sort((a, b) => altura(a) - altura(b)), n = van.length, da = new Map<Terreno, Gajo>();
  if (solo) da.set(solo, n ? { centro: frente, medio: ESPERA } : ENTERO);
  if (n === 1 && !solo) da.set(van[0], ENTERO);
  else if (n) {
    const medio = (Math.PI - (solo ? ESPERA : 0)) / n, de = solo ? ESPERA : n % 2 ? -medio : 0, sitios = van.map((_, i) => de + medio * (2 * i + 1)), lejos = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    sitios.sort((a, b) => lejos(a) - lejos(b)).forEach((a, i) => da.set(van[i], { centro: frente + a, medio }));
  }
  return da;
}

/** Las que se ven con una sola figura en el centro no se mueven si solo llega alguien a esperar. */
const SOLAS = new Set<Terreno>(['remolino', 'fulgor', 'eclipse', 'fosa']);

/** Una casilla que cambia: recibe elementos, los combina, los acumula, se desgasta con las rondas y se gasta. Las reglas están en `reglas/losetas.ts`. */
export interface Imbuida { readonly ahora: Loseta; /** falso cuando el campo ya se limpió */ readonly viva: boolean; cae(t: Terreno): Caida; pasaRonda(): void; gasta(cual: Terreno, como: Simple, hacia: () => THREE.Vector3): void }

/** Algo que se ve en la casilla. `va` es el gajo que ocupa ahora y `meta`, a dónde quiere llegar. */
type Puesta = { vida: Vida; va: Gajo; meta: { mengua: number; fuera: number; gajo: Gajo } };
type Pieza = { suelo: Puesta; figuras: Puesta[]; corta: number };
export function imbuir(c: Campo, pie: THREE.Vector3, hasta: number, inicial: Loseta = []): Imbuida {
  const { efectos: e } = c, ancla = new THREE.Object3D(), piezas = new Map<Terreno, Pieza>(); let reloj = 0, ahora: Loseta = [], puestas: Puesta[] = [], capa = 0, mira: number | undefined;
  const queda = () => hasta - reloj, nueva = (gajo = ENTERO, mengua = 0): Puesta => { const p = { vida: { mengua, late: 0, fuera: 0 }, va: { ...gajo }, meta: { mengua, fuera: 0, gajo } }; puestas.push(p); return p; };
  const quita = (cuales: Puesta[]) => { for (const p of cuales) p.meta.fuera = 1; }, todo = (p: Pieza) => [p.suelo, ...p.figuras], vuelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const gira = ({ va, meta: { gajo: g } }: Puesta, k: number) => {
    const entero = g.medio > 3.2; if (va.medio > 3.2) { if (entero) return; Object.assign(va, { centro: g.centro, medio: 3.19 }); }
    if (!entero) va.centro += vuelta(g.centro - va.centro) * k; va.medio += ((entero ? 3.3 : g.medio) - va.medio) * k; if (entero && va.medio > 3.15) Object.assign(va, g);
  };
  e.agregar(ancla, hasta, (_, s) => {
    const dt = s - reloj; reloj = s;
    for (const p of puestas) { const { vida, meta } = p; vida.mengua += (meta.mengua - vida.mengua) * (1 - Math.exp(-dt * 9)); vida.late = Math.max(0, vida.late - dt / .6); vida.fuera = Math.min(1, vida.fuera + (meta.fuera ? dt / .28 : 0)); gira(p, 1 - Math.exp(-dt * 11)); }
    puestas = puestas.filter((p) => p.vida.fuera < 1);
  });
  // Una sola luz para la casilla: la del más encendido.
  const fulgura = () => Math.max(0, ...ahora.map((f) => (padres(f.terreno) && ASPECTOS[f.terreno].luz) || 0));
  e.arder(() => pie.clone().setY(.9), BRASA, fulgura, hasta);

  const suelo = (t: Terreno, p: Puesta, corta?: () => number, sube = .35, dura = queda()) => loseta(e, pie, t, dura, 1, true, sube, { vida: p.vida, gajo: () => p.va, mitad: corta, alto: .0016 * (capa = (capa + 1) % 8) });
  const alza = (t: Terreno, g: Gajo, mengua: number): Puesta[] => {
    // Uno solo se siembra en dos mitades, para poder cederle una al que llega.
    const partes = g === ENTERO && !padres(t) ? [-1, 1] : [0]; return partes.map((parte) => { const p = nueva(ENTERO, mengua); figuras(c, pie, t, queda(), p.vida, parte, g === ENTERO ? undefined : g); return p; });
  };
  const frente = () => { const { x, z } = c.camara.position, a = Math.atan2(z - pie.z, x - pie.x); if (mira === undefined || Math.abs(vuelta(a - mira)) > .8) mira = a; return mira; };
  /** Pone lo que falta, quita lo que sobra y le hace lugar a cada quien. */
  const acomoda = () => {
    for (const [t, p] of piezas) if (!ahora.some((f) => f.terreno === t)) { quita(todo(p)); piezas.delete(t); }
    const reparto = repartir(ahora, frente());
    for (const { terreno: t, ultima } of ahora) {
      const g = reparto.get(t)!, p = piezas.get(t), m = Number(ultima);
      if (!p) { const s = nueva(g, m), hay: Pieza = { suelo: s, figuras: alza(t, g, m), corta: 0 }; piezas.set(t, hay); suelo(t, s, () => hay.corta); }
      else if (p.suelo.meta.gajo.medio !== g.medio || Math.abs(vuelta(p.suelo.meta.gajo.centro - g.centro)) > .01) { const igual = !e.conCuerpo && SOLAS.has(t) && p.suelo.meta.gajo.medio > 1.7 && g.medio > 1.7; p.suelo.meta.gajo = g; if (!igual) { quita(p.figuras); p.figuras = alza(t, g, m); } }
    }
  };
  const late = (t: Terreno) => { for (const x of piezas.has(t) ? todo(piezas.get(t)!) : []) x.vida.late = 1; };
  /** El centro del gajo de alguien, a media altura. */
  const centro = (t: Terreno) => { const g = repartir(ahora, frente()).get(t) ?? ENTERO, r = g.medio < 1.7 ? .55 : 0; return pie.clone().add(v3(Math.cos(g.centro) * r, .32, Math.sin(g.centro) * r)); };
  const pulso = (p: THREE.Vector3, r: number, t: Terreno, dura = .42) => {
    if (e.corteDeTinta) estallidoLocal(e, p, t, r * .8, dura);
    else oleada(e, p, r, t, dura);
  };
  const onda = (t: Terreno) => { const g = repartir(ahora, frente()).get(t)!; pulso(centro(t), g.medio > 1.7 ? 1.3 : .8, t); };
  /** El que llega entra por su lado, choca con el que esperaba y de la junta brota el compuesto. */
  const choca = (p: Pieza, habia: Simple, cae: Simple, da: Terreno, solos: boolean) => {
    const g = p.suelo.meta.gajo, lado = padres(da)![0] === habia ? -1 : 1, en = solos ? pie : pie.clone().add(v3(Math.cos(g.centro) * .58, 0, Math.sin(g.centro) * .58)); let sus: Puesta, entra: Puesta;
    if (solos) {
      let k = 0, desde = -1; e.agregar(new THREE.Object3D(), .9, (_, s) => { if (desde < 0) desde = s; k = Math.min(1, (s - desde) / .30); p.corta = lado * (3.2 - 1.2 * k); });
      entra = nueva(); sus = nueva(); suelo(cae, entra, () => -lado * (1 + k), .02); figuras(c, pie, cae, queda(), sus.vida, -lado); quita([p.figuras[lado < 0 ? 1 : 0]]);
    } else {
      const parte = (s: number): Gajo => ({ centro: g.centro + s * g.medio / 2, medio: g.medio / 2 }); p.suelo.meta.gajo = parte(-1); entra = nueva(parte(1)); suelo(cae, entra, undefined, .16); sus = nueva(); figuras(c, pie, cae, queda(), sus.vida, 0, parte(1));
    }
    c.despues(.55, () => { quita([...p.figuras, sus]); pulso(en, solos ? 1.5 : 1.05, da, .5); });
    c.despues(.62, () => { acomoda(); late(da); }); c.despues(solos ? 1.0 : .72, () => quita([p.suelo, entra]));
  };
  /** La casilla está llena: lo que cae llega de lado, pega enfrente y sale por el otro, sin tapar a nadie. Los que están ahí laten. */
  const rebota = (t: Terreno) => {
    const a = frente(), x = v3(Math.cos(a), 0, Math.sin(a)), lado = v3(-x.z, 0, x.x), pega = pie.clone().addScaledVector(x, .82).setY(.16);
    trazo(e, (k) => pega.clone().addScaledVector(lado, 1.7 * (1 - k)).setY(pega.y + 1.15 * (1 - k * k)), .30, .20, .5, t as Elemento);
    c.despues(.28, () => { for (const f of ahora) late(f.terreno); trazo(e, (k) => pega.clone().addScaledVector(lado, -1.8 * k).addScaledVector(x, .25 * k).setY(pega.y + 2.2 * k * (1 - k) - .1 * k), .46, .17, .45, t as Elemento); });
  };
  if (inicial.length) { ahora = inicial; acomoda(); }
  return {
    get ahora() { return ahora; }, get viva() { return !!ancla.parent; },
    cae(t) {
      const antes = ahora, r = caer(ahora, t); if (r.suceso === 'llena') { rebota(t); return r; }
      const espera = suelto(antes)?.terreno as Simple | undefined, p = espera && piezas.get(espera); ahora = r.loseta;
      const une = !padres(t) && padres(r.terreno) && p;
      if (une) { piezas.delete(espera); choca(p, espera, t as Simple, r.terreno, !compuestos(antes).length); }
      if (r.suceso === 'renueva') { late(r.terreno); for (const x of piezas.has(r.terreno) ? todo(piezas.get(r.terreno)!) : []) x.meta.mengua = 0; if (!une) onda(r.terreno); }
      else if (!une) { acomoda(); onda(r.terreno); }
      return r;
    },
    pasaRonda() { ahora = pasaRonda(ahora); acomoda(); for (const p of piezas.values()) for (const x of todo(p)) x.meta.mengua = 1; },
    gasta(cual, como, hacia) {
      if (!ahora.some((f) => f.terreno === cual) || !sirveDe(cual, como)) return; const en = centro(cual); ahora = quitar(ahora, cual); acomoda();
      for (let i = 0; i < 3; i++) c.despues(i * .09, () => { const de = en.clone().add(v3(Math.cos(i * 2.1) * .4, 0, Math.sin(i * 2.1) * .4)); trazo(e, (k) => { const q = de.clone().lerp(hacia(), k * k); return q.setY(q.y + (.9 + .3 * i) * Math.sin(Math.PI * k)); }, .55, .30, .4, como); });
    },
  };
}

/** Lo que hay en una casilla, en palabras. */
export const inventario = (l: Loseta): string => [...compuestos(l), ...l.filter((f) => !padres(f.terreno))].map((f) => `${nombre(f.terreno)}${!padres(f.terreno) && l.length > 1 ? ' en espera' : ''}`).join(' · ') || 'Casilla vacía';

/** Lo que vive una casilla: dos se combinan, un tercero espera, el cuarto forma otro compuesto, se acaba la ronda y alguien gasta uno. */
function vidaDeLoseta(c: Campo, habia: Simple, cae: Simple, narrar: (t: string) => void): number {
  const total = habia === cae ? 8.2 : 10.4, pie = lugar(1, 0); let l: Imbuida; const { yo } = c;
  c.situar({ yo: [-.6, 0], munecos: [[1, 0]], mira: 2.1, lejos: .95 }); yo.heroe.mirar(Math.PI / 2, true); c.penumbra(0, total, .3);
  c.en(.1, () => { l = imbuir(c, pie, total - .2); });
  c.en(.3, () => { l.cae(habia); narrar(`Cae ${nombre(habia)}`); });
  if (habia === cae) {
    c.en(1.9, () => { l.pasaRonda(); narrar(`Fin de la ronda: a ${nombre(habia)} le queda una más`); });
    c.en(3.5, () => { l.cae(cae); narrar(`Cae ${nombre(cae)} otra vez: se renueva`); });
    c.en(5.1, () => { l.pasaRonda(); narrar('Fin de la ronda: le queda una más'); });
    c.en(6.7, () => { l.pasaRonda(); narrar('Fin de la siguiente: se quita'); });
    return total;
  }
  const [tres, cuatro] = SIMPLES.filter((s) => s !== habia && s !== cae); let uno: Terreno;
  c.en(1.6, () => { uno = l.cae(cae).terreno; narrar(`Cae ${nombre(cae)}: ${nombre(habia)} + ${nombre(cae)} = ${nombre(uno)}`); });
  c.en(3.7, () => { l.pasaRonda(); narrar(`Fin de la ronda: a ${nombre(uno)} le queda una más`); });
  c.en(4.9, () => { l.cae(tres); narrar(`Cae ${nombre(tres)}: espera junto a ${nombre(uno)}`); });
  c.en(6.3, () => { const { terreno } = l.cae(cuatro); narrar(`Cae ${nombre(cuatro)}: ${nombre(tres)} + ${nombre(cuatro)} = ${nombre(terreno)}. Ya hay dos compuestos`); });
  c.en(8.5, () => { const de = padres(uno)!; l.gasta(uno, de[0], () => yo.pecho); narrar(`${nombre(uno)} se gasta como ${nombre(de[0])} o como ${nombre(de[1])}. ${inventario(l.ahora)} se queda`); });
  return total;
}

/** Los más altos van primero: en la mesa quedan al fondo y no tapan a los demás. */
export const GRUPOS = {
  elementos: SIMPLES, compuestos: ['vapor', 'remolino', 'incendio', 'lava', 'lodo', 'escarcha'],
  penumbra: ['fulgor', 'eclipse', 'cristal', 'claridad', 'manantial', 'silencio', 'fosa', 'brasa', 'ponzona'],
} as const satisfies Record<string, readonly Elemento[]>;
export type Grupo = keyof typeof GRUPOS;
/** Un grupo entero sobre la mesa, uno por casilla. */
function mesaDeLosetas(c: Campo, grupo: Grupo, narrar: (t: string) => void): number {
  const van: readonly Elemento[] = GRUPOS[grupo], filas = Math.ceil(van.length / 3), total = 9;
  c.situar({ yo: [-1, 0], mira: 4.3, lejos: filas > 2 ? 1.62 : 1.36 }); c.penumbra(0, total, .3);
  van.forEach((t, i) => c.en(.3 + i * .22, () => { const p = lugar(i % 3, Math.floor(i / 3) - 1); siembra(c, p, t, total - .5 - i * .22); narrar(van.slice(0, i + 1).map(nombre).join(' · ')); }));
  return total;
}

/** Una casilla abierta para ir dejando caer lo que sea. Dura hasta que se muestra otra cosa. */
export function abrirPila(c: Campo, inicial: Loseta = []): Imbuida {
  let l!: Imbuida; c.ensayar((p) => { p.situar({ yo: [-.6, 0], munecos: [[1, 0]], mira: 2.1, lejos: .95 }); p.yo.heroe.mirar(Math.PI / 2, true); p.penumbra(0, 3600, .3); l = imbuir(p, lugar(1, 0), 3600, inicial); return 3600; }, false); return l;
}
export const ensayarLoseta = (c: Campo, habia: Simple, cae: Simple, narrar: (t: string) => void) => c.ensayar((p) => vidaDeLoseta(p, habia, cae, narrar), false);
export const ensayarMesa = (c: Campo, grupo: Grupo, narrar: (t: string) => void) => c.ensayar((p) => mesaDeLosetas(p, grupo, narrar), false);
/** Todas a la vez y un instante, para dejarlas listas. */
export const todasLasLosetas = (c: Campo): number => { (Object.keys(ASPECTOS) as Elemento[]).forEach((t, i) => siembra(c, lugar(i % 7, Math.floor(i / 7)), t, .5)); oleada(c.efectos, lugar(0, 0), 1, 'fuego'); return .3; };
