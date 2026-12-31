// Mezcla música, voces y efectos según trailer/montaje.json: tmp/trailer/mezcla.wav, a -14 LUFS.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { FF, SITIO } from './estudio.mjs';
const require = createRequire(import.meta.url), { chromium } = require(process.env.USERPROFILE + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const carpeta = process.argv.includes('--borrador') ? 'tmp/trailer/borrador' : 'tmp/trailer/planos', nav = await chromium.launch({ channel: 'chrome', headless: true }), p = await nav.newPage(); p.setDefaultTimeout(180000);
p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 400))); await p.goto(SITIO + 'trailer/mezcla.html'); await p.waitForFunction(() => window.lista);
const { largo, cuenta } = await p.evaluate((c) => mezclar(c), carpeta), partes = []; for (let a = 0; a < largo; a += 6e6) partes.push(Buffer.from(await p.evaluate(([a, n]) => trozo(a, n), [a, 6e6]), 'base64'));
await nav.close(); writeFileSync('tmp/trailer/mezcla.f32', Buffer.concat(partes)); writeFileSync('tmp/trailer/sonidos.txt', cuenta.join('\n'));
const entra = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', 'tmp/trailer/mezcla.f32'], mide = (af) => Number(spawnSync(FF, ['-hide_banner', ...entra, '-af', af + 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/I:\s+(-?[\d.]+) LUFS/)[1]);
let g = -14 - mide(''); const freno = (g) => `volume=${g}dB,alimiter=limit=0.84:attack=4:release=80:level=false,`; for (let i = 0; i < 3; i++) g += -14 - mide(freno(g));
const r = spawnSync(FF, ['-v', 'error', '-y', ...entra, '-af', freno(g).slice(0, -1), '-c:a', 'pcm_s24le', 'tmp/trailer/mezcla.wav'], { stdio: 'inherit' }); console.log('mezcla', (largo / 384000).toFixed(1), 's, ganancia', g.toFixed(1), 'dB,', cuenta.length, 'sonidos de los planos', r.status === 0 ? '' : 'FALLÓ');
