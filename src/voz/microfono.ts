import { remuestrear } from './audio.ts';

const CAPTURA = `registerProcessor('captura', class extends AudioWorkletProcessor {
  process([[canal]]) { if (canal) this.port.postMessage(canal.slice()); return true; }
});`;
const ESPERA_MAXIMA = 8000;

/** El micrófono queda abierto tras el permiso para mostrar su nivel, pero solo guarda sonido entre empezar() y terminar(). */
export class Microfono {
  /** Volumen actual, de 0 a 1. */
  nivel = 0;
  alCerrarse: () => void = () => {};
  private contexto?: AudioContext;
  private pista?: MediaStreamTrack;
  private partes: Float32Array[] | null = null;

  get abierto(): boolean { return this.pista?.readyState === 'live'; }
  get nombre(): string { return limpiar(this.pista?.label ?? ''); }
  get id(): string { return this.pista?.getSettings().deviceId ?? ''; }

  async abrir(deviceId?: string): Promise<void> {
    this.cerrar();
    const flujo = await pedir({
      deviceId: deviceId ? { exact: deviceId } : undefined,
      channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true,
    });
    const contexto = new AudioContext();
    const [pista] = flujo.getAudioTracks();
    try {
      const url = URL.createObjectURL(new Blob([CAPTURA], { type: 'text/javascript' }));
      await contexto.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const captura = new AudioWorkletNode(contexto, 'captura', { numberOfOutputs: 0 });
      captura.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        this.partes?.push(data);
        let suma = 0;
        for (const x of data) suma += x * x;
        this.nivel = Math.max(this.nivel * 0.97, Math.min(1, Math.sqrt(suma / data.length) * 6));
      };
      contexto.createMediaStreamSource(flujo).connect(captura);
      await contexto.resume();
    } catch (error) {
      pista.stop();
      void contexto.close();
      throw error;
    }
    pista.onended = () => { this.cerrar(); this.alCerrarse(); };
    this.contexto = contexto;
    this.pista = pista;
  }

  empezar(): void {
    void this.contexto?.resume();
    this.partes = [];
  }

  async terminar(): Promise<Float32Array> {
    await new Promise((r) => setTimeout(r, 180)); // el final de la palabra suele llegar después de soltar
    const partes = this.partes ?? [];
    this.partes = null;
    const audio = new Float32Array(partes.reduce((n, p) => n + p.length, 0));
    let pos = 0;
    for (const p of partes) { audio.set(p, pos); pos += p.length; }
    return audio.length ? remuestrear(audio, this.contexto!.sampleRate) : audio;
  }

  private cerrar(): void {
    this.pista?.stop();
    void this.contexto?.close();
    this.pista = this.contexto = undefined;
    this.nivel = 0;
  }
}

/** Si el permiso ya está dado y el navegador no responde, avisa en vez de esperar para siempre. */
async function pedir(audio: MediaTrackConstraints): Promise<MediaStream> {
  const permiso = await navigator.permissions.query({ name: 'microphone' }).catch(() => null);
  const pedido = navigator.mediaDevices.getUserMedia({ audio });
  if (permiso?.state !== 'granted') return pedido;
  let reloj = 0;
  const limite = new Promise<never>((_, rechazar) => {
    reloj = window.setTimeout(() => {
      void pedido.then((flujo) => flujo.getTracks().forEach((p) => p.stop()), () => {});
      rechazar(new DOMException('El navegador no entregó el micrófono', 'TimeoutError'));
    }, ESPERA_MAXIMA);
  });
  return Promise.race([pedido, limite]).finally(() => clearTimeout(reloj));
}

const limpiar = (nombre: string) => nombre.replace(/^(Default|Predeterminado) - /, '').replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/, '');

export async function listarMicrofonos(): Promise<Array<{ id: string; nombre: string }>> {
  const equipos = await navigator.mediaDevices.enumerateDevices();
  return equipos
    .filter((d) => d.kind === 'audioinput' && d.label && d.deviceId !== 'communications')
    .map((d) => ({ id: d.deviceId, nombre: d.deviceId === 'default' ? `Predeterminado: ${limpiar(d.label)}` : limpiar(d.label) }));
}
