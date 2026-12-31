import cartas from './datos/cartas.json';
import enemigos from './datos/enemigos.json';
import palabras from './datos/palabras.json';
import { Campo, type Elegible, type Voz } from './mundo/campo.ts';
import { botonCaptura } from './mundo/captura.ts';
import { ensayarCosecha } from './mundo/cosecha.ts';
import type { Criatura } from './mundo/grupo.ts';
import { ensayarMagma } from './mundo/magma.ts';
import { MOVIMIENTOS } from './mundo/movimientos.ts';
import { ensayarAlud, ensayarBrasas, ensayarCarbon, ensayarCosechaCon, ensayarCrater, ensayarErupcion, ensayarMagmaCon, ensayarPuas, ensayarRoca, ensayarTemblor, repertorio } from './mundo/pool/cartas.ts';
import { repertorioCronista } from './mundo/pool/cronista.ts';
import { conSonidoDelGrimorio } from './mundo/pool/cronistaSonido.ts';
import { cosechaTinta } from './mundo/pool/cosechaTinta.ts';
import { estampa } from './mundo/pool/estampa.ts';
import { magmaTinta } from './mundo/pool/magmaTinta.ts';
import { mazoTinta } from './mundo/pool/mazoTinta.ts';
import { grimorio } from './mundo/pool/momentosCronista.ts';
import type { Pool } from './mundo/pool/pool.ts';
import { archivos, conSonido, turnar, type Mesa } from './mundo/pool/sonido.ts';
import { suelosVivos } from './mundo/pool/suelos/casillas.ts';
import { SONIDO as SONIDO_BANDIDO } from './mundo/sonido_bandido.ts';
import { SONIDO as SONIDO_JEFE } from './mundo/sonido_jefe.ts';
import { SONIDO } from './mundo/sonido_farolero.ts';
import { SONIDO as SONIDO_SURCADOR } from './mundo/sonido_surcador.ts';
import { alud } from './reglas/alud.ts';
import { brasas } from './reglas/brasas.ts';
import { carbon } from './reglas/carbon.ts';
import { arcos, cosecha, type Arco } from './reglas/cosecha.ts';
import { crater } from './reglas/crater.ts';
import { erupcion } from './reglas/erupcion.ts';
import { panelDelCronista, type Pagina } from './patioCronista.ts';
import { controlesDeLosetas, type Muestra } from './patioLosetas.ts';
import { mazoFuria, topeFuria, type MitadFuria } from './reglas/furia.ts';
import { experienciaPorUso, golpeMagma, magma, vidaMaxima, type Corazon } from './reglas/magma.ts';
import { puas } from './reglas/puas.ts';
import { roca } from './reglas/roca.ts';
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
const CRIATURAS: Record<Criatura, string> = { farolero: 'El Farolero', surcador: 'El Surcador' };
/** Cómo suena cada criatura. La que no aparece aquí todavía no tiene sonidos. */
const SUENAN: Partial<Record<Criatura | Rival, Record<string, (c: Campo, mesa: Mesa) => void>>> = { bandido: SONIDO_BANDIDO, jefe: SONIDO_JEFE, farolero: SONIDO, surcador: SONIDO_SURCADOR };
const esRival = (q: string): q is Rival => q in RIVALES, esCriatura = (q: string): q is Criatura => q in CRIATURAS;

const pedido = location.hash.slice(1), parametros = new URLSearchParams(location.search);
let heroe: Elegible = pedido in NOMBRES || esRival(pedido) || esCriatura(pedido) ? (pedido as Elegible) : 'baluarte';
const muestra = $<HTMLButtonElement>('muestra'), inicio = parametros.get('muestra');
const heroes = Object.keys(NOMBRES) as Practicante[];
const hechizos = heroes.flatMap((h) => cartas[h].flatMap((c) => [c.superior, c.inferior]
  .filter((a) => a.tipo === 'hechizo').map((accion) => ({ h, nombre: c.nombre, accion }))));
