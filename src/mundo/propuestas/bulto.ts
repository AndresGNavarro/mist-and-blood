import * as T from 'three';
import type { Campo } from '../campo.ts';
import { ANCHO } from '../../reglas/hexagonos.ts';
import { limitar, sembrar, suave } from '../ruido.ts';
import { TAU, v3 } from '../pool/base.ts';
import { loseta, siembra } from '../pool/grabado.ts';
import { cintas, hojas, paleta } from '../pool/grimorio.ts';
import type { Grimorio } from '../pool/momentosCronista.ts';
import type { Pool } from '../pool/pool.ts';
import { brocal, chorro, corona, embudo, golpeDeAire, gotas, nubes, olaViva, piedras, terrones, TONOS, venas, type Tonos } from '../pool/cuerpo.ts';

/** Propuesta A, «Tinta con cuerpo»: los elementos son esculturas de tinta con volumen, peso y luz propia. */

export const BRASA = new T.Color(1, .32, .05), CIELO = new T.Color(.35, .75, 1), OCRE = new T.Color(1, .66, .32);
/** Hacia dónde queda la cámara, sobre el suelo. */
export const haciaCamara = (c: Campo, p: T.Vector3) => c.camara.position.clone().sub(p).setY(0).normalize();
const sale = (x: number) => 1 - (1 - limitar(x)) ** 3;

