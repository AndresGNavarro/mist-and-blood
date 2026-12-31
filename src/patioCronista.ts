import type { Campo } from './mundo/campo.ts';
import { ensayarCronista, type Eleccion } from './mundo/pool/cronista.ts';
import type { Grimorio } from './mundo/pool/momentosCronista.ts';
import { cartaDe, idsCronista, mazoCronista, mediaDe, recorridoCronista, type IdCarta, type Media, type MitadCronista, type Nivel } from './reglas/cronista.ts';
import { conElementos, dejaLatin, EFECTO_LATIN } from './reglas/latin.ts';
import { nombre, SIMPLES, type Simple } from './reglas/losetas.ts';

/** El panel del Cronista en el patio: sus diez cartas, el nivel recitado y lo que elige en cada una. */
export type Pagina = { grimorio: (c: Campo, narrar: (t: string) => void) => void; titulo: string; boton: HTMLButtonElement; /** solo los conjuros resonantes y arcanos mueven la cámara */ dramatica: boolean };
const LADOS = ['superior', 'inferior'] as const, NIVELES = ['Base', 'Resonante', 'Arcano'], VIENTOS: Simple[] = ['fuego', 'aire', 'agua', 'tierra'];
const DA: Partial<Record<Simple, string>> = { fuego: 'Más daño', aire: 'Empuja', agua: 'Aturde', tierra: 'Dos objetivos' };
const limpia = (t: string) => { const s = conElementos(t).trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const renglones = (t = '') => t.split(/\s*[|\n]\s*/).map((x) => limpia(x.replace(/^\+ /, ''))).filter(Boolean);
const premio = (m: Media) => [m.experiencia.valores[0] ? `+${m.experiencia.valores[0]} de experiencia${m.experiencia.tipo === 'resonante' ? ' desde el Resonante' : ''}` : '', m.persistente ? 'Persistente' : '', m.olvida ? 'Se olvida al usarla' : ''].filter(Boolean).join(' · ');

export function panelDelCronista(raiz: HTMLElement, g: Grimorio, muestra: (p: Pagina) => void) {
  const nodo = <K extends keyof HTMLElementTagNameMap>(n: K, mas: Partial<HTMLElementTagNameMap[K]> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(n), mas) as HTMLElementTagNameMap[K]; e.append(...hijos); return e; };
  const url = new URLSearchParams(location.search), pedida = url.get('carta') as IdCarta, nivelPedido = Number(url.get('nivel'));
  let carta: IdCarta = idsCronista.includes(pedida) ? pedida : 'cerco', cola: [IdCarta, MitadCronista, Nivel][] = [], total = 0, listo = false;
  const o: Eleccion = { nivel: ([1, 2, 3].includes(nivelPedido) ? nivelPedido : 3) as Nivel, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'] };
  const persistentes: Record<'pagina' | 'rosa', [Simple, Simple]> = { pagina: ['fuego', 'agua'], rosa: ['fuego', 'agua'] };
  function seleccion(lado: MitadCronista) {
    if (carta !== 'pagina' && carta !== 'rosa') return;
    if (lado === 'inferior') return { van: persistentes[carta], de: SIMPLES, cantidad: 2 };
    if (o.nivel < 2) return;
    const pagina = carta === 'pagina';
    return { van: pagina ? o.escribe : o.vientos, de: pagina ? SIMPLES : VIENTOS, cantidad: o.nivel - 1 };
  }
  const inicial = seleccion(url.get('mitad') === 'inferior' ? 'inferior' : 'superior');
  if (inicial) {
    const elegidos = (url.get('elementos') ?? '').split(',') as Simple[];
    const { van, de, cantidad } = inicial;
    if (elegidos.length === cantidad && elegidos.every((e) => de.includes(e)) &&
      (url.get('mitad') === 'inferior' || new Set(elegidos).size === cantidad)) {
      if (cantidad === 1 && elegidos[0] === van[1]) van[1] = van[0];
      van.splice(0, cantidad, ...elegidos);
    }
  }
  const botones = {} as Record<MitadCronista, HTMLButtonElement>;
  const radios = <T,>(grupo: string, rotulo: string, lista: [string, T][], elegida: T, hace: (v: T) => void) => nodo('fieldset', { className: 'grupo', ariaLabel: rotulo }, ...lista.map(([texto, v]) => { const r = nodo('input', { type: 'radio', name: grupo, checked: v === elegida }); r.addEventListener('change', () => hace(v)); return nodo('label', {}, r, texto); }));
  const cartas = radios('carta-cronista', 'Cartas del Cronista', idsCronista.map((id) => [cartaDe(id).nombre, id] as [string, IdCarta]), carta, (v) => { para(); carta = v; arma(); prueba('superior'); }); cartas.id = 'cartas-cronista';
  const ini = nodo('b', { className: 'iniciativa', title: 'Iniciativa' }), titulo = nodo('h2'), mitades = nodo('div'), guia = nodo('summary'), versos = nodo('ol', { className: 'versos' }), recitacion = nodo('details', {}, guia, versos);
  const todas = nodo('button', { type: 'button', disabled: true }), encabezado = nodo('div', { className: 'cabecera' }, nodo('h2', { textContent: `Las ${mazoCronista.length} cartas` }), todas);
  raiz.append(encabezado, cartas, nodo('article', { className: 'ficha-furia ficha-cronista' }, nodo('header', {}, ini, titulo), mitades), recitacion);

  const nivelDe = (m: Media) => Math.min(o.nivel, m.niveles!.length) as Nivel;
  /** Los elementos que elige quien recita. Con el tercer verso son dos y no se repiten. */
  function elecciones(lado: MitadCronista): Node[] {
    const opciones = seleccion(lado);
    if (!opciones) return [];
    const { van, de, cantidad } = opciones, arriba = lado === 'superior', vientos = arriba && carta === 'rosa';
    const etiqueta = arriba ? (vientos ? 'Viento' : 'Elemento') : (carta === 'rosa' ? 'Turno' : 'Ataque');
    return [nodo('div', { className: 'elige' }, ...van.slice(0, cantidad).map((actual, i) => {
      const rotulo = `${etiqueta} ${i + 1}`;
      const lista = nodo('select', { ariaLabel: rotulo }, ...de.map((e) => nodo('option', {
        value: e, selected: e === actual, disabled: arriba && cantidad === 2 && van[1 - i] === e,
        textContent: vientos ? `${nombre(e)} · ${DA[e]}` : arriba ? nombre(e) : `${rotulo} · ${nombre(e)}`,
      })));
      lista.addEventListener('change', () => {
        const siguiente = lista.value as Simple;
        // En Resonante la segunda elección está oculta. Conservar una pareja válida para Arcano.
        if (arriba && siguiente === van[1 - i]) van[1 - i] = actual;
        van[i] = siguiente; para(); arma(); prueba(lado);
      });
      return lista;
    }))];
  }
  function arma() {
    const c = cartaDe(carta); titulo.textContent = c.nombre; titulo.lang = 'la'; titulo.title = c.castellano; ini.textContent = String(c.iniciativa);
    mitades.replaceChildren(...LADOS.map((lado) => {
      const m = mediaDe(carta, lado), caja = nodo('div', { className: 'mitad' }), conjuro = m.tipo === 'conjuro', dice = conjuro ? m.niveles![nivelDe(m) - 1] : null;
      const b = botones[lado] = nodo('button', { type: 'button', disabled: !listo }, nodo('strong', { textContent: dice ? `${EFECTO_LATIN[m.efecto!]} ${dice.valor}` : limpia(m.titulo ?? '') || c.nombre }), nodo('small', { textContent: conjuro ? 'Conjuro' : 'Acción' }));
      b.addEventListener('click', () => { para(); prueba(lado); });
      if (conjuro) caja.append(radios(`nivel-cronista-${lado}`, 'Nivel del conjuro', NIVELES.slice(0, m.niveles!.length).map((n, i) => [n, (i + 1) as Nivel] as [string, Nivel]), nivelDe(m), (v) => { para(); o.nivel = v; arma(); prueba(lado); }));
      caja.append(b);
      if (dice) { const agrega = [...renglones(dice.texto), ...(dice.elemento && dice.elemento !== 'eleccion' ? [dejaLatin(dice.elemento)] : [])].join(' · '); if (agrega) caja.append(nodo('p', { className: 'bono', textContent: agrega })); }
      caja.append(...elecciones(lado), ...renglones([m.objetivo, m.comun, m.texto].filter(Boolean).join(' | ')).map((t) => nodo('p', { textContent: t })));
      if (!conjuro && m.elemento) caja.append(nodo('p', { className: 'bono', textContent: `Deja ${m.elemento}` }));
      const gana = premio(m); if (gana) caja.append(nodo('p', { className: 'premio', textContent: gana }));
      return caja;
    }));
    recita(LADOS.find((l) => mediaDe(carta, l).tipo === 'conjuro'));
  }
  function recita(lado?: MitadCronista) {
    const m = lado && mediaDe(carta, lado); recitacion.hidden = !m || m.tipo !== 'conjuro'; if (!m || m.tipo !== 'conjuro') return;
    const dichos = m.niveles!.slice(0, nivelDe(m)); guia.textContent = `Guía de recitación · ${dichos.length} ${dichos.length === 1 ? 'verso' : 'versos'}`;
    versos.replaceChildren(...dichos.map(({ verso, lectura, significado }) => nodo('li', { title: significado }, verso, nodo('small', { textContent: lectura }))));
  }
  function prueba(lado: MitadCronista) {
    if (!listo) return;
    const m = mediaDe(carta, lado), conjuro = m.tipo === 'conjuro', nivel = conjuro ? nivelDe(m) : 1, id = carta;
    const van: Eleccion = { nivel, escribe: [...o.escribe], vientos: [...o.vientos] }, opciones = seleccion(lado);
    if (lado === 'inferior' && opciones) van.turnos = [...opciones.van];
    recita(lado);
    const busca = new URL(location.href), params = busca.searchParams;
    for (const k of ['nivel', 'elementos', 'losetas', 'dolor', 'monedas', 'furia']) params.delete(k);
    params.set('carta', id); params.set('mitad', lado);
    if (conjuro) params.set('nivel', String(nivel));
    if (opciones) params.set('elementos', opciones.van.slice(0, opciones.cantidad).join(','));
    history.replaceState(null, '', busca);
    muestra({ boton: botones[lado], dramatica: conjuro && nivel >= 2, titulo: `${cartaDe(id).nombre} · ${conjuro ? NIVELES[nivel - 1] : limpia(m.titulo ?? '') || 'Manens'}`, grimorio: (c, narrar) => ensayarCronista(c, g, id, lado, van, narrar) });
  }
  function para() { cola = []; todas.textContent = 'Ver todas'; todas.setAttribute('aria-pressed', 'false'); }
  /** Pone la que sigue en la fila. Devuelve si había una. */
  function sigue(): boolean {
    const va = cola.shift(); if (!va) { para(); return false; }
    [carta, , o.nivel] = va; cartas.querySelectorAll('input')[idsCronista.indexOf(carta)].checked = true; arma(); prueba(va[1]);
    todas.textContent = `Detener ${total - cola.length}/${total}`; todas.setAttribute('aria-pressed', 'true'); return true;
  }
  todas.addEventListener('click', () => {
    if (todas.getAttribute('aria-pressed') === 'true') return para();
    cola = [...recorridoCronista]; total = cola.length; sigue();
  });
  para(); arma();
  return { sigue, para, andando: () => todas.getAttribute('aria-pressed') === 'true', activar(si: boolean) { listo = si; todas.disabled = !si; for (const b of Object.values(botones)) b.disabled = !si; }, prueba, pedida: idsCronista.includes(pedida) };
}
