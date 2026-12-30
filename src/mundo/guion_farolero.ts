import * as THREE from 'three';
import { lugar, parejo, type Actor, type Campo } from './campo.ts';
import { HUESO } from './efectos.ts';
import { esquirlas } from './estelas.ts';
import { ADELANTE } from './habilidades.ts';

/** Lo que El Farolero sabe hacer en el patio. Son movimientos: todavía no tiene reglas, así que nada dice cuánto daña. */
export const GESTOS = { reposo: 'Al acecho', caminar: 'Caminar', senuelo: 'Señuelo', desplegar: 'Desplegar alas', golpe: 'Picotazo' };
export type Gesto = keyof typeof GESTOS;

// Los segundos de salida y contacto son los de arte3d/habilidades_farolero.py.
const PASO = 1.70 / 1.55; // metros por segundo al caminar
const ROJO = new THREE.Color('#e8563e');

/** El aire que empujan las alas al abrirse. */
function aletazo(c: Campo, t: number, fuerza = 1): void {
  c.en(t, () => {
    const p = c.yo.raiz.position.clone();
    c.efectos.onda(p, 2.6 * fuerza, .6, HUESO, .45); c.efectos.polvo(p, Math.round(20 * fuerza), .9); c.temblar(.014 * fuerza);
  });
}
/** Alguien retrocede, asustado o herido. */
function recula(c: Campo, o: Actor, t: number, metros: number): void {
  c.mueve(o.raiz, o.raiz.position.clone().addScaledVector(ADELANTE, metros), t, .32);
  c.tramo(t, .5, (k) => { o.raiz.rotation.z = -.2 * Math.sin(Math.PI * Math.sqrt(k)); });
}

export const FAROLERO: Record<Gesto, (c: Campo) => number> = {
  reposo(c) { c.situar({ lejos: 1.15, mira: 0 }); return 5; },
  caminar(c) {
    const { yo } = c, dura = 6 / PASO;
    c.situar({ yo: [-2, 0], lejos: 1.3, mira: .4 });
    yo.heroe.hacer('caminar', 'caminar'); c.mueve(yo.raiz, lugar(1, 0), 0, dura, parejo); c.en(dura, () => yo.heroe.reposar());
    return dura + .6;
  },
  senuelo(c) {
    c.situar({ aliados: [[], [], [3, 0]], lejos: 1.45, mira: 2.4 });
    const [, , o] = c.aliados;
    c.yo.heroe.hacer('senuelo');
    c.en(1.3, () => o.heroe.hacer('caminar', 'caminar')); c.mueve(o.raiz, lugar(2, 0), 1.3, 1.9, parejo); c.en(3.2, () => o.heroe.reposar()); // la luz atrae al viajero
    return 5.2;
  },
  desplegar(c) {
    c.situar({ aliados: [[], [], [1, 0]], lejos: 1.35, mira: 1 });
    c.yo.heroe.hacer('desplegar'); aletazo(c, .8); recula(c, c.aliados[2], .92, .7);
    return 3.4;
  },
  golpe(c) {
    const { yo, efectos } = c, [, , o] = c.aliados;
    c.situar({ aliados: [[], [], [1, 0]], lejos: 1.25, mira: 1 });
    yo.heroe.hacer('golpe'); aletazo(c, .48, .8); c.estocada(.15, .78, .98, 1.3, 2);
    c.en(1, () => {
      const p = yo.mano;
      efectos.estallido(p, ROJO, .34); esquirlas(efectos, p, ROJO, .8); efectos.alumbrar(p, ROJO, 3, .3); c.temblar(.022);
    });
    recula(c, o, 1, .3);
    return 2.6;
  },
};
