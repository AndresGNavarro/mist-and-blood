import type { Calificacion } from './reglas/combate.ts';

export interface Intento {
  fecha: string; quien: string; hechizo: string; puntaje: number; calificacion: Calificacion;
  escuchado: string; dado: number; ms: number; intencion: '' | 'bien' | 'mal';
}

const CLAVE = 'lengua-arcana:intentos';

export function leerIntentos(): Intento[] {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]'); } catch { return []; }
}

export function guardarIntentos(intentos: Intento[]): void {
  localStorage.setItem(CLAVE, JSON.stringify(intentos));
}

const CAMPOS = ['fecha', 'quien', 'hechizo', 'intencion', 'puntaje', 'calificacion', 'escuchado', 'dado', 'ms'] as const;

export function aCsv(intentos: Intento[]): string {
  const celda = (v: string | number) => {
    const texto = String(v);
    // Un nombre que empieza con = o + no debe ejecutarse como fórmula al abrirlo en Excel.
    return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`;
  };
  return '\ufeff' + [CAMPOS.join(','), ...intentos.map((i) => CAMPOS.map((c) => celda(i[c])).join(','))].join('\r\n');
}

/** Cuántos recitados marcados como buenos o malos calificó bien el juego. */
export function aciertos(intentos: Intento[]): { bien: [number, number]; mal: [number, number] } {
  const contar = (intencion: 'bien' | 'mal', acierta: (c: Calificacion) => boolean): [number, number] => {
    const lista = intentos.filter((i) => i.intencion === intencion);
    return [lista.filter((i) => acierta(i.calificacion)).length, lista.length];
  };
  return { bien: contar('bien', (c) => c !== 'debil'), mal: contar('mal', (c) => c === 'debil') };
}
