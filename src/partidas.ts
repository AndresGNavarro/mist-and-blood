import type { Vista } from './reglas/sala.ts';
import type { Marca } from './simbolo.ts';

/** Hasta dónde llegó una partida, en el orden de la historia. Nunca retrocede. */
export const PUNTOS = ['inicio', 'taberna', 'niebla', 'bandidos'] as const;
export type Punto = (typeof PUNTOS)[number];
/** Cómo se dice dónde quedó una partida, y el paisaje que se ve detrás en el panel. */
export const LUGARES: Record<Punto, { lugar: 'inicio' | 'taberna' | 'niebla'; donde: string; mision?: string }> = {
  inicio: { lugar: 'inicio', donde: 'Al comienzo de la historia' },
  taberna: { lugar: 'taberna', donde: 'En la taberna, antes de salir', mision: 'Misión 1' },
  niebla: { lugar: 'niebla', donde: 'En La Junquera, entre la niebla', mision: 'Misión 1' },
  bandidos: { lugar: 'niebla', donde: 'En La Junquera, frente a los bandidos', mision: 'Misión 1' },
};
export type Heroe = Extract<Marca, 'baluarte' | 'ballestera' | 'cronista' | 'velada'>;
export const HEROES: readonly Heroe[] = ['cronista', 'baluarte', 'ballestera', 'velada'];
export interface Partida { id: string; nombre: string; punto: Punto; heroes: { heroe: Heroe; nivel: number }[]; /** Cuándo se jugó por última vez, en milisegundos. */ jugada: number; /** Si es en línea: su sala, y con quién juega esta persona. */ sala?: { codigo: string; clave: string; nombre: string; heroe: Heroe } }
/** Lo que se lleva al panel mientras se arma el grupo. */
export interface Borrador { nombre: string; heroes: Heroe[] }

const GUARDADAS = 'lengua-arcana:partidas', ABIERTA = 'lengua-arcana:partida', BORRADOR = 'lengua-arcana:grupo';
export const MINIMO = 2;

/** Todo lo guardado, tal cual. Lo que esta versión no entienda se conserva al volver a escribir. */
function crudo(): unknown[] {
  try { const lista: unknown = JSON.parse(localStorage.getItem(GUARDADAS) ?? '[]'); return Array.isArray(lista) ? lista : []; } catch { return []; }
}
function vale(p: unknown): p is Partida {
  const { id, nombre, punto, heroes, jugada } = (p ?? {}) as Partial<Partida>;
  return typeof id === 'string' && typeof nombre === 'string' && PUNTOS.includes(punto as Punto) && Number.isFinite(jugada) && Array.isArray(heroes) && heroes.length >= MINIMO && heroes.every((h) => HEROES.includes(h?.heroe) && Number.isInteger(h.nivel));
}
/** Falla si el navegador no deja guardar, por ejemplo sin espacio. */
const escribir = (lista: unknown[]): void => localStorage.setItem(GUARDADAS, JSON.stringify(lista));

/** Las partidas de este equipo, primero la más reciente. */
export const leerPartidas = (): Partida[] => crudo().filter(vale).sort((a, b) => b.jugada - a.jugada);

export function crearPartida({ nombre, heroes }: Borrador, ahora = Date.now()): Partida {
  const van = HEROES.filter((h) => heroes.includes(h));
  if (van.length < MINIMO) throw new RangeError(`Una partida lleva al menos ${MINIMO} héroes, no ${van.length}`);
  const p: Partida = { id: crypto.randomUUID(), nombre: nombre.trim(), punto: 'inicio', heroes: van.map((heroe) => ({ heroe, nivel: 1 })), jugada: ahora };
  escribir([...crudo(), p]); return p;
}
/** Apunta en este equipo una partida en línea que ya empezó. Quien la lleva es el servidor: aquí queda cómo volver a ella. */
export function guardarDeSala(v: Vista, clave: string, ahora = Date.now()): void {
  const id = `${v.codigo}-${v.yo}`, yo = v.jugadores.find((j) => j.id === v.yo); if (!yo?.heroe) return;
  const van = HEROES.filter((h) => v.jugadores.some((j) => j.heroe === h)), p: Partida = { id, nombre: v.nombre, punto: v.punto, heroes: van.map((heroe) => ({ heroe, nivel: 1 })), jugada: ahora, sala: { codigo: v.codigo, clave, nombre: yo.nombre, heroe: yo.heroe } };
  try { escribir([...crudo().filter((x) => (x as Partida | null)?.id !== id), p]); } catch (error) { console.error('No se pudo guardar la partida', error); }
}
export function borrarPartida(id: string): void { escribir(crudo().filter((p) => (p as Partida | null)?.id !== id)); if (sessionStorage.getItem(ABIERTA) === id) cerrarPartida(); }

/** La partida que se está jugando en esta pestaña. Sin una, el juego no guarda nada. */
export const partidaAbierta = (): Partida | undefined => { const id = sessionStorage.getItem(ABIERTA); return id ? leerPartidas().find((p) => p.id === id) : undefined; };
export const abrirPartida = (id: string): void => sessionStorage.setItem(ABIERTA, id);
export const cerrarPartida = (): void => sessionStorage.removeItem(ABIERTA);

/** Guarda que la partida abierta llegó hasta ahí. */
export function avanzarA(punto: Punto, ahora = Date.now()): void {
  const p = partidaAbierta(); if (!p || p.sala) return; // en línea, el avance lo lleva la sala
  const llega = PUNTOS[Math.max(PUNTOS.indexOf(p.punto), PUNTOS.indexOf(punto))];
  try { escribir(crudo().map((x) => ((x as Partida | null)?.id === p.id ? { ...(x as Partida), punto: llega, jugada: ahora } : x))); } catch (error) { console.error('No se pudo guardar la partida', error); }
}

export const guardarBorrador = (b: Borrador | null): void => { if (b) sessionStorage.setItem(BORRADOR, JSON.stringify(b)); else sessionStorage.removeItem(BORRADOR); };
export function leerBorrador(): Borrador | null {
  try { const b = JSON.parse(sessionStorage.getItem(BORRADOR) ?? 'null') as Borrador | null; return b && typeof b.nombre === 'string' && Array.isArray(b.heroes) ? { nombre: b.nombre, heroes: HEROES.filter((h) => b.heroes.includes(h)) } : null; } catch { return null; }
}

/** «Hoy», «Ayer» o la fecha, con el año solo si es otro. */
export function cuando(jugada: number, ahora = Date.now()): string {
  const dia = (t: number) => { const d = new Date(t); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5 - d.getTimezoneOffset() / 1440); }, hace = dia(ahora) - dia(jugada);
  if (hace <= 0) return 'Hoy';
  if (hace === 1) return 'Ayer';
  return new Date(jugada).toLocaleDateString('es', { day: 'numeric', month: 'long', ...(new Date(jugada).getFullYear() === new Date(ahora).getFullYear() ? {} : { year: 'numeric' }) });
}
