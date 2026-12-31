// Junta la maqueta del panel de partidas con las vistas del juego y las fuentes. Se abre sin servidor.
// Uso, desde la raíz del proyecto: node output/Interfaz/fuente/generar-partidas.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const aqui = dirname(fileURLToPath(import.meta.url)), raiz = resolve(aqui, '../../..');
const b64 = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`, webp = async (s, q) => b64(await s.webp({ quality: q }).toBuffer(), 'image/webp');
const fuente = (familia, paquete, peso) => `@font-face{font-family:${familia};font-weight:${peso};src:url("${b64(readFileSync(join(raiz, `node_modules/@fontsource/${paquete}/files/${paquete}-latin-${peso}-normal.woff2`)), 'font/woff2')}") format('woff2')}`;
const css = [fuente('Fell', 'im-fell-double-pica', 400), fuente('Alegreya', 'alegreya-sans', 400), fuente('Alegreya', 'alegreya-sans', 700)];
for (const l of ['portada', 'niebla', 'taberna', 'bosque']) css.push(`.l-${l}{background-image:url(${await webp(sharp(join(aqui, `lugar-${l}.webp`)), 80)})}`);
const caras = { baluarte: [206, 0, 260], cronista: [335, 10, 230], ballestera: [190, 70, 230], velada: [135, 20, 220] }; // las mismas de La cuerda
for (const [id, [left, top, w]] of Object.entries(caras)) css.push(`.r-${id}{background-image:url(${await webp(sharp(join(raiz, `public/arte/${id}.webp`)).extract({ left, top, width: w, height: w }).resize(240), 84)})}`);
const pagina = readFileSync(join(aqui, 'partidas.html'), 'utf8').replace('/*FUENTES*/', () => css.join('\n'));
writeFileSync(join(aqui, '..', 'Partidas.html'), pagina);
console.log('Partidas.html', (pagina.length / 1e6).toFixed(1) + ' MB');
