import * as THREE from 'three';
import type { AccionEnemiga, Rival } from '../reglas/enemigos.ts';
import { hacia, lugar, parejo, sale, vaiven, type Actor, type Campo } from './campo.ts';
import { HUESO } from './efectos.ts';
import { esquirlas } from './estelas.ts';
import { ADELANTE } from './habilidades.ts';
import { limitar, suave } from './ruido.ts';
import { lazo } from './utileria.ts';

/** Lo que pasa en el campo cuando un bandido usa una habilidad contra los héroes. Devuelve cuántos segundos dura. */
type Asalto = (c: Campo, a: AccionEnemiga) => number;

// Los segundos de salida y contacto son los de arte3d/habilidades_bandidos.py.
const ROJO = new THREE.Color('#e8563e'), ACERO = new THREE.Color('#b9c6d6');
const PASO: Record<Rival, number> = { bandido: 1.45 / .92, jefe: 1.54 / 1.05 }; // metros por segundo al caminar
const pecho = (o: Actor) => o.raiz.position.clone().setY(1.15);

/** Se inclina hacia donde lo empujan y se endereza. */
function tambalea(c: Campo, o: Actor, d: THREE.Vector3, t: number, cuanto = .2): void {
  c.tramo(t, .5, (k) => { const f = Math.sin(Math.PI * Math.sqrt(k)) * cuanto; o.raiz.rotation.set(d.z * f, 0, -d.x * f); });
}
/** Un golpe en el segundo `t`: chispa, sacudida y el daño en letras. */
function hiere(c: Campo, o: Actor, t: number, valor: number, d = ADELANTE): void {
  tambalea(c, o, d, t, .1 + .05 * valor);
  c.en(t, () => {
    const p = pecho(o).addScaledVector(d, -.3), e = c.efectos;
    e.estallido(p, ROJO, .4 + .16 * valor); esquirlas(e, p, ROJO, .6 + .3 * valor); e.alumbrar(p, ROJO, 7, .35);
    c.temblar(.016 * valor); c.decir(`−${valor}`, o.raiz, 2.05, valor > 1 ? 'golpe-2' : '');
  });
}
/** Camina una casilla hasta la suya y devuelve en qué segundo llega. */
function llega(c: Campo, quien: Rival, animacion = 'caminar'): number {
  const { yo, efectos } = c, dura = 2 / PASO[quien];
  c.en(.05, () => yo.heroe.hacer(animacion, animacion));
  c.mueve(yo.raiz, lugar(0, 0), .05, dura, parejo);
  if (animacion === 'caminar') for (let t = .4; t < dura; t += .45) c.en(t, () => efectos.polvo(yo.raiz.position, 4, .2));
  return dura + .05;
}
/** El garfio vuela en la punta de la cuerda y se queda prendido. */
function garfio(c: Campo, de: () => THREE.Vector3, a: () => THREE.Vector3, vuelo: number, dura: number): void {
  const g = new THREE.Group(), acero = new THREE.MeshStandardMaterial({ color: ACERO, metalness: .5, roughness: .4 });
  const curva = new THREE.Mesh(new THREE.TorusGeometry(.11, .024, 6, 16, 4), acero), asta = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .2, 6), acero);
  curva.position.x = .11; asta.rotation.z = Math.PI / 2; g.add(curva, asta);
  c.efectos.agregar(g, dura, (_, t) => {
    const k = limitar(t / vuelo);
    g.position.lerpVectors(de(), a(), k); g.rotation.set(Math.PI / 2 * k, 0, 9 * (1 - k)); g.scale.setScalar(1.25 * (1 - suave(dura - .34, dura - .2, t)));
  });
}

const BANDIDO: Record<string, Asalto> = {
  golpe(c, a) {
    c.situar({ yo: [-1, 0], aliados: [[], [1, 0]], lejos: 1.05 });
    const t = llega(c, 'bandido'), [, o] = c.aliados;
    c.en(t, () => c.yo.heroe.hacer('golpe')); c.estocada(.85, t + .26, t + .44, t + .76, t + 1.2);
    hiere(c, o, t + .48, a.golpe);
    return t + 2;
  },
  gancho(c, a) {
    const { yo, efectos } = c;
    c.situar({ aliados: [[], [], [a.alcance, 0]], lejos: 1.5, mira: 2.6 });
    const [, , o] = c.aliados, prende = () => pecho(o).addScaledVector(ADELANTE, -.24);
    yo.heroe.hacer('gancho');
    c.en(1.1, () => { lazo(efectos, () => yo.izquierda, prende, .26, 1.24, 'cuerda'); garfio(c, () => yo.izquierda, prende, .26, 1.24); });
    hiere(c, o, 1.36, a.golpe);
    c.mueve(o.raiz, lugar(a.alcance - a.atrae!, 0), 1.5, .5, sale); tambalea(c, o, ADELANTE.clone().negate(), 1.5, .34);
    c.emitir(1.5, .45, () => efectos.polvo(o.raiz.position, 1, .2));
    c.en(1.6, () => c.decir(`Lo atrae ${a.atrae}`, o.raiz));
    return 3.3;
  },
  traicion(c, a) {
    const { yo, efectos } = c;
    c.situar({ yo: [-1, 0], aliados: [[], [], [], [1, 0]], lejos: 1.05 });
    const o = c.aliados[3], cae = lugar(0, 0).addScaledVector(ADELANTE, .95);
    o.heroe.mirar(Math.PI / 2, true); // está de espaldas: no lo ve venir
    const t = llega(c, 'bandido', 'sigilo');
    c.en(t, () => yo.heroe.hacer('traicion'));
    c.mueve(yo.raiz, cae, t + .66, .48, parejo); c.en(t + .66, () => efectos.polvo(yo.raiz.position, 9, .3));
    hiere(c, o, t + 1.13, a.golpe + a.solo!); c.en(t + 1.14, () => efectos.polvo(cae, 12, .35));
    c.mueve(yo.raiz, lugar(0, 0), t + 1.62, .5); // vuelve a su casilla
    c.en(t + 1.55, () => { o.heroe.mirar(-Math.PI / 2); c.decir(`Sin aliados +${a.solo}`, o.raiz); });
    return t + 2.9;
  },
};

