import type { Campo } from './mundo/campo.ts';
import { abrirPila, ensayarLoseta, ensayarMesa, GRUPOS, inventario, type Grupo, type Imbuida } from './mundo/pool/losetas.ts';
import { caer, compuestos, efecto, estaLlena, nombre, padres, SIMPLES, sirveDe, TOPE, type Caida, type Simple, type Terreno } from './reglas/losetas.ts';

/** Los controles del patio para ver las losetas: qué elemento hay y cuál cae. */
export type Muestra = { losetas: (c: Campo, narrar: (t: string) => void) => void; titulo: string; boton: HTMLButtonElement };
const CONJUNTOS: [string, Grupo][] = [[`${GRUPOS.elementos.length} elementos`, 'elementos'], [`${GRUPOS.compuestos.length} compuestos`, 'compuestos'], [`${GRUPOS.penumbra.length} con luz y oscuridad`, 'penumbra']];

export function controlesDeLosetas(raiz: HTMLElement, muestra: (m: Muestra) => void): { activar(si: boolean): void; /** vacía la lista si el campo ya muestra otra cosa */ alDia(): void } {
  const nodo = <K extends keyof HTMLElementTagNameMap>(n: K, texto = '', mas: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(n), { textContent: texto }, mas) as HTMLElementTagNameMap[K];
  const elige = (rotulo: string, valor: Simple) => {
    const id = `loseta-${rotulo.toLowerCase()}`, caja = nodo('div'), lista = nodo('select', '', { id }); caja.append(nodo('label', rotulo, { htmlFor: id })); lista.append(...SIMPLES.map((s) => nodo('option', nombre(s), { value: s, selected: s === valor }))); caja.append(lista);
    lista.addEventListener('change', () => { cuenta(); ver.click(); }); return { caja, lista };
  };
  const hay = elige('Hay', 'fuego'), cae = elige('Cae', 'agua'), pareja = nodo('div', '', { className: 'pareja' }), resultado = nodo('p');
  const ver = nodo('button', '', { type: 'button', disabled: true }), da = () => caer([{ terreno: hay.lista.value as Simple, ultima: false }], cae.lista.value as Simple).terreno;
  const cuenta = () => { const t = da(); ver.textContent = `Ver ${nombre(t)}`; resultado.textContent = efecto(t) || 'El mismo elemento no se combina: se renueva.'; };
  const lanza = (boton: HTMLButtonElement, titulo: string, losetas: Muestra['losetas']) => { boton.addEventListener('click', () => { muestra({ boton, losetas, titulo: titulo || `Loseta · ${nombre(da())}` }); }); return boton; };
  lanza(ver, '', (c, narrar) => ensayarLoseta(c, hay.lista.value as Simple, cae.lista.value as Simple, narrar)); pareja.append(hay.caja, cae.caja, ver);

  const conjuntos = nodo('div', '', { className: 'conjuntos' });
  conjuntos.append(...CONJUNTOS.map(([texto, grupo]) => lanza(nodo('button', texto, { type: 'button', id: 'grupo-' + grupo, disabled: true }), `Losetas · ${texto}`, (c, narrar) => ensayarMesa(c, grupo, narrar))));

  // La pila: una casilla abierta donde cae lo que se elija, sin límite de turnos.
  let pila: Imbuida | undefined, cuentaCosas: (t: string) => void = () => {}, pecho: () => Campo['yo']['pecho'];
  const dentroHay = nodo('ul', '', { ariaLabel: 'Lo que hay en la casilla' }), caidas = nodo('div', '', { className: 'caidas' }), mandos = nodo('div', '', { className: 'conjuntos' }), pilaTitulo = 'Losetas · Pila';
  const boton = (texto: string, hace: (l: Imbuida) => string) => {
    const b = nodo('button', texto, { type: 'button', disabled: true });
    b.addEventListener('click', () => {
      if (!pila?.viva) muestra({ boton: b, titulo: pilaTitulo, losetas: (c, narrar) => {
        cuentaCosas = narrar; pecho = () => c.yo.pecho;
        pila = abrirPila(c, pila?.viva ? pila.ahora : []);
        if (pila.ahora.length) narrar(inventario(pila.ahora));
        lista();
      } });
      b.removeAttribute('aria-current'); if (pila) { cuentaCosas(hace(pila)); lista(); }
    }); return b;
  };
  const dice = (t: Simple | Terreno, { suceso, terreno }: Caida): string => suceso === 'llena' ? `${nombre(t)} no entra: la casilla está llena. Gasta un compuesto o espera a que se acabe uno.` : suceso === 'nace' ? `Cae ${nombre(t)}.` : suceso === 'espera' ? `Cae ${nombre(t)}: espera pareja.` : suceso === 'renueva' ? `Cae ${nombre(t)}: se renueva ${nombre(terreno)}.` : `Se forma ${nombre(terreno)}. ${efecto(terreno)}`;
  const lista = () => {
    const l = pila?.viva ? pila.ahora : []; dentroHay.replaceChildren(...[...l.filter((f) => padres(f.terreno)), ...l.filter((f) => !padres(f.terreno))].map(({ terreno, ultima }) => {
      const de = padres(terreno)?.[0] ?? (terreno as Simple), b = nodo('button', `${nombre(terreno)}${padres(terreno) || l.length < 2 ? '' : ' (espera)'} · ${ultima ? 'última ronda' : '2 rondas'}`, { type: 'button', title: `Gastar ${nombre(terreno)}` });
      b.addEventListener('click', () => { if (!pila?.viva || !sirveDe(terreno, de)) return; pila.gasta(terreno, de, () => pecho()); cuentaCosas(`Se gasta ${nombre(terreno)}. Queda: ${inventario(pila.ahora)}.`); lista(); }); const i = nodo('li'); i.append(b); return i;
    })); nota.textContent = estaLlena(l) ? `Llena: ${TOPE} compuestos. Toca uno para gastarlo y que pueda entrar algo más.` : l.length ? `${compuestos(l).length} de ${TOPE} compuestos. Toca uno para gastarlo.` : 'Deja caer elementos: cada dos distintos forman un compuesto y se acumulan.';
  };
  const nota = nodo('p', '', { className: 'nota' });
  caidas.append(...SIMPLES.map((s) => boton(nombre(s), (l) => dice(s, l.cae(s)))));
  mandos.append(boton('Fin de ronda', (l) => { l.pasaRonda(); return `Fin de la ronda. Queda: ${inventario(l.ahora)}.`; }), boton('Llenar', (l) => { for (const t of GRUPOS.compuestos) if (!estaLlena(l.ahora)) l.cae(t); return `Casilla llena: ${inventario(l.ahora)}.`; }));
  raiz.append(nodo('h2', 'Losetas'), caidas, mandos, dentroHay, nota, nodo('h3', 'Ver una pareja'), pareja, resultado, conjuntos); cuenta(); lista();
  return { alDia: () => { if (pila && !pila.viva) { pila = undefined; lista(); } }, activar(si) { raiz.querySelectorAll('button').forEach((b) => { b.disabled = !si; }); } };
}
