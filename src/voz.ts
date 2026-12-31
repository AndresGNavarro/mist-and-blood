import { Musica } from './musica.ts';
import type { Recitante } from './mundo/recitante.ts';
import { cartaDe, conjuroDe, mediaDe, type Nivel } from './reglas/cronista.ts';
import { nombre } from './reglas/losetas.ts';
import { diagnosticar, preparar } from './voz/audio.ts';
import type { SilabaCalificada } from './voz/calificar.ts';
import type { Dispositivo } from './voz/constantes.ts';
import { Juez } from './voz/juez.ts';
import { silabear } from './voz/latin.ts';
import { listarMicrofonos, Microfono } from './voz/microfono.ts';
import type { Recitado } from './voz/recitado.ts';
import type { Taller } from './vozTaller.ts';

const NIVELES = ['Base', 'Resonante', 'Arcano'], ORDEN = ['primer', 'segundo', 'tercer'];
// En qué segundo se cierra la brecha en cada verso: los del ejemplo del manual 1.40. Aquí solo avisa: se vino a probar la voz, no la prisa.
const BRECHA = [3, 5.5, 8.5], MAXIMO = 20;
const TOQUE_CORTO = 300, SE_OYE = 0.12, SIN_OIR = 6000, CLAVE_MICRO = 'lengua-arcana:microfono';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const nodo = <K extends keyof HTMLElementTagNameMap>(n: K, mas: Partial<HTMLElementTagNameMap[K]> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(n), mas) as HTMLElementTagNameMap[K]; e.append(...hijos); return e; };
const boton = $<HTMLButtonElement>('recitar'), micro = $<HTMLSelectElement>('micro'), carga = $<HTMLProgressElement>('carga'), resultado = $('resultado'), cajaMicro = micro.closest('section')!;

const conjuro = mediaDe('lengua', 'superior').niveles!, versos = conjuro.map((n) => silabear(n.lectura));
type Estado = 'sin micrófono' | 'abriendo' | 'cargando' | 'listo' | 'grabando' | 'pensando';
let estado: Estado = 'sin micrófono', vozLista = false, sinVoz = false, escena: Recitante | null = null, taller: Taller | null = null, inicio = 0;

const microfono = new Microfono(), juez = new Juez((v) => { carga.value = v; }), musica = new Musica(); // aquí no hay música, para que no entre por el micrófono

// ---------- el conjuro ----------
$('nombre').textContent = cartaDe('lengua').nombre;
const filas = conjuro.map((n, i) => {
  const lectura = nodo('span', { className: 'lectura' }), fila = nodo('li', {}, nodo('span', { className: 'dato' }, NIVELES[i], nodo('span', { textContent: `${String(BRECHA[i]).replace('.', ',')} s` })), nodo('span', { className: 'verso', lang: 'la', textContent: n.verso }), lectura);
  $('versos').append(fila); return { fila, lectura };
});
/** Pinta cómo se lee cada verso. Si ya se recitó, marca las sílabas. */
function pintar(r?: Recitado): void {
  filas.forEach(({ fila, lectura }, i) => {
    const dichas: SilabaCalificada[] | undefined = r?.versos[i]; let k = 0;
    fila.classList.toggle('dicho', !!dichas && !r!.falla);
    lectura.replaceChildren(...(dichas ? conjuro[i].lectura.split(/(\p{L}+)/u).flatMap((parte): (string | Node)[] => {
      if (!/\p{L}/u.test(parte)) return [parte];
      const silabas: Node[] = [];
      for (let largo = 0; largo < parte.length; k++) { silabas.push(nodo('span', { className: r!.falla === 'silaba' && falladas(r!).includes(dichas[k]) ? 'mal' : 'bien', textContent: parte.slice(largo, largo + dichas[k].texto.length) })); largo += dichas[k].texto.length; }
      return silabas;
    }) : [conjuro[i].lectura]));
  });
}
/** Las sílabas que quebraron el conjuro. Si son muchas, solo las del primer verso que falló: ahí hay que volver a empezar. */
function falladas(r: Recitado): SilabaCalificada[] {
  return r.versos.map((v) => v.filter((s) => s.puntaje < r.limite)).find((v) => v.length) ?? [];
}
const correr = (segundos: number) => filas.forEach(({ fila }, i) => { const de = BRECHA[i - 1] ?? 0; fila.style.setProperty('--corre', String(Math.min(1, Math.max(0, (segundos - de) / (BRECHA[i] - de))))); });

