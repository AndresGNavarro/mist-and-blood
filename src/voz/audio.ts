import { FRECUENCIA } from './constantes.ts';

const CUADRO = FRECUENCIA * 0.02;
// Bajo a propósito: el modelo ajusta el volumen por su cuenta y descarta el ruido.
const NIVEL_MINIMO = 0.0015;
// El modelo oye mejor la primera y la última letra con silencio alrededor. Recortar el audio baja los puntajes.
const SILENCIO = FRECUENCIA * 0.3;

/** Explica por qué no se oyó una voz: no llegó audio, llegó en silencio total o llegó muy bajo. */
export function diagnosticar(audio: Float32Array): 'sin-datos' | 'muda' | 'baja' {
  if (!audio.length) return 'sin-datos';
  return audio.some((x) => Math.abs(x) > 1e-5) ? 'baja' : 'muda';
}

/** Deja el audio listo para el modelo, o devuelve null si no se oyó una voz. */
export function preparar(audio: Float32Array): Float32Array | null {
  let conVoz = 0;
  for (let i = 0; i + CUADRO <= audio.length; i += CUADRO) {
    let suma = 0;
    for (let j = i; j < i + CUADRO; j++) suma += audio[j] ** 2;
    if (Math.sqrt(suma / CUADRO) >= NIVEL_MINIMO) conVoz++;
  }
  if (conVoz < 10) return null; // menos de 0.2 s no alcanza para un hechizo
  const listo = new Float32Array(audio.length + 2 * SILENCIO);
  listo.set(audio, SILENCIO);
  return listo;
}

export async function remuestrear(audio: Float32Array<ArrayBuffer>, frecuencia: number): Promise<Float32Array> {
  if (frecuencia === FRECUENCIA) return audio;
  const contexto = new OfflineAudioContext(1, Math.ceil(audio.length * FRECUENCIA / frecuencia), FRECUENCIA);
  const buffer = contexto.createBuffer(1, audio.length, frecuencia);
  buffer.copyToChannel(audio, 0);
  const fuente = contexto.createBufferSource();
  fuente.buffer = buffer;
  fuente.connect(contexto.destination);
  fuente.start();
  return (await contexto.startRendering()).getChannelData(0);
}

export async function leerArchivo(archivo: Blob): Promise<Float32Array> {
  // decodeAudioData entrega el audio en la frecuencia del contexto.
  const contexto = new OfflineAudioContext(1, 1, FRECUENCIA);
  return (await contexto.decodeAudioData(await archivo.arrayBuffer())).getChannelData(0);
}
