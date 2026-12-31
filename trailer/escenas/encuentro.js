// La Junquera con niebla: la capilla sin campana, la banda en la plazoleta y los cuatro héroes de frente.
import * as THREE from 'three';
import { encuadrar } from '/src/mundo/encuadre.ts';
import { paradas } from '/src/mundo/recorrido.ts';
import { abrirHuecos } from '/src/mundo/tinta.ts';
import { piso } from '/src/mundo/terreno.ts';
import { reloj, llevar, viaje, entre, mezcla, suave } from '/trailer/reloj.js';
import { Sombra } from '/src/mundo/criaturas.ts';
export const planos = {};
let cam = () => null, fija = false; // `fija` abre huecos en los techos que tapan al grupo: solo hace falta en el tablero
export async function preparar() {
  window.__antes = (dt) => { reloj.t += dt; }; pueblo.cuidarRitmo = () => {}; llevar(pueblo.compositor, pueblo.camara, (t) => cam(t));
  Object.defineProperty(pueblo.vista, 'fija', { get: () => fija, configurable: true });
  pueblo.encuentro.sonar = (n, fuerza = 1, rapidez = 1) => reloj.sonidos.push({ t: reloj.t, tipo: 'suelto', n, fuerza, rapidez });
  pueblo.encuentro.narrador = { decir() {}, tarda: () => 0 }; for (const e of document.querySelectorAll('body > *:not(canvas)')) e.style.visibility = 'hidden';
}
const niebla = (s) => { pueblo.niebla.segundos = s; }, lejos = () => { fija = false; pueblo.hueco = 0; pueblo.figuras.forEach((f) => { f.position.y = -60; }); };
/** El mismo encuadre de la presentación, para que se note qué cambió. */
const misma = (i, j, seg) => (t) => () => { const { de, a, tope } = paradas[i].tomas[j], k = Math.min(1, t / seg), m = (n) => mezcla(de[n], a[n], k); encuadrar(pueblo.camara, { mira: entre(de.mira, a.mira, k), giro: m('giro'), alza: m('alza'), lejos: m('lejos') }, t, true, 0, tope); };
planos.sincampana = { seg: 5, empieza() { niebla(.2); lejos(); cam = misma(3, 0, 5); } };
// «Y la niebla cruzó»: con ella llegan las criaturas a la otra orilla. La bestia pasa detrás de la cerca y algo de pie se acerca al puente.
let llegan = null;
planos.cruza = { seg: 5.5, empieza() {
  niebla(0); lejos(); const vista = misma(3, 1, 5.5), tinta = new THREE.Color().setRGB(.004, .010, .034), pon = (s, x, z) => s.malla.position.set(x, piso(x, z), z);
  if (!llegan) {
    const nace = (cual, como) => { const s = new Sombra(cual, { ancho: 1280, tinta, pies: .5, ...como }); s.malla.rotation.y = Math.PI + .14; s.malla.renderOrder = 4; pueblo.escena.add(s.malla); return s; };
    llegan = { bestia: nace('bestia', { alto: 2.6 }), alto: nace('espinoso', { alto: 3.1 }), farol: nace('farolero', { alto: 3 }) };
  }
  cam = (t) => {
    const { bestia, alto, farol } = llegan;
    pon(bestia, mezcla(-7.6, .2, t / 5.5), 20.5); bestia.poner(t, (t - .5) / 1.2, { anda: 1 });
    pon(alto, -5.7, mezcla(19.5, 16.6, t / 5.5)); alto.poner(t, (t - 2.1) / 1.1, { anda: .8 });
    pon(farol, 4.6, 23); farol.poner(t, (t - 1.4) / 1.4, { farol: suave((t - .3) / .8) });
    return vista(t);
  };
} };
planos.jefe = { seg: 10, empieza() { niebla(99); cam = () => null; pueblo.encuentro.repetir(); } };
planos.banda = { seg: 6, empieza() { cam = () => null; } };
const quietos = () => { niebla(99); fija = false; pueblo.hueco = 0; if (pueblo.encuentro.estado !== 'listo') pueblo.encuentro.terminar(); pueblo.encuentro.tablero.visible = false; };
planos.cuatro = { seg: 6, antes: .6, empieza() {
  quietos(); pueblo.encuentro.alumbra = new THREE.Vector3(3.6, 0, -3.3);
  // La tormenta solo cubre un trozo del cielo: aquí se gira para que quede detrás de los cuatro.
  const nubes = pueblo.tormenta.malla, c = nubes.geometry.getAttribute('position'); nubes.rotation.y = Math.atan2(c.getX(20), -c.getZ(20)) - Math.PI / 2;
  // En sus casillas unos tapan a otros. Para la foto se abren en abanico.
  [[4, -3.55], [5.1, -4.75], [4.9, -2.35], [5.7, -1.2]].forEach(([x, z], i) => { pueblo.figuras[i].position.set(x, .02, z); pueblo.heroes.get(i).mirar(-Math.PI / 2, true); });
  cam = viaje({ de: [-1.9, .7, -2.9], a: [6, 1.2, -3.05], lente: 30 }, { de: [.1, .8, -2.95], a: [6, 1.15, -3.05], lente: 30 }, 6);
} };
planos.tablero = { seg: 16.9, antes: 1, empieza() {
  niebla(99); fija = true; pueblo.hueco = 1; pueblo.encuentro.terminar(); pueblo.encuentro.tablero.visible = true; pueblo.encuentro.alumbra = new THREE.Vector3(3.6, 0, -3.4);
  const de = [15.089, 27.569, 18.632], a = [-.434, 0, -3.116]; // la misma vista que usa la maqueta de la interfaz
  const { camara: k, compositor: q, escena } = pueblo, densa = escena.fog.density; escena.fog.density = densa * .42; // de tan lejos, la bruma borraba las casillas
  cam = () => () => { k.clearViewOffset(); k.position.set(...de); k.up.set(0, 1, 0); k.lookAt(...a); k.fov = 24; k.zoom = 1; k.updateProjectionMatrix(); k.updateMatrixWorld(); abrirHuecos(k, pueblo.figuras.map((f) => f.position), 1, q.readBuffer.width, q.readBuffer.height); };
  window.__antes = (dt) => { reloj.t += dt; const c = pueblo.camara, q = (p, y) => { const v = p.clone(); v.y += y; v.project(c); return [Math.round((v.x + 1) * 960), Math.round((1 - v.y) * 540)]; }; window.__puntos = { heroes: pueblo.figuras.map((f) => [q(f.position, 0), q(f.position, 1.7)]), banda: pueblo.encuentro.banda.map((b) => [b.puesto.quien, q(b.raiz.position, 0), q(b.raiz.position, 1.7)]) }; };
} };
