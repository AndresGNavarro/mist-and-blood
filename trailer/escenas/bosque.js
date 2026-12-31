// En el bosque tomado por la niebla, frente al arco del santuario.
import { armar, crear, cortes } from '/trailer/escenas/conjuros.js';
export const planos = {};
export async function preparar() {
  const [x, z] = window.__sitio ?? [2, -13.856], O = [x, bosque.piso(x, z) + .02, z]; bosque.niebla.segundos = 99;
  const E = (window.E = await armar(bosque, O)); const { vaya, lanza } = crear(E, O); for (const m of bosque.marcas) m.visible = false;
  planos.b_punta = lanza('ballestera', ['punta'], cortes([0, vaya([[1.2, 3.0, 2.6], [0, .6, 0], 38, .1], [[2.3, 1.5, 2.3], [0, 1.1, 0], 38, 0], 1.3)], [1.28, vaya([[-1.7, 1.75, 1.3], [2.6, 1.1, 0], 38], [[-1.5, 1.7, 1.2], [2.8, 1.1, 0], 38], 1)], [1.84, vaya([[3.9, .5, 4.2], [2.3, 1.2, 0], 40, -.05], [[3.7, .55, 3.8], [2.5, 1.2, 0], 40, 0], 1.6)]), { seg: 3.6, ritmo: [[1.84, 2.6, .5]] });
  planos.b_cerco = lanza('cronista', ['cerco'], cortes([0, vaya([[2.2, .5, 2.0], [0, 1.4, 0], 38, -.05], [[1.2, .6, 2.5], [0, 1.45, 0], 38, 0], 1.7)], [1.6, vaya([[4.0, 3.6, 4.6], [.6, .5, 0], 42, .06], [[3.2, 4.1, 5.0], [.6, .4, 0], 42, 0], 2)]), { seg: 4 });
  planos.b_crecida = lanza('cronista', ['crecida'], cortes([0, vaya([[-.2, 4.4, 2.0], [.5, .1, 0], 40, .12], [[.7, 3.8, 2.2], [.8, .2, 0], 40, 0], 1.7)], [1.72, vaya([[.6, .45, 4.8], [1.2, 1.35, 0], 42, -.05], [[1.1, .5, 4.3], [1.3, 1.35, 0], 42, 0], 1.8)]), { seg: 4 });
  planos.b_cadena = lanza('velada', ['cadena'], vaya([[.9, 1.1, 4.8], [1.8, 1.3, 0], 38], [[1.2, 1.1, 4.5], [1.8, 1.3, 0], 38], 3), { seg: 2.6 });
  planos.b_roca = lanza('baluarte', ['roca'], cortes([0, vaya([[.2, .4, 5.4], [-.1, 1.7, 0], 46, .05], [[1.2, .4, 4.4], [1.3, 1.3, 0], 44, 0], 2)], [2.1, vaya([[3.4, 2.7, 3.0], [1.8, .6, 0], 38], [[2.5, 2.5, 3.4], [1.8, .6, 0], 38], 1.5)]), { seg: 3.8, ritmo: [[2.1, 2.8, .6]] });
  planos.b_vendaval = lanza('cronista', ['vendaval'], cortes([0, vaya([[-2.3, 1.6, 1.8], [2.6, 1.2, 0], 40], [[-2.0, 1.55, 1.6], [2.8, 1.2, 0], 40], 2)], [2.06, vaya([[1.8, .5, 4.6], [3.1, 1.4, 0], 44, .06], [[2.3, .5, 4.3], [3.2, 1.4, 0], 44, 0], 1.6)]), { seg: 3.6 });
  // Los cuatro, uno por uno y quietos, para presentarlos por su nombre.
  for (const [n, de, a, hacia] of [['baluarte', [2.7, .75, 1.0], [0, 1.4, 0], 0], ['ballestera', [2.5, .95, .9], [0, 1.4, 0], 0], ['cronista', [2.4, .95, .9], [0, 1.42, 0], 0], ['velada', [2.4, .95, .9], [0, 1.42, 0], 0]]) planos['cara_' + n] = { seg: 2.6, antes: .5, empieza() {
    Object.assign(E, { luz: 1, expone: 2, clave: 150, borde: 260, zoom: false, tiembla: 0, cada: null, ritmo: () => 1 }); E.campo.elegir(n); for (const m of E.campo.munecos) m.raiz.visible = false;
    const v = vaya([de, a, 34], [de.map((x, i) => a[i] + (x - a[i]) * .84), a, 34], 3.1); E.camara = (t) => v(t);
  } };
}
