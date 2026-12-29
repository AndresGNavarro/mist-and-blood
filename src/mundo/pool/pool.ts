import type * as THREE from 'three';
import type { Campo } from '../campo.ts';
import type { Muneco } from '../muneco.ts';

export type Elemento = 'fuego' | 'tierra' | 'lava';
/** El corazón que late mientras la carta sigue en juego. */
export type Corazon = { cura(): void; hiere(uso: number): void; fin(): void };

/** La grieta de *Temblor*: `sacude` en cada réplica, `sube` por cada punto de Furia y `fin` al levantarse. */
export type Grieta = { sacude(i: number, furia: number): void; sube(): void; fin(): void };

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
  /** Una grieta une su casilla con la de un enemigo. Cada réplica la abre para los dos. */
  grieta(c: Campo, a: THREE.Vector3, dura: number): Grieta;
  /** El suelo salta en las casillas vecinas. `sube` dice a qué altura va cada una, para mover a quien esté encima. */
  tiembla(c: Campo, celdas: THREE.Vector3[], nivel: number, sube: (i: number, alto: number) => void): void;
  /** Gana Ventaja. */
  ventaja(c: Campo): void;
  /** La boca del cráter se abre alrededor de él. */
  boca(c: Campo, nivel: number, dura: number): void;
  /** Un bocado: los colmillos se cierran sobre un enemigo. */
  muerde(c: Campo, pie: THREE.Vector3, elemento: Elemento, nivel: number): void;
  /** La vida llega a su pecho en `dura` segundos: desde los enemigos mordidos o, si no hay, desde el suelo. */
  cura(c: Campo, de: THREE.Vector3[], nivel: number, dura: number): void;
  /** Engancha a un enemigo en `llega` segundos y lo sujeta mientras lo arrastra por `camino`. */
  traga(c: Campo, m: Muneco, camino: THREE.Vector3[], llega: number, dura: number): void;
}