/** Humo que sube, se enrolla en un hongo y se deshace. */
export function hongo(c: Campo, en: T.Vector3, { n = 30, alto = 4.2, dura = 2.6, tarda = .08 } = {}): void {
  const azar = sembrar(41), d = Array.from({ length: n }, (_, i) => ({ a: i * 2.4 + azar(), k: azar(), r: .34 + .36 * azar(), t: tarda + .75 * (i / n) * azar(), v: azar(), copa: i % 3 > 0 })), mira = haciaCamara(c, en);
  nubes(c, n, dura, TONOS.humo, (i, s) => {
    const q = d[i], u = Math.max(0, s - q.t), k = limitar(u / (dura - q.t)), sube = sale(u / 1.1), y = (q.copa ? alto * (.80 + .30 * q.v) : alto * (.12 + .75 * q.v)) * sube, fuera = q.copa ? (.35 + 1.05 * q.k) * sale(u / 1.5) : .18 + .25 * q.k + .35 * k, a = q.a + u * .5, r = u ? q.r * (.45 + 1.15 * sale(u / .8)) * (q.copa ? 1.25 : .9) : 0;
    // El humo bajo se queda detrás: no le tapa la cabeza al héroe.
    const x = Math.cos(a) * fuera, z = Math.sin(a) * fuera, sobra = Math.max(0, x * mira.x + z * mira.z - (.55 - r * 1.1 + 1.2 * Math.max(0, y - 3)));
    return { x: en.x + x - mira.x * sobra, y: en.y + .25 + y + .35 * k, z: en.z + z - mira.z * sobra, r, calor: .80 - u * (1.1 + .6 * q.v), roe: suave(.48 + .2 * q.v, 1, k) };
  }, { foco: () => en.clone().setY(1.6), lumbre: (s) => 3.2 * suave(1.7, .1, s) });
}
/** Polvo o espuma que rueda hacia fuera, pegado al suelo. */
export function rodada(c: Campo, pie: T.Vector3, p: Tonos, { n = 22, de = .7, a = 2.9, r = .42, dura = 1.3, calor = 0, foco, alto = 0 }: { n?: number; de?: number; a?: number; r?: number; dura?: number; calor?: number; foco?: () => T.Vector3; alto?: number } = {}): void {
  const azar = sembrar(n + 9), d = Array.from({ length: n }, (_, i) => ({ g: (i + azar() * .7) / n * TAU, l: .72 + .4 * azar(), r: .6 + .6 * azar(), t: .08 * azar() })), mira = haciaCamara(c, pie);
  nubes(c, n, dura, p, (i, s) => { const q = d[i], u = Math.max(0, s - q.t), k = limitar(u / (dura - .1)), R = de + (a - de) * sale(u / dura) * q.l, cerca = Math.cos(q.g) * mira.x + Math.sin(q.g) * mira.z, t = r * q.r * (.4 + .9 * sale(u / .5)) * (1 - .30 * Math.max(0, cerca)); return { x: pie.x + Math.cos(q.g) * R, y: t * .45 + alto * Math.sin(Math.PI * limitar(u / .7)) * q.r + .3 * k, z: pie.z + Math.sin(q.g) * R, r: u ? t : 0, calor: calor - u * 1.8, roe: suave(.35, 1, k) }; }, { foco, lumbre: foco && ((s) => 2.4 * suave(1.2, 0, s)) });
}
/** Peñascos al rojo que salen de la boca y caen uno en cada enemigo, con su cola de humo. */
export function penascos(c: Campo, de: T.Vector3, blancos: T.Vector3[], vuelo: number, estela = true): void {
  const curva = (b: T.Vector3, q: number) => de.clone().lerp(b.clone().setY(.75), q).setY(de.y + (.75 - de.y) * q + 1.5 * 4 * q * (1 - q) * .55);
  piedras(c, blancos.length, vuelo, TONOS.basalto, (o, i, s) => { const q = limitar(s / vuelo); o.position.copy(curva(blancos[i], q)); o.rotation.set(s * 9 + i, s * 7, i); o.scale.setScalar(.40 * suave(0, .12, q)); }, { brasa: () => 1, semilla: 5 });
  if (estela) nubes(c, blancos.length * 9, vuelo + .75, TONOS.humo, (i, s) => { const b = blancos[i % blancos.length], j = Math.floor(i / blancos.length) / 9, u = s - j * vuelo; if (u < 0) return { x: 0, y: -9, z: 0, r: 0, roe: 1 }; const p = curva(b, j); return { x: p.x, y: p.y + u * .4, z: p.z, r: .12 + .24 * sale(u / .5), calor: 1.2 - u * 2.6, roe: suave(.15, .75, u) }; });
}
/** El golpe de lava en un enemigo. */
export function revienta(c: Campo, b: T.Vector3): void {
  corona(c, b, TONOS.lava, { radio: .95, alto: .85, dura: .7, picos: 7 }); gotas(c, b.clone().setY(.5), TONOS.lava, { n: 22, abre: .8, sube: 3.4, tam: .075, dura: .85 });
  rodada(c, b, TONOS.humo, { n: 9, de: .25, a: 1.15, r: .40, dura: 1.05, calor: 1.1, alto: .35 }); golpeDeAire(c, b, TONOS.lava, 1.5, .4);
}
/** Tierra en una casilla: lomas y cantos rodados, sin picos. */
export function casillaDeTierra(c: Campo, pie: T.Vector3, dura: number): void {
  if (c.efectos.suelos) { siembra(c, pie, 'tierra', dura); return; }
  loseta(c.efectos, pie, 'tierra', dura);
  const mira = haciaCamara(c, pie), azar = sembrar(8), d = Array.from({ length: 13 }, (_, i) => { const g = (i + .3 * azar()) / 13 * TAU, chica = i % 3 === 1, cerca = Math.cos(g) * mira.x + Math.sin(g) * mira.z; return { g, R: .74 + .13 * azar(), k: (chica ? .10 : .16 + .08 * azar()) * (1 - .35 * Math.max(0, cerca)), h: (chica ? .8 : 1.15 + .5 * azar()) * (1 - .30 * Math.max(0, cerca)), t: azar() * .16, w: azar() * 6 }; });
  piedras(c, d.length, dura, TONOS.tierra, (o, i, s) => { const q = d[i], u = Math.max(0, s - q.t), e = u ? 1 - Math.exp(-u * 11) * Math.cos(u * 15) : 0, b = suave(0, .3, dura - s); o.position.set(pie.x + Math.cos(q.g) * q.R, q.k * q.h * .5 * e * b, pie.z + Math.sin(q.g) * q.R); o.rotation.set(0, q.w, 0); o.scale.set(q.k * 1.15, q.k * q.h * e * b, q.k); }, { semilla: 12, suaviza: .20 });
}
/** Recitar sin las líneas de velocidad en toda la pantalla: lo que se junta está en el patio, no en el vidrio. */
export function recitar(c: Campo, nivel: 1 | 2 | 3, t: Parameters<Grimorio['conjura']>[2], dura: number, p: Tonos): void {
  const { yo, efectos: e } = c, q = paleta(t); hojas(c, [4, 9, 16][nivel - 1], dura, q, { radio: .5 + .16 * nivel, tam: .82 + .12 * nivel });
  cintas(c, () => yo.raiz.position, dura, q, { n: 3 + nivel, radio: [1.25, .5], alto: 1.5 + .3 * nivel, arco: 2.3, sube: 1, ancho: .24, giro: 4.4, sale: .12 });
  piedras(c, 7, dura, p, (o, i, s) => { const k = s / dura, a = i * TAU / 7 + s * 2.6, r = 1.25 - .7 * k * k; o.position.set(yo.raiz.position.x + Math.cos(a) * r, .1 + 1.3 * k * (.5 + .5 * Math.sin(i * 7)), yo.raiz.position.z + Math.sin(a) * r); o.rotation.set(s * 3 + i, s * 2, i); o.scale.setScalar((.05 + .05 * (i % 3) / 2) * suave(0, .2, k) * suave(1, .9, k)); });
  e.arder(() => yo.mano, q[1], 2 + 3 * nivel, dura, dura * .8, .05);
}

