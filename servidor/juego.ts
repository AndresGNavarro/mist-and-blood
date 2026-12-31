// Lo que corre en Cloudflare. Todo pedido llega primero aquí: sin pase solo se ve la entrada, y con pase se entrega el juego.
import { crearPase, DIAS, leerCandado, pasa, PASE, reconocer } from './puerta.ts';
import { entrada } from './entrada.ts';
import { salas, type EntornoSalas } from './salas.ts';
export { Mesa } from './salas.ts';
import voz, { type Entorno as EntornoVoz } from './voz.ts';

export interface Entorno extends EntornoVoz, EntornoSalas { ASSETS: { fetch(pedido: Request): Promise<Response> }; CANDADO?: string }

const A_LA_VISTA = ['/titulo.webp', '/logo.svg']; // lo único que se ve sin código: el nombre y el icono de la entrada
const MAXIMO = 1000; // bytes que puede medir lo que se envía con el código
const SIEMPRE = {
  // Las dos primeras permiten que el modelo de voz use varios núcleos cuando no hay WebGPU.
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000',
};

const cubrir = (r: Response, extra: Record<string, string> = {}): Response => {
  const listo = new Response(r.body, r);
  for (const [k, v] of Object.entries({ ...SIEMPRE, ...extra })) listo.headers.set(k, v);
  return listo;
};
const mostrarEntrada = (status: number, aviso = '') => cubrir(new Response(entrada(aviso), { status }), {
  'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
});
const negar = (status: number, texto: string, extra: Record<string, string> = {}) => cubrir(new Response(texto, { status }), { 'Cache-Control': 'no-store', ...extra });

async function leerCodigo(pedido: Request): Promise<string> {
  if (!pedido.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') || !(Number(pedido.headers.get('Content-Length')) <= MAXIMO)) return '';
  return new URLSearchParams((await pedido.text()).slice(0, MAXIMO)).get('codigo') ?? '';
}

export default {
  async fetch(pedido: Request, entorno: Entorno): Promise<Response> {
    const { pathname, origin } = new URL(pedido.url), candado = leerCandado(entorno.CANDADO), leer = pedido.method === 'GET' || pedido.method === 'HEAD';

    if (pathname === '/entrar' && pedido.method === 'POST') {
      if ((pedido.headers.get('Origin') ?? origin) !== origin) return negar(403, 'No permitido'); // enviado desde otra página
      const nombre = candado && await reconocer(candado, await leerCodigo(pedido));
      if (!nombre) return mostrarEntrada(401, 'Ese código no abre. Revísalo o pide uno nuevo a quien te invitó.');
      return negar(303, '', { Location: '/', 'Set-Cookie': `${PASE}=${await crearPase(candado, nombre)}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Lax` });
    }
    const sala = pathname === '/sala' || pathname.startsWith('/sala/');
    if (!leer && !sala) return negar(405, 'No permitido', { Allow: 'GET, HEAD' });
    if (A_LA_VISTA.includes(pathname)) return cubrir(await entorno.ASSETS.fetch(pedido));
    if (!candado || !await pasa(candado, pedido.headers.get('Cookie'))) {
      return pedido.headers.get('Accept')?.includes('text/html') ? mostrarEntrada(401) : negar(401, 'Hace falta un código de invitación');
    }

    if (sala) return salas(pedido, entorno); // sin cabeceras de más: la conexión continua no las admite

    if (/\.(onnx|wasm)$/.test(pathname)) { // los pesados están en R2; los demás motores, entre los archivos del juego
      const r = await voz.fetch(pedido, entorno);
      if (r.status !== 404) return cubrir(r);
    }
    const r = await entorno.ASSETS.fetch(pedido);
    // Los archivos de /assets llevan una huella en el nombre, así que el navegador puede guardarlos sin volver a preguntar. `private`: solo él.
    return cubrir(r, { 'Cache-Control': pathname.startsWith('/assets/') && r.status < 400 ? 'private, max-age=31536000, immutable' : 'private, no-cache' });
  },
};
