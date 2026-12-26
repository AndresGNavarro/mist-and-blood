import * as THREE from 'three';
import reglas from '../datos/reglas.json';
import type { Accion } from '../reglas/acciones.ts';
import { entra, hacia, lugar, parejo, sale, vaiven, type Campo, type Voz } from './campo.ts';
import { AGUA, BRASA, BRONCE, HUESO, ORO } from './efectos.ts';
import { suave } from './ruido.ts';

// Los segundos de contacto son los de arte3d/habilidades_baluarte.py: si cambias uno allá, cámbialo aquí.
const ADELANTE = new THREE.Vector3(1, 0, 0), ARRIBA = new THREE.Vector3(0, 1, 0);
const puntos = (a: Accion, voz: Voz) => { const f = reglas.formas[a.forma as keyof typeof reglas.formas]; return [f.debil, f.normal, f.potente][voz - 1]; };

/** Lo que pasa alrededor del Baluarte con cada animación. Cada guion coloca a todos y devuelve cuántos segundos dura. */
export const GUIONES: Record<string, (c: Campo, a: Accion, voz: Voz) => number> = {
  provocar(c, a) {
    const { yo, munecos: [m, n], efectos } = c;
    c.situar({ munecos: [[2, 0], [0, -2]], lejos: 1.25, mira: 1.6 });
    for (const o of [m, n]) o.poner(o.raiz.position, o.rumbo + 2.4); // distraídos: miran a otro lado
    yo.heroe.hacer('provocar');
    for (const t of [0.48, 0.78, 1.16]) c.en(t, () => { efectos.chispas(yo.maza, new THREE.Vector3(0.4, 0.8, 0.5), 20); efectos.onda(yo.raiz.position, 1.6, 0.5, BRONCE, 0.5); });
    const radio = a.alcance! * 2 + 0.6, dura = 0.9;
    c.en(1.5, () => efectos.onda(yo.raiz.position, radio, dura, HUESO));
    for (const o of [m, n]) c.en(1.5 + dura * 0.2 * (o.raiz.position.length() / 3), () => { o.rumbo = hacia(o.raiz.position, yo.raiz.position); o.sacudir(o.raiz.position.clone().normalize(), 1.6); c.decir('Provocado', o.raiz); });
    return 3.6;
  },

  alentar(c) {
    const { yo, aliados, munecos: [m], efectos } = c;
    c.situar({ munecos: [[2, 0]], aliados: [[-1, 1], [0, -1]], lejos: 1.45, mira: 1.3 });
    yo.heroe.hacer('alentar');
    c.en(0.72, () => efectos.onda(yo.raiz.position, 4.4, 0.9, HUESO, 0.6));
    for (const o of aliados) c.en(0.95, () => { c.decir('Dos d20', o.raiz); efectos.soltar({ n: 26, en: () => o.raiz.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.1, (Math.random() - 0.5) * 0.9)), hacia: ARRIBA, abre: 0.1, rapidez: [0.9, 1.9], color: HUESO, tam: 0.028, dura: [0.6, 1.1], cae: 0 }); });
    c.en(1.5, () => { for (const o of aliados) o.heroe.mirar(hacia(o.raiz.position, m.raiz.position)); aliados[1].heroe.golpear(); });
    return 3.6;
  },

  plantarse(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[3, -1]], lejos: 1.15 });
    yo.heroe.hacer('plantarse', 'firme');
    c.en(0.58, () => { const p = yo.raiz.position.clone().add(new THREE.Vector3(0.5, 0, 0)); efectos.polvo(p, 26, 0.4); efectos.onda(p, 1.9, 0.6, BRONCE, 0.6); c.temblar(0.035); });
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
    c.embiste(m, fin, t0 + 0.64, 0.95);
    c.en(t0 + 0.64, () => { efectos.chispas(yo.escudo, m.raiz.position.clone().sub(fin).normalize().add(ARRIBA), 30); efectos.polvo(fin, 14); c.temblar(0.03); c.decir('Recibe el golpe', yo.raiz); });
    return 3;
  },

  fila(c, a, voz) {
    const { yo, aliados, munecos: [m], efectos } = c, total = puntos(a, voz), todos = [yo, ...aliados];
    c.situar({ munecos: [[2, 0]], aliados: [[0, -1], [-1, 1]], lejos: 1.2, mira: 0.5 });
    yo.heroe.hacer('fila');
    c.en(0.25, () => efectos.voz(() => yo.raiz.position.clone().setY(2.55), voz, c.camara, 1.5));
    c.tramo(0.5, 1, () => efectos.soltar({ n: 2, en: () => yo.escudo.add(new THREE.Vector3().randomDirection().multiplyScalar(0.9)), color: ORO.clone().multiplyScalar(1.8), tam: 0.028, dura: [0.35, 0.6], cae: 0, a: () => yo.escudo }));
    c.en(1.62, () => { efectos.onda(yo.raiz.position, 3.6, 0.8, ORO); efectos.polvo(yo.raiz.position.clone().add(ADELANTE.clone().multiplyScalar(0.6)), 14); c.temblar(0.025); });
    todos.forEach((o, i) => c.en(1.66 + i * 0.12, () => { const n = Math.floor(total / 3) + (i < total % 3 ? 1 : 0); if (!n) return; efectos.placa(o.raiz.position.clone().add(new THREE.Vector3(i ? 0.15 : 0.45, 0, 0)), Math.PI / 2, 2.4); c.decir(`Escudo ${n}`, o.raiz); }));
    c.en(3, () => m.sacudir(ADELANTE, 0.8));
    return 4.4;
  },

  relevo(c) {
    const { yo, aliados: [o], efectos } = c, A = lugar(0, 0), B = lugar(1, 0), dura = 1.3;
    c.situar({ aliados: [[1, 0]] });
    c.en(0.1, () => { yo.heroe.hacer('relevo'); o.heroe.mirar(-Math.PI / 2); o.heroe.caminar(2 / dura); efectos.zona([A, B], 2); });
    // Se cruzan: el compañero pasa por su derecha, detrás del brazo que abre.
    c.tramo(0.1, dura, (k) => { yo.raiz.position.set(2 * k, 0, -0.45 * Math.sin(Math.PI * k)); o.raiz.position.set(B.x - 2 * k, 0, 0.55 * Math.sin(Math.PI * k)); });
    c.en(0.1 + dura, () => { yo.raiz.position.copy(B); o.raiz.position.copy(A); o.heroe.caminar(0); o.heroe.mirar(Math.PI / 2); });
    return 2.9;
  },

  embestida(c, a) {
    const { yo, munecos: [m, n], efectos } = c;
    c.situar({ munecos: [[1, 0], [3, 0]], lejos: 1.4, mira: 3 });
    yo.heroe.hacer('embestida'); c.estocada(0.72, 0.38, 0.53, 0.85, 1.4);
    c.en(0.53, () => { efectos.chispas(yo.escudo, new THREE.Vector3(0.5, 0.9, 0.3), 40); efectos.polvo(yo.raiz.position, 22, 0.5); c.temblar(0.05); m.sacudir(ADELANTE, 5); c.decir(`−${a.valor}`, m.raiz); });
    c.mueve(m.raiz, new THREE.Vector3(5.15, 0, 0), 0.53, 0.42, sale);
    c.tramo(0.55, 0.35, () => efectos.polvo(m.raiz.position, 1, 0.3));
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
    for (let t = 0.33; t < dura; t += 0.33) c.en(t, () => { efectos.polvo(yo.raiz.position, 8, 0.25); c.temblar(0.008); });
    c.en(dura + 0.05, () => { yo.heroe.reposar(); efectos.polvo(fin, 24, 0.5); m.sacudir(ADELANTE, 0.8); c.decir(`Siguiente golpe +${a.carga}`, yo.raiz); });
    return dura + 1.9;
  },

  brasas(c, a, voz) {
    const { yo, munecos: [m], efectos } = c, quien = () => yo.pecho;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('brasas');
    c.en(0.02, () => efectos.voz(() => yo.raiz.position.clone().setY(2.55), voz, c.camara, 1.3));
    c.en(0.72, () => { const p = yo.maza; efectos.chispas(p, new THREE.Vector3(0.2, 0.6, 0.9), 70); efectos.soltar({ n: 40, en: p, hacia: new THREE.Vector3(0, -0.6, 0.4), color: new THREE.Color(2.6, 0.9, 0.2), tam: 0.035, rapidez: [1, 3.4], dura: [0.4, 0.9] }); });
    c.en(0.95, () => { efectos.fuego(yo.raiz.position, 1, 0.9 + voz * 0.18, 3.3); efectos.onda(yo.raiz.position, 1.7, 0.6, BRASA); });
    c.en(1.25, () => c.decir(`Escudo ${puntos(a, voz)}`, yo.raiz));
    c.embiste(m, yo.raiz.position.clone(), 2.15);
    c.en(2.15, () => { efectos.chispas(yo.escudo, new THREE.Vector3(1, 0.7, 0), 22); efectos.soltar({ n: 60, en: () => m.raiz.position.clone().setY(0.5 + Math.random() * 1.1), color: new THREE.Color(2.8, 0.95, 0.18), hacia: ARRIBA, abre: 0.6, rapidez: [0.5, 2], tam: 0.05, dura: [0.5, 1], cae: -1 }); c.decir(`−${a.represalia}`, m.raiz); });
    c.en(2.2, () => efectos.fuego(m.raiz.position.clone(), 0.42, 0.8, 1, { baja: 0.5, a: () => quien().setY(2.4) }));
    return 4.6;
  },

  absorber(c, a) {
    const { yo, efectos } = c, fin = lugar(1, 0), dura = (a.valor! * 2) / 1.9;
    c.situar({ yo: [1 - a.valor!, 0] });
    const t = dura + 0.15, apaga = t + 0.62;
    efectos.fuego(fin, 0.72, 0.85, apaga + 0.85, { baja: 0.85, a: () => yo.pecho });
    yo.heroe.caminar(1.9); c.mueve(yo.raiz, fin, 0, dura, parejo);
    c.en(dura, () => yo.heroe.caminar(0)); c.en(t, () => yo.heroe.hacer('absorber'));
    c.en(apaga, () => { efectos.onda(fin, 1.3, 0.5, BRASA, 0.7); efectos.polvo(fin, 10); });
    c.en(t + 1.6, () => { c.decir(`Cura ${a.absorbe}`, yo.raiz); efectos.alumbrar(yo.pecho, BRASA, 2.2, 0.9); efectos.soltar({ n: 40, en: () => yo.raiz.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random(), (Math.random() - 0.5) * 0.8)), hacia: ARRIBA, abre: 0.2, rapidez: [0.6, 1.5], color: HUESO, tam: 0.03, dura: [0.6, 1.1], cae: 0 }); });
    return t + 3;
  },

  remolino(c, a, voz) {
    const { yo, munecos, efectos } = c;
    c.situar({ munecos: [[2, 0], [1, -2], [-1, -2]], lejos: 1.4, mira: 1 });
    yo.heroe.hacer('remolino');
    c.en(0.02, () => efectos.voz(() => yo.raiz.position.clone().setY(2.55), voz, c.camara, 1.3));
    c.en(0.48, () => { efectos.agua(yo.raiz.position, 1 + voz * 0.06, 1.35); efectos.alumbrar(yo.raiz.position.clone().setY(1), AGUA, 4, 1.4); });
    ([[1, 0], [0, -1], [-1, -1]] as const).forEach(([x, y], i) => { const o = munecos[i].raiz, fin = lugar(x, y); c.mueve(o, fin, 0.7 + i * 0.05, 0.6, vaiven); c.en(0.7 + i * 0.05, () => munecos[i].sacudir(fin.clone().normalize(), -2.6)); });
    c.tramo(0.7, 0.6, () => { for (const m of munecos) efectos.soltar({ n: 1, en: m.raiz.position.clone().setY(0.2), hacia: ARRIBA, color: AGUA, tam: 0.05, rapidez: [0.6, 2], tapa: 0.6 }); });
    c.en(1.36, () => { efectos.onda(yo.raiz.position, 3.2, 0.6, AGUA); c.temblar(0.03); for (const m of munecos) { const d = m.raiz.position.clone().normalize(); m.sacudir(d, 4.5); c.decir(`−${puntos(a, voz)}`, m.raiz); efectos.soltar({ n: 34, en: m.raiz.position.clone().setY(1), hacia: d.setY(0.9), abre: 0.8, rapidez: [1.5, 4], color: AGUA.clone().multiplyScalar(0.9), tam: 0.045, dura: [0.35, 0.75], cae: 9, tapa: 0.6 }); } });
    return 3.6;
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
    for (let i = 0; i < 4; i++) c.en(1.42 + i * 0.16, () => efectos.onda(m.raiz.position, 3.4 - i * 0.5, 0.9, BRONCE, 0.9 - i * 0.18)); // el bronce sigue sonando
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
    c.en(dura + 1.05, () => efectos.polvo(r.position, 12, 0.5)); c.en(dura + 1.9, () => c.decir('De pie', r));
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
    c.en(t0 + 1.24, () => { efectos.chispas(yo.maza, new THREE.Vector3(0.6, 1, 0), 70); efectos.onda(m.raiz.position, 2.4, 0.6, BRONCE); c.temblar(0.07); m.freno = 3; m.sacudir(new THREE.Vector3(1, 0, -0.5), 6); c.decir(`−${a.valor! + a.devuelve!}`, m.raiz); });
    c.mueve(m.raiz, lugar(1, 0).add(new THREE.Vector3(0.4, 0, 0)), t0 + 1.24, 0.5, sale);
    return 3.8;
  },

  guardia(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('guardia');
    c.en(0.32, () => { c.decir(`Escudo ${a.valor}`, yo.raiz); efectos.soltar({ n: 18, en: yo.escudo, color: HUESO, tam: 0.03, dura: [0.2, 0.4], cae: 2 }); });
    c.embiste(m, yo.raiz.position.clone(), 0.85);
    c.en(0.85, () => { efectos.chispas(yo.escudo, new THREE.Vector3(1, 0.8, 0.2), 28); c.temblar(0.02); });
    return 2.8;
  },
};
