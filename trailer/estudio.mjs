// El estudio: abre una página del juego sin ventana, le quita el reloj y la dibuja cuadro por cuadro.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.USERPROFILE + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
export const SITIO = 'http://localhost:5290/';
export const FF = 'tmp/cerco-video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';
export const ANCHO = 1920, ALTO = 804;

export async function abrir(ruta, { densidad = 2, ancho = ANCHO, alto = ALTO, listo } = {}) {
  const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const p = await nav.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: densidad });
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 400)));
  p.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('>')) console.log(m.text().slice(0, 500)); });
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), ahora = performance.now.bind(performance);
    let fijo = null, fns = new Map(), id = 1e6;
    window.requestAnimationFrame = (f) => { if (fijo === null) return raf((t) => (fijo === null ? f(t) : fns.set(++id, f))); fns.set(++id, f); return id; };
    window.cancelAnimationFrame = (i) => fns.delete(i);
    performance.now = () => fijo ?? ahora();
    let s = 7; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    window.__reloj = { parar() { fijo = ahora(); }, paso(ms) { fijo += ms; const l = [...fns.values()]; fns.clear(); for (const f of l) f(fijo); } };
  });
  await p.goto(SITIO + ruta, { waitUntil: 'domcontentloaded' });
  if (listo) await p.waitForFunction(listo, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => __reloj.parar());
  await p.waitForTimeout(100);
  return { nav, p };
}
/** Avanza `n` cuadros de `ms` y devuelve el lienzo como JPEG. */
export async function foto(p, sel, w, h, ms = 1000 / 60, n = 1) {
  const s = await p.evaluate(({ sel, w, h, ms, n }) => {
    for (let i = 0; i < n; i++) { window.__antes?.(ms / 1000); __reloj.paso(ms); }
    const c = (window.__cap ??= document.createElement('canvas')); if (c.width !== w) { c.width = w; c.height = h; }
    const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; x.drawImage(document.querySelector(sel), 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.96).slice(23);
  }, { sel, w, h, ms, n });
  return Buffer.from(s, 'base64');
}
export const guardar = (f, b) => { mkdirSync(f.replace(/[^/]*$/, ''), { recursive: true }); writeFileSync(f, b); };
