import './sala.css';
import { abrirPartida, guardarDeSala, partidaAbierta, PUNTOS, type Heroe, type Punto } from './partidas.ts';
import type { Dice, Motivo, Pide, Vista } from './reglas/sala.ts';

const MIA = 'lengua-arcana:sala', NOMBRE = 'lengua-arcana:nombre';
const LATIDO = 20_000, SORDO = 45_000; // cada cuánto se pregunta si la conexión sigue viva, y cuánto silencio se aguanta
const va = (p: Punto) => PUNTOS.indexOf(p);

export const AVISOS: Record<Motivo | 'red' | 'otra', string> = {
  'no-existe': 'Ese código no es de ninguna sala. Revísalo con quien te lo dio.',
  llena: 'La sala ya tiene cuatro jugadores.',
  empezada: 'Esa partida ya empezó. Si eras parte del grupo, entra con el mismo nombre.',
  nombre: 'Ya hay alguien con ese nombre en la sala. Usa otro.',
  red: 'No se pudo llegar a la sala. Revisa tu conexión e inténtalo otra vez.',
  otra: 'Abriste esta partida en otra ventana. Sigue jugando allá.',
};
/** «ABC-DEF», más fácil de dictar. */
export const separar = (codigo: string): string => `${codigo.slice(0, 3)}-${codigo.slice(3)}`;
export const juntar = (texto: string): string => texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const lista = (nombres: string[]): string => new Intl.ListFormat('es', { type: 'conjunction' }).format(nombres);

/** El nombre con el que juega esta persona, para no pedirlo cada vez. */
export const miNombre = (nuevo?: string): string => { try { if (nuevo) localStorage.setItem(NOMBRE, nuevo); return localStorage.getItem(NOMBRE) ?? ''; } catch { return nuevo ?? ''; } };
/** La sala abierta en esta pestaña, para volver a ella al recargar o al probar la voz. */
interface Entrada { codigo: string; nombre: string; clave?: string }
const guardar = (e: Entrada | null) => { if (e) sessionStorage.setItem(MIA, JSON.stringify(e)); else sessionStorage.removeItem(MIA); };
export function salaAbierta(): Entrada | null { try { const e = JSON.parse(sessionStorage.getItem(MIA) ?? 'null') as Entrada | null; return typeof e?.codigo === 'string' ? e : null; } catch { return null; } }

export async function crearSala(nombre: string): Promise<string> {
  const r = await fetch('/sala', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre }), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`La sala no se creó: ${r.status}`);
  return ((await r.json()) as { codigo: string }).codigo;
}

