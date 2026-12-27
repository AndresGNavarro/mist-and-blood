import '@fontsource/im-fell-double-pica/latin-400.css';
import hechizos from './datos/hechizos.json';
import palabras from './datos/palabras.json';
import reglas from './datos/reglas.json';
import { Escena } from './escena/escena.ts';
import { aciertos, aCsv, guardarIntentos, leerIntentos } from './registro.ts';
import { simbolo, type Marca } from './simbolo.ts';
import { resolver, tirarD20, type Calificacion, type Forma, type Raiz, leerDado } from './reglas/combate.ts';
import { diagnosticar, leerArchivo, preparar } from './voz/audio.ts';
import type { IdPalabra, SilabaCalificada } from './voz/calificar.ts';
import { Juez } from './voz/juez.ts';
import { listarMicrofonos, Microfono } from './voz/microfono.ts';
import { FRECUENCIA, type Dispositivo } from './voz/constantes.ts';

const NOMBRES: Record<Calificacion, string> = { debil: 'Débil', normal: 'Normal', potente: 'Potente' };
const ARCOS: Record<Calificacion, number> = { debil: 1, normal: 2, potente: 3 };
const ENCUADRE: Record<string, string> = { ballestera: '50% 7%', velada: '50% 6%', cronista: '50% 5%' };
const DURACION_MAXIMA = 6000;
const TOQUE_CORTO = 300;
const CLAVE_MICRO = 'lengua-arcana:microfono';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const boton = $<HTMLButtonElement>('recitar');
const archivo = $<HTMLInputElement>('archivo');
const quien = $<HTMLInputElement>('quien');
const micro = $<HTMLSelectElement>('micro');

let hechizo = hechizos[0];
let intentos = leerIntentos();
let estado: 'cargando' | 'listo' | 'abriendo' | 'grabando' | 'pensando' = 'cargando';
let ultimoAudio: Float32Array | null = null;
let limite = 0;

const escena = new Escena($<HTMLCanvasElement>('escena'), 'arte/ciudad.webp');
const microfono = new Microfono();
const juez = new Juez((valor) => { $<HTMLProgressElement>('carga').value = valor; });

const partes = () => [hechizo.raiz, hechizo.forma] as [Raiz, Forma];
const tirada = (dado: number) => { const t = leerDado(dado); return t.falla ? 'falla' : t.critico ? 'crítico, daño doble' : `suma +${t.bono}`; };
const lectura = () => partes().map((p) => palabras[p as IdPalabra].lectura).join(' ');

function avisar(texto: string, error = false): void {
  $('aviso').textContent = texto;
  $('aviso').classList.toggle('error', error);
  if (error) $('anuncio').textContent = texto;
}

function cambiar(nuevo: typeof estado, texto: string): void {
  estado = nuevo;
  boton.textContent = texto;
  boton.disabled = nuevo === 'cargando' || nuevo === 'pensando';
  boton.classList.toggle('grabando', nuevo === 'grabando');
  archivo.disabled = micro.disabled = nuevo !== 'listo';
}
const alistar = () => cambiar('listo', microfono.abierto ? 'Mantén para recitar' : 'Activar micrófono');

function pintarConjuro(calificadas?: SilabaCalificada[]): void {
  let i = 0;
  $('conjuro').replaceChildren(...partes().flatMap((p, n) => {
    const palabra = Object.assign(document.createElement('span'), { className: 'palabra' });
    palabra.append(...palabras[p as IdPalabra].silabas.map((s) => {
      const puntaje = calificadas?.[i++].puntaje;
      const silaba = Object.assign(document.createElement('span'), { className: 'silaba', textContent: s.texto });
      if (puntaje !== undefined && puntaje >= reglas.umbrales.potente) silaba.classList.add('clara');
      if (puntaje !== undefined && puntaje < reglas.umbrales.silaba) silaba.classList.add('fallida');
      return silaba;
    }));
    return n ? [' ', palabra] : [palabra];
  }));
  $('lectura').textContent = `Se lee «${lectura()}». ${hechizo.nombre}, alcance ${hechizo.alcance}`;
}

