import { AutoModelForCTC, Tensor, env } from '@huggingface/transformers';
import { MODELO, type Dispositivo } from './constantes.ts';


export interface Salida { logits: Float32Array; cuadros: number; tokens: number }

/** Solo usa los archivos del modelo que vienen con el juego: nada de la voz sale del equipo. */
export function usarModeloLocal(ruta: string): void {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = ruta;
}

function normalizar(audio: Float32Array): Float32Array {
  let suma = 0;
  for (const x of audio) suma += x;
  const media = suma / audio.length;
  let varianza = 0;
  for (const x of audio) varianza += (x - media) ** 2;
  const desvio = Math.sqrt(varianza / audio.length + 1e-7);
  return audio.map((x) => (x - media) / desvio);
}

export async function cargarModelo(device: Dispositivo, avisar?: (info: unknown) => void) {
  const modelo = await AutoModelForCTC.from_pretrained(MODELO, { dtype: 'q4', device, progress_callback: avisar });
  return async (audio: Float32Array): Promise<Salida> => {
    const input_values = new Tensor('float32', normalizar(audio), [1, audio.length]);
    const attention_mask = new Tensor('int64', new BigInt64Array(audio.length).fill(1n), [1, audio.length]);
    const { logits } = await modelo({ input_values, attention_mask });
    const [, cuadros, tokens] = logits.dims as number[];
    return { logits: Float32Array.from(logits.data as Float32Array), cuadros, tokens };
  };
}
