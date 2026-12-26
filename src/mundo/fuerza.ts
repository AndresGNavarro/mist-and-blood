import * as THREE from 'three';
import type { Accion } from '../reglas/acciones.ts';
import type { Campo, Voz } from './campo.ts';
import { AGUA, ASCUA, BRASA, HUMO } from './efectos.ts';
import { espiral, esquirlas } from './estelas.ts';
import { invocar, sello } from './sellos.ts';

// La voz controla la duración, el alcance visual de la filigrana y el peso del impacto.
const PRISA = 0.8, CARGA = 0.5; // los mismos que en arte3d/posturas.py
const NOMBRES = ['Débil', 'Normal', 'Potente'], APAGADO = new THREE.Color('#7a746f');
const ARRIBA = new THREE.Vector3(0, 1, 0);

/** Elige según la fuerza de la voz. */
export const segun = <T>(voz: Voz, debil: T, normal: T, potente: T): T => [debil, normal, potente][voz - 1];
/** El color de un hechizo: sin fuerza se ve apagado. */
export const tono = (voz: Voz, color: THREE.Color): THREE.Color => (voz === 1 ? color.clone().lerp(APAGADO, 0.5) : color);
/** Las motas, que brillan: con los colores del hechizo ya subidos se irían a rosa. */
const mota = (voz: Voz, color: THREE.Color) => (color === BRASA ? ASCUA : color).clone().multiplyScalar(color === AGUA ? 1.1 : 1.2).lerp(APAGADO, voz === 1 ? 0.45 : 0);

/** Quien prueba recita: hace el gesto de esa fuerza, junta motas en `mano` y suelta la palabra en el segundo `suelta`. Con voz potente, antes se queda cargando desde `pausa`: tiembla, la luz baja y el suelo se recoge hacia él.
 * Los segundos son los de la voz normal; devuelve cómo pasarlos a los de esta. */
export function recitar(c: Campo, nombre: string, voz: Voz, accion: Accion, { desde, pausa, suelta, color, mano = () => c.yo.mano }: { desde: number; pausa: number; suelta: number; color: THREE.Color; mano?: () => THREE.Vector3 }): (s: number) => number {
  const { yo, efectos } = c, cuando = (s: number) => segun(voz, s * PRISA, s, s > pausa ? s + CARGA : s), sale = cuando(suelta), pies = () => yo.raiz.position.clone();
  const forma = accion.forma, inicio = cuando(desde) * .5, carga = sale - inicio, tinte = tono(voz, color);
  if (forma !== 'tir' && forma !== 'oma' && forma !== 'vanu') throw new Error('Forma desconocida en ' + nombre);
  const tam = (forma === 'vanu' ? 2.66 : forma === 'oma' ? 1.89 : 1.78) * segun(voz, .72, 1, 1.17);
  yo.heroe.hacer(nombre + segun(voz, '_debil', '', '_potente'));
  c.en(0.02, () => efectos.voz(() => pies().setY(2.47), voz, c.camara, sale + .1));
  c.en(inicio, () => {
    invocar(efectos, pies(), mano, forma, tinte, tam, carga, voz);
    sello(efectos, pies(), forma, yo.marca, tinte, tam, carga, { fuerza: segun(voz, .65, 1.18, 2), dura: segun(voz, .45, .8, 1.03) });
    espiral(efectos, pies(), tinte, carga, tam * .84, .24, 1.18, voz, forma === 'vanu' ? -1.05 : .76, .05 + voz * .038);
  });
  if (forma === 'tir' && voz > 1) c.en(sale - .32, () => {
    const arriba = nombre === 'lluvia', normal = new THREE.Vector3(1, arriba ? 1.22 : 0, 0).normalize();
    const p = pies().setY(arriba ? 1.58 : 1.28).addScaledVector(normal, 1.42);
    sello(efectos, p, forma, yo.marca, tinte, .33 * voz, .32, { normal, dura: arriba ? 1 : .53, fuerza: 1.22 });
  });
  const radio = segun(voz, 0.4, 0.8, 1.7), brillo = mota(voz, color);
  c.emitir(cuando(desde), sale - cuando(desde) - 0.1, () => { if (voz > 1 || Math.random() < 0.35) efectos.soltar({ n: segun(voz, 1, 2, 5), en: () => mano().add(new THREE.Vector3().randomDirection().multiplyScalar(radio)), color: brillo, tam: segun(voz, 0.035, 0.045, 0.06), dura: [0.3, 0.5], cae: 0, a: mano }); });
  if (voz === 3) {
    c.tension(pausa, CARGA + suelta - pausa);
    c.emitir(pausa, CARGA, () => efectos.soltar({ n: 3, en: () => pies().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.05, (Math.random() - 0.5) * 2.4)), hacia: ARRIBA, abre: 0.05, rapidez: [1.2, 3], color: brillo, tam: 0.05, dura: [0.4, 0.8], cae: -1 }));
  }
  c.en(sale, () => {
    const p = mano(); c.decir(NOMBRES[voz - 1], yo.raiz, 2.35, `voz-${voz}`);
    if (voz === 1) return efectos.soltar({ n: 4, en: p, hacia: ARRIBA, abre: 0.6, rapidez: [0.3, 0.8], color: HUMO.clone().multiplyScalar(2.2), tam: 0.12, dura: [0.5, 0.9], cae: -0.3, tapa: 0.8 }); // se le va en humo
    efectos.estallido(p, color, segun(voz, 0, 0.5, 1.05), segun(voz, 0, 0.26, 0.36)); efectos.alumbrar(p, color, segun(voz, 0, 7, 20), segun(voz, 0, 0.6, 1));
    if (voz === 3) { c.destello(); c.temblar(0.05); esquirlas(efectos, p, tinte, .96); efectos.polvo(pies(), 9, 0.7); }
  });
  return cuando;
}

/** Un golpe seco seguido por esquirlas y una onda baja. Con voz potente se detiene un instante. */
export function impacto(c: Campo, en: THREE.Vector3, voz: Voz, color: THREE.Color): void {
  const { efectos } = c, piso = en.clone().setY(0);
  efectos.estallido(en, tono(voz, color), segun(voz, 0.32, 0.8, 1.5), segun(voz, 0.18, 0.26, 0.4));
  esquirlas(efectos, en, tono(voz, color), segun(voz, .68, 1.65, 2.45), 6 + voz * 4);
  efectos.onda(piso, segun(voz, .82, 1.52, 2.2), .58, tono(voz, color));
  efectos.soltar({ n: segun(voz, 5, 25, 56), en, hacia: ARRIBA, abre: 1.1, rapidez: segun(voz, [0.5, 1.4], [1.4, 4], [2.5, 7]), color: mota(voz, color), tam: segun(voz, 0.035, 0.05, 0.07), dura: segun(voz, [0.2, 0.4], [0.3, 0.7], [0.5, 1.1]), cae: 7 });
  if (voz > 1) { efectos.alumbrar(en, color, segun(voz, 0, 8, 22), segun(voz, 0, 0.5, 0.9)); c.temblar(segun(voz, 0, 0.03, 0.11)); }
  if (voz === 3) { efectos.polvo(piso, 14, 0.9); c.detenerse(0.075); }
}
/** El daño, en letras del tamaño de la voz. */
export const danio = (c: Campo, o: THREE.Object3D, voz: Voz, puntos: number): void => c.decir(`−${puntos}`, o, 2.05, `golpe-${voz}`);
