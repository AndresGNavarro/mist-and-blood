// Las salas al desarrollar: lo mismo que en Cloudflare, pero sin el candado. Las enciende `vite.config.ts`, solo para este equipo.
export { Mesa } from './salas.ts';
import { salas } from './salas.ts';
export default { fetch: salas };
