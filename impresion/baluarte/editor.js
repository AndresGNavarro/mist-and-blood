const buscar = (s) => document.querySelector(s);
const todos = (s) => Array.from(document.querySelectorAll(s));
const editar = buscar('#edicion');
// El conjuro de abajo usa los mismos campos que el de arriba.
buscar('[data-conjuro="inferior"]').innerHTML = buscar('[data-conjuro="superior"]').innerHTML.replaceAll('superior.', 'inferior.');
const campos = todos('[data-campo]');
for (const lista of todos('[data-campo$="elemento"], [data-campo*=".elementos."]')) {
  const grupos = [document.createElement('optgroup'), document.createElement('optgroup')];
  grupos[0].label = 'Elementos';
  grupos[1].label = 'Combinaciones';
  for (const [clave, e] of Object.entries(elementos)) {
    const opcion = new Option(e.nombre, clave);
    if (e.de) opcion.title = 'Combina ' + e.de;
    grupos[e.de ? 1 : 0].append(opcion);
  }
  lista.append(new Option('Ninguno', ''), ...grupos);
}
const clonar = (x) => structuredClone(x);
const inicial = () => comprobarMazo(recursos.origen);
const primera = (mazo) =>
  Math.max(
    0,
    mazo.cartas.findIndex((c) => c.nombre === 'Fila de bronce'),
  );
// `alDia` dice que la copia ya pasó por los cambios de experiencia: lo que se elija después se respeta.
const estado = { mazo: inicial(), pos: primera(recursos.origen), guia: '', comparar: false, alDia: 1 };
// La Furia ocupa la posición -1: aparece al final de la lista, fuera de la cuenta de cartas.
const enFuria = () => estado.pos === -1;
const actual = () => (enFuria() ? estado.mazo.furia : estado.mazo.cartas[estado.pos]);
const fila = () => buscar('#lista').children[enFuria() ? estado.mazo.cartas.length : estado.pos];
let anterior = null,
  aviso,
  almacenamiento,
  guardado,
  revision = 0;
function notificar(m) {
  const el = buscar('#mensaje');
  clearTimeout(aviso);
  el.hidden = false;
  el.textContent = m;
  aviso = setTimeout(() => (el.hidden = true), 5000);
}
function estadoGuardado(m, alerta = false) {
  const el = buscar('#estado');
  el.textContent = m;
  el.classList.toggle('atencion', alerta);
}
// Los datos de trabajo se guardan separados del HTML y de los archivos del juego.
// El JSON descargable permite moverlos a otra máquina o navegador.
// Una copia del HTML con otro nombre guarda sus cambios aparte.
const clave = location.pathname.endsWith('/' + recursos.pagina)
  ? location.pathname.slice(0, -recursos.pagina.length) + recursos.guardado
  : location.pathname;
function abrirBase() {
  return new Promise((ok, no) => {
    const op = indexedDB.open('MistBlood-cartas-' + heroe.id, 1);
    op.onupgradeneeded = () => op.result.createObjectStore('mazos');
    op.onsuccess = () => ok(op.result);
    op.onerror = () => no(op.error);
    op.onblocked = () => no(Error('Almacenamiento ocupado'));
  });
}
function local(datos) {
  return new Promise((ok, no) => {
    const t = almacenamiento.transaction('mazos', datos ? 'readwrite' : 'readonly');
    const tabla = t.objectStore('mazos');
    const r = datos ? tabla.put(datos, clave) : tabla.get(clave);
    t.oncomplete = () => ok(r.result);
    t.onabort = t.onerror = () => no(t.error);
  });
}
function guardarLocal() {
  clearTimeout(guardado);
  guardado = null;
  if (!almacenamiento) return;
  const n = revision;
  local(estado)
    .then(() => {
      if (n === revision) estadoGuardado('Guardado local');
    })
    .catch(() => estadoGuardado('Sin espacio. Usa Guardar mazo', true));
}
function cambios() {
  revision++;
  if (!almacenamiento) return;
  estadoGuardado('Guardando…');
  clearTimeout(guardado);
  guardado = setTimeout(guardarLocal, 160);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && guardado) guardarLocal();
});
window.addEventListener('pagehide', () => {
  if (guardado) guardarLocal();
});

