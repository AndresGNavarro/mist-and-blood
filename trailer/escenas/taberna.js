// Dentro de La Barcaza: suena el golpe, se apagan las velas y bajo las capas brilla el acero.
import { reloj, llevar, viaje } from '/trailer/reloj.js';
export const planos = {};
let cam = () => null, pausa = false;
export async function preparar() {
  window.__antes = (dt) => { reloj.t += dt; }; const a = taberna.apertura; a.sola = false; a.alCambiar = () => {}; a.tarda = () => Infinity;
  const suena = taberna.musica ?? window.musica; if (suena) suena.sonar = async (n, fuerza = 1, rapidez = 1) => { reloj.sonidos.push({ t: reloj.t, tipo: 'suelto', n, fuerza, rapidez }); };
  void taberna.comenzar(); llevar(taberna.compositor, taberna.camara, (t) => cam(t));
}
const hasta = async (que) => { const { momentos } = await import('/src/mundo/apertura.ts'), i = momentos.findIndex((m) => m.pasa?.includes(que)), a = taberna.apertura; if (!a.activa) a.empezar(); if (a.i >= i) { a.empezar(); } while (a.i < i) a.seguir(); a.r.frases.mostrar(null); };
planos.golpe = { seg: 5, async empieza() { cam = () => null; await hasta('golpe'); } };
planos.velas = { seg: 4.4, async empieza() { await hasta('soplo'); } };
planos.aceros = { seg: 6, async empieza() { await hasta('acero'); } };
planos.capa = { seg: 4.5, antes: 1.2, async empieza() { await hasta('miradas'); } };
