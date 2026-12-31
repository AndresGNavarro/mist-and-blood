// Desde la raíz: node impresion/cronista/cerco/generar.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const carpeta = 'impresion/cronista/cerco/';
const json = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));
const carta = json('impresion/cronista/mazo.json').cartas.find((c) => c.castellano === 'Cerco de llamas');
if (carta.superior.elemento !== 'incendio' || carta.inferior.elemento !== 'agua' || carta.inferior.titulo !== 'Mover 2')
  throw new Error('La carta cambió, revisa la demostración.');
const datos = (ruta, tipo = 'image/webp') => 'data:' + tipo + ';base64,' + readFileSync('public/' + ruta).toString('base64');
const { outputFiles } = await build({
  entryPoints: [carpeta + 'visor.ts'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  define: { 'import.meta.env.BASE_URL': '"./"' },
});
const carga = [
  datos('heroes/cronista.glb', 'model/gltf-binary'),
  datos('heroes/cronista_tinta.webp'),
  datos('pueblo/tinta/empedrado.webp'),
  datos('pueblo/tinta/empedrado_relieve.webp'),
];
const script = 'const RECURSOS=' + JSON.stringify(carga) + ',CARTA=' + JSON.stringify(carta) + ';' + outputFiles[0].text;
const pagina = readFileSync(carpeta + 'visor.html', 'utf8')
  .replace('MARCA', json('src/datos/simbolos.json').cronista)
  .replace('PROGRAMA', () => script.replace(/<\/script/gi, '<\\/script'));
writeFileSync('output/Cronista/Cerco-de-llamas.html', pagina);
