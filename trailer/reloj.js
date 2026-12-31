// El segundo que lleva el plano y lo que ha sonado en él.
export const reloj = { t: 0, sonidos: [] };
/** Coloca la cámara justo antes de dibujar. `cam()` devuelve { de, a, lente, rueda } o nada. */
export function llevar(compositor, camara, cam) {
  const dibuja = compositor.render.bind(compositor);
  compositor.render = (...x) => {
    const q = cam(reloj.t);
    if (typeof q === 'function') { q(); camara.updateMatrixWorld(); } else if (q) { camara.clearViewOffset(); camara.position.set(...q.de); camara.up.set(Math.sin(q.rueda ?? 0), Math.cos(q.rueda ?? 0), 0); camara.lookAt(...q.a); camara.fov = q.lente ?? 30; camara.zoom = 1; camara.updateProjectionMatrix(); camara.updateMatrixWorld(); }
    dibuja(...x);
  };
}
export const mezcla = (a, b, k) => a + (b - a) * k, limitar = (x) => Math.min(1, Math.max(0, x));
export const suave = (k) => { k = limitar(k); return k * k * (3 - 2 * k); };
export const entre = (a, b, k) => a.map((v, i) => mezcla(v, b[i], k));
/** Una cámara que va de una vista a otra en `seg` segundos, con el pulso de quien la lleva. */
export const viaje = (de, a, seg, { pulso = 0.012, curva = (k) => k * .55 + suave(k) * .45 } = {}) => (t) => {
  const k = curva(limitar(t / seg)), o = (f, n) => pulso * (Math.sin(t * f + n) + .5 * Math.sin(t * f * 2.3 + n * 2));
  return { de: entre(de.de, a.de, k).map((v, i) => v + o(1.1 + i * .3, i * 2)), a: entre(de.a, a.a, k).map((v, i) => v + o(.8 + i * .2, i * 3 + 1)), lente: mezcla(de.lente ?? 30, a.lente ?? de.lente ?? 30, k), rueda: mezcla(de.rueda ?? 0, a.rueda ?? de.rueda ?? 0, k) };
};
