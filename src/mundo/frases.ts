import * as THREE from 'three';
import type { Frase } from '../reglas/escenario.ts';

/** Alguien a quien se le puede leer lo que dice o piensa. `pies` se mueve con él y `alto` es hasta dónde llega su cabeza. Con `eco`, la voz viene de la niebla. */
export type Hablante = { nombre: string; frases: Frase[]; pies: THREE.Vector3; alto: number; eco?: boolean };

const CAMBIO = 6, TOQUE = 5; // segundos que dura cada frase con el puntero encima, y tras un toque con el dedo
const CERCA = 0.3; // metros alrededor del cuerpo que cuentan como tocarlo
const BORDE = 12; // píxeles libres hasta la orilla de la pantalla

/** La ventanita que se abre sobre alguien al ponerle el puntero encima. Cada vez muestra otra de sus frases. */
export class Frases {
  hablantes: Hablante[] = [];
  private nodo = document.createElement('div');
  private quien: Hablante | null = null;
  private turno = new Map<Hablante, number>();
  private edad = 0;
  private dura = Infinity;

  constructor(private capa: HTMLElement) {
    this.nodo.className = 'frase'; this.nodo.setAttribute('role', 'status'); capa.append(this.nodo);
  }

  /** Quién está bajo ese rayo, sin contar a quien quede más lejos que `hasta`; de varios, el más cercano a la cámara. */
  buscar(rayo: THREE.Ray, hasta = Infinity): Hablante | null {
    const arriba = new THREE.Vector3();
    return this.hablantes.filter(({ pies, alto }) => pies.distanceTo(rayo.origin) < hasta && rayo.distanceSqToSegment(pies, arriba.copy(pies).setY(pies.y + alto)) < CERCA ** 2)
      .sort((a, b) => a.pies.distanceToSquared(rayo.origin) - b.pies.distanceToSquared(rayo.origin))[0] ?? null;
  }
  /** Abre la ventanita de alguien, o la cierra con null. Con `toque` se cierra sola. */
  mostrar(h: Hablante | null, toque = false): void {
    this.dura = toque ? TOQUE : Infinity;
    if (h === this.quien) { if (toque && h) this.seguir(h); return; }
    this.quien = h; this.nodo.classList.toggle('abierta', !!h);
    if (h) this.seguir(h);
  }
  /** La siguiente persona, para recorrerlas con el teclado. */
  pasar(paso: 1 | -1): void {
    const n = this.hablantes.length, i = this.quien ? this.hablantes.indexOf(this.quien) : paso > 0 ? -1 : 0;
    if (n) this.mostrar(this.hablantes[(i + paso + n) % n]);
  }
  private seguir(h: Hablante): void {
    const i = this.turno.get(h) ?? 0, [modo, texto] = h.frases[i % h.frases.length];
    this.turno.set(h, i + 1); this.edad = 0;
    const nombre = Object.assign(document.createElement('strong'), { textContent: h.nombre }), linea = Object.assign(document.createElement('p'), { textContent: texto });
    this.nodo.classList.toggle('piensa', modo === 'piensa'); this.nodo.classList.toggle('eco', !!h.eco); this.nodo.replaceChildren(nombre, linea);
  }
  /** Acompaña a quien habla y cambia de frase si se le deja el puntero encima. */
  actualizar(dt: number, camara: THREE.Camera): void {
    const h = this.quien; if (!h) return;
    this.edad += dt;
    if (this.edad > this.dura) { this.mostrar(null); return; }
    if (this.edad > CAMBIO && h.frases.length > 1) this.seguir(h);
    const p = h.pies.clone().setY(h.pies.y + h.alto + 0.12).project(camara), { clientWidth: w, clientHeight: a } = this.capa, { offsetWidth: ancho, offsetHeight: alto } = this.nodo;
    const x = ((p.x + 1) / 2) * w, y = ((1 - p.y) / 2) * a, izq = Math.min(Math.max(x - ancho * 0.28, BORDE), w - ancho - BORDE), sobre = Math.max(y - alto - 16, BORDE);
    this.nodo.style.translate = `${Math.round(izq)}px ${Math.round(sobre)}px`;
    this.nodo.style.setProperty('--punta', `${Math.round(Math.min(Math.max(x - izq, 18), ancho - 18))}px`);
  }
}