const piloto = ['dardo', 'remolino', 'volver'].map((id) => hechizos.find(({ h, accion }) => animacion(h, accion) === id)!);
const trio = $<HTMLButtonElement>('trio'), version = $<HTMLFieldSetElement>('version'), atajos = $('atajos');
const botones = new Map<Accion, HTMLButtonElement>();
let nivel: Voz = inicio === 'potente' || inicio === 'piloto' ? 3 : 2;
/** Lo último que se probó: media carta de un héroe o las versiones de una habilidad enemiga. */
let ultima: { mitad: MitadFuria; boton: HTMLButtonElement } | Muestra | Pagina | { erupcion: true; boton: HTMLButtonElement } | { nombre: string; accion: Accion; boton: HTMLButtonElement } | { cartas: AccionEnemiga[]; boton: HTMLButtonElement } | { gesto: string; boton: HTMLButtonElement } | null = null, espera = 0, campo: Campo | null = null;
let repite = false, turno = 0, primero = 0;
let recorrido = hechizos;
const solicitado = Number(parametros.get('nivel')), botin = Number(parametros.get('monedas') ?? 2);
const nivelPedido = solicitado === 1 || solicitado === 2 || solicitado === 3 ? solicitado : null;
let furia = !inicio, cuatro = !inicio, arco: Arco = nivelPedido ?? 3, monedas = [0, 1, 2, 3].includes(botin) ? botin : 2;
const ambas = $<HTMLButtonElement>('ambas');
const media = () => boton('', '') as HTMLButtonElement;
const fichas = {
  cosecha: { carta: cosecha, superior: $<HTMLButtonElement>('superior'), inferior: $<HTMLButtonElement>('inferior') },
  magma: { carta: magma, superior: $<HTMLButtonElement>('lanzar'), inferior: $<HTMLButtonElement>('persistir') },
  temblor: { carta: temblor, superior: media(), inferior: media() },
  crater: { carta: crater, superior: media(), inferior: media() },
  alud: { carta: alud, superior: media(), inferior: media() },
  brasas: { carta: brasas, superior: media(), inferior: media() },
  puas: { carta: puas, superior: media(), inferior: media() },
  carbon: { carta: carbon, superior: media(), inferior: media() },
  roca: { carta: roca, superior: media(), inferior: media() },
};
type CartaFuria = keyof typeof fichas;
/** Las que nacieron con Estampa: no tienen efectos de antes. */
const NUEVAS: Partial<Record<CartaFuria, (c: Campo, pool: Pool, mitad: MitadFuria, narrar: (t: string) => void) => void>> = {
  temblor: (c, p, m, n) => ensayarTemblor(c, p, m, m === 'superior' ? dolor : arco, n),
  crater: (c, p, m, n) => ensayarCrater(c, p, m, arco, n),
  alud: (c, p, m, n) => ensayarAlud(c, p, m, n),
  brasas: (c, p, m, n) => ensayarBrasas(c, p, m, arco, n),
  puas: (c, p, m, n) => ensayarPuas(c, p, m, furiaPuas, n),
  carbon: (c, p, m, n) => ensayarCarbon(c, p, m, arco, n),
  roca: (c, p, m, n) => ensayarRoca(c, p, m, arco, n),
};
const LADOS = ['superior', 'inferior'] as const;
const cartaPedida = parametros.get('carta') ?? '';
let carta: CartaFuria = Object.hasOwn(fichas, cartaPedida) ? (cartaPedida as CartaFuria) : 'cosecha';
const furiaPedida = Number(parametros.get('furia') ?? (carta === 'puas' ? 3 : 2));
const dolorPedido = Number(parametros.get('dolor'));
const furiaValida = Number.isInteger(furiaPedida) && furiaPedida >= 0 && furiaPedida <= topeFuria;
let puntos = carta !== 'puas' && furiaValida ? furiaPedida : 2;
let dolor = Number.isInteger(dolorPedido) && dolorPedido >= 1 && dolorPedido <= topeDolor ? dolorPedido : 3;
let furiaPuas = carta === 'puas' && furiaValida ? furiaPedida : 3, enPareja = false;
const musica = new Musica(), toma = turnar();
const mesa: Mesa = { suena: (n, como) => { void musica.capa(toma(n), como); }, agacha: (queda, dura) => musica.agachar(queda, dura), tensa: (queda, dura) => musica.tensar(queda, dura) };
const conAudio = (pool: Pool) => conSonido(pool, mesa);
/** Los efectos nuevos y, sin pool, los de antes, para comparar. */
const tinta: Pool = { ...estampa, ...cosechaTinta, ...magmaTinta, ...mazoTinta, nombre: 'Corte de tinta',
  idea: 'Trazos de tinta y siluetas de impacto en las nueve cartas y la Erupción. Cámara dramática solo en conjuros resonantes y arcanos.' };
