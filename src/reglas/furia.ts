import mazo from '../../impresion/baluarte/mazo.json' with { type: 'json' };

/** Las cartas están en latín. Cada una guarda en `castellano` su nombre en español, y por él la buscan las reglas. */
export const mazoFuria = mazo.cartas;
export type MitadFuria = 'superior' | 'inferior';
export const topeFuria = mazo.furia.maximo;
/** Lo que distingue al personaje además de la Furia. */
export const rasgoFuria = mazo.furia.rasgo;
export const limitarFuria = (puntos: number) => Math.max(0, Math.min(topeFuria, puntos));
