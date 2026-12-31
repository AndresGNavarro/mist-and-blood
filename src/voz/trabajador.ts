import { env } from '@huggingface/transformers';
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { MODELO, type Dispositivo } from './constantes.ts';
import type { Silaba } from './latin.ts';
import { cargarModelo, usarModeloLocal } from './modelo.ts';
import { juzgar } from './recitado.ts';

export type Pedido =
  | { tipo: 'cargar'; base: string; dispositivo?: Dispositivo }
  | { tipo: 'calificar'; id: number; audio: Float32Array; versos: Silaba[][]; segundos?: number; brecha?: number[] };

let ejecutar: Awaited<ReturnType<typeof cargarModelo>>;
let vocabulario: Record<string, number>;

async function cargar(base: string, forzado?: Dispositivo): Promise<Dispositivo> {
  usarModeloLocal(base);
  env.backends.onnx.wasm!.wasmPaths = { mjs: new URL(mjs, import.meta.url).href, wasm: new URL(wasm, import.meta.url).href };
  vocabulario = await (await fetch(`${base}${MODELO}/vocab.json`)).json();
  const avisar = (info: unknown) => {
    const { status, file, progress } = info as { status: string; file?: string; progress?: number };
    if (status === 'progress' && file?.endsWith('.onnx')) postMessage({ tipo: 'progreso', valor: progress });
  };
  const prueba = new Float32Array(16000).map(() => Math.random() * 0.01);
  const opciones: Dispositivo[] = forzado ? [forzado] : ['webgpu', 'wasm'];
  for (const dispositivo of opciones) {
    try {
      if (dispositivo === 'webgpu' && !(await (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter())) continue;
      ejecutar = await cargarModelo(dispositivo, avisar);
      await ejecutar(prueba); // la primera ejecución compila; mejor que ocurra durante la carga
      return dispositivo;
    } catch (error) {
      if (dispositivo === opciones.at(-1)) throw error;
      console.warn('No se pudo usar WebGPU; sigo con el procesador.', error);
    }
  }
  throw new Error('Ningún dispositivo pudo ejecutar el modelo de voz');
}

onmessage = async ({ data }: MessageEvent<Pedido>) => {
  try {
    if (data.tipo === 'cargar') {
      postMessage({ tipo: 'listo', dispositivo: await cargar(data.base, data.dispositivo) });
      return;
    }
    const inicio = performance.now();
    const { logits, cuadros, tokens } = await ejecutar(data.audio);
    const resultado = juzgar(logits, cuadros, tokens, vocabulario, data.versos, data.segundos, data.brecha);
    postMessage({ tipo: 'calificado', id: data.id, resultado, ms: Math.round(performance.now() - inicio) });
  } catch (error) {
    postMessage({ tipo: 'error', id: data.tipo === 'calificar' ? data.id : undefined, mensaje: String(error) });
  }
};
