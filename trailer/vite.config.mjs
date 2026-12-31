// Servidor propio del tráiler: no toca el juego abierto en el puerto 5173 ni cambia su código.
import { defineConfig } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
// Si existe la copia `tmp/trailer/juego`, el juego se lee de ahí y no de `src`: así se puede seguir trabajando en él mientras se graba.
// Se hace con: git archive HEAD src index.html bosque.html taberna.html junquera.html | tar -x -C tmp/trailer/juego
const raiz = root.replaceAll('\\', '/'), copia = raiz + 'tmp/trailer/juego/', hay = existsSync(copia + 'src') && !process.env.VIVO; // con VIVO=1 se lee `src` aunque exista la copia
const congelado = { name: 'congelado', enforce: 'pre', load(id) { const f = id.replaceAll('\\', '/').split('?')[0]; if (hay && f.startsWith(raiz + 'src/') && existsSync(copia + f.slice(raiz.length)) && !/[?&](url|raw|worker)/.test(id)) return readFileSync(copia + f.slice(raiz.length), 'utf8'); },
  transformIndexHtml: { order: 'pre', handler: (h, { path }) => (hay && existsSync(copia + path.slice(1)) ? readFileSync(copia + path.slice(1), 'utf8') : h) } };
// Los conjuros se ensayan en el centro del patio. Aquí ese centro se muda a la plazoleta.
const mudanza = { name: 'mudanza', enforce: 'pre', transform(codigo, id) {
  const ruta = id.replaceAll('\\', '/');
  if (ruta.endsWith('/src/mundo/bosque.ts')) { // el bosque no enseña sus piezas; el tráiler las necesita
    const fin = '  return {\n    mirar,';
    codigo = codigo.replaceAll('\r\n', '\n'); if (!codigo.includes(fin)) throw new Error('bosque.ts cambió: revisa la mudanza del tráiler');
    return codigo.replace(fin, '  Object.assign(globalThis, { bosque: { escena, camara, compositor, render, vista, figuras, grupo, rivales, marcas, niebla, luces, marcha, piso, celdas, invadir, andar, paseo, datos, mirar } });\n' + fin);
  }
  if (!id.replaceAll('\\', '/').endsWith('/src/mundo/campo.ts')) return;
  const antes = 'return new THREE.Vector3(a, 0, b); };';
  if (!codigo.includes(antes)) throw new Error('campo.ts cambió: revisa la mudanza del tráiler');
  return codigo.replace(antes, 'const o = globalThis.__origen ?? [0, 0, 0]; return new THREE.Vector3(a + o[0], o[1], b + o[2]); };');
} };
export default defineConfig({ root, base: './', appType: 'mpa', cacheDir: root + 'tmp/trailer/vite', plugins: [congelado, mudanza], server: { port: 5290, strictPort: true, hmr: false, watch: { ignored: ['**/output/**', '**/tmp/**', '**/arte3d/**', '**/public/**', '**/musica/**'] } }, optimizeDeps: { exclude: ['onnxruntime-web'] } });
