import { danoDe, leerDado, type Tiro } from './combate.ts';
import type { Arco } from './cosecha.ts';
import { danoDeTerreno, type Terreno } from './elementos.ts';
import { mazoFuria } from './furia.ts';
import { clave, type Celda } from './hexagonos.ts';
import { usar, type Persistente } from './persistente.ts';

export const roca = mazoFuria.find((c) => c.castellano === 'Roca fundida')!;
export const pasosRoca = 1, tomaRoca = 2;

export function conjuroRoca(nivel: Arco) {
  const versos = roca.superior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, dano: valor!, elemento, texto, hiere: texto.includes('Vulnera'), salta: texto.includes('Sali'), pasos: pasosRoca + Number(/\+(\d) gressus/.exec(texto)?.[1] ?? 0) };
}
/** Primero se mueve. El elemento cae bajo el enemigo y, si es Lava, además lo quema al formarse. */
export function resolverRoca(nivel: Arco, tiro: Tiro = leerDado(10)) {
  const c = conjuroRoca(nivel);
  return { ...c, golpe: danoDe(c.dano, tiro), quema: danoDeTerreno((c.elemento || undefined) as Terreno | undefined) };
}
/** Saltando se pasa por encima de quien sea, pero siempre se cae en una casilla libre. */
export const puedeLlegar = (ruta: Celda[], ocupadas: Celda[], salta: boolean): boolean => {
  const hay = (c: Celda) => ocupadas.some((o) => clave(o) === clave(c));
  return !hay(ruta[ruta.length - 1]) && (salta || !ruta.some(hay));
};

/** Cada conjuro que lanza gasta un uso. El segundo deja fuego en su casilla en lugar de dar experiencia. */
export const lanzarConRoca = (estado: Persistente) => usar(estado, roca.inferior);
/** Recupera hasta 2 de sus cartas usadas. Las olvidadas no cuentan. */
export const tomarUsadas = <T>(usadas: T[]): T[] => usadas.slice(0, tomaRoca);
