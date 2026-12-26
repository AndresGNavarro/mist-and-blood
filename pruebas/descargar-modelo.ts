// Descarga el modelo de voz (242 MB) a public/modelos, si falta.
import { createWriteStream, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { MODELO } from '../src/voz/constantes.ts';

for (const archivo of ['config.json', 'preprocessor_config.json', 'vocab.json', 'onnx/model_q4.onnx']) {
  const destino = `public/modelos/${MODELO}/${archivo}`;
  if (existsSync(destino)) continue;
  console.log(`Descargando ${archivo}`);
  mkdirSync(dirname(destino), { recursive: true });
  const r = await fetch(`https://huggingface.co/${MODELO}/resolve/main/${archivo}`);
  if (!r.ok || !r.body) throw new Error(`${archivo}: ${r.status}`);
  await pipeline(Readable.fromWeb(r.body as ReadableStream), createWriteStream(`${destino}.parte`));
  renameSync(`${destino}.parte`, destino);
}
console.log('Modelo listo');
