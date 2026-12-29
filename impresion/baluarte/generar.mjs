// Empaqueta el editor, la ficha del héroe y los datos para abrirlos sin servidor.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRAZOS } from '../iconos.ts';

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
// Remolino es el nombre vigente de la ficha que los iconos del manual guardan como polvo.
const elementos = ['fuego', 'agua', 'tierra', 'aire', 'luz', 'oscuridad', 'vapor', 'lodo', 'incendio', 'lava', 'escarcha'];
const comunes = {
  trazos: { ...Object.fromEntries(elementos.map((e) => [e, TRAZOS[e]])), remolino: TRAZOS.polvo },
  emblema,
  campana,
  arte: archivo('impresion/baluarte/baluarte.jpg', 'image/jpeg'),
};
const partes = {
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
// `guardado` nombra la copia local del navegador. Cada mazo conserva la suya aunque cambie de página:
// el de Furia se abría antes en Prueba-furia.html y el 1.0, en Plantilla.html.
// Las cartas de referencia se leen de dataGloomGames, junto al proyecto, y van dentro del HTML:
// el panel de la app abre la página sin acceso a otras carpetas. Con --sin-referencias no se incluyen.
const carpeta = resolve(raiz, '../dataGloomGames/worldhaven/images/character-ability-cards/trail-of-ashes/vq');
const referenciasDe = (mazo) => {
  const imagenes = {};
  if (process.argv.includes('--sin-referencias')) return imagenes;
  for (const { original } of mazo.cartas) {
    if (!original) continue;
    const ruta = join(carpeta, 'toa-' + original + '.png');
    if (existsSync(ruta)) imagenes[original] = 'data:image/png;base64,' + readFileSync(ruta).toString('base64');
    else console.warn('Falta la carta de referencia', ruta);
  }
  return imagenes;
};
const ediciones = [
  {
    mazo: 'mazo.json',
    anteriores: 'textos-anteriores.json',
    pagina: 'Plantilla.html',
    guardado: 'Prueba-furia.html',
    archivo: 'Mazo-Baluarte.json',
    titulo: 'Cartas del Baluarte',
    nota:
      'Nueve cartas de nivel 1 de fuego y tierra, y la Furia, adaptadas al manual 1.26. ' +
      'El editor trabaja con una copia independiente del juego.',
  },
  {
    mazo: 'mazo-1.0.json',
    anteriores: 'textos-anteriores.json',
    pagina: 'Mazo-1.0.html',
    guardado: 'Plantilla.html',
    archivo: 'Mazo-Baluarte-1.0.json',
    titulo: 'Baluarte · Mazo 1.0',
    nota:
      'Mazo anterior, guardado para consulta. Los ocho nombres y las iniciativas proceden del mazo 1.0. ' +
      'Fila de bronce usa el conjuro del manual 1.6. Los cambios se guardan aparte de los del mazo actual.',
  },
];
for (const e of ediciones) {
  const origen = JSON.parse(leer(e.mazo));
  const recursos = { origen, ...(e.anteriores && { anteriores: JSON.parse(leer(e.anteriores)) }), archivo: e.archivo, pagina: e.pagina, guardado: e.guardado, referencias: referenciasDe(origen), ...comunes };
  const todo = {
    ...partes,
    RECURSOS: JSON.stringify(recursos).replaceAll('<', '\\u003c'),
    TITULO: e.titulo,
    ORIGEN: e.nota,
  };
  const html = leer('base.html').replace(/\{\{([A-Z]+)\}\}/g, (_, id) => {
    if (!(id in todo)) throw new Error('Falta la parte ' + id);
    return todo[id];
  });
  writeFileSync(join(salida, e.pagina), html);
  console.log(e.pagina + ' generada en', salida);
}
