import { danoDe, leerDado, trasEscudo, type Tiro } from './combate.ts';
import { mazoFuria } from './furia.ts';
import { casillasDe, clave, type Celda } from './hexagonos.ts';
import { usar, type Persistente } from './persistente.ts';

export const alud = mazoFuria.find((c) => c.castellano === 'Alud de piedra')!;
export const golpeAlud = 2, extraAlud = 2, vidaDebil = 3, bonoAlud = 1;
type Rival = Celda & { vida: number; escudo?: number };

/** Golpea a cada enemigo de sus dos casillas. El extra mira la vida que tiene al recibir el golpe. */
export function resolverAlud(yo: Celda, enemigos: Rival[], tiro: Tiro = leerDado(10)) {
  const area = casillasDe(alud.superior.area, yo);
  return { area, golpes: enemigos.filter((e) => area.some((c) => clave(c) === clave(e))).map((e) => {
    const extra = e.vida <= vidaDebil ? extraAlud : 0, dano = trasEscudo(danoDe(golpeAlud + extra, tiro), e.escudo ?? 0), vida = Math.max(0, e.vida - dano);
    return { enemigo: e, extra, dano, vida, vence: !vida };
  }) };
}

/** Con la mitad persistente en la mesa, cada ataque lleva +1 y vencer con uno acumula Furia. */
export function atacarConAlud(estado: Persistente, ataque: number, vida: number, tiro: Tiro = leerDado(10)) {
  const dano = danoDe(ataque + (estado.olvidada ? 0 : bonoAlud), tiro), queda = Math.max(0, vida - dano);
  return { dano, vida: queda, estado: vida > 0 && !queda ? usar(estado, alud.inferior).estado : estado };
}
