import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { defineConfig } from 'vite';
import { salasLocales } from './servidor/enchufar.ts';

// Estas cabeceras permiten que el modelo de voz use varios núcleos cuando no hay WebGPU. En Cloudflare las pone `servidor/juego.ts`.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };
const MAXIMO = 25 * 1024 * 1024; // lo más que Cloudflare acepta por archivo estático

// Lo que ven los invitados. Las demás páginas y archivos son de trabajo, y adelantarían criaturas y lugares que la historia todavía no cuenta.
const PAGINAS = ['index.html', 'taberna.html', 'junquera.html', 'voz.html'], DE_TRABAJO = ['bosque.html', 'habilidades.html'];
const SOLO_TALLER = [/^bosque\//, /^effekseer\//, /^heroes\/(farolero|surcador|caida_)/, /^musica\/patio\./];

// `npm run build` compila todo en `dist`. `npm run web` (modo «web») prepara lo que se publica: `dist-web` y, aparte, `dist-r2` con el modelo de voz y su motor, que pasan del límite y los entrega `servidor/voz.ts`.
export default defineConfig(({ mode }) => {
  const web = mode === 'web', salida = web ? 'dist-web' : 'dist';
  return {
    base: './',
    appType: 'mpa',
    server: { port: 5173, strictPort: true, headers },
    preview: { headers },
    worker: { format: 'es' },
    optimizeDeps: { exclude: ['onnxruntime-web'] },
    build: { outDir: salida, rolldownOptions: { input: web ? PAGINAS : [...PAGINAS, ...DE_TRABAJO] }, chunkSizeWarningLimit: 900 },
    plugins: [
      salasLocales(),
      // Al grabar al narrador se guarda esta lista después de cada frase: no debe reiniciar una partida abierta. Las voces nuevas se oyen al recargar.
      { name: 'voces-sin-recargar', apply: 'serve', handleHotUpdate: ({ file }) => (file.endsWith('/src/datos/voces.json') ? [] : undefined) },
      // El lore y las láminas originales (PNG) son material de trabajo: se quedan en la carpeta del proyecto y no se publican con la demo.
      { name: 'sin-originales', apply: 'build', closeBundle: () => {
        rmSync(`${salida}/lore`, { recursive: true, force: true });
        for (const f of readdirSync(`${salida}/arte`)) if (f.endsWith('.png')) rmSync(`${salida}/arte/${f}`);
      } },
      // Los personajes de `public/heroes` se quedan como salen de Blender, porque otras herramientas los leen. Solo se comprime la copia compilada.
      { name: 'comprime-personajes', apply: 'build', closeBundle: async () => {
        const { comprimirCarpeta } = await import('./arte3d/comprimir.ts'), { archivos, antes, ahora } = await comprimirCarpeta(`${salida}/heroes`);
        console.log(`meshoptimizer: ${archivos} archivos de personajes, de ${(antes / 1e6).toFixed(1)} a ${(ahora / 1e6).toFixed(1)} MB`);
      } },
      web && { name: 'sin-taller', apply: 'build',
        transformIndexHtml: { order: 'pre', handler: (html: string) => html.replace(/\s*<a [^>]*href="\.\/(?:habilidades|bosque)\.html[^>]*>.*?<\/a>/g, '') },
        closeBundle: () => { for (const f of readdirSync(salida, { recursive: true, encoding: 'utf8' })) if (SOLO_TALLER.some((r) => r.test(f.replaceAll('\\', '/')))) rmSync(`${salida}/${f}`, { recursive: true, force: true }); },
      },
      web && { name: 'aparta-lo-pesado', apply: 'build', closeBundle: () => {
        rmSync('dist-r2', { recursive: true, force: true });
        for (const f of readdirSync(salida, { recursive: true, encoding: 'utf8' })) {
          const { size } = statSync(`${salida}/${f}`);
          if (size <= MAXIMO) continue;
          if (!/\.(onnx|wasm)$/.test(f)) throw new Error(`${salida}/${f} pesa ${(size / 1024 / 1024).toFixed(1)} MiB y Cloudflare acepta hasta 25`);
          mkdirSync(dirname(`dist-r2/${f}`), { recursive: true });
          renameSync(`${salida}/${f}`, `dist-r2/${f}`);
        }
      } },
    ],
  };
});
