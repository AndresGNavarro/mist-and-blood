import { HEROES, PUNTOS, type Heroe, type Punto } from '../partidas.ts';

// Las reglas de una sala en línea, sin red ni reloj propios: las usa el servidor y se prueban solas.
export const CUPO = 4; // jugadores por sala
export const MINIMO = 2;
export const GRACIA = 15_000; // lo que tarda en contar como ausente: al pasar de una pantalla a otra, la conexión se corta un momento
export const CADUCA = 60 * 864e5; // una sala sin uso se borra a los 60 días
export const LARGO_NOMBRE = 20;

export interface Jugador { id: string; /** Secreto con el que su equipo vuelve a entrar. */ clave: string; nombre: string; heroe: Heroe | null; /** Hasta dónde quiere pasar. */ punto: Punto; /** Desde cuándo no tiene conexión, o `null` si la tiene. */ ausente: number | null }
export interface Sala { codigo: string; nombre: string; empezada: boolean; /** Dónde va el grupo completo. */ punto: Punto; jugadores: Jugador[]; /** Cuándo se usó por última vez. */ usada: number }
export type Motivo = 'no-existe' | 'llena' | 'empezada' | 'nombre';

/** Lo que recibe cada equipo. Nunca lleva las claves de los demás. */
export interface Vista { codigo: string; nombre: string; empezada: boolean; punto: Punto; yo: string; manda: string; jugadores: { id: string; nombre: string; heroe: Heroe | null; punto: Punto; esta: boolean }[] }
export type Pide = { t: 'entrar'; nombre: string; clave?: string } | { t: 'elegir'; heroe: Heroe | null } | { t: 'empezar' } | { t: 'llegar'; punto: Punto } | { t: 'salir' };
export type Dice = { t: 'adentro'; clave: string } | { t: 'sala'; sala: Vista } | { t: 'no'; por: Motivo };

const va = (p: Punto) => PUNTOS.indexOf(p);
const lejos = (a: Punto, b: Punto): Punto => (va(a) >= va(b) ? a : b);
/** Quita lo que no se ve y los espacios de más. */
export const limpiarNombre = (n: unknown, largo = LARGO_NOMBRE): string => (typeof n === 'string' ? [...n.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, largo).join('').trim() : '');
const iguales = (a: string, b: string) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

export const crearSala = (codigo: string, nombre: string, ahora: number): Sala => ({ codigo, nombre, empezada: false, punto: 'inicio', jugadores: [], usada: ahora });
export const esta = (j: Jugador, ahora: number): boolean => j.ausente === null || ahora - j.ausente < GRACIA;
const presentes = (s: Sala, ahora: number) => s.jugadores.filter((j) => esta(j, ahora));
/** Quien da la salida: el primero que llegó de los que están. */
export const manda = (s: Sala, ahora: number): Jugador | undefined => presentes(s, ahora)[0] ?? s.jugadores[0];

/** El grupo pasa a otro lugar cuando llegan todos los que están. A los ausentes no se les espera. */
export function revisar(s: Sala, ahora: number): void {
  const gente = presentes(s, ahora); if (!s.empezada || !gente.length) return;
  s.punto = lejos(s.punto, gente.map((j) => j.punto).reduce((a, b) => (va(a) <= va(b) ? a : b)));
}

/** Entra alguien nuevo, o vuelve quien ya estaba: con su clave o, si la perdió, con el mismo nombre. */
export function entrar(s: Sala, { nombre, clave }: { nombre: string; clave?: string }, nueva: { id: string; clave: string }, ahora: number): Jugador | Motivo {
  s.usada = ahora;
  let j = clave ? s.jugadores.find((x) => x.clave === clave) : undefined;
  if (!j) {
    const tocayo = s.jugadores.find((x) => iguales(x.nombre, nombre));
    if (!nombre || (tocayo && tocayo.ausente === null)) return 'nombre';
    if (tocayo) { j = tocayo; j.clave = nueva.clave; } // en otro equipo, o con el navegador limpio
    else if (s.empezada) return 'empezada';
    else {
      if (s.jugadores.length >= CUPO) { const sobra = s.jugadores.findIndex((x) => !esta(x, ahora)); if (sobra < 0) return 'llena'; s.jugadores.splice(sobra, 1); }
      j = { ...nueva, nombre, heroe: null, punto: s.punto, ausente: null }; s.jugadores.push(j);
    }
  }
  j.ausente = null; j.punto = lejos(j.punto, s.punto); // si el grupo se adelantó, lo alcanza
  revisar(s, ahora); return j;
}
export function soltar(s: Sala, id: string, ahora: number): void { const j = s.jugadores.find((x) => x.id === id); if (j && j.ausente === null) { j.ausente = ahora; s.usada = ahora; } }
/** Se va porque quiso. Con la partida empezada conserva su lugar, por si vuelve, y ya no se le espera. */
export function salir(s: Sala, id: string, ahora: number): void {
  if (!s.empezada) s.jugadores = s.jugadores.filter((j) => j.id !== id);
  else { const j = s.jugadores.find((x) => x.id === id); if (j) j.ausente = ahora - GRACIA; }
  revisar(s, ahora);
}
/** Un héroe por jugador. No se puede tomar el de alguien que está; el de un ausente, sí. */
export function elegir(s: Sala, id: string, heroe: Heroe | null, ahora: number): void {
  const j = s.jugadores.find((x) => x.id === id); if (!j || s.empezada || (heroe !== null && !HEROES.includes(heroe))) return;
  const duenio = heroe && s.jugadores.find((x) => x.heroe === heroe && x !== j); if (duenio) { if (esta(duenio, ahora)) return; duenio.heroe = null; }
  j.heroe = heroe;
}
/** Por qué no se puede empezar todavía, o `null` si ya se puede. */
export const falta = (jugadores: readonly { heroe: Heroe | null; esta: boolean }[]): 'gente' | 'heroes' | null => { const hay = jugadores.filter((j) => j.esta); return hay.length < MINIMO ? 'gente' : hay.some((j) => !j.heroe) ? 'heroes' : null; };
export function empezar(s: Sala, id: string, ahora: number): void {
  if (s.empezada || manda(s, ahora)?.id !== id || falta(s.jugadores.map((j) => ({ heroe: j.heroe, esta: esta(j, ahora) })))) return;
  s.jugadores = presentes(s, ahora); s.empezada = true;
}
export function llegar(s: Sala, id: string, punto: Punto, ahora: number): void {
  const j = s.jugadores.find((x) => x.id === id); if (!j || !s.empezada || !PUNTOS.includes(punto)) return;
  // Nadie se salta un lugar: a lo más, el que sigue de donde va el grupo.
  if (va(punto) <= va(s.punto) + 1) { j.punto = lejos(j.punto, punto); s.usada = ahora; revisar(s, ahora); }
}
/** ¿Hay alguien esperando a los demás para pasar? */
export const esperan = (s: Sala, ahora: number): boolean => s.empezada && presentes(s, ahora).some((j) => va(j.punto) > va(s.punto));
export const ver = (s: Sala, yo: string, ahora: number): Vista => ({
  codigo: s.codigo, nombre: s.nombre, empezada: s.empezada, punto: s.punto, yo, manda: manda(s, ahora)?.id ?? '',
  jugadores: s.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, heroe: j.heroe, punto: j.punto, esta: esta(j, ahora) })),
});
