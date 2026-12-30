// Página para comparar las propuestas de color del Cronista: el mismo mazo con cada paleta de paletas.json.
// Usa los recursos de Plantilla.html, sin las cartas de referencia.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url)),
  leer = (r) => readFileSync(join(aqui, r), 'utf8'),
  salida = resolve(aqui, '../../output/Cronista');
const plantilla = readFileSync(join(salida, 'Plantilla.html'), 'utf8');
const recursos = JSON.parse(plantilla.match(/<script[^>]*id="recursos"[^>]*>([\s\S]*?)<\/script>/)[1]);
delete recursos.referencias;
const fuentes = [...plantilla.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).join('\n');
const paletas = [{ id: 'anterior', nombre: 'Anterior', idea: 'La primera: fondo y oro del Baluarte, con estandarte violeta.', paleta: {} }, ...JSON.parse(leer('paletas.json'))];
const seguro = (v) => JSON.stringify(v).replaceAll('<', '\\u003c');
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Colores para el Cronista</title>
<style>${fuentes}
${leer('../baluarte/carta.css')}
body{margin:0;background:#0d1a23;color:#fff3dc;font:500 18px/1.45 Alegreya,serif}
header{position:sticky;top:0;z-index:1;background:#0d1a23;border-bottom:1px solid #3a4a55;padding:20px 28px 16px}
h1{font:400 32px/1.1 Fell,serif;margin:0 0 14px}
fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:10px}legend{padding:0;margin-bottom:8px;color:#c8d2d6}
label{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 16px 0 10px;border:1px solid #4a5b66;border-radius:6px;cursor:pointer}
label:has(:checked){border-color:#e4be80;background:#1b2d39}label:has(:focus-visible){outline:2px solid #fff3dc;outline-offset:2px}
input{position:absolute;opacity:0}i{display:flex;border-radius:4px;overflow:hidden}i b{width:14px;height:26px}
p{margin:12px 0 0;color:#dce7e7}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:22px;padding:26px 28px 40px}
</style></head><body><header><h1>Colores para el Cronista</h1><fieldset><legend>Elige una propuesta</legend></fieldset><p aria-live="polite"></p></header><main></main>
<script id="recursos" type="application/json">${seguro(recursos)}</script>
<script id="paletas" type="application/json">${seguro(paletas)}</script>
<script>'use strict';
${leer('../baluarte/datos.js')}
${leer('../baluarte/dibujo.js')}
const paletas = JSON.parse(document.querySelector('#paletas').textContent), mazo = comprobarMazo(recursos.origen);
const grupo = document.querySelector('fieldset');
function muestra(p) {
  usaPaleta(p.paleta);
  document.querySelector('main').innerHTML = mazo.cartas.map((f, i) => carta(f, p.id + i).svg).join('');
  document.querySelector('p').textContent = p.idea;
  history.replaceState(null, '', '#' + p.id);
}
for (const p of paletas) {
  usaPaleta(p.paleta);
  grupo.insertAdjacentHTML('beforeend', '<label><input type="radio" name="paleta" value="' + p.id + '"><i>' + [color.fondo, color.alto, color.metal, color.tonos[1]].map((v) => '<b style="background:' + v + '"></b>').join('') + '</i>' + p.nombre + '</label>');
}
grupo.addEventListener('change', (e) => muestra(paletas.find((p) => p.id === e.target.value)));
Promise.all([document.fonts.load('400 50px Fell'), ...[400, 500, 700, 800].map((p) => document.fonts.load(p + ' 30px Alegreya'))]).then(() => {
  const p = paletas.find((x) => '#' + x.id === location.hash) ?? paletas.find((x) => x.id === 'visperas');
  grupo.querySelector('[value=' + p.id + ']').checked = true;
  muestra(p);
});
</script></body></html>`;
writeFileSync(join(salida, 'Colores.html'), html);
console.log('Colores.html', Math.round(html.length / 1024) + ' KB');
