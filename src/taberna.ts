import datos from './datos/escenarios/taberna.json';
import { GRUPO } from './mundo/grupo.ts';
import { Taberna } from './mundo/taberna.ts';
import { momentos, type Momento } from './mundo/apertura.ts';
import { Musica } from './musica.ts';
import { Narrador, TIENE_VOZ } from './narrador.ts';
import { simbolo } from './simbolo.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SALIDA = 450; // lo mismo que en taberna.css
const cargando = $('cargando'), hexagonos = $<HTMLButtonElement>('hexagonos'), heroes = $('heroes'), cuarto = $('cuarto'), historia = $<HTMLButtonElement>('historia'), escena = $('escena'), seguir = $('seguir'), sola = $<HTMLButtonElement>('sola'), musica = new Musica(), narrador = new Narrador(musica, $('relato'));
const SOLA = 'lengua-arcana:avance'; // si la escena avanza sin tocar nada
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
$('nombre').textContent = datos.nombre; $('texto').textContent = datos.texto;

// Deja que se pinte el aviso de carga antes de construir, porque la construcción ocupa el hilo principal.
requestAnimationFrame(() => setTimeout(async () => {
  let taberna: Taberna;
  try {
    taberna = await Taberna.crear($<HTMLCanvasElement>('taberna'), $('frases'), musica);
  } catch (error) {
    console.error(error);
    cargando.textContent = 'No se pudo abrir la taberna en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
    return;
  }
  const marcar = (i: number) => [...heroes.children].forEach((b, j) => { if (j === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  GRUPO.forEach(({ nombre, marca }, i) => {
    const boton = Object.assign(document.createElement('button'), { type: 'button', innerHTML: simbolo(marca) + nombre });
    boton.addEventListener('click', () => taberna.elegir(i)); heroes.append(boton);
  });
  marcar(taberna.elegido); taberna.alElegir = marcar;
  taberna.alCaminar = () => $('guia').classList.add('vista');
  let contada = false; // ya pasó la escena: afuera también hay niebla
  taberna.alSalir = () => { document.body.classList.add('saliendo'); setTimeout(() => location.assign(`./index.html#${contada ? 'niebla' : 'muelle'}`), quieto.matches ? 0 : SALIDA); };
  cuarto.addEventListener('click', () => taberna.verTodo());
  $('salir').addEventListener('click', () => taberna.salir());
  hexagonos.addEventListener('click', () => {
    const ver = hexagonos.getAttribute('aria-pressed') !== 'true';
    hexagonos.setAttribute('aria-pressed', String(ver)); taberna.verCuadricula(ver);
  });
  /** Oscurece un momento, hace el cambio y vuelve a aclarar. */
  const fundir = async (cambio: () => unknown) => { document.body.classList.add('saliendo'); await new Promise((r) => setTimeout(r, quieto.matches ? 0 : SALIDA)); await cambio(); document.body.classList.remove('saliendo'); };
  const mostrar = (m: Momento | null) => {
    if (m) { narrador.decir(m.texto, m.quien); return; }
    narrador.callar(); document.body.classList.remove('en-escena'); escena.hidden = true; historia.textContent = 'Ver otra vez la escena'; historia.classList.remove('principal'); $('salir').classList.add('principal'); $('texto').textContent = 'Sal al muelle para seguir la historia.'; contada = true; taberna.devolver(); $('taberna').focus({ preventScroll: true });
  };
  const avance = (si: boolean) => { taberna.apertura.sola = si; sola.setAttribute('aria-pressed', String(si)); };
  taberna.apertura.tarda = (m) => narrador.tarda(m.texto, m.quien); avance((localStorage.getItem(SOLA) ?? (TIENE_VOZ ? 'si' : 'no')) === 'si'); // con voz, la escena corre sola salvo que se haya pedido lo contrario
  sola.addEventListener('click', () => { avance(!taberna.apertura.sola); localStorage.setItem(SOLA, taberna.apertura.sola ? 'si' : 'no'); });
  let ultimo = 0;
  const avanzar = () => { const ya = performance.now(); if (!taberna.apertura.activa || ya - ultimo < 350) return; ultimo = ya; taberna.apertura.seguir(); }; // sin saltarse una frase por un doble clic
  const comenzar = () => fundir(async () => { narrador.alistar(momentos.filter((m) => !m.quien).map((m) => m.texto)); taberna.apertura.alCambiar = mostrar; await taberna.comenzar(); document.body.classList.add('en-escena'); escena.hidden = false; seguir.focus({ preventScroll: true }); });
  historia.addEventListener('click', () => void comenzar());
  escena.addEventListener('click', (e) => { if (!(e.target as Element).closest('#saltar, #sola')) avanzar(); });
  $('saltar').addEventListener('click', () => void fundir(() => taberna.apertura.saltar()));
  addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('saliendo'); }); // si se vuelve con «atrás»
  musica.control($('opciones')); void musica.tocar('pueblo');
  if (import.meta.env.DEV) Object.assign(window, { taberna, musica });
  if (location.hash === '#niebla') { taberna.apertura.alCambiar = mostrar; await taberna.comenzar(); taberna.apertura.saltar(); } // se vuelve del pueblo con niebla
  document.body.classList.add('listo');
}));
