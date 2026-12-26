import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import vueltas from '../src/datos/musica.json';

test('cada pieza tiene su archivo, y dura un poco más que su vuelta', () => {
  for (const [pieza, vuelta] of Object.entries(vueltas)) {
    const archivo = `public/musica/${pieza}.mp3`;
    expect(existsSync(archivo), pieza).toBe(true);
    const mp3 = readFileSync(archivo), cuadro = mp3.findIndex((b, i) => b === 0xff && (mp3[i + 1] & 0xfe) === 0xfa);
    const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][mp3[cuadro + 2] >> 4], cola = (mp3.length * 8) / (kbps * 1000) - vuelta;
    expect(cola, pieza).toBeGreaterThan(1); expect(cola, pieza).toBeLessThan(8);
  }
});
