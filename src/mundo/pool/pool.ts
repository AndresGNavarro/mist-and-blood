import type * as THREE from 'three';
import type { Campo } from '../campo.ts';
import type { Terreno } from '../../reglas/losetas.ts';
import type { Muneco } from '../muneco.ts';

/** Lo que puede haber en una casilla: un elemento o un compuesto. */
export type Elemento = Terreno;
/** El corazón que late mientras la carta sigue en juego. */
export type Corazon = { cura(): void; hiere(uso: number): void; fin(): void };

/** La grieta de *Temblor*: `sacude` en cada réplica, `sube` por cada punto de Furia y `fin` al levantarse. */
export type Grieta = { sacude(i: number, furia: number): void; sube(): void; fin(): void };

/** Los estados que se anuncian con una medalla junto a quien los tiene. */
export type Insignia = 'herido' | 'inmovil' | 'desventaja' | 'sincura' | 'represalia';
/** Una persistente en la mesa. Cada uno de sus tres usos gasta una pieza, que vuela hacia `a` si es un golpe. */
export type Testigo = { usa(i: number, a?: THREE.Vector3): void; fin(): void };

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
  /** El golpe abarca todas las vecinas. Solo se dibuja lava nueva fuera del rastro. */
  area(c: Campo, pie: THREE.Vector3, celdas: THREE.Vector3[], lavaAdicional: THREE.Vector3[], dura: number): void;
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
  /** El trazo de un golpe de maza durante `dura` segundos, y donde pega. */
  barre(c: Campo, dura: number, elemento: Elemento | '', fuerza: number): void;
  golpea(c: Campo, en: THREE.Vector3, elemento: Elemento | '', fuerza: number): void;
  /** Un enemigo cae. No cura a nadie. */
  cae(c: Campo, m: Muneco): void;
  /** Un punto de Furia sale de ahí y entra a su pecho. */
  acumula(c: Campo, de: THREE.Vector3): void;
  estado(c: Campo, sigue: () => THREE.Vector3, cual: Insignia, dura: number, puesto?: number): void;
  persistente(c: Campo, cual: 'alud' | 'brasas' | 'roca', dura: number): Testigo;
  /** Las piedras caen sobre unas casillas. Con `peso` cae además un bloque entero. */
  alud(c: Campo, celdas: { pie: THREE.Vector3; peso: boolean }[], dura: number): void;
  /** Una pisada sin elemento: se borra sola. */
  huella(c: Campo, pie: THREE.Vector3): void;
  /** Una corona que devuelve el daño a quien lo ataca de cerca. */
  represalia(c: Campo, dura: number): { responde(a: THREE.Vector3): void };
  /** Las púas atraviesan a un enemigo y se quedan en él. */
  empala(c: Campo, m: Muneco, dura: number): { rompe(): void };
  /** Una púa por enemigo: esperan `carga` segundos a su alrededor y vuelan. */
  esquirlas(c: Campo, blancos: THREE.Vector3[], carga: number, vuelo: number): void;
  /** Los carbones salen en abanico hacia tres casillas. */
  abanico(c: Campo, celdas: THREE.Vector3[], nivel: number, vuelo: number): void;
  /** El Escudo de un enemigo. `atraviesa` es la parte que se ignora, de 0 a 1. */
  rodela(c: Campo, m: Muneco, dura: number): { para(): void; atraviesa(cuanto: number): void };
  /** El humo envuelve la cabeza de un enemigo. */
  humo(c: Campo, m: Muneco, llega: number, dura: number): void;
  sujeta(c: Campo, m: Muneco, elemento: Elemento, dura: number): void;
  /** La piedra se arma en la cabeza de la maza. El avance del salto marca cuándo se funde. */
  rocaEnMaza(c: Campo, pie: THREE.Vector3, dura: number, avance: () => number): void;
  /** Piedra sobre la maza hasta el golpe. En Resonante prende al primer martillazo. */
  armarRoca(c: Campo, dura: number, enciende?: number): { rompe(): void };
  /** Una carta usada sale del escudo y vuelve a su mano. */
  recupera(c: Campo, i: number, dura: number): void;
  /** Antes de estallar: todo se junta bajo él. */
  comprime(c: Campo, dura: number): void;
  erupcion(c: Campo, blancos: THREE.Vector3[], vuelo: number): void;
}
