// En la plazoleta de La Junquera.
import { armar, crear, cortes } from '/trailer/escenas/conjuros.js';
export const planos = {};
export async function preparar() {
  pueblo.niebla.segundos = 99; const O = [-4, 0.02, -3.46], E = (window.E = await armar(pueblo, O)); const { vaya, lanza } = crear(E, O);
  // Cosecha de ceniza: la carga va muy lenta, para que quepa el tercer verso. El golpe cae a los 5.7 segundos y desde arriba se ve encenderse el suelo.
  planos.p_cosecha = lanza('baluarte', ['cosecha', 'superior', 3, 0], cortes(
    [0, vaya([[2.3, .5, 2.9], [0, 1.35, 0], 34, -.04], [[2.6, .55, 1.9], [0, 1.4, 0], 32, -.02], 2.4)],
    [2.05, vaya([[-.6, 4.6, 1.9], [.1, .2, 0], 38, .1], [[.5, 3.9, 1.7], [.1, .3, 0], 38, -.06], 1.9)],
    [3.8, vaya([[1.5, .35, 2.2], [-.05, 1.35, 0], 38, .06], [[1.05, .45, 1.65], [-.05, 1.5, 0], 38, 0], 1.9)],
    [5.62, vaya([[.7, 5.4, 1.9], [.45, 0, 0], 42, .12], [[.5, 6.9, 2.3], [.35, 0, 0], 42, 0], 1.3)],
    [6.85, vaya([[3.6, .55, 3.9], [.6, .85, 0], 40], [[3.0, .7, 3.5], [.6, .9, 0], 40], 2)]), { antes: 1.75, seg: 8, ritmo: [[1.75, 5.95, .3]] });
  // El Baluarte dice el segundo verso: primero de espaldas y luego de frente. El conjuro todavía no empieza.
  planos.p_recita = { seg: 4.8, antes: .5, empieza() {
    Object.assign(E, { luz: 1, expone: 1.7, clave: 110, borde: 180, zoom: false, tiembla: 0, cada: null, ritmo: () => 1 }); E.campo.temblor = 0; E.mortales(); E.campo.elegir('baluarte');
    const mira = cortes([0, vaya([[-2.4, .5, 1.9], [1.3, 1.35, 0], 40, .05], [[-1.8, .55, 2.2], [1.3, 1.35, 0], 40, 0], 2.6)], [2.12, vaya([[2.1, .7, 1.7], [0, 1.45, 0], 32, -.04], [[1.35, .85, 1.45], [0, 1.52, 0], 32, 0], 2.7)]); E.camara = (t) => mira(Math.max(0, t - .5));
  } };
  planos.p_erupcion = lanza('baluarte', ['erupcion'], cortes(
    [0, vaya([[1.9, .4, 2.3], [0, 1.4, 0], 32, .05], [[.9, .5, 2.2], [0, 1.5, 0], 32, 0], 1.3)],
    [1.22, vaya([[1.9, .35, 4.4], [.1, 1.75, 0], 46, -.05], [[1.1, .4, 4.1], [.1, 1.8, 0], 46, 0], 1.6)],
    [2.55, vaya([[3.2, 3.9, 4.2], [.3, .9, 0], 42, 0], [[1.4, 3.4, 4.8], [.3, 1.0, 0], 42, 0], 1.6)],
    [4.0, vaya([[1.7, .4, 3.4], [.1, 1.5, 0], 36], [[1.2, .5, 2.7], [0, 1.6, 0], 36], 2.4)]), { seg: 6.8, mortales: [0, 1, 2, 3], ritmo: [[1.75, 3.9, .5]] });
  planos.p_alud = lanza('baluarte', ['alud'], cortes([0, vaya([[3.2, 1.0, 3.2], [1.0, 1.35, 0], 40, .05], [[2.8, .9, 2.9], [1.1, 1.35, 0], 40, 0], 1.6)], [1.66, vaya([[2.2, 2.9, 3.7], [1.2, .55, 0], 38], [[2.0, 2.6, 3.3], [1.3, .55, 0], 38], 1.5)]), { seg: 3.4 });
  planos.p_temblor = lanza('baluarte', ['temblor'], cortes([0, vaya([[2.1, .3, 2.3], [.5, .8, 0], 40, -.05], [[1.9, .3, 2.0], [.6, .7, 0], 40, 0], 1.2)], [1.2, vaya([[1.2, 3.4, 2.2], [.95, .3, 0], 40, .1], [[1.4, 4.2, 2.8], [.95, .3, 0], 40, 0], 1.6)]), { seg: 3.6 });
  planos.p_lengua = lanza('cronista', ['lengua'], cortes([0, vaya([[2.3, .5, 1.3], [0, 1.45, 0], 38, -.05], [[1.4, .6, 2.2], [0, 1.5, 0], 38, 0], 1.7)], [1.66, vaya([[-2.6, 1.9, 1.6], [3, 1.2, -.2], 42], [[-2.2, 1.7, 1.4], [3, 1.2, -.2], 42], 1)], [2.4, vaya([[2.2, 3.3, 5.6], [2.4, .7, 0], 42, -.05], [[3.0, 2.8, 5.0], [2.9, .8, 0], 42, 0], 1.6)]), { seg: 4.4 });
  planos.p_velo = lanza('velada', ['velo'], cortes([0, vaya([[-1.0, 5.2, 2.0], [.3, 0, 0], 40, .16], [[.6, 4.3, 2.0], [.3, .2, 0], 40, 0], 1.6)], [1.52, vaya([[2.5, .65, 3.9], [.5, 1.2, 0], 40, -.04], [[1.9, .7, 3.6], [.5, 1.2, 0], 40, 0], 1.1)], [2.5, vaya([[2.6, 2.7, 3.2], [.35, .75, 0], 40, .05], [[1.6, 2.4, 3.6], [.3, .8, 0], 40, 0], 1.6)]), { seg: 4.2, ritmo: [[1.75, 2.3, .55]] });
  planos.p_volver = lanza('velada', ['volver'], cortes([0, vaya([[.2, 3.6, 3.4], [.7, .4, 0], 40, .08], [[1.2, 3.2, 3.6], [1.3, .4, 0], 40, 0], 2)], [2.02, vaya([[2.7, .5, 4.9], [3.1, 1.55, 0], 42, -.05], [[2.2, .6, 4.2], [3.1, 1.55, 0], 42, 0], 1.8)]), { seg: 4.2, ritmo: [[2.2, 3.2, .6]] });
  planos.p_lluvia = lanza('ballestera', ['lluvia'], cortes([0, vaya([[1.7, .7, 2.6], [0, 1.5, 0], 34], [[1.5, .7, 2.4], [0, 1.6, 0], 34], 2)], [1.95, vaya([[5, .8, 4.0], [4.6, 1.1, 0], 40], [[4.8, .8, 3.6], [4.6, 1.1, 0], 40], 2)]), { seg: 3.8 });
}
