import type * as THREE from 'three';
import type { Campo } from '../campo.ts';
import type { Muneco } from '../muneco.ts';

export type Elemento = 'fuego' | 'tierra' | 'lava';
/** El corazón que late mientras la carta sigue en juego. */
export type Corazon = { cura(): void; hiere(uso: number): void; fin(): void };

/** Un pool de efectos: cómo se ve cada elemento al lanzarlo, al golpear y al quedarse en la casilla.
 * Las cartas ponen los tiempos y las reglas; el pool, solo el dibujo. */
export interface Pool {
  readonly nombre: string;
  readonly idea: string;
  /** Segundos entre el golpe al suelo y el daño en área. */
  readonly tardaArea: number;
  /** Cuánto se acerca la cámara al lanzar, respecto a lo normal. Menos de 1 deja más aire arriba. */
  readonly encuadre?: number;
  /** Mientras recita, la ceniza se junta durante `dura` segundos. */
  conjura(c: Campo, nivel: number, dura: number): void;
  /** El golpe al suelo. */
  brota(c: Campo, nivel: number): void;
  /** El elemento que deja al caminar: brota bajo sus pies en cada casilla que pisa. */
  rastro(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number): void;
  escudo(c: Campo, piezas: number, dura: number): void;
  area(c: Campo, pie: THREE.Vector3, celdas: THREE.Vector3[]): void;
  /** Un elemento cae en la casilla y se queda ahí. */
  terreno(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number): void;
  /** Carga la maza antes de lanzar. */
  carga(c: Campo, furia: number, dura: number): void;
  lanza(c: Campo, blanco: THREE.Vector3, vuelo: number, furia: number): void;
  impacto(c: Campo, pie: THREE.Vector3, en: THREE.Vector3, furia: number): void;
  /** Un enemigo cae y su ceniza va al pecho del Baluarte en `dura` segundos. */
  baja(c: Campo, m: Muneco, dura: number): void;
  corazon(c: Campo, dura: number): Corazon;
}
