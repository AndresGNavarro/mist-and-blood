import anteriores from '../datos/combinaciones.json' with { type: 'json' };
import vigentes from '../datos/vigente/combinaciones.json' with { type: 'json' };
import heroes from '../datos/heroes.json' with { type: 'json' };

export type Elemento = 'fuego' | 'agua' | 'tierra' | 'aire' | 'luz' | 'oscuridad';
export type Mezcla = 'vapor' | 'lodo' | 'incendio' | 'lava' | 'escarcha' | 'polvo' | 'fulgor' | 'eclipse';
export type Terreno = Elemento | Mezcla;

// El simulador usa las dos combinaciones de tirada del manual vigente y conserva las demás.
const combinaciones = [...anteriores.filter(c => c.id !== 'eclipse'), ...vigentes.combinaciones.filter(c => c.id === 'fulgor' || c.id === 'eclipse')];
const mezcla = (t: Terreno) => combinaciones.find((c) => c.id === t);

/** Lo que queda en una casilla cuando cae un elemento donde ya había algo. Una combinación no se vuelve a combinar: solo se renueva. */
export function combinar(habia: Terreno | undefined, cae: Elemento): Terreno {
  if (!habia || habia === cae) return cae;
  if (mezcla(habia)) return habia;
  return (combinaciones.find(({ de }) => de.includes(habia) && de.includes(cae))?.id ?? cae) as Terreno;
}

/** Una combinación se puede gastar como cualquiera de los dos elementos que la forman. */
export const sirve = (t: Terreno, de: string): boolean => t === de || !!mezcla(t)?.de.includes(de);

/** Terrenos que no le hacen daño a alguien. Es parte del personaje, no de una carta. */
export const esInmune = (quien: string, t: string): boolean => ((heroes as Record<string, { inmune?: string[] }>)[quien]?.inmune ?? []).includes(t);

/** Vida que quita el terreno a quien está ahí al formarse o entra después, por su pie o empujado. No la para el escudo. */
export const danoDeTerreno = (t: Terreno | undefined, quien = ''): number => (t === 'lava' && !esInmune(quien, t) ? 1 : 0);

/** Movimiento que cuesta entrar en la casilla. */
export const costo = (t?: Terreno): number => (t === 'lodo' ? 2 : 1);
