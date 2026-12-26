import cartas from './datos/cartas.json';
import enemigos from './datos/enemigos.json';
import palabras from './datos/palabras.json';
import { Campo, type Voz } from './mundo/campo.ts';
import { Musica } from './musica.ts';
import { animacion, basica, conjura, mejora, type Accion, type Practicante } from './reglas/acciones.ts';
import { describe, type AccionEnemiga, type Rival } from './reglas/enemigos.ts';
import { simbolo } from './simbolo.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const lista = $('cartas'), detalle = $('detalle'), cargando = $('cargando'), voz = $('voz');
const boton = (html: string, clase = '') => Object.assign(document.createElement('button'), { type: 'button', innerHTML: html, className: clase });
const palabra = (id = '') => palabras[id as keyof typeof palabras];
const titulo = (a: Accion) => (a.tipo === 'hechizo' ? `${palabra(a.raiz).texto} ${palabra(a.forma).texto}` : basica(a)[0]);
const gasto = (a: Accion) => (a.gasta ? `</p><p><b>Gasta ${a.gasta.elemento}.</b> ${mejora(a)}` : '');
const texto = (a: Accion) => (a.tipo === 'hechizo' ? `${conjura(a)}.` : basica(a)[1] + gasto(a));
const NOMBRES: Record<Practicante, string> = { baluarte: 'Baluarte', ballestera: 'Ballestera', cronista: 'Cronista', velada: 'Velada' };
const RIVALES: Record<Rival, string> = { bandido: 'Bandido', jefe: 'Jefe bandido' };
const esRival = (q: string): q is Rival => q in RIVALES;

const pedido = location.hash.slice(1);
let heroe: Practicante | Rival = pedido in NOMBRES || esRival(pedido) ? (pedido as Practicante | Rival) : 'baluarte';
const muestra = $<HTMLButtonElement>('muestra'), inicio = new URLSearchParams(location.search).get('muestra');
const heroes = Object.keys(NOMBRES) as Practicante[];
const hechizos = heroes.flatMap((h) => cartas[h].flatMap((c) => [c.superior, c.inferior]
  .filter((a) => a.tipo === 'hechizo').map((accion) => ({ h, nombre: c.nombre, accion }))));
const piloto = ['dardo', 'remolino', 'volver'].map((id) => hechizos.find(({ h, accion }) => animacion(h, accion) === id)!);
const trio = $<HTMLButtonElement>('trio'), version = $<HTMLFieldSetElement>('version'), atajos = $('atajos');
const botones = new Map<Accion, HTMLButtonElement>();
let nivel: Voz = inicio === 'potente' || inicio === 'piloto' ? 3 : 2;
/** Lo último que se probó: media carta de un héroe o las versiones de una habilidad enemiga. */
let ultima: { nombre: string; accion: Accion; boton: HTMLButtonElement } | { cartas: AccionEnemiga[]; boton: HTMLButtonElement } | null = null, espera = 0, campo: Campo | null = null;
let repite = false, turno = 0, primero = 0;
let recorrido = hechizos;

function pararMuestra() {
  if (!turno) return;
  turno = 0; clearTimeout(espera);
  muestra.setAttribute('aria-pressed', 'false'); muestra.textContent = 'Ver hechizos';
  trio.setAttribute('aria-pressed', 'false'); trio.textContent = 'Ver los 3';
  const url = new URL(location.href); url.searchParams.delete('muestra'); url.hash = heroe;
  history.replaceState(null, '', url);
}

