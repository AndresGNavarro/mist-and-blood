// Une las imágenes de lista.txt en un video con transparencia, una por cuadro: así nada se adelanta. node trailer/unir.mjs <carpeta> <cuadros por segundo>
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FF } from './estudio.mjs';
export async function unir(dir, fps) {
  const nombres = [...readFileSync(`${dir}/lista.txt`, 'utf8').matchAll(/file '(.+)'\nduration/g)].map((m) => m[1]);
  const ff = spawn(FF, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-r', String(fps), '-i', '-', '-vf', 'format=rgba', '-c:v', 'qtrle', '-r', String(fps), `${dir}.mov`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let nombre = '', b; for (const n of nombres) { if (n !== nombre) b = readFileSync(`${dir}/${nombre = n}`); if (!ff.stdin.write(b)) await once(ff.stdin, 'drain'); }
  ff.stdin.end(); const [c] = await once(ff, 'close'); console.log(dir, nombres.length, 'cuadros', c === 0 ? 'listo' : 'FALLÓ'); return c === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await unir(process.argv[2], Number(process.argv[3]));