// ---------- estados ----------
function avisar(texto: string, error = false): void { $('aviso').textContent = texto; $('aviso').classList.toggle('error', error); if (error) $('anuncio').textContent = texto; }
function cambiar(nuevo: Estado, texto: string): void {
  estado = nuevo; boton.textContent = texto; boton.classList.toggle('grabando', nuevo === 'grabando');
  boton.disabled = nuevo === 'abriendo' || nuevo === 'cargando' || nuevo === 'pensando'; micro.disabled = nuevo === 'grabando' || nuevo === 'pensando' || nuevo === 'abriendo';
  taller?.alCambiar(nuevo === 'listo' || (nuevo === 'sin micrófono' && vozLista));
}
function alistar(): void {
  if (!microfono.abierto) cambiar('sin micrófono', 'Activar micrófono');
  else if (sinVoz) cambiar('cargando', 'La voz no está disponible');
  else if (!vozLista) cambiar('cargando', 'Preparando la voz');
  else cambiar('listo', 'Mantén para recitar');
}

// ---------- el micrófono ----------
const FALLOS: Record<string, string> = {
  NotFoundError: 'No hay un micrófono conectado. Conéctalo y vuelve a intentar.',
  NotAllowedError: 'El micrófono está bloqueado. Permítelo en el icono junto a la dirección y vuelve a intentar.',
  TimeoutError: 'El navegador no responde al pedir el micrófono. Cierra otras pestañas que lo usen o reinicia el navegador.',
};
let oida = false, desde = 0, maximo = 0;
function decirMicro(texto: string, clase: '' | 'oida' | 'falla' = ''): void {
  if ($('oye').textContent !== texto) { $('oye').textContent = texto; if (clase) $('anuncio').textContent = texto; }
  cajaMicro.classList.toggle('oida', clase === 'oida'); cajaMicro.classList.toggle('falla', clase === 'falla');
}
async function abrirMicrofono(id?: string): Promise<void> {
  cambiar('abriendo', 'Permite el micrófono');
  try {
    await microfono.abrir(id).catch((error: DOMException) => {
      if (!id || error.name === 'NotAllowedError' || error.name === 'TimeoutError') throw error;
      localStorage.removeItem(CLAVE_MICRO); // el micrófono guardado ya no está: usa el predeterminado
      return microfono.abrir();
    });
    await listar();
    oida = false; maximo = 0; desde = performance.now(); decirMicro('Di algo: la barra debe moverse.');
  } catch (error) {
    console.error(error);
    decirMicro(FALLOS[(error as DOMException).name] ?? 'No se pudo abrir el micrófono. Revisa que otra aplicación no lo esté usando.', 'falla');
  }
  micro.hidden = $('nivel').hidden = !microfono.abierto; alistar();
}
async function listar(): Promise<void> { micro.replaceChildren(...(await listarMicrofonos()).map(({ id, nombre: n }) => new Option(n, id, false, id === microfono.id))); }
/** Mueve la barra y dice si la voz llega. */
function escuchar(ahora: number): void {
  requestAnimationFrame(escuchar);
  if (!microfono.abierto) return;
  const { nivel } = microfono; $('nivel').style.setProperty('--va', nivel.toFixed(2)); maximo = Math.max(maximo, nivel);
  if (!oida && nivel >= SE_OYE) { oida = true; decirMicro('Te oímos bien.', 'oida'); }
  else if (!oida && ahora - desde > SIN_OIR) decirMicro(maximo < 0.002 ? 'No llega sonido. Revisa si el micrófono está silenciado o elige otro.' : 'Tu voz llega muy baja. Acércate o sube el volumen del micrófono.', 'falla');
  if (estado === 'grabando') { const van = (ahora - inicio) / 1000; correr(van); if (van > MAXIMO) void terminar(); }
}
requestAnimationFrame(escuchar);
micro.addEventListener('change', () => { localStorage.setItem(CLAVE_MICRO, micro.value); void abrirMicrofono(micro.value); });
navigator.mediaDevices?.addEventListener('devicechange', () => { if (microfono.abierto) void listar(); });
microfono.alCerrarse = () => { micro.hidden = $('nivel').hidden = true; if (estado !== 'pensando') { if (estado === 'grabando') { escena?.espera(); correr(0); } alistar(); } decirMicro('Se desconectó el micrófono. Conéctalo y vuelve a activarlo.', 'falla'); };

