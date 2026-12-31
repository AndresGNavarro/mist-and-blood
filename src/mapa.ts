import type { Vista } from './mundo/vista.ts';

export const ayudaZoom = matchMedia('(pointer: coarse)').matches
  ? 'Separa dos dedos sobre la zona que quieras explorar'
  : 'Apunta a una zona y acércate con la rueda';

/** La misma barra para el pueblo y la taberna, incluida la vuelta a la vista de origen. */
export function mandosMapa(vista: Vista): void {
  const boton = document.querySelector<HTMLButtonElement>('#mapa')!;
  const clave = document.createElement('p');
  clave.className = 'clave-mapa';
  clave.innerHTML = '<span>Grupo</span><span>Enemigos</span><br>' + ayudaZoom;
  document.querySelector('header')!.append(clave);
  boton.title = 'Aleja la cámara al máximo para ver el mapa completo';
  boton.onclick = () => vista.mapa(!vista.enMapa);
  vista.alMapa((abierto) => {
    document.body.classList.toggle('en-mapa', abierto);
    boton.setAttribute('aria-pressed', String(abierto));
    boton.textContent = abierto ? 'Volver' : 'Mapa';
    boton.title = abierto ? 'Volver a la vista anterior' : 'Ver el mapa completo';
  });
}
