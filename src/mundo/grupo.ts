import type { Marca } from '../simbolo.ts';
import type { Rival } from '../reglas/enemigos.ts';
import type { Ataque } from './ataques.ts';
import type { Proporcion } from './heroe.ts';

/** Quien tiene `modelo` sale en 3D; los demás usarían su retrato. `pintura` es su textura ilustrada y `proporcion`, cuánto se exagera cada parte para que se lea de lejos. */
export type Figura = { nombre: string; retrato: string; color: string; modelo?: string; pintura?: string; proporcion?: Proporcion; ataque?: Ataque };
export type Miembro = Figura & { marca: Marca; accion: string; modelo: string; pintura: string; proporcion: Proporcion; ataque: Ataque };
/** Lo que hace falta para poner a alguien en escena. `tam` es su estatura: 1 es la de los héroes. */
export type Modelado = Pick<Miembro, 'modelo' | 'pintura' | 'proporcion' | 'ataque'> & { marca?: Marca; tam?: number };

const base = import.meta.env.BASE_URL;
const miembro = (nombre: string, marca: Marca, color: string, accion: string, proporcion: Proporcion, ataque: Ataque): Miembro =>
  ({ nombre, marca, color, accion, proporcion, ataque, retrato: `${base}arte/${marca}.webp`, modelo: `${base}heroes/${marca}.glb`, pintura: `${base}heroes/${marca}_tinta.webp` });

/** Los cuatro héroes, en el orden en que caminan. */
export const GRUPO = [
  miembro('Baluarte', 'baluarte', '#6d2030', 'Golpear', { cabeza: 1.04, manoL: 1.07, manoR: 1.03, escudo: 1.02 }, { tipo: 'tajo', hueso: 'manoR', punta: [-0.449, 0.942, 0.573], color: '#58c6ee', rompe: true }),
  miembro('Ballestera', 'ballestera', '#47553a', 'Disparar', { cabeza: 1.035 }, { tipo: 'tiro', hueso: 'virote', punta: [0, 1.186, 0.72], color: '#8fe0a4', en: 0.7 }),
  miembro('Cronista', 'cronista', '#33386b', 'Recitar', { cabeza: 1.025 }, { tipo: 'voz', hueso: 'manoR', punta: [-0.412, 0.873, -0.01], color: '#f0a83c', en: 1.3 }),
  miembro('Velada', 'velada', '#cfc5ae', 'Golpear', { cabeza: 1.04 }, { tipo: 'tajo', hueso: 'incensario', punta: [-0.5, 0.915, 0.45], color: '#ff7a3a', desde: 0.5, hasta: 0.9 }),
];

const rival = (archivo: Rival, proporcion: Proporcion, ataque: Ataque, tam = 1): Modelado => ({ marca: 'banda', proporcion, ataque, tam, modelo: `${base}heroes/${archivo}.glb`, pintura: `${base}heroes/${archivo}_tinta.webp` });
/** Los rivales de la primera misión. No caminan con el grupo. */
export const BANDA: Record<Rival, Modelado> = {
  bandido: rival('bandido', { cabeza: 1.16, manoL: 1.16, manoR: 1.24 }, { tipo: 'tajo', hueso: 'manoR', punta: [-0.49, 0.675, 0.312], color: '#e8563e', desde: 0.34, hasta: 0.58, pega: 0.48 }),
  jefe: rival('jefe', { cabeza: 1.14, manoL: 1.14, manoR: 1.14 }, { tipo: 'tajo', hueso: 'manoR', punta: [-0.55, 0.82, 1.1], color: '#e8563e', desde: 0.7, hasta: 0.98, pega: 0.84 }, 1.1),
};

/** Las criaturas de la niebla que ya tienen modelo. Todavía no tienen reglas ni salen en una misión: solo se ven en el patio. */
export type Criatura = 'farolero' | 'surcador';
export const NIEBLA: Record<Criatura, Modelado> = {
  farolero: { modelo: `${base}heroes/farolero.glb`, pintura: `${base}heroes/farolero_tinta.webp`, proporcion: {}, ataque: { tipo: 'tajo', hueso: 'cabeza', punta: [0, 1.742, .511], color: '#8f8a94', desde: .84, hasta: 1.02, pega: 1 } }, // ya mide sus 2.8 metros
  surcador: { modelo: `${base}heroes/surcador.glb`, pintura: `${base}heroes/surcador_tinta.webp`, proporcion: {}, ataque: { tipo: 'tajo', hueso: 'cabeza', punta: [.262, .004, 1.41], color: '#cfc3ae', desde: .8, hasta: 1.02, pega: .92 }, tam: 1.016 }, // 1.90 de alto y casi cuatro de largo, con la cola
};
