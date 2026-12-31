// Pasa cada grabación de pruebas/recitados por el modelo y guarda su salida en pruebas/salidas.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { preparar } from '../src/voz/audio.ts';
import { cargarModelo, usarModeloLocal } from '../src/voz/modelo.ts';
import { leerWav } from './wav.ts';

const AUDIO = 'pruebas/recitados', SALIDAS = 'pruebas/salidas/recitados';

mkdirSync(SALIDAS, { recursive: true });
usarModeloLocal('public/modelos/');
const inicio = performance.now();
const ejecutar = await cargarModelo('cpu');
console.log(`carga ${((performance.now() - inicio) / 1000).toFixed(1)} s`);
let total = 0, segundos = 0, hechas = 0;
for (const f of readdirSync(AUDIO).filter((x) => x.endsWith('.wav'))) {
  const destino = `${SALIDAS}/${f.replace('.wav', '.json')}`;
  if (existsSync(destino)) continue;
  const original = leerWav(`${AUDIO}/${f}`);
  const audio = preparar(original) ?? original;
  const t = performance.now();
  const { logits, cuadros, tokens } = await ejecutar(audio);
  total += performance.now() - t; segundos += audio.length / 16000; hechas++;
  writeFileSync(destino, JSON.stringify({ cuadros, tokens, logits: Buffer.from(logits.buffer).toString('base64') }));
}
if (hechas) console.log(`${hechas} grabaciones, ${(total / hechas).toFixed(0)} ms cada una (${(segundos / hechas).toFixed(2)} s de audio en promedio)`);