const JEFE: Record<string, Asalto> = {
  golpe(c, a) {
    c.situar({ yo: [-1, 0], aliados: [[], [1, 0], [0, -1]], lejos: 1.2, mira: .8 }); // nadie del lado de la cámara, para que se vea el giro
    const t = llega(c, 'jefe');
    c.en(t, () => c.yo.heroe.hacer('golpe'));
    c.aliados.slice(1, 3).forEach((o, i) => hiere(c, o, t + .84 + i * .08, a.golpe, o.raiz.position.clone().normalize()));
    c.en(t + .84, () => c.efectos.polvo(c.yo.raiz.position, 16, .9));
    return t + 2.6;
  },
  empellon(c, a) {
    c.situar({ yo: [-1, 0], aliados: [[1, 0]], lejos: 1.75, mira: 3.6 });
    const t = llega(c, 'jefe'), [o] = c.aliados, { efectos } = c;
    c.en(t, () => c.yo.heroe.hacer('empellon')); c.estocada(.85, t + .48, t + .64, t + 1, t + 1.55);
    hiere(c, o, t + .64, a.golpe);
    c.mueve(o.raiz, lugar(1 + a.empuja!, 0), t + .66, .5, sale); c.emitir(t + .68, .4, () => efectos.polvo(o.raiz.position, 1, .22));
    c.en(t + .95, () => c.decir(`Lo empuja ${a.empuja}`, o.raiz));
    return t + 2.5;
  },
  soga(c, a) {
    const { yo, efectos } = c;
    c.situar({ aliados: [[], [], [2, 0]], lejos: 1.3, mira: 2 });
    const [, , o] = c.aliados;
    yo.heroe.hacer('soga');
    c.en(1.2, () => lazo(efectos, () => yo.izquierda, () => o.raiz.position.clone().setY(.78).addScaledVector(ADELANTE, -.42), .28, 2.3, 'soga'));
    hiere(c, o, 1.48, a.golpe); tambalea(c, o, ADELANTE.clone().negate(), 1.98, .24);
    c.en(2.05, () => c.decir('Atado', o.raiz));
    c.tramo(2.5, .95, (k) => { o.raiz.rotation.z = .05 * Math.sin(k * 6 * Math.PI) * (1 - k); }); // forcejea
    return 4;
  },
  llamar(c, a) {
    const { yo, efectos } = c, { golpe } = a.llama!, corre = 4 / 2.5;
    c.situar({ aliados: [[2, 0]], banda: [[3, -3], [3, 3]], lejos: 1.75, mira: 2.4 });
    const [o] = c.aliados, boca = () => yo.pecho.setY(1.78);
    yo.heroe.hacer('llamar');
    for (const t of [.42, .74, 1.06]) c.en(t, () => { const p = yo.raiz.position.clone().add(new THREE.Vector3(.3, 0, .45)); efectos.onda(p, 1.1, .5, HUESO, .5); efectos.polvo(p, 7, .2); c.temblar(.014); });
    c.en(1.52, () => { efectos.voces(boca(), hacia(yo.raiz.position, o.raiz.position), 4.6, .6, HUESO); c.decir('¡Fiu!', yo.raiz, 2.4); });
    c.banda.forEach((b, i) => {
      const fin = lugar(2, i ? 1 : -1), t = 1.75 + i * .16, d = o.raiz.position.clone().sub(fin).normalize();
      b.heroe.mirar(hacia(b.raiz.position, fin), true);
      c.en(t, () => b.heroe.caminar(2.3)); c.mueve(b.raiz, fin, t, corre, vaiven);
      c.emitir(t, corre, (k) => { if (Math.floor(k * 96) % 12 === 0) efectos.polvo(b.raiz.position, 2, .2); });
      c.en(t + corre, () => { b.heroe.mirar(hacia(fin, o.raiz.position)); b.heroe.hacer('golpe'); });
      const p = t + corre + .28; c.mueve(b.raiz, fin.clone().addScaledVector(d, .5), p, .18); c.mueve(b.raiz, fin, p + .5, .4);
      hiere(c, o, t + corre + .48, golpe, d);
    });
    return 5.4;
  },
};

export const ASALTOS: Record<Rival, Record<string, Asalto>> = { bandido: BANDIDO, jefe: JEFE };
