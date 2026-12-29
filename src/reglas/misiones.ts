import enemigos from '../datos/enemigos.json' with { type: 'json' };
import misiones from '../datos/misiones.json' with { type: 'json' };
import type { AccionEnemiga } from './enemigos.ts';
import { nivelDeMision, valoresDeMision, type Dificultad } from './niveles.ts';

export type TipoEnemigo = keyof typeof enemigos;
export type Rango = 'normal' | 'elite';
export type Mision = Exclude<keyof typeof misiones, 'mapa'>;
/** Dónde sale un enemigo y con qué rango según sean 2, 3 o 4 héroes. Si falta un número, con esa cantidad no sale. */
export type Puesto = { tipo: TipoEnemigo; casilla: number[]; con: Partial<Record<'2' | '3' | '4', Rango>> };
/** Una columna por valor y una posición por nivel de la misión, del 0 al 7. */
type Tabla = { vida: number[]; mover: number[]; golpe: number[]; escudo?: number[]; desventajaDesde?: number };
type Ficha = { nombre: string; vidaPorHeroe?: number; niveles: { normal: Tabla; elite?: Tabla }; acciones: AccionEnemiga[] };
const fichas: Record<TipoEnemigo, Ficha> = enemigos;

/** Los enemigos de una misión para esa cantidad de héroes. */
export function puestosDe(mision: Mision, heroes: number) {
  if (![2, 3, 4].includes(heroes)) throw new RangeError(`Las misiones son para 2, 3 o 4 héroes, no ${heroes}`);
  return (misiones[mision].enemigos as Puesto[]).flatMap(({ tipo, casilla: [x, y], con }) => {
    const rango = con[String(heroes) as '2'];
    return rango ? [{ tipo, x, y, rango }] : [];
  });
}

/** Vida, movimiento, golpe y escudo propio en un nivel de misión. La vida del jefe se multiplica por los héroes. */
export function enemigoEnNivel(tipo: TipoEnemigo, nivel: number, rango: Rango, heroes: number) {
  valoresDeMision(nivel);
  const { nombre, vidaPorHeroe, niveles } = fichas[tipo], tabla = niveles[rango];
  if (!tabla) throw new RangeError(`${nombre} no tiene versión élite`);
  return {
    vida: tabla.vida[nivel] * (vidaPorHeroe ? heroes : 1), mover: tabla.mover[nivel], golpe: tabla.golpe[nivel],
    escudo: tabla.escudo?.[nivel] ?? 0, daDesventaja: nivel >= (tabla.desventajaDesde ?? Infinity),
  };
}

/** Las acciones están escritas para el enemigo normal en nivel 1: en los demás casos se suma lo que haya subido. */
export function accionEnNivel(tipo: TipoEnemigo, accion: AccionEnemiga, nivel: number, rango: Rango): AccionEnemiga {
  const ajustar = (de: TipoEnemigo, r: Rango, a: { mover: number; golpe: number }) => {
    const base = enemigoEnNivel(de, 1, 'normal', 1), ahora = enemigoEnNivel(de, nivel, r, 1);
    const sube = (valor: number, diferencia: number) => (valor ? Math.max(0, valor + diferencia) : 0);
    return { mover: sube(a.mover, ahora.mover - base.mover), golpe: sube(a.golpe, ahora.golpe - base.golpe) };
  };
  return { ...accion, ...ajustar(tipo, rango, accion), ...(accion.llama && { llama: ajustar('bandido', 'normal', accion.llama) }) };
}

/** Todo lo que depende del grupo al empezar: nivel, valores de la misión y enemigos con sus números. */
export function prepararMision(mision: Mision, grupo: number[], dificultad: Dificultad = 'normal') {
  const nivel = nivelDeMision(grupo, dificultad);
  return {
    nivel, ...valoresDeMision(nivel), refuerzos: misiones[mision].refuerzos,
    enemigos: puestosDe(mision, grupo.length).map((p) => ({ ...p, ...enemigoEnNivel(p.tipo, nivel, p.rango, grupo.length) })),
  };
}
