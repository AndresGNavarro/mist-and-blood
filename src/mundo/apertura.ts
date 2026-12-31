import * as THREE from 'three';
import guion from '../datos/escenas/apertura.json';
import type { Musica } from '../musica.ts';
import { centro } from '../reglas/hexagonos.ts';
import { cercana } from '../reglas/taberna.ts';
import type { Animo } from './animo.ts';
import { encuadrar, type Encuadre } from './encuadre.ts';
import type { Frases, Hablante } from './frases.ts';
import type { Vecino } from './gente.ts';
import type { Comensal } from './taberna.ts';

/** Un momento de la escena. Con `quien`, el texto sale sobre su cabeza; si no, lo cuenta el narrador. */
export type Momento = { texto: string; quien?: string; toma?: Encuadre; pasa?: Suceso[] };
export type Suceso = 'cena' | 'pregunta' | 'golpe' | 'ventana' | 'niebla' | 'soplo' | 'acero' | 'miradas' | 'quinta' | 'cuida' | 'atranca' | 'amenaza' | 'aleja' | 'acude' | 'planta';
export const momentos = guion.momentos as Momento[];

/** Todo lo que la escena necesita mover. */
type Reparto = {
  camara: THREE.PerspectiveCamera; comensales: Comensal[]; vecinos: Vecino[]; animo: Animo; frases: Frases; musica: Musica; quieto: { matches: boolean };
  /** El trapo con el que Mencía tapa su acero. */
  trapo: THREE.Object3D; puerta: { x: number; z: number };
};
/** Lo que hace cada quien al oír el mazo, según lo que estaba haciendo. */
const SUSTO: Record<string, string> = { beber: 'susto', dados: 'susto', tocar: 'callar', charlar: 'helarse', escuchar: 'helarse', andar_bandeja: 'esperar_bandeja' };
const TONOS = [1, 1.122, 1.335, 1.498]; // cada acero suena a su altura: re, mi, sol, la
const MOZA = { x: 4.7, z: 1.75, giro: -75 }, ESCONDITE = { x: -7.8, y: 1.14, z: -0.42 }, JUNTO = { x: -7.28, z: -0.92, giro: -46 }; // el acero de Mencía, y ella a su lado

/** La escena que arranca la historia: se rompe la campana, entra la niebla y el acero se descubre. */
export class Apertura {
  activa = false;
  /** Avisa en cada momento, y con null al terminar. */
  alCambiar: (m: Momento | null) => void = () => {};
  /** Con `sola`, pasa al momento siguiente al terminar de contar este. `tarda` dice en cuántos segundos. */
  sola = false;
  tarda: (m: Momento) => number = () => Infinity;
  private i = -1;
  private edad = 0;
  private toma: Encuadre = momentos[0].toma!;
  private luego: { en: number; hace: () => void }[] = [];
  private tiembla = 0;
  private mudo = false;
  constructor(private r: Reparto) {}

  private get mencia(): Vecino { return this.r.vecinos.find((v) => v.dato.quien === 'mencia')!; }
  private heroe(marca: string): Comensal { return this.r.comensales.find((c) => c.quien.marca === marca)!; }

  empezar(): void {
    const { comensales, vecinos, animo, trapo, musica } = this.r;
    this.activa = true; this.mudo = false; this.i = -1; this.luego = []; this.tiembla = 0; trapo.visible = false; animo.reiniciar(); void musica.tocar('pueblo');
    for (const c of comensales) { c.postura = 'sentado'; c.sentar(true); }
    for (const v of vecinos) { v.volver(); if (v.dato.hace === 'andar_bandeja') v.actuar('esperar_bandeja', MOZA); }
    this.seguir();
  }
  /** Pasa al momento siguiente. Lo que faltaba por ocurrir en este ocurre de una vez. */
  seguir(): void {
    this.apurar(); const m = momentos[++this.i];
    if (!m) { this.terminar(); return; }
    this.edad = 0; if (m.toma) this.toma = m.toma;
    for (const s of m.pasa ?? []) this.suceder(s);
    this.r.frases.mostrar(this.voz(m)); if (!this.mudo) this.alCambiar(m);
  }
  /** Termina la escena de una vez, con todo como debe quedar. */
  saltar(): void {
    this.mudo = true; while (this.activa) this.seguir();
    this.r.animo.terminar(); this.mudo = false;
  }
  private apurar(): void { const mudo = this.mudo; this.mudo = true; for (const l of this.luego.splice(0)) l.hace(); this.mudo = mudo; }
  private terminar(): void {
    this.activa = false; this.tiembla = 0; this.r.frases.mostrar(null); this.mencia.actuar('tapar', JUNTO); this.r.camara.clearViewOffset();
    void this.r.musica.tocar('niebla'); this.alCambiar(null);
  }

