// Dibuja franjas, subtítulos, rótulos y título con fondo transparente: tmp/trailer/rotulos.mov
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { SITIO } from './estudio.mjs';
import { unir } from './unir.mjs';
const require = createRequire(import.meta.url), { chromium } = require(process.env.USERPROFILE + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { seg } = JSON.parse(readFileSync('trailer/montaje.json', 'utf8')), borrador = process.argv.includes('--borrador'), fps = borrador ? 30 : 60, dir = 'tmp/trailer/rotulos' + (borrador ? '_b' : '');
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const nav = await chromium.launch({ channel: 'chrome', headless: true }), N = Math.round(seg * fps), partes = 4, nombres = new Array(N);
await Promise.all(Array.from({ length: partes }, async (_, j) => {
  const p = await nav.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: borrador ? .5 : 4 / 3 }); await p.goto(SITIO + 'trailer/rotulos.html'); await p.waitForFunction(() => window.lista);
  let firma = null, nombre = ''; for (let k = Math.floor(j * N / partes); k < Math.floor((j + 1) * N / partes); k++) {
    const f = await p.evaluate((t) => pinta(t), (k + .5) / fps); if (f !== firma) { firma = f; nombre = String(k).padStart(5, '0') + '.png'; await p.screenshot({ path: `${dir}/${nombre}`, omitBackground: true }); } nombres[k] = nombre; }
}));
await nav.close(); writeFileSync(`${dir}/lista.txt`, nombres.map((n) => `file '${n}'\nduration ${1 / fps}\n`).join('') + `file '${nombres.at(-1)}'\n`);
const bien = await unir(dir, fps);
console.log('rótulos', new Set(nombres).size, 'imágenes distintas', bien ? 'listos' : 'fallaron');
