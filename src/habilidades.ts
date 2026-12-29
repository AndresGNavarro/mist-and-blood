import cartas from './datos/cartas.json';
import enemigos from './datos/enemigos.json';
import palabras from './datos/palabras.json';
import { Campo, type Voz } from './mundo/campo.ts';
import { botonCaptura } from './mundo/captura.ts';
import { ensayarCosecha } from './mundo/cosecha.ts';
import { ensayarMagma } from './mundo/magma.ts';
import { ensayarCosechaCon, ensayarCrater, ensayarElementos, ensayarMagmaCon, ensayarTemblor, repertorio } from './mundo/pool/cartas.ts';
import { estampa } from './mundo/pool/estampa.ts';
import type { Pool } from './mundo/pool/pool.ts';
import { arcos, cosecha, type Arco } from './reglas/cosecha.ts';
import { crater } from './reglas/crater.ts';
import { mazoFuria, topeFuria, type MitadFuria } from './reglas/furia.ts';
import { experienciaPorUso, golpeMagma, magma, vidaMaxima, type Corazon } from './reglas/magma.ts';
import { temblor, topeDolor } from './reglas/temblor.ts';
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
let ultima: { mitad: MitadFuria; boton: HTMLButtonElement } | { elementos: Pool; boton: HTMLButtonElement } | { nombre: string; accion: Accion; boton: HTMLButtonElement } | { cartas: AccionEnemiga[]; boton: HTMLButtonElement } | null = null, espera = 0, campo: Campo | null = null;
let repite = false, turno = 0, primero = 0;
let recorrido = hechizos;
let furia = !inicio, arco: Arco = 3, monedas = 2;
const ambas = $<HTMLButtonElement>('ambas');
const media = () => boton('', '') as HTMLButtonElement;
const fichas = {
  cosecha: { carta: cosecha, superior: $<HTMLButtonElement>('superior'), inferior: $<HTMLButtonElement>('inferior') },
  magma: { carta: magma, superior: $<HTMLButtonElement>('lanzar'), inferior: $<HTMLButtonElement>('persistir') },
  temblor: { carta: temblor, superior: media(), inferior: media() },
  crater: { carta: crater, superior: media(), inferior: media() },
};
type CartaFuria = keyof typeof fichas;
/** Las que nacieron con Estampa: no tienen efectos de antes. */
const NUEVAS: CartaFuria[] = ['temblor', 'crater'];
const cartaPedida = new URLSearchParams(location.search).get('carta') ?? '';
let carta: CartaFuria = cartaPedida in fichas ? (cartaPedida as CartaFuria) : 'cosecha';
let puntos = 2, dolor = 3, enPareja = false;
/** Los efectos nuevos y, sin pool, los de antes, para comparar. */
const POOLS: Record<string, Pool | undefined> = { estampa, antes: undefined };
const pedida = new URLSearchParams(location.search).get('efectos') ?? '';
let propuesta = pedida in POOLS ? pedida : 'estampa';
const elegido = (): Pool | undefined => (NUEVAS.includes(carta) ? estampa : POOLS[propuesta]);

