import { GRUPO } from './mundo/grupo.ts';
import { AVISOS, crearSala, entrarASala, juntar, miNombre, salaAbierta, separar, type Conexion } from './sala.ts';
import { falta, LARGO_NOMBRE, limpiarNombre } from './reglas/sala.ts';
import { borrarPartida, crearPartida, cuando, guardarBorrador, HEROES, leerBorrador, leerPartidas, LUGARES, MINIMO, type Borrador, type Heroe, type Partida } from './partidas.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
type Etiqueta = 'fieldset' | 'legend' | 'small' | 'div' | 'p' | 'h2' | 'b' | 'i' | 'span' | 'ul' | 'li' | 'button' | 'input' | 'label' | 'form';
const el = <K extends Etiqueta>(n: K, mas: Partial<HTMLElementTagNameMap[K]> = {}, ...hijos: Node[]): HTMLElementTagNameMap[K] => { const e = Object.assign(document.createElement(n), mas); e.append(...hijos); return e; };
const NOMBRE = Object.fromEntries(GRUPO.map((h) => [h.marca, h.nombre])) as Record<Heroe, string>;
/** Dónde se ve a un héroe en la ventana: el centro de su cuerpo y cuánto mide, en pixeles. */
export type Silueta = { x: number; y: number; alto: number };
type Salidas = {
  /** Dónde está ese héroe en la loma. */
  silueta: (h: Heroe) => Silueta;
  /** Los que dan la cara en la loma. `null` al dejar esta pantalla. */
  elegir: (h: readonly Heroe[] | null) => void;
  /** Sigue una partida, recién creada o guardada. Falla si es en línea y no se llega a su sala. */
  jugar: (p: Partida) => Promise<void>;
  /** Sigue la partida de una sala que ya empezó. */
  jugarSala: (c: Conexion) => void;
  /** Pasa a otra pantalla; «atrás» regresa a la anterior. */
  ir: (a: 'portada' | 'partidas' | 'grupo' | 'sala') => void;
};