const probar = () => {
  if (!campo || !ultima) return;
  clearTimeout(espera);
  lista.querySelector('[aria-current]')?.removeAttribute('aria-current');
  atajos.querySelector('[aria-current]')?.removeAttribute('aria-current');
  ultima.boton.setAttribute('aria-current', 'true');
  if ('cartas' in ultima) { detalle.innerHTML = `<h2>${ultima.cartas[0].nombre}</h2><p>${explica(ultima.cartas)}</p>`; return campo.atacar(ultima.cartas[0]); }
  const { nombre, accion } = ultima;
  atajos.children[piloto.findIndex((p) => p.accion === accion)]?.setAttribute('aria-current', 'true');
  detalle.innerHTML = `<h2>${nombre}: ${titulo(accion)}</h2><p>${texto(accion)}</p>`;
  campo.probar(animacion(heroe as Practicante, accion), accion, nivel);
};
/** Qué hace una habilidad enemiga y, si sale con otra iniciativa, qué cambia. */
const explica = ([a, ...otras]: AccionEnemiga[]) => {
  const dice = describe(a);
  return [...dice, ...otras.flatMap((o) => { const cambia = describe(o).filter((f) => !dice.includes(f)); return cambia.length ? [`Con iniciativa ${o.iniciativa}: ${cambia.join(' ')}`] : []; })].join(' ');
};
/** El mazo de un enemigo: un botón por habilidad, con todas sus iniciativas. */
const mazoRival = (quien: Rival) => {
  const grupos = new Map<string, AccionEnemiga[]>();
  for (const a of enemigos[quien].acciones as AccionEnemiga[]) grupos.set(a.nombre, [...(grupos.get(a.nombre) ?? []), a]);
  return [...grupos.values()].map((cartas) => {
    const li = document.createElement('li'), b = boton(`${cartas.map((a) => `<b class="ini">${a.iniciativa}</b>`).join('')} ${cartas[0].nombre}${cartas[0].especial ? '<small>Especial</small>' : ''}`, 'accion');
    b.disabled = !campo; b.addEventListener('click', () => { ultima = { cartas, boton: b }; probar(); });
    li.append(b); return li;
  });
};
/** Muestra el mazo de quien se eligió y lo pone al centro del patio. */
const mostrar = () => {
  voz.hidden = muestra.hidden = $('piloto').hidden = esRival(heroe);
  atajos.querySelector('[aria-current]')?.removeAttribute('aria-current');
  if (esRival(heroe)) {
    const dato = enemigos[heroe];
    $('titulo').innerHTML = `${simbolo('banda')}${RIVALES[heroe]}`; document.title = `Habilidades del ${RIVALES[heroe]}`;
    clearTimeout(espera); ultima = null; botones.clear(); campo?.elegir(heroe);
    detalle.innerHTML = `<p><b>Vida ${'vida' in dato ? dato.vida : `${dato.vidaPorHeroe} por héroe`}.</b></p>`;
    lista.replaceChildren(...mazoRival(heroe)); return;
  }
  $('titulo').innerHTML = `${simbolo(heroe)}${NOMBRES[heroe]}`; document.title = `Habilidades ${heroe === 'ballestera' || heroe === 'velada' ? 'de la' : 'del'} ${NOMBRES[heroe]}`;
  clearTimeout(espera); ultima = null; detalle.textContent = ''; campo?.elegir(heroe);
  botones.clear();
  lista.replaceChildren(...cartas[heroe].map((c) => {
    const li = document.createElement('li');
    li.innerHTML = `<h2><b class="ini">${c.iniciativa}</b> ${c.nombre}</h2>`;
    for (const accion of [c.superior, c.inferior] as Accion[]) {
      const b = boton(titulo(accion), accion.tipo === 'hechizo' ? 'hechizo' : '');
      b.disabled = !campo;
      botones.set(accion, b);
      b.addEventListener('click', () => { pararMuestra(); ultima = { nombre: c.nombre, accion, boton: b }; probar(); });
      li.append(b);
    }
    return li;
  }));
};
/** Botones de los que solo se elige uno. */
const opciones = <T, E>(donde: HTMLElement, grupo: string, lista: [string, T][], elegida: E | T, hace: (v: T) => void) => {
  for (const [n, v] of lista) {
    const rotulo = document.createElement('label'), radio = Object.assign(document.createElement('input'), { type: 'radio', name: grupo, checked: v === elegida });
    radio.addEventListener('change', () => hace(v)); rotulo.append(radio, n); donde.append(rotulo);
  }
};
const elegir = (q: Practicante | Rival) => { pararMuestra(); heroe = q; history.replaceState(null, '', `#${q}`); mostrar(); };
opciones($('heroes'), 'heroe', heroes.map((h) => [NOMBRES[h], h]), heroe, elegir);
opciones($('rivales'), 'heroe', Object.entries(RIVALES).map(([q, n]) => [n, q as Rival]), heroe, elegir);
opciones(voz, 'voz', [['Débil', 1], ['Normal', 2], ['Potente', 3]] as [string, Voz][], nivel, (v) => { nivel = v; if (ultima && 'accion' in ultima && ultima.accion.tipo === 'hechizo') probar(); });
opciones(version, 'version', [['Original', false], ['Effekseer', true]], true, (usar) => {
  if (!campo) return;
  campo.usarEffekseer = usar;
  const actual = ultima && 'accion' in ultima ? ultima.accion : null;
  if (piloto.some(({ accion }) => accion === actual)) probar();
});
mostrar();
const alternar = (id: string, hace: (si: boolean) => void) => { const b = $(id); b.addEventListener('click', () => { const si = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(si)); hace(si); }); };
function mostrarHechizo({ h, nombre, accion }: (typeof hechizos)[number]) {
  if (h !== heroe) {
    heroe = h;
    if (!turno) history.replaceState(null, '', `#${h}`);
    $('heroes').querySelectorAll('input')[heroes.indexOf(h)].checked = true;
    mostrar();
  }
  ultima = { nombre, accion, boton: botones.get(accion)! }; probar();
}
function siguiente() {
  if (turno === recorrido.length) return pararMuestra();
  const hechizo = recorrido[(primero + turno++) % recorrido.length];
  const control = recorrido === piloto ? trio : muestra;
  control.textContent = `Detener ${turno}/${recorrido.length}`;
  mostrarHechizo(hechizo);
}
function verMuestra(seleccion = hechizos) {
  pararMuestra();
  recorrido = seleccion;
  repite = false; $('repetir').setAttribute('aria-pressed', 'false');
  primero = recorrido === piloto ? 0 : Math.max(0, hechizos.findIndex(({ h }) => h === heroe));
  (recorrido === piloto ? trio : muestra).setAttribute('aria-pressed', 'true'); siguiente();
}
muestra.addEventListener('click', () => turno && recorrido === hechizos ? pararMuestra() : verMuestra());
trio.addEventListener('click', () => turno && recorrido === piloto ? pararMuestra() : verMuestra(piloto));

