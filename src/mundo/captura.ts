import type { Vista } from './vista.ts';

/** Se lee el lienzo justo después de dibujar el cuadro solicitado. Así WebGL
 * puede seguir descartando los demás cuadros y los controles quedan fuera de la foto. */
export class Captura {
  private pendiente = '';

  pedir(nombre: string): void { this.pendiente = nombre; }

  tomar(lienzo: HTMLCanvasElement, vista?: Vista): void {
    if (!this.pendiente) return;
    // Si se pulsa durante el ascenso o el regreso, guarda el encuadre de destino.
    if (vista && vista.pesoMapa !== Number(vista.enMapa)) return;
    const nombre = this.pendiente;
    this.pendiente = '';
    let foto = lienzo;
    if (vista?.enMapa) {
      const k = Math.min(lienzo.width, lienzo.height);
      foto = document.createElement('canvas');
      foto.width = foto.height = k;
      foto.getContext('2d')!.drawImage(lienzo, (lienzo.width - k) / 2, (lienzo.height - k) / 2, k, k, 0, 0, k, k);
    }
    foto.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nombre + '.jpg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/jpeg', 0.96);
  }
}

export function botonCaptura(guardar: () => void): HTMLButtonElement {
  const boton = document.createElement('button');
  boton.id = 'guardar';
  boton.type = 'button';
  boton.title = 'Guardar la vista sin interfaz';
  boton.setAttribute('aria-label', 'Guardar vista');
  boton.innerHTML = '<svg width="22" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2 5h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="11" r="4"/></svg>';
  boton.addEventListener('click', guardar);
  return boton;
}
