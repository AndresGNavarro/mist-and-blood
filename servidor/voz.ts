// Entrega desde R2 el modelo de voz y su motor, que pasan de los 25 MiB que Cloudflare acepta por archivo.
// Lo demás del juego son archivos estáticos: se entregan solos y no llegan aquí.
interface Objeto { body?: ReadableStream; httpEtag: string }
export interface Entorno { VOZ: { head(clave: string): Promise<Objeto | null>; get(clave: string, opciones: { onlyIf: Headers }): Promise<Objeto | null> } }

const TIPOS: Record<string, string> = { onnx: 'application/octet-stream', wasm: 'application/wasm' };

export default {
  async fetch(pedido: Request, { VOZ }: Entorno): Promise<Response> {
    const clave = decodeURIComponent(new URL(pedido.url).pathname.slice(1)), tipo = TIPOS[clave.split('.').at(-1)!];
    if (!tipo) return new Response('No encontrado', { status: 404 }); // sin gastar una lectura de R2
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') return new Response('No permitido', { status: 405, headers: { Allow: 'GET, HEAD' } });
    const soloDatos = pedido.method === 'HEAD', objeto = await (soloDatos ? VOZ.head(clave) : VOZ.get(clave, { onlyIf: pedido.headers }));
    if (!objeto) return new Response('No encontrado', { status: 404 });
    // El nombre cambia si cambia el archivo, así que el navegador puede guardarlo sin volver a preguntar.
    const headers = { 'Content-Type': tipo, ETag: objeto.httpEtag, 'Cache-Control': 'public, max-age=31536000, immutable' };
    if (soloDatos) return new Response(null, { headers });
    return objeto.body ? new Response(objeto.body, { headers }) : new Response(null, { status: 304, headers }); // sin cuerpo: el navegador ya lo tenía
  },
};
