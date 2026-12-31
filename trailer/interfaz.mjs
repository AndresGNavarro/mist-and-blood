// Graba «La cuerda» con fondo transparente, para ponerla encima del tablero. Lee la maqueta de output/Interfaz sin cambiarla.
// Uso: node trailer/interfaz.mjs [--borrador]   Los tiempos de cada paso están en trailer/montaje.json, en `interfaz`.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { unir } from './unir.mjs';
const require = createRequire(import.meta.url), { chromium } = require(process.env.USERPROFILE + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { interfaz: { seg, pasos } } = JSON.parse(readFileSync('trailer/montaje.json', 'utf8')), borrador = process.argv.includes('--borrador'), fps = borrador ? 30 : 60, dir = 'tmp/trailer/ui' + (borrador ? '_b' : '');
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const nav = await chromium.launch({ channel: 'chrome', headless: true }), p = await nav.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: borrador ? .5 : 4 / 3 });
p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 300)));
await p.goto(pathToFileURL('output/Interfaz/La-cuerda.html').href + '#elegir');
await p.addStyleTag({ content: `html,body,#juego{background:transparent!important}#barra,.recitar .mandos,.tablero{display:none!important}*{cursor:none!important}.recitar{padding-bottom:26px!important}.verso{transition:color .25s}.verso.dicho q{text-shadow:0 0 18px rgb(243 187 88/.55)}` });
await p.evaluate(async () => { await document.fonts.ready; for (const c of document.querySelectorAll('.carta.sel')) document.querySelector(`[data-carta="${c.dataset.carta}"]`)?.click(); });
await p.evaluate(() => { for (const c of [...document.querySelectorAll('.carta.sel')]) document.querySelector(`button[data-carta="${c.dataset.carta}"].sel`)?.click(); });
await p.waitForTimeout(600);
const HAZ = {
  carta: (k) => document.querySelector(`#juego button[data-carta="${k}"]`).click(), ver: (k) => document.querySelector(`#juego [data-zoom="${k}"]`).dispatchEvent(new PointerEvent('pointerover', { bubbles: true })), nover: () => document.querySelector('#juego').dispatchEvent(new PointerEvent('pointerleave')),
  boton: (v) => document.querySelector(`#juego [data-va="${v}"]`).click(), mitad: (m) => document.querySelector(`#juego [data-usa="${m}"]`).click(),
};
let n = 0, lista = '', previa = null, antes = null; const n0 = Math.round(seg * fps), por = [...pasos].sort((a, b) => a.t - b.t);
for (let k = 0; k < n0; k++) {
  const t = k / fps; let cambio = k === 0;
  while (por.length && por[0].t <= t) { const { haz, con } = por.shift(); await p.evaluate(`(${HAZ[haz]})(${JSON.stringify(con ?? null)})`); cambio = true; }
  const vivas = await p.evaluate((t) => {
    const m = (window.__desde ??= new Map()); let v = 0;
    for (const a of document.getAnimations()) { if (!m.has(a)) { m.set(a, t); a.pause(); } const s = (t - m.get(a)) * 1000, f = a.effect.getComputedTiming().endTime; if (Number.isFinite(f) && s >= f) a.finish(); else { a.currentTime = s; v++; } }
    const e = Math.min(1, t / .45), s = 1 - (1 - e) ** 3; const j = document.querySelector('#juego'); j.style.opacity = s; return v + (e < 1 ? 1 : 0);
  }, t);
  if (cambio || vivas || antes) { previa = `${String(n++).padStart(5, '0')}.png`; await p.screenshot({ path: `${dir}/${previa}`, omitBackground: true, animations: 'allow' }); }
  antes = vivas; lista += `file '${previa}'\nduration ${1 / fps}\n`;
}
await nav.close(); writeFileSync(`${dir}/lista.txt`, lista + `file '${previa}'\n`);
const bien = await unir(dir, fps);
console.log('interfaz', seg, 's', n, 'imágenes distintas', bien ? 'lista' : 'falló');
