// Empaqueta el editor, la ficha del héroe y los datos para abrirlos sin servidor.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '../..');
const leer = (ruta) => readFileSync(join(aqui, ruta), 'utf8');
const archivo = (ruta, mime) => 'data:' + mime + ';base64,' + readFileSync(join(raiz, ruta)).toString('base64');
const font = (familia, paquete, peso) => {
  const arch = archivo(
    `node_modules/@fontsource/${paquete}/files/${paquete}-latin-${peso}-normal.woff2`,
    'font/woff2',
  );
  return `@font-face{font-family:${familia};font-style:normal;font-weight:${peso};src:url("${arch}") format('woff2')}`;
};
const fuentes =
  font('Fell', 'im-fell-double-pica', 400) +
  [400, 500, 700, 800].map((p) => font('Alegreya', 'alegreya-sans', p)).join('') +
  '/*' +
  ['alegreya-sans', 'im-fell-double-pica']
    .map((p) => leer('../../node_modules/@fontsource/' + p + '/LICENSE'))
    .join('\n') +
  '*/';
const emblema = JSON.parse(leer('../../src/datos/simbolos.json')).baluarte;
const campana = leer('../../public/logo.svg')
  .replace(/^.*?<path /, '<path ')
  .replace(/<\/svg>\s*$/, '')
  .replace('#efe6d4', '#f6d491')
  .replace('#d8342c', '#dd5942');
const recursos = {
  origen: JSON.parse(leer('mazo.json')),
  emblema,
  campana,
  arte: archivo('impresion/baluarte/fila-de-bronce.png', 'image/png'),
};
const partes = {
  RECURSOS: JSON.stringify(recursos).replaceAll('<', '\\u003c'),
  JUEGO: leer('../../public/titulo.svg').replace('<svg ', '<svg class="juego" '),
  SIMBOLO:
    '<svg class="simbolo" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' +
    emblema +
    '"/></svg>',
  FUENTES: fuentes + leer('carta.css'),
  ESTILO: leer('editor.css'),
  CODIGO: ['datos.js', 'dibujo.js', 'editor.js'].map(leer).join('\n'),
};
const salida = join(raiz, 'output/Baluarte');
mkdirSync(salida, { recursive: true });
const html = leer('base.html').replace(/\{\{([A-Z]+)\}\}/g, (_, id) => {
  if (!(id in partes)) throw new Error('Falta la parte ' + id);
  return partes[id];
});
writeFileSync(join(salida, 'Plantilla.html'), html);
console.log('Plantilla del Baluarte generada en', salida);