/** El panel de partidas y la elección de héroes. Los abre y los cierra la portada. */
export class Panel {
  private elegida = ''; // el id de una partida, «nueva» o «unirse»
  private borrador: Borrador = { nombre: '', heroes: [] };
  private cuadro = 0;
  private sala: Conexion | null = null; // la sala donde se arma el grupo, si es en línea
  private reloj?: ReturnType<typeof setTimeout>;
  constructor(private s: Salidas) {
    $('a-portada').addEventListener('click', () => s.ir('portada'));
    $('a-partidas').addEventListener('click', () => s.ir('partidas'));
    $('empezar').addEventListener('click', () => { if (this.sala) this.sala.empezar(); else this.empezar(); });
    $('s-copiar').addEventListener('click', () => void this.copiar());
    $('panel').addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-ver]'); if (b) this.ver(b.dataset.ver!); });
    $('puestos').append(...HEROES.map((h) => {
      const boton = el('button', { type: 'button' }), caja = el('div', { className: 'puesto' }, el('span', { className: `cara r-${h}` }), el('b', { textContent: NOMBRE[h] }), el('span', { className: 'quien' }), boton);
      caja.dataset.heroe = h; boton.addEventListener('click', () => this.cambiar(h)); return caja;
    }));
  }
  /** Muestra una de las dos pantallas, o ninguna. */
  abrir(pantalla: 'partidas' | 'grupo' | 'sala' | null): void {
    const cual = pantalla === 'sala' ? 'grupo' : pantalla; if (pantalla !== 'sala' && this.sala) { this.sala.salir(); this.sala = null; }
    cancelAnimationFrame(this.cuadro); $('panel').hidden = cual !== 'partidas'; $('grupo').hidden = cual !== 'grupo';
    const cuerpo = document.body.classList; cuerpo.toggle('en-panel', cual === 'partidas'); cuerpo.toggle('en-grupo', cual === 'grupo');
    if (cual !== 'grupo') this.s.elegir(null);
    if (cual === 'partidas') { const lista = leerPartidas(); this.elegida = lista[0]?.id ?? 'nueva'; this.pintar(); $('p-titulo').focus({ preventScroll: true }); }
    $('s-codigo').hidden = $('s-gente').hidden = pantalla !== 'sala'; $<HTMLAnchorElement>('g-voz').href = `./voz.html#${pantalla === 'sala' ? 'sala' : 'grupo'}`;
    if (pantalla === 'sala') void this.abrirSala();
    if (cual === 'grupo') { if (pantalla === 'grupo') { this.borrador = leerBorrador()!; this.pintarGrupo(); } else if (!this.sala) { $('g-nombre').textContent = 'Entrando a la sala…'; this.pintarPuestos(() => ({ quien: '', accion: '' })); $('falta').textContent = ''; $<HTMLButtonElement>('empezar').disabled = true; } this.alumbrar(); $('g-nombre').focus({ preventScroll: true }); }
  }

  // ---------- las partidas ----------
  private ver(cual: string): void {
    this.elegida = cual; this.pintar();
    ($('detalle').querySelector<HTMLInputElement>('input[type=text]') ?? document.querySelector<HTMLElement>(`[data-ver="${cual}"]`))?.focus({ preventScroll: true });
    if (innerWidth < 928) $('detalle').scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  private pintar(): void {
    const partidas = leerPartidas(), p = partidas.find((x) => x.id === this.elegida);
    $('lista').replaceChildren(...partidas.map((x) => { const b = el('button', { className: 'fila', type: 'button' }, el('b', { textContent: x.nombre }), el('span', { className: 'cuando', textContent: `${x.sala ? 'En línea, ' : ''}${cuando(x.jugada)}`.replace(/, (Hoy|Ayer)/, (t) => t.toLowerCase()) }), el('span', { className: 'donde', textContent: LUGARES[x.punto].donde })); b.dataset.ver = x.id; return el('li', {}, b); }));
    for (const b of document.querySelectorAll<HTMLElement>('[data-ver]')) if (b.dataset.ver === this.elegida) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    const { lugar, donde, mision } = LUGARES[p?.punto ?? 'inicio']; for (const l of document.querySelectorAll('.lugar')) l.classList.toggle('visto', l.classList.contains(`l-${lugar}`));
    if (p) $('detalle').replaceChildren(
      el('div', { className: 'ya' }, el('h2', { textContent: p.nombre }), el('p', { className: 'donde', textContent: `${mision ? `${mision}. ` : ''}${donde}.` }), ...(p.sala ? [el('p', { textContent: `En línea, sala ${separar(p.sala.codigo)}. Juegas con ${NOMBRE[p.sala.heroe]}.` })] : [])),
      el('ul', { className: 'caras' }, ...p.heroes.map(({ heroe, nivel }) => el('li', {}, el('span', { className: `cara r-${heroe}` }, el('i', { textContent: String(nivel), title: `Nivel ${nivel}` })), el('span', { textContent: NOMBRE[heroe] })))),
      el('div', { className: 'acciones' }, el('button', { className: 'fuerte', type: 'button', textContent: 'Continuar', onclick: (e) => void this.continuar(p, e.currentTarget as HTMLButtonElement) }), el('button', { className: 'llano', type: 'button', textContent: 'Borrar', onclick: () => this.preguntar(p) })), el('p', { id: 'error', className: 'error', role: 'alert' }));
    else if (this.elegida === 'unirse') this.pintarUnirse();
    else this.pintarNueva();
  }
  /** Un campo con su nombre, su aviso de error y lo que se pide para aceptarlo. */
  private campo(id: string, nombre: string, mas: Partial<HTMLInputElement>, pide: string) {
    const entrada = el('input', { id, type: 'text', autocomplete: 'off', spellcheck: false, required: true, ...mas }), error = el('p', { id: `${id}-error`, className: 'error' }); entrada.setAttribute('aria-describedby', error.id);
    const decir = (texto: string) => { error.textContent = texto; if (texto) { entrada.setAttribute('aria-invalid', 'true'); entrada.focus(); } else entrada.removeAttribute('aria-invalid'); };
    entrada.addEventListener('input', () => decir(''));
    return { caja: el('div', { className: 'dato' }, el('label', { htmlFor: id, textContent: nombre }), entrada, error), entrada, decir, falta: () => { if (entrada.value.trim()) return false; decir(pide); return true; } };
  }
  private pintarNueva(): void {
    const partida = this.campo('como', 'Nombre de la partida', { maxLength: 30, enterKeyHint: 'go' }, 'Ponle un nombre para encontrarla después.'), mio = this.campo('quien', 'Tu nombre', { maxLength: LARGO_NOMBRE, value: miNombre() }, 'Escribe cómo te verán los demás.');
    const opcion = (value: string, titulo: string, texto: string, checked: boolean) => el('label', { className: 'modo' }, el('input', { type: 'radio', name: 'modo', value, checked }), el('b', { textContent: titulo }), el('small', { textContent: texto })), modos = el('fieldset', { className: 'modos' }, el('legend', { textContent: '¿Dónde van a jugar?' }), opcion('linea', 'En línea', 'Cada quien en su equipo, con un código', true), opcion('aqui', 'Juntos', 'Todos en este equipo', false));
    const enLinea = () => modos.querySelector<HTMLInputElement>('input:checked')!.value === 'linea', boton = el('button', { className: 'fuerte', textContent: 'Crear partida' });
    const forma = el('form', { noValidate: true, className: 'campo' }, modos, partida.caja, mio.caja, el('div', { className: 'acciones' }, boton));
    modos.addEventListener('change', () => { mio.caja.hidden = !enLinea(); });
    forma.addEventListener('submit', (e) => {
      e.preventDefault(); if (partida.falta()) return; const nombre = partida.entrada.value.trim();
      if (!enLinea()) { guardarBorrador({ nombre, heroes: [] }); this.s.ir('grupo'); return; }
      if (mio.falta()) return;
      void this.ocupar(boton, 'Creando la sala…', async () => this.entrar(await crearSala(nombre), mio.entrada.value), mio.decir);
    });
    $('detalle').replaceChildren(el('div', {}, el('h2', { textContent: 'Partida nueva' }), el('p', { className: 'donde', textContent: 'De dos a cuatro héroes.' })), forma);
  }
  private pintarUnirse(): void {
    const letras = this.campo('codigo', 'Código de la sala', { maxLength: 9, autocapitalize: 'characters', placeholder: 'ABC-DEF' }, 'Escribe el código que te dieron.'), mio = this.campo('quien', 'Tu nombre', { maxLength: LARGO_NOMBRE, value: miNombre(), enterKeyHint: 'go' }, 'Escribe cómo te verán los demás.'), boton = el('button', { className: 'fuerte', textContent: 'Unirse' });
    const forma = el('form', { noValidate: true, className: 'campo' }, letras.caja, mio.caja, el('div', { className: 'acciones' }, boton));
    forma.addEventListener('submit', (e) => {
      e.preventDefault(); if (letras.falta()) return; const codigo = juntar(letras.entrada.value);
      if (codigo.length !== 6) { letras.decir('El código lleva seis letras o números.'); return; }
      if (!mio.falta()) void this.ocupar(boton, 'Entrando…', () => this.entrar(codigo, mio.entrada.value), (texto) => (texto === AVISOS.nombre ? mio : letras).decir(texto));
    });
    $('detalle').replaceChildren(el('div', {}, el('h2', { textContent: 'Unirse con un código' }), el('p', { className: 'donde', textContent: 'Te lo da quien creó la partida.' })), forma);
  }
  /** Mientras responde la sala, el botón lo dice y no se puede repetir. */
  private async ocupar(boton: HTMLButtonElement, texto: string, hacer: () => Promise<unknown>, decir: (error: string) => void): Promise<void> {
    if (boton.getAttribute('aria-disabled') === 'true') return;
    const antes = boton.textContent; boton.setAttribute('aria-disabled', 'true'); boton.textContent = texto;
    try { await hacer(); } catch (error) { console.warn(error); decir((error as { por?: string }).por ? (error as Error).message : AVISOS.red); }
    boton.removeAttribute('aria-disabled'); boton.textContent = antes;
  }
  private async entrar(codigo: string, comoMeLlamo: string): Promise<void> {
    const nombre = miNombre(limpiarNombre(comoMeLlamo)), c = await entrarASala({ codigo, nombre }); if ($('panel').hidden) { c.salir(); return; } // ya se fue a otra pantalla
    if (c.vista!.empezada) { this.s.jugarSala(c); return; }
    this.sala = c; this.s.ir('sala');
  }
  private continuar(p: Partida, boton: HTMLButtonElement): Promise<void> { return p.sala ? this.ocupar(boton, 'Buscando la sala…', () => this.s.jugar(p), (texto) => { $('error').textContent = texto; }) : this.s.jugar(p); }
  private preguntar(p: Partida): void {
    const d = $<HTMLDialogElement>('borrar'); $('b-titulo').textContent = `¿Borrar «${p.nombre}»?`; $('b-texto').textContent = p.sala ? `Se quita de este equipo. El resto del grupo la conserva, y puedes volver con el código ${separar(p.sala.codigo)} y tu mismo nombre.` : 'Se pierde todo lo avanzado, y nadie del grupo podrá continuarla.'; d.returnValue = ''; d.showModal();
    d.onclose = () => { if (d.returnValue !== 'si') return; borrarPartida(p.id); this.elegida = leerPartidas()[0]?.id ?? 'nueva'; this.pintar(); document.querySelector<HTMLElement>('.fila[aria-current]')?.focus(); };
  }

  // ---------- el grupo ----------
  private cambiar(h: Heroe): void {
    if (this.sala) { const v = this.sala.vista!; this.sala.elegir(v.jugadores.find((j) => j.id === v.yo)?.heroe === h ? null : h); return; }
    const { heroes } = this.borrador; this.borrador.heroes = heroes.includes(h) ? heroes.filter((x) => x !== h) : [...heroes, h];
    guardarBorrador(this.borrador); this.pintarGrupo();
  }
  private pintarGrupo(): void {
    const { nombre, heroes } = this.borrador; $('g-nombre').textContent = nombre; this.s.elegir(heroes);
    this.pintarPuestos((h) => (heroes.includes(h) ? { clase: 'mio', quien: 'Elegido', accion: 'Dejar' } : { quien: 'Libre', accion: 'Elegir' }));
    $('empezar').hidden = false; $('falta').textContent = !heroes.length ? 'Elige a los héroes del grupo.' : heroes.length < MINIMO ? 'Hacen falta dos héroes. Elige otro.' : ''; $<HTMLButtonElement>('empezar').disabled = heroes.length < MINIMO;
  }
  /** `mio` es de quien juega aquí; `ajeno`, de otra persona de la sala. Sin `accion` no se puede elegir. */
  private pintarPuestos(de: (h: Heroe) => { clase?: 'mio' | 'ajeno'; quien: string; accion: string }): void {
    for (const caja of $('puestos').children as HTMLCollectionOf<HTMLElement>) {
      const h = caja.dataset.heroe as Heroe, { clase, quien, accion } = de(h), boton = caja.querySelector('button')!; caja.classList.toggle('mio', clase === 'mio'); caja.classList.toggle('ajeno', clase === 'ajeno'); caja.querySelector('.quien')!.textContent = quien;
      boton.hidden = !accion; boton.textContent = accion; boton.setAttribute('aria-label', `${accion}: ${NOMBRE[h]}`); $('sombra').style.setProperty(`--a${HEROES.indexOf(h)}`, clase ? '0' : '1');
    }
  }

  // ---------- la sala en línea ----------
  private async abrirSala(): Promise<void> {
    const e = salaAbierta();
    if (!this.sala) try { // se recargó la página, o se vuelve de probar la voz
      const c = await entrarASala(e!); if ($('grupo').hidden) { c.cerrar(); return; } this.sala = c;
    } catch (error) { console.warn(error); this.volver((error as { por?: string }).por ? (error as Error).message : AVISOS.red); return; }
    const c = this.sala; c.alCambiar = () => this.pintarSala(c); c.alTerminar = (por) => { this.sala = null; this.volver(AVISOS[por]); }; this.pintarSala(c);
  }
  /** Regresa a las partidas y dice por qué. */
  private volver(aviso: string): void { this.s.ir('partidas'); $('detalle').append(el('p', { className: 'error', role: 'alert', textContent: aviso })); }
  private pintarSala(c: Conexion): void {
    const v = c.vista; if (!v) return;
    if (v.empezada) { this.sala = null; this.s.jugarSala(c); return; }
    $('g-nombre').textContent = v.nombre; $('s-letras').textContent = separar(v.codigo); this.s.elegir(v.jugadores.flatMap((j) => j.heroe ?? []));
    $('s-gente').replaceChildren(...v.jugadores.map((j) => { const li = el('li', { className: j.esta ? '' : 'lejos' }, el('b', { textContent: j.nombre + (j.id === v.yo ? ' (tú)' : '') }), el('span', { textContent: !j.esta ? 'Sin conexión' : j.heroe ? NOMBRE[j.heroe] : 'Eligiendo…' })); return li; }));
    this.pintarPuestos((h) => { const j = v.jugadores.find((x) => x.heroe === h); return !c.viva ? { clase: j && (j.id === v.yo ? 'mio' : 'ajeno'), quien: j?.nombre ?? 'Libre', accion: '' } : !j ? { quien: 'Libre', accion: 'Elegir' } : j.id === v.yo ? { clase: 'mio', quien: 'Tu héroe', accion: 'Dejar' } : { clase: 'ajeno', quien: j.nombre, accion: j.esta ? '' : 'Elegir' }; });
    const yo = v.jugadores.find((j) => j.id === v.yo), manda = v.jugadores.find((j) => j.id === v.manda), que = falta(v.jugadores), mando = v.manda === v.yo, eligen = v.jugadores.filter((j) => j.esta && !j.heroe && j.id !== v.yo).map((j) => j.nombre);
    $('empezar').hidden = !mando; $<HTMLButtonElement>('empezar').disabled = !c.viva || que !== null;
    $('falta').textContent = !c.viva ? 'Se cortó la conexión. Volviendo a entrar…' : !yo?.heroe ? 'Elige a tu héroe.' : que === 'gente' ? 'Falta alguien más. Pásale el código.' : eligen.length ? `Falta que elija ${eligen.join(' y ')}.` : mando ? 'Ya están todos listos.' : `${manda?.nombre ?? 'Quien creó la sala'} da la salida.`;
  }
  private async copiar(): Promise<void> {
    const aviso = $('s-copiado'); clearTimeout(this.reloj); aviso.textContent = '';
    let texto = 'Copiado'; try { await navigator.clipboard.writeText($('s-letras').textContent!); } catch { texto = 'No se pudo copiar'; }
    requestAnimationFrame(() => { aviso.textContent = texto; }); this.reloj = setTimeout(() => { aviso.textContent = ''; }, 2500);
  }
  private empezar(): void {
    let p: Partida;
    try { p = crearPartida(this.borrador); } catch (error) { console.error(error); $('falta').textContent = 'No se pudo guardar la partida. Revisa que el navegador permita guardar datos de este sitio.'; return; }
    guardarBorrador(null); void this.s.jugar(p);
  }
  /** Pone cada nombre y cada luz sobre su héroe, y los sigue mientras la vista se mece. */
  private alumbrar = (): void => {
    const cajas = $('puestos').children as HTMLCollectionOf<HTMLElement>, sombra = $('sombra').style;
    HEROES.forEach((h, i) => {
      const { x, y, alto } = this.s.silueta(h); cajas[i].style.setProperty('--px', `${x.toFixed(1)}px`); cajas[i].style.setProperty('--alto', `${alto.toFixed(0)}px`);
      sombra.setProperty(`--p${i}`, `${x.toFixed(1)}px ${y.toFixed(1)}px`); sombra.setProperty(`--r${i}`, `${(alto * 0.42).toFixed(1)}px ${(alto * 0.85).toFixed(1)}px`);
    });
    this.cuadro = requestAnimationFrame(this.alumbrar);
  };
}
