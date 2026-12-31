import * as THREE from 'three';
import { lugar, parejo, type Actor, type Campo } from './campo.ts';
import { HUESO } from './efectos.ts';
import { esquirlas } from './estelas.ts';
import { ADELANTE } from './habilidades.ts';

/** Lo que El Surcador sabe hacer en el patio. Son movimientos: todavía no tiene reglas, así que nada dice cuánto daña. */
export const GESTOS = { reposo: 'Al acecho', caminar: 'Caminar', rastrear: 'Rastrear', golpe: 'Cornada' };
export type Gesto = keyof typeof GESTOS;

// Los segundos y el paso son los de arte3d/habilidades_surcador.py.
const PASO = .80 / 1.16; // metros por segundo al caminar
const ROJO = new THREE.Color('#e8563e'), LODO = new THREE.Color('#4a4148');
const COLMILLO = [1, -1].map((s) => new THREE.Vector3(.262 * s, .004, 1.41)); // la punta de cada uno

/** El corte de un surco: tierra levantada en las orillas y tinta en el fondo. Ancho en metros, color y qué tanto tapa. */
const CORTE = [[-.095, '#6f6670', 0], [-.055, '#8d838a', .55], [-.03, '#16121e', .9], [.03, '#16121e', .9], [.055, '#8d838a', .55], [.095, '#6f6670', 0]] as const;
/** Lo que sus colmillos le abren al suelo mientras los arrastra. Se queda `queda` segundos: es lo que los viajeros toman por un carruaje. */
function surcos(c: Campo, desde: number, dura: number, queda: number): void {
  c.en(desde, () => { for (const punta of COLMILLO) surco(c, punta, dura, queda); });
}
function surco(c: Campo, punta: THREE.Vector3, dura: number, queda: number): void {
  const N = CORTE.length, MAX = Math.ceil(dura * 60) + 2, g = new THREE.BufferGeometry(), indices: number[] = [];
  const lugares = new THREE.BufferAttribute(new Float32Array(MAX * N * 3), 3), tonos = new THREE.BufferAttribute(new Float32Array(MAX * N * 4), 4);
  for (let i = 0; i < MAX * N; i++) { const [, tono, tapa] = CORTE[i % N], { r, g: v, b } = new THREE.Color(tono); tonos.setXYZW(i, r, v, b, tapa); }
  for (let i = 0; i < MAX - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j; indices.push(a, a + 1, a + N, a + 1, a + N + 1, a + N); }
  g.setAttribute('position', lugares); g.setAttribute('color', tonos); g.setIndex(indices); g.setDrawRange(0, 0);
  const malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  malla.frustumCulled = false;
  let hechos = 0, antes: THREE.Vector3 | null = null;
  c.efectos.agregar(malla, dura + queda, (_, s) => {
    malla.material.opacity = Math.min(1, (dura + queda - s) / .8);
    if (s > dura || hechos >= MAX) return;
    const p = c.yo.heroe.punto('cabeza', punta), va = antes ? p.clone().sub(antes).setY(0) : null;
    if (p.y > .09 || (va && va.length() < .04)) return;
    antes = p; if (!va) return;
    const lado = va.normalize().cross(new THREE.Vector3(0, 1, 0)), ancho = (.8 + .4 * Math.random()) * Math.min(1, .3 + hechos * .2);
    CORTE.forEach(([x], j) => { const q = p.clone().addScaledVector(lado, x * ancho); lugares.setXYZ(hechos * N + j, q.x, .036, q.z); });
    hechos++; lugares.needsUpdate = true; g.setDrawRange(0, Math.max(0, hechos - 1) * (N - 1) * 6);
    if (hechos % 3 === 0) c.efectos.soltar({ n: 1, en: p.setY(.05), color: LODO, tam: .06, rapidez: [.4, 1.1], dura: [.25, .5], cae: 5, tapa: .6 });
  });
}
/** Un paso de alguien, como lo siente él: un temblor que corre por el suelo. */
const pisada = (c: Campo, o: Actor, radio: number) => c.efectos.onda(o.raiz.position.clone(), radio, .8, HUESO, .4);

export const SURCADOR: Record<Gesto, (c: Campo) => number> = {
  reposo(c) { c.situar({ lejos: 1.25, mira: .2, alto: .8 }); return 5; },
  caminar(c) {
    const { yo } = c, dura = 4 / PASO;
    c.situar({ yo: [-1, 0], lejos: 1.45, mira: 1.2, alto: .8 });
    yo.heroe.hacer('caminar', 'caminar'); c.mueve(yo.raiz, lugar(1, 0), 0, dura, parejo); c.en(dura, () => yo.heroe.reposar());
    surcos(c, .35, dura - .35, 3);
    return dura + 3;
  },
  rastrear(c) {
    c.situar({ aliados: [[], [], [3, 1]], lejos: 1.6, mira: 2, alto: .8 });
    const [, , o] = c.aliados;
    c.yo.heroe.hacer('rastrear');
    c.en(1.15, () => o.heroe.hacer('caminar', 'caminar')); c.mueve(o.raiz, lugar(2, 1), 1.15, 1.45, parejo); c.en(2.6, () => o.heroe.reposar()); // al sentirse descubierto, se queda quieto
    for (const [t, radio] of [[1.45, 1.6], [1.95, 2.4], [2.4, 4.6]]) c.en(t, () => pisada(c, o, radio));
    c.en(2.62, () => c.temblar(.012));
    return 5;
  },
  golpe(c) {
    const { yo, efectos } = c, [, , o] = c.aliados;
    c.situar({ aliados: [[], [], [1, 0]], lejos: 1.45, mira: .9, alto: .85 });
    yo.heroe.hacer('golpe'); c.estocada(.2, .66, .92, 1.3, 2.1);
    surcos(c, .2, .62, 1.6);
    c.en(.8, () => { const p = yo.mano.setY(.06); efectos.polvo(p, 16, .4); efectos.soltar({ n: 22, en: p, hacia: new THREE.Vector3(.5, 1, 0), abre: .6, rapidez: [2, 5], color: LODO, tam: .08, dura: [.4, .8], cae: 9, tapa: .6 }); });
    c.en(.92, () => {
      const p = yo.mano;
      efectos.estallido(p, ROJO, .34); esquirlas(efectos, p, ROJO, .9); efectos.alumbrar(p, ROJO, 1.6, .25); c.temblar(.028); c.detenerse(.05);
    });
    c.mueve(o.raiz, o.raiz.position.clone().addScaledVector(ADELANTE, .7), .92, .5, parejo);
    c.tramo(.92, .5, (k) => { o.raiz.position.y = .55 * 4 * k * (1 - k); o.raiz.rotation.z = -.5 * Math.sin(Math.PI * Math.sqrt(k)); });
    c.en(1.43, () => { o.raiz.position.y = 0; efectos.polvo(o.raiz.position.clone(), 14); });
    return 2.8;
  },
};
