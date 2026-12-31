// Los sonidos de un personaje, sin gastar créditos: calcula el costo, agrega las capas y mide lo que Claude no puede oír.
//   node sonido.mjs costo PROPUESTA.json      cuántas tomas y créditos serían, contando las que otra sesión tenga pendientes
//   node sonido.mjs agregar PROPUESTA.json    las pone en src/datos/capas.json; después `npm run capas` las genera y SÍ gasta
//   node sonido.mjs forma PREFIJO             cómo es cada toma por dentro: graves, agudos y su fuerza cada décima de segundo
//   node sonido.mjs mezcla CLAVE [CLAVE…]     junta las capas de cada movimiento de src/mundo/sonido_CLAVE.ts y mide el resultado
// La propuesta tiene la misma forma que capas.json: {"clave_paso": {"segundos": 1, "corte": [60, 12000], "usa": [1, 2], "pide": ["…", "…"]}}
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CAPAS = 'src/datos/capas.json', PRECIO = 10, [que, ...resto] = process.argv.slice(2), capas = JSON.parse(readFileSync(CAPAS, 'utf8'));
const falla = (m) => { console.error(m); process.exit(1); };
const medir = (orden, datos) => { const r = spawnSync(resolve('../lengua-arcana-voz/entorno/Scripts/python.exe'), [fileURLToPath(new URL('sonido.py', import.meta.url)), orden], { input: JSON.stringify(datos), stdio: ['pipe', 'inherit', 'inherit'] }); if (r.status) process.exit(1); };
const propuesta = () => {
  const p = JSON.parse(readFileSync(resto[0] ?? falla('Falta el archivo de la propuesta'), 'utf8'));
  for (const [k, v] of Object.entries(p)) {
    if (k in capas) falla(`«${k}» ya existe en ${CAPAS}: cámbiale el nombre`);
    if (!(v.segundos >= .5) || v.corte?.length !== 2 || !v.pide?.length || !v.usa?.length || v.usa.some((i) => !v.pide[i - 1])) falla(`A «${k}» le falta algo: segundos, corte, pide y usa`);
  }
  return p;
};
const suma = (lista) => lista.reduce((s, v) => s + v.segundos * PRECIO, 0);

if (que === 'costo') {
  const p = Object.entries(propuesta()), nuevas = p.flatMap(([, v]) => v.pide.map(() => v));
  for (const [k, v] of p) console.log(`${k.padEnd(20)} ${v.pide.length} × ${v.segundos} s = ${v.pide.length * v.segundos * PRECIO}`);
  console.log(`TOTAL ${nuevas.length} tomas, unos ${Math.round(suma(nuevas))} créditos`);
  // `npm run capas` hace todo lo que falte, también lo de otra sesión: hay que saberlo antes de pedir permiso
  const ajenas = Object.entries(capas).filter(([, v]) => v.pide).flatMap(([k, v]) => v.pide.flatMap((_, i) => (existsSync(`tmp/capas/${k}-${i + 1}.wav`) || (v.usa.includes(i + 1) && existsSync(`public/sonidos/capas/${k}-${i + 1}.mp3`)) ? [] : [{ n: `${k}-${i + 1}`, segundos: v.segundos }])));
  if (ajenas.length) console.log(`OJO: también se generarían ${ajenas.map((a) => a.n).join(', ')}, unos ${Math.round(suma(ajenas))} créditos más`);
} else if (que === 'agregar') {
  const p = propuesta(), texto = readFileSync(CAPAS, 'utf8'), nl = texto.includes('\r\n') ? '\r\n' : '\n';
  const linea = ([k, { pide, ...v }]) => `  "${k}": {${Object.entries(v).map(([c, d]) => `"${c}": ${JSON.stringify(d).replaceAll(',', ', ')}`).join(', ')}, "pide": [${nl}${pide.map((t) => `    ${JSON.stringify(t)}`).join(`,${nl}`)}${nl}  ] },${nl}`;
  const nuevo = texto.replace(/^\{\r?\n/, () => `{${nl}${Object.entries(p).map(linea).join('')}`);
  if (Object.keys(JSON.parse(nuevo)).length !== Object.keys(capas).length + Object.keys(p).length) falla('No se pudo agregar: revisa capas.json');
  writeFileSync(CAPAS, nuevo); console.log(`${Object.keys(p).length} capas agregadas. Ahora corre: npm run capas`);
} else if (que === 'forma') {
  const tomas = Object.entries(capas).filter(([k]) => k.startsWith(resto[0] ?? falla('Falta el prefijo'))).flatMap(([k, v]) => v.usa.map((i) => `${k}-${i}`));
  if (!tomas.length) falla(`Ninguna capa empieza con «${resto[0]}»`); medir('forma', tomas);
} else if (que === 'mezcla') {
  const plan = {}; Math.random = () => .5; // sin azar, para que dos mediciones se puedan comparar
  for (const clave of resto.length ? resto : [falla('Falta la clave')]) {
    const { SONIDO } = await import(pathToFileURL(resolve(`src/mundo/sonido_${clave}.ts`)).href); mkdirSync(join('tmp/modelos-3d', clave, 'sonido'), { recursive: true });
    for (const [gesto, corre] of Object.entries(SONIDO)) {
      const va = {}, cola = [], suena = []; let ya = 0;
      corre({ ritmo: 1, en: (t, f) => cola.push([t, f]) }, { suena: (n, como) => { const { usa } = capas[n], i = va[n] ?? 0; va[n] = i + 1; suena.push({ t: ya, archivo: `${n}-${usa[i % usa.length]}`, ...como }); }, agacha() {}, tensa() {} });
      for (const [t, f] of cola.sort((a, b) => a[0] - b[0])) { ya = t; f(); }
      plan[`${clave} ${gesto}`] = { sale: join('tmp/modelos-3d', clave, 'sonido', `${gesto}.wav`), suena };
    }
  }
  medir('mezcla', plan);
} else falla('Uso: node sonido.mjs costo|agregar PROPUESTA.json, forma PREFIJO o mezcla CLAVE');
