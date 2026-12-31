// El candado del juego: cada persona invitada tiene su código y, al escribirlo, recibe un pase que su navegador guarda.
// `CANDADO` es un secreto de Cloudflare que escribe `npm run invitar`. Guarda la huella de cada código, nunca el código.
export interface Candado { firma: string; invitados: Record<string, string> }

export const PASE = '__Host-pase', DIAS = 30;
export const LETRAS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // sin I, L, O, U, 0 ni 1, que se confunden
const LARGO = 12; // unas 10^17 combinaciones: no se puede adivinar probando
const texto = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Un secreto ausente o roto deja la puerta cerrada para todos. */
export function leerCandado(crudo: string | undefined): Candado | null {
  try {
    const c = JSON.parse(crudo ?? '') as Candado;
    return typeof c.firma === 'string' && c.firma.length >= 32 && c.invitados && typeof c.invitados === 'object' ? c : null;
  } catch { return null; }
}

export function crearCodigo(): string {
  let codigo = '';
  while (codigo.length < LARGO) for (const n of crypto.getRandomValues(new Uint8Array(LARGO))) if (n < 240 && codigo.length < LARGO) codigo += LETRAS[n % LETRAS.length]; // 240 = 8 × 30: todas las letras salen igual de seguido
  return codigo.match(/.{4}/g)!.join('-');
}
/** Da igual si se escribe en minúsculas, con espacios o sin guiones. */
const limpiar = (codigo: string) => codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');

async function firmar(firma: string, mensaje: string): Promise<string> {
  const clave = await crypto.subtle.importKey('raw', texto.encode(firma), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', clave, texto.encode(mensaje)));
}
function iguales(a: string, b: string): boolean {
  let distinto = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) distinto |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return distinto === 0;
}
export const huella = (candado: Candado, codigo: string) => firmar(candado.firma, `codigo|${limpiar(codigo)}`);

/** De quién es el código, o `null` si no es de nadie. */
export async function reconocer(candado: Candado, codigo: string): Promise<string | null> {
  if (limpiar(codigo).length !== LARGO) return null;
  const esta = await huella(candado, codigo);
  return Object.entries(candado.invitados).find(([, h]) => iguales(h, esta))?.[0] ?? null;
}

/** El pase lleva dentro la huella del código: al quitar o cambiar la invitación, deja de servir de inmediato. */
const sello = (candado: Candado, nombre: string, vence: number) => firmar(candado.firma, `pase|${nombre}|${vence}|${candado.invitados[nombre]}`);
export async function crearPase(candado: Candado, nombre: string, ahora = Date.now()): Promise<string> {
  const vence = ahora + DIAS * 864e5;
  return `${encodeURIComponent(nombre)}.${vence}.${await sello(candado, nombre, vence)}`;
}
export async function pasa(candado: Candado, galletas: string | null, ahora = Date.now()): Promise<boolean> {
  const pase = galletas?.split(/;\s*/).find((g) => g.startsWith(`${PASE}=`))?.slice(PASE.length + 1), partes = pase?.match(/^(.+)\.(\d{1,15})\.([0-9a-f]{64})$/);
  if (!partes) return false;
  let nombre: string; try { nombre = decodeURIComponent(partes[1]); } catch { return false; }
  const vence = Number(partes[2]);
  return vence > ahora && Object.hasOwn(candado.invitados, nombre) && iguales(partes[3], await sello(candado, nombre, vence));
}
