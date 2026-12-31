// Fotos del personaje dentro del patio de habilidades, siempre iguales. Usa su propio servidor y su propio Chrome escondido:
// no toca el juego que tengas abierto, y si otra sesión guarda un archivo a la mitad no se recarga.
//   node tomas.mjs CLAVE [toma…]
// Una toma es vista[:movimiento@segundo]. Vistas: frente tres tres_d perfil espalda alto cabeza grupo, o grados/altura.
// 0 es de frente, 90 mira su costado izquierdo y -90 el derecho, igual que en partes.py.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const [clave, ...pide] = process.argv.slice(2), raiz = process.cwd();
const VISTAS = { frente: [0, 2], tres: [35, 5], tres_d: [-35, 5], perfil: [90, 3], espalda: [180, 8], alto: [35, 48], cabeza: [-20, 2], grupo: [-35, 46] };
if (!/^[a-z0-9_-]+$/.test(clave ?? '') || !existsSync(`public/heroes/${clave}.glb`)) { console.error('Uso: node tomas.mjs clave [vista[:movimiento@segundo]…]. Debe existir public/heroes/clave.glb'); process.exit(1); }
const tomas = (pide.length ? pide : ['tres', 'frente', 'perfil', 'espalda', 'cabeza', 'alto', 'grupo']).map((t) => {
  const [vista, acto = ''] = t.split(':'), [clip, segundo = '.4'] = acto.split('@'), [giro, altura] = VISTAS[vista] ?? vista.split('/').map(Number);
  if (![giro, altura, Number(segundo)].every(Number.isFinite)) { console.error(`No entiendo la toma «${t}»`); process.exit(1); }
  return { nombre: t.replace(/[^\w.-]+/g, '_'), vista, clip, segundo: Number(segundo), giro, altura };
});
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
if (!chrome) { console.error('No encontré Chrome ni Edge. Indica dónde está con la variable CHROME'); process.exit(1); }

