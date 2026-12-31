import type { Suelos } from '../grabado.ts';
import { COMPUESTOS } from './compuestos.ts';
import { PENUMBRA } from './penumbra.ts';
import { armar, ELEMENTOS } from './suelo.ts';

/** Todos los suelos de «El patio responde»: seis elementos, seis compuestos básicos y nueve con Luz u Oscuridad. */
export const suelosVivos: Suelos = armar({ ...ELEMENTOS, ...COMPUESTOS, ...PENUMBRA });
