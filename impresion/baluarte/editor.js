const buscar = (s) => document.querySelector(s);
const todos = (s) => Array.from(document.querySelectorAll(s));
const editar = buscar('#edicion');
const campos = todos('[data-campo]');
const clonar = (x) => structuredClone(x);
const inicial = () => comprobarMazo(recursos.origen);
const primera = (mazo) =>
  Math.max(
    0,
    mazo.cartas.findIndex((c) => c.nombre === 'Fila de bronce'),
  );
const estado = { mazo: inicial(), pos: primera(recursos.origen), guia: false };
const actual = () => estado.mazo.cartas[estado.pos];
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
const clave = location.pathname;
function abrirBase() {
  return new Promise((ok, no) => {
    const op = indexedDB.open('MistBlood-cartas-baluarte', 1);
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
const guiaCompleta = (f) =>
  f.nombre.trim() &&
  f.superior.tipo === 'conjuro' &&
  f.superior.niveles.every((n) => n.verso.trim()) &&
  guiaDeLectura(f);
function item(b, ficha, i) {
  const { lista } = validar(ficha);
  b.querySelector('b').textContent = ficha.iniciativa ?? '–';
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
  datos.forEach((f, i) => {
    const b = document.createElement('button');
    b.innerHTML = '<b></b><span></span>';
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
  buscar('#quitar').disabled = datos.length < 2;
  buscar('#deshacer').hidden = !anterior;
  const sel = nav.children[estado.pos];
  const r = sel.getBoundingClientRect(),
    s = nav.getBoundingClientRect();
  if (r.bottom > s.bottom) nav.scrollTop += r.bottom - s.bottom;
  if (r.top < s.top) nav.scrollTop += r.top - s.top;
  if (r.left < s.left) nav.scrollLeft += r.left - s.left;
  if (r.right > s.right) nav.scrollLeft += r.right - s.right;
}
function cargarCampos() {
  for (const e of campos) {
    const valor = e.dataset.campo.split('.').reduce((o, k) => o?.[k], actual());
    if (e.type === 'checkbox') e.checked = !!valor;
    else e.value = valor ?? '';
  }
}
// Pasar de un formato a otro conserva lo escrito en los apartados ocultos.
function secciones() {
  const s = actual().superior,
    magia = s.tipo === 'conjuro';
  if (!magia) estado.guia = false;
  buscar('#magia').hidden = !magia;
  buscar('#fisica').hidden = magia;
  buscar('#recitar').hidden = !estado.guia;
  buscar('#anverso').hidden = estado.guia;
  buscar('.modos').hidden = !magia;
  buscar('#frente').setAttribute('aria-pressed', String(!estado.guia));
  buscar('#versos').setAttribute('aria-pressed', String(estado.guia));
  buscar('#ilustracion').hidden = estado.guia;
  buscar('#sinArte').hidden = estado.guia || !actual().ilustracion;
  buscar('#tamano').hidden = !estado.guia && !!actual().ilustracion;
  buscar('#referencia').textContent = s.referencia || '';
  buscar('#referencia').hidden = !magia || !s.referencia;
}
let ultimaVista = '';
function dibujar() {
  const f = actual(),
    guia = estado.guia,
    figura = buscar('#figura');
  const plantilla = guia ? guiaDeLectura(f) : carta(f, 'ed');
  const svg = guia ? plantilla : plantilla.svg;
  const errores = guia ? (svg ? [] : ['versos o pronunciación']) : plantilla.fallos;
  const faltas = guia
    ? [
        ...(!f.nombre.trim() ? ['nombre'] : []),
        ...(!f.superior.niveles.every((n) => n.verso.trim()) ? ['versos'] : []),
      ]
    : pendientes(f);
  const listo = !errores.length && !faltas.length;
  if (f.superior.tipo === 'conjuro')
    buscar('#referencia').hidden =
      !f.superior.referencia || f.superior.niveles.every((n) => n.valor !== null && n.verso.trim());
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
  item(buscar('#lista').children[estado.pos], f, estado.pos);
  buscar('#leyenda').hidden = !buscar('#lista .incompleta');
}
function elegir(i, guia = false) {
  estado.pos = i;
  estado.guia = guia;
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
  const tipo = e.dataset.campo === 'superior.tipo';
  if (tipo && e.value === 'conjuro' && !obj.niveles) Object.assign(obj, superiorVacia());
  if (tipo) ultimaVista = '';
  if (e.type === 'number' && e.value !== '' && (!Number.isInteger(e.valueAsNumber) || !e.validity.valid)) {
    e.value = '';
  }
  obj[fin] =
    e.type === 'checkbox' ? e.checked : e.type === 'number' ? (e.value === '' ? null : e.valueAsNumber) : e.value;
  if (tipo) {
    cargarCampos();
    secciones();
  }
  dibujar();
  cambios();
};
buscar('#versos').onclick = () => {
  elegir(estado.pos, true);
  cambios();
};
buscar('#frente').onclick = () => {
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
  if (estado.mazo.cartas.length < 2) return;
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
    'Mazo-Baluarte.json',
  );
};
buscar('#abrir').onclick = () => buscar('#archivo').click();
buscar('#archivo').onchange = async (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try {
    const datos = comprobarMazo(JSON.parse((await archivo.text()).replace(/^\uFEFF/, '')));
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
const nombreArchivo = () => actual().nombre.replace(/[^a-z0-9áéíóúüñ]+/gi, '-') + (estado.guia ? '-guia' : '');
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
  estado.guia ? guiaCompleta(actual()) : validar(actual()).lista ? carta(actual(), 'p').svg : null;
window.addEventListener('beforeprint', () => {
  if (buscar('#papel').childElementCount) return;
  const svg = vistaParaPapel();
  if (svg) imprimir([svg]);
});
window.addEventListener('afterprint', () => buscar('#papel').replaceChildren());
buscar('#imprimir').onclick = () => {
  const modal = buscar('#opciones'),
    contenedor = buscar('#seleccion');
  const listas = estado.mazo.cartas.filter((f) => validar(f).lista);
  const guias = estado.mazo.cartas.filter(guiaCompleta);
  const faltan = estado.mazo.cartas.length - listas.length;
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
  opcion('Guías de recitación (' + guias.length + ')', guias.length, () => guias.map(guiaDeLectura));
  buscar('#resumen').textContent =
    'Papel carta, escala 100 %. ' +
    (faltan
      ? 'Las cartas por completar se omiten. Quedan ' + faltan + ' pendientes.'
      : 'Las cartas miden 63 × 87,5 mm.');
  modal.showModal();
};
async function iniciar() {
  await Promise.all([
    document.fonts.load('400 50px Fell'),
    ...[400, 500, 700, 800].map((peso) => document.fonts.load(peso + ' 30px Alegreya')),
  ]);
  try {
    almacenamiento = await abrirBase();
    const datos = await local();
    if (datos) {
      estado.mazo = comprobarMazo(datos.mazo);
      estado.pos = Math.max(0, Math.min(datos.pos || 0, estado.mazo.cartas.length - 1));
      estado.guia = !!datos.guia;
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
