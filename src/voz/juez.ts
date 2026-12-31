import type { Silaba } from './latin.ts';
import type { Recitado } from './recitado.ts';
import type { Dispositivo } from './constantes.ts';
import type { Pedido } from './trabajador.ts';

type Respuesta =
  | { tipo: 'progreso'; valor: number }
  | { tipo: 'listo'; dispositivo: Dispositivo }
  | { tipo: 'calificado'; id: number; resultado: Recitado; ms: number }
  | { tipo: 'error'; id?: number; mensaje: string };

/** Habla con el modelo de voz, que corre en otro hilo para no congelar la pantalla. */
export class Juez {
  private hilo = new Worker(new URL('./trabajador.ts', import.meta.url), { type: 'module' });
  private pendientes = new Map<number, PromiseWithResolvers<{ resultado: Recitado; ms: number }>>();
  private carga = Promise.withResolvers<Dispositivo>();
  private siguiente = 0;

  constructor(alProgresar: (valor: number) => void) {
    this.hilo.onerror = (e) => this.carga.reject(new Error(e.message));
    this.hilo.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      if (data.tipo === 'progreso') alProgresar(data.valor);
      else if (data.tipo === 'listo') this.carga.resolve(data.dispositivo);
      else if (data.id === undefined) this.carga.reject(new Error((data as { mensaje: string }).mensaje));
      else {
        const espera = this.pendientes.get(data.id);
        this.pendientes.delete(data.id);
        if (data.tipo === 'calificado') espera?.resolve(data);
        else espera?.reject(new Error(data.mensaje));
      }
    };
  }

  cargar(dispositivo?: Dispositivo): Promise<Dispositivo> {
    this.enviar({ tipo: 'cargar', base: new URL('modelos/', document.baseURI).href, dispositivo });
    return this.carga.promise;
  }

  /** Juzga hasta qué verso llegó quien recita, o dónde se quebró el conjuro. */
  calificar(audio: Float32Array, versos: Silaba[][], segundos?: number, brecha?: number[]) {
    const id = this.siguiente++;
    const espera = Promise.withResolvers<{ resultado: Recitado; ms: number }>();
    this.pendientes.set(id, espera);
    this.enviar({ tipo: 'calificar', id, audio, versos, segundos, brecha });
    return espera.promise;
  }

  private enviar(pedido: Pedido): void { this.hilo.postMessage(pedido); }
}
