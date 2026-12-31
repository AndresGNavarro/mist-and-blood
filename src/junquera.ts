import enemigos from './datos/enemigos.json';
import datos from './datos/escenarios/junquera.json';
import guion from './datos/escenas/encuentro.json';
import misiones from './datos/misiones.json';
import { mandosMapa } from './mapa.ts';
import { botonCaptura } from './mundo/captura.ts';
import { GRUPO } from './mundo/grupo.ts';
import type { Llegada } from './mundo/llegada.ts';
import { Pueblo, type Lugar } from './mundo/pueblo.ts';
import { Musica } from './musica.ts';
import { Narrador } from './narrador.ts';
import { avanzarA, partidaAbierta } from './partidas.ts';
import { abrirPortada, irA } from './portada.ts';
import { Compania } from './sala.ts';
import { CERCA, JEFE, puestos } from './reglas/encuentro.ts';
import { distancia } from './reglas/hexagonos.ts';
import { simbolo } from './simbolo.ts';
import { taller } from './taller.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const texto = $('texto'), lugares = $('lugares'), hexagonos = $<HTMLButtonElement>('hexagonos'), cargando = $('cargando');
const musica = new Musica();
/** «La luz» todavía no la dispara ningún combate y adelanta a una criatura: se ve al trabajar, no en lo que se publica. */
const LLEGADA = import.meta.env.MODE !== 'web', aLaLuz = LLEGADA && location.hash === '#farolero';
// En línea, avisa que llegaste antes de construir el pueblo, para que nadie te dé por ausente mientras carga.
const compania = new Compania(location.hash === '#bandidos' ? 'bandidos' : 'niebla', (p) => irA(p === 'taberna' ? './taberna.html' : `./junquera.html#${p}`));
if (['#niebla', '#bandidos'].includes(location.hash)) compania.acompanar();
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
  mandosMapa(pueblo.vista);
  pueblo.vista.alMapa((_, explorar) => {
    if (!explorar) return;
    lugares.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (!pueblo.niebla.puesta) texto.textContent = 'Camina a cualquier lado para volver a seguir al grupo.';
  });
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
  if (taller) heroes.after(botonCaptura(() => pueblo.captura.pedir('Junquera' + (pueblo.vista.enMapa ? '-mapa' : '') + (pueblo.niebla.puesta ? '-niebla' : ''))));
  golpe.addEventListener('click', () => pueblo.golpear());
  hexagonos.addEventListener('click', () => {
    const ver = hexagonos.getAttribute('aria-pressed') !== 'true';
    hexagonos.setAttribute('aria-pressed', String(ver));
    pueblo.verCuadricula(ver);
  });
  const pie = document.querySelector('footer')!, medir = () => { pueblo.vista.margen = pie.offsetHeight / innerHeight; };
  medir(); new ResizeObserver(medir).observe(pie);
  pueblo.alCaminar = () => { $('guia').classList.add('vista'); if (!pueblo.vista.enMapa) seguir(); };
  pueblo.alEntrar = () => irA(pueblo.niebla.puesta ? './taberna.html#niebla' : './taberna.html');
  if (taller) musica.control($('opciones'));
  /** Después de la escena de la taberna: el pueblo con niebla y, en la plazoleta, la banda. Con `enPlazoleta` sigue una partida que ya había llegado ahí: todos están en sus casillas, sin repetir la escena. Con `sigue`, continúa con «La luz». */
  const salirConNiebla = async (enPlazoleta = false, sigue = false) => {
    const cuerpo = document.body.classList, escena = $('escena'), relato = $('relato'), mision = $('mision'), { encuentro } = pueblo, { nombre } = misiones.bandidos, narrador = new Narrador(musica, $('subtitulo'));
    const grupo = partidaAbierta()?.heroes.map((h) => h.heroe as string), pelean = GRUPO.flatMap(({ marca }, i) => (!grupo || grupo.includes(marca) ? [i] : [])); encuentro.pelean = pelean;
    void musica.tocar('niebla'); const banda = pueblo.conNiebla(); pueblo.salirDeTaberna(); if (enPlazoleta) cuerpo.add('pasando'); cuerpo.add('en-niebla'); seguir(); $('guia').textContent = matchMedia('(pointer: coarse)').matches ? guion.guiaTacto : guion.guia; $<HTMLAnchorElement>('volver').href = './taberna.html#niebla';
    encuentro.sonar = (s, fuerza, rapidez) => void musica.sonar(s, fuerza, rapidez); for (const s of ['asta', 'silbido', 'acero'] as const) musica.traer(s).catch(() => {});
    const bandidos = puestos(pelean.length).length - 1;
    $('rivales').innerHTML = `<li><b>1</b> jefe, con ${enemigos.jefe.vidaPorHeroe * pelean.length} de vida</li><li><b>${bandidos}</b> bandidos, con ${enemigos.bandido.vida} de vida cada uno</li>`;
    // Por el camino, cada texto sale al llegar a cierta distancia de la plazoleta. Si no da tiempo de leerlo antes del encuentro, se omite.
    const camino = [...guion.camino], contar = (faltan: number) => {
      const toca = camino.findLastIndex((c) => faltan <= c.faltan); if (toca < 0 || narrador.habla || faltan <= CERCA + 2) return;
      narrador.contar([camino.splice(0, toca + 1)[toca].texto]);
    };
    pueblo.alPisar = (c) => { if (encuentro.estado === 'lejos') contar(distancia(c, JEFE)); };
    if (!enPlazoleta) setTimeout(() => { if (camino.length === guion.camino.length) contar(camino[0].faltan); }, 900); // cuando ya se aclaró la pantalla
    encuentro.narrador = narrador; narrador.alistar([...guion.camino.map((c) => c.texto), ...Object.values(guion.narracion)]);
    encuentro.alCambiar = (paso) => {
      const vista = !escena.hidden; narrador.callar(); narrador.donde = paso === 'listo' ? $('subtitulo') : relato;
      const listo = paso === 'listo'; escena.hidden = listo; mision.hidden = !listo; cuerpo.toggle('en-escena', !listo); cuerpo.toggle('en-mision', listo);
      [...heroes.querySelectorAll('button')].slice(0, GRUPO.length).forEach((b, i) => { b.hidden = listo && !pelean.includes(i); });
      if (!listo) { $('saltar').focus({ preventScroll: true }); return; }
      $('titulo').textContent = nombre; texto.textContent = guion.objetivo; document.title = nombre; golpe.textContent = GRUPO[pelean[0]].accion; avanzarA('bandidos'); compania.aqui = 'bandidos'; compania.llegar('bandidos');
      if (!vista && !enPlazoleta) narrador.contar(Object.values(guion.narracion)); // sin movimiento no hay escena, pero sí se cuenta
    };
    $('saltar').addEventListener('click', () => { if (encuentro.estado === 'escena') encuentro.terminar(); });
    let luz: Llegada | null = null;
    $('repetir').addEventListener('click', () => { if (luz) { void verLuz(); return; } enPlazoleta = false; encuentro.repetir(); });
    /** Cae el último bandido y llega El Farolero. */
    const verLuz = async () => {
      if (import.meta.env.MODE === 'web') return; // así no se publica ni su texto
      if (!luz) {
        const [{ Llegada }, { default: dice }, { acechan }, { turnar }] = await Promise.all([import('./mundo/llegada.ts'), import('./datos/escenas/farolero.json'), import('./reglas/faroleros.ts'), import('./mundo/pool/sonido.ts')]);
        const toma = turnar(), escenaLuz = pueblo.montar((r) => new Llegada(r, pelean)), { narracion } = dice; await escenaLuz.cargar(); luz = escenaLuz;
        luz.sonar = { suena: (n, como) => void musica.capa(toma(n), como), agacha: (a, b) => musica.agachar(a, b), tensa: (a, b) => musica.tensar(a, b) }; luz.callar = () => musica.callarCapas(); luz.narrador = narrador; luz.jefe = encuentro.jefe;
        const CAPAS = ['bestia_acecho', 'bestia_farol', 'bestia_arrullo', 'bestia_alas', 'bestia_chillido', 'bestia_pico', 'rugido', 'barrida', 'peso', 'pisada', 'bloqueo', 'ladron_jadeo', 'ladron_harapos'] as const, trae = turnar();
        for (const c of CAPAS) for (let i = 0; i < 2; i++) musica.traerCapa(trae(c)).catch(() => {});
        luz.alCambiar = (paso) => {
          const listo = paso === 'listo', vista = !escena.hidden; narrador.callar(); narrador.donde = listo ? $('subtitulo') : relato; escena.hidden = listo; mision.hidden = !listo; cuerpo.toggle('en-escena', !listo); cuerpo.toggle('en-mision', listo);
          if (!listo) { $('saltar').focus({ preventScroll: true }); return; }
          const son = acechan(pelean.length), elite = son.filter((s) => s.elite).length, normal = son.length - elite;
          $('titulo').textContent = document.title = dice.titulo; texto.textContent = dice.objetivo; $('rivales').innerHTML = `<li><b>${normal}</b> ${normal > 1 ? 'Faroleros' : 'Farolero'}</li><li><b>${elite}</b> de élite</li>`; $('repetir').textContent = 'Repetir la escena'; $('llegada').hidden = true;
          if (!vista) narrador.contar(Object.values(narracion)); // sin movimiento no hay escena, pero sí se cuenta
        };
        $('saltar').addEventListener('click', () => { if (luz?.estado === 'escena') luz.terminar(); });
      }
      encuentro.despejar(); luz.empezar();
    };
    $('llegada').hidden = !LLEGADA; $('llegada').addEventListener('click', () => void verLuz());
    // La pantalla inicial es de antes de la niebla: se abre de nuevo.
    $('inicio').addEventListener('click', (e) => { e.stopImmediatePropagation(); irA('./index.html'); }, { capture: true });
    if (!enPlazoleta) return;
    await banda; if (encuentro.preparada) encuentro.terminar(); else enPlazoleta = false; // sin la banda, se queda en el muelle
    if (sigue && encuentro.preparada) await verLuz();
    cuerpo.remove('pasando');
  };
  // La loma es la toma de entrada: tras un momento baja sola a la cámara de juego, salvo que la persona ya esté haciendo otra cosa.
  const llegar = () => {
    const vista = new URLSearchParams(location.search).get('vista');
    if (location.hash === '#niebla' || location.hash === '#bandidos' || aLaLuz) void salirConNiebla(location.hash !== '#niebla', aLaLuz);
    else if (location.hash === '#muelle') { pueblo.salirDeTaberna(); seguir(); }
    else if (vista === 'mapa') { pueblo.jugar(true); seguir(); }
    if (vista === 'mapa') { pueblo.vista.mapa(true, true); return; }
    if (['#niebla', '#bandidos', '#farolero', '#muelle'].includes(location.hash)) return;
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
  abrirPortada(pueblo, musica, llegar, compania);
  if (import.meta.env.DEV) Object.assign(window, { pueblo, musica });
  document.body.classList.add('listo');
}));
