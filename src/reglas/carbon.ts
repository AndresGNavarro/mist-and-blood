import { danoDe, leerDado, trasEscudo, type Tiro } from './combate.ts';
import type { Arco } from './cosecha.ts';
import type { Estado } from './estados.ts';
import { limitarFuria, mazoFuria } from './furia.ts';
import { casillasDe, clave, distancia, girar, type Celda } from './hexagonos.ts';

export const carbon = mazoFuria.find((c) => c.nombre === 'Carbón y piedra')!;
export const alcanceHumo = 2;
type Rival = Celda & { escudo?: number };

export function conjuroCarbon(nivel: Arco) {
  const versos = carbon.superior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, dano: valor!, elemento, texto, ignora: Number(/Ignora (\d)/.exec(texto)?.[1] ?? 0) };
}
/** Tres casillas. Cada enemigo alcanzado da 1 de Furia y 1 de experiencia, aunque su escudo pare el golpe.
 * Es un conjuro de área: el elemento queda en la casilla de quien lo lanza. `giro` son los sextos de vuelta que le da al dibujo. */
export function resolverCarbon(nivel: Arco, yo: Celda, enemigos: Rival[], furia: number, tiro: Tiro = leerDado(10), giro = 0) {
  const c = conjuroCarbon(nivel), area = casillasDe(girar(carbon.superior.area, giro), yo);
  const golpes = enemigos.filter((e) => area.some((a) => clave(a) === clave(e))).map((enemigo) => ({ enemigo, dano: trasEscudo(danoDe(c.dano, tiro), enemigo.escudo ?? 0, c.ignora) }));
  return { ...c, area, golpes, furia: limitarFuria(furia + golpes.length), experiencia: golpes.length * carbon.superior.experiencia.valores[0]!, olvidada: carbon.superior.olvida };
}

const ESTADOS: [string, Estado][] = [['Inmovilizar', 'inmovil'], ['Herir', 'herido']];
export function conjuroHumo(nivel: Arco) {
  const versos = carbon.inferior.niveles!.slice(0, nivel), { valor, elemento, texto } = versos[nivel - 1];
  return { versos, pasos: valor!, elemento, texto, estados: ['desventaja', ...ESTADOS.filter(([n]) => texto.includes(n)).map(([, e]) => e)] as Estado[] };
}
/** Primero se mueve y deja el elemento en su recorrido. Después elige a un enemigo a 2 casillas o menos de donde quedó. */
export function resolverHumo(nivel: Arco, recorrido: Celda[], enemigo: Celda) {
  const c = conjuroHumo(nivel), ruta = recorrido.slice(0, c.pasos), alcanza = distancia(ruta[ruta.length - 1], enemigo) <= alcanceHumo;
  return { ...c, ruta, rastro: c.elemento ? ruta : [], alcanza, estados: alcanza ? c.estados : [] };
}
