import reglas from '../datos/reglas.json' with { type: 'json' };

export type Calificacion = 'debil' | 'normal' | 'potente';
export type Raiz = keyof typeof reglas.elementos;
export type Forma = keyof typeof reglas.formas;

export interface Resultado {
  calificacion: Calificacion;
  dado: number;
  bono: number;
  base: number;
  total: number;
  descripcion: string;
}

/** Una sola sílaba floja no hace débil un hechizo, pero sí le quita lo potente. */
export function calificar(puntaje: number, peorSilaba = 100): Calificacion {
  const { normal, potente, silaba } = reglas.umbrales;
  if (puntaje >= potente && peorSilaba >= silaba) return 'potente';
  return puntaje >= normal ? 'normal' : 'debil';
}

export function tirarD20(azar: () => number = Math.random): number {
  return Math.floor(azar() * 20) + 1;
}

/** Lo que da una tirada: el mismo dado sirve para golpes, disparos y hechizos, de héroes y enemigos. */
export interface Tiro { bono: number; falla?: boolean; critico?: boolean }

export function leerDado(dado: number): Tiro {
  const tramo = reglas.dado.find((t) => dado <= t.hasta);
  if (!tramo || dado < 1) throw new RangeError(`Tirada fuera de rango: ${dado}`);
  return tramo;
}

/** Tira una vez, o dos con ventaja (1) o desventaja (-1). */
export function tirar(modo: -1 | 0 | 1 = 0, azar = Math.random, caras?: readonly number[]): number {
  const lanzar = () => caras ? caras[Math.floor(azar() * caras.length)] : tirarD20(azar);
  const dado = lanzar();
  return modo ? (modo > 0 ? Math.max : Math.min)(dado, lanzar()) : dado;
}

/** Daño de un ataque antes del escudo. */
export function danoDe(ataque: number, { falla, critico, bono }: Tiro): number {
  return falla ? 0 : critico ? ataque * 2 : ataque + bono;
}

/** Lo que llega de un ataque. El escudo le resta lo mismo a cada ataque de la ronda y no se gasta.
 * Trampas, heridas, Lava, represalia y rebotes no son ataques y no pasan por aquí. */
export const trasEscudo = (dano: number, escudo: number, ignora = 0): number => Math.max(0, dano - Math.max(0, escudo - ignora));

/** El fuego suma su bono al daño y la tierra, al escudo; las demás raíces dan un efecto aparte. */
export const seSuma = (raiz: Raiz, forma: Forma): boolean => reglas.elementos[raiz].bono === (forma === 'oma' ? 'escudo' : 'daño');

/** Daño o escudo de un hechizo antes del dado. */
export const fuerza = (raiz: Raiz, forma: Forma, voz: Calificacion): number => reglas.formas[forma][voz] + (seSuma(raiz, forma) ? reglas.voz[voz] : 0);

/** La voz pone la fuerza y el bono de la raíz. Después el dado mejora o arruina el ataque, igual que en un golpe. */
export function resolver(raiz: Raiz, forma: Forma, puntaje: number, dado: number, peorSilaba = 100): Resultado {
  const calificacion = calificar(puntaje, peorSilaba), tiro = leerDado(dado), bono = reglas.voz[calificacion];
  const { bono: mejora, alEscudar } = reglas.elementos[raiz], ataca = forma !== 'oma', { efecto } = reglas.formas[forma];
  const suma = seSuma(raiz, forma), base = fuerza(raiz, forma, calificacion);
  const total = ataca ? danoDe(base, tiro) : base; // proteger no es atacar: no se tira dado
  const aviso = !ataca ? '' : tiro.falla ? 'Falla: ' : tiro.critico ? 'Crítico: ' : '';
  return { calificacion, dado, bono, base, total, descripcion: `${aviso}${total} ${efecto}${bono && !suma ? ` y +${bono} de ${ataca ? mejora : alEscudar}` : ''}` };
}