function verAmbas(activa: boolean) {
  enPareja = activa;
  ambas.textContent = activa ? 'Detener' : 'Ver ambas';
  ambas.setAttribute('aria-pressed', String(activa));
}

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
  $('furia').querySelector('[aria-current]')?.removeAttribute('aria-current');
  ultima.boton.setAttribute('aria-current', 'true');
  if ('elementos' in ultima) {
    const titulo = document.createElement('h2'), estado = document.createElement('p');
    titulo.textContent = `${ultima.elementos.nombre} · Elementos`; detalle.replaceChildren(titulo, estado);
    return ensayarElementos(campo, ultima.elementos, (mensaje) => { estado.textContent = mensaje; });
  }
  if ('mitad' in ultima) {
    const pool = elegido(), titulo = document.createElement('h2'), estado = document.createElement('p');
    const mitad = ultima.mitad;
    detalle.replaceChildren(titulo, estado);
    if (carta === 'magma') {
      titulo.textContent = `${magma.nombre} · ${mitad === 'superior' ? 'Golpe' : 'Persistente'}`;
      const marcador = document.createElement('p');
      marcador.className = 'marcador';
      if (mitad === 'inferior') detalle.append(marcador);
      marcarUsos();
      const narrar = (mensaje: string, datos?: Corazon) => {
        estado.textContent = mensaje;
        if (!datos) return;
        marcarUsos(datos);
        marcador.textContent = `Vida ${datos.vida}/${vidaMaxima} · Furia ${datos.furia}/${topeFuria} · Experiencia ${datos.experiencia}`;
      };
      return pool ? ensayarMagmaCon(campo, pool, mitad, puntos, narrar) : ensayarMagma(campo, mitad, puntos, narrar);
    }
    const narrar = (mensaje: string) => { estado.textContent = mensaje; };
    if (carta === 'temblor') {
      titulo.textContent = `${temblor.nombre} · ${mitad === 'superior' ? 'Superior' : arcos[arco - 1]}`;
      return ensayarTemblor(campo, estampa, mitad, mitad === 'superior' ? dolor : arco, narrar);
    }
    if (carta === 'crater') {
      titulo.textContent = `${crater.nombre} · ${mitad === 'superior' ? arcos[arco - 1] : crater.inferior.titulo}`;
      return ensayarCrater(campo, estampa, mitad, arco, narrar);
    }
    titulo.textContent = `${cosecha.nombre} · ${mitad === 'superior' ? arcos[arco - 1] : cosecha.inferior.titulo}`;
    return pool ? ensayarCosechaCon(campo, pool, mitad, arco, monedas, narrar) : ensayarCosecha(campo, mitad, arco, monedas, narrar);
  }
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
  const nuevo = heroe === 'baluarte' && furia;
  $('ediciones').hidden = heroe !== 'baluarte';
  verAmbas(false);
  $('furia').hidden = ambas.hidden = !nuevo;
  lista.hidden = nuevo;
  voz.hidden = muestra.hidden = $('piloto').hidden = nuevo || esRival(heroe);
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
  if (nuevo) {
    lista.replaceChildren();
    if (campo) {
      campo.situar({ mira: 0, lejos: .84 });
      campo.yo.heroe.mirar(.78, true);
    }
    const ficha = fichas[carta];
    $('nombre-carta').textContent = ficha.carta.nombre;
    $('iniciativa').textContent = String(ficha.carta.iniciativa);
    $('cosecha').hidden = carta !== 'cosecha'; $('recitacion').hidden = carta === 'magma';
    $('magma').hidden = carta !== 'magma';
    $('mitades').hidden = !NUEVAS.includes(carta); if (NUEVAS.includes(carta)) armarMitades();
    if (carta !== 'magma') actualizarConjuro();
    ficha.superior.disabled = ficha.inferior.disabled = ambas.disabled = !campo; actualizarPropuesta();
    marcarUsos();
    $('furia').querySelector('[aria-current]')?.removeAttribute('aria-current');
    ultima = { mitad: 'superior', boton: ficha.superior };
    return;
  }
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
const NIVELES: [string, Arco][] = [['Base', 1], ['Resonante', 2], ['Arcano', 3]];
/** Botones de los que solo se elige uno. */
const opciones = <T, E>(donde: HTMLElement, grupo: string, lista: [string, T][], elegida: E | T, hace: (v: T) => void) => {
  for (const [n, v] of lista) {
    const rotulo = document.createElement('label'), radio = Object.assign(document.createElement('input'), { type: 'radio', name: grupo, checked: v === elegida });
    radio.addEventListener('change', () => hace(v)); rotulo.append(radio, n); donde.append(rotulo);
  }
};
type Mitad = (typeof mazoFuria)[number][MitadFuria];
/** Lo que agrega ese nivel, en una línea. */
const bonos = ({ texto, elemento }: { texto: string; elemento: string }) => [...texto.split('\n').map((t) => t.replace(/^\+ /, '')).filter(Boolean), ...(elemento ? [`Deja ${elemento}`] : [])].join(' · ');
/** La carta y la guía se leen del mismo mazo que se edita para imprimir. */
function actualizarConjuro() {
  const { carta: c } = fichas[carta], conjuro: Mitad = c.superior.tipo === 'conjuro' ? c.superior : c.inferior, versos = conjuro.niveles!.slice(0, arco), nivel = versos[arco - 1];
  const nombre = document.querySelector(carta === 'cosecha' ? '#escudo' : '#mitades .conjuro strong')!, bono = document.querySelector(carta === 'cosecha' ? '#bono' : '#mitades .bono')!;
  nombre.textContent = `${conjuro.efecto} ${nivel.valor}`; bono.textContent = bonos(nivel);
  $('guia').textContent = `Guía de recitación · ${versos.length} ${versos.length === 1 ? 'verso' : 'versos'}`;
  $('versos').replaceChildren(...versos.map(({ verso, lectura }) => {
    const li = document.createElement('li'), pronunciacion = document.createElement('small');
    pronunciacion.textContent = lectura;
    li.append(verso, pronunciacion);
    return li;
  }));
}
/** Las dos mitades de una carta, escritas desde el mazo. Cada una lleva la opción que cambia su ensayo. */
function armarMitades() {
  const ficha = fichas[carta], parrafos = (t = '') => t.split(' | ').filter(Boolean).map((x) => Object.assign(document.createElement('p'), { textContent: x }));
  $('mitades').replaceChildren(...(['superior', 'inferior'] as const).map((lado) => {
    const m: Mitad = ficha.carta[lado], caja = document.createElement('div'), b = ficha[lado], opcion = Object.assign(document.createElement('fieldset'), { className: 'grupo' });
    caja.className = 'mitad';
    if (m.tipo === 'conjuro') {
      b.innerHTML = '<strong></strong><small></small>'; b.classList.add('conjuro'); b.lastElementChild!.textContent = ['Conjuro', m.objetivo].filter(Boolean).join(' · ');
      opcion.ariaLabel = 'Nivel del conjuro'; opciones<Arco, Arco>(opcion, 'nivel', NIVELES, arco, (v) => { arco = v; actualizarConjuro(); sincronizarNivel(); probarFuria(lado); });
      caja.append(opcion, b, Object.assign(document.createElement('p'), { className: 'bono' }), ...parrafos(m.comun));
    } else {
      b.innerHTML = '<strong></strong><small>Acción</small>'; b.firstElementChild!.textContent = m.titulo || 'Perder vida';
      caja.append(b, ...parrafos(m.texto));
      if (carta === 'temblor') { opcion.innerHTML = '<legend>Vida que pierdes</legend>'; opciones<number, number>(opcion, 'dolor', Array.from({ length: topeDolor }, (_, i) => [String(i + 1), i + 1]), dolor, (v) => { dolor = v; probarFuria(lado); }); caja.append(opcion); }
      const premio = [m.experiencia.valores[0] ? `+${m.experiencia.valores[0]} de experiencia` : '', m.olvida ? 'Se olvida al usarla' : ''].filter(Boolean).join(' · ');
      if (premio) caja.append(Object.assign(document.createElement('p'), { className: 'premio', textContent: premio }));
    }
    return caja;
  }));
}
/** El nivel elegido vale para todas las cartas. */
const sincronizarNivel = () => { $('arco').querySelectorAll('input').forEach((r, i) => { r.checked = i + 1 === arco; }); };
function probarFuria(mitad: MitadFuria, juntas = false) {
  pararMuestra();
  verAmbas(juntas);
  ultima = { mitad, boton: fichas[carta][mitad] };
  probar();
}