/** La conexión con una sala. Si se corta, vuelve sola y le recuerda al servidor quién es y a dónde iba. */
export class Conexion {
  vista: Vista | null = null;
  viva = false;
  /** Llega una vista nueva, o se corta la conexión. */
  alCambiar: () => void = () => {};
  /** Ya no se puede seguir en la sala, y no tiene caso reintentar. */
  alTerminar: (por: Motivo | 'otra') => void = () => {};
  private ws?: WebSocket;
  private intento = 0;
  private espera?: ReturnType<typeof setTimeout>;
  private latido?: ReturnType<typeof setInterval>;
  private oido = 0;
  private meta: Punto | null = null;
  private cerrada = false;
  constructor(private entrada: Entrada) { this.abrir(); addEventListener('online', this.yaHayRed); addEventListener('offline', this.sinRed); }
  private yaHayRed = () => { if (!this.viva && !this.cerrada) { this.intento = 0; this.abrir(); } };
  private sinRed = () => { if (this.ws) this.perder(this.ws); }; // sin esto, el navegador tarda en darse cuenta
  private abrir(): void {
    clearTimeout(this.espera); clearInterval(this.latido); const vieja = this.ws; this.ws = undefined; vieja?.close();
    const ws = this.ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/sala/${this.entrada.codigo}`); this.oido = Date.now();
    this.latido = setInterval(() => { if (Date.now() - this.oido > SORDO + LATIDO && !document.hidden) this.perder(ws); else if (ws.readyState === ws.OPEN) ws.send('ping'); }, LATIDO);
    ws.onopen = () => this.mandar({ t: 'entrar', nombre: this.entrada.nombre, clave: this.entrada.clave });
    ws.onmessage = ({ data }) => {
      if (this.ws !== ws) return; this.oido = Date.now(); if (data === 'pong') return;
      const m = JSON.parse(data as string) as Dice;
      if (m.t === 'no') this.terminar(m.por);
      else if (m.t === 'adentro') { this.entrada.clave = m.clave; guardar(this.entrada); }
      else {
        this.vista = m.sala; this.viva = true; this.intento = 0; if (m.sala.empezada) guardarDeSala(m.sala, this.entrada.clave!);
        const yo = m.sala.jugadores.find((j) => j.id === m.sala.yo); if (this.meta && yo && va(yo.punto) < va(this.meta)) this.mandar({ t: 'llegar', punto: this.meta }); // se pidió sin conexión
        this.alCambiar();
      }
    };
    ws.onclose = ({ code }) => { if (code === 4000 && this.ws === ws) this.terminar('otra'); else this.perder(ws); };
  }
  private perder(ws: WebSocket): void {
    if (this.ws !== ws || this.cerrada) return;
    this.ws = undefined; ws.close(); clearInterval(this.latido); this.viva = false;
    this.espera = setTimeout(() => this.abrir(), Math.min(15_000, 500 * 2 ** this.intento++) * (0.7 + Math.random() * 0.6)); this.alCambiar();
  }
  private terminar(por: Motivo | 'otra'): void { if (this.cerrada) return; this.cerrar(); guardar(null); this.alTerminar(por); }
  private mandar(m: Pide): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  elegir(heroe: Heroe | null): void { this.mandar({ t: 'elegir', heroe }); }
  empezar(): void { this.mandar({ t: 'empezar' }); }
  llegar(punto: Punto): void { if (!this.meta || va(punto) > va(this.meta)) this.meta = punto; this.mandar({ t: 'llegar', punto }); }
  /** Se desconecta sin dejar su lugar. */
  cerrar(): void { this.cerrada = true; this.viva = false; clearTimeout(this.espera); clearInterval(this.latido); removeEventListener('online', this.yaHayRed); removeEventListener('offline', this.sinRed); this.ws?.close(); }
  /** Se va de la sala porque quiso. */
  salir(): void { this.mandar({ t: 'salir' }); guardar(null); this.cerrar(); }
}

/** Entra a una sala y espera la primera respuesta. */
export const entrarASala = (e: Entrada): Promise<Conexion> => new Promise((listo, mal) => {
  const c = new Conexion(e), fin = (por: Motivo | 'otra' | 'red') => { clearTimeout(reloj); c.cerrar(); mal(Object.assign(new Error(AVISOS[por]), { por })); }, reloj = setTimeout(() => fin('red'), 9000);
  c.alTerminar = fin; c.alCambiar = () => { if (!c.vista) return; clearTimeout(reloj); c.alCambiar = () => {}; c.alTerminar = () => {}; listo(c); };
});

/** El grupo durante la partida: a quién se espera y quién perdió la conexión. Si la partida no es en línea, no hace nada. */
export class Compania {
  private c: Conexion | null = null;
  private pide: { punto: Punto; pasar: () => void } | null = null;
  private letrero = Object.assign(document.createElement('p'), { className: 'compania', hidden: true });
  private nota = ''; private reloj?: ReturnType<typeof setTimeout>;
  private estaban = new Map<string, boolean>();
  /** `aqui` es el lugar de esta pantalla. `alcanzar` lleva a donde ya va el grupo, si se adelantó mientras no estabas. */
  constructor(public aqui: Punto, private alcanzar: (p: Punto) => void) { this.letrero.setAttribute('role', 'status'); document.body.append(this.letrero); }
  get enLinea(): boolean { return this.c !== null; }
  get vista(): Vista | null { return this.c?.vista ?? null; }
  /** Se conecta si la partida abierta es de una sala. */
  acompanar(c?: Conexion): void {
    const sala = partidaAbierta()?.sala; if (this.c || (!c && !sala)) return;
    this.c = c ?? new Conexion({ codigo: sala!.codigo, nombre: sala!.nombre, clave: sala!.clave });
    this.c.alCambiar = () => this.revisar(); this.c.alTerminar = (por) => { this.nota = AVISOS[por]; this.pintar(true); }; this.revisar();
  }
  soltar(): void { this.c?.cerrar(); this.c = null; this.pide = null; this.estaban.clear(); this.nota = ''; this.letrero.hidden = true; document.body.classList.remove('esperando'); }
  /** Avisa que llegaste, sin esperar a nadie. */
  llegar(punto: Punto): void { this.c?.llegar(punto); }
  /** Se cumple cuando llegan todos los que tienen conexión. Sin sala, de inmediato. */
  juntos(punto: Punto): Promise<void> {
    if (!this.c || this.pide) return this.c ? new Promise(() => {}) : Promise.resolve();
    return new Promise((pasar) => { this.pide = { punto, pasar }; this.c!.llegar(punto); document.body.classList.add('esperando'); this.revisar(); });
  }
  private revisar(): void {
    const v = this.c?.vista; if (v && this.c!.viva) {
      if (this.pide && va(v.punto) >= va(this.pide.punto)) { const { pasar } = this.pide; this.pide = null; document.body.classList.remove('esperando'); this.letrero.hidden = true; pasar(); return; }
      if (!this.pide && va(v.punto) > va(this.aqui)) { this.aqui = v.punto; this.alcanzar(v.punto); return; }
      for (const { id, nombre, esta } of v.jugadores) { const antes = this.estaban.get(id); if (antes !== undefined && antes !== esta && id !== v.yo) this.anunciar(esta ? `${nombre} volvió.` : `${nombre} perdió la conexión. Su lugar queda guardado.`); this.estaban.set(id, esta); }
    }
    this.pintar();
  }
  private anunciar(texto: string): void { this.nota = texto; clearTimeout(this.reloj); this.reloj = setTimeout(() => { this.nota = ''; this.pintar(); }, 6000); }
  private pintar(fin = false): void {
    const v = this.vista, faltan = this.pide && v ? v.jugadores.filter((j) => j.esta && j.id !== v.yo && va(j.punto) < va(this.pide!.punto)).map((j) => j.nombre) : [];
    const texto = fin ? this.nota : !this.c!.viva ? (v ? 'Se cortó la conexión con el grupo. Volviendo a entrar…' : this.pide ? 'Buscando al grupo…' : '') : faltan.length ? `Esperando a ${lista(faltan)}…` : this.nota;
    if (this.letrero.textContent !== texto) this.letrero.textContent = texto; this.letrero.hidden = !texto;
  }
}
/** Guarda en la pestaña la partida de esta sala como la que se está jugando. */
export const abrirDeSala = (v: Vista): void => abrirPartida(`${v.codigo}-${v.yo}`);
