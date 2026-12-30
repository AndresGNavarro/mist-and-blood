import * as THREE from 'three';
import guion from '../datos/escenas/presentacion.json';
import type { Ambiente, Pieza } from '../musica.ts';
import { encuadrar, type Encuadre } from './encuadre.ts';
import { LUGAR } from './paraje.ts';
import { enParaje, type Puesta } from './puestas.ts';
import { mezcla, ruido, suave } from './ruido.ts';

/** Lo que se ve de un corte a otro: la cámara va de `de` a `a`. `puesta` es lo que ocurre enfrente. `tope` es cuánto se puede alejar la cámara en una pantalla angosta. Con `pareja`, avanza sin arrancar ni frenar, para acompañar a quien camina. */
export type Toma = { de: Encuadre; a: Encuadre; tope?: number; puesta?: Puesta; pareja?: boolean };
/** Un texto del narrador y lo que se ve mientras lo dice. `corte` es en qué parte del texto se cambia de toma; con más de dos tomas, es una lista. `pausa` son los segundos de silencio al final. Con `despeja`, nadie se atraviesa a menos de esos metros. */
export type Parada = { texto: string; tomas: Toma[]; corte?: number | number[]; pausa?: number; despeja?: number; musica?: Pieza; ambiente?: Ambiente };
export const paradas = guion.momentos as Parada[];
const COLA = 0.8; // la cámara sigue un poco más que la voz, para no frenar antes del corte
const PULSO = 0.55; // grados que se mueve la cámara, como si alguien la llevara en las manos

/** En qué parte del texto empieza cada toma. */
export const cortes = ({ tomas, corte = 0.5 }: Parada): number[] => (tomas.length > 1 ? [0, ...[corte].flat()] : [0]);

/** La presentación: el narrador cuenta dónde estamos mientras la cámara recorre la niebla y el pueblo. */
export class Recorrido {
  /** La cámara es del recorrido. Sigue así hasta que la página cambia o se vuelve a la pantalla inicial. */
  activo = false;
  /** Pasa sola a la siguiente parada. */
  sola = true;
  /** Lo que ocurre en la toma de ahora, en qué segundo va y si acaba de empezar. */
  puesta?: Puesta;
  segundo = 0;
  /** Los segundos que lleva la toma, también cuando la imagen se queda quieta. */
  lleva = 0;
  corta = false;
  tarda: (p: Parada) => number = () => 4;
  /** Avisa en cada parada y, al terminar, con `null`. */
  alCambiar: (p: Parada | null) => void = () => {};
  private i = 0;
  private j = -1; // la toma, dentro de la parada
  private t = 0;
  private fin = false;
  constructor(private camara: THREE.PerspectiveCamera, private quieto: { matches: boolean }) {}

  /** A cuántos metros de la cámara no puede haber nadie. */
  get despeja(): number | undefined { return this.activo ? paradas[this.i]?.despeja : undefined; }
  empezar(): void { this.activo = true; this.fin = false; this.i = -1; this.seguir(); }
  seguir(): void {
    if (this.fin) return;
    if (this.i + 1 >= paradas.length) { this.terminar(); return; }
    this.t = 0; this.j = -1; this.alCambiar(paradas[++this.i]);
  }
  /** Termina, y la última toma se queda mientras la pantalla se oscurece. */
  terminar(): void { if (this.fin) return; this.fin = true; this.alCambiar(null); }
  /** Devuelve la cámara. */
  parar(): void { if (this.activo) { this.activo = false; this.fin = true; this.puesta = undefined; this.camara.clearViewOffset(); } }

  actualizar(dt: number, mira: THREE.Vector3): void {
    this.corta = false; if (!this.activo) return;
    this.t += dt; const p = paradas[this.i], dura = this.tarda(p);
    if (this.sola && !this.fin && this.t > dura) { this.seguir(); if (!this.fin) { this.actualizar(0, mira); return; } }
    const inicios = cortes(p).map((c) => c * dura), j = inicios.findLastIndex((c) => this.t >= c), ultima = j === inicios.length - 1, { de, a, tope = 1.35, puesta, pareja } = p.tomas[j];
    this.corta = j !== this.j; this.j = j; this.puesta = puesta; this.lleva = this.t - inicios[j]; this.segundo = this.quieto.matches ? 1.9 : this.lleva;
    const lineal = Math.min(1, (this.t - inicios[j]) / (ultima ? dura + COLA - inicios[j] : inicios[j + 1] - inicios[j])), k = this.quieto.matches ? 1 : pareja ? lineal : mezcla(lineal, suave(0, 1, lineal), 0.6);
    const pulso = (n: number) => (this.quieto.matches ? 0 : PULSO * (ruido(this.t * 0.42 + this.i * 7 + j * 3, n) - 0.5)), lugar = enParaje(puesta) ? LUGAR.toArray() : [0, 0, 0];
    const toma: Encuadre = { mira: de.mira.map((v, n) => mezcla(v, a.mira[n], k) + lugar[n]), giro: mezcla(de.giro, a.giro, k) + pulso(1), alza: mezcla(de.alza, a.alza, k) + pulso(9) * 0.7, lejos: mezcla(de.lejos, a.lejos, k) };
    encuadrar(this.camara, toma, this.t, true, 0, tope); mira.set(...(toma.mira as [number, number, number]));
  }
}