/** Lo que mide el modelo, según el propio archivo. */
function alto() {
  const b = readFileSync(`public/heroes/${clave}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  return Math.max(...j.meshes.flatMap((m) => m.primitives).map((p) => j.accessors[p.attributes.POSITION].max[1]));
}

/** Corre dentro de la página. */
async function retrata({ clave, vista, clip, segundo, giro, altura, mide }) {
  const c = window.campo, { NIEBLA } = await import('/src/mundo/grupo.ts'), { MOVIMIENTOS } = await import('/src/mundo/movimientos.ts');
  c.render.setAnimationLoop(null); c.detener(); c.yo.heroe.reposar();
  c.situar({ mira: 0, ...(vista === 'grupo' ? { aliados: [[0, 2], [2, 0]] } : {}) });
  if (clip && clave in NIEBLA && clip in MOVIMIENTOS[clave].hace) c.gesto(clip);
  else if (clip) c.yo.heroe.hacer(clip, clip);
  for (let t = 0; t < segundo - 1e-6; t += 1 / 60) c.avanzar(Math.min(1 / 60, segundo - t));
  const p = c.yo.raiz.position.clone(), a = giro * Math.PI / 180, b = altura * Math.PI / 180;
  let cabe = mide;
  // Se mide lo que de verdad ocupa en esa postura y desde ese lado: así también cabe quien es más largo que alto
  const V = p.constructor, lado = new V(Math.sin(a), 0, Math.cos(a)), arriba = new V(-Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)), hondo = lado.clone().cross(arriba), ejes = [lado, arriba, hondo];
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], v = new V();
  c.yo.raiz.updateMatrixWorld(true);
  c.yo.heroe.modelo.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const { skinIndex: hueso, skinWeight: peso, position } = o.geometry.attributes, craneo = o.skeleton.bones.findIndex((h) => h.name === 'cabeza');
    for (let i = 0; i < position.count; i += 5) {
      if (vista === 'cabeza' && !(hueso.getX(i) === craneo && peso.getX(i) > .6)) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      ejes.forEach((e, j) => { const q = v.dot(e); min[j] = Math.min(min[j], q); max[j] = Math.max(max[j], q); });
    }
  });
  p.set(0, 0, 0); ejes.forEach((e, j) => p.addScaledVector(e, (min[j] + max[j]) / 2));
  cabe = Math.max(max[0] - min[0], max[1] - min[1]) * (clip ? 1.3 : 1.08) + (max[2] - min[2]) * .25;
  if (vista === 'grupo') { const juntos = [c.yo, ...c.aliados.filter((o) => o.raiz.visible)]; p.set(0, 0, 0); for (const o of juntos) p.add(o.raiz.position); p.divideScalar(juntos.length); p.y = .9; cabe = 7.6; } // con un movimiento, salen también los que participan en él
  const d = cabe / 2 / Math.tan(c.camara.fov * Math.PI / 360);
  c.camara.position.set(p.x + d * Math.cos(b) * Math.cos(a), p.y + d * Math.sin(b), p.z - d * Math.cos(b) * Math.sin(a));
  c.camara.lookAt(p); c.camara.updateMatrixWorld();
  c.acabado.uniforms.tFondo.value = c.compositor.readBuffer.depthTexture; c.compositor.render(); c.compositor.render();
  const L = c.lienzo, k = Math.min(L.width, L.height), h = document.createElement('canvas'); h.width = h.height = 1000;
  h.getContext('2d').drawImage(L, (L.width - k) / 2, (L.height - k) / 2, k, k, 0, 0, 1000, 1000);
  return h.toDataURL('image/jpeg', .9);
}

const salida = join('tmp', process.env.LA_SESION || 'modelos-3d', clave, 'juego'), perfil = mkdtempSync(join(tmpdir(), 'tomas-'));
const servidor = await createServer({ root: raiz, logLevel: 'error', cacheDir: resolve('tmp/vite-tomas'), server: { host: '127.0.0.1', port: 5990, strictPort: false, hmr: false, watch: null } });
let navegador, mal = 0;
try {
  await servidor.listen();
  const base = `http://127.0.0.1:${servidor.httpServer.address().port}`;
  navegador = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--mute-audio', '--ignore-gpu-blocklist', '--window-size=1400,1000', 'about:blank'], { stdio: 'ignore' });
  const espera = async (que, cuanto, hace) => { for (const fin = Date.now() + cuanto; Date.now() < fin; await new Promise((r) => setTimeout(r, 200))) { const v = await hace(); if (v) return v; } throw new Error(`Se acabó el tiempo: ${que}`); };
  const puerto = await espera('Chrome no abrió', 15e3, () => { try { return readFileSync(join(perfil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { return ''; } });
  const { webSocketDebuggerUrl } = await espera('Chrome no dio una pestaña', 10e3, async () => (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((t) => t.type === 'page'));
  const cable = new WebSocket(webSocketDebuggerUrl), turnos = new Map(), errores = [];
  await new Promise((r, no) => { cable.onopen = r; cable.onerror = no; });
  let n = 0;
  const manda = (method, params = {}) => new Promise((si, no) => { turnos.set(++n, { si, no }); cable.send(JSON.stringify({ id: n, method, params })); });
  cable.onmessage = ({ data }) => {
    const m = JSON.parse(data), t = turnos.get(m.id);
    if (t) { turnos.delete(m.id); m.error ? t.no(new Error(m.error.message)) : t.si(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errores.push(m.params.args.map((x) => x.description ?? x.value).join(' '));
  };
  const corre = async (expression) => {
    const { result, exceptionDetails: e } = await manda('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (e) throw new Error(e.exception?.description ?? e.text);
    return result.value;
  };
  await manda('Runtime.enable'); await manda('Page.enable');
  await manda('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await manda('Page.navigate', { url: `${base}/habilidades.html#${clave}` });
  // `campo` también es el id del lienzo: hay que esperar al objeto del juego, que aparece al final de la carga
  await espera(`el patio no cargó. ${errores.join('\n')}`, 90e3, () => corre('!!window.campo?.render && !!window.campo.yo').catch(() => false)).catch((e) => { throw new Error(`${e.message}\n${errores.join('\n')}`); });
  const mide = alto();
  mkdirSync(salida, { recursive: true });
  for (const t of tomas) {
    const f = join(salida, `${t.nombre}.jpg`); rmSync(f, { force: true }); // que nunca quede una foto vieja haciéndose pasar por nueva
    try { writeFileSync(f, Buffer.from((await corre(`(${retrata})(${JSON.stringify({ clave, mide, ...t })})`)).split(',')[1], 'base64')); console.log(f); }
    catch (e) { mal++; console.error(`No salió ${t.nombre}: ${e.message}`); }
  }
  if (errores.length) { mal++; console.error('Errores de la página:\n' + errores.join('\n')); }
  await Promise.race([manda('Browser.close').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // a veces cierra sin contestar
} catch (e) { mal++; console.error(e.message); } finally {
  navegador?.kill(); await Promise.race([servidor.close(), new Promise((r) => setTimeout(r, 3000))]);
  await new Promise((r) => setTimeout(r, 400)); try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome aún la suelta; es temporal */ }
}
process.exit(mal ? 1 : 0);
