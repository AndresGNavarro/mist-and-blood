import datos from './datos/escenarios/junquera.json';
import { Pueblo, type Lugar } from './mundo/pueblo.ts';
import { simbolo, type Marca } from './simbolo.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const texto = $('texto'), lugares = $('lugares'), hexagonos = $<HTMLButtonElement>('hexagonos'), cargando = $('cargando');
const arte = (nombre: string) => `${import.meta.env.BASE_URL}arte/${nombre}.webp`;
const modelo = (nombre: string) => `${import.meta.env.BASE_URL}heroes/${nombre}.glb`;
const heroe = (nombre: string, marca: Marca, color: string, accion: string) => ({ nombre, marca, color, accion, retrato: arte(marca), modelo: modelo(marca) });
const GRUPO = [
  heroe('Baluarte', 'baluarte', '#6d2030', 'Golpear'),
  heroe('Ballestera', 'ballestera', '#47553a', 'Disparar'),
  heroe('Cronista', 'cronista', '#33386b', 'Recitar'),
  heroe('Velada', 'velada', '#cfc5ae', 'Golpear'),
];

// Deja que se pinte el aviso de carga antes de construir, porque la construcción ocupa el hilo principal.
requestAnimationFrame(() => setTimeout(async () => {
  let pueblo: Pueblo;
  try {
    pueblo = await Pueblo.crear($<HTMLCanvasElement>('pueblo'), GRUPO);
  } catch (error) {
    console.error(error);
    cargando.textContent = 'No se pudo iniciar el pueblo en 3D. Activa la aceleración por hardware del navegador y recarga la página.';
    return;
  }
  const heroes = $('heroes'), golpe = $('golpe');
  const elegir = (boton: HTMLButtonElement) => {
    for (const b of [...lugares.children, ...heroes.children]) b.removeAttribute('aria-current');
    boton.setAttribute('aria-current', 'true');
  };
  const mostrar = (lugar: Lugar, boton: HTMLButtonElement) => { elegir(boton); texto.textContent = lugar.texto; golpe.textContent = GRUPO[0].accion; };
  datos.lugares.forEach((lugar, i) => {
    const boton = Object.assign(document.createElement('button'), { type: 'button', textContent: lugar.nombre });
    boton.addEventListener('click', () => { pueblo.ir(lugar); mostrar(lugar, boton); });
    lugares.append(boton);
    if (!i) mostrar(lugar, boton);
  });
  GRUPO.forEach(({ nombre, marca, accion }, i) => {
    const boton = Object.assign(document.createElement('button'), { type: 'button', innerHTML: simbolo(marca) + nombre });
    boton.addEventListener('click', () => { pueblo.verHeroe(i); elegir(boton); golpe.textContent = accion; });
    heroes.append(boton);
    const senal = Object.assign(document.createElement('span'), { className: 'senal', innerHTML: simbolo(marca), hidden: true });
    $('senales').append(senal); pueblo.senales.push(senal);
  });
  golpe.addEventListener('click', () => pueblo.golpear());
  hexagonos.addEventListener('click', () => {
    const ver = hexagonos.getAttribute('aria-pressed') !== 'true';
    hexagonos.setAttribute('aria-pressed', String(ver));
    pueblo.verCuadricula(ver);
  });
  const pie = document.querySelector('footer')!, medir = () => { pueblo.vista.margen = pie.offsetHeight / innerHeight; };
  medir(); new ResizeObserver(medir).observe(pie);
  pueblo.alCaminar = () => $('guia').classList.add('vista');
  if (import.meta.env.DEV) Object.assign(window, { pueblo });
  document.body.classList.add('listo');
}));
