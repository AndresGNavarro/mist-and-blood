import type { Ambiente, Efecto, Musica } from './musica.ts';
import type { Pueblo } from './mundo/pueblo.ts';
import { paradas } from './mundo/recorrido.ts';
import efectos from './datos/efectos.json';
import { avanzaSola, Narrador } from './narrador.ts';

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
export async function abrirPortada(pueblo: Pueblo, musica: Musica, llegar: () => void): Promise<void> {
  const cuerpo = document.body.classList, entrar = $<HTMLButtonElement>('entrar'), menu = $('menu'), jugar = $<HTMLButtonElement>('jugar'), completa = $<HTMLButtonElement>('completa'), juego = document.querySelector('main')!;
  const { recorrido } = pueblo, escena = $('escena'), seguir = $('seguir'), narrador = new Narrador(musica, $('relato'));
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  /** Oscurece la pantalla, cambia lo que hay detrás y la vuelve a abrir. */
  const pasar = async (cambio: () => void) => { cuerpo.add('pasando'); await espera(calma.matches ? 0 : FUNDIDO); cambio(); cuerpo.remove('pasando'); };

  const mostrarMenu = () => { narrador.alistar(paradas.map((p) => p.texto)); for (const s of [...Object.keys(efectos.ambientes), ...Object.keys(efectos.sonidos)] as (Ambiente | Efecto)[]) musica.traer(s).catch(() => {}); entrar.hidden = true; menu.hidden = false; jugar.focus({ preventScroll: true }); };
  const componer = () => { void musica.rodear(null); escena.hidden = seguir.hidden = true; cuerpo.remove('en-escena'); pueblo.portada(); juego.inert = true; cuerpo.add('en-portada'); document.title = 'Mist & Blood'; };

  // La aventura empieza con un recorrido por el pueblo, que termina en la puerta de la taberna.
  pueblo.puestas.sonar = (s, fuerza, rapidez) => void musica.sonar(s, fuerza, rapidez);
  recorrido.tarda = (p) => narrador.tarda(p.texto) + (p.pausa ?? 0);
  recorrido.alCambiar = (p) => { if (!p) { narrador.callar(); void musica.rodear(null); irA('./taberna.html'); return; } if (p.musica) void musica.tocar(p.musica); if (p.ambiente) void musica.rodear(p.ambiente); narrador.decir(p.texto); };
  jugar.addEventListener('click', () => { if (!cuerpo.contains('pasando')) void pasar(() => { cuerpo.remove('en-portada'); cuerpo.add('en-escena'); escena.setAttribute('aria-label', 'La presentación'); escena.hidden = seguir.hidden = false; recorrido.sola = avanzaSola(); pueblo.presentar(); seguir.focus({ preventScroll: true }); }); });
  let ultimo = 0;
  escena.addEventListener('click', (e) => { const ya = performance.now(); if (!recorrido.activo || (e.target as Element).closest('#saltar') || ya - ultimo < 350) return; ultimo = ya; recorrido.seguir(); }); // sin saltarse un texto por un doble clic
  $('saltar').addEventListener('click', () => { if (recorrido.activo) recorrido.terminar(); });
  addEventListener('pageshow', (e) => { if (e.persisted && recorrido.activo) { componer(); mostrarMenu(); void musica.tocar('portada'); } }); // si se vuelve con «atrás»
  $('inicio').addEventListener('click', () => { void musica.tocar('portada'); history.replaceState(null, '', location.pathname); void pasar(() => { componer(); mostrarMenu(); }); });
  // Las flechas recorren el menú, como en cualquier juego.
  menu.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], lista = [...menu.querySelectorAll<HTMLElement>('nav > *')], i = lista.indexOf(document.activeElement as HTMLElement);
    if (paso && i >= 0) { e.preventDefault(); lista[(i + paso + lista.length) % lista.length].focus(); }
  });
  musica.control($('ajustes'));
  completa.hidden = !document.fullscreenEnabled;
  completa.addEventListener('click', () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  document.addEventListener('fullscreenchange', () => { completa.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; });

  if (!cuerpo.contains('en-portada')) { document.title = 'La Junquera'; void musica.tocar('pueblo'); llegar(); return; }
  componer(); void musica.tocar('portada');
  if (await musica.permitida()) { mostrarMenu(); return; }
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