function elegir(id: string): void {
  hechizo = hechizos.find((h) => h.id === id)!;
  $('resultado').hidden = true;
  escena.encender(0);
  pintarConjuro();
  if (estado === 'listo') avisar('');
}

$('hechizos').append(...hechizos.map((h) => {
  const tarjeta = Object.assign(document.createElement('label'), { className: 'hechizo' });
  tarjeta.style.setProperty('--arte', `url("${new URL(`arte/${h.arte}.webp`, document.baseURI).href}")`);
  tarjeta.style.setProperty('--encuadre', ENCUADRE[h.arte]);
  const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'hechizo', value: h.id, checked: h === hechizo });
  radio.addEventListener('change', () => elegir(h.id));
  const significado = `${palabras[h.raiz as IdPalabra].significado}, ${palabras[h.forma as IdPalabra].significado}`;
  tarjeta.innerHTML = simbolo(h.arte as Marca);
  tarjeta.append(radio, Object.assign(document.createElement('strong'), { textContent: h.nombre }), Object.assign(document.createElement('span'), { textContent: significado }));
  return tarjeta;
}));

function explicarSilencio(audio: Float32Array): string {
  const causa = diagnosticar(audio);
  if (causa === 'sin-datos') return 'El navegador no entregó sonido. Recarga la página y vuelve a activar el micrófono.';
  if (causa === 'muda') return `«${microfono.nombre}» está abierto, pero no envía sonido. Revisa si está silenciado con su propio botón o elige otro micrófono.`;
  return 'Tu voz llega muy baja. Acércate al micrófono o sube su volumen en Windows y repite. No cuenta como intento.';
}

async function juzgar(original: Float32Array, desdeArchivo = false): Promise<void> {
  cambiar('pensando', 'Escuchando');
  const audio = preparar(original);
  if (!audio) {
    alistar();
    return avisar(desdeArchivo ? 'En esa grabación no se oye una voz. Prueba con otra.' : explicarSilencio(original), true);
  }
  try {
    const actual = hechizo;
    const { resultado, ms } = await juez.calificar(audio, [actual.raiz, actual.forma] as IdPalabra[]);
    if (!resultado.oido) {
      alistar();
      return avisar('Solo se oyó ruido. Repite el hechizo, no cuenta como intento.', true);
    }
    if (actual !== hechizo) return alistar(); // cambió de hechizo mientras se calificaba
    ultimoAudio = audio;
    const dado = tirarD20(), ataca = actual.forma !== 'oma';
    const r = resolver(actual.raiz as Raiz, actual.forma as Forma, resultado.puntaje, dado, Math.min(...resultado.silabas.map((s) => s.puntaje)));
    pintarConjuro(resultado.silabas);
    avisar('');
    escena.encender(ARCOS[r.calificacion]);
    if (ataca) await escena.tirar(dado);
    alistar();
    if (actual !== hechizo) return;

    $('resultado').dataset.nivel = r.calificacion;
    $('calificacion').textContent = NOMBRES[r.calificacion];
    $('puntaje').textContent = `${resultado.puntaje} de 100`;
    $('efecto').textContent = r.descripcion;
    $('tirada').textContent = ataca ? `El d20 sacó ${dado}: ${tirada(dado)}${actual.forma === 'vanu' ? '. En combate se tira uno por enemigo' : ''}` : 'Un escudo no necesita dado';
    $('oido').textContent = `El juego oyó: ${resultado.escuchado.join(' ')}`;
    for (const r of document.querySelectorAll<HTMLInputElement>('[name=intencion]')) r.checked = false;
    $('resultado').hidden = false;
    $('anuncio').textContent = `${NOMBRES[r.calificacion]}, ${resultado.puntaje} de 100. ${ataca ? `El d20 sacó ${dado}: ${tirada(dado)}. ` : ''}${r.descripcion}.`;
    intentos.push({
      fecha: new Date().toISOString(), quien: quien.value.trim(), hechizo: actual.id, puntaje: resultado.puntaje,
      calificacion: r.calificacion, escuchado: resultado.escuchado.join(' '), dado, ms, intencion: '',
    });
    guardarIntentos(intentos);
    resumir();
  } catch (error) {
    console.error(error);
    alistar();
    avisar('No se pudo calificar el recitado. Vuelve a intentarlo.', true);
  }
}

