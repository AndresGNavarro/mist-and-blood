// Corre un script de arte3d con Blender: npm run heroe -- baluarte, npm run edificios
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const nombre = process.argv[2] ?? 'baluarte', base = 'C:/Program Files/Blender Foundation';
const instalado = existsSync(base) ? readdirSync(base).sort().reverse().map((v) => join(base, v, 'blender.exe')).find(existsSync) : undefined;
const blender = process.env.BLENDER ?? instalado ?? 'blender';
const { status, stdout, error } = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', join(import.meta.dirname, `${nombre}.py`), '--', ...process.argv.slice(3)], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (error || status) { console.error(error?.message ?? stdout.slice(-3000)); process.exit(1); }
console.log(stdout.split('\n').find((l) => l.startsWith('LISTO')));
