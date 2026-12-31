// Empaqueta el editor, la ficha de cada héroe y sus datos para abrirlos sin servidor.
// La plantilla es común: los archivos de esta carpeta sirven también para los mazos de los demás héroes.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRAZOS } from '../iconos.ts';
import sharp from 'sharp';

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
const simbolos = JSON.parse(leer('../../src/datos/simbolos.json'));
const campana = leer('../../public/logo.svg')
  .replace(/^.*?<path /, '<path ')
  .replace(/<\/svg>\s*$/, '')
  .replace('#efe6d4', '#f6d491')
  .replace('#d8342c', '#dd5942');
// Remolino es el nombre vigente de la ficha que los iconos del manual guardan como polvo.
const elementos = ['fuego', 'agua', 'tierra', 'aire', 'luz', 'oscuridad', 'vapor', 'lodo', 'incendio', 'lava', 'escarcha'];
// Los que tienen icono en la página «Los estados» del manual.
const estados = ['aturdido', 'inmovil', 'silencio', 'herido', 'veneno', 'sigilo', 'ventaja', 'desventaja'];
const comunes = {
  trazos: { ...Object.fromEntries([...elementos, ...estados].map((e) => [e, TRAZOS[e]])), remolino: TRAZOS.polvo },
  campana,
};
// Incrustar la marca a escala de cabecera mantiene el editor autónomo.
const titulo = await sharp(join(raiz, 'public/titulo.webp')).resize(390).webp({ quality: 92 }).toBuffer();
const partes = {
  JUEGO: `<img class="juego" alt="Mist &amp; Blood" src="data:image/webp;base64,${titulo.toString('base64')}">`,
  FUENTES: fuentes + leer('carta.css'),
  ESTILO: leer('editor.css'),
  CODIGO: ['datos.js', 'dibujo.js', 'editor.js'].map(leer).join('\n'),
};
// Lo que distingue a cada héroe: colores del estandarte, encuadre de su lámina y de dónde salen sus cartas de referencia.
const heroes = {
  baluarte: {
    nombre: 'Baluarte',
    de: 'del Baluarte',
    tonos: ['#41111d', '#842b37', '#732131', '#4a131c'],
    orilla: '#291116',
    sombra: '#3f111b',
    runa: '#762333',
    // Se acerca al casco y al torso.
    encuadre: 'x="-44" y="-9" width="704" height="397"',
    arte: 'impresion/baluarte/baluarte.jpg',
    salida: 'output/Baluarte',
    referencias: 'trail-of-ashes/vq/toa-',
  },
  cronista: {
    nombre: 'Cronista',
    de: 'del Cronista',
    tonos: ['#1b193b', '#504e92', '#383469', '#191736'],
    orilla: '#12112a',
    sombra: '#1b1940',
    runa: '#45418c',
    encuadre: 'x="0" y="-6" width="630" height="355"',
    // Fondo, letra y metal de sus cartas. Las demás propuestas siguen en ese archivo.
    paleta: JSON.parse(leer('../cronista/paletas.json')).find((p) => p.id === 'visperas').paleta,
    arte: 'impresion/cronista/cronista.jpg',
    salida: 'output/Cronista',
    referencias: 'gloomhaven/el/gh-',
  },
};
// `guardado` nombra la copia local del navegador. Cada mazo conserva la suya aunque cambie de página:
// el de Furia se abría antes en Prueba-furia.html y el 1.0, en Plantilla.html.
// Las cartas de referencia se leen de dataGloomGames, junto al proyecto, y van dentro del HTML:
// el panel de la app abre la página sin acceso a otras carpetas. Con --sin-referencias no se incluyen.
const wiki = resolve(raiz, '../dataGloomGames/worldhaven/images/character-ability-cards');
const referenciasDe = (mazo, prefijo) => {
  const imagenes = {};
  if (process.argv.includes('--sin-referencias')) return imagenes;
  for (const { original } of mazo.cartas) {
    if (!original) continue;
    const ruta = join(wiki, prefijo + original + '.png');
    if (existsSync(ruta)) imagenes[original] = 'data:image/png;base64,' + readFileSync(ruta).toString('base64');
    else console.warn('Falta la carta de referencia', ruta);
  }
  return imagenes;
};
const ediciones = [
  {
    heroe: 'baluarte',
    mazo: 'mazo.json',
    anteriores: 'textos-anteriores.json',
    pagina: 'Plantilla.html',
    guardado: 'Prueba-furia.html',
    archivo: 'Mazo-Baluarte.json',
    titulo: 'Cartas del Baluarte',
    nota:
      'Nueve cartas de nivel 1 de fuego y tierra, y la Furia, adaptadas al manual 1.37. ' +
      'El editor trabaja con una copia independiente del juego.',
  },
  {
    heroe: 'baluarte',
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
  {
    heroe: 'cronista',
    mazo: '../cronista/mazo.json',
    anteriores: '../cronista/textos-anteriores.json',
    pagina: 'Plantilla.html',
    guardado: 'Plantilla.html',
    archivo: 'Mazo-Cronista.json',
    titulo: 'Cartas del Cronista',
    nota:
      'Diez cartas de nivel 1 de fuego, agua, tierra y aire, adaptadas al manual 1.37. ' +
      'El editor trabaja con una copia independiente del juego.',
  },
];
for (const e of ediciones) {
  const origen = JSON.parse(leer(e.mazo)),
    { arte, salida: carpeta, referencias, ...heroe } = heroes[e.heroe],
    emblema = simbolos[e.heroe],
    salida = join(raiz, carpeta);
  mkdirSync(salida, { recursive: true });
  const recursos = { origen, heroe: { id: e.heroe, ...heroe }, emblema, arte: archivo(arte, 'image/jpeg'), ...(e.anteriores && { anteriores: JSON.parse(leer(e.anteriores)) }), archivo: e.archivo, pagina: e.pagina, guardado: e.guardado, referencias: referenciasDe(origen, referencias), ...comunes };
  const todo = {
    ...partes,
    RECURSOS: JSON.stringify(recursos).replaceAll('<', '\\u003c'),
    TITULO: e.titulo,
    DE: heroe.de,
    SIMBOLO:
      '<svg class="simbolo" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' +
      emblema +
      '"/></svg>',
    ORIGEN: e.nota,
  };
  const html = leer('base.html').replace(/\{\{([A-Z]+)\}\}/g, (_, id) => {
    if (!(id in todo)) throw new Error('Falta la parte ' + id);
    return todo[id];
  });
  writeFileSync(join(salida, e.pagina), html);
  console.log(e.pagina + ' generada en', salida);
}
