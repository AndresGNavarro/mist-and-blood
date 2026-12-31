import datos from './datos/escenarios/taberna.json';
import { mandosMapa } from './mapa.ts';
import { botonCaptura } from './mundo/captura.ts';
import { GRUPO } from './mundo/grupo.ts';
import { Taberna } from './mundo/taberna.ts';
import { momentos, type Momento } from './mundo/apertura.ts';
import { Musica } from './musica.ts';
import { avanzaSola, guardarAvance, Narrador } from './narrador.ts';
import { avanzarA, partidaAbierta } from './partidas.ts';
import { Compania } from './sala.ts';
import { ponerPausa } from './pausa.ts';
import { simbolo } from './simbolo.ts';
import { taller } from './taller.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SALIDA = 450; // lo mismo que en taberna.css
const cargando = $('cargando'), hexagonos = $<HTMLButtonElement>('hexagonos'), heroes = $('heroes'), cuarto = $('cuarto'), historia = $<HTMLButtonElement>('historia'), escena = $('escena'), seguir = $('seguir'), sola = $<HTMLButtonElement>('sola'), musica = new Musica(), narrador = new Narrador(musica, $('relato'));
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
$('nombre').textContent = datos.nombre; $('texto').textContent = datos.texto;

// En línea, el grupo sale junto, y quien vuelve tarde alcanza a los demás. Se conecta antes de construir, para que nadie lo dé por ausente mientras carga.
const compania = new Compania('taberna', (p) => { document.body.classList.add('saliendo'); setTimeout(() => location.assign(`./junquera.html#${p}`), quieto.matches ? 0 : SALIDA); });
compania.acompanar();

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
  mandosMapa(taberna.vista);
  taberna.alCaminar = () => $('guia').classList.add('vista');
  let contada = false; // ya pasó la escena: afuera también hay niebla
  taberna.alSalir = async () => { if (!contada && !taller) { void comenzar(); return; } if (contada) await compania.juntos('niebla'); document.body.classList.add('saliendo'); setTimeout(() => location.assign(`./index.html#${contada ? 'niebla' : 'muelle'}`), quieto.matches ? 0 : SALIDA); };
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
    narrador.callar(); document.body.classList.remove('en-escena'); escena.hidden = true; historia.textContent = 'Ver otra vez la escena'; historia.classList.remove('principal'); $('salir').classList.add('principal'); $('texto').textContent = 'Sal al muelle para seguir la historia.'; contada = true; $('salir').hidden = false; $('guia').classList.add('vista'); avanzarA('niebla'); taberna.devolver(); $('taberna').focus({ preventScroll: true });
  };
  const avance = (si: boolean) => { taberna.apertura.sola = si; sola.setAttribute('aria-pressed', String(si)); };
  taberna.apertura.tarda = (m) => narrador.tarda(m.texto, m.quien); avance(avanzaSola());
  sola.addEventListener('click', () => { avance(!taberna.apertura.sola); guardarAvance(taberna.apertura.sola); });
  let ultimo = 0;
  const avanzar = () => { const ya = performance.now(); if (!taberna.apertura.activa || ya - ultimo < 350) return; ultimo = ya; taberna.apertura.seguir(); }; // sin saltarse una frase por un doble clic
  const comenzar = () => fundir(async () => { narrador.alistar(momentos); taberna.apertura.alCambiar = mostrar; await taberna.comenzar(); document.body.classList.add('en-escena'); escena.hidden = false; seguir.focus({ preventScroll: true }); });
  historia.addEventListener('click', () => void comenzar());
  escena.addEventListener('click', (e) => { if (!(e.target as Element).closest('#saltar, #sola')) avanzar(); });
  $('saltar').addEventListener('click', () => void fundir(() => taberna.apertura.saltar()));
  addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('saliendo'); }); // si se vuelve con «atrás»
  if (taller) heroes.after(botonCaptura(() => taberna.captura.pedir('Barcaza' + (taberna.vista.enMapa ? '-mapa' : '') + (contada ? '-niebla' : ''))));
  if (taller) musica.control($('opciones')); void musica.tocar('pueblo');
  const salir = $('salir'); salir.hidden = !taller; // quien juega sale después de la escena
  const tacto = matchMedia('(pointer: coarse)').matches; if (tacto) $('guia').textContent = 'Toca a la gente para saber qué dice o qué piensa. Elige un personaje y toca el piso para que se levante y camine.';
  ponerPausa({
    musica, detener: (si) => { taberna.pausa = si; },
    sala: () => compania.vista,
    ayuda: () => (taberna.apertura.activa ? [`${tacto ? 'Toca la pantalla' : 'Haz clic'} o pulsa «Seguir» para pasar al siguiente texto.`]
      : [`${tacto ? 'Toca' : 'Pon el puntero sobre'} a la gente para saber qué dice o qué piensa.`, `Elige un personaje y ${tacto ? 'toca' : 'haz clic en'} el piso para que camine.`, contada ? 'Sal por la puerta para seguir la historia.' : 'Pulsa «Empezar la historia» cuando el grupo esté listo.']),
    salir: () => { document.body.classList.add('saliendo'); setTimeout(() => location.assign('./index.html#partidas'), quieto.matches ? 0 : SALIDA); },
  });
  if (import.meta.env.DEV) Object.assign(window, { taberna, musica });
  avanzarA('taberna'); const mio = GRUPO.findIndex((h) => h.marca === partidaAbierta()?.sala?.heroe); if (mio >= 0) taberna.elegir(mio, false); // en línea, cada quien empieza con el suyo
  if (location.hash === '#niebla') { taberna.apertura.alCambiar = mostrar; await taberna.comenzar(); taberna.apertura.saltar(); } // se vuelve del pueblo con niebla
  if (new URLSearchParams(location.search).get('vista') === 'mapa') taberna.vista.mapa(true, true);
  document.body.classList.add('listo');
}));