/** Con `piso`, el temblor levanta el empedrado de verdad en lugar de terrones de tierra. */
export const crearBulto = (piso?: (c: Campo) => T.MeshStandardMaterial): Pick<Pool, 'comprime' | 'erupcion' | 'tiembla' | 'terreno'> => ({
  comprime(c, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone().setY(0), foco = () => pie.clone().setY(.9);
    brocal(c, pie, dura + 1.75, { foco, lumbre: (s) => 1.1 * suave(0, dura, s) + 2.4 * suave(dura, dura + .06, s) * suave(dura + 1.5, dura + .5, s), brasa: (s) => .35 * suave(.2, dura, s) + .65 * suave(dura, dura + .05, s) * suave(dura + 1.6, dura + .6, s) });
    venas(c, pie, [], dura, dura + .3, 1.25); rodada(c, pie, TONOS.polvo, { n: 16, de: .9, a: 1.9, r: .26, dura: .9, foco }); c.despues(dura * .55, () => rodada(c, pie, TONOS.humo, { n: 12, de: .8, a: 1.5, r: .22, dura: .8, calor: .8 }));
    e.arder(foco, BRASA, 11, dura + .1, dura * .85, .05);
  },
  erupcion(c, blancos, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone().setY(0), boca = pie.clone().addScaledVector(haciaCamara(c, pie), -1.02);
    c.corte.golpear(pie.clone().setY(1.1));
    chorro(c, boca, TONOS.lava, { alto: 4.8, ancho: .50, dura: 1.75 }); hongo(c, boca); gotas(c, boca.clone().setY(3.4), TONOS.lava, { n: 46, abre: 1.15, sube: 3.2, tam: .11, dura: 1.5 });
    venas(c, pie, blancos, vuela, 2.6); golpeDeAire(c, pie, TONOS.lava, 3.6, .55); rodada(c, pie, TONOS.humo, { n: 24, de: 1.0, a: 3.5, r: .42, dura: 1.3, calor: .55, foco: () => pie.clone().setY(1.2) });
    penascos(c, boca.clone().setY(3.5), blancos, vuela); e.alumbrar(pie.clone().setY(2.2), BRASA, 26, 1.9);
    for (const b of blancos) c.despues(vuela, () => revienta(c, b));
  },
  tiembla(c, celdas, nivel, sube) {
    const pie = c.yo.raiz.position.clone().setY(0), tope = [.18, .55, .9][nivel - 1] * (piso ? 1.3 : 1), mira = haciaCamara(c, pie), eje = v3(), d = celdas.map((q) => { const l = q.clone().sub(pie).setY(0).normalize(); return { l, alto: tope * (1 - .55 * Math.max(0, l.dot(mira))) }; });
    const salto = (i: number, s: number) => { const u = s - .05 * (i % 3); return u <= 0 ? 0 : d[i].alto * (u < .5 ? Math.sin(Math.PI * u / .5) ** .7 : u < .78 ? .30 * Math.sin(Math.PI * (u - .5) / .28) : 0); };
    terrones(c, celdas, 1.55, (o, i, s) => { const y = salto(i, s), va = suave(.04, 0, s) + suave(1.2, 1.5, s); o.position.setY(.05 + y - 1.2 * va); eje.set(d[i].l.z, 0, -d[i].l.x); o.quaternion.setFromAxisAngle(eje, .30 * y / tope); sube(i, y); }, { piso: piso?.(c), p: TONOS.tierra });
    const azar = sembrar(4), r = Array.from({ length: 20 }, (_, i) => ({ g: i * 2.4, R: 1.1 + 2.1 * azar(), h: 1.1 + 1.3 * azar(), k: .07 + .13 * azar(), t: .08 * azar() }));
    piedras(c, r.length, 1.25, TONOS.tierra, (o, i, s) => { const q = r[i], u = Math.max(0, s - q.t), y = q.h * 4 * (u / .8) * (1 - u / .8), bota = u > .8 ? .18 * Math.max(0, Math.sin((u - .8) * 9)) : 0; o.position.set(pie.x + Math.cos(q.g) * q.R * (.5 + .6 * sale(u)), Math.max(q.k * .5, y) + bota, pie.z + Math.sin(q.g) * q.R * (.5 + .6 * sale(u))); o.rotation.set(u * 7, i, u * 5); o.scale.setScalar(q.k * suave(0, .05, u) * suave(1.2, .95, s)); });
    rodada(c, pie, TONOS.polvo, { n: 26, de: .8, a: 3.9, r: .46, dura: 1.5 }); golpeDeAire(c, pie, TONOS.polvo, 3.9, .5); c.corte.impacto([pie.clone().setY(.5)], .46 + .18 * nivel); c.efectos.alumbrar(pie.clone().setY(.6), OCRE, 16, .5);
  },
  terreno() {},
});
export const bultoPool = crearBulto();

