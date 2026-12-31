// Los conjuros de los cuatro héroes, en la plazoleta o en el bosque. Cada plano dice quién lanza qué y desde dónde se ve.
import { viaje } from '/trailer/reloj.js';
import { armar, reloj } from '/trailer/plaza.js';
export { reloj };
/** Varias cámaras seguidas: [[segundo en que entra, cámara], …] */
export const cortes = (...l) => (t) => { const i = l.findLastIndex(([s]) => t >= s); return l[Math.max(0, i)][1](t - Math.max(0, l[Math.max(0, i)][0])); };
export function crear(E, O) {
  const en = (v) => [v[0] + O[0], v[1] + O[1], v[2] + O[2]], cam = (de, a, lente = 30, rueda = 0) => ({ de: en(de), a: en(a), lente, rueda });
  const vaya = (de, a, seg, o) => viaje(cam(...de), cam(...a), seg, o);
  /** `ritmo` es la cámara lenta: [[desde, hasta, velocidad], …] en segundos del plano. */
  const lanza = (heroe, args, camara, { seg, antes = 0, ritmo = [], mortales = [], ...mas } = {}) => ({ seg, antes, empieza() {
    Object.assign(E, { luz: 1, expone: 1.4, zoom: true, tiembla: 1, cada: null, clave: 90, borde: 120 }, mas); E.campo.temblor = 0; E.ritmo = (t) => ritmo.find(([a, b]) => t >= a && t < b)?.[2] ?? 1;
    E.mortales(...mortales); E.lanzar(heroe, ...args); E.camara = (t) => camara(Math.max(0, t - antes)); return seg ?? E.campo.fin + .4;
  } });
  return { cam, vaya, lanza };
}
export { armar };
