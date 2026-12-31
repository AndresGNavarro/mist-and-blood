// Sube a R2 los archivos de `dist-r2` que falten o hayan cambiado. Con `--local` los guarda en el R2 de prueba de `npx wrangler dev`.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { abrirCandado } from './candado.mjs';
import { crearPase, PASE } from './puerta.ts';

const SITIO = 'https://mist-and-blood.mist-and-blood.workers.dev', CUBO = 'mist-and-blood-voz', CARPETA = 'dist-r2', local = process.argv.includes('--local');
// El sitio pide pase hasta para preguntar qué hay: se usa uno propio, del primer invitado.
const candado = local ? null : abrirCandado(), alguien = Object.keys(candado?.invitados ?? {})[0], headers = alguien ? { Cookie: `${PASE}=${await crearPase(candado, alguien)}` } : {};
if (!local && !alguien) { console.error('Nadie podría entrar: invita al menos a una persona con «npm run invitar Nombre».'); process.exit(1); }

for (const f of readdirSync(CARPETA, { recursive: true, encoding: 'utf8' }).map((x) => x.replaceAll('\\', '/'))) {
  const ruta = `${CARPETA}/${f}`;
  if (!statSync(ruta).isFile()) continue;
  if (!local) {
    const huella = createHash('md5').update(readFileSync(ruta)).digest('hex'), r = await fetch(`${SITIO}/${f}`, { method: 'HEAD', headers }); // R2 usa el md5 como etiqueta
    if (r.ok && r.headers.get('etag')?.includes(huella)) { console.log(`Ya está en R2: ${f}`); continue; }
  }
  console.log(`Subiendo ${f}`);
  const { status } = spawnSync(process.execPath, ['--use-system-ca', 'node_modules/wrangler/bin/wrangler.js', 'r2', 'object', 'put', `${CUBO}/${f}`, '--file', ruta, local ? '--local' : '--remote'], { stdio: 'inherit' });
  if (status) process.exit(status);
}