const sonoro = conAudio(estampa), corte = conAudio(tinta);
const POOLS: Record<string, Pool | undefined> = { corte, estampa: sonoro, antes: undefined };
const pedida = new URLSearchParams(location.search).get('efectos') ?? '';
let propuesta = Object.hasOwn(POOLS, pedida) ? pedida : 'corte';
const elegido = (): Pool | undefined => POOLS[propuesta] ?? (carta in NUEVAS ? sonoro : undefined);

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
  const lado: Mitad | undefined = 'mitad' in ultima ? fichas[carta].carta[ultima.mitad] : undefined;
  campo.camaraDramatica = lado ? lado.tipo === 'conjuro' && nivelEn(lado) >= 2 : 'grimorio' in ultima ? ultima.dramatica : !('losetas' in ultima || 'erupcion' in ultima);
  clearTimeout(espera); musica.callarCapas(); queueMicrotask(losetas.alDia);
  lista.querySelector('[aria-current]')?.removeAttribute('aria-current');
  atajos.querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('furia').querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('grimorio').querySelector('[aria-current]')?.removeAttribute('aria-current');
  ultima.boton.setAttribute('aria-current', 'true');
  if ('grimorio' in ultima) {
    const titulo = document.createElement('h2'), estado = document.createElement('p');
    titulo.textContent = ultima.titulo; detalle.replaceChildren(titulo, estado);
    return ultima.grimorio(campo, (mensaje) => { estado.textContent = mensaje; });
  }
  if ('losetas' in ultima) {
    const titulo = document.createElement('h2'), estado = document.createElement('p');
    titulo.textContent = ultima.titulo; detalle.replaceChildren(titulo, estado);
    return ultima.losetas(campo, (mensaje) => { estado.textContent = mensaje; });
  }
  if ('erupcion' in ultima) {
    const titulo = document.createElement('h2'), estado = document.createElement('p');
    titulo.textContent = `Furia · ${erupcion.habilidad}`; detalle.replaceChildren(titulo, estado);
    return ensayarErupcion(campo, POOLS[propuesta] ?? sonoro, (mensaje) => { estado.textContent = mensaje; });
  }
  if ('mitad' in ultima) {
    const pool = elegido();
    const titulo = document.createElement('h2'), estado = document.createElement('p');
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
    const ensaya = NUEVAS[carta];
    if (ensaya) {
      const m: Mitad = fichas[carta].carta[mitad];
      titulo.textContent = `${fichas[carta].carta.nombre} · ${m.tipo === 'conjuro' ? `${m.efecto} · ${arcos[nivelEn(m) - 1]}` : m.titulo || 'Superior'}`;
      return ensaya(campo, pool ?? sonoro, mitad, narrar);
    }
    titulo.textContent = `${cosecha.nombre} · ${mitad === 'superior' ? arcos[arco - 1] : cosecha.inferior.titulo}`;
    return pool ? ensayarCosechaCon(campo, pool, mitad, arco, monedas, narrar) : ensayarCosecha(campo, mitad, arco, monedas, narrar);
  }
  if ('gesto' in ultima) { const { gesto } = ultima; return campo.gesto(gesto, (c) => SUENAN[heroe as Criatura]?.[gesto](c, mesa)); }
  if ('cartas' in ultima) { detalle.innerHTML = `<h2>${ultima.cartas[0].nombre}</h2><p>${explica(ultima.cartas)}</p>`; return campo.atacar(ultima.cartas[0], (c, movimiento) => SUENAN[heroe as Rival]?.[movimiento]?.(c, mesa)); }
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
/** Los movimientos de una criatura que todavía no tiene mazo. */
const gestos = (quien: Criatura) => Object.entries(MOVIMIENTOS[quien].nombres).map(([gesto, nombre]) => {
  const li = document.createElement('li'), b = boton(nombre, 'accion');
  b.disabled = !campo; b.addEventListener('click', () => { ultima = { gesto, boton: b }; probar(); });
  li.append(b); return li;
});
/** Muestra el mazo de quien se eligió y lo pone al centro del patio. */
const mostrar = () => {
  const nuevo = heroe === 'baluarte' && furia, hojas = heroe === 'cronista' && cuatro;
  $('ediciones').hidden = heroe !== 'baluarte'; $('ediciones-cronista').hidden = heroe !== 'cronista';
  $('grimorio').hidden = !hojas; panel.para();
  verAmbas(false); musica.callarCapas();
  $('furia').hidden = ambas.hidden = !nuevo;
  lista.hidden = nuevo || hojas;
  voz.hidden = muestra.hidden = $('piloto').hidden = nuevo || hojas || esRival(heroe) || esCriatura(heroe);
  atajos.querySelector('[aria-current]')?.removeAttribute('aria-current');
  if (esCriatura(heroe)) {
    $('titulo').textContent = document.title = CRIATURAS[heroe];
    clearTimeout(espera); ultima = null; botones.clear(); campo?.elegir(heroe); campo?.situar({ mira: 0, lejos: 1.15 });
    detalle.innerHTML = '<p>Modelo y movimientos. Todavía no tiene reglas.</p>';
    lista.replaceChildren(...gestos(heroe)); return;
  }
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
  if (hojas) {
    lista.replaceChildren(); panel.activar(!!campo);
    campo?.situar({ mira: 0, lejos: .84 }); campo?.yo.heroe.mirar(.78, true); return;
  }
  if (nuevo) {
    lista.replaceChildren();
    if (campo) {
      campo.situar({ mira: 0, lejos: .84 });
      campo.yo.heroe.mirar(.78, true);
    }
    const ficha = fichas[carta];
    $('nombre-carta').textContent = ficha.carta.nombre;
    $('iniciativa').textContent = String(ficha.carta.iniciativa);
    $('cosecha').hidden = carta !== 'cosecha';
    $('magma').hidden = carta !== 'magma';
    $('mitades').hidden = !(carta in NUEVAS); if (carta in NUEVAS) armarMitades();
    actualizarConjuro();
    ficha.superior.disabled = ficha.inferior.disabled = ambas.disabled = $<HTMLButtonElement>('erupcion').disabled = !campo; actualizarPropuesta();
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
/** El nivel que se prueba: algunos conjuros llegan solo hasta el resonante. */
const nivelEn = (m: Mitad) => Math.min(arco, m.niveles!.length);
/** Lo que agrega ese nivel, en una línea. */
const bonos = ({ texto, elemento }: { texto: string; elemento: string }) => [...texto.split('\n').map((t) => t.replace(/^\+ /, '')).filter(Boolean), ...(elemento ? [`Deja ${elemento}`] : [])].join(' · ');
/** La carta y la guía se leen del mismo mazo que se edita para imprimir. La guía sigue a la mitad que se prueba. */
function actualizarConjuro(probada: MitadFuria = 'superior') {
  const c: Record<MitadFuria, Mitad> = fichas[carta].carta, lados = LADOS.filter((l) => c[l].tipo === 'conjuro');
  $('recitacion').hidden = !lados.length; if (!lados.length) return;
  for (const l of lados) {
    const nivel = c[l].niveles![nivelEn(c[l]) - 1], caja = $('mitades').children[LADOS.indexOf(l)], [nombre, bono] = carta === 'cosecha' ? [$('escudo'), $('bono')] : [caja.querySelector('strong')!, caja.querySelector('.bono')!];
    nombre.textContent = `${c[l].efecto} ${nivel.valor}`; bono.textContent = bonos(nivel);
    if (carta === 'cosecha' && arco === 3) bono.textContent += ' en el recorrido y las 6 casillas adyacentes';
  }
  const conjuro = c[lados.includes(probada) ? probada : lados[0]], versos = conjuro.niveles!.slice(0, arco);
  $('guia').textContent = `Guía de recitación${lados.length > 1 ? ` · ${conjuro.efecto}` : ''} · ${versos.length} ${versos.length === 1 ? 'verso' : 'versos'}`;
  $('versos').replaceChildren(...versos.map(({ verso, lectura }) => {
    const li = document.createElement('li'), pronunciacion = document.createElement('small');
    pronunciacion.textContent = lectura;
    li.append(verso, pronunciacion);
    return li;
  }));
}
/** Cuánta experiencia da y cuándo se olvida. */
const premioDe = (m: Mitad) => {
  const { tipo, valores, ...resto } = m.experiencia, elementos = 'elementos' in resto ? resto.elementos ?? [] : [], usos = tipo === 'usos';
  const gana = usos ? (elementos.some(Boolean) ? `Usos: ${valores.map((v, i) => (v ? `${v} de experiencia` : `deja ${elementos[i]}`)).join(', ')}` : `${valores[0]} de experiencia por uso`) : tipo === 'fija' ? `+${valores[0]} de experiencia` : '';
  return [gana, m.olvida ? (usos ? 'Se olvida al tercero' : 'persistente' in m && m.persistente ? 'Se olvida cuando muera' : 'Se olvida al usarla') : ''].filter(Boolean).join(' · ');
};
/** Las dos mitades de una carta, escritas desde el mazo. Cada una lleva la opción que cambia su ensayo. */
function armarMitades() {
  const ficha = fichas[carta], parrafos = (t = '') => t.split(/(?:^| )\| /).filter(Boolean).map((x) => Object.assign(document.createElement('p'), { textContent: x }));
  $('mitades').replaceChildren(...LADOS.map((lado) => {
    const m: Mitad = ficha.carta[lado], caja = document.createElement('div'), b = ficha[lado], opcion = Object.assign(document.createElement('fieldset'), { className: 'grupo' });
    caja.className = 'mitad';
    if (m.tipo === 'conjuro') {
      b.innerHTML = '<strong></strong><small></small>'; b.lastElementChild!.textContent = ['Conjuro', m.objetivo].filter(Boolean).join(' · ');
      opcion.ariaLabel = 'Nivel del conjuro'; opciones<Arco, Arco>(opcion, `nivel-${lado}`, NIVELES.slice(0, m.niveles!.length), nivelEn(m) as Arco, (v) => { arco = v; sincronizarNivel(); probarFuria(lado); });
      caja.append(opcion, b, Object.assign(document.createElement('p'), { className: 'bono' }), ...parrafos(m.comun));
    } else {
      b.innerHTML = '<strong></strong><small>Acción</small>'; b.firstElementChild!.textContent = m.titulo || 'Perder vida';
      caja.append(b, ...parrafos(m.texto));
      if (carta === 'temblor') { opcion.innerHTML = '<legend>Vida que pierdes</legend>'; opciones<number, number>(opcion, 'dolor', Array.from({ length: topeDolor }, (_, i) => [String(i + 1), i + 1]), dolor, (v) => { dolor = v; probarFuria(lado); }); caja.append(opcion); }
      if (carta === 'puas' && lado === 'inferior') { opcion.innerHTML = '<legend>Furia que tienes</legend>'; opciones<number, number>(opcion, 'furia-puas', Array.from({ length: topeFuria + 1 }, (_, n) => [String(n), n]), furiaPuas, (v) => { furiaPuas = v; probarFuria(lado); }); caja.append(opcion); }
    }
    const premio = premioDe(m); if (premio) caja.append(Object.assign(document.createElement('p'), { className: 'premio', textContent: premio }));
    return caja;
  }));
}
/** El nivel elegido vale para todas las cartas. */
const sincronizarNivel = () => { for (const f of document.querySelectorAll('#arco, #mitades [aria-label="Nivel del conjuro"]')) f.querySelectorAll('input').forEach((r, i, todos) => { r.checked = i + 1 === Math.min(arco, todos.length); }); };
function probarFuria(mitad: MitadFuria, juntas = false) {
  pararMuestra();
  quitarGrupo();
  const url = new URL(location.href), m: Mitad = fichas[carta].carta[mitad];
  for (const k of ['nivel', 'furia', 'dolor', 'monedas', 'elementos']) url.searchParams.delete(k);
  url.searchParams.set('carta', carta);
  url.searchParams.set('mitad', mitad);
  if (m.tipo === 'conjuro') url.searchParams.set('nivel', String(nivelEn(m)));
  if (carta === 'cosecha' && mitad === 'superior') url.searchParams.set('monedas', String(monedas));
  if (carta === 'magma') url.searchParams.set('furia', String(puntos));
  if (carta === 'puas' && mitad === 'inferior') url.searchParams.set('furia', String(furiaPuas));
  if (carta === 'temblor' && mitad === 'superior') url.searchParams.set('dolor', String(dolor));
  history.replaceState(null, '', url);
  verAmbas(juntas); actualizarConjuro(mitad);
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
  for (const k of ['losetas', 'nivel', 'mitad', 'furia', 'dolor', 'monedas', 'elementos']) url.searchParams.delete(k);
  history.replaceState(null, '', url);
  mostrar();
});
/** Dice cómo son los efectos elegidos. */
function actualizarPropuesta() {
  const pool = elegido(), nueva = carta in NUEVAS;
  $('pools').querySelectorAll('input').forEach((r, i) => { const id = Object.keys(POOLS)[i]; r.disabled = nueva && !POOLS[id]; r.checked = POOLS[id] === pool; });
  if (campo) campo.efectos.corteDeTinta = pool === corte;
  $('idea').textContent = pool?.idea ?? 'Los efectos que ya tenía el juego, para comparar.';
  losetas.activar(!!campo);
}
function quitarGrupo() {
  const url = new URL(location.href);
  if (url.searchParams.has('losetas')) { url.searchParams.delete('losetas'); history.replaceState(null, '', url); }
}
const panel = panelDelCronista($('grimorio'), conSonidoDelGrimorio(grimorio, mesa), (p) => { pararMuestra(); clearTimeout(espera); ultima = p; probar(); });
const losetas = controlesDeLosetas($('losetas'), (m) => {
  pararMuestra(); verAmbas(false); ultima = m;
  const url = new URL(location.href);
  if (m.boton.id.startsWith('grupo-')) url.searchParams.set('losetas', m.boton.id.slice(6));
  else url.searchParams.delete('losetas');
  history.replaceState(null, '', url);
  probar();
});
$('erupcion').textContent = `Ver ${erupcion.habilidad}`;
$('erupcion').addEventListener('click', () => {
  pararMuestra(); quitarGrupo(); verAmbas(false);
  const url = new URL(location.href);
  for (const k of ['nivel', 'furia', 'dolor', 'monedas', 'elementos', 'mitad']) url.searchParams.delete(k);
  url.searchParams.set('carta', 'erupcion'); history.replaceState(null, '', url);
  ultima = { erupcion: true, boton: $<HTMLButtonElement>('erupcion') }; probar();
});
opciones($('pools'), 'propuesta', [...Object.entries(POOLS).map(([id, p]) => [p?.nombre ?? 'Los de antes', id] as [string, string])], propuesta, (v) => {
  propuesta = v; actualizarPropuesta();
  const url = new URL(location.href); url.searchParams.set('efectos', v); history.replaceState(null, '', url);
  if (ultima && ('losetas' in ultima || 'erupcion' in ultima)) return probar();
  probarFuria(ultima && 'mitad' in ultima ? ultima.mitad : 'superior');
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
opciones($('ediciones-cronista'), 'edicion-cronista', [['Cuatro elementos', true], ['Mazo anterior', false]], cuatro, (v) => { pararMuestra(); cuatro = v; mostrar(); });
opciones<Arco, Arco>($('arco'), 'arco', NIVELES, arco, (v) => {
  arco = v; probarFuria('superior');
});
opciones<number, number>($('monedas'), 'monedas', [0, 1, 2, 3].map((n) => [String(n), n]), monedas, (v) => {
  monedas = v; probarFuria('superior');
});
const elegir = (q: Elegible) => { pararMuestra(); heroe = q; history.replaceState(null, '', `#${q}`); mostrar(); };
opciones($('heroes'), 'heroe', heroes.map((h) => [NOMBRES[h], h]), heroe, elegir);
opciones($('rivales'), 'heroe', Object.entries({ ...RIVALES, ...CRIATURAS }).map(([q, n]) => [n, q as Elegible]), heroe, elegir);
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
  if (h !== heroe || (h === 'baluarte' && furia) || (h === 'cronista' && cuatro)) {
    if (h === 'cronista' && cuatro) {
      cuatro = false;
      $('ediciones-cronista').querySelectorAll('input')[1].checked = true;
    }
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
  if (inicio === 'piloto' && !ultima && !esRival(heroe) && !esCriatura(heroe)) verMuestra(piloto);
}
musica.control(document.querySelector('.opciones')!); void musica.tocar('patio');
// Se traen de una vez, para que el primer golpe no llegue tarde.
for (const n of archivos) musica.traerCapa(n).catch((error) => console.error(`Falta el sonido ${n}`, error));
alternar('lenta', (si) => { if (campo) campo.ritmo = si ? 0.3 : 1; });
alternar('repetir', (si) => { pararMuestra(); verAmbas(false); repite = si; if (si) probar(); else clearTimeout(espera); });

try {
  campo = await Campo.crear($<HTMLCanvasElement>('campo'), $('letreros'));
  campo.efectos.corteDeTinta = true; campo.efectos.suelos = suelosVivos;
  await campo.calentar([...repertorio(sonoro), ...repertorio(tinta)]);
  await campo.calentar(repertorioCronista(grimorio), 'cronista');
  $('lenta').before(botonCaptura(() => campo?.captura.pedir(`Patio-${heroe}`)));
  campo.alTerminar = () => {
    if (panel.andando()) espera = window.setTimeout(() => panel.sigue(), 450);
    else if (enPareja && ultima && 'mitad' in ultima) {
      if (ultima.mitad === 'superior') espera = window.setTimeout(() => probarFuria('inferior', true), 450);
      else verAmbas(false);
    } else if (turno || repite) espera = window.setTimeout(turno ? siguiente : probar, 500);
  };
  mostrar();
  muestra.disabled = false;
  document.body.classList.add('listo');
  const grupo = new URLSearchParams(location.search).get('losetas');
  if (grupo && heroe === 'baluarte' && furia) document.getElementById('grupo-' + grupo)?.click();
  else if (heroe === 'baluarte' && furia && cartaPedida === 'erupcion') $('erupcion').click();
  else if (heroe === 'baluarte' && furia && Object.hasOwn(fichas, cartaPedida)) {
    const mitad = parametros.get('mitad');
    if (mitad === 'inferior') probarFuria('inferior');
    else if (mitad === 'superior' || (cartaPedida === 'cosecha' && nivelPedido)) probarFuria('superior');
  }
  if (heroe === 'cronista' && cuatro && panel.pedida) panel.prueba(parametros.get('mitad') === 'inferior' ? 'inferior' : 'superior');
  void prepararPiloto(campo);
  if (inicio === '1' || inicio === 'potente') verMuestra();
  if (import.meta.env.DEV) Object.assign(window, { campo });
} catch (error) {
  console.error(error);
  cargando.textContent = 'No se pudo iniciar la escena en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
}