const centroDe = (b: T.Vector3[]) => b.reduce((s, q) => s.add(q), v3()).divideScalar(b.length).setY(0);
export const bultoGrimorio = (g: Grimorio): Grimorio => ({
  ...g,
  conjura(c, nivel, t, dura) { recitar(c, nivel, t, dura, t === 'aire' ? TONOS.bruma : TONOS.agua); },
  sopla(c, blancos, nivel, vuelo) {
    const de = c.yo.raiz.position.clone().setY(0), a = centroDe(blancos), eje = a.clone().sub(de).normalize(), total = vuelo + 1.45, va = (s: number) => de.clone().addScaledVector(eje, .9).lerp(a, suave(0, vuelo, s)).addScaledVector(eje, nivel > 1 ? 2 * ANCHO * suave(vuelo + .14, vuelo + .62, s) : 0);
    embudo(c, va, TONOS.aire, { alto: 1.9 + 1.3 * nivel, radio: 1.1 + .5 * nivel, dura: total, crece: (s) => .5 + .5 * suave(0, vuelo + .1, s) });
    const azar = sembrar(22), d = Array.from({ length: 24 }, () => ({ g: azar() * TAU, y: azar(), k: .05 + .10 * azar(), v: 6 + 4 * azar() }));
    piedras(c, d.length, total, TONOS.basalto, (o, i, s) => { const q = d[i], p = va(s), y = (q.y + s * .55) % 1, r = (.4 + 1.55 * y) * (.95 + .2 * Math.sin(i)); o.position.set(p.x + Math.cos(q.g + s * q.v) * r, .1 + y * 3.1, p.z + Math.sin(q.g + s * q.v) * r); o.rotation.set(s * 8, i, s * 6); o.scale.setScalar(q.k * suave(0, .25, s) * suave(0, .3, total - s)); });
    nubes(c, 22, total, TONOS.bruma, (i, s) => { const p = va(Math.max(0, s - .06)), a = i * 2.4 + s * 5.5, r = (.55 + .75 * ((i * .37) % 1)) * (.5 + .5 * suave(0, vuelo, s)) * (.75 + .16 * nivel), k = ((s * 1.3 + i * .21) % 1); return { x: p.x + Math.cos(a) * r * (1 + .5 * k), y: .12 + .28 * k, z: p.z + Math.sin(a) * r * (1 + .5 * k), r: (.16 + .24 * k) * suave(0, .1, s), roe: Math.max(suave(.45, 1, k), suave(total - .3, total, s)) }; });
    hojas(c, 14, total, paleta('aire'), { radio: 1.9, tam: 1.05, sale: () => va(0).setY(1), llega: () => va(total).setY(3.2) }); c.efectos.alumbrar(a.clone().setY(1.4), CIELO, 12, total);
  },
  torbellino() {},
  arrastra(c, _de, a, dura) { c.despues(dura, () => rodada(c, a, TONOS.bruma, { n: 8, de: .4, a: 1.2, r: .26, dura: .7 })); },
  embate(c, blancos, nivel, llega) {
    const de = c.yo.raiz.position.clone().setY(0), a = centroDe(blancos), eje = a.clone().sub(de).normalize(), n = v3(-eje.z, 0, eje.x), sale0 = de.clone().addScaledVector(eje, .55), hasta = a.clone().addScaledVector(eje, .15), dura = llega + .95, ancho = nivel > 1 ? 3.9 : 1.8, alto = nivel > 1 ? 2.55 : 1.3;
    olaViva(c, sale0, hasta, TONOS.agua, TONOS.espuma, { ancho, alto, llega, dura });
    const azar = sembrar(31), d = Array.from({ length: 30 }, (_, i) => ({ l: (i / 29 - .5) * 2, k: azar(), r: .12 + .17 * azar(), t: azar() * .25 }));
    // La espuma salta del labio, y al romper cubre a los que alcanza.
    nubes(c, 30, dura + .35, TONOS.espuma, (i, s) => { const q = d[i], k = limitar(s / llega), u = Math.max(0, s - llega * (.55 + q.t)), h = alto * Math.sqrt(Math.max(0, 1 - q.l * q.l * .9)); const p = sale0.clone().lerp(hasta, k * (.45 + .55 * k)).addScaledVector(eje, .45 + u * (1.1 + 1.3 * q.k)).addScaledVector(n, q.l * ancho * .47 * (.7 + .3 * k)); return { x: p.x, y: Math.max(.1, h * .86 + u * (1.9 + q.k) - 4.6 * u * u), z: p.z, r: u ? q.r * (.6 + 1.6 * sale(u / .5)) : 0, roe: suave(.42, .95, u) }; });
    if (nivel > 1) piedras(c, 9, dura, TONOS.tierra, (o, i, s) => { const q = d[i * 3], k = limitar(s / llega), u = Math.max(0, s - llega), p = sale0.clone().lerp(hasta, k * (.45 + .55 * k)).addScaledVector(eje, .25 + 1.5 * u).addScaledVector(n, q.l * 1.5); o.position.set(p.x, Math.max(.14, .4 + 1.35 * k * q.k + .9 + 1.6 * u - 6 * u * u - .9 * (1 - k)), p.z); o.rotation.set(s * 6 + i, i, s * 5); o.scale.setScalar((.15 + .14 * q.k) * suave(0, .12, s) * suave(dura, dura - .2, s)); });
    c.despues(llega, () => { rodada(c, a, TONOS.espuma, { n: 20, de: .8, a: 2.7, r: .30, dura: 1.1 }); gotas(c, a.clone().setY(1.3), TONOS.agua, { n: 44, abre: 1.1, sube: 3.6, tam: .07, dura: 1.05, atras: eje.clone().multiplyScalar(1.2) }); }); c.efectos.alumbrar(a.clone().setY(1.6), CIELO, 18, dura);
  },
  remata(c, ens, t, fuerza) {
    const agua = t === 'tierra' || t === 'agua' || t === 'lodo'; for (const en of ens) { const p = en.clone().setY(0); if (agua) corona(c, p, TONOS.agua, { radio: .85, alto: .95, dura: .72, picos: 7 }); else { golpeDeAire(c, p, TONOS.aire, 1.5, .4); rodada(c, p, TONOS.bruma, { n: 8, de: .2, a: 1.1, r: .28, dura: .7, alto: .3 }); } gotas(c, en.clone().setY(.9), agua ? TONOS.agua : TONOS.basalto, { n: 14, abre: .8, sube: 2.6, tam: agua ? .07 : .045, dura: .8 }); }
    c.corte.impacto(ens, .4 + .18 * fuerza, paleta(t)[1]);
  },
  deja(c, pie, t, dura) { if (t === 'tierra') { casillaDeTierra(c, pie, dura); rodada(c, pie, TONOS.polvo, { n: 9, de: .5, a: 1.35, r: .26, dura: .8 }); } else g.deja(c, pie, t, dura); },
});