const FALLOS: Record<string, string> = {
  NotFoundError: 'No hay un micrófono conectado. Conéctalo y vuelve a intentar.',
  NotAllowedError: 'El micrófono está bloqueado. Permítelo en el icono junto a la dirección y vuelve a intentar.',
  TimeoutError: 'El navegador no responde al pedir el micrófono. Cierra otras pestañas que lo usen o reinicia el navegador.',
};

async function abrirMicrofono(id?: string): Promise<void> {
  cambiar('abriendo', 'Permite el micrófono');
  try {
    await microfono.abrir(id).catch((error: DOMException) => {
      if (!id || error.name === 'NotAllowedError' || error.name === 'TimeoutError') throw error;
      localStorage.removeItem(CLAVE_MICRO); // el micrófono guardado ya no está: usa el predeterminado
      return microfono.abrir();
    });
    await listar();
    avisar('Di algo: la línea dorada del botón debe moverse. Luego mantén el botón o la barra espaciadora y recita.');
  } catch (error) {
    console.error(error);
    avisar(FALLOS[(error as DOMException).name] ?? 'No se pudo abrir el micrófono. Revisa que otra aplicación no lo esté usando.', true);
  }
  micro.hidden = !microfono.abierto;
  alistar();
}

async function listar(): Promise<void> {
  micro.replaceChildren(...(await listarMicrofonos()).map(({ id, nombre }) => new Option(nombre, id, false, id === microfono.id)));
}

micro.addEventListener('change', () => {
  localStorage.setItem(CLAVE_MICRO, micro.value);
  void abrirMicrofono(micro.value);
});
navigator.mediaDevices.addEventListener('devicechange', () => { if (microfono.abierto) void listar(); });
microfono.alCerrarse = () => {
  micro.hidden = true;
  if (estado === 'grabando') void terminar();
  else if (estado === 'listo') alistar();
  avisar('Se desconectó el micrófono. Conéctalo y vuelve a activarlo.', true);
};
setInterval(() => boton.style.setProperty('--nivel', microfono.nivel.toFixed(2)), 60);

async function empezar(): Promise<void> {
  if (estado !== 'listo') return;
  if (!microfono.abierto) return abrirMicrofono(localStorage.getItem(CLAVE_MICRO) ?? undefined);
  $('resultado').hidden = true;
  pintarConjuro();
  avisar('');
  escena.encender(0);
  microfono.empezar();
  cambiar('grabando', 'Suelta al terminar');
  escena.medidor = () => microfono.nivel;
  escena.despertar();
  limite = window.setTimeout(terminar, DURACION_MAXIMA);
}

async function terminar(): Promise<void> {
  if (estado !== 'grabando') return;
  clearTimeout(limite);
  cambiar('pensando', 'Escuchando');
  const audio = await microfono.terminar();
  escena.medidor = null;
  await juzgar(audio);
}

// Mantener presionado graba. Un toque corto deja grabando hasta el siguiente toque, para quien no pueda sostener.
let presionado = 0;
const presionar = () => {
  if (estado === 'grabando') { presionado = 0; void terminar(); return; }
  presionado = performance.now();
  void empezar();
};
const soltar = () => {
  if (estado !== 'grabando' || !presionado) return;
  if (performance.now() - presionado < TOQUE_CORTO) boton.textContent = 'Toca al terminar';
  else void terminar();
};
boton.addEventListener('pointerdown', (e) => { if (e.button === 0) { boton.setPointerCapture(e.pointerId); presionar(); } });
boton.addEventListener('pointerup', soltar);
boton.addEventListener('pointercancel', soltar);
boton.addEventListener('contextmenu', (e) => e.preventDefault());
const esTecla = (e: KeyboardEvent) => (e.target === boton && (e.key === ' ' || e.key === 'Enter')) || (e.target === document.body && e.key === ' ');
addEventListener('keydown', (e) => { if (esTecla(e)) { e.preventDefault(); if (!e.repeat) presionar(); } });
addEventListener('keyup', (e) => { if (esTecla(e)) { e.preventDefault(); soltar(); } });
// Los lectores de pantalla activan el botón con un clic sin puntero ni tecla.
boton.addEventListener('click', (e) => { if (e.detail === 0 && e.isTrusted && !presionado) presionar(); });

