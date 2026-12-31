// Graba los planos de una escena: node trailer/grabar.mjs <escena> [ids separados por coma] [--borrador]
// Cada escena está en trailer/escenas/<escena>.js y dice su página, y qué pasa y qué ve la cámara en cada plano.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { abrir, FF } from './estudio.mjs';
import { paginas } from './paginas.mjs';

const [escena, cuales = ''] = process.argv.slice(2).filter((a) => !a.startsWith('--')), borrador = process.argv.includes('--borrador');
const donde = `tmp/trailer/${borrador ? 'borrador' : 'planos'}`; mkdirSync(donde, { recursive: true });
const pagina = paginas[escena];
const ids = cuales ? cuales.split(',') : pagina.planos;
let abierta = null, forma = '';
for (const id of ids) {
  const ancha = (pagina.todoAbierto || pagina.abiertos?.includes(id)), alto = ancha ? 1080 : 804;
  if (!abierta || forma !== String(ancha) || pagina.solos) { // el tamaño se decide al abrir
    if (abierta) await abierta.nav.close();
    abierta = await abrir(pagina.ruta, { alto, densidad: borrador ? 1 : 2, listo: pagina.listo }); forma = String(ancha);
    await abierta.p.evaluate(async (e) => { window.G = await import(`/trailer/escenas/${e}.js`); await G.preparar(); }, escena);
  }
  const { p } = abierta, fps = borrador ? 30 : 60, w = borrador ? 960 : 2560, h = Math.round(w * alto / 1920 / 2) * 2, t0 = Date.now();
  const seg = await p.evaluate(async (id) => { window.__plano = G.planos[id]; const { reloj } = await import('/trailer/reloj.js'); reloj.t = 0; reloj.sonidos.length = 0; const r = await __plano.empieza?.(); return r ?? __plano.seg; }, id);
  const antes = await p.evaluate((id) => G.planos[id].antes ?? 0, id); // lo que ocurre antes de que empiece la toma
  const ff = spawn(FF, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', borrador ? '20' : '9', '-pix_fmt', 'yuv444p', '-r', String(fps), `${donde}/${id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(seg * fps), salta = Math.round(antes * fps);
  for (let k = -salta; k < n; k++) {
    const s = await p.evaluate(({ w, h, ms, ve, lienzo }) => {
      window.__antes?.(ms / 1000); __reloj.paso(ms); if (!ve) return '';
      const c = (window.__cap ??= document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; x.drawImage(document.querySelector(lienzo), 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.97).slice(23);
    }, { w, h, ms: 1000 / fps, ve: k >= 0, lienzo: pagina.lienzo });
    if (k >= 0 && !ff.stdin.write(Buffer.from(s, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end(); await once(ff, 'close');
  const datos = await p.evaluate(async () => { const { reloj } = await import('/trailer/reloj.js'); return { sonidos: reloj.sonidos, puntos: window.__puntos ?? null }; });
  writeFileSync(`${donde}/${id}.json`, JSON.stringify({ id, seg, antes, ...datos }, null, 1));
  console.log(id, seg.toFixed(2) + ' s', datos.sonidos.length + ' sonidos', ((Date.now() - t0) / 1000).toFixed(0) + ' s de grabación');
}
await abierta.nav.close();
