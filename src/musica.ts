import efectos from './datos/efectos.json';
import vueltas from './datos/musica.json';
import voces from './datos/voces.json';

export type Pieza = keyof typeof vueltas;
/** La mezcla del juego. Con ella la voz queda unos 6 decibeles por encima de la música, y unos 14 mientras habla, porque la música baja a `BAJA`. */
const MEZCLA = { musica: 70, efectos: 70, narrador: 90 }, BAJA = 0.42;
const CRUCE = 1.5; // segundos en que se enciman dos vueltas de un sonido de fondo
type Canal = keyof typeof MEZCLA;
const leido = (c: Canal) => localStorage.getItem(`lengua-arcana:${c}`);
// Los efectos iban con la música: quien ya había elegido su volumen lo conserva.
const guardado = (c: Canal) => Math.min(100, Math.max(0, Number(leido(c) ?? (c === 'efectos' ? leido('musica') : null) ?? MEZCLA[c]) || 0));
/** Los sonidos sueltos de las escenas, en public/sonidos. */
export type Sonido = 'golpe' | 'quiebre' | 'ventana' | 'soplo' | 'acero' | 'toquidos' | 'asta' | 'silbido' | Efecto;
/** Los de la presentación, hechos con ElevenLabs: `npm run efectos`. */
export type Efecto = keyof typeof efectos.sonidos;
/** Lo que se oye de fondo mientras dura una escena. */
export type Ambiente = keyof typeof efectos.ambientes;
/** Cómo suena una capa de una habilidad. `eco` y `valle` son cuánto va al eco del patio y al de un valle enorme. Con `termina`, su final cae justo dentro de esos segundos; con `hasta`, se apaga después de esos segundos. */
export type Capa = { fuerza?: number; rapidez?: number; eco?: number; valle?: number; termina?: number; hasta?: number };
const GESTOS = ['pointerdown', 'pointerup', 'keydown'] as const;

/** La música del juego. Una pieza a la vez: repite sin corte y se funde con la siguiente. */
export class Musica {
  private ctx = new AudioContext();
  private salida = this.ctx.createGain();
  private fondo = this.ctx.createGain(); // solo la música, para bajarla sin tocar los demás sonidos
  private agacha = this.ctx.createGain(); // baja la música un instante, para que un golpe pese
  private efectos = this.ctx.createGain();
  private mesa: Record<'seco' | 'eco' | 'valle', AudioNode> | null = null;
  private capas = new Set<() => void>();
  private voz = this.ctx.createGain();
  private pedida: Pieza | null = null;
  private callar: () => void = () => {};
  private entorno: { cual: Ambiente | null; callar: () => void } = { cual: null, callar: () => {} };
  private sonidos = new Map<string, Promise<AudioBuffer>>();
  private volumen: Record<Canal, number> = { ...MEZCLA };
  private pausada = false;
  private avisos: ((si: boolean) => void)[] = [];

  constructor() {
    this.fondo.connect(this.agacha).connect(this.salida).connect(this.ctx.destination); this.efectos.connect(this.ctx.destination); this.efectos.gain.value = this.fuerza('efectos'); this.voz.connect(this.ctx.destination); this.salida.gain.value = this.fuerza('musica'); this.voz.gain.value = this.fuerza('narrador');
    // El navegador no deja sonar nada hasta que la persona toca la página.
    const despertar = () => { if (!document.hidden && !this.pausada) void this.ctx.resume(); if (this.ctx.state === 'running') for (const g of GESTOS) removeEventListener(g, despertar, true); };
    for (const g of GESTOS) addEventListener(g, despertar, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { void (document.hidden || this.pausada ? this.ctx.suspend() : this.ctx.resume()); });
  }
  private fuerza(c: Canal): number { return (this.volumen[c] / 100) ** 2; }