archivo.addEventListener('change', async () => {
  const [elegido] = archivo.files ?? [];
  archivo.value = '';
  if (!elegido || estado !== 'listo') return;
  $('resultado').hidden = true;
  escena.encender(0);
  let audio: Float32Array;
  try { audio = await leerArchivo(elegido); } catch { return avisar('Ese archivo no se puede leer. Usa WAV, MP3, M4A u OGG.', true); }
  if (audio.length > FRECUENCIA * 15) return avisar('La grabación dura más de 15 segundos. Recórtala a un solo hechizo.', true);
  await juzgar(audio, true);
});

$('repetir').addEventListener('click', () => {
  if (!ultimoAudio) return;
  const contexto = new AudioContext();
  const buffer = contexto.createBuffer(1, ultimoAudio.length, FRECUENCIA);
  buffer.getChannelData(0).set(ultimoAudio);
  const fuente = contexto.createBufferSource();
  fuente.buffer = buffer;
  fuente.connect(contexto.destination);
  fuente.onended = () => void contexto.close();
  fuente.start();
});

for (const radio of document.querySelectorAll<HTMLInputElement>('[name=intencion]')) {
  radio.addEventListener('change', () => {
    intentos.at(-1)!.intencion = radio.value as 'bien' | 'mal';
    guardarIntentos(intentos);
    resumir();
  });
}

function resumir(): void {
  const { bien, mal } = aciertos(intentos);
  const lineas = [`${intentos.length} ${intentos.length === 1 ? 'recitado' : 'recitados'}`];
  if (bien[1]) lineas.push(`Dichos bien: ${bien[0]} de ${bien[1]} salieron normales o potentes`);
  if (mal[1]) lineas.push(`Dichos mal: ${mal[0]} de ${mal[1]} salieron débiles`);
  $('resumen').textContent = lineas.join('\n');
  $<HTMLButtonElement>('descargar').disabled = $<HTMLButtonElement>('borrar').disabled = !intentos.length;
}

$('descargar').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([aCsv(intentos)], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'prueba-de-voz.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('borrar').addEventListener('click', () => {
  if (!confirm(`¿Borrar ${intentos.length} recitados? No se pueden recuperar.`)) return;
  intentos = [];
  guardarIntentos(intentos);
  $('resultado').hidden = true;
  resumir();
});

// El ejemplo solo aparece si el equipo tiene una voz en español.
const buscarVoz = () => {
  const voces = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('es'));
  const voz = voces.find((v) => v.localService) ?? voces[0];
  $('ejemplo').hidden = !voz;
  $('ejemplo').onclick = () => {
    const frase = Object.assign(new SpeechSynthesisUtterance(lectura()), { voice: voz, lang: voz!.lang, rate: 0.8 });
    speechSynthesis.cancel();
    speechSynthesis.speak(frase);
  };
};
buscarVoz();
speechSynthesis.addEventListener('voiceschanged', buscarVoz);

pintarConjuro();
resumir();
try {
  // ?voz=wasm obliga a usar el procesador, para comparar tiempos.
  const forzado = new URLSearchParams(location.search).get('voz') as Dispositivo | null;
  const dispositivo = await juez.cargar(forzado ?? undefined);
  console.info(`Modelo de voz listo en ${dispositivo}`);
  alistar();
} catch (error) {
  console.error(error);
  boton.textContent = 'La voz no está disponible';
  avisar(`No se pudo cargar el modelo de voz. ${import.meta.env.DEV ? 'Ejecuta «npm run modelo» y recarga' : 'Recarga'} la página.`, true);
}
$('carga').hidden = true;
