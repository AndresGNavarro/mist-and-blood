// El candado de este equipo, en `.dev.vars` (Git no lo guarda). `npx wrangler dev` lee ese mismo archivo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { leerCandado } from './puerta.ts';

const ARCHIVO = '.dev.vars';
export function abrirCandado() {
  if (!existsSync(ARCHIVO)) return null;
  const candado = leerCandado(readFileSync(ARCHIVO, 'utf8').match(/^CANDADO='(.*)'$/m)?.[1]);
  if (!candado) throw new Error(`${ARCHIVO} existe, pero no se entiende. No lo cambié para no perder las invitaciones.`);
  return candado;
}
export const guardarCandado = (candado) => writeFileSync(ARCHIVO, `# Invitaciones: lo escribe npm run invitar. No lo compartas.\nCANDADO='${JSON.stringify(candado)}'\n`);
