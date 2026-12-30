import * as T from 'three';
import type { Simple, Terreno } from '../../reglas/losetas.ts';
import { padres } from '../../reglas/losetas.ts';
import type { Campo } from '../campo.ts';
import type { Muneco } from '../muneco.ts';
import { limitar, sembrar, suave } from '../ruido.ts';
import { TAU, v3 } from './base.ts';
import { estallidoLocal } from './cortes.ts';
import { barrido, cenizas } from './gestosTinta.ts';
import { pincel, siembra, TINTES, trazo } from './grabado.ts';
import { acento, BARRO, brote, cintas, dardo, grietas, hojaQueCae, hojas, hojasDeViento, lenguas, llamita, mareo, nubarron, ola, pagina, paleta, rosa, rumboDe, senda, tablilla, tinteDe, zarcillos, type Cabeza, type Pagina } from './grimorio.ts';
import { anicos, columna, medalla, tallas, vuelo as aVuelo } from './tallas.ts';
import { astillas, corriente, tajo } from './trazosTinta.ts';

/** Lo que se ve en cada momento de las cartas del Cronista, en Corte de tinta. Los tiempos y las reglas los pone `cronista.ts`. */
export type Viva = { /** dónde flota */ sitio(): T.Vector3; /** la hoja se bebe un elemento y lo deja escrito */ absorbe(t: Simple): void; /** lo gasta en un golpe */ gasta(): void };
export type Brujula = { /** gira la aguja hacia una casilla y dispara el elemento */ senala(en: T.Vector3, t: Simple, vuelo: number): void };
type Fuerza = 1 | 2 | 3;

const alto = (p: T.Vector3, y = 1.05) => p.clone().setY(y);
const chispa = (c: Campo, en: T.Vector3, t: Terreno | null, radio: number, dura = 0.32) => estallidoLocal(c.efectos, en, TINTES[tinteDe(t)], radio, dura);
const ARDE = new Set<Terreno>(['fuego', 'lava', 'incendio']);
const lado = (c: Campo) => v3(1, 0, 0).applyQuaternion(c.camara.quaternion).setY(0).normalize();

