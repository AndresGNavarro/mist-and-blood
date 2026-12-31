import { readFileSync } from 'node:fs';

/** Lee una grabación WAV de 16 bits y un solo canal. */
export function leerWav(ruta: string): Float32Array {
  const b = readFileSync(ruta);
  let pos = 12;
  while (b.toString('ascii', pos, pos + 4) !== 'data') pos += 8 + b.readUInt32LE(pos + 4);
  const n = Math.min(b.readUInt32LE(pos + 4), b.length - pos - 8) >> 1;
  return Float32Array.from({ length: n }, (_, i) => b.readInt16LE(pos + 8 + i * 2) / 32768);
}
