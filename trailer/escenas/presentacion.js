// La niebla, la cuerda, la campana y el puente: las tomas de la presentación del juego, con el tiempo del tráiler. Al final, la portada.
import { reloj, llevar, mezcla, suave } from '/trailer/reloj.js';
import { Sombra } from '/src/mundo/criaturas.ts';
const planos = {};
let M, cam = () => null;
export async function preparar() {
  M = await import('/src/mundo/recorrido.ts'); pueblo.recorrido.alCambiar = () => {}; pueblo.cuidarRitmo = () => {};
  window.__antes = (dt) => { reloj.t += dt; }; llevar(pueblo.compositor, pueblo.camara, (t) => cam(t));
}
/** La toma `j` de la parada `i`, que dura `seg`. */
const toma = (i, j, seg, desde = 0) => ({ seg, empieza() {
  if (!pueblo.recorrido.activo) pueblo.presentar(); cam = () => null;
  const r = pueblo.recorrido, c = [...M.cortes(M.paradas[i]), 1], D = (seg + .4) / (c[j + 1] - c[j]);
  r.sola = false; r.tarda = () => D; r.i = i; r.j = -1; r.t = c[j] * D + .001 + desde;
} });
Object.assign(planos, { marcha: toma(0, 0, 5.9), manos: toma(0, 1, 3.4), suelta: toma(0, 2, 4.6), campana: toma(3, 0, 5.4), puente: toma(3, 1, 6.3) });
// «Y la niebla no está vacía»: el juego ya saca aquí a las criaturas. Una copia congelada de antes todavía tiene figuras humanas, y se cambian.
const acecho = toma(1, 0, 4.4);
let salen = null;
const en = (donde, cual, como) => { const s = new Sombra(cual, { ancho: 1280, ...como }); s.malla.position.set(...donde); return s; };
planos.silueta = { seg: 4.4, empieza() {
  acecho.empieza(); let viejas = null; pueblo.escena.traverse((o) => { if (o.geometry?.getAttribute?.('aSale')) viejas = o; });
  if (!viejas) { cam = () => null; return; }
  const paraje = viejas.parent; viejas.count = 0;
  salen ??= [
    [en([-8.6, .7, -14], 'farolero', { alto: 4.3 }), .8, 1.1, (t) => ({ farol: suave((t - .1) / .7) })],
    [en([13.6, 1.1, -19], 'bestia', { alto: 3.6, pies: .3 }), 1.5, .9, (t) => ({ anda: .35 })],
    [en([-5, 1.1, -25], 'espinoso', { alto: 4.6 }), 1.9, .9, () => ({})],
    [en([7, 1.2, -23], 'lavandera', { alto: 3.7, voltea: true, pies: 1 }), 2.3, .9, () => ({})],
    [en([2.2, 6.6, -40], 'mortaja', { alto: 6.9, pies: .1, fuerza: .9 }), 2.5, 1.2, (t) => ({ abre: mezcla(.3, 1, suave((t - 2.6) / 1.3)) - .04 * Math.sin(t * 2.4) })],
  ].map(([s, desde, tarda, como]) => { paraje.add(s.malla); return (t) => s.poner(t, (t - desde) / tarda, como(t)); });
  cam = (t) => { salen.forEach((f) => f(t)); return null; };
} };
planos.portada = { seg: 17, antes: 1, empieza() {
  pueblo.portada(); const c = pueblo.camara, v = pueblo.vista; let d0 = null;
  cam = (t) => { d0 ??= { p: c.position.toArray(), d: c.getWorldDirection(c.position.clone()).toArray(), f: c.fov }; const k = Math.min(1, t / 17); return { de: d0.p.map((x, i) => x + d0.d[i] * mezcla(-.9, 1.1, k * .7 + suave(k) * .3)), a: d0.p.map((x, i) => x + d0.d[i] * 60 - (i === 1 ? 5.2 : 0)), lente: d0.f * 1.1 }; };
} };
export { planos };
