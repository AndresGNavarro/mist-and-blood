import { danoDe, leerDado, type Tiro } from './combate.ts';
import { limitarFuria, mazoFuria } from './furia.ts';
import { distancia, type Celda } from './hexagonos.ts';

export const puas = mazoFuria.find((c) => c.castellano === 'Púas de obsidiana')!;
export const golpePuas = 5, furiaPuas = 2, pasosPuas = 3, danoEsquirla = 1;

/** Clava las púas: el enemigo queda herido y ya no puede curarse. La carta sigue en la mesa hasta que muera. */
export function clavar(furia: number, vida: number, tiro: Tiro = leerDado(10)) {
  const dano = danoDe(golpePuas, tiro), queda = Math.max(0, vida - dano);
  return { dano, vida: queda, herido: true, puedeCurarse: false, furia: limitarFuria(furia + furiaPuas + Number(!queda)), experiencia: puas.superior.experiencia.valores[0]!, olvidada: !queda };
}
/** Muere quien las lleva, sin importar quién lo venza: un punto más y la carta se olvida. */
export const romperPuas = (furia: number) => ({ furia: limitarFuria(furia + 1), olvidada: puas.superior.olvida });

/** Un enemigo adyacente, y otro más por cada punto de Furia. No gasta Furia, y no es un ataque: no tira dado ni lo para el escudo. */
export const esquirlas = (yo: Celda, elegidos: Celda[], furia: number): Celda[] => elegidos.filter((e) => distancia(yo, e) === 1).slice(0, 1 + limitarFuria(furia));
