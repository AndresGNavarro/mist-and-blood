// Las salas en línea. Cada una es un «Durable Object» de Cloudflare: un pequeño servidor propio que guarda su estado y se duerme mientras nadie manda nada.
// Aquí solo está la red; las reglas viven en `src/reglas/sala.ts`.
import { CADUCA, crearSala, elegir, empezar, entrar, esperan, GRACIA, limpiarNombre, llegar, revisar, salir, soltar, ver, type Dice, type Pide, type Sala } from '../src/reglas/sala.ts';
import { LETRAS } from './puerta.ts';

/** Lo que se usa de Cloudflare, sin traer todos sus tipos. */
interface Enchufe extends WebSocket { serializeAttachment(x: unknown): void; deserializeAttachment(): unknown }
interface Contexto {
  storage: { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<void>; deleteAll(): Promise<void>; setAlarm(t: number): Promise<void> };
  acceptWebSocket(ws: WebSocket): void; getWebSockets(): Enchufe[]; setWebSocketAutoResponse(p: unknown): void; getWebSocketAutoResponseTimestamp(ws: WebSocket): Date | null;
}
declare const WebSocketPair: new () => { 0: WebSocket; 1: Enchufe };
declare const WebSocketRequestResponsePair: new (pide: string, da: string) => unknown;
export interface EntornoSalas { SALAS: { idFromName(n: string): unknown; get(id: unknown): { fetch(p: Request): Promise<Response> } } }
/** Lo que se recuerda de cada conexión, aunque la sala se duerma. */
interface Dato { id?: string; desde: number }

const LARGO = 6, MAXIMO = 500, CONEXIONES = 12; // letras del código, letras por mensaje y conexiones por sala
const CALLADO = 90_000; // sin ningún «ping» en este tiempo, la conexión está muerta aunque nadie la haya cerrado
const REVISION = 20_000;
const CODIGO = new RegExp(`^[${LETRAS}]{${LARGO}}$`);
const crearCodigo = () => { let c = ''; while (c.length < LARGO) for (const n of crypto.getRandomValues(new Uint8Array(LARGO))) if (n < 240 && c.length < LARGO) c += LETRAS[n % LETRAS.length]; return c; };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

/** `POST /sala` crea una sala y devuelve su código. `GET /sala/CODIGO` abre la conexión con ella. */
export async function salas(pedido: Request, { SALAS }: EntornoSalas): Promise<Response> {
  const { pathname, host } = new URL(pedido.url), origen = pedido.headers.get('Origin');
  let de = ''; try { de = new URL(origen ?? '').host; } catch { /* sin origen */ }
  if (!de || ![host, pedido.headers.get('Host')].includes(de)) return json({ error: 'No permitido' }, 403); // solo desde el propio juego
  if (pathname === '/sala' && pedido.method === 'POST') {
    let nombre = ''; try { const t = await pedido.text(); if (t.length <= MAXIMO) nombre = limpiarNombre((JSON.parse(t) as { nombre?: unknown }).nombre, 30); } catch { /* se rechaza abajo */ }
    if (!nombre) return json({ error: 'Falta el nombre' }, 400);
    for (let i = 0; i < 5; i++) {
      const codigo = crearCodigo(), r = await SALAS.get(SALAS.idFromName(codigo)).fetch(new Request(`https://sala/${codigo}`, { method: 'POST', body: nombre }));
      if (r.status === 201) return json({ codigo }, 201);
    }
    return json({ error: 'No se pudo crear' }, 503);
  }
  const codigo = pathname.slice('/sala/'.length);
  if (!pathname.startsWith('/sala/') || !CODIGO.test(codigo) || pedido.method !== 'GET') return json({ error: 'No existe' }, 404);
  if (pedido.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'Hace falta una conexión continua' }, 426);
  return SALAS.get(SALAS.idFromName(codigo)).fetch(pedido);
}

export class Mesa {
  private sala: Sala | null | undefined;
  constructor(private ctx: Contexto) { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } // contesta sin despertar a la sala
  private async leer(): Promise<Sala | null> { if (this.sala === undefined) this.sala = ((await this.ctx.storage.get('sala')) as Sala | undefined) ?? null; return this.sala; }

  async fetch(pedido: Request): Promise<Response> {
    const sala = await this.leer();
    if (pedido.method === 'POST') {
      if (sala) return new Response(null, { status: 409 });
      this.sala = crearSala(new URL(pedido.url).pathname.slice(1), await pedido.text(), Date.now()); await this.guardar(); return new Response(null, { status: 201 });
    }
    if (this.ctx.getWebSockets().length >= CONEXIONES) return new Response(null, { status: 503 });
    const { 0: suya, 1: mia } = new WebSocketPair(); this.ctx.acceptWebSocket(mia); mia.serializeAttachment({ desde: Date.now() } satisfies Dato);
    if (!sala) { this.decir(mia, { t: 'no', por: 'no-existe' }); mia.close(4004, 'no-existe'); }
    return new Response(null, { status: 101, webSocket: suya } as ResponseInit);
  }

