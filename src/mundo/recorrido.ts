import * as THREE from 'three';
import guion from '../datos/escenas/presentacion.json';
import type { Pieza } from '../musica.ts';
import { encuadrar, type Encuadre } from './encuadre.ts';
import { mezcla } from './ruido.ts';

/** Un texto del narrador y lo que se ve mientras lo dice. Con dos tomas, `corte` es en qué parte del texto se cambia. `pausa` son los segundos de silencio al final. `tope` es cuánto se puede alejar la cámara en una pantalla angosta. Con `despeja`, nadie se atraviesa a menos de esos metros. */
export type Parada = { texto: string; tomas: { de: Encuadre; a: Encuadre; tope?: number }[]; corte?: number; pausa?: number; despeja?: number; musica?: Pieza };
export const paradas = guion.momentos as Parada[];
const COLA = 0.8; // la cámara sigue un poco más que la voz, para no frenar antes del corte

/** La presentación: la cámara recorre el pueblo mientras el narrador cuenta dónde estamos. */
export class Recorrido {
  /** La cámara es del recorrido. Sigue así hasta que la página cambia o se vuelve a la pantalla inicial. */
  activo = false;
  /** Pasa sola a la siguiente parada. */
  sola = true;
  tarda: (p: Parada) => number = () => 4;
  /** Avisa en cada parada y, al terminar, con `null`. */
  alCambiar: (p: Parada | null) => void = () => {};
  private i = 0;
  private t = 0;
  private fin = false;
  constructor(private camara: THREE.PerspectiveCamera, private quieto: { matches: boolean }) {}

  /** A cuántos metros de la cámara no puede haber nadie. */
  get despeja(): number | undefined { return this.activo ? paradas[this.i]?.despeja : undefined; }
  empezar(): void { this.activo = true; this.fin = false; this.i = -1; this.seguir(); }
  seguir(): void {
    if (this.fin) return;
    if (this.i + 1 >= paradas.length) { this.terminar(); return; }
    this.t = 0; this.alCambiar(paradas[++this.i]);
  }
  /** Termina, y la última toma se queda mientras la pantalla se oscurece. */
  terminar(): void { if (this.fin) return; this.fin = true; this.alCambiar(null); }
  /** Devuelve la cámara. */
  parar(): void { if (this.activo) { this.activo = false; this.fin = true; this.camara.clearViewOffset(); } }

  actualizar(dt: number, mira: THREE.Vector3): void {
    if (!this.activo) return;
    this.t += dt; const p = paradas[this.i], dura = this.tarda(p);
    if (this.sola && !this.fin && this.t > dura) { this.seguir(); if (!this.fin) { this.actualizar(0, mira); return; } }
    const corte = p.tomas.length > 1 ? dura * (p.corte ?? 0.5) : dura, segunda = this.t > corte && p.tomas.length > 1, { de, a, tope = 1.35 } = p.tomas[segunda ? 1 : 0];
    const k = this.quieto.matches ? 1 : Math.min(1, segunda ? (this.t - corte) / (dura - corte + COLA) : this.t / (corte + (p.tomas.length > 1 ? 0 : COLA)));
    const toma: Encuadre = { mira: de.mira.map((v, j) => mezcla(v, a.mira[j], k)), giro: mezcla(de.giro, a.giro, k), alza: mezcla(de.alza, a.alza, k), lejos: mezcla(de.lejos, a.lejos, k) };
    encuadrar(this.camara, toma, this.t, true, 0, tope); mira.set(...(toma.mira as [number, number, number]));
  }
}
