/** La grabación se llama según su texto. Si el texto cambia, ya no la encuentra y se queda en subtítulo. */
export function archivo(texto: string, quien = ''): string {
  let h = 0x811c9dc5; for (const c of `${quien}|${texto}`) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
/** Los segundos que toma leer un texto con calma. */
export const lectura = (texto: string): number => Math.max(2.4, 1.1 + texto.length / 15);