function validar(ficha) {
  const dibujo = carta(ficha, 'vista', false);
  const faltan = pendientes(ficha);
  return { faltan, errores: dibujo.fallos, lista: !faltan.length && !dibujo.fallos.length };
}
const guiaCompleta = (f, mitad) =>
  f.nombre.trim() && f[mitad]?.niveles && nivelesDe(f[mitad]).every((n) => n.verso.trim()) && guiaDeLectura(f, mitad);
const guiasDe = (f) => mitadesConjuro(f).map((m) => guiaCompleta(f, m)).filter(Boolean);
function item(b, ficha, i) {
  const { lista } = validar(ficha);
  if (ficha.superior) b.querySelector('b').textContent = ficha.iniciativa ?? '–';
  b.querySelector('span').textContent = ficha.nombre || 'Sin nombre';
  b.setAttribute('aria-current', String(i === estado.pos));
  b.classList.toggle('incompleta', !lista);
  b.title = (ficha.nombre || 'Sin nombre') + (lista ? '' : ' · Por completar');
}
function lista() {
  const nav = buscar('#lista'),
    datos = estado.mazo.cartas;
  const x = nav.scrollLeft,
    y = nav.scrollTop;
  nav.replaceChildren();
  const filas = datos.map((f, i) => [f, i]);
  if (estado.mazo.furia) filas.push([estado.mazo.furia, -1]);
  filas.forEach(([f, i]) => {
    const b = document.createElement('button');
    b.innerHTML =
      '<b>' + (i < 0 ? '<svg viewBox="-30 -30 60 60" width="24" height="24">' + sello(0, 0, 27) + '</svg>' : '') + '</b><span></span>';
    item(b, f, i);
    b.onclick = () => {
      elegir(i);
      cambios();
    };
    nav.appendChild(b);
  });
  nav.scrollTop = y;
  nav.scrollLeft = x;
  buscar('#cuenta').textContent = datos.length;
  buscar('#quitar').disabled = datos.length < 2 || enFuria();
  buscar('#duplicar').disabled = enFuria();
  buscar('#deshacer').hidden = !anterior;
  const sel = fila();
  const r = sel.getBoundingClientRect(),
    s = nav.getBoundingClientRect();
  if (r.bottom > s.bottom) nav.scrollTop += r.bottom - s.bottom;
  if (r.top < s.top) nav.scrollTop += r.top - s.top;
  if (r.left < s.left) nav.scrollLeft += r.left - s.left;
  if (r.right > s.right) nav.scrollLeft += r.right - s.right;
}
function cargarCampos() {
  // Los versos usan los mismos campos para las dos mitades: apuntan a la que se está viendo.
  if (estado.guia)
    for (const e of todos('#recitar [data-campo]'))
      e.dataset.campo = e.dataset.campo.replace(/^(superior|inferior)/, estado.guia);
  for (const e of campos) {
    const valor = e.dataset.campo.split('.').reduce((o, k) => o?.[k], actual());
    if (e.type === 'checkbox') e.checked = !!valor;
    else e.value = valor ?? '';
  }
  if (enFuria()) return;
  camposExperiencia();
  for (const caja of todos('[data-area]')) {
    const area = actual()[caja.dataset.area].area;
    caja.open = area.length > 0;
    pintarCasillas(caja);
  }
}
// Un mapa de 19 casillas: la del centro es la propia y las demás se marcan con un clic o con la barra espaciadora.
function pintarCasillas(caja) {
  const { area } = actual()[caja.dataset.area],
    r = 20;
  caja.querySelector('div').innerHTML =
    '<svg viewBox="-90 -82 180 164" role="group" aria-label="Casillas afectadas">' +
    P(hexagono(0, 0, r * 0.92), brass) +
    mark(0, 0, r, night, emblema) +
    casillasPosibles
      .map((k, i) => {
        const marcada = area.includes(k);
        return `<path d="${hexagono(...centro(k, r), r * 0.92)}" fill="${marcada ? '#a3281c' : '#142c37'}" stroke="${marcada ? '#f0b99a' : '#41545e'}" stroke-width="1.5" role="checkbox" tabindex="0" aria-checked="${marcada}" aria-label="Casilla ${i + 1}" data-casilla="${k}"/>`;
      })
      .join('') +
    '</svg>';
}
function marcarCasilla(e) {
  const k = e.target.dataset?.casilla;
  if (!k || (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter')) return;
  e.preventDefault();
  descartarRespaldo();
  const caja = e.target.closest('[data-area]'),
    s = actual()[caja.dataset.area];
  // Se guardan siempre en el mismo orden, sin importar cuál se marcó primero.
  s.area = casillasPosibles.filter((c) => s.area.includes(c) !== (c === k));
  pintarCasillas(caja);
  caja.querySelector(`[data-casilla="${k}"]`).focus();
  dibujar();
  cambios();
}
for (const caja of todos('[data-area]')) {
  caja.addEventListener('click', marcarCasilla);
  caja.addEventListener('keydown', marcarCasilla);
}
// Los puntos solo se piden si la acción da experiencia, y los tres huecos, si da en cada uso.
function camposExperiencia() {
  for (const caja of todos('.experiencia[data-mitad]')) {
    const tipo = actual()[caja.dataset.mitad]?.experiencia.tipo;
    caja.querySelector('.valores').hidden = !tipo;
    caja.nextElementSibling.hidden = tipo !== 'usos';
    caja.querySelectorAll('input').forEach((e, i) => (e.hidden = i > 0 && tipo !== 'usos'));
    // Sin versos no hay resonante.
    caja.querySelector('[value="resonante"]').disabled = actual()[caja.dataset.mitad]?.tipo !== 'conjuro';
  }
}
// La carta de referencia solo se consulta: no entra al mazo ni a lo que se exporta.
function mostrarOriginal(original) {
  const img = buscar('#original img'),
    titulo = original.replaceAll('-', ' ').replace(/^./, (l) => l.toUpperCase()),
    imagen = Object.hasOwn(recursos.referencias, original) ? recursos.referencias[original] : '';
  img.hidden = !imagen;
  if (imagen) img.src = imagen;
  img.alt = 'Carta de referencia: ' + titulo;
  buscar('#original figcaption').textContent = imagen
    ? 'Carta de referencia: ' + titulo
    : 'Este archivo se generó sin la imagen de ' + titulo + '.';
}
// Pasar de un formato a otro conserva lo escrito en los apartados ocultos.
function secciones() {
  buscar('#poder').hidden = !enFuria();
  if (enFuria()) {
    estado.guia = '';
    editar.hidden = false;
    for (const s of ['#original', '#anverso', '#recitar', '.modos', '#ilustracion', '#sinArte', '#referencia']) buscar(s).hidden = true;
    buscar('#tamano').hidden = false;
    return;
  }
  const mitades = mitadesConjuro(actual()),
    magia = mitades.length > 0,
    s = actual()[estado.guia || mitades[0] || 'superior'];
  for (const mitad of ['superior', 'inferior']) {
    const lleva = actual()[mitad].tipo === 'conjuro';
    buscar(`[data-conjuro="${mitad}"]`).hidden = !lleva;
    buscar(`[data-fisica="${mitad}"]`).hidden = lleva;
    document.querySelectorAll(`[data-conjuro="${mitad}"] [data-tercero]`).forEach((e) => (e.hidden = !!actual()[mitad].dosVersos));
  }
  buscar('#recitar').hidden = !estado.guia;
  buscar('#recitar [data-tercero]').hidden = !!s.dosVersos;
  buscar('#anverso').hidden = !!estado.guia;
  // La referencia ocupa el lugar del formulario y sigue abierta al pasar de una carta a otra.
  const { original } = actual(),
    comparar = !!original && estado.comparar && !estado.guia;
  editar.hidden = comparar;
  buscar('#original').hidden = !comparar;
  if (comparar) mostrarOriginal(original);
  buscar('.modos').hidden = !magia && !original;
  buscar('#comparar').hidden = !original;
  buscar('#comparar').setAttribute('aria-pressed', String(comparar));
  buscar('#versos').hidden = !magia;
  buscar('#frente').setAttribute('aria-pressed', String(!estado.guia && !comparar));
  const dos = mitades.length > 1;
  buscar('#versos').textContent = dos ? 'Versos de arriba' : 'Versos';
  buscar('#versos').setAttribute('aria-pressed', String(!!estado.guia && estado.guia === mitades[0]));
  buscar('#versosAbajo').hidden = !dos;
  buscar('#versosAbajo').setAttribute('aria-pressed', String(dos && estado.guia === 'inferior'));
  buscar('#ilustracion').hidden = !!estado.guia;
  buscar('#sinArte').hidden = !!estado.guia || !actual().ilustracion;
  buscar('#tamano').hidden = !estado.guia && !!actual().ilustracion;
  buscar('#referencia').textContent = s.referencia || '';
  buscar('#referencia').hidden = !magia || !s.referencia;
}
let ultimaVista = '';
function dibujar() {
  const f = actual(),
    guia = estado.guia,
    figura = buscar('#figura'),
    conjuro = f[guia || mitadesConjuro(f)[0]];
  const plantilla = guia ? guiaDeLectura(f, guia) : carta(f, 'ed');
  const svg = guia ? plantilla : plantilla.svg;
  const errores = guia ? (svg ? [] : ['versos, pronunciación o significado']) : plantilla.fallos;
  const faltas = guia
    ? [
        ...(!f.nombre.trim() ? ['nombre'] : []),
        ...(!(conjuro && nivelesDe(conjuro)).every((n) => n.verso.trim()) ? ['versos'] : []),
      ]
    : pendientes(f);
  const listo = !errores.length && !faltas.length;
  if (conjuro)
    buscar('#referencia').hidden =
      !conjuro.referencia || nivelesDe(conjuro).every((n) => n.valor !== null && n.verso.trim());
  const aviso = buscar('#validacion');
  if (!errores.length) ultimaVista = svg;
  if (!errores.length || !ultimaVista) {
    figura.innerHTML = ultimaVista || '<p class="noCabe">Acorta el texto para generar la vista previa.</p>';
  }
  aviso.classList.toggle('error', !listo);
  aviso.textContent = errores.length
    ? 'No cabe el contenido de ' +
      errores.join(', ') +
      '. ' +
      (ultimaVista ? 'Se muestra la última versión que cabe.' : 'Acorta el texto.')
    : faltas.length
      ? 'Por completar · ' + faltas.join(', ')
      : guia
        ? 'La guía está lista para exportar.'
        : 'La carta está lista para exportar.';
  buscar('#svg').disabled = buscar('#png').disabled = !listo;
  item(fila(), f, estado.pos);
  buscar('#leyenda').hidden = !buscar('#lista .incompleta');
}
// `guia` es la mitad cuyos versos se ven. `true` viene de copias guardadas cuando solo había un conjuro por carta.
function elegir(i, guia = '') {
  estado.pos = i;
  const mitades = mitadesConjuro(actual());
  estado.guia = guia ? (mitades.includes(guia) ? guia : (mitades[0] ?? '')) : '';
  ultimaVista = '';
  cargarCampos();
  lista();
  secciones();
  dibujar();
}
editar.onsubmit = (e) => e.preventDefault();
editar.oninput = ({ target: e }) => {
  if (!e.dataset.campo) return;
  descartarRespaldo();
  const keys = e.dataset.campo.split('.'),
    fin = keys.pop(),
    f = actual();
  const obj = keys.reduce((o, k) => o[k], f);
  const tipo = fin === 'tipo' && keys.length === 1;
  if (tipo && e.value === 'conjuro' && !obj.niveles) Object.assign(obj, superiorVacia());
  if (tipo) ultimaVista = '';
  if (e.type === 'number' && e.value !== '' && (!Number.isInteger(e.valueAsNumber) || !e.validity.valid)) {
    e.value = '';
  }
  // Los arcos siguientes que compartían elemento cambian con este. Quitarlo solo afecta al arco elegido.
  const elemento = fin === 'elemento';
  if (elemento && e.value && keys.length > 1)
    f[keys[0]].niveles.slice(Number(keys.at(-1)) + 1).forEach((n) => {
      if (n.elemento === obj.elemento) n.elemento = e.value;
    });
  obj[fin] =
    e.type === 'checkbox' ? e.checked : e.type === 'number' ? (e.value === '' ? null : e.valueAsNumber) : e.value;
  if (tipo || elemento) cargarCampos();
  if (e.dataset.campo.endsWith('experiencia.tipo')) camposExperiencia();
  if (tipo || fin === 'dosVersos') secciones();
  dibujar();
  cambios();
};
buscar('#comparar').onclick = () => {
  estado.comparar = true;
  elegir(estado.pos);
  cambios();
};
buscar('#versos').onclick = () => {
  elegir(estado.pos, mitadesConjuro(actual())[0]);
  cambios();
};
buscar('#versosAbajo').onclick = () => {
  elegir(estado.pos, 'inferior');
  cambios();
};
buscar('#frente').onclick = () => {
  estado.comparar = false;
  elegir(estado.pos);
  cambios();
};
function respaldo() {
  anterior = clonar(estado);
}
function descartarRespaldo() {
  anterior = null;
  buscar('#deshacer').hidden = true;
}
function insertar(esCopia) {
  const f = esCopia ? clonar(actual()) : cartaVacia();
  if (esCopia) f.nombre = f.nombre + ' II';
  respaldo();
  estado.comparar = false;
  estado.mazo.cartas.splice(estado.pos + 1, 0, f);
  elegir(estado.pos + 1);
  cambios();
  const nombre = buscar('[data-campo="nombre"]');
  nombre.focus();
  nombre.select();
}
buscar('#nueva').onclick = () => insertar(false);
buscar('#duplicar').onclick = () => insertar(true);
buscar('#quitar').onclick = () => {
  if (estado.mazo.cartas.length < 2 || enFuria()) return;
  respaldo();
  estado.mazo.cartas.splice(estado.pos, 1);
  elegir(Math.min(estado.pos, estado.mazo.cartas.length - 1));
  cambios();
  notificar('Carta retirada. Puedes deshacer esta operación.');
};
buscar('#deshacer').onclick = () => {
  const copia = anterior;
  anterior = null;
  estado.mazo = copia.mazo;
  elegir(copia.pos, copia.guia);
  cambios();
};
function confirmar(titulo, detalle, b) {
  const d = buscar('#confirmar');
  buscar('#pregunta').textContent = titulo;
  buscar('#detalle').textContent = detalle;
  buscar('#aceptar').textContent = b;
  d.returnValue = '';
  return new Promise((resolve) => {
    d.onclose = () => resolve(d.returnValue === 'si');
    d.showModal();
  });
}
async function reemplazar(mazo, inicio) {
  const ok = await confirmar(
    inicio ? 'Recuperar el mazo inicial' : 'Abrir otro mazo',
    'La copia local se sustituirá por ' +
      mazo.cartas.length +
      ' cartas. Guarda primero los cambios que quieras conservar.',
    'Continuar',
  );
  if (!ok) return;
  respaldo();
  estado.mazo = mazo;
  elegir(inicio ? primera(mazo) : 0);
  cambios();
  notificar('Mazo cargado.');
}
buscar('#originales').onclick = () => reemplazar(inicial(), true);
function descargar(b, nombre) {
  const enlace = document.createElement('a'),
    url = URL.createObjectURL(b);
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
buscar('#guardar').onclick = () => {
  descargar(
    new Blob([JSON.stringify(estado.mazo, null, 2)], { type: 'application/json;charset=utf-8' }),
    recursos.archivo,
  );
};
buscar('#abrir').onclick = () => buscar('#archivo').click();
buscar('#archivo').onchange = async (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try {
    const datos = comprobarMazo(completarSignificados(JSON.parse((await archivo.text()).replace(/^\uFEFF/, ''))));
    for (const url of new Set(datos.cartas.map((c) => c.ilustracion).filter(Boolean))) await imagenValida(url);
    await reemplazar(datos, false);
  } catch (error) {
    notificar(
      error instanceof SyntaxError ? 'No se pudo leer el JSON. El mazo actual sigue intacto.' : error.message,
    );
  }
};
async function imagenValida(src) {
  const i = new Image();
  i.src = src;
  try {
    await i.decode();
    return i;
  } catch {
    throw Error('No se puede leer la ilustración. Prueba con una imagen PNG, JPG o WebP.');
  }
}
buscar('#ilustracion').onclick = () => buscar('#imagen').click();
buscar('#imagen').onchange = async (e) => {
  const archivo = e.target.files[0],
    destino = actual();
  e.target.value = '';
  if (!archivo) return;
  try {
    const url = await new Promise((ok, no) => {
      const lector = new FileReader();
      lector.onload = () => ok(lector.result);
      lector.onerror = () => no(Error('No se pudo abrir la imagen.'));
      lector.readAsDataURL(archivo);
    });
    if (!esImagen(url)) throw Error('Selecciona una imagen PNG, JPG o WebP.');
    await imagenValida(url);
    descartarRespaldo();
    destino.ilustracion = url;
    secciones();
    dibujar();
    cambios();
  } catch (error) {
    notificar(error.message);
  }
};
buscar('#sinArte').onclick = () => {
  descartarRespaldo();
  delete actual().ilustracion;
  secciones();
  dibujar();
  cambios();
};

function svgActual(pixeles) {
  const svg = buscar('#figura svg').cloneNode(true);
  svg.removeAttribute('class');
  svg.setAttribute('width', pixeles ? '1260' : '63mm');
  svg.setAttribute('height', pixeles ? '1750' : '87.5mm');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = buscar('#fuentes').textContent;
  svg.prepend(style);
  return new XMLSerializer().serializeToString(svg);
}
const nombreArchivo = () => actual().nombre.replace(/[^a-z0-9áéíóúüñ]+/gi, '-') + (estado.guia ? '-guia' + (mitadesConjuro(actual()).length > 1 ? '-' + estado.guia : '') : '');
buscar('#svg').onclick = () => {
  descargar(new Blob([svgActual(false)], { type: 'image/svg+xml;charset=utf-8' }), nombreArchivo() + '.svg');
};
buscar('#png').onclick = async () => {
  const nombre = nombreArchivo();
  const url = URL.createObjectURL(new Blob([svgActual(true)], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await imagenValida(url);
    const lienzo = document.createElement('canvas');
    lienzo.width = 1260;
    lienzo.height = 1750;
    lienzo.getContext('2d').drawImage(img, 0, 0);
    const resultado = await new Promise((ok) => lienzo.toBlob(ok, 'image/png'));
    if (!resultado) throw Error();
    descargar(resultado, nombre + '.png');
  } catch {
    notificar('No se pudo generar el PNG. Puedes guardar la carta en SVG.');
  } finally {
    URL.revokeObjectURL(url);
  }
};

function imprimir(contenido) {
  if (!contenido.length) return;
  const papel = buscar('#papel');
  papel.replaceChildren();
  for (let i = 0; i < contenido.length; i += 9) {
    const hoja = document.createElement('div');
    hoja.className = 'hoja';
    hoja.innerHTML = contenido.slice(i, i + 9).join('');
    papel.appendChild(hoja);
  }
}
// Cada copia lleva sus propios identificadores de gradiente, incluso en una página con nueve cartas.
const vistaParaPapel = () =>
  estado.guia ? guiaCompleta(actual(), estado.guia) : validar(actual()).lista ? carta(actual(), 'p').svg : null;
window.addEventListener('beforeprint', () => {
  if (buscar('#papel').childElementCount) return;
  const svg = vistaParaPapel();
  if (svg) imprimir([svg]);
});
window.addEventListener('afterprint', () => buscar('#papel').replaceChildren());
buscar('#imprimir').onclick = () => {
  const modal = buscar('#opciones'),
    contenedor = buscar('#seleccion');
  const todas = [...estado.mazo.cartas, ...(estado.mazo.furia ? [estado.mazo.furia] : [])];
  const listas = todas.filter((f) => validar(f).lista);
  const guias = estado.mazo.cartas.flatMap(guiasDe);
  const faltan = todas.length - listas.length;
  contenedor.replaceChildren();
  function opcion(etiqueta, habilitada, contenido) {
    const boton = document.createElement('button');
    boton.className = 'borde';
    boton.textContent = etiqueta;
    boton.disabled = !habilitada;
    boton.onclick = () => {
      modal.close();
      imprimir(contenido());
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    };
    contenedor.appendChild(boton);
  }
  opcion(estado.guia ? 'Esta guía' : 'Esta carta', !buscar('#svg').disabled, () => [vistaParaPapel()]);
  opcion('Cartas listas (' + listas.length + ')', listas.length, () => listas.map((f, i) => carta(f, 'p' + i).svg));
  opcion('Guías de recitación (' + guias.length + ')', guias.length, () => guias);
  buscar('#resumen').textContent =
    'Papel carta, escala 100 %. ' +
    (faltan
      ? 'Las cartas por completar se omiten. Quedan ' + faltan + ' pendientes.'
      : 'Las cartas miden 63 × 87,5 mm.');
  modal.showModal();
};
// Las copias guardadas antes de que existiera la experiencia toman la del mazo inicial, carta por carta.
// Lo demás que haya escrito la persona se conserva.
// Las cartas que cambiaron de nombre en el mazo inicial se reconocen por el anterior.
function renombrar(mazo) {
  const nombres = recursos.anteriores?.nombres ?? {},
    { cartas, furia } = recursos.origen;
  for (const c of mazo?.cartas ?? []) {
    const nuevo = nombres[c?.nombre];
    if (cartas.some((o) => o.nombre === nuevo) && !mazo.cartas.some((o) => o?.nombre === nuevo)) c.nombre = nuevo;
  }
  if (furia && mazo?.furia && nombres[mazo.furia.habilidad] === furia.habilidad) mazo.furia.habilidad = furia.habilidad;
  return mazo;
}
function completarExperiencia(mazo) {
  for (const c of mazo?.cartas ?? []) {
    const origen = recursos.origen.cartas.find((o) => o.nombre === c?.nombre);
    if (origen) acomodarMitades(c, origen);
    if (origen?.original && c.original === undefined) c.original = origen.original;
    for (const mitad of ['superior', 'inferior'])
      if (c?.[mitad] && !c[mitad].experiencia && origen?.[mitad].experiencia)
        c[mitad].experiencia = clonar(origen[mitad].experiencia);
      else {
        // Los elementos de cada uso llegaron después que los puntos.
        const e = c?.[mitad]?.experiencia,
          o = origen?.[mitad].experiencia;
        if (e && !e.elementos && o?.elementos && e.tipo === o.tipo && String(e.valores) === String(o.valores))
          e.elementos = clonar(o.elementos);
      }
  }
  return mazo;
}
// Una copia guardada recibe los textos nuevos solo si conserva los de una versión anterior del mazo inicial.
// En una acción física, lo que quede escrito del conjuro está oculto y no cuenta.
const firma = (s) => {
  const { comun } = s.tipo === 'accion' ? {} : s,
    niveles = s.tipo === 'accion' ? [] : nivelesDe(s);
  return JSON.stringify([s.titulo || '', s.texto || '', s.nota || '', comun || '', niveles.map((n) => [n.valor, n.texto || ''])]);
};
// En algunas cartas el conjuro pasó de la mitad superior a la inferior, como en la carta de referencia.
function acomodarMitades(c, base) {
  if (base.superior.tipo === 'conjuro' || base.inferior.tipo !== 'conjuro' || c.superior?.tipo !== 'conjuro' || !c.inferior || c.inferior.tipo !== undefined) return;
  const { icono, ...fisica } = c.inferior;
  c.inferior = { ...c.superior, icono: icono ?? 'ninguno', titulo: '', texto: '' };
  c.superior = { ...fisica, tipo: 'accion', nota: '' };
}
// Una carta a la que se le cambió el nombre se reconoce por su referencia, si no es una copia de otra.
const cartaInicial = (c, mazo) =>
  recursos.origen.cartas.find((o) => o.nombre === c?.nombre) ??
  recursos.origen.cartas.find((o) => o.original && o.original === c?.original && !mazo.cartas.some((x) => x?.nombre === o.nombre));
// Los conjuros que daban experiencia en cualquier verso y ahora la piden desde el resonante, si nadie cambió la cantidad.
function actualizarExperiencia(mazo) {
  for (const c of mazo?.cartas ?? [])
    for (const mitad of ['superior', 'inferior']) {
      const nueva = cartaInicial(c, mazo)?.[mitad].experiencia,
        e = c?.[mitad]?.tipo === 'conjuro' ? c[mitad].experiencia : null;
      if (nueva?.tipo === 'resonante' && e?.tipo === 'fija' && String(e.valores) === String(nueva.valores)) e.tipo = 'resonante';
    }
  return mazo;
}
function actualizarTextos(mazo) {
  // El rasgo del héroe llegó después que la Furia.
  if (mazo?.furia && mazo.furia.rasgo === undefined && recursos.origen.furia?.rasgo) mazo.furia.rasgo = recursos.origen.furia.rasgo;
  if (mazo?.furia && recursos.origen.furia && recursos.anteriores?.Furia?.texto.includes(mazo.furia.texto)) {
    mazo.furia.texto = recursos.origen.furia.texto;
    if (mazo.furia.elemento === recursos.anteriores.Furia.elemento) mazo.furia.elemento = recursos.origen.furia.elemento;
  }
  // Hubo una versión con las cartas en latín: la Furia vuelve al español, campo por campo.
  for (const k of ['nombre', 'regla', 'rasgo'])
    if (mazo?.furia && recursos.origen.furia && recursos.anteriores?.Furia?.[k]?.includes(mazo.furia[k])) mazo.furia[k] = recursos.origen.furia[k];
  for (const c of mazo?.cartas ?? []) {
    const base = cartaInicial(c, mazo);
    if (!base) continue;
    acomodarMitades(c, base);
    for (const mitad of ['superior', 'inferior']) {
      const nueva = base[mitad],
        s = c[mitad];
      if (!s) continue;
      // Un verso del mazo inicial que cambió se actualiza, aunque los textos sean propios; uno propio se conserva.
      if (nueva.tipo === 'conjuro' && s.tipo === 'conjuro')
        nueva.niveles.forEach((n, i) => {
          const mia = s.niveles?.[i];
          if (recursos.anteriores?.versos?.includes(mia?.verso)) Object.assign(mia, { verso: n.verso, lectura: n.lectura, significado: n.significado });
        });
      const vigente = firma(s) === firma(nueva),
        viejas = (recursos.anteriores?.[base.nombre]?.[mitad] ?? []).map((v) => JSON.stringify(v));
      if (!vigente && !viejas.includes(firma(s))) continue;
      if (s.persistente === undefined && nueva.persistente) s.persistente = true;
      if (s.icono && s.icono === recursos.anteriores?.iconos?.[c.nombre]) s.icono = nueva.icono;
      // Si los textos ya son los vigentes, solo falta agregar las casillas a las copias que no las tenían.
      if (vigente && s.area !== undefined) continue;
      // La acción física que ahora es un conjuro se sustituye completa.
      if (nueva.tipo === 'conjuro' && s.tipo !== 'conjuro') {
        c[mitad] = clonar(nueva);
        continue;
      }
      // Y al revés: un conjuro que ahora es una acción física. Sus versos quedan ocultos, por si se quiere volver.
      if (nueva.tipo === 'accion' && s.tipo === 'conjuro') {
        const { experiencia, olvida, area } = s;
        c[mitad] = { ...s, ...clonar(nueva), ...(experiencia && { experiencia }), ...(olvida !== undefined && { olvida }), ...(area && { area }) };
        continue;
      }
      for (const k of ['titulo', 'texto', 'nota', 'comun', 'objetivo', 'dosVersos', 'olvida', 'area'])
        if (nueva[k] !== undefined) s[k] = clonar(nueva[k]);
      nueva.niveles?.forEach((n, i) => {
        Object.assign(s.niveles[i], { valor: n.valor, texto: n.texto });
      });
    }
  }
  return mazo;
}
// Los mazos guardados antes de que existiera el significado lo toman del mazo inicial, verso por verso.
// Un verso propio se queda sin él hasta que la persona lo escriba.
function completarSignificados(mazo) {
  const niveles = (m) => (m?.cartas ?? []).flatMap((c) => [...(c?.superior?.niveles ?? []), ...(c?.inferior?.niveles ?? [])]);
  const conocidos = new Map(niveles(recursos.origen).map((n) => [n.verso, n.significado]));
  for (const n of niveles(mazo)) if (n && n.significado === undefined && n.verso) n.significado = conocidos.get(n.verso) ?? '';
  return mazo;
}
async function iniciar() {
  await Promise.all([
    document.fonts.load('400 50px Fell'),
    ...[400, 500, 700, 800].map((peso) => document.fonts.load(peso + ' 30px Alegreya')),
  ]);
  try {
    almacenamiento = await abrirBase();
    const datos = await local();
    if (datos) {
      if (!datos.alDia) actualizarExperiencia(datos.mazo);
      estado.mazo = comprobarMazo(completarSignificados(actualizarTextos(completarExperiencia(renombrar(datos.mazo)))));
      estado.pos =
        datos.pos === -1 && estado.mazo.furia
          ? -1
          : Math.max(0, Math.min(datos.pos || 0, estado.mazo.cartas.length - 1));
      estado.guia = datos.guia;
      estado.comparar = !!datos.comparar;
    }
    estadoGuardado('Guardado local');
  } catch {
    almacenamiento = null;
    estadoGuardado('Usa Guardar mazo', true);
    notificar('El navegador no ofrece guardado local. Usa Guardar mazo para conservar tus cambios.');
  }
  elegir(estado.pos, estado.guia);
  buscar('#taller').inert = false;
  document.body.dataset.lista = 'si';
}
buscar('#taller').inert = true;
iniciar().catch((e) => {
  console.error(e);
  notificar('No se pudo iniciar el editor. Vuelve a abrir el archivo HTML.');
});