function marcarUsos(datos?: Corazon) {
  for (const [i, estrella] of [...$('estrellas').children].entries()) estrella.classList.toggle('ganada', i < (datos?.usos ?? 0));
  $('olvida').classList.toggle('ganada', !!datos?.olvidada);
  const total = experienciaPorUso.length;
  $('premio').textContent = datos?.olvidada ? `${datos.usos} de ${total} usos · Carta olvidada` :
    datos ? `${datos.usos} de ${total} usos · +1 de experiencia por uso` : '1 de experiencia por uso · Se olvida al tercero';
}
function actualizarGolpe() {
  const { ataque, alcance } = golpeMagma(puntos);
  $('potencia').textContent = `${ataque} de daño · Alcance ${alcance}`;
}
$('golpear').textContent = magma.superior.titulo!.replace(' Alcance', ' · Alcance');
$('bono-magma').textContent = magma.superior.texto!;
$('persistente').textContent = magma.inferior.titulo!;
const [cura, recibir] = magma.inferior.texto!.split(' | ');
$('cura-magma').textContent = cura;
$('recibir-magma').textContent = recibir;
$('estrellas').replaceChildren(...experienciaPorUso.map((p, i) =>
  Object.assign(document.createElement('span'), { title: `Uso ${i + 1} · ${p} de experiencia` })));
actualizarGolpe();
opciones<number, number>($('puntos-furia'), 'puntos', Array.from({ length: topeFuria + 1 }, (_, n) => [String(n), n]), puntos, (v) => {
  puntos = v; actualizarGolpe(); probarFuria('superior');
});

