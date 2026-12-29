import enemigos from './datos/enemigos.json';
import datos from './datos/escenarios/junquera.json';
import guion from './datos/escenas/encuentro.json';
import misiones from './datos/misiones.json';
import { botonCaptura } from './mundo/captura.ts';
import { GRUPO } from './mundo/grupo.ts';
import { Pueblo, type Lugar } from './mundo/pueblo.ts';
import { Musica } from './musica.ts';
import { Narrador } from './narrador.ts';
import { abrirPortada, irA } from './portada.ts';
import { CERCA, JEFE, puestos } from './reglas/encuentro.ts';
import { distancia } from './reglas/hexagonos.ts';
import { simbolo } from './simbolo.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const texto = $('texto'), lugares = $('lugares'), hexagonos = $<HTMLButtonElement>('hexagonos'), cargando = $('cargando');
const musica = new Musica();
// Deja que se pinte el aviso de carga antes de construir, porque la construcción ocupa el hilo principal.
requestAnimationFrame(() => setTimeout(async () => {
  let pueblo: Pueblo;
  try {
    pueblo = await Pueblo.crear($<HTMLCanvasElement>('pueblo'), GRUPO, $('frases'));
  } catch (error) {
    console.error(error);
    cargando.textContent = 'No se pudo iniciar el pueblo en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
    return;
  }
  const heroes = $('heroes'), golpe = $('golpe');
  const elegir = (boton: HTMLButtonElement) => {
    for (const b of [...lugares.children, ...heroes.children]) b.removeAttribute('aria-current');
    boton.setAttribute('aria-current', 'true');
  };
  const mostrar = (lugar: Lugar, boton: HTMLButtonElement) => { elegir(boton); texto.textContent = lugar.texto; golpe.textContent = GRUPO[0].accion; };
  const jugar = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Jugar' });
  const seguir = () => { elegir(jugar); texto.textContent = pueblo.niebla.puesta ? guion.texto : ''; golpe.textContent = GRUPO[0].accion; };
  jugar.addEventListener('click', () => { pueblo.jugar(); seguir(); });
  lugares.append(jugar);
  datos.lugares.forEach((lugar, i) => {
    const boton = Object.assign(document.createElement('button'), { type: 'button', textContent: lugar.nombre });
    boton.addEventListener('click', () => { pueblo.ir(lugar); mostrar(lugar, boton); });
    lugares.append(boton);
    if (!i) mostrar(lugar, boton);
  });
  const verHeroe = (i: number, directo?: boolean) => {
    pueblo.verHeroe(i, directo);
    elegir(heroes.querySelectorAll('button')[i]);
    golpe.textContent = GRUPO[i].accion;
    if (!pueblo.niebla.puesta) texto.textContent = GRUPO[i].nombre;
  };
  GRUPO.forEach(({ nombre, marca }, i) => {
    const boton = Object.assign(document.createElement('button'), { type: 'button', innerHTML: simbolo(marca) + nombre });
    boton.addEventListener('click', () => verHeroe(i));
    heroes.append(boton);
    const senal = Object.assign(document.createElement('span'), { className: 'senal', innerHTML: simbolo(marca), hidden: true });
    $('senales').append(senal); pueblo.senales.push(senal);
  });
  heroes.after(botonCaptura(() => pueblo.captura.pedir(pueblo.niebla.puesta ? 'Junquera-niebla' : 'Junquera')));
  golpe.addEventListener('click', () => pueblo.golpear());
  hexagonos.addEventListener('click', () => {
    const ver = hexagonos.getAttribute('aria-pressed') !== 'true';
    hexagonos.setAttribute('aria-pressed', String(ver));
    pueblo.verCuadricula(ver);
  });
  const pie = document.querySelector('footer')!, medir = () => { pueblo.vista.margen = pie.offsetHeight / innerHeight; };
  medir(); new ResizeObserver(medir).observe(pie);
  pueblo.alCaminar = () => { $('guia').classList.add('vista'); seguir(); };
  pueblo.alEntrar = () => irA(pueblo.niebla.puesta ? './taberna.html#niebla' : './taberna.html');
  musica.control($('opciones'));
  /** Después de la escena de la taberna: el pueblo con niebla y, en la plazoleta, la banda. */
  const salirConNiebla = () => {
    const cuerpo = document.body.classList, escena = $('escena'), relato = $('relato'), mision = $('mision'), { encuentro } = pueblo, { nombre } = misiones.bandidos, narrador = new Narrador(musica, $('subtitulo'));
    void musica.tocar('niebla'); pueblo.conNiebla(); pueblo.salirDeTaberna(); cuerpo.add('en-niebla'); seguir(); $('guia').textContent = guion.guia; $<HTMLAnchorElement>('volver').href = './taberna.html#niebla';
    encuentro.sonar = (s, fuerza, rapidez) => void musica.sonar(s, fuerza, rapidez); for (const s of ['asta', 'silbido', 'acero'] as const) musica.traer(s).catch(() => {});
    const bandidos = puestos(GRUPO.length).length - 1;
    $('rivales').innerHTML = `<li><b>1</b> jefe, con ${enemigos.jefe.vidaPorHeroe * GRUPO.length} de vida</li><li><b>${bandidos}</b> bandidos, con ${enemigos.bandido.vida} de vida cada uno</li>`;
    // Por el camino, cada texto sale al llegar a cierta distancia de la plazoleta. Si no da tiempo de leerlo antes del encuentro, se omite.
    const camino = [...guion.camino], contar = (faltan: number) => {
      const toca = camino.findLastIndex((c) => faltan <= c.faltan); if (toca < 0 || narrador.habla || faltan <= CERCA + 2) return;
      narrador.contar([camino.splice(0, toca + 1)[toca].texto]);
    };
    pueblo.alPisar = (c) => { if (encuentro.estado === 'lejos') contar(distancia(c, JEFE)); };
    setTimeout(() => { if (camino.length === guion.camino.length) contar(camino[0].faltan); }, 900); // cuando ya se aclaró la pantalla
    encuentro.narrador = narrador; narrador.alistar([...guion.camino.map((c) => c.texto), ...Object.values(guion.narracion)]);
    encuentro.alCambiar = (paso) => {
      const vista = !escena.hidden; narrador.callar(); narrador.donde = paso === 'listo' ? $('subtitulo') : relato;
      const listo = paso === 'listo'; escena.hidden = listo; mision.hidden = !listo; cuerpo.toggle('en-escena', !listo); cuerpo.toggle('en-mision', listo);
      if (!listo) { $('saltar').focus({ preventScroll: true }); return; }
      $('titulo').textContent = nombre; texto.textContent = guion.objetivo; document.title = nombre;
      if (!vista) narrador.contar(Object.values(guion.narracion)); // sin movimiento no hay escena, pero sí se cuenta
    };
    $('saltar').addEventListener('click', () => { if (encuentro.estado === 'escena') encuentro.terminar(); });
    $('repetir').addEventListener('click', () => encuentro.repetir());
    // La pantalla inicial es de antes de la niebla: se abre de nuevo.
    $('inicio').addEventListener('click', (e) => { e.stopImmediatePropagation(); irA('./index.html'); }, { capture: true });
  };
  // La loma es la toma de entrada: tras un momento baja sola a la cámara de juego, salvo que la persona ya esté haciendo otra cosa.
  const llegar = () => {
    if (location.hash === '#niebla') { salirConNiebla(); return; }
    if (location.hash === '#muelle') { pueblo.salirDeTaberna(); seguir(); return; }
    const vista = new URLSearchParams(location.search).get('vista');
    const indice = datos.lugares.findIndex((l) => l.id === vista);
    const personaje = GRUPO.findIndex((h) => h.marca === vista);
    if (personaje >= 0) {
      verHeroe(personaje, true);
      return;
    }
    const posicion = Math.max(0, indice); // Sin vista explícita, la cámara se posa en la loma.
    const lugar = datos.lugares[posicion];
    pueblo.ir(lugar, true);
    mostrar(lugar, lugares.querySelectorAll('button')[posicion + 1]);
    if (indice >= 0) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fin = new AbortController(), espera = setTimeout(() => { fin.abort(); jugar.click(); }, 3500);
    for (const e of ['pointerdown', 'wheel', 'keydown']) addEventListener(e, () => { clearTimeout(espera); fin.abort(); }, { signal: fin.signal, capture: true, passive: true });
  };
  abrirPortada(pueblo, musica, llegar);
  if (import.meta.env.DEV) Object.assign(window, { pueblo, musica });
  document.body.classList.add('listo');
}));
