import type { Musica } from './musica.ts';
import type { Pueblo } from './mundo/pueblo.ts';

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
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  /** Oscurece la pantalla, cambia lo que hay detrás y la vuelve a abrir. */
  const pasar = async (cambio: () => void) => { cuerpo.add('pasando'); await espera(calma.matches ? 0 : FUNDIDO); cambio(); cuerpo.remove('pasando'); };

  const mostrarMenu = () => { entrar.hidden = true; menu.hidden = false; jugar.focus({ preventScroll: true }); };
  const componer = () => { pueblo.portada(); juego.inert = true; cuerpo.add('en-portada'); document.title = 'Mist & Blood'; };

  jugar.addEventListener('click', () => irA('./taberna.html')); // la aventura empieza ahí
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
