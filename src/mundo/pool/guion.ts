import { ANCHO, type Celda } from '../../reglas/hexagonos.ts';
import { hacia, lugar, parejo, type Campo } from '../campo.ts';
import { HUESO } from '../efectos.ts';

/** Lo que comparten los guiones de las cartas. */
export const punto = ({ x, y }: Celda) => lugar(x, y), CENTRO = { x: 0, y: 0 };
export const pares = (celdas: Celda[]) => celdas.map(({ x, y }): [number, number] => [x, y]);

/** Las casillas que pisa al caminar hasta el centro, sin la de salida. */
export const camino = (pasos: number): Celda[] => (pasos ? Array.from({ length: pasos }, (_, i) => ({ x: 1 + i - pasos, y: 0 })) : [CENTRO]);
/** Camina hasta el centro. `pisa` avisa al llegar al medio de cada casilla. Devuelve el segundo en que llega. */
export function andar(c: Campo, pasos: number, enemigos: Celda[], pisa?: (i: number, t: number) => void, { lejos = 1.12, mira = .35, seguir = true } = {}): number {
  c.situar({ yo: [-pasos, 0], munecos: pares(enemigos), lejos, mira, seguir });
  if (!pasos) return .18;
  const dura = pasos * .62;
  c.efectos.zona(camino(pasos).map(punto), dura + .3, HUESO);
  if (pisa) for (let i = 0; i < pasos; i++) { const t = .12 + dura * (i + 1) / pasos; c.en(t, () => pisa(i, t)); }
  c.en(.12, () => c.yo.heroe.caminar(pasos * ANCHO / dura)); c.mueve(c.yo.raiz, punto(CENTRO), .12, dura, parejo); c.en(.12 + dura, () => c.yo.heroe.caminar(0));
  return .3 + dura;
}
/** Recorre `ruta` desde donde está, a `cada` segundos por casilla y mirando hacia donde va. Devuelve el segundo en que llega. */
export function pasear(c: Campo, desde: Celda, ruta: Celda[], t: number, cada: number, pisa?: (i: number, t: number) => void, gesto = ''): number {
  const { heroe, raiz } = c.yo; let antes = punto(desde);
  c.en(Math.max(0, t - .35), () => c.efectos.zona(ruta.map(punto), cada * ruta.length + .5, HUESO));
  ruta.forEach((celda, i) => {
    const de = antes, a = punto(celda), sale = t + i * cada; antes = a;
    c.en(sale, () => { heroe.mirar(hacia(de, a)); if (!i) { if (gesto) heroe.hacer(gesto, gesto); else heroe.caminar(ANCHO / cada); } }); c.mueve(raiz, a, sale, cada, parejo); if (pisa) c.en(sale + cada, () => pisa(i, sale + cada));
  });
  const llega = t + cada * ruta.length; c.en(llega, () => { if (gesto) heroe.reposar(); else heroe.caminar(0); });
  return llega;
}
/** Voltea a ver a alguien. */
export const encarar = (c: Campo, desde: Celda, a: Celda, directo = false): void => c.yo.heroe.mirar(hacia(punto(desde), punto(a)), directo);
