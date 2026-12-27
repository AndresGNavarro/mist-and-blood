import { fuerza, type Forma, type Raiz } from '../reglas/combate.ts';
import * as THREE from 'three';
import type { Accion } from '../reglas/acciones.ts';
import { entra, hacia, lugar, parejo, sale, vaiven, type Guion, type Voz } from './campo.ts';
import { AGUA, ASCUA, BRASA, BRONCE, HUESO, ORO } from './efectos.ts';
import { danio, impacto, recitar, segun, tono } from './fuerza.ts';
import { arco, cinta, enviar, espiral, esquirlas } from './estelas.ts';
import { sello } from './sellos.ts';
import { brote, huella } from './materia.ts';
import { suave } from './ruido.ts';

// Los segundos de contacto son los de arte3d/habilidades_baluarte.py: si cambias uno allá, cámbialo aquí.
export const ADELANTE = new THREE.Vector3(1, 0, 0), ARRIBA = new THREE.Vector3(0, 1, 0);
/** Cuántos puntos da un hechizo según la fuerza de la voz. */
export const puntos = (a: Accion, voz: Voz) => fuerza(a.raiz as Raiz, a.forma as Forma, (['debil', 'normal', 'potente'] as const)[voz - 1]);

/** Lo que pasa alrededor del Baluarte con cada animación. Cada guion coloca a todos y devuelve cuántos segundos dura. */
export const BALUARTE: Record<string, Guion> = {
  provocar(c, a) {
    const { yo, munecos: [m, n], efectos } = c;
    c.situar({ munecos: [[2, 0], [0, -2]], lejos: 1.25, mira: 1.6 });
    for (const o of [m, n]) o.poner(o.raiz.position, o.rumbo + 2.4); // distraídos: miran a otro lado
    yo.heroe.hacer('provocar');
    for (const t of [0.48, 0.78, 1.16]) c.en(t, () => { efectos.chispas(yo.maza, new THREE.Vector3(0.4, 0.8, 0.5), 20); efectos.onda(yo.raiz.position, 1.6, 0.5, BRONCE, 0.5); });
    const radio = a.alcance! * 2 + 0.6, dura = 0.9;
    c.en(1.5, () => {
      efectos.onda(yo.raiz.position, radio, dura, HUESO);
      for (const o of [m, n]) efectos.voces(yo.pecho, hacia(yo.raiz.position, o.raiz.position), o.raiz.position.length(), .54, BRONCE);
    });
    for (const o of [m, n]) c.en(1.5 + dura * 0.2 * (o.raiz.position.length() / 3), () => { o.rumbo = hacia(o.raiz.position, yo.raiz.position); o.sacudir(o.raiz.position.clone().normalize(), 1.6); c.decir('Provocado', o.raiz); });
    return 3.6;
  },

  alentar(c) {
    const { yo, aliados, munecos: [m], efectos } = c;
    c.situar({ munecos: [[2, 0]], aliados: [[-1, 1], [0, -1]], lejos: 1.45, mira: 1.3 });
    yo.heroe.hacer('alentar');
    c.en(0.72, () => efectos.onda(yo.raiz.position, 4.4, 0.9, HUESO, 0.6));
    for (const o of aliados.filter((a) => a.raiz.visible)) c.en(0.95, () => { espiral(efectos, o.raiz.position, HUESO, .72, .73, .22, 1.98); c.decir('Dos d20', o.raiz); efectos.soltar({ n: 26, en: () => o.raiz.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.1, (Math.random() - 0.5) * 0.9)), hacia: ARRIBA, abre: 0.1, rapidez: [0.9, 1.9], color: HUESO, tam: 0.028, dura: [0.6, 1.1], cae: 0 }); });
    c.en(1.5, () => { for (const o of aliados.filter((a) => a.raiz.visible)) o.heroe.mirar(hacia(o.raiz.position, m.raiz.position)); aliados[1].heroe.golpear(); });
    return 3.6;
  },

  plantarse(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[3, -1]], lejos: 1.15 });
    yo.heroe.hacer('plantarse', 'firme');
    c.en(0.58, () => { const p = yo.raiz.position.clone().add(new THREE.Vector3(0.5, 0, 0)); efectos.polvo(p, 26, 0.4); efectos.onda(p, 1.9, 0.6, BRONCE, 0.6); c.temblar(0.035); });
    c.en(.61, () => sello(efectos, yo.raiz.position, 'oma', yo.marca, BRONCE, 1.35, .55, { dura: 3.45 }));
    c.en(0.9, () => efectos.zona([[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]].map(([x, y]) => lugar(x, y)), 3.6));
    // Entra a una casilla vecina y ahí se queda.
    const de = lugar(3, -1), a1 = lugar(1, 0); m.rumbo = hacia(de, a1);
    c.mueve(m.raiz, a1, 1.3, 1.1, entra);
    c.en(2.4, () => { m.sacudir(a1.clone().sub(de).normalize(), 3.4); efectos.polvo(a1, 12, 0.3); c.decir('Se detiene', m.raiz); });
    c.en(3.3, () => { c.decir(`Escudo ${a.valor}`, yo.raiz); });
    c.en(4.7, () => yo.heroe.reposar());
    return 5.2;
  },

  interponer(c) {
    const { yo, munecos: [m], aliados: [o], efectos } = c;
    c.situar({ yo: [0, -1], munecos: [[2, 0]], aliados: [[0, 0]], lejos: 1.15, mira: 0.8 });
    m.rumbo = m.raiz.rotation.y = hacia(m.raiz.position, o.raiz.position);
    c.en(0.35, () => { m.sacudir(ADELANTE, 1.4); });
    const t0 = 0.35, fin = lugar(1, 0);
    c.en(t0, () => { yo.heroe.hacer('interponer'); yo.heroe.mirar(hacia(fin, m.raiz.position)); efectos.polvo(yo.raiz.position, 10); });
    c.mueve(yo.raiz, fin, t0 + 0.12, 0.34, vaiven);
    c.en(t0 + .36, () => efectos.placa(fin, Math.PI / 2, .83));
    c.embiste(m, fin, t0 + 0.64, 0.95);
    c.en(t0 + 0.64, () => { efectos.chispas(yo.escudo, m.raiz.position.clone().sub(fin).normalize().add(ARRIBA), 30); efectos.polvo(fin, 14); c.temblar(0.03); c.decir('Recibe el golpe', yo.raiz); });
    return 3;
  },

  fila(c, a, voz) {
    const { yo, aliados, munecos: [m], efectos } = c, total = puntos(a, voz);
    c.situar({ munecos: [[2, 0]], aliados: [[0, -1], [-1, 1]], lejos: 1.35, mira: 0.85 });
    const planta = recitar(c, 'fila', voz, a, { desde: 0.4, pausa: 0.95, suelta: 1.62, color: ORO, mano: () => yo.escudo })(1.62);
    c.en(planta, () => {
      if (voz > 1) efectos.polvo(yo.raiz.position.clone().add(ADELANTE.clone().multiplyScalar(.6)), 6 * voz);
      c.temblar(segun(voz, 0, .025, .07));
    });
    // Solo se reparten puntos entre quienes están en el patio.
    const todos = [yo, ...aliados.filter((a) => a.raiz.visible)];
    todos.forEach((o, i) => c.en(planta + 0.04 + i * 0.12, () => {
      const n = Math.floor(total / todos.length) + (i < total % todos.length ? 1 : 0); if (!n) return;
      const p = o.raiz.position.clone().addScaledVector(ADELANTE, i ? .15 : .45);
      const tam = segun(voz, .66, 1, 1.23), dura = segun(voz, 1.5, 2.24, 2.56);
      if (i) enviar(efectos, yo.escudo, o.pecho, ORO, .28, .56);
      efectos.placa(p, Math.PI / 2, dura, tam);
      brote(efectos, o.raiz.position, 'voz', 1.08 * tam, 3.22 * tam, 1.37);
      huella(efectos, o.raiz.position, 'voz', 1.31 * tam, dura);
      sello(efectos, p.clone().addScaledVector(ADELANTE, .69 * tam).setY(tam * .79), 'oma', yo.marca, tono(voz, ORO), .62 * tam, .42, { normal: ADELANTE, dura: dura - .4 });
      c.decir(`Escudo ${n}`, o.raiz, 2.05, `golpe-${voz}`);
    }));
    c.en(planta + 1.4, () => m.sacudir(ADELANTE, 0.8));
    return planta + 2.8;
  },

  relevo(c) {
    const { yo, aliados: [o], efectos } = c, A = lugar(0, 0), B = lugar(1, 0), dura = 1.3;
    c.situar({ aliados: [[1, 0]] });
    c.en(0.1, () => { yo.heroe.hacer('relevo'); o.heroe.mirar(-Math.PI / 2); o.heroe.caminar(2 / dura); efectos.zona([A, B], 2); });
    // Se cruzan: el compañero pasa por su derecha, detrás del brazo que abre.
    c.tramo(0.1, dura, (k) => { yo.raiz.position.set(2 * k, 0, -0.45 * Math.sin(Math.PI * k)); o.raiz.position.set(B.x - 2 * k, 0, 0.55 * Math.sin(Math.PI * k)); });
    c.en(.12, () => {
      cinta(efectos, arco(A.clone().setY(.14), B.clone().setY(.14), .1, .46), BRONCE, dura, { ancho: .21 });
      cinta(efectos, arco(B.clone().setY(.14), A.clone().setY(.14), .1, .55), HUESO, dura, { ancho: .21 });
    });
    c.en(0.1 + dura, () => { yo.raiz.position.copy(B); o.raiz.position.copy(A); o.heroe.caminar(0); o.heroe.mirar(Math.PI / 2); });
    return 2.9;
  },

  embestida(c, a) {
    const { yo, munecos: [m, n], efectos } = c;
    c.situar({ munecos: [[1, 0], [3, 0]], lejos: 1.4, mira: 3 });
    yo.heroe.hacer('embestida'); c.estocada(0.72, 0.38, 0.53, 0.85, 1.4);
    c.en(.53, () => esquirlas(efectos, yo.escudo, BRONCE, 1.35));
    c.en(0.53, () => { efectos.chispas(yo.escudo, new THREE.Vector3(0.5, 0.9, 0.3), 40); efectos.polvo(yo.raiz.position, 22, 0.5); c.temblar(0.05); m.sacudir(ADELANTE, 5); c.decir(`−${a.valor}`, m.raiz); });
    c.mueve(m.raiz, new THREE.Vector3(5.15, 0, 0), 0.53, 0.42, sale);
    c.emitir(0.55, 0.35, () => efectos.polvo(m.raiz.position, 1, 0.3));
    c.en(0.8, () => { m.sacudir(ADELANTE, -7); n.sacudir(ADELANTE, 6); efectos.chispas(new THREE.Vector3(5.6, 1, 0), ARRIBA, 16); efectos.polvo(new THREE.Vector3(5.6, 0, 0), 16); c.temblar(0.03); c.decir(`−${a.choque}`, m.raiz); c.decir(`−${a.choque}`, n.raiz); });
    c.mueve(m.raiz, lugar(2, 0), 0.97, 0.6);
    return 3;
  },

  cargar(c, a) {
    const { yo, munecos: [m], efectos } = c, metros = a.valor! * 2, dura = metros / (2.2 / 0.66);
    c.situar({ yo: [-a.valor! + 1, 0], munecos: [[2, 0]], lejos: 1.15 });
    const fin = lugar(1, 0);
    c.en(0.05, () => { yo.heroe.hacer('cargar', 'cargar'); efectos.polvo(yo.raiz.position, 16); });
    c.mueve(yo.raiz, fin, 0.05, dura, parejo);
    for (const lado of [-1, 1]) c.en(.05, () => {
      const p = yo.raiz.position.clone().setY(.68).setZ(lado * .43);
      cinta(efectos, arco(p, fin.clone().setY(.85).setZ(p.z), .1, -.08 * lado), BRONCE, dura, { ancho: .16, cola: .32 });
    });
    for (let t = 0.33; t < dura; t += 0.33) c.en(t, () => { efectos.polvo(yo.raiz.position, 8, 0.25); c.temblar(0.008); });
    c.en(dura + 0.05, () => { yo.heroe.reposar(); efectos.polvo(fin, 24, 0.5); m.sacudir(ADELANTE, 0.8); c.decir(`Siguiente golpe +${a.carga}`, yo.raiz); });
    return dura + 1.9;
  },

  brasas(c, a, voz) {
    const { yo, munecos: [m], efectos } = c, quien = () => yo.pecho;
    c.situar({ munecos: [[1, 0]] });
    const cuando = recitar(c, 'brasas', voz, a, { desde: 0.1, pausa: 0.44, suelta: 0.72, color: BRASA, mano: () => yo.maza }), prende = cuando(0.95), golpe = prende + 1.2, alto = segun(voz, 0.3, 1.2, 2.1);
    c.en(cuando(0.72), () => { const p = yo.maza; efectos.chispas(p, new THREE.Vector3(0.2, 0.6, 0.9), segun(voz, 14, 70, 140)); efectos.soltar({ n: segun(voz, 6, 40, 90), en: p, hacia: new THREE.Vector3(0, -0.6, 0.4), color: ASCUA, tam: segun(voz, 0.03, 0.04, 0.06), rapidez: [1, 3.4], dura: [0.4, 0.9] }); });
    c.en(prende, () => {
      efectos.fuego(yo.raiz.position, segun(voz, .8, 1, 1.14), alto, 3.15);
      huella(efectos, yo.raiz.position, 'brasa', 1.22 + .39 * voz, 3.26);
      espiral(efectos, yo.raiz.position, ASCUA, .71, 1.33, .75, alto, voz, 1.06, .13 * voz);
      if (voz === 3) c.temblar(.05);
      sello(efectos, yo.raiz.position.clone().set(1.18, 1, 0), 'oma', yo.marca, tono(voz, BRASA), .42 * voz, 1.2, { normal: ADELANTE, dura: .96 });
    });
    c.en(prende + 0.3, () => c.decir(`Escudo ${puntos(a, voz)}`, yo.raiz, 2.05, `golpe-${voz}`));
    c.embiste(m, yo.raiz.position.clone(), golpe);
    // Lo que devuelve es lo mismo con cualquier voz: solo cambia el escudo.
    c.en(golpe, () => { efectos.chispas(yo.escudo, new THREE.Vector3(1, 0.7, 0), 22); efectos.soltar({ n: 40, en: () => m.raiz.position.clone().setY(0.5 + Math.random() * 1.1), color: ASCUA, hacia: ARRIBA, abre: 0.6, rapidez: [0.5, 2], tam: 0.05, dura: [0.5, 1], cae: -1 }); c.decir(`−${a.represalia}`, m.raiz); });
    c.en(golpe, () => enviar(efectos, yo.escudo, m.raiz.position.clone().setY(.79), ASCUA, .23, .7));
    c.en(golpe, () => brote(efectos, m.raiz.position, 'brasa', .7, 1.5));
    c.en(golpe + 0.05, () => efectos.fuego(m.raiz.position.clone(), 0.42, 0.8, 1, { baja: 0.5, a: () => quien().setY(2.4) }));
    return golpe + 2.4;
  },

  absorber(c, a) {
    const { yo, efectos } = c, fin = lugar(1, 0), dura = (a.valor! * 2) / 1.9;
    c.situar({ yo: [1 - a.valor!, 0] });
    const t = dura + 0.15, apaga = t + 0.62;
    efectos.fuego(fin, 0.72, 0.85, apaga + 0.85, { baja: 0.85, a: () => yo.pecho });
    yo.heroe.caminar(1.9); c.mueve(yo.raiz, fin, 0, dura, parejo);
    c.en(dura, () => yo.heroe.caminar(0)); c.en(t, () => yo.heroe.hacer('absorber'));
    c.en(apaga, () => { espiral(efectos, fin, ASCUA, .89, 1.22, .15, 1.22, 3, 1.1); efectos.polvo(fin, 10); });
    c.en(t + 1.6, () => { c.decir(`Cura ${a.absorbe}`, yo.raiz); efectos.alumbrar(yo.pecho, BRASA, 2.2, 0.9); efectos.soltar({ n: 40, en: () => yo.raiz.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random(), (Math.random() - 0.5) * 0.8)), hacia: ARRIBA, abre: 0.2, rapidez: [0.6, 1.5], color: HUESO, tam: 0.03, dura: [0.6, 1.1], cae: 0 }); });
    return t + 3;
  },

  remolino(c, a, voz) {
    const { yo, munecos, efectos, piloto } = c, color = tono(voz, AGUA);
    c.situar({ munecos: [[2, 0], [1, -2], [-1, -2]], lejos: 1.4, mira: 1 });
    const cuando = recitar(c, 'remolino', voz, a, { desde: 0.05, pausa: 0.5, suelta: 0.62, color: AGUA, mano: () => yo.maza }), gira = cuando(0.62), pega = cuando(1.36);
    // Débil: agua por los tobillos. Normal: hasta el pecho. Potente: una tromba con otra más ancha alrededor.
    let marea = false;
    c.en(gira - .1, () => {
      marea = !!piloto?.lanzar('marea', yo.raiz.position, segun(voz, .52, .78, 1), .84 / (pega - gira + .1));
      if (!marea) {
        efectos.agua(yo.raiz.position, segun(voz, .85, 1.1, 1.05), 1.35, segun(voz, .3, 1, 1.9));
        if (voz === 3) efectos.agua(yo.raiz.position, 1.75, 1.2, .9);
      }
      if (voz > 1) efectos.alumbrar(yo.raiz.position.clone().setY(1), AGUA, segun(voz, 0, 4, 13), 1.4);
    });
    c.en(gira, () => espiral(efectos, yo.raiz.position, color, pega - gira, 4, .48, .88, 3, -.74, .2 * voz));
    c.en(gira, () => huella(efectos, yo.raiz.position, 'agua', 2.51 + .63 * voz, 2.55));
    ([[1, 0], [0, -1], [-1, -1]] as const).forEach(([x, y], i) => { const o = munecos[i].raiz, fin = lugar(x, y), t = gira + 0.08 + i * 0.05; c.mueve(o, fin, t, 0.55, vaiven); c.en(t, () => munecos[i].sacudir(fin.clone().normalize(), segun(voz, -1.4, -2.6, -4))); });
    c.emitir(gira + 0.08, 0.6, () => { for (const m of munecos) efectos.soltar({ n: segun(voz, 1, 1, 4), en: m.raiz.position.clone().setY(0.2), hacia: ARRIBA, color, tam: segun(voz, 0.04, 0.06, 0.09), rapidez: [0.6, 2 * voz], tapa: 0.75 }); });
    c.en(pega, () => munecos.forEach((m, i) => {
      const d = m.raiz.position.clone().normalize(), p = m.raiz.position.clone().setY(1); m.sacudir(d, segun(voz, 1.2, 4.5, 9)); danio(c, m.raiz, voz, puntos(a, voz));
      if (i) efectos.estallido(p, color, segun(voz, 0.28, 0.6, 1.1)); else impacto(c, p, voz, AGUA);
      if (marea && piloto?.lanzar('rocio', p, segun(voz, .42, .74, 1))) return;
      efectos.soltar({ n: segun(voz, 8, 34, 70), en: p, hacia: d.setY(0.9), abre: 0.8, rapidez: segun(voz, [0.6, 1.6], [1.5, 4], [2.5, 7]), color, tam: segun(voz, 0.04, 0.055, 0.09), dura: [0.35, 0.75], cae: 9, tapa: 0.75 });
    }));
    c.en(pega, () => espiral(efectos, yo.raiz.position, color, .58, .66, 2.95, .41, 3, .73, .23 * voz));
    c.en(pega, () => { if (!marea) brote(efectos, yo.raiz.position, 'agua', 1.3 + .5 * voz, .76 * voz, 1.07); });
    return pega + 2.2;
  },

  atravesar(c, a) {
    const { yo, munecos: [m, n], efectos } = c, metros = a.valor! * 2, dura = metros / (1.5 / 0.8), x0 = lugar(1 - a.valor!, 0).x;
    c.situar({ yo: [1 - a.valor!, 0], munecos: [[2 - a.valor!, 0], [3 - a.valor!, 0]], lejos: 1.1 });
    c.en(0.05, () => yo.heroe.hacer('atravesar', 'atravesar'));
    // Pasa por un lado del primero y por el otro del segundo, abriéndose camino con el hombro.
    const z = (k: number) => 0.72 * Math.cos(Math.PI * (k * metros - 2) / 2) * suave(0.02, 0.26, k) * suave(1, 0.76, k);
    c.tramo(0.05, dura, (k) => { yo.raiz.position.set(x0 + metros * k, 0, z(k)); yo.heroe.mirar(Math.atan2(metros * 0.02, z(Math.min(1, k + 0.02)) - z(k))); });
    [m, n].forEach((o, i) => c.en(0.05 + dura * ((i + 1) * 2 - 0.25) / metros, () => { o.sacudir(new THREE.Vector3(0.5, 0, i ? 1 : -1), 4); o.rumbo += i ? -1.1 : 1.1; efectos.polvo(o.raiz.position, 10); efectos.chispas(yo.escudo, ARRIBA, 8); }));
    for (let t = 0.4; t < dura; t += 0.4) c.en(t, () => efectos.polvo(yo.raiz.position, 3, 0.2));
    c.en(0.05 + dura, () => { yo.heroe.reposar(); yo.heroe.mirar(Math.PI / 2); });
    return dura + 1.4;
  },

  campanada(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('campanada'); c.estocada(0.34, 1.2, 1.4, 1.95, 2.6);
    c.en(1.4, () => { const p = yo.maza; efectos.chispas(p, new THREE.Vector3(0.4, 1, 0.3), 80); efectos.polvo(m.raiz.position, 40, 0.7); m.freno = 1.3; m.sacudir(new THREE.Vector3(1, 0, -0.35), 5.2); c.temblar(0.09); c.decir(`−${a.valor}`, m.raiz); });
    c.en(1.42, () => espiral(efectos, m.raiz.position.clone().setY(1.66), BRONCE, 1.45, .68, .37, .45, 3, 2.2, .13));
    for (let i = 0; i < 2; i++) c.en(1.42 + i * 0.16, () => efectos.onda(m.raiz.position, 3.4 - i * 0.5, 0.9, BRONCE, 0.9 - i * 0.18)); // el bronce sigue sonando
    c.en(2.1, () => c.decir('Aturdido', m.raiz)); c.en(2.9, () => c.decir('Carta olvidada', yo.raiz));
    return 4.4;
  },

  levantar(c, a) {
    const { yo, aliados: [o], efectos } = c, fin = lugar(1, 0), dura = (a.valor! * 2) / 2;
    c.situar({ yo: [1 - a.valor!, 0], aliados: [[2, 0]] });
    // Tendido boca arriba, con los pies hacia quien llega.
    const r = o.raiz; r.position.set(fin.x + 1.3, 0.2, 0); r.rotation.z = -1.5; o.heroe.mirar(-Math.PI / 2, true);
    yo.heroe.caminar(2); c.mueve(yo.raiz, fin, 0, dura, parejo);
    c.en(dura, () => yo.heroe.caminar(0)); c.en(dura + 0.1, () => yo.heroe.hacer('levantar'));
    c.tramo(dura + 1, 0.85, (k) => { r.rotation.z = -1.5 * (1 - k); r.position.y = 0.2 * (1 - k); }, vaiven);
    c.en(dura + 1.05, () => { efectos.polvo(r.position, 12, .5); espiral(efectos, r.position.clone(), HUESO, .77, .63, .22, 1.72); }); c.en(dura + 1.9, () => c.decir('De pie', r));
    return dura + 3.4;
  },

  devolver(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    const t0 = 0.15; c.en(t0, () => yo.heroe.hacer('devolver')); c.estocada(0.5, t0 + 1.05, t0 + 1.26, t0 + 1.62, t0 + 2.3);
    ([[0.44, a.devuelve! - 1], [0.75, 1]] as const).forEach(([t, n]) => {
      const o = m.raiz.position, de = o.clone(), s = t0 + t;
      c.tramo(s - 0.14, 0.14, (k) => { o.x = de.x - 0.6 * k; }, entra); c.tramo(s + 0.02, 0.14, (k) => { o.x = de.x - 0.6 * (1 - k); }, sale);
      c.en(s, () => { m.sacudir(ADELANTE, -2.5); efectos.chispas(yo.escudo, new THREE.Vector3(1, 0.8, 0.2), 26); efectos.polvo(yo.raiz.position, 8); c.temblar(0.025); c.decir(`Absorbe ${n}`, yo.raiz); });
    });
    c.en(t0 + 1.24, () => esquirlas(efectos, yo.maza, BRASA, 1.63));
    c.en(t0 + 1.24, () => { efectos.chispas(yo.maza, new THREE.Vector3(0.6, 1, 0), 70); efectos.onda(m.raiz.position, 2.4, 0.6, BRONCE); c.temblar(0.07); m.freno = 3; m.sacudir(new THREE.Vector3(1, 0, -0.5), 6); c.decir(`−${a.valor! + a.devuelve!}`, m.raiz); });
    c.mueve(m.raiz, lugar(1, 0).add(new THREE.Vector3(0.4, 0, 0)), t0 + 1.24, 0.5, sale);
    return 3.8;
  },

  guardia(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('guardia');
    c.en(.28, () => sello(efectos, new THREE.Vector3(1, 1, 0), 'oma', yo.marca, BRONCE, .85, .57, { normal: ADELANTE, dura: .7 }));
    c.en(0.32, () => { c.decir(`Escudo ${a.valor}`, yo.raiz); efectos.soltar({ n: 18, en: yo.escudo, color: HUESO, tam: 0.03, dura: [0.2, 0.4], cae: 2 }); });
    c.embiste(m, yo.raiz.position.clone(), 0.85);
    c.en(0.85, () => { efectos.chispas(yo.escudo, new THREE.Vector3(1, 0.8, 0.2), 28); c.temblar(0.02); });
    return 2.8;
  },
};
