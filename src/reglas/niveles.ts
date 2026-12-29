import heroes from '../datos/heroes.json' with { type: 'json' };
import niveles from '../datos/niveles.json' with { type: 'json' };

export type Dificultad = keyof typeof niveles.dificultad;
export const nivelMaximo = niveles.experiencia.length;

/** Nivel que corresponde a la experiencia total. Solo se aplica en el pueblo, nunca a mitad de una misión. */
export const nivelDe = (experiencia: number) => Math.max(1, niveles.experiencia.filter((minima) => experiencia >= minima).length);

/** Vida de un héroe en su nivel. Falla si ese héroe todavía no tiene su tabla, para no inventar un valor. */
export function vidaEnNivel(id: keyof typeof heroes, nivel: number) {
  const heroe: { nombre: string; vida: number; vidaPorNivel?: number[] } = heroes[id];
  const vida = nivel === 1 ? heroe.vida : heroe.vidaPorNivel?.[nivel - 1];
  if (vida === undefined) throw new RangeError(`${heroe.nombre} no tiene vida definida en el nivel ${nivel}`);
  return vida;
}

/** Nivel de la misión: la mitad del promedio del grupo, hacia arriba, más el ajuste de dificultad. */
export function nivelDeMision(grupo: number[], dificultad: Dificultad = 'normal') {
  if (!grupo.length) throw new RangeError('El grupo no tiene héroes');
  const promedio = grupo.reduce((a, b) => a + b) / grupo.length;
  return Math.ceil(promedio / 2) + niveles.dificultad[dificultad];
}

/** Oro por moneda, daño de las trampas del mapa y experiencia al ganar. */
export function valoresDeMision(nivel: number) {
  const valores = niveles.mision[nivel];
  if (!valores) throw new RangeError(`No existe el nivel de misión ${nivel}`);
  return valores;
}

/** Lo que cada héroe se lleva al terminar. Lo ganado se conserva aunque pierdan; el bono es solo por ganar. */
export function pagoDeMision(nivel: number, { monedas, experiencia, gana }: { monedas: number; experiencia: number; gana: boolean }) {
  const valores = valoresDeMision(nivel);
  return { oro: monedas * valores.oro, experiencia: experiencia + (gana ? valores.experiencia : 0) };
}
