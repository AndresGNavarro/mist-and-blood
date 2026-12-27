import combinaciones from '../datos/combinaciones.json' with { type: 'json' };

export type Elemento = 'fuego' | 'agua' | 'tierra' | 'aire' | 'luz' | 'oscuridad';
export type Mezcla = 'vapor' | 'lodo' | 'incendio' | 'lava' | 'escarcha' | 'polvo' | 'eclipse';
export type Terreno = Elemento | Mezcla;

const mezcla = (t: Terreno) => combinaciones.find((c) => c.id === t);

/** Lo que queda en una casilla cuando cae un elemento donde ya había algo. Una combinación no se vuelve a combinar: solo se renueva. */
export function combinar(habia: Terreno | undefined, cae: Elemento): Terreno {
  if (!habia || habia === cae) return cae;
  if (mezcla(habia)) return habia;
  return (combinaciones.find(({ de }) => de.includes(habia) && de.includes(cae))?.id ?? cae) as Terreno; // la luz y la oscuridad solo se combinan entre sí
}

/** Una combinación se puede gastar como cualquiera de los dos elementos que la forman. */
export const sirve = (t: Terreno, de: string): boolean => t === de || !!mezcla(t)?.de.includes(de);

/** Movimiento que cuesta entrar en la casilla. */
export const costo = (t?: Terreno): number => (t === 'lodo' ? 2 : 1);