  /** Detiene todo lo que suena, donde va, o lo deja seguir. */
  pausar(si: boolean): void { this.pausada = si; void (si || document.hidden ? this.ctx.suspend() : this.ctx.resume()); for (const avisa of this.avisos) avisa(si); }
  /** Llama a `avisa` cada vez que empieza o termina una pausa. */
  alPausar(avisa: (si: boolean) => void): void { this.avisos.push(avisa); }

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
  traer(nombre: Sonido | Ambiente): Promise<AudioBuffer> { return this.bajar(`sonidos/${nombre}`); }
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
  /** Pone un sonido de fondo que da vueltas y se funde con el anterior. Con `null`, lo apaga. */
  async rodear(cual: Ambiente | null): Promise<void> {
    if (this.entorno.cual === cual) return;
    this.entorno.callar(); this.entorno = { cual, callar: () => {} }; if (!cual) return;
    try {
      const buffer = await this.traer(cual); if (this.entorno.cual !== cual) return;
      // Cada vuelta se funde con la siguiente, para que no se note dónde empieza.
      const { ctx } = this, gana = new GainNode(ctx, { gain: 0 }), vivas = new Set<AudioBufferSourceNode>(), paso = buffer.duration - CRUCE, sube = Float32Array.from({ length: 17 }, (_, i) => Math.sin((i / 16) * (Math.PI / 2))), baja = sube.slice().reverse(); let sigue = true;
      const poner = (cuando: number) => {
        const g = new GainNode(ctx, { gain: 0 }), f = new AudioBufferSourceNode(ctx, { buffer }); g.gain.setValueCurveAtTime(sube, cuando, CRUCE); g.gain.setValueCurveAtTime(baja, cuando + paso, CRUCE); f.connect(g).connect(gana); f.start(cuando); vivas.add(f);
        f.onended = () => { vivas.delete(f); g.disconnect(); if (sigue) poner(cuando + paso * 2); else if (!vivas.size) gana.disconnect(); };
      };
      const ya = ctx.currentTime + 0.05; gana.connect(this.efectos); gana.gain.setTargetAtTime(efectos.ambientes[cual].fuerza, ya, 0.7); poner(ya); poner(ya + paso);
      this.entorno.callar = () => { sigue = false; gana.gain.setTargetAtTime(0, ctx.currentTime, 0.5); for (const f of vivas) f.stop(ctx.currentTime + 3); };
    } catch (error) { console.error(`No se pudo tocar «${cual}»`, error); this.sonidos.delete(`sonidos/${cual}`); this.entorno.cual = null; }
  }
  /** Toca un sonido una vez. `rapidez` también lo hace más agudo o más grave. */
  async sonar(nombre: Sonido, fuerza = 1, rapidez = 1): Promise<void> {
    try {
      const buffer = await this.traer(nombre), gana = new GainNode(this.ctx, { gain: fuerza }), f = new AudioBufferSourceNode(this.ctx, { buffer, playbackRate: rapidez });
      f.connect(gana).connect(this.efectos); f.onended = () => gana.disconnect(); f.start(0, (efectos.sonidos as Record<string, { desde?: number }>)[nombre]?.desde ?? 0);
    } catch (error) { console.error(`No se pudo tocar «${nombre}»`, error); this.sonidos.delete(`sonidos/${nombre}`); }
  }

