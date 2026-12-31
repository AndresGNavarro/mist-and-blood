import type { Ambiente, Efecto, Musica } from './musica.ts';
import type { Pueblo } from './mundo/pueblo.ts';
import { paradas } from './mundo/recorrido.ts';
import efectos from './datos/efectos.json';
import { taller } from './taller.ts';
import { GRUPO } from './mundo/grupo.ts';
import { avanzaSola, Narrador } from './narrador.ts';
import { Panel } from './panel.ts';
import { ponerPausa } from './pausa.ts';
import { abrirPartida, cerrarPartida, leerBorrador, partidaAbierta, type Partida } from './partidas.ts';
import { abrirDeSala, entrarASala, salaAbierta, type Compania, type Conexion } from './sala.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FUNDIDO = 450; // lo mismo que en portada.css

/** Oscurece la pantalla y pasa a otra página del juego. */
export function irA(pagina: string): void {
  document.body.classList.add('pasando');
  setTimeout(() => location.assign(pagina), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : FUNDIDO);
}
addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('pasando'); }); // si se vuelve con «atrás»

/** La pantalla inicial, sobre el pueblo ya construido. `llegar` se llama cuando se entra directo al pueblo. */
export async function abrirPortada(pueblo: Pueblo, musica: Musica, llegar: () => void, compania: Compania): Promise<void> {
  const cuerpo = document.body.classList, entrar = $<HTMLButtonElement>('entrar'), menu = $('menu'), jugar = $<HTMLButtonElement>('jugar'), juego = document.querySelector('main')!;
  const { recorrido } = pueblo, escena = $('escena'), seguir = $('seguir'), narrador = new Narrador(musica, $('relato'));
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  /** Oscurece la pantalla, cambia lo que hay detrás y la vuelve a abrir. */
  const pasar = async (cambio: () => void) => { cuerpo.add('pasando'); await espera(calma.matches ? 0 : FUNDIDO); cambio(); cuerpo.remove('pasando'); };

  const alistar = () => { narrador.alistar(paradas.map((p) => p.texto)); for (const s of [...Object.keys(efectos.ambientes), ...Object.keys(efectos.sonidos)] as (Ambiente | Efecto)[]) musica.traer(s).catch(() => {}); };
  const mostrarMenu = () => { alistar(); entrar.hidden = true; menu.hidden = false; jugar.focus({ preventScroll: true }); };
  let adentro = false; // se está en el pueblo, no en la portada ni en su recorrido
  const componer = () => { adentro = false; void musica.rodear(null); escena.hidden = seguir.hidden = true; cuerpo.remove('en-escena'); pueblo.portada(); juego.inert = true; cuerpo.add('en-portada'); document.title = 'Mist & Blood'; };

  // La aventura empieza con un recorrido por el pueblo, que termina en la puerta de la taberna.
  pueblo.puestas.sonar = (s, fuerza, rapidez) => void musica.sonar(s, fuerza, rapidez);
  recorrido.tarda = (p) => narrador.tarda(p.texto) + (p.pausa ?? 0);
  recorrido.alCambiar = (p) => { if (!p) { narrador.callar(); void musica.rodear(null); void compania.juntos('taberna').then(() => irA('./taberna.html')); return; } if (p.musica) void musica.tocar(p.musica); if (p.ambiente) void musica.rodear(p.ambiente); narrador.decir(p.texto); };
  const presentar = () => void pasar(() => { panel.abrir(null); history.replaceState(null, '', '#partidas'); cuerpo.remove('en-portada'); cuerpo.add('en-escena'); escena.setAttribute('aria-label', 'La presentación'); escena.hidden = seguir.hidden = false; recorrido.sola = avanzaSola(); pueblo.presentar(); seguir.focus({ preventScroll: true }); });
  // «Iniciar» abre las partidas. Cada pantalla tiene su dirección, para que «atrás» y recargar funcionen.
  type Pantalla = 'portada' | 'partidas' | 'grupo' | 'sala';
  const jugarPartida = ({ id, punto }: Partida) => {
    if (cuerpo.contains('pasando')) return;
    abrirPartida(id);
    if (punto === 'inicio') { compania.aqui = 'inicio'; compania.acompanar(); presentar(); } else irA(punto === 'taberna' ? './taberna.html' : `./junquera.html#${punto}`);
  };
  /** Ya empezó la partida de esta sala, o se vuelve a ella: sigue donde va el grupo. */
  const jugarSala = (c: Conexion) => { const { punto } = c.vista!; abrirDeSala(c.vista!); if (punto === 'inicio') { compania.aqui = 'inicio'; compania.acompanar(c); } else c.cerrar(); jugarPartida(partidaAbierta()!); };
  const enDireccion = (): Pantalla => (location.hash === '#sala' && salaAbierta() ? 'sala' : location.hash === '#grupo' && leerBorrador() ? 'grupo' : ['#partidas', '#grupo', '#sala'].includes(location.hash) ? 'partidas' : 'portada');
  const mostrar = (p: Pantalla) => { cerrarPartida(); compania.soltar(); pueblo.vista.serena = p === 'grupo' || p === 'sala'; panel.abrir(p === 'portada' ? null : p); if (p === 'portada') mostrarMenu(); };
  const panel = new Panel({
    silueta: (h) => pueblo.silueta(GRUPO.findIndex((g) => g.marca === h)), jugar: (p) => { if (!p.sala) { jugarPartida(p); return Promise.resolve(); } return entrarASala({ codigo: p.sala.codigo, nombre: p.sala.nombre, clave: p.sala.clave }).then(jugarSala); }, jugarSala,
    elegir: (h) => pueblo.elegir(h && h.map((x) => GRUPO.findIndex((g) => g.marca === x))),
    ir: (p) => { history.pushState(null, '', p === 'portada' ? location.pathname + location.search : `#${p}`); mostrar(p); },
  });
  jugar.addEventListener('click', () => { history.pushState(null, '', '#partidas'); mostrar('partidas'); });
  /** Deja la presentación y vuelve a la pantalla de esta dirección. */
  const regresar = () => { narrador.callar(); void musica.tocar('portada'); void pasar(() => { componer(); mostrar(enDireccion()); }); };
  addEventListener('popstate', () => { if (adentro) location.reload(); else if (recorrido.activo) regresar(); else mostrar(enDireccion()); });
  let ultimo = 0;
  escena.addEventListener('click', (e) => { const ya = performance.now(); if (!recorrido.activo || (e.target as Element).closest('#saltar') || ya - ultimo < 350) return; ultimo = ya; recorrido.seguir(); }); // sin saltarse un texto por un doble clic
  $('saltar').addEventListener('click', () => { if (recorrido.activo) recorrido.terminar(); });
  addEventListener('pageshow', (e) => { if (e.persisted && !adentro) { componer(); mostrar(enDireccion()); void musica.tocar('portada'); } }); // si se vuelve con «atrás»
  $('inicio').addEventListener('click', () => { void musica.tocar('portada'); history.replaceState(null, '', location.pathname); void pasar(() => { componer(); mostrar('portada'); }); });
  // Las flechas recorren el menú, como en cualquier juego.
  menu.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], lista = [...menu.querySelectorAll<HTMLElement>('nav > *')], i = lista.indexOf(document.activeElement as HTMLElement);
    if (paso && i >= 0) { e.preventDefault(); lista[(i + paso + lista.length) % lista.length].focus(); }
  });
  const tacto = matchMedia('(pointer: coarse)').matches;
  ponerPausa({
    musica, detener: (si) => { pueblo.pausa = si; },
    sala: () => compania.vista,
    ayuda: () => {
      if (!escena.hidden) return recorrido.activo ? [`${tacto ? 'Toca la pantalla' : 'Haz clic'} o pulsa «Seguir» para pasar al siguiente texto.`] : ['Pulsa «Saltar la escena» para ir directo a la plazoleta.'];
      const mira = [`Arrastra ${tacto ? 'un dedo ' : ''}para mirar alrededor.`, tacto ? 'Acércate o aléjate con dos dedos. Al alejarte del todo se ve el mapa completo.' : 'Acércate o aléjate con la rueda. Al alejarte del todo se ve el mapa completo.'];
      return cuerpo.contains('en-mision') ? mira : [`${tacto ? 'Toca' : 'Haz clic en'} el suelo para caminar.`, ...mira];
    },
    // En el pueblo hay que construir otra vez la loma, con el grupo antes de la niebla.
    salir: () => { if (adentro) { cuerpo.add('pasando'); setTimeout(() => { history.pushState(null, '', '#partidas'); location.reload(); }, calma.matches ? 0 : FUNDIDO); return; } history.replaceState(null, '', '#partidas'); regresar(); },
  });
  // Con `?taller`, y solo al desarrollar, el menú suma las pantallas de trabajo. Quien juega ve nada más dos opciones.
  if (taller) for (const [textContent, href] of [['La Junquera', './junquera.html'], ['Camino del bosque', './bosque.html'], ['Habilidades', './habilidades.html']]) menu.querySelector('nav')!.append(Object.assign(document.createElement('a'), { textContent, href }));

  if (!cuerpo.contains('en-portada')) { document.title = 'La Junquera'; adentro = true; void musica.tocar('pueblo'); llegar(); return; }
  componer(); void musica.tocar('portada');
  if (enDireccion() !== 'portada') { alistar(); mostrar(enDireccion()); return; }
  if (await musica.permitida()) { mostrar('portada'); return; }
  // El primer toque abre el menú y deja que empiece la música.
  entrar.textContent = matchMedia('(pointer: coarse)').matches ? 'Toca para empezar' : 'Pulsa cualquier tecla';
  entrar.hidden = false; entrar.focus({ preventScroll: true });
  const listo = new AbortController(), abrir = (e: Event) => {
    if (e instanceof KeyboardEvent && (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Escape'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey)) return;
    e.preventDefault(); listo.abort(); mostrarMenu();
  };
  addEventListener('keydown', abrir, { signal: listo.signal });
  $('portada').addEventListener('click', abrir, { signal: listo.signal });
}
