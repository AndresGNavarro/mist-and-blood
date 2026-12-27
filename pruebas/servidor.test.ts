import { describe, expect, it } from 'vitest';
import servidor, { type Entorno } from '../servidor/voz.ts';

const lecturas: string[] = [];
const VOZ: Entorno['VOZ'] = {
  head: async (clave) => { lecturas.push(clave); return clave === 'modelos/m.onnx' ? { httpEtag: '"abc"' } : null; },
  get: async (clave, { onlyIf }) => { lecturas.push(clave); return clave !== 'modelos/m.onnx' ? null : { httpEtag: '"abc"', body: onlyIf.get('If-None-Match') === '"abc"' ? undefined : new Response('modelo').body! }; },
};
const pedir = (ruta: string, init?: RequestInit) => { lecturas.length = 0; return servidor.fetch(new Request(`https://juego.test/${ruta}`, init), { VOZ }); };

describe('servidor de la voz', () => {
  it('entrega el modelo y deja que el navegador lo guarde', async () => {
    const r = await pedir('modelos/m.onnx');
    expect([r.status, await r.text(), r.headers.get('etag')]).toEqual([200, 'modelo', '"abc"']);
    expect(r.headers.get('cache-control')).toContain('immutable');
  });
  it('no lo repite si el navegador ya lo tiene', async () => expect((await pedir('modelos/m.onnx', { headers: { 'If-None-Match': '"abc"' } })).status).toBe(304));
  it('responde a HEAD sin cuerpo', async () => { const r = await pedir('modelos/m.onnx', { method: 'HEAD' }); expect([r.status, r.body]).toEqual([200, null]); });
  it('avisa si falta el archivo', async () => expect((await pedir('assets/otro.wasm')).status).toBe(404));
  it('no lee R2 por otras direcciones ni permite escribir', async () => {
    expect((await pedir('wp-login.php')).status).toBe(404); expect(lecturas).toEqual([]);
    expect((await pedir('modelos/m.onnx', { method: 'PUT', body: 'x' })).status).toBe(405); expect(lecturas).toEqual([]);
  });
});