  /** Donde se juntan las capas de un golpe. Todas comparten dos ecos, el del patio y el de un valle enorme, y al final un freno y un redondeo que las dejan sonar muy fuerte sin romperse. */
  private juntar(): Record<'seco' | 'eco' | 'valle', AudioNode> {
    if (this.mesa) return this.mesa;
    const { ctx } = this, sr = ctx.sampleRate;
    /** Un eco hecho de ruido que se apaga: `cola` son los segundos que tarda, `tarda` cuánto espera y `brillo` cuánto agudo conserva. */
    const sala = (cola: number, tarda: number, brillo: number) => {
      const n = Math.round(sr * (cola + tarda)), aire = ctx.createBuffer(2, n, sr), d = Math.round(sr * tarda);
      for (const lado of [0, 1]) { const y = aire.getChannelData(lado); let v = 0; for (let i = d; i < n; i++) { const t = (i - d) / sr; v += (Math.random() * 2 - 1 - v) * (brillo * Math.exp(-t * 1.6 / cola) + 0.03); y[i] = v * Math.min(1, t / 0.02) * Math.exp(-t * 6.9 / cola); } }
      return new ConvolverNode(ctx, { buffer: aire });
    };
    const freno = new DynamicsCompressorNode(ctx, { threshold: -7, knee: 6, ratio: 3.5, attack: 0.008, release: 0.16 }), nivel = new GainNode(ctx, { gain: 1.1 });
    const redondeo = new WaveShaperNode(ctx, { oversample: '2x', curve: Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 1.5; return 0.96 * Math.tanh(x * 1.08); }) }), baja = new GainNode(ctx, { gain: 1 / 1.5 });
    const eco = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 160 }), valle = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 90 });
    freno.connect(nivel).connect(baja).connect(redondeo).connect(this.efectos); eco.connect(sala(1.2, 0.012, 0.5)).connect(freno); valle.connect(sala(3.6, 0.045, 0.3)).connect(freno);
    return this.mesa = { seco: freno, eco, valle };
  }
  /** Trae una capa de una habilidad, de public/sonidos/capas. */
  traerCapa(archivo: string): Promise<AudioBuffer> { return this.bajar(`sonidos/capas/${archivo}`); }
  /** Toca una capa. Varias a la vez hacen un golpe. */
  async capa(archivo: string, { fuerza = 1, rapidez = 1, eco = 0.15, valle = 0, termina = 0, hasta = 0 }: Capa = {}): Promise<void> {
    let vive = true, f: AudioBufferSourceNode | null = null; const { ctx } = this, gana = new GainNode(ctx, { gain: 0 }), aEco = new GainNode(ctx, { gain: eco }), aValle = new GainNode(ctx, { gain: valle });
    const callar = () => { vive = false; this.capas.delete(callar); gana.gain.cancelScheduledValues(ctx.currentTime); gana.gain.setTargetAtTime(0, ctx.currentTime, 0.02); f?.stop(ctx.currentTime + 0.12); };
    this.capas.add(callar);
    try {
      const pide = ctx.currentTime, buffer = await this.traerCapa(archivo); if (!vive || ctx.state !== 'running') return void this.capas.delete(callar);
      const mesa = this.juntar(), dura = buffer.duration / rapidez, queda = termina - (ctx.currentTime - pide), salta = termina ? Math.max(0, dura - queda) * rapidez : 0, cuando = ctx.currentTime + (termina ? Math.max(0, queda - dura) : 0);
      f = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rapidez }); f.connect(gana).connect(mesa.seco); if (eco) gana.connect(aEco).connect(mesa.eco); if (valle) gana.connect(aValle).connect(mesa.valle);
      gana.gain.setValueAtTime(salta ? 0 : fuerza, cuando); if (salta) gana.gain.linearRampToValueAtTime(fuerza, cuando + 0.08); if (hasta) gana.gain.setTargetAtTime(0, cuando + hasta, 0.12);
      f.onended = () => { this.capas.delete(callar); gana.disconnect(); aEco.disconnect(); aValle.disconnect(); }; f.start(cuando, salta);
    } catch (error) { console.error(`No se pudo tocar «${archivo}»`, error); this.sonidos.delete(`sonidos/capas/${archivo}`); this.capas.delete(callar); }
  }
  /** Calla lo que siga sonando de una habilidad. */
  callarCapas(): void { for (const callar of [...this.capas]) callar(); const g = this.agacha.gain, ya = this.ctx.currentTime; g.cancelScheduledValues(ya); g.setTargetAtTime(1, ya, 0.1); }
  /** Baja la música hasta `queda` y la regresa después de `dura` segundos. */
  agachar(queda: number, dura: number): void { const g = this.agacha.gain, ya = this.ctx.currentTime; g.cancelScheduledValues(ya); g.setTargetAtTime(queda, ya, 0.015); g.setTargetAtTime(1, ya + dura, 0.45); }
  /** La música se retira poco a poco mientras algo se carga. Si no llega el golpe, regresa sola. */
  tensar(queda: number, dura: number): void { const g = this.agacha.gain, ya = this.ctx.currentTime; g.cancelScheduledValues(ya); g.setTargetAtTime(queda, ya, dura / 3); g.setTargetAtTime(1, ya + dura + 0.6, 0.5); }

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

  /** Agrega las barras de volumen, solo para trabajar; la del narrador, si ya tiene voz. Lo elegido se recuerda en las pantallas que las tienen. */
  control(donde: HTMLElement): void { this.barra(donde, 'musica', 'Música', this.salida); this.barra(donde, 'efectos', 'Efectos', this.efectos); if (Object.keys(voces).length) this.barra(donde, 'narrador', 'Narrador', this.voz); }
  private barra(donde: HTMLElement, canal: Canal, nombre: string, salida: GainNode): void {
    this.volumen[canal] = guardado(canal); salida.gain.value = this.fuerza(canal);
    const rotulo = Object.assign(document.createElement('label'), { className: 'volumen', textContent: nombre });
    const barra = Object.assign(document.createElement('input'), { type: 'range', min: '0', max: '100', step: '5', value: String(this.volumen[canal]) }); barra.dataset.canal = canal;
    barra.addEventListener('input', () => { this.volumen[canal] = Number(barra.value); localStorage.setItem(`lengua-arcana:${canal}`, barra.value); salida.gain.setTargetAtTime(this.fuerza(canal), this.ctx.currentTime, 0.04); for (const b of document.querySelectorAll<HTMLInputElement>(`[data-canal='${canal}']`)) b.value = barra.value; });
    rotulo.append(barra); donde.append(rotulo);
  }
}
