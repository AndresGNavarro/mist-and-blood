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

export function calificar(puntaje: number, umbrales = reglas.umbrales): Calificacion {
  if (puntaje >= umbrales.potente) return 'potente';
  return puntaje >= umbrales.normal ? 'normal' : 'debil';
}

export function tirarD20(azar: () => number = Math.random): number {
  return Math.floor(azar() * 20) + 1;
}

export function bonoDelDado(dado: number): number {
  const tramo = reglas.dado.find((t) => dado <= t.hasta);
  if (!tramo || dado < 1) throw new RangeError(`Tirada fuera de rango: ${dado}`);
  return tramo.bono;
}

/** La voz fija la fuerza; el dado suma lo que mejora el elemento. */
export function resolver(raiz: Raiz, forma: Forma, puntaje: number, dado: number): Resultado {
  const calificacion = calificar(puntaje);
  const base = reglas.formas[forma][calificacion];
  const bono = bonoDelDado(dado);
  const mejora = reglas.elementos[raiz].bono;
  const { efecto } = reglas.formas[forma];
  // El bono de fuego se suma al mismo daño; los demás son un efecto aparte.
  const sumaAlDano = mejora === 'daño' && forma !== 'oma';
  const total = sumaAlDano ? base + bono : base;
  const destino = mejora === 'daño' ? ' a quien golpee el escudo' : '';
  const extra = !sumaAlDano && bono > 0 ? ` y +${bono} de ${mejora}${destino}` : '';
  return { calificacion, dado, bono, base, total, descripcion: `${total} ${efecto}${extra}` };
}
