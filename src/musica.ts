import vueltas from './datos/musica.json';
import voces from './datos/voces.json';

export type Pieza = keyof typeof vueltas;
const INICIAL = { musica: 70, narrador: 90 }, BAJA = 0.42; // el volumen de fábrica, y cuánto queda de la música mientras habla el narrador
type Canal = keyof typeof INICIAL;
const guardado = (c: Canal) => Math.min(100, Math.max(0, Number(localStorage.getItem(`lengua-arcana:${c}`) ?? INICIAL[c]) || 0));
/** Los sonidos sueltos de las escenas, en public/sonidos. */
export type Sonido = 'golpe' | 'quiebre' | 'ventana' | 'soplo' | 'acero' | 'toquidos' | 'asta' | 'silbido';
const GESTOS = ['pointerdown', 'pointerup', 'keydown'] as const;

/** La música del juego. Una pieza a la vez: repite sin corte y se funde con la siguiente. */
export class Musica {
  private ctx = new AudioContext();
  private salida = this.ctx.createGain();
  private fondo = this.ctx.createGain(); // solo la música, para bajarla sin tocar los demás sonidos
  private voz = this.ctx.createGain();
  private pedida: Pieza | null = null;
  private callar: () => void = () => {};
  private sonidos = new Map<string, Promise<AudioBuffer>>();
  private volumen: Record<Canal, number> = { musica: guardado('musica'), narrador: guardado('narrador') };

  constructor() {
    this.fondo.connect(this.salida).connect(this.ctx.destination); this.voz.connect(this.ctx.destination); this.salida.gain.value = this.fuerza('musica'); this.voz.gain.value = this.fuerza('narrador');
    // El navegador no deja sonar nada hasta que la persona toca la página.
    const despertar = () => { if (!document.hidden) void this.ctx.resume(); if (this.ctx.state === 'running') for (const g of GESTOS) removeEventListener(g, despertar, true); };
    for (const g of GESTOS) addEventListener(g, despertar, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
  }
  private fuerza(c: Canal): number { return (this.volumen[c] / 100) ** 2; }

  /** ¿Ya puede sonar, sin esperar a que la persona toque la página? */
  async permitida(): Promise<boolean> {
    await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 250))]);
    return this.ctx.state === 'running';
  }

  async tocar(pieza: Pieza): Promise<void> {
    if (this.pedida === pieza) return;
    this.pedida = pieza; this.callar(); this.callar = () => {};
    try {
      const datos = await fetch(`${import.meta.env.BASE_URL}musica/${pieza}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))), sonido = await this.ctx.decodeAudioData(datos);
      if (this.pedida === pieza) this.callar = this.repetir(sonido, vueltas[pieza]); // mientras cargaba pudo pedirse otra
    } catch (error) { console.error(`No se pudo cargar la música «${pieza}»`, error); if (this.pedida === pieza) this.pedida = null; }
  }

  /** Apaga la música hasta que se pida otra pieza. */
  silencio(): void { this.pedida = null; this.callar(); this.callar = () => {}; }
  /** Trae un sonido para que esté listo cuando haga falta. */
  traer(nombre: Sonido): Promise<AudioBuffer> { return this.bajar(`sonidos/${nombre}`); }
  private bajar(ruta: string): Promise<AudioBuffer> {
    const ya = this.sonidos.get(ruta) ?? fetch(`${import.meta.env.BASE_URL}${ruta}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((d) => this.ctx.decodeAudioData(d));
    this.sonidos.set(ruta, ya); return ya;
  }
  /** Trae grabaciones del narrador, para que no tarden en oírse. */
  alistar(claves: string[]): void { for (const c of claves) this.bajar(`voces/${c}`).catch(() => { this.sonidos.delete(`voces/${c}`); }); }
  /** Dice una grabación del narrador y baja la música mientras tanto. Devuelve cómo callarla. */
  hablar(clave: string): () => void {
    const { ctx, fondo } = this; let f: AudioBufferSourceNode | null = null, callado = false;
    const gana = new GainNode(ctx), fin = () => { if (callado) return; callado = true; fondo.gain.setTargetAtTime(1, ctx.currentTime, 0.5); };
    if (ctx.state !== 'running') return () => {}; // aún no se puede sonar: queda el subtítulo
    gana.connect(this.voz); fondo.gain.setTargetAtTime(BAJA, ctx.currentTime, 0.15);
    this.bajar(`voces/${clave}`).then((buffer) => { if (callado) return; f = new AudioBufferSourceNode(ctx, { buffer }); f.connect(gana); f.onended = () => { gana.disconnect(); fin(); }; f.start(); })
      .catch((error) => { console.error(`No se pudo cargar la voz «${clave}»`, error); fin(); });
    return () => { fin(); gana.gain.setTargetAtTime(0, ctx.currentTime, 0.05); f?.stop(ctx.currentTime + 0.3); };
  }
  /** Toca un sonido una vez. `rapidez` también lo hace más agudo o más grave. */
  async sonar(nombre: Sonido, fuerza = 1, rapidez = 1): Promise<void> {
    try {
      const buffer = await this.traer(nombre), gana = new GainNode(this.ctx, { gain: fuerza }), f = new AudioBufferSourceNode(this.ctx, { buffer, playbackRate: rapidez });
      f.connect(gana).connect(this.salida); f.onended = () => gana.disconnect(); f.start();
    } catch (error) { console.error(`No se pudo tocar «${nombre}»`, error); this.sonidos.delete(`sonidos/${nombre}`); }
  }

  /** Cada vuelta empieza encima del eco de la anterior. Devuelve cómo apagarla. */
  private repetir(sonido: AudioBuffer, vuelta: number): () => void {
    const { ctx } = this, gana = ctx.createGain(), vivas = new Set<AudioBufferSourceNode>(); let sigue = true;
    gana.connect(this.fondo);
    const poner = (cuando: number) => {
      const f = new AudioBufferSourceNode(ctx, { buffer: sonido }); f.connect(gana); f.start(cuando); vivas.add(f);
      f.onended = () => { vivas.delete(f); if (sigue) poner(cuando + vuelta * 2); else if (!vivas.size) gana.disconnect(); };
    };
    const ya = ctx.currentTime + 0.05; poner(ya); poner(ya + vuelta);
    return () => { sigue = false; gana.gain.setTargetAtTime(0, ctx.currentTime, 0.55); for (const f of vivas) f.stop(ctx.currentTime + 4); };
  }

  /** Agrega las barras de volumen; la del narrador, solo si ya tiene voz. Lo elegido se recuerda en todas las pantallas. */
  control(donde: HTMLElement): void { this.barra(donde, 'musica', 'Música', this.salida); if (Object.keys(voces).length) this.barra(donde, 'narrador', 'Narrador', this.voz); }
  private barra(donde: HTMLElement, canal: Canal, nombre: string, salida: GainNode): void {
    const rotulo = Object.assign(document.createElement('label'), { className: 'volumen', textContent: nombre });
    const barra = Object.assign(document.createElement('input'), { type: 'range', min: '0', max: '100', step: '5', value: String(this.volumen[canal]) }); barra.dataset.canal = canal;
    barra.addEventListener('input', () => { this.volumen[canal] = Number(barra.value); localStorage.setItem(`lengua-arcana:${canal}`, barra.value); salida.gain.setTargetAtTime(this.fuerza(canal), this.ctx.currentTime, 0.04); for (const b of document.querySelectorAll<HTMLInputElement>(`[data-canal='${canal}']`)) b.value = barra.value; });
    rotulo.append(barra); donde.append(rotulo);
  }
}