  async webSocketMessage(ws: Enchufe, texto: string | ArrayBuffer): Promise<void> {
    const sala = await this.leer(); if (!sala || typeof texto !== 'string' || texto.length > MAXIMO) { ws.close(1008, 'mensaje'); return; }
    let m: Pide; try { m = JSON.parse(texto) as Pide; } catch { ws.close(1008, 'mensaje'); return; }
    const dato = ws.deserializeAttachment() as Dato, ahora = Date.now();
    if (m?.t === 'entrar') {
      if (dato.id) return;
      const j = entrar(sala, { nombre: limpiarNombre(m.nombre), clave: typeof m.clave === 'string' ? m.clave : undefined }, { id: crypto.randomUUID().slice(0, 8), clave: crypto.randomUUID() }, ahora);
      if (typeof j === 'string') { this.decir(ws, { t: 'no', por: j }); ws.close(4001, j); return; }
      for (const otro of this.de(j.id)) { otro.serializeAttachment({ desde: 0 } satisfies Dato); otro.close(4000, 'otra'); } // la misma partida abierta en otra pestaña
      ws.serializeAttachment({ id: j.id, desde: ahora } satisfies Dato); this.decir(ws, { t: 'adentro', clave: j.clave });
    } else {
      if (!dato.id) { ws.close(1008, 'entrar'); return; }
      if (m?.t === 'elegir') elegir(sala, dato.id, m.heroe, ahora);
      else if (m?.t === 'empezar') empezar(sala, dato.id, ahora);
      else if (m?.t === 'llegar') llegar(sala, dato.id, m.punto, ahora);
      else if (m?.t === 'salir') { salir(sala, dato.id, ahora); ws.serializeAttachment({ desde: 0 } satisfies Dato); ws.close(1000, 'salir'); }
      else { ws.close(1008, 'mensaje'); return; }
    }
    await this.guardar(); this.avisar();
  }
  async webSocketClose(ws: Enchufe): Promise<void> { try { ws.close(1000); } catch { /* ya estaba cerrada */ } await this.perder(ws); } // hay que contestar el cierre, o el otro lado se queda esperando
  async webSocketError(ws: Enchufe): Promise<void> { await this.perder(ws); }
  private async perder(ws: Enchufe): Promise<void> {
    const sala = await this.leer(), { id } = ws.deserializeAttachment() as Dato; if (!sala || !id) return;
    ws.serializeAttachment({ desde: 0 } satisfies Dato); if (this.de(id).length) return;
    soltar(sala, id, Date.now()); await this.guardar(); this.avisar();
  }

  /** Despierta para dejar de esperar a quien se fue, y para borrar la sala que ya nadie usa. */
  async alarm(): Promise<void> {
    const sala = await this.leer(), ahora = Date.now(); if (!sala) return;
    if (!this.ctx.getWebSockets().length && ahora - sala.usada >= CADUCA) { this.sala = null; await this.ctx.storage.deleteAll(); return; }
    for (const ws of this.ctx.getWebSockets()) {
      const { id, desde } = ws.deserializeAttachment() as Dato, oido = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? desde;
      if (ahora - Math.max(oido, desde) > CALLADO) { ws.serializeAttachment({ desde: 0 } satisfies Dato); try { ws.close(4008, 'callado'); } catch { /* ya estaba cerrada */ } if (id && !this.de(id).length) soltar(sala, id, ahora); }
    }
    revisar(sala, ahora); await this.guardar(); this.avisar();
  }

  private de(id: string): Enchufe[] { return this.ctx.getWebSockets().filter((w) => (w.deserializeAttachment() as Dato).id === id); }
  private decir(ws: WebSocket, d: Dice): void { try { ws.send(JSON.stringify(d)); } catch { /* se cerró en este momento */ } }
  private avisar(): void { const ahora = Date.now(); for (const ws of this.ctx.getWebSockets()) { const { id } = ws.deserializeAttachment() as Dato; if (id) this.decir(ws, { t: 'sala', sala: ver(this.sala!, id, ahora) }); } }
  private async guardar(): Promise<void> {
    const s = this.sala!, ahora = Date.now(), citas = [s.usada + CADUCA, ...s.jugadores.flatMap((j) => (j.ausente !== null && ahora - j.ausente < GRACIA ? [j.ausente + GRACIA + 50] : []))];
    if (esperan(s, ahora) || !s.empezada && this.ctx.getWebSockets().length > 1) citas.push(ahora + REVISION);
    await this.ctx.storage.put('sala', s); await this.ctx.storage.setAlarm(Math.max(ahora + 50, Math.min(...citas)));
  }
}
