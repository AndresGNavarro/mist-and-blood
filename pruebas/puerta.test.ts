import { beforeAll, describe, expect, it } from 'vitest';
import juego, { type Entorno } from '../servidor/juego.ts';
import { crearCodigo, crearPase, DIAS, huella, leerCandado, PASE, type Candado } from '../servidor/puerta.ts';

const candado: Candado = { firma: 'f'.repeat(64), invitados: {} }, codigo = crearCodigo(), otro = crearCodigo();
let entregados: string[] = [];
const ASSETS: Entorno['ASSETS'] = { fetch: async (p) => { entregados.push(new URL(p.url).pathname); return new Response('archivo', { headers: { 'Cache-Control': 'public, max-age=0' } }); } };
const VOZ: Entorno['VOZ'] = { head: async (c) => { entregados.push(c); return { httpEtag: '"a"' }; }, get: async (c) => { entregados.push(c); return c === 'modelos/m.onnx' ? { httpEtag: '"a"', body: new Response('modelo').body! } : null; } };
const SALAS: Entorno['SALAS'] = { idFromName: (n) => n, get: (n) => ({ fetch: async (p) => { entregados.push(`${p.method} ${n}`); return new Response(null, { status: p.method === 'POST' ? 201 : 200 }); } }) };
const pedir = (ruta: string, init: RequestInit = {}, secreto: string | undefined = JSON.stringify(candado)) => { entregados = []; return juego.fetch(new Request(`https://juego.test${ruta}`, init), { VOZ, ASSETS, SALAS, CANDADO: secreto }); };
const entrar = (c: string, headers: Record<string, string> = {}) => { const body = new URLSearchParams({ codigo: c }).toString(); return pedir('/entrar', { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': String(body.length), ...headers } }); };
const con = (pase: string) => ({ headers: { Cookie: `x=1; ${PASE}=${pase}` } });
beforeAll(async () => { candado.invitados['Ana Peña'] = await huella(candado, codigo); candado.invitados.Beto = await huella(candado, otro); });

describe('la puerta del juego', () => {
  it('la entrada puede cargar el título y el icono sin pase', async () => {
    const html = await (await pedir('/', { headers: { Accept: 'text/html' } })).text();
    for (const ruta of ['/titulo.webp', '/logo.svg']) {
      expect(html).toContain('"' + ruta + '"');
      expect((await pedir(ruta)).status).toBe(200);
      expect(entregados).toEqual([ruta]);
    }
  });
  it('sin pase no entrega el juego ni el modelo de voz', async () => {
    for (const ruta of ['/', '/index.html', '/taberna.html', '/habilidades.html', '/assets/a.js', '/musica/portada.mp3', '/modelos/m.onnx', '/titulo.webp/../index.html', '/%2e%2e/index.html', '//index.html']) {
      const r = await pedir(ruta); expect([ruta, r.status, entregados]).toEqual([ruta, 401, []]);
    }
  });
  it('a quien abre la página le muestra la entrada, que nadie guarda ni indexa', async () => {
    const r = await pedir('/', { headers: { Accept: 'text/html' } });
    expect(await r.text()).toContain('Código de invitación');
    expect([r.headers.get('cache-control'), r.headers.get('x-robots-tag')]).toEqual(['no-store', 'noindex, nofollow']);
  });
  it('con el código da un pase que abre todo, aunque se escriba en minúsculas y sin guiones', async () => {
    const r = await entrar(codigo.toLowerCase().replaceAll('-', ' ')), galleta = r.headers.get('set-cookie')!;
    expect([r.status, r.headers.get('location')]).toEqual([303, '/']);
    for (const parte of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(galleta).toContain(parte);
    const pase = galleta.split(';')[0].slice(PASE.length + 1);
    expect((await pedir('/', con(pase))).status).toBe(200); expect(entregados).toEqual(['/']);
    expect(await (await pedir('/modelos/m.onnx', con(pase))).text()).toBe('modelo');
    expect((await pedir('/assets/chico.wasm', con(pase))).status).toBe(200); expect(entregados).toEqual(['assets/chico.wasm', '/assets/chico.wasm']); // no está en R2, pero sí entre los archivos
  });
  it('rechaza códigos equivocados, vacíos o enviados desde otra página', async () => {
    for (const c of ['', 'AAAA-AAAA-AAAA', codigo.slice(0, -1), `${codigo}A`, 'Ana Peña', '__proto__']) { const r = await entrar(c); expect([r.status, r.headers.get('set-cookie')]).toEqual([401, null]); }
    expect((await entrar(codigo, { Origin: 'https://otra.test' })).status).toBe(403);
    expect((await entrar(codigo, { 'Content-Length': '5000' })).status).toBe(401);
  });
  it('rechaza pases vencidos, alterados o inventados', async () => {
    const pase = await crearPase(candado, 'Ana Peña'), [n, v, s] = pase.split('.');
    const malos = [await crearPase(candado, 'Ana Peña', Date.now() - DIAS * 864e5 - 1), `${n}.${Number(v) + 1}.${s}`, `Beto.${v}.${s}`, `${n}.${v}.${'0'.repeat(64)}`, `constructor.${v}.${s}`, `%E0%A4%A.${v}.${s}`, '', 'x'];
    for (const p of malos) expect([p, (await pedir('/', con(p))).status]).toEqual([p, 401]);
  });
  it('al quitar o cambiar una invitación, su pase deja de servir y los demás siguen', async () => {
    const ana = await crearPase(candado, 'Ana Peña'), beto = await crearPase(candado, 'Beto');
    const sinAna = JSON.stringify({ ...candado, invitados: { Beto: candado.invitados.Beto } }), nueva = JSON.stringify({ ...candado, invitados: { ...candado.invitados, 'Ana Peña': await huella(candado, crearCodigo()) } });
    expect((await pedir('/', con(ana), sinAna)).status).toBe(401); expect((await pedir('/', con(ana), nueva)).status).toBe(401); expect((await pedir('/', con(beto), sinAna)).status).toBe(200);
  });
  it('si falta el secreto o está roto, no entra nadie', async () => {
    const pase = await crearPase(candado, 'Beto');
    for (const mal of ['', '{', 'null', '{"firma":"","invitados":{}}']) { expect(leerCandado(mal)).toBeNull(); expect((await pedir('/', con(pase), mal)).status).toBe(401); }
  });
  it('las salas también piden el pase, y solo se abren desde el propio juego', async () => {
    const pase = await crearPase(candado, 'Beto'), Cookie = `${PASE}=${pase}`, Origin = 'https://juego.test', crear = (headers: Record<string, string>) => pedir('/sala', { method: 'POST', body: '{"nombre":"Jueves"}', headers });
    expect((await crear({ Origin })).status).toBe(401); expect((await pedir('/sala/ABCDEF', { headers: { Origin, Upgrade: 'websocket' } })).status).toBe(401); expect(entregados).toEqual([]);
    expect((await crear({ Cookie })).status).toBe(403); expect((await crear({ Cookie, Origin: 'https://otra.test' })).status).toBe(403); expect(entregados).toEqual([]);
    const r = await crear({ Cookie, Origin }), { codigo: sala } = (await r.json()) as { codigo: string };
    expect([r.status, entregados]).toEqual([201, [`POST ${sala}`]]); expect(sala).toMatch(/^[A-HJKMNP-TV-Z2-9]{6}$/);
    expect((await pedir(`/sala/${sala}`, { headers: { Cookie, Origin } })).status).toBe(426); expect((await pedir('/sala/abc', { headers: { Cookie, Origin, Upgrade: 'websocket' } })).status).toBe(404);
    expect((await pedir(`/sala/${sala}`, { headers: { Cookie, Origin, Upgrade: 'websocket' } })).status).toBe(200); expect(entregados).toEqual([`GET ${sala}`]);
  });
  it('no deja guardar el juego en almacenes compartidos', async () => {
    const pase = await crearPase(candado, 'Beto');
    for (const ruta of ['/', '/assets/a.js', '/modelos/m.onnx']) expect((await pedir(ruta, con(pase))).headers.get('cache-control')).toMatch(/^private/);
  });
  it('los códigos no se repiten ni llevan letras que se confunden', () => {
    const muchos = Array.from({ length: 500 }, crearCodigo);
    expect(new Set(muchos).size).toBe(500); for (const c of muchos) expect(c).toMatch(/^([A-HJKMNP-TV-Z2-9]{4}-){2}[A-HJKMNP-TV-Z2-9]{4}$/);
  });
});