opciones<CartaFuria, CartaFuria>($('cartas-furia'), 'carta', Object.entries(fichas).map(([id, f]) => [f.carta.nombre, id as CartaFuria]), carta, (v) => {
  carta = v;
  const url = new URL(location.href);
  url.searchParams.set('carta', carta);
  history.replaceState(null, '', url);
  mostrar();
});
/** Dice cómo son los efectos elegidos. Los efectos de antes no pintan elementos sueltos. */
function actualizarPropuesta() {
  const pool = elegido(), nueva = NUEVAS.includes(carta);
  $('pools').querySelectorAll('input').forEach((r, i) => { const id = Object.keys(POOLS)[i]; r.disabled = nueva && !POOLS[id]; r.checked = POOLS[id] === pool; });
  $('idea').textContent = nueva ? 'Esta carta nació con Estampa: no tiene efectos de antes.' : pool?.idea ?? 'Los efectos que ya tenía el juego, para comparar.';
  $<HTMLButtonElement>('elementos').disabled = !campo || !pool;
}
function verElementos() {
  const pool = elegido(); if (!pool) return;
  pararMuestra(); verAmbas(false); ultima = { elementos: pool, boton: $<HTMLButtonElement>('elementos') }; probar();
}
$('elementos').addEventListener('click', verElementos);
opciones($('pools'), 'propuesta', [...Object.entries(POOLS).map(([id, p]) => [p?.nombre ?? 'Los de antes', id] as [string, string])], propuesta, (v) => {
  propuesta = v; actualizarPropuesta();
  const url = new URL(location.href); url.searchParams.set('efectos', v); history.replaceState(null, '', url);
  if (ultima && 'elementos' in ultima && POOLS[v]) verElementos(); else probarFuria(ultima && 'mitad' in ultima ? ultima.mitad : 'superior');
});
for (const ficha of Object.values(fichas)) {
  ficha.superior.addEventListener('click', () => probarFuria('superior'));
  ficha.inferior.addEventListener('click', () => probarFuria('inferior'));
}
ambas.addEventListener('click', () => {
  if (enPareja) return mostrar();
  repite = false; $('repetir').setAttribute('aria-pressed', 'false');
  probarFuria('superior', true);
});
$('objetivo').textContent = `Conjuro · ${cosecha.superior.objetivo}`;
$('comun').textContent = cosecha.superior.comun!.replaceAll(' | ', ' ');
$('pasos').textContent = cosecha.inferior.titulo!;
$('ronda').textContent = cosecha.inferior.texto!.replace(/^\|\s*/, '');
$('total-mazo').textContent = `Mazo de Furia · ${mazoFuria.length} cartas`;
$('indice').replaceChildren(...mazoFuria.map((c) => {
  const li = document.createElement('li'), ini = document.createElement('b');
  ini.textContent = String(c.iniciativa);
  li.append(ini, c.nombre);
  if (Object.values(fichas).some((f) => c === f.carta)) li.append(' · En el patio');
  return li;
}));

opciones($('ediciones'), 'edicion', [['Mazo de Furia', true], ['Mazo anterior', false]], furia, (v) => {
  pararMuestra(); furia = v; mostrar();
});
opciones<Arco, Arco>($('arco'), 'arco', NIVELES, arco, (v) => {
  arco = v; actualizarConjuro(); probarFuria('superior');
});
opciones<number, number>($('monedas'), 'monedas', [0, 1, 2, 3].map((n) => [String(n), n]), monedas, (v) => {
  monedas = v; probarFuria('superior');
});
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
  if (h !== heroe || (h === 'baluarte' && furia)) {
    if (h === 'baluarte' && furia) {
      furia = false;
      $('ediciones').querySelectorAll('input')[1].checked = true;
    }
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
alternar('repetir', (si) => { pararMuestra(); verAmbas(false); repite = si; if (si) probar(); else clearTimeout(espera); });

try {
  campo = await Campo.crear($<HTMLCanvasElement>('campo'), $('letreros'));
  await campo.calentar(Object.values(POOLS).flatMap((p) => (p ? repertorio(p) : [])));
  $('lenta').before(botonCaptura(() => campo?.captura.pedir(`Patio-${heroe}`)));
  campo.alTerminar = () => {
    if (enPareja && ultima && 'mitad' in ultima) {
      if (ultima.mitad === 'superior') espera = window.setTimeout(() => probarFuria('inferior', true), 450);
      else verAmbas(false);
    } else if (turno || repite) espera = window.setTimeout(turno ? siguiente : probar, 500);
  };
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
