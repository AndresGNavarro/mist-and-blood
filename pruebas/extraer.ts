// Pasa cada grabación de pruebas/recitados por el modelo y guarda su salida en pruebas/salidas.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { preparar } from '../src/voz/audio.ts';
import { cargarModelo, usarModeloLocal } from '../src/voz/modelo.ts';

const AUDIO = 'pruebas/recitados', SALIDAS = 'pruebas/salidas/recitados';

function leerWav(ruta: string): Float32Array {
  const b = readFileSync(ruta);
  let pos = 12;
  while (b.toString('ascii', pos, pos + 4) !== 'data') pos += 8 + b.readUInt32LE(pos + 4);
  const n = Math.min(b.readUInt32LE(pos + 4), b.length - pos - 8) >> 1;
  return Float32Array.from({ length: n }, (_, i) => b.readInt16LE(pos + 8 + i * 2) / 32768);
}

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
