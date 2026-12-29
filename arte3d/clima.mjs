import FastNoiseLite from 'fastnoise-lite';
import { LADO, METROS } from '../src/mundo/paisaje.ts';
import { limitar, suave } from '../src/mundo/ruido.ts';

export function campo(semilla, frecuencia, octavas) {
  const fn = new FastNoiseLite(semilla);
  fn.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2S);
  fn.SetFrequency(frecuencia);
  fn.SetFractalType(FastNoiseLite.FractalType.FBm);
  fn.SetFractalOctaves(octavas);
  return (x, z) => fn.GetNoise(x, z);
}

/** La misma geografía guía la piedra, la vegetación y el color de las aguas bajas. */
export function pintar({ lago, alCamino, enPlaza, alArroyo }, semilla = 0) {
  const manchas = campo(143 + semilla, 0.095, 3), borde = campo(344 + semilla, 0.34, 2), flores = campo(711 + semilla, 0.21, 3);
  const datos = new Uint8Array(LADO * LADO * 4);
  const metros = i => ((i + 0.5) / LADO - 0.5) * METROS;
  const byte = n => Math.round(255 * limitar(n));
  for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
    const x = metros(i), z = metros(j), k = (j * LADO + i) * 4;
    const d = Math.min(-lago(x, z), alArroyo(x, z) - 1.9), c = alCamino(x, z), n = borde(x, z);
    const orilla = 1 - suave(0, 6, d + n * 1.6);
    const rastro = suave(0.65, 1.28, c + n * 0.45) * (1 - suave(1.55, 2.65, c + n));
    const agua = manchas(x + 1.4 * n, z), sol = manchas(z + 31, x + n);
    datos[k] = byte(orilla * 0.78 + 0.13 + 0.45 * agua + 0.1 * n); // humedad
    datos[k + 1] = byte(suave(-0.29, 0.34, sol + 0.22 * n));        // de verde a ocre
    datos[k + 2] = byte(Math.max(rastro, 1 - suave(0.3, 2.8, d)) * suave(-0.52, 0.14, n + agua * 0.5) * suave(0.76, 1.08, enPlaza(x, z)));
    datos[k + 3] = byte(suave(-0.08, 0.31, flores(x + n, z)) * suave(0.15, 1, d)); // rodales
  }
  return datos;
}