async function prepararPiloto(c: Campo) {
  const estado = $('estado-piloto');
  try {
    await c.prepararPiloto();
    c.usarEffekseer = true;
    version.disabled = false;
    estado.textContent = '';
  } catch (error) {
    console.warn('Prueba de efectos', error);
    version.querySelector('input')!.checked = true;
    estado.textContent = 'No se pudo cargar Effekseer. Se muestran los efectos originales.';
  }
  for (const hechizo of piloto) {
    const b = boton(hechizo.nombre);
    b.addEventListener('click', () => { pararMuestra(); mostrarHechizo(hechizo); });
    atajos.append(b);
  }
  trio.disabled = false;
  if (inicio === 'piloto' && !ultima && !esRival(heroe)) verMuestra(piloto);
}
const musica = new Musica(); musica.control(document.querySelector('.opciones')!); void musica.tocar('patio');
alternar('lenta', (si) => { if (campo) campo.ritmo = si ? 0.3 : 1; });
alternar('repetir', (si) => { pararMuestra(); repite = si; if (si) probar(); else clearTimeout(espera); });

try {
  campo = await Campo.crear($<HTMLCanvasElement>('campo'), $('letreros'));
  campo.alTerminar = () => { if (turno || repite) espera = window.setTimeout(turno ? siguiente : probar, 500); };
  mostrar();
  muestra.disabled = false;
  document.body.classList.add('listo');
  void prepararPiloto(campo);
  if (inicio === '1' || inicio === 'potente') verMuestra();
  if (import.meta.env.DEV) Object.assign(window, { campo });
} catch (error) {
  console.error(error);
  cargando.textContent = 'No se pudo iniciar la escena en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
}
