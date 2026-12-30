// Hace el marco de la tarjeta de un héroe con su guion de Blender (marco-HEROE.py) y lo guarda en capas:
// baluarte: metal, brasa (la veta casi fría) y magma (encendida). cronista: metal y gemas (las cuatro encendidas; la página muestra cada esquina aparte).
// Uso, desde la raíz: node output/Interfaz/fuente/marco.mjs HEROE [muestras]. Con --sin-render solo rehace las imágenes finales.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const heroe = process.argv[2], ENCENDIDA = { baluarte: 'magma', cronista: 'gemas' }[heroe];
if (!ENCENDIDA) throw Error('Falta el héroe: baluarte o cronista');
const aqui = import.meta.dirname, raiz = resolve(aqui, '../../..'), tmp = join(raiz, `tmp/interfaz/marco-${heroe}`);
const archivo = (capa) => join(aqui, `marco-${heroe}-${capa}.webp`);
mkdirSync(tmp, { recursive: true });
if (!process.argv.includes('--sin-render')) {
  const trazo = JSON.parse(readFileSync(join(raiz, 'src/datos/simbolos.json'), 'utf8'))[heroe];
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100"><rect width="100" height="100"/><path fill="#fff" fill-rule="evenodd" d="${trazo}"/></svg>`)).png().toFile(join(tmp, 'simbolo.png'));
  const base = 'C:/Program Files/Blender Foundation';
  const blender = process.env.BLENDER ?? readdirSync(base).sort().reverse().map((v) => join(base, v, 'blender.exe')).find(existsSync);
  const { status, stdout, stderr } = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', join(aqui, `marco-${heroe}.py`), '--', tmp, process.argv[3] ?? '160'], { encoding: 'utf8' });
  if (status !== 0) throw Error((stdout + stderr).slice(-2000));
}
const { width, height } = await sharp(join(tmp, 'metal.png')).metadata();
// Sombra suave alrededor, para despegarlo del tablero
const alfa = await sharp(join(tmp, 'metal.png')).extractChannel(3).blur(16).linear(0.75, 0).raw().toBuffer();
const sombra = await sharp({ create: { width, height, channels: 3, background: '#03060a' } }).joinChannel(alfa, { raw: { width, height, channels: 1 } }).png().toBuffer();
await sharp(sombra).composite([{ input: join(tmp, 'metal.png') }]).webp({ quality: 90 }).toFile(archivo('metal'));

// Lo que arde viene sobre negro: se le suma el resplandor y el negro pasa a ser transparencia
const capa = (radio) => { const s = sharp(join(tmp, 'magma.png')).removeAlpha(); return (radio ? s.blur(radio) : s).raw().toBuffer(); };
const [nitida, ...halos] = await Promise.all([0, 5, 16, 42].map(capa));
const fuera = Buffer.alloc(width * height * 4), brasa = Buffer.alloc(width * height * 4);
for (let i = 0; i < width * height; i++) {
  const c = [0, 1, 2].map((k) => { let v = 1 - nitida[i * 3 + k] / 255; [0.55, 0.75, 1.1].forEach((f, h) => { v *= 1 - Math.min(1, (halos[h][i * 3 + k] / 255) * f * [1, 0.72, 0.5][k]); }); return 1 - v; });
  const a = Math.max(...c);
  c.forEach((v, k) => { fuera[i * 4 + k] = a ? Math.round((v / a) * 255) : 0; });
  fuera[i * 4 + 3] = Math.round(a * 255);
  // Sin Furia: la misma veta, casi fría
  const f = nitida[i * 3] / 255, g = nitida[i * 3 + 1] / 255, h = halos[0][i * 3] / 255;
  brasa.set([Math.round(120 + 90 * g), Math.round(16 + 44 * g), 6, Math.round(255 * Math.min(1, f * 0.85 + h * 0.22))], i * 4);
}
await sharp(fuera, { raw: { width, height, channels: 4 } }).webp({ quality: 90 }).toFile(archivo(ENCENDIDA));
if (heroe === 'baluarte') await sharp(brasa, { raw: { width, height, channels: 4 } }).webp({ quality: 88 }).toFile(archivo('brasa'));
console.log('marco listo', width, height);
