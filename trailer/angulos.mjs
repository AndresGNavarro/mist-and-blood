// Hoja de ángulos: congela un conjuro en varios momentos y lo fotografía desde varias cámaras, para elegir.
// node trailer/angulos.mjs <plaza|bosque> <plano:seg,seg,seg> …   Sale en tmp/trailer/angulos/<plano>.jpg (columnas: cámaras; filas: momentos)
import { mkdirSync, writeFileSync } from 'node:fs';
import { abrir } from './estudio.mjs';
import { paginas } from './paginas.mjs';
const [escena, ...lista] = process.argv.slice(2), pagina = paginas[escena], CAM = {
  frente: [[3.2, .5, 3.4], [.8, 1.2, 0], 36], cenital: [[.9, 6.8, 2.0], [1.1, 0, 0], 40], enemigo: [[5.4, 1.5, 1.0], [0, 1.3, 0], 38], hombro: [[-2.4, 1.8, 1.4], [2.5, 1, 0], 40],
  lado: [[1.4, 1, 6], [1.4, 1.2, 0], 42], suelo: [[1.3, .16, 2.3], [.6, 1.6, 0], 55], detras: [[1.4, 1.4, -5], [1.4, 1.1, 0], 42], grua: [[4.6, 3.8, 4.6], [.8, .6, 0], 38],
};
mkdirSync('tmp/trailer/angulos', { recursive: true });
const { p, nav } = await abrir(pagina.ruta, { alto: 1080, densidad: 1, listo: pagina.listo });
await p.evaluate(async (e) => { window.G = await import(`/trailer/escenas/${e}.js`); await G.preparar(); }, escena);
for (const q of lista) { const [id, ts] = q.split(':'), momentos = ts.split(',').map(Number);
  const jpg = await p.evaluate(async ({ id, momentos, CAM, lienzo }) => {
    const { reloj } = await import('/trailer/reloj.js'); reloj.t = 0; reloj.sonidos.length = 0; await G.planos[id].empieza?.(); E.ritmo = () => 1; E.zoom = false; E.tiembla = 0;
    const O = globalThis.__origen, en = (v) => v.map((x, i) => x + O[i]), w = 480, h = 270, C = Object.entries(CAM), c = Object.assign(document.createElement('canvas'), { width: w * C.length, height: h * momentos.length }), x = c.getContext('2d'); x.font = '18px monospace';
    for (const [f, m] of momentos.entries()) { while (reloj.t < m - .001) { __antes(1 / 30); if (reloj.t >= m - .034) break; __reloj.paso(1000 / 30); }
      for (const [k, [n, [de, a, lente]]] of C.entries()) { E.camara = () => ({ de: en(de), a: en(a), lente }); __reloj.paso(.001); x.drawImage(document.querySelector(lienzo), k * w, f * h, w, h); x.fillStyle = '#ff0'; x.fillText(`${id} ${m} ${n}`, k * w + 6, f * h + 18); } }
    return c.toDataURL('image/jpeg', .85).slice(23);
  }, { id, momentos, CAM, lienzo: pagina.lienzo });
  writeFileSync(`tmp/trailer/angulos/${id}.jpg`, Buffer.from(jpg, 'base64')); console.log(id); }
await nav.close();
