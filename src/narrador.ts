import voces from './datos/voces.json';
import type { Musica } from './musica.ts';
import { archivo, lectura } from './reglas/narracion.ts';

const GRABADAS = voces as Record<string, number>; // cuánto dura cada grabación, en segundos
const AVANCE = 'lengua-arcana:avance';
/** Si las escenas pasan solas de un texto a otro. Con voz, sí, salvo que se haya pedido lo contrario. */
export const avanzaSola = (): boolean => (localStorage.getItem(AVANCE) ?? (Object.keys(voces).length ? 'si' : 'no')) === 'si';
export const guardarAvance = (si: boolean): void => localStorage.setItem(AVANCE, si ? 'si' : 'no');

/** Cuenta lo que pasa: escribe el subtítulo y, si está grabado, lo dice. */
export class Narrador {
  private parar: () => void = () => {};
  private reloj = 0;
  private cola: string[] = [];
  /** `donde` es la línea en que se escribe. */
  constructor(private musica: Musica, public donde: HTMLElement) {}

  /** Trae de antemano las voces de una escena. */
  alistar(textos: string[]): void { this.musica.alistar(textos.map((t) => archivo(t)).filter((c) => GRABADAS[c])); }
  /** Cuántos segundos dura un texto en pantalla. */
  tarda(texto: string, quien?: string): number { const v = GRABADAS[archivo(texto, quien)]; return v ? v + 0.7 : lectura(texto); }
  /** Cuenta un texto. Con `quien`, las letras salen sobre su cabeza y aquí solo se oye. */
  decir(texto: string, quien?: string): void {
    this.callar(); const clave = archivo(texto, quien);
    if (GRABADAS[clave]) this.parar = this.musica.hablar(clave);
    if (quien) return;
    this.donde.textContent = texto; void this.donde.offsetWidth; this.donde.classList.add('entra');
  }
  /** Cuenta varios textos, uno tras otro, y al final quita el subtítulo. */
  contar(textos: string[]): void {
    this.callar(); this.cola = [...textos];
    const siguiente = () => { const t = this.cola.shift(), cola = this.cola; if (!t) { this.callar(); return; } this.decir(t); this.cola = cola; this.reloj = window.setTimeout(siguiente, this.tarda(t) * 1000); };
    siguiente();
  }
  get habla(): boolean { return this.reloj > 0; }
  callar(): void { clearTimeout(this.reloj); this.reloj = 0; this.cola = []; this.parar(); this.parar = () => {}; this.donde.classList.remove('entra'); this.donde.textContent = ''; }
}
