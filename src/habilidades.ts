import cartas from './datos/cartas.json';
import palabras from './datos/palabras.json';
import { Campo, type Voz } from './mundo/campo.ts';
import { animacion, basica, conjura, type Accion } from './reglas/acciones.ts';
import { simbolo } from './simbolo.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const lista = $('cartas'), detalle = $('detalle'), cargando = $('cargando'), voz = $('voz');
const boton = (html: string, clase = '') => Object.assign(document.createElement('button'), { type: 'button', innerHTML: html, className: clase });
const palabra = (id = '') => palabras[id as keyof typeof palabras];
const titulo = (a: Accion) => (a.tipo === 'hechizo' ? `${palabra(a.raiz).texto} ${palabra(a.forma).texto}` : basica(a)[0]);
const texto = (a: Accion) => (a.tipo === 'hechizo' ? `${conjura(a)}.` : basica(a)[1]);

$('titulo').innerHTML = `${simbolo('baluarte')}Baluarte`;
let nivel: Voz = 2, ultima: { nombre: string; accion: Accion; boton: HTMLButtonElement } | null = null, espera = 0, campo: Campo | null = null;

const probar = () => {
  if (!campo || !ultima) return;
  clearTimeout(espera);
  const { nombre, accion, boton: b } = ultima;
  lista.querySelector('[aria-current]')?.removeAttribute('aria-current');
  b.setAttribute('aria-current', 'true');
  detalle.innerHTML = `<h2>${nombre}: ${titulo(accion)}</h2><p>${texto(accion)}</p>`;
  campo.probar(animacion(accion), accion, nivel);
};
for (const c of cartas.baluarte) {
  const li = document.createElement('li');
  li.innerHTML = `<h2><b class="ini">${c.iniciativa}</b> ${c.nombre}</h2>`;
  for (const accion of [c.superior, c.inferior] as Accion[]) {
    const b = boton(titulo(accion), accion.tipo === 'hechizo' ? 'hechizo' : '');
    b.disabled = true;
    b.addEventListener('click', () => { ultima = { nombre: c.nombre, accion, boton: b }; probar(); });
    li.append(b);
  }
  lista.append(li);
}
(['Débil', 'Normal', 'Potente'] as const).forEach((n, i) => {
  const rotulo = document.createElement('label'), radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'voz', checked: i + 1 === nivel });
  radio.addEventListener('change', () => { nivel = (i + 1) as Voz; if (ultima?.accion.tipo === 'hechizo') probar(); });
  rotulo.append(radio, n); voz.append(rotulo);
});
const alternar = (id: string, hace: (si: boolean) => void) => { const b = $(id); b.addEventListener('click', () => { const si = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(si)); hace(si); }); };
let repite = false;
alternar('lenta', (si) => { if (campo) campo.ritmo = si ? 0.3 : 1; });
alternar('repetir', (si) => { repite = si; if (si) probar(); else clearTimeout(espera); });

try {
  campo = await Campo.crear($<HTMLCanvasElement>('campo'), $('letreros'));
  campo.alTerminar = () => { if (repite) espera = window.setTimeout(probar, 500); };
  for (const b of lista.querySelectorAll('button')) b.disabled = false;
  document.body.classList.add('listo');
  if (import.meta.env.DEV) Object.assign(window, { campo });
} catch (error) {
  console.error(error);
  cargando.textContent = 'No se pudo iniciar la escena en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
}
