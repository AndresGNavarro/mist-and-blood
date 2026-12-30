// Junta la maqueta, el tablero, las cartas y las fuentes en Propuestas.html (las tres propuestas) y La-cuerda.html (la elegida). Se abren sin servidor.
// Uso, desde la raíz del proyecto: node output/Interfaz/fuente/generar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { TRAZOS } from '../../../impresion/iconos.ts';

const aqui = dirname(fileURLToPath(import.meta.url)), raiz = resolve(aqui, '../../..');
const b64 = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;
const webp = async (s, q = 84) => b64(await s.webp({ quality: q }).toBuffer(), 'image/webp');
const fuente = (familia, paquete, peso) => `@font-face{font-family:${familia};font-weight:${peso};src:url("${b64(readFileSync(join(raiz, `node_modules/@fontsource/${paquete}/files/${paquete}-latin-${peso}-normal.woff2`)), 'font/woff2')}") format('woff2')}`;
const clases = [];
for (const n of [1, 2, 3]) clases.push(`.v${n} .tablero{background-image:url(${await webp(sharp(join(aqui, `tablero-${n}.webp`)), 82)})}`);
// Las cartas salen de la lámina del mazo: dos filas de cinco, con 24 px entre ellas.
const mazo = JSON.parse(readFileSync(join(raiz, 'impresion/baluarte/mazo.json'), 'utf8')).cartas;
const lamina = join(raiz, 'output/Baluarte/Cartas-furia.png');
for (const [i, c] of mazo.entries()) {
  const s = sharp(lamina).extract({ left: 24 + (i % 5) * 654, top: 24 + Math.floor(i / 5) * 899, width: 630, height: 875 });
  clases.push(`.k${c.iniciativa}{background-image:url(${await webp(s, 88)})}`);
}
const caras = {
  baluarte: ['public/arte/baluarte.webp', 206, 0, 260], cronista: ['public/arte/cronista.webp', 335, 10, 230],
  ballestera: ['public/arte/ballestera.webp', 190, 70, 230], velada: ['public/arte/velada.webp', 135, 20, 220],
  jefe: ['output/bandidos/par.jpg', 925, 410, 220], bandidos: ['output/bandidos/par.jpg', 245, 545, 200],
};
for (const [id, [f, left, top, w]] of Object.entries(caras)) clases.push(`.r-${id}{background-image:url(${await webp(sharp(join(raiz, f)).extract({ left, top, width: w, height: w }).resize(240))})}`);
for (const [heroe, capas] of Object.entries({ baluarte: ['metal', 'brasa', 'magma'], cronista: ['metal', 'gemas'] }))
  for (const capa of capas) clases.push(`.marco.${heroe} .${capa}{background-image:url(${b64(readFileSync(join(aqui, `marco-${heroe}-${capa}.webp`)), 'image/webp')})}`);
// Qué imágenes lleva cada página, para que no cargue con las que no usa
const USA = { 'Propuestas.html': (c) => !/^\.marco/.test(c), 'La-cuerda.html': (c) => !/^\.v[23] |^\.marco\.cronista/.test(c), 'Marcos.html': (c) => /^\.v1 |^\.marco|^\.r-(baluarte|cronista)/.test(c) };
const datos = { trazos: TRAZOS, cartas: mazo, puntos: JSON.parse(readFileSync(join(aqui, 'puntos.json'), 'utf8')), reglas: JSON.parse(readFileSync(join(raiz, 'src/datos/reglas.json'), 'utf8')), enemigos: JSON.parse(readFileSync(join(raiz, 'src/datos/enemigos.json'), 'utf8')) };
const css = [fuente('Fell', 'im-fell-double-pica', 400), ...[400, 500, 700, 800].map((p) => fuente('Alegreya', 'alegreya-sans', p))].join('');
for (const [de, a] of [['maqueta.html', 'Propuestas.html'], ['cuerda.html', 'La-cuerda.html'], ['marcos.html', 'Marcos.html']]) {
  const suyas = clases.filter(USA[a]);
  const pagina = readFileSync(join(aqui, de), 'utf8')
    .replace('/*FUENTES*/', () => css + suyas.join('\n'))
    .replace('/*DATOS*/', () => `const DATOS=${JSON.stringify(datos)};`);
  writeFileSync(join(aqui, '..', a), pagina);
  console.log(a, (pagina.length / 1e6).toFixed(1) + ' MB');
}
