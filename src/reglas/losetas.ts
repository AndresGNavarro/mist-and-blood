import datos from '../datos/vigente/combinaciones.json' with { type: 'json' };
import { esInmune } from './elementos.ts';
import type { Estado } from './estados.ts';

const { combinaciones, pila, solos } = datos;

/** Una casilla con elementos según el manual vigente. Los compuestos se acumulan hasta llenarla y, si sobra un elemento, espera pareja. Cada uno lleva su propia cuenta. */

export const SIMPLES = ['fuego', 'agua', 'tierra', 'aire', 'luz', 'oscuridad'] as const;
export type Simple = (typeof SIMPLES)[number];
export type Compuesto = 'vapor' | 'lodo' | 'incendio' | 'lava' | 'escarcha' | 'remolino' | 'fulgor' | 'manantial' | 'cristal' | 'claridad' | 'brasa' | 'ponzona' | 'fosa' | 'silencio' | 'eclipse';
export type Terreno = Simple | Compuesto;
/** `ultima` es verdadero cuando se quita al final de esta ronda. */
export type Ficha = { terreno: Terreno; ultima: boolean };
/** De la ficha más vieja a la más nueva. Vacía, si no hay nada. */
export type Loseta = readonly Ficha[];
export type Suceso = 'nace' | 'espera' | 'forma' | 'renueva' | 'llena';
/** `terreno` es el que nació, espera, se formó, se renovó o, si estaba llena, el que no pudo entrar. */
export type Caida = { loseta: Loseta; suceso: Suceso; terreno: Terreno };

const compuesto = (t: Terreno) => combinaciones.find((c) => c.id === t);
/** Los dos elementos que forman un compuesto. Un elemento suelto no tiene. */
export const padres = (t: Terreno): [Simple, Simple] | undefined => compuesto(t)?.de as [Simple, Simple] | undefined;
export const nombre = (t: Terreno): string => compuesto(t)?.nombre ?? t[0].toUpperCase() + t.slice(1);
export const efecto = (t: Terreno): string => (compuesto(t) ?? solos.find((s) => s.id === t))?.efecto ?? '';
export const TOPE = pila.compuestos;
export const compuestos = (l: Loseta): Ficha[] => l.filter((f) => padres(f.terreno));
/** Con seis compuestos no entra ni se renueva nada, hasta que se gaste o se acabe uno. */
export const estaLlena = (l: Loseta): boolean => compuestos(l).length >= TOPE;
export const suelto = (l: Loseta): Ficha | undefined => l.find((f) => !padres(f.terreno));

/** Cae un elemento o un compuesto ya hecho. Un elemento se une al que espera; si no hay ninguno, espera él. Lo repetido solo se renueva. En una casilla llena se pierde. */
export function caer(habia: Loseta, cae: Terreno): Caida {
  if (estaLlena(habia)) return { loseta: habia, suceso: 'llena', terreno: cae };
  const solo = suelto(habia), une = !padres(cae) && solo && solo.terreno !== cae, terreno = une ? (combinaciones.find(({ de }) => de.includes(solo.terreno) && de.includes(cae))!.id as Compuesto) : cae;
  const suceso: Suceso = habia.some((f) => f.terreno === terreno) ? 'renueva' : padres(terreno) ? 'forma' : habia.length ? 'espera' : 'nace';
  return { loseta: [...habia.filter((f) => f.terreno !== terreno && !(une && f === solo)), { terreno, ultima: false }], suceso, terreno };
}
/** Al final de la ronda se quita lo que ya estaba en su última y lo demás pasa a estarlo. */
export const pasaRonda = (l: Loseta): Loseta => l.filter((f) => !f.ultima).map((f) => ({ ...f, ultima: true }));
/** Un compuesto se gasta como cualquiera de los dos que lo forman. */
export const sirveDe = (t: Terreno, de: Simple): boolean => t === de || !!padres(t)?.includes(de);
/** Lo que se puede gastar como `de`. Quien gasta elige uno; los demás se quedan. */
export const gastables = (l: Loseta, de: Simple): Terreno[] => l.filter((f) => sirveDe(f.terreno, de)).map((f) => f.terreno);
export const quitar = (l: Loseta, t: Terreno): Loseta => l.filter((f) => f.terreno !== t);

export type Momento = 'alFormarse' | 'alEntrar' | 'alTerminar';
/** Lo que un terreno le hace a alguien. */
export type Golpe = { de: Terreno; dano?: number; chispas?: number; seApaga?: boolean; quita?: string; estado?: Estado; actua?: string; extiende?: Simple; cura?: number; lanza?: number };
type Dato = { id: string; costo?: number; loRodean?: boolean; dentro?: { ataca?: string; loAtacan?: string; escudo?: number; brecha?: number; recita?: boolean } } & Partial<Record<Momento, Omit<Golpe, 'de'>>>;
const DATOS = new Map(([...solos, ...combinaciones] as Dato[]).map((d) => [d.id, d])), turno = (g: Golpe) => pila.orden.findIndex((k) => k in g);
/** Lo que pasa en ese momento, en su orden: daño, estados, curación y, al final, el Remolino. Al formarse solo cuenta el compuesto nuevo. */
export function resuelve(van: Terreno[], momento: Momento, { quien = '', lanzado = false }: { quien?: string; /** el Remolino lanza a cada quien una vez por turno */ lanzado?: boolean } = {}): Golpe[] {
  return van.flatMap((de) => { const d = DATOS.get(de)?.[momento]; return d && !esInmune(quien, de) && !(lanzado && d.lanza) ? [{ de, ...d }] : []; }).sort((a, b) => turno(a) - turno(b));
}
/** Todo lo que hay en la casilla actúa sobre quien entra o termina ahí su turno. */
export const terrenos = (l: Loseta): Terreno[] => l.map((f) => f.terreno);
/** La Brasa oculta se apaga cuando alguien entra; lo demás sigue. */
export const trasEntrar = (l: Loseta): Loseta => l.filter((f) => !DATOS.get(f.terreno)?.alEntrar?.seApaga);
/** Lo que vale mientras alguien está ahí. La desventaja no se acumula; el escudo y la brecha se suman; con Silencio no se recita aunque haya Claridad. */
export function dentro(l: Loseta) {
  const d = l.flatMap((f) => DATOS.get(f.terreno)?.dentro ?? []), suma = (k: 'escudo' | 'brecha') => d.reduce((s, x) => s + (x[k] ?? 0), 0);
  return { ataca: d.some((x) => x.ataca), loAtacan: d.some((x) => x.loAtacan), escudo: suma('escudo'), brecha: suma('brecha'), recita: d.every((x) => x.recita !== false) };
}
/** Movimiento que cuesta entrar. */
export const costoDe = (l: Loseta): number => Math.max(1, ...l.map((f) => DATOS.get(f.terreno)?.costo ?? 1));
/** Los enemigos rodean la casilla si algo de lo que hay ahí les hace daño. */
export const seRodea = (l: Loseta): boolean => l.some((f) => DATOS.get(f.terreno)?.loRodean);
