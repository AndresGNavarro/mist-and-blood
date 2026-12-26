import { readdirSync, rmSync } from 'node:fs';
import { defineConfig } from 'vite';

// Estas cabeceras permiten que el modelo de voz use varios núcleos cuando no hay WebGPU.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

export default defineConfig({
  base: './',
  appType: 'mpa',
  server: { port: 5173, strictPort: true, headers },
  preview: { headers },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  build: { rolldownOptions: { input: ['index.html', 'taberna.html', 'junquera.html', 'habilidades.html', 'voz.html'] }, chunkSizeWarningLimit: 900 },
  // El lore y las láminas originales (PNG) son material de trabajo: se quedan en la carpeta del proyecto y no se publican con la demo.
  plugins: [{ name: 'sin-originales', apply: 'build', closeBundle: () => {
    rmSync('dist/lore', { recursive: true, force: true });
    for (const f of readdirSync('dist/arte')) if (f.endsWith('.png')) rmSync(`dist/arte/${f}`);
  } }],
});
