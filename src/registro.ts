/** Un recitado de la prueba de voz. Solo se guarda al desarrollar, con `?taller`. */
export interface Intento {
  fecha: string; quien: string; conjuro: string; nivel: number; falla: string; puntaje: number; peor: string;
  escuchado: string; segundos: number; ms: number; intencion: '' | 'bien' | 'mal';
}

const CLAVE = 'lengua-arcana:recitados';

export function leerIntentos(): Intento[] {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]'); } catch { return []; }
}

export function guardarIntentos(intentos: Intento[]): void {
  localStorage.setItem(CLAVE, JSON.stringify(intentos));
}

const CAMPOS = ['fecha', 'quien', 'conjuro', 'intencion', 'nivel', 'falla', 'puntaje', 'peor', 'escuchado', 'segundos', 'ms'] as const;

export function aCsv(intentos: Intento[]): string {
  const celda = (v: string | number) => {
    const texto = String(v);
    // Un nombre que empieza con = o + no debe ejecutarse como fórmula al abrirlo en Excel.
    return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`;
  };
  return '\ufeff' + [CAMPOS.join(','), ...intentos.map((i) => CAMPOS.map((c) => celda(i[c])).join(','))].join('\r\n');
}

/** Cuántos recitados marcados como buenos salieron, y cuántos marcados como malos se quebraron. */
export function aciertos(intentos: Intento[]): { bien: [number, number]; mal: [number, number] } {
  const contar = (intencion: 'bien' | 'mal', acierta: (i: Intento) => boolean): [number, number] => {
    const lista = intentos.filter((i) => i.intencion === intencion);
    return [lista.filter(acierta).length, lista.length];
  };
  return { bien: contar('bien', (i) => !i.falla), mal: contar('mal', (i) => !!i.falla) };
}