export const grimorio = {
  // ---------- recitar ----------
  /** Las hojas se arrancan del libro y se juntan en su mano. Más hojas y más tinta por cada verso. */
  conjura(c: Campo, nivel: Fuerza, t: Terreno | null, dura: number) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), p = paleta(t);
    c.corte.preparar(nivel, dura, pie, acento(t));
    hojas(c, [4, 9, 16][nivel - 1], dura, p, { radio: 0.5 + 0.16 * nivel, tam: 0.82 + 0.12 * nivel });
    if (nivel > 1) barrido(c, pie, nivel, dura, 0.95 + 0.28 * nivel, true, p[1]);
    if (nivel > 2) cintas(c, () => yo.raiz.position, dura, p, { n: 6, radio: [1.35, 0.5], alto: 2.5, arco: 2.6, sube: 1, ancho: 0.26, giro: 4.2, sale: 0.12 });
    cenizas(c, pie, nivel, dura, true, p[1]);
    e.arder(() => yo.mano, p[1], 2 + 3 * nivel, dura, dura * 0.8, 0.05);
  },
  /** Una acción no se recita: los dos elementos dan vueltas en sus manos. */
  junta(c: Campo, uno: Simple, otro: Simple, dura: number) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), p = paleta(uno), q = paleta(otro);
    c.corte.preparar(1, dura, pie, acento(uno));
    cintas(c, () => yo.raiz.position, dura, p, { n: 6, radio: [1.15, 0.55], alto: 1.35, arco: 2.1, sube: 0.6, ancho: 0.27, giro: 5, q, abre: (s) => 1.25 - 0.7 * suave(0, dura, s), sale: 0.1 });
    hojas(c, 7, dura, p, { radio: 0.7 });
    e.arder(() => yo.pecho, p[1], 7, dura, dura * 0.8, 0.05);
  },
  // ---------- golpes y suelo ----------
  golpea(c: Campo, en: T.Vector3, t: Terreno | null, fuerza: Fuerza) {
    const p = paleta(t);
    tajo(c, en.clone(), p, { radio: 0.66 + 0.24 * fuerza, giros: [[0.44], [0.44, -1.1], [0.44, -1.1, 1.5]][fuerza - 1], ancho: 0.78 + 0.14 * fuerza, dura: 0.36 + 0.05 * fuerza });
    chispa(c, en, t, 0.5 + 0.3 * fuerza, 0.26 + 0.04 * fuerza);
    astillas(c, en, 0.36 + 0.18 * fuerza, p, 6 + 6 * fuerza);
    c.efectos.alumbrar(en, p[1], 4 + 5 * fuerza, 0.42);
  },
  /** El golpe que cierra la carta: los alcanzados y la pausa de siluetas. */
  remata(c: Campo, ens: T.Vector3[], t: Terreno | null, fuerza: Fuerza) {
    for (const en of ens) grimorio.golpea(c, en, t, fuerza);
    c.corte.impacto(ens, 0.4 + 0.18 * fuerza, acento(t));
  },
  /** El elemento toma la casilla y cada uno entra a su manera. */
  deja(c: Campo, pie: T.Vector3, t: Terreno, dura: number) {
    const p = paleta(t);
    siembra(c, pie, t, dura);
    if (t === 'agua') brote(c, pie, p, { n: 8, alto: 0.95, radio: 0.8 });
    else if (t === 'lodo') brote(c, pie, p, { n: 6, alto: 0.6, radio: 0.75, ancho: 0.44, dura: 0.75 });
    else if (ARDE.has(t)) { brote(c, pie, p, { n: t === 'fuego' ? 6 : 9, alto: t === 'fuego' ? 1.1 : 1.6, radio: 0.62, dura: 0.55 }); cenizas(c, pie, 1, 0.8, false, p[1]); }
    else if (t === 'aire' || t === 'remolino') cintas(c, () => pie, 0.7, p, { n: 4, radio: [0.3, 0.95], alto: 1.4, arco: 2.6, sube: 1, ancho: 0.26, giro: 7 });
    else { barrido(c, pie, 1, 0.5, 1.05, false, p[1]); astillas(c, pie.clone().setY(0.1), 0.42, p, 10); }
  },
  /** Los dos elementos entran cada uno por su lado y de la junta nace el compuesto. */
  une(c: Campo, pie: T.Vector3, da: Terreno, dura: number) {
    const [a, b] = padres(da)!;
    cintas(c, () => pie, 0.4, paleta(a), { n: 4, radio: [1.25, 0.9], alto: 0.75, arco: 1.7, sube: 0.4, ancho: 0.34, giro: 8, q: paleta(b), abre: (s) => 1.25 - 0.9 * suave(0, 0.32, s), junta: (s) => suave(0.16, 0.34, s), entra: 0.06, sale: 0.08 }, paleta(da));
    c.despues(0.28, () => grimorio.deja(c, pie, da, dura - 0.28));
  },
  /** Caminar: arranca una hoja, cae en la casilla y se vuelve su signo. */
  pisa(c: Campo, pie: T.Vector3, t: Simple, dura: number) {
    hojaQueCae(c, c.yo.libro, pie, t, paleta(t), 0.24);
    c.despues(0.22, () => grimorio.deja(c, pie, t, dura - 0.22));
  },
  estado(c: Campo, sigue: () => T.Vector3, cual: 'herido' | 'inmovil', dura: number) { medalla(c, sigue, cual, dura); },
  aturde(c: Campo, sigue: () => T.Vector3, dura: number) { mareo(c, sigue, dura); chispa(c, alto(sigue(), 2), 'luz', 0.7); },
  // ---------- Cerco de llamas ----------
  /** Un aro de fuego y aire se abre hasta las casillas que están justo a dos y ahí se vuelve incendio. */
  cercar(c: Campo, radio: number, llega: number, dura: number) {
    const pie = c.yo.raiz.position.clone(), abre = (s: number) => 0.14 + 0.86 * (1 - (1 - limitar(s / llega)) ** 2), sube = (s: number) => 0.55 + 0.45 * limitar(s / llega) + 0.95 * suave(llega - 0.05, llega + 0.05, s) * suave(llega + 0.5, llega + 0.08, s);
    cintas(c, () => pie, dura, paleta('fuego'), { n: 14, radio: [radio, radio * 1.05], alto: 0.55, arco: 1.35, sube: 0, ancho: 0.95, giro: 2.3, q: paleta('aire'), abre, crece: sube, junta: (s) => suave(llega - 0.2, llega + 0.04, s), entra: 0.08, sale: 0.45 }, paleta('incendio'));
    cintas(c, () => pie, llega + 0.25, paleta('aire'), { n: 7, radio: [radio * 0.8, radio * 0.86], alto: 0.2, arco: 1.1, sube: 0, ancho: 0.3, giro: -3.1, abre, entra: 0.06, sale: 0.2 });
    barrido(c, pie, 3, 0.6, radio * 0.75, false, paleta('fuego')[1]);
  },
  // ---------- Tierra quemada ----------
  raja(c: Campo, blancos: T.Vector3[], llega: number, dura: number) {
    const pie = c.yo.raiz.position.clone();
    grietas(c, pie, blancos, llega, dura, paleta('lava'));
    barrido(c, pie, 3, 0.55, 1.7, false, paleta('fuego')[1]);
    astillas(c, pie.clone().setY(0.2), 0.8, paleta('tierra'), 20);
    c.efectos.alumbrar(alto(pie, 0.6), paleta('lava')[1], 14, 0.5);
  },
  geiser(c: Campo, pie: T.Vector3) {
    columna(c, pie, 'lava', 0.85, 2.5, 1.05, 0.55);
    brote(c, pie, paleta('lava'), { n: 9, alto: 2.1, radio: 0.95, ancho: 0.36, dura: 0.75 });
    astillas(c, pie.clone().setY(0.2), 0.75, paleta('tierra'), 14);
  },
  // ---------- Vendaval ----------
  sopla(c: Campo, blancos: T.Vector3[], nivel: Fuerza, vuelo: number, t: Terreno | null) {
    const { yo } = c, de = yo.mano, centro = blancos.reduce((s, b) => s.add(b), v3()).divideScalar(blancos.length), p = paleta(t);
    hojasDeViento(c, de, blancos, vuelo, 0.72 + 0.34 * nivel, p);
    // «Voltea las hojas»: el viento se las lleva.
    hojas(c, 5 * nivel, vuelo + 0.3, p, { radio: 0.7, sale: () => de, llega: () => centro });
    barrido(c, yo.raiz.position.clone(), nivel, 0.5, 1.1 + 0.3 * nivel, false, p[1]);
  },
  torbellino(c: Campo, centro: T.Vector3, dura: number, t: Terreno | null) {
    const p = paleta(t);
    cintas(c, () => centro, dura, p, { n: 8, radio: [0.6, 2.3], alto: 2.7, arco: 2.9, sube: 1, ancho: 0.42, giro: 6.4, crece: (s) => suave(0, 0.22, s), sale: 0.35 });
    cintas(c, () => centro, dura, p, { n: 5, radio: [2.0, 2.1], alto: 0.22, arco: 1.9, sube: 0, ancho: 0.34, giro: 5 });
    hojas(c, 12, dura, p, { radio: 1.9, tam: 1.05, sale: () => centro.clone().setY(0.2), llega: () => centro.clone().setY(3) });
  },
  /** Dos pinceladas dicen hacia dónde se lo lleva el viento. */
  arrastra(c: Campo, de: T.Vector3, a: T.Vector3, dura: number, t: Terreno) {
    const l = a.clone().sub(de).setY(0).normalize(), n = v3(-l.z, 0, l.x);
    for (const s of [-1, 1]) trazo(c.efectos, (k) => de.clone().lerp(a, k * 1.12).addScaledVector(n, 0.46 * s).setY(0.7 + 0.35 * s + 0.1 * Math.sin(k * 8)), dura, 0.32, 0.28, tinteDe(t));
    c.despues(dura, () => barrido(c, a, 1, 0.42, 1, false, paleta(t)[1]));
  },
  // ---------- Granizo ----------
  nubla(c: Campo, pie: T.Vector3, nivel: Fuerza, dura: number) { nubarron(c, pie.clone().setY(3.25 + 0.15 * nivel), 0.74 + 0.24 * nivel, dura, nivel > 1 ? [paleta('agua')[0], paleta('agua')[1].clone().multiplyScalar(0.55), paleta('agua')[2]] : paleta(null)); },
  /** Piedras de hielo en tanda. Con el segundo verso la última es enorme y pega en el segundo `golpe`. */
  graniza(c: Campo, pie: T.Vector3, nivel: Fuerza, golpe: number) {
    const n = nivel > 1 ? 20 : 12, azar = sembrar(31 + nivel), d = Array.from({ length: n }, (_, i) => ({ x: (azar() - 0.5) * 1.5, z: (azar() - 0.5) * 1.3, t: golpe * (i + azar() * 0.6) / n, k: 0.12 + 0.09 * azar(), g: azar() * 6 })), CAE = 0.2;
    tallas(c, 'roca', n, nivel > 1 ? 'escarcha' : 'vapor', golpe + CAE + 0.55, (o, i, s) => {
      const q = d[i], u = aVuelo(s) - q.t, k = limitar(u / CAE), bota = Math.max(0, u - CAE);
      o.position.set(pie.x + q.x * (1 + bota * 1.4), 3.2 - (3.2 - q.k) * k * k + Math.max(0, 2 * bota - 5.4 * bota * bota), pie.z + q.z * (1 + bota * 1.4));
      o.rotation.set(q.g + u * 9, q.g, u * 7); o.scale.setScalar(u < 0 ? 0 : q.k * suave(0.5, 0.3, bota));
    });
    d.forEach((q, i) => { if (i % 2) return; c.despues(q.t + CAE, () => { const en = v3(pie.x + q.x, 0.7 + 0.5 * (i % 3), pie.z + q.z * 0.5); chispa(c, en, nivel > 1 ? 'escarcha' : null, 0.34, 0.2); }); });
    for (let i = 0; i < n; i += 3) trazo(c.efectos, (k) => v3(pie.x + d[i].x, 3.2 - 3 * limitar((k * (golpe + CAE) - d[i].t) / CAE), pie.z + d[i].z), golpe + CAE, 0.11, 0.09, nivel > 1 ? 'escarcha' : 'vapor');
    if (nivel < 2) return;
    const cae = 0.24;
    tallas(c, 'roca', 1, 'escarcha', golpe, (o, _, s) => { const k = limitar((aVuelo(s) - golpe + cae) / cae); o.position.set(pie.x, 3.3 - 1.7 * k * k, pie.z); o.rotation.set(s * 2, s * 3, 0); o.scale.setScalar(0.66 * suave(0.1, golpe * 0.75, s)); });
    c.despues(golpe, () => { const en = alto(pie, 1.6); anicos(c, en, 'roca', 9, 0.2, 'escarcha', 2.6, 0.8); anicos(c, en, 'punta', 12, 0.24, 'escarcha', 3, 0.75); barrido(c, pie, 3, 0.6, 1.8, false, paleta('escarcha')[1]); });
  },
  // ---------- Crecida ----------
  embate(c: Campo, blancos: T.Vector3[], nivel: Fuerza, llega: number) {
    const de = c.yo.raiz.position.clone(), a = blancos.reduce((s, b) => s.add(b), v3()).divideScalar(blancos.length), p = nivel > 1 ? paleta('agua') : paleta(null), eje = a.clone().sub(de).normalize(), n = v3(-eje.z, 0, eje.x), sale = de.clone().addScaledVector(eje, 0.35);
    ola(c, sale, a.clone().addScaledVector(eje, 0.15), nivel > 1 ? { ancho: 3.5, alto: 2.25, llega, dura: llega + 0.62, p, espuma: paleta('tierra')[2] } : { ancho: 1.5, alto: 1.5, llega, dura: llega + 0.5, p });
    c.despues(llega, () => blancos.forEach((b) => brote(c, b, p, { n: 6 + 3 * nivel, alto: 1 + 0.45 * nivel, radio: 1, dura: 0.7 })));
    if (nivel < 2) return;
    // «Que la piedra parta el escudo»: la corriente trae rocas en la cresta.
    const azar = sembrar(9), d = Array.from({ length: 9 }, (_, i) => ({ l: (i / 8 - 0.5) * 2.9, y: 0.6 + 1.1 * azar(), k: 0.17 + 0.16 * azar(), g: azar() * 6, x: azar() * 0.5 }));
    tallas(c, 'roca', 9, 'tierra', llega + 0.65, (o, i, s) => { const q = d[i], k = limitar(aVuelo(s) / llega), b = Math.max(0, aVuelo(s) - llega); o.position.copy(sale).lerp(a, k * k * 0.5 + k * 0.5).addScaledVector(n, q.l * (0.4 + 0.6 * k) * (1 + b)).addScaledVector(eje, q.x * k + b * 1.6); o.position.y = Math.max(q.k * 0.5, q.y * Math.sin(k * 1.9) + 1.8 * b - 6 * b * b); o.rotation.set(q.g + s * 7, q.g, s * 5); o.scale.setScalar(q.k * suave(0, 0.12, s) * suave(0.65, 0.45, b)); });
  },
  /** La corriente nace detrás de ellos y regresa: se los trae. */
  resaca(c: Campo, centro: T.Vector3, hasta: T.Vector3, ms: Muneco[], dura: number) {
    const lejos = centro.clone().sub(hasta).setY(0).normalize(), p = paleta('agua');
    ola(c, centro.clone().addScaledVector(lejos, 1.6), hasta.clone().addScaledVector(lejos, 1), { ancho: 4.4, alto: 1.35, llega: dura, dura: dura + 0.4, p, espuma: paleta('aire')[2] });
    for (const m of ms) corriente(c, alto(m.raiz.position, 0.8), () => c.yo.mano, dura, p[1], paleta('aire')[1], { cintas: 3, copos: 14, grueso: 1.15 });
  },
  congela(c: Campo, pie: T.Vector3, dura: number) {
    grimorio.une(c, pie, 'escarcha', dura);
    c.despues(0.28, () => {
      const N = 8, p = d(N); chispa(c, alto(pie, 0.5), 'escarcha', 1.1);
      tallas(c, 'punta', N, 'escarcha', Math.max(0.6, dura - 0.3), (o, i, s) => { const q = p[i], k = suave(q.t, q.t + 0.12, aVuelo(s)); o.position.set(pie.x + q.x, -0.5 + 0.62 * k * q.k, pie.z + q.z); o.rotation.set(q.z * 0.55, i, -q.x * 0.55); o.scale.set(0.95 * q.k, 0.85 * q.k * k + 0.001, 0.95 * q.k).multiplyScalar(suave(0, 0.25, dura - 0.3 - s)); });
    });
    function d(n: number) { const azar = sembrar(5); return Array.from({ length: n }, (_, i) => { const a = (i + azar() * 0.6) / n * TAU; return { x: Math.cos(a) * 0.72, z: Math.sin(a) * 0.72, k: 0.7 + 0.5 * azar(), t: i * 0.02 }; }); }
  },
  // ---------- Fuego fatuo ----------
  /** Llamas que no vuelan derecho. Con el segundo verso son dos por enemigo: una amaga por enfrente y la otra le da por la espalda. */
  fatuos(c: Campo, blancos: T.Vector3[], nivel: Fuerza, vuelo: number, t: Terreno | null) {
    const de = c.yo.mano, p = paleta(t), porCada = nivel > 1 ? 2 : 1;
    blancos.forEach((b, i) => { for (let j = 0; j < porCada; j++) {
      const eje = b.clone().sub(de).setY(0).normalize(), n = v3(-eje.z, 0, eje.x), signo = (i + j) % 2 ? -1 : 1, f = i * 2.3 + j * 1.7, fin = alto(b, 1.15);
      const va = (k: number) => {
        const baila = Math.sin(Math.PI * k), q = de.clone().lerp(fin, k * k * (3 - 2 * k));
        q.addScaledVector(n, signo * (0.95 * baila * Math.cos(k * 5.4 + f * 0.4) + 0.22 * baila * Math.sin(k * 21 + f)));
        q.y += baila * (0.55 + 0.35 * Math.sin(k * 17 + f) + 0.35 * j);
        if (j && k > 0.55) { const g = (k - 0.55) / 0.45, a = g * Math.PI * 1.5 * signo; q.lerp(fin.clone().addScaledVector(eje, 1.25 * Math.sin(Math.abs(a)) * (1 - g * 0.6)).addScaledVector(n, 1.1 * Math.cos(a) * (1 - g) * signo), suave(0, 0.35, g)); }
        return q;
      };
      // Salen en fila, no en manojo: así se cuenta cada una.
      const tarda = Math.min(0.24, 0.045 * (i * porCada + j)), dura = vuelo - tarda;
      c.despues(tarda, () => {
        let ahora = 0;
        c.efectos.agregar(new T.Object3D(), dura, (k) => { ahora = k; });
        llamita(c, () => va(ahora), dura, p, 0.4 + 0.1 * nivel);
        pincel(c.efectos, () => va(ahora), dura * 0.98, 0.1 + 0.03 * nivel, 0.2, tinteDe(t));
      });
    } });
  },
  cepo(c: Campo, sigue: () => T.Vector3, dura: number) {
    const pie = sigue().clone(), p = paleta('lodo');
    zarcillos(c, sigue, dura, p);
    brote(c, pie, p, { n: 9, alto: 1.3, radio: 1, ancho: 0.4, dura: 0.7 });
    barrido(c, pie, 3, 0.36, 1.6, true, paleta('tierra')[1]);
  },
  // ---------- Página en blanco ----------
  /** La página se levanta frente a él, la tinta escribe sola y, si son dos signos, un lazo los ata. Al final se dobla. */
  escribe(c: Campo, escritos: Simple[], hacia: T.Vector3, nivel: Fuerza, dura: number) {
    const { yo } = c, eje = hacia.clone().sub(yo.raiz.position).setY(0).normalize(), tam = [0.72, 1.0, 1.42][nivel - 1], dobla = 0.12;
    pagina(c, dura + dobla, escritos, (m, s, va) => {
      const sube = suave(0, 0.3, s), k = limitar((s - dura) / dobla);
      m.position.copy(yo.raiz.position).addScaledVector(eje, 1.05 + 0.22 * nivel).setY(0.95 + 0.62 * sube + 0.12 * nivel); m.quaternion.copy(c.camara.quaternion); m.rotateZ(0.09 * Math.sin(s * 2) - 1.2 * k);
      m.scale.set(tam * sube * (1 - 0.85 * k) + 0.001, tam * sube * (1 - 0.4 * k) + 0.001, tam);
      va.escribe = suave(dura * 0.14, dura * 0.72, s); va.ata = escritos.length > 1 ? suave(dura * 0.70, dura * 0.94, s) : 0; va.brilla = suave(dura - 0.16, dura, s);
    });
  },
  vuela(c: Campo, en: T.Vector3, nivel: Fuerza, vuelo: number, t: Terreno | null) {
    const de = c.yo.mano.setY(1.45), p = paleta(t);
    dardo(c, de, en, vuelo, p, 0.6 + 0.3 * nivel);
    trazo(c.efectos, (k) => de.clone().lerp(en, k * k * 0.5 + k * 0.5), vuelo, 0.2 + 0.13 * nivel, 0.2, tinteDe(t));
    if (nivel > 2) for (const s of [0, Math.PI]) trazo(c.efectos, (k) => { const q = de.clone().lerp(en, k * k * 0.5 + k * 0.5), a = k * 13 + s; q.y += Math.sin(a) * 0.42; q.z += Math.cos(a) * 0.42; return q; }, vuelo, 0.2, 0.22, tinteDe(s ? (padres(t!)?.[0] ?? t) : (padres(t!)?.[1] ?? t)));
  },
  /** Al pegar, las letras se desprenden de la hoja. */
  deshoja(c: Campo, en: T.Vector3, nivel: Fuerza, t: Terreno | null) { hojas(c, 4 + 4 * nivel, 0.75, paleta(t), { radio: 1.1, tam: 0.85, sale: () => en, llega: () => en.clone().setY(2.5) }); },
  hojaViva(c: Campo, dura: number): Viva {
    let hoja!: Pagina, desde = -9, ahora = 0, usa = 9e9;
    const sitio = () => c.yo.raiz.position.clone().addScaledVector(lado(c), -0.98).setY(1.95);
    hoja = pagina(c, dura, [], (m, s, va) => {
      ahora = s; const u = s - desde, g = s - usa, nace = suave(0, 0.4, s) * suave(0, 0.3, dura - s), late = u > 0 ? 0.3 * Math.exp(-u * 5) : 0;
      m.position.copy(sitio()); m.position.y += 0.06 * Math.sin(s * 2.2); m.quaternion.copy(c.camara.quaternion); m.rotateZ(0.10 + 0.05 * Math.sin(s * 1.7)); m.scale.setScalar(0.62 * nace * (1 + late) + 0.001);
      va.escribe = suave(0, 0.35, u) * (g > 0 ? suave(0.3, 0, g) : 1); va.brilla = Math.max(late * 2.4, g > 0 ? suave(0.35, 0, g) : 0);
    }, true);
    hojas(c, 14, 0.7, paleta(null), { radio: 1, llega: sitio });
    barrido(c, c.yo.raiz.position.clone(), 2, 0.6, 1.3, false, paleta(null)[1]);
    return {
      sitio,
      absorbe(t) { hoja.signos = [t]; desde = ahora; usa = 9e9; chispa(c, sitio(), t, 0.85); c.efectos.alumbrar(sitio(), paleta(t)[1], 9, 0.5); },
      gasta() { usa = ahora; const t = hoja.signos[0]; if (t) corriente(c, sitio(), () => c.yo.libro, 0.34, paleta(t)[1], paleta(t)[2], { cintas: 3, copos: 14, grueso: 1.2 }); },
    };
  },
  // ---------- Tablilla de barro ----------
  /** Una en la mano, una cocida y grande, o una losa enorme que se forma en lo alto y se deshace en lodo al caer. */
  tablilla(c: Campo, en: T.Vector3, nivel: Fuerza, carga: number, vuelo: number) {
    const { yo } = c, tam = [0.3, 0.52, 1.55][nivel - 1], barro = nivel > 2 ? paleta('lodo') : BARRO, letra = nivel === 1 ? paleta(null) : nivel === 2 ? paleta('fuego') : paleta('agua'), arriba = v3(en.x, 3.5, en.z); let sale = v3();
    tablilla(c, carga + vuelo, barro, letra, (m, s, va) => {
      const nace = suave(carga * 0.12, carga * 0.6, s), k = limitar((s - carga) / vuelo);
      m.scale.setScalar(tam * nace + 0.001);
      if (nivel > 2) { va.borra = 1 - suave(carga * 0.3, carga * 0.7, s) + k; va.raja = k; m.position.copy(arriba).setY(arriba.y + 0.12 * Math.sin(s * 3) - (arriba.y - 1.5) * k * k); m.lookAt(c.camara.position); m.rotateX(-0.45 - 0.5 * k); m.rotateZ(0.16 * (1 - k)); return; }
      va.borra = 1 - suave(carga * 0.4, carga * 0.9, s);
      if (!k) { sale = yo.mano.clone(); sale.y += 0.18 + 0.12 * nivel; m.position.copy(sale); m.lookAt(c.camara.position); m.rotateY(0.4 * Math.sin(s * 3)); }
      else { m.position.copy(sale).lerp(en, k); m.position.y += (0.75 - 0.3 * nivel) * Math.sin(Math.PI * k); m.rotation.set(k * (nivel === 1 ? 11 : 7.5), 0.6, nivel === 1 ? k * 4 : 0.2); }
    });
    if (nivel > 2) { c.despues(carga * 0.12, () => cintas(c, () => v3(en.x, 2.6, en.z), carga * 0.88, paleta('lodo'), { n: 5, radio: [1.9, 1.2], alto: 1.5, arco: 2.2, sube: 0.7, ancho: 0.36, giro: 4, q: paleta('agua'), abre: (s) => 1.3 - 0.5 * suave(0, carga * 0.8, s) })); }
    else c.despues(carga, () => { let k = 0; const de = yo.mano.clone(); c.efectos.agregar(new T.Object3D(), vuelo, (q) => { k = Math.min(1, q + 0.07); }); pincel(c.efectos, () => de.clone().lerp(en, k).setY(de.y + (en.y - de.y) * k + (0.75 - 0.3 * nivel) * Math.sin(Math.PI * k)), vuelo, 0.18 + 0.14 * nivel, 0.2, nivel > 1 ? 'tierra' : tinteDe(null)); });
  },
  quiebra(c: Campo, en: T.Vector3, pie: T.Vector3, nivel: Fuerza) {
    anicos(c, en, 'roca', 5 + 4 * nivel, 0.11 + 0.055 * nivel, nivel > 2 ? 'lodo' : 'tierra', 1.7 + 0.45 * nivel, 0.6 + 0.12 * nivel);
    if (nivel > 1) barrido(c, pie, nivel, 0.55, 0.9 + 0.4 * nivel, false, paleta('tierra')[1]);
    if (nivel > 2) { chispa(c, en, 'agua', .95, .34); brote(c, pie, paleta('lodo'), { n: 11, alto: 2, radio: 1.35, ancho: 0.5, dura: 0.9 }); zarcillos(c, () => pie, 1.25, paleta('lodo'), { n: 5, alto: 1, ancho: 0.34 }); }
  },
  // ---------- Lengua de fuego ----------
  lame(c: Campo, m: Muneco, nivel: Fuerza, llega: number, dura: number, t: Terreno | null) {
    const { yo, efectos: e } = c, p = paleta(t), CABEZAS: Cabeza[][] = [[{ lado: 0.1, alza: 0.22, grueso: 0.2 }], [{ lado: 0.4, alza: 0.5, grueso: 0.46 }], [{ lado: -1.25, alza: 0.35, grueso: 0.46 }, { lado: 0.1, alza: 1.35, grueso: 0.62 }, { lado: 1.25, alza: 0.35, grueso: 0.46 }]];
    lenguas(c, () => yo.mano, () => m.raiz.position.clone().setY(1.2), CABEZAS[nivel - 1], llega, dura, p, 0.1 + 0.05 * nivel);
    if (nivel > 1) { e.arder(() => yo.mano.lerp(m.raiz.position, 0.5).setY(1.2), p[1], 6 * nivel, dura, 0.05, 0.3); cenizas(c, yo.raiz.position.clone(), nivel, 0.8, false, p[1]); }
  },
  // ---------- Rosa de los vientos ----------
  /** Se dibuja a sus pies. Las agujas giran y se detienen en los vientos elegidos; sin elegir, señala al enemigo. */
  marca(c: Campo, vientos: Simple[], nivel: Fuerza, detiene: number, dura: number, hacia: T.Vector3) {
    const pie = c.yo.raiz.position.clone(), d = hacia.clone().sub(pie), al = Math.atan2(-d.z, d.x), meta = [vientos[0] ? rumboDe(vientos[0]) : al, vientos[1] ? rumboDe(vientos[1]) : al + Math.PI];
    rosa(c, dura, vientos, (m, s, va) => {
      m.position.copy(pie).setY(0.07); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.setScalar(1.55 + 0.3 * nivel);
      const k = 1 - limitar(s / detiene), frena = Math.exp(-Math.max(0, s - detiene) * 9) * Math.sin(Math.max(0, s - detiene) * 32) * 0.22;
      va.agujas = [meta[0] + k * k * (9 + 4 * nivel) + frena, meta[1] - k * k * (9 + 4 * nivel) - frena]; va.elige = suave(detiene - 0.06, detiene + 0.08, s);
    });
    c.despues(detiene, () => (vientos.length ? vientos : [null]).forEach((v, i) => { const g = meta[i], r = 0.53 * (1.55 + 0.3 * nivel); chispa(c, v ? pie.clone().add(v3(Math.cos(g) * r, 0.1, -Math.sin(g) * r)) : alto(pie, 0.2), v, 0.75); }));
  },
  /** La aguja se desprende y vuela. Cada viento elegido lleva la suya. */
  aguja(c: Campo, blancos: T.Vector3[], vientos: Simple[], vuelo: number) {
    const de = c.yo.mano, van: (Simple | null)[] = vientos.length ? vientos : [null];
    blancos.forEach((b, j) => van.forEach((v, i) => {
      const s = van.length > 1 ? (i ? -1 : 1) : 0, eje = b.clone().sub(de).setY(0).normalize(), n = v3(-eje.z, 0, eje.x), va = (k: number) => de.clone().lerp(b, k * k * 0.5 + k * 0.5).addScaledVector(n, s * 0.7 * Math.sin(Math.PI * k)).setY(de.y + (b.y - de.y) * k + 0.2 * Math.sin(Math.PI * k));
      if (!s) dardo(c, de, b, vuelo, paleta(v), 0.78, 'aguja', 0.2);
      trazo(c.efectos, va, vuelo, 0.34, 0.2, tinteDe(v)); if (s) dardo(c, de, b, vuelo, paleta(v), 0.62 + 0.12 * j, 'aguja', 0.2 + 0.3 * i);
    }));
  },
  brujula(c: Campo, dura: number): Brujula {
    let gira = 0, meta = 0, antes = 0, elige = 0, late = -9;
    const sitio = () => c.yo.raiz.position.clone().addScaledVector(lado(c), -1).setY(2.0), vientos: Simple[] = ['aire', 'fuego', 'tierra', 'agua'];
    rosa(c, dura, vientos, (m, s, va) => {
      const dt = s - antes; antes = s; gira += (meta - gira) * (1 - Math.exp(-dt * 11)); if (elige < 0.5) meta += dt * 0.9;
      m.position.copy(sitio()); m.position.y += 0.05 * Math.sin(s * 2.1); m.quaternion.copy(c.camara.quaternion); m.scale.setScalar(0.52 * (1 + 0.35 * Math.exp(-Math.max(0, s - late) * 6) * Number(late > 0)));
      va.agujas = [gira, gira]; va.elige = 0.75;
    });
    hojas(c, 14, 0.7, paleta(null), { radio: 1, llega: sitio });
    barrido(c, c.yo.raiz.position.clone(), 2, 0.6, 1.3, false, paleta(null)[1]);
    return {
      senala(en, t, vuelo) {
        const de = sitio(), a = de.clone().project(c.camara), b = en.clone().project(c.camara); meta = Math.atan2((b.y - a.y) / c.camara.aspect, b.x - a.x) + Math.round(gira / TAU + 1) * TAU; elige = 1;
        c.despues(0.32, () => { late = antes; const p = de.clone(); chispa(c, p, t, 0.8); dardo(c, p, alto(en, 0.1), vuelo, paleta(t), 0.8, 'aguja', 1.4); trazo(c.efectos, (k) => p.clone().lerp(en, k * k * 0.5 + k * 0.5).setY(p.y * (1 - k) + 1.4 * Math.sin(Math.PI * (k * k * 0.5 + k * 0.5))), vuelo, 0.34, 0.24, t); });
        c.despues(0.32 + vuelo + 0.3, () => { elige = 0; });
      },
    };
  },
  // ---------- caminos recitados ----------
  /** Lo que lo acompaña mientras corre: pasos de tinta, el viento que lo carga, un pergamino, una ola o lodo. */
  viaja(c: Campo, cual: 'tablilla' | 'lengua', nivel: Fuerza, ruta: T.Vector3[], dura: number) {
    const { yo } = c, sigue = () => yo.raiz.position;
    if (cual === 'lengua' && nivel === 1) { let k = 0; c.efectos.agregar(new T.Object3D(), dura, (q) => { k = q; }); senda(c, ruta, dura + 0.6, paleta(null), () => k); return; }
    if (cual === 'tablilla' && nivel === 2) { cintas(c, sigue, dura + 0.2, paleta('aire'), { n: 6, radio: [1.0, 0.45], alto: 1.5, arco: 2.4, sube: 0.7, ancho: 0.3, giro: 8 }); hojas(c, 9, dura, paleta('aire'), { radio: 0.9, sale: () => sigue().clone().setY(0.3), llega: () => yo.libro }); }
    if (cual === 'tablilla' && nivel === 3) { cintas(c, sigue, dura + 0.2, paleta('incendio'), { n: 7, radio: [0.7, 0.95], alto: 0.9, arco: 1.8, sube: 0.45, ancho: 0.5, giro: 7 }); pincel(c.efectos, () => sigue().clone().setY(0.75), dura, 0.5, 0.32, 'incendio'); c.efectos.arder(() => sigue().clone().setY(1), paleta('fuego')[1], 12, dura); }
    if (cual === 'lengua' && nivel === 2) cintas(c, sigue, dura + 0.15, paleta('agua'), { n: 5, radio: [0.85, 1.05], alto: 0.3, arco: 2, sube: 0.2, ancho: 0.42, giro: 7 });
    if (cual === 'lengua' && nivel === 3) {
      // El reflejo del libro separa al corredor del barro en el plano largo.
      c.efectos.arder(() => sigue().clone().setY(1.15), paleta('agua')[2], 6, dura);
      pincel(c.efectos, () => sigue().clone().setY(0.35), dura, 0.9, 0.45, 'lodo');
    }
  },
  /** Un paso de esa carrera, de una casilla a la siguiente. */
  zancada(c: Campo, cual: 'tablilla' | 'lengua', nivel: Fuerza, de: T.Vector3, a: T.Vector3, cada: number) {
    if (cual === 'tablilla') { if (nivel === 1) { barrido(c, a, 1, 0.42, 0.95, false, paleta(null)[1]); chispa(c, a.clone().setY(0.1), null, 0.5, 0.26); } return; }
    if (nivel === 2) ola(c, de, a, { ancho: 1.7, alto: 0.72, llega: cada, dura: cada + 0.36, p: paleta('agua') });
    if (nivel === 3) { const l = a.clone().sub(de).normalize(); ola(c, de.clone().addScaledVector(l, -0.9), a.clone().addScaledVector(l, -0.75), { ancho: 1.9, alto: 1.05, llega: cada, dura: cada + 0.5, p: paleta('lodo') }); }
  },
};
export type Grimorio = typeof grimorio;