// ---------- recitar ----------
function empezar(): void {
  if (estado === 'sin micrófono') { void abrirMicrofono(localStorage.getItem(CLAVE_MICRO) ?? undefined); return; }
  if (estado !== 'listo') return;
  resultado.hidden = true; pintar(); avisar(''); musica.callarCapas(); correr(0);
  microfono.empezar(); inicio = performance.now(); cambiar('grabando', 'Suelta al terminar'); escena?.lee();
}
async function terminar(): Promise<void> {
  if (estado !== 'grabando') return;
  const segundos = (performance.now() - inicio) / 1000; cambiar('pensando', 'Escuchando');
  await juzgar(await microfono.terminar(), segundos);
}
function sinCuento(texto: string): void { escena?.espera(); correr(0); alistar(); avisar(texto, true); }
function explicarSilencio(audio: Float32Array): string {
  const causa = diagnosticar(audio);
  return causa === 'sin-datos' ? 'El navegador no entregó sonido. Recarga la página y vuelve a activar el micrófono.' : causa === 'muda' ? 'No llegó sonido de tu micrófono. Revisa si está silenciado o elige otro.' : 'No se oyó tu voz. Acércate al micrófono y repite; no cuenta.';
}
async function juzgar(original: Float32Array, segundos: number): Promise<void> {
  cambiar('pensando', 'Escuchando');
  const audio = preparar(original);
  if (!audio) return sinCuento(explicarSilencio(original));
  try {
    const { resultado: r, ms } = await juez.calificar(audio, versos);
    if (!r.oido) return sinCuento('Solo se oyó ruido. Repite; no cuenta.');
    alistar(); mostrar(r, segundos); taller?.anotar(r, audio, segundos, ms);
  } catch (error) { console.error(error); sinCuento('No se pudo calificar. Vuelve a intentarlo.'); }
}
const decimal = (n: number) => n.toFixed(1).replace('.', ',');
function mostrar(r: Recitado, segundos: number): void {
  const n = r.nivel as Nivel; let titulo: string, dice: string, sigue: string;
  pintar(r); correr(0);
  if (r.falla) {
    titulo = 'Se quiebra'; sigue = 'En una partida te rebota 1 de daño y pierdes el hechizo. Vuelve a intentarlo desde el primer verso.';
    if (r.falla === 'sobra') dice = 'Se oyó algo que no va en el conjuro, o un verso quedó a medias.';
    else { const malas = falladas(r), v = r.versos.findIndex((x) => x.includes(malas[0])); dice = malas.length > 2 ? `El ${ORDEN[v]} verso no se entendió completo.` : `Falló «${malas.map((s) => s.texto).join('» y «')}» en el ${ORDEN[v]} verso.`; }
    escena?.quiebra(); void musica.sonar('quiebre', 0.7);
  } else {
    const { valor, elemento } = conjuroDe('lengua', 'superior', n);
    titulo = NIVELES[n - 1]; dice = `${valor} de daño${elemento ? ` y deja ${nombre(elemento).toLowerCase()}` : ''}. Dijiste: «${conjuro.slice(0, n).map((c) => c.significado).join(' ')}»`;
    sigue = segundos > BRECHA[n - 1] ? `Tu voz funciona, pero en una partida la brecha se habría cerrado: tardaste ${decimal(segundos)} segundos y hay ${String(BRECHA[n - 1]).replace('.', ',')} para el ${ORDEN[n - 1]} verso.` : n < 3 ? `Tu voz funciona. Si te atreves, sigue de corrido con el ${ORDEN[n]} verso.` : 'Tu voz funciona. Es lo más fuerte que da este conjuro.';
    escena?.lanza(n);
  }
  $('calificacion').textContent = titulo; $('efecto').textContent = dice; $('sigue').textContent = sigue; resultado.dataset.sale = r.falla ? 'no' : 'si'; resultado.hidden = false;
  $('anuncio').textContent = `${titulo}. ${dice} ${sigue}`;
  resultado.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// Mantener presionado graba. Un toque corto deja grabando hasta el siguiente toque, para quien no pueda sostener.
let presionado = 0;
const presionar = () => { if (estado === 'grabando') { presionado = 0; void terminar(); return; } presionado = performance.now(); empezar(); };
const soltar = () => { if (estado !== 'grabando' || !presionado) return; if (performance.now() - presionado < TOQUE_CORTO) boton.textContent = 'Toca al terminar'; else void terminar(); };
boton.addEventListener('pointerdown', (e) => { if (e.button === 0) { boton.setPointerCapture(e.pointerId); presionar(); } });
boton.addEventListener('pointerup', soltar); boton.addEventListener('pointercancel', soltar); boton.addEventListener('contextmenu', (e) => e.preventDefault());
const esTecla = (e: KeyboardEvent) => (e.target === boton && (e.key === ' ' || e.key === 'Enter')) || (e.target === document.body && e.key === ' ');
addEventListener('keydown', (e) => { if (esTecla(e)) { e.preventDefault(); if (!e.repeat) presionar(); } });
addEventListener('keyup', (e) => { if (esTecla(e)) { e.preventDefault(); soltar(); } });
// Los lectores de pantalla activan el botón con un clic sin puntero ni tecla.
boton.addEventListener('click', (e) => { if (e.detail === 0 && e.isTrusted && !presionado) presionar(); });

// ---------- arranque ----------
pintar(); alistar();
// Si ya se dio permiso antes, el micrófono se abre solo.
void navigator.permissions?.query({ name: 'microphone' as PermissionName }).then((p) => { if (p.state === 'granted' && estado === 'sin micrófono') void abrirMicrofono(localStorage.getItem(CLAVE_MICRO) ?? undefined); }).catch(() => {});
// El registro, las grabaciones y los porcentajes son solo para desarrollar: con ?taller, y nunca en la versión publicada.
// Quien llega desde la elección de héroes regresa ahí, con el grupo como lo dejó.
if (['#grupo', '#sala'].includes(location.hash)) Object.assign(document.querySelector('header a')!, { href: `./index.html${location.hash}`, textContent: 'Volver al grupo' });
if (import.meta.env.DEV && new URLSearchParams(location.search).has('taller')) void import('./vozTaller.ts').then(({ abrirTaller }) => { taller = abrirTaller(document.querySelector('main')!, (audio) => juzgar(audio, 0)); taller.alCambiar(vozLista); });

async function prepararVoz(): Promise<void> {
  try {
    const forzado = new URLSearchParams(location.search).get('voz') as Dispositivo | null; // ?voz=wasm obliga a usar el procesador, para comparar tiempos
    console.info(`Modelo de voz listo en ${await juez.cargar(forzado ?? undefined)}`); vozLista = true;
  } catch (error) { console.error(error); sinVoz = true; avisar(`No se pudo cargar la voz. ${import.meta.env.DEV ? 'Ejecuta «npm run modelo» y recarga' : 'Recarga'} la página.`, true); }
  carga.hidden = true; if (estado === 'cargando' || estado === 'sin micrófono') alistar();
}
/** Sin el patio la prueba funciona igual: solo no se ve al Cronista. */
async function prepararEscena(): Promise<void> {
  try {
    const { Recitante: R } = await import('./mundo/recitante.ts'), [{ conSonidoDelGrimorio }, { grimorio }, { archivos, turnar }] = await Promise.all([import('./mundo/pool/cronistaSonido.ts'), import('./mundo/pool/momentosCronista.ts'), import('./mundo/pool/sonido.ts')]);
    const toma = turnar(), mesa = { suena: (n: Parameters<typeof toma>[0], como: Parameters<Musica['capa']>[1]) => { void musica.capa(toma(n), como); }, agacha: () => {}, tensa: () => {} };
    escena = await R.crear($<HTMLCanvasElement>('campo'), $('letreros'), conSonidoDelGrimorio(grimorio, mesa));
    document.body.classList.add('listo'); void musica.traer('quiebre').catch(() => {});
    for (const n of archivos) if (!n.startsWith('bestia_')) musica.traerCapa(n).catch((error) => console.error(`Falta el sonido ${n}`, error));
  } catch (error) { console.error('No se pudo abrir el patio', error); }
}
await prepararVoz(); // primero la voz, que es lo que se vino a probar
await prepararEscena();