  /** Quién lo dice y dónde está su cabeza. */
  private voz({ quien, texto }: Momento): Hablante | null {
    if (!quien) return null;
    const { comensales, puerta } = this.r, c = comensales.find((x) => x.quien.nombre === quien), frases: Hablante['frases'] = [['dice', texto]];
    if (c) return { nombre: quien, frases, pies: c.pies, alto: c.celda ? 1.8 : 1.42 };
    if (quien === 'Mencía') return { ...this.mencia.hablante!, frases };
    return { nombre: quien, frases, pies: new THREE.Vector3(puerta.x, 0, puerta.z), alto: 1.7, eco: true };
  }
  private despues(en: number, hace: () => void): void { if (this.mudo) hace(); else this.luego.push({ en: this.edad + en, hace }); }
  private suena(...p: Parameters<Musica['sonar']>): void { if (!this.mudo) void this.r.musica.sonar(...p); }
  private sacudir(cuanto: number): void { if (!this.mudo) this.tiembla = Math.max(this.tiembla, cuanto); }
  /** Quien está sentado voltea hacia ese punto y se queda alerta. */
  private alertar(c: Comensal, x: number, z: number): void { c.postura = 'alerta'; c.heroe.hacer('alerta', 'alerta'); c.heroe.mirar(Math.atan2(x - c.pies.x, z - c.pies.z)); }

  private suceder(s: Suceso): void {
    const { animo, vecinos, musica, trapo, puerta } = this.r, { mencia } = this, [baluarte, ballestera, cronista, velada] = ['baluarte', 'ballestera', 'cronista', 'velada'].map((m) => this.heroe(m));
    const que: Record<Suceso, () => void> = {
      cena: () => mencia.actuar('poner', { x: -2.95, z: 0, giro: 90 }),
      pregunta: () => this.alertar(velada, -3.4, 0),
      golpe: () => {
        musica.silencio(); this.suena('golpe'); this.sacudir(0.07);
        this.despues(1.9, () => { this.suena('golpe', 1, 0.97); this.sacudir(0.07); });
        this.despues(0.35, () => mencia.actuar('helarse'));
        for (const v of vecinos) if (v !== mencia) this.despues(0.15 + Math.hypot(v.modelo.position.x - puerta.x, v.modelo.position.z - puerta.z) * 0.07, () => v.actuar(SUSTO[v.dato.hace] ?? 'encoger'));
        this.despues(0.5, () => { this.alertar(ballestera, 0.6, 2); this.alertar(cronista, 4.2, -2.4); });
      },
      ventana: () => { mencia.actuar('asomarse', { x: -7.72, z: 2.95, giro: -90 }); this.suena('ventana'); this.despues(1.5, () => { this.suena('quiebre', 0.8); this.sacudir(0.05); }); },
      niebla: () => { animo.cerrarNiebla(); void musica.tocar('niebla'); },
      soplo: () => { this.suena('soplo'); this.despues(0.35, () => animo.soplar()); },
      acero: () => {
        animo.soplar();
        [baluarte, ballestera, cronista, velada].forEach((_, i) => this.despues(0.5 + i * 0.75, () => { animo.aceros[i].meta = 1; this.suena('acero', 0.8, TONOS[i]); }));
      },
      miradas: () => { this.alertar(baluarte, 5.6, 2); this.alertar(cronista, 6.9, -4.4); this.alertar(ballestera, 1.4, 0); this.alertar(velada, 0, -2.4); },
      quinta: () => {
        const a = animo.aceros[4]; a.en.set(ESCONDITE.x, ESCONDITE.y, ESCONDITE.z); a.meta = 1; this.suena('acero', 0.6, 0.749);
        mencia.actuar('tapar', JUNTO); this.despues(1.6, () => { trapo.visible = true; a.meta = 0.3; });
      },
      cuida: () => animo.cuidar(),
      atranca: () => { mencia.actuar('cerrojo', { x: puerta.x - 0.12, z: puerta.z + 0.55, giro: 180 }); this.despues(2, () => this.suena('botas', 1.5)); },
      amenaza: () => this.suena('cuerda', 1.4, 0.8), // tensa una cuerda del otro lado de la puerta
      aleja: () => { this.suena('botas', 1.1); this.despues(1.6, () => mencia.actuar('helarse')); },
      acude: () => { ballestera.parar(puerta.x + 0.72, puerta.z + 0.78, puerta.x - 0.1, puerta.z + 0.62); ballestera.heroe.hacer('detener', 'detener'); },
      planta: () => { const [x, z] = centro(cercana(baluarte.pies.x, baluarte.pies.z)!); baluarte.parar(x, z, puerta.x, puerta.z); baluarte.heroe.hacer('reposo'); },
    };
    que[s]();
  }

  /** Avanza un cuadro y coloca la cámara. */
  actualizar(dt: number): void {
    const { camara, quieto } = this.r, fijo = quieto.matches; this.edad += dt;
    for (const l of this.luego.filter((x) => x.en <= this.edad)) { this.luego.splice(this.luego.indexOf(l), 1); l.hace(); }
    this.tiembla *= Math.exp(-dt * 5);
    if (this.sola && !this.luego.length && this.edad > this.tarda(momentos[this.i])) { this.seguir(); if (!this.activa) return; }
    encuadrar(camara, this.toma, this.edad, fijo, this.tiembla);
  }
  /** Hacia dónde mira la toma, para seguir desde ahí al terminar. */
  get mira(): THREE.Vector3 { return new THREE.Vector3(...this.toma.mira); }
}
