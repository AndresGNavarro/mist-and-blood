import * as THREE from 'three';
import { entra, hacia, lugar, parejo, sale, vaiven, type Campo, type Guion } from './campo.ts';
import { AGUA, ASCUA, BRASA, HUESO, HUMO, ORO } from './efectos.ts';
import { danio, impacto, recitar, segun, tono } from './fuerza.ts';
import { ADELANTE, ARRIBA, puntos } from './habilidades.ts';
import { arco, cinta, enviar, espiral, esquirlas } from './estelas.ts';
import { sello } from './sellos.ts';
import { brote, huella } from './materia.ts';
import { mezcla } from './ruido.ts';

// Los segundos en que suelta la palabra o golpea son los de arte3d/habilidades_cronista.py: si cambias uno allá, cámbialo aquí.
const cerca = (p: THREE.Vector3, r: number) => p.clone().add(new THREE.Vector3((Math.random() - 0.5) * r, Math.random() * r, (Math.random() - 0.5) * r));

/** Lo que pasa alrededor del Cronista con cada animación. */
export const CRONISTA: Record<string, Guion> = {
  dardo(c, a, voz) {
    const { yo, munecos: [m], efectos, piloto } = c;
    c.situar({ munecos: [[a.alcance!, 0]], lejos: 1.6, mira: 3.2 });
    const suelta = recitar(c, 'dardo', voz, a, { desde: 0.2, pausa: 0.45, suelta: 0.98, color: BRASA })(0.98);
    const vuela = segun(voz, .53, .34, .25), llega = suelta + vuela;
    const blanco = () => m.raiz.position.clone().setY(segun(voz, .75, 1.15, 1.2));
    // Un cometa. La llama interior abre el camino y las lenguas laterales se enroscan hasta dar en el blanco.
    c.en(suelta, () => {
      const camino = arco(yo.mano, blanco(), segun(voz, .48, .19, .07));
      const cometa = piloto?.lanzar('cometa', camino(0), segun(voz, .43, .74, 1), .25 / vuela);
      if (cometa) {
        // La cabeza sigue el arco del dardo. Las brasas ya desprendidas quedan atrás.
        c.tramo(suelta, vuela, (k) => {
          const p = camino(k), rumbo = camino(k + .001).sub(p);
          cometa.setLocation(p.x, p.y, p.z);
          cometa.setRotation(0, -Math.atan2(rumbo.z, rumbo.x), Math.atan2(rumbo.y, Math.hypot(rumbo.x, rumbo.z)));
        });
        cinta(efectos, camino, tono(voz, BRASA), vuela, { ancho: .19 * voz, cola: .21, corriente: 'brasa' });
        return;
      }
      cinta(efectos, camino, tono(voz, BRASA), vuela, { ancho: segun(voz, .26, .61, .91), cola: .31, corriente: 'brasa' });
      for (let i = 0; i < voz; i++) cinta(efectos, (k) => {
        const p = camino(k), g = k * 10 + i * Math.PI * 2 / voz, r = Math.sin(Math.PI * k) * voz * .14;
        p.y += Math.cos(g) * r; p.z += Math.sin(g) * r; return p;
      }, ASCUA, vuela, { ancho: .113 * voz, cola: .24 });
      c.emitir(suelta, vuela, (k) => efectos.soltar({ n: 2 * voz, en: camino(k), abre: .8, rapidez: [.3, 1.9], color: ASCUA, tam: .041 * voz, dura: [.18, .43], cae: -1 }));
    });
    c.en(llega, () => {
      impacto(c, blanco(), voz, BRASA); m.sacudir(ADELANTE, segun(voz, 1, 5, 9)); danio(c, m.raiz, voz, puntos(a, voz));
      huella(efectos, blanco(), 'brasa', .55 + .67 * voz, 2.41);
      if (piloto?.lanzar('pira', blanco(), segun(voz, .38, .69, 1))) {
        efectos.fuego(m.raiz.position.clone(), .29 * voz, .39 * voz, .73 * voz);
        return;
      }
      brote(efectos, blanco(), 'brasa', .47 * voz, .99 * voz, .73);
      efectos.fuego(m.raiz.position.clone(), segun(voz, 0.24, 0.55, 1), segun(voz, 0.24, 0.75, 1.9), segun(voz, 0.9, 1.9, 2.4));
      if (voz > 1) efectos.soltar({ n: segun(voz, 0, 10, 26), en: blanco(), hacia: ARRIBA, abre: 0.8, rapidez: [0.5, 1.8], color: HUMO, tam: segun(voz, 0, 0.26, 0.42), dura: [0.6, 1.4], cae: -0.8, tapa: 0.8 });
    });
    if (voz === 3) c.mueve(m.raiz, m.raiz.position.clone().add(new THREE.Vector3(0.6, 0, 0)), llega, 0.35, sale);
    return llega + 2.5;
  },

  circulo(c, a, voz) {
    const { yo, munecos, efectos } = c, color = tono(voz, BRASA);
    c.situar({ munecos: [[1, 0], [0, -1], [-1, 1]], lejos: 1.4, mira: 0.5 });
    const suelta = recitar(c, 'circulo', voz, a, { desde: 0.2, pausa: 0.6, suelta: 1.06, color: BRASA })(1.06);
    // Seis lenguas se levantan del sello por turnos y se arquean hacia el exterior.
    c.en(suelta, () => {
      const origen = yo.raiz.position.clone();
      huella(efectos, origen, 'brasa', 2.5 + .49 * voz, 2.48);
      espiral(efectos, origen, ASCUA, .51, .31, 2.6, .3, 3, -.55, .13 * voz);
      efectos.fuego(origen, 1.92, segun(voz, .27, .86, 1.23), 1.45, { sube: .18 });
      for (let i = 0; i < 6; i++) {
        const g = i * Math.PI / 3, d = new THREE.Vector3(Math.cos(g), 0, Math.sin(g));
        const pie = origen.clone().addScaledVector(d, 2);
        c.despues(.065 + i % 3 * .052, () => {
          const alto = segun(voz, .46, 1.55, 2.55);
          efectos.fuego(pie, .12 * voz, alto, 1.25, { sube: .15 });
          if (voz > 1) brote(efectos, pie, 'brasa', .23 * voz, alto * .78, .64);
          cinta(efectos, (k) => pie.clone().addScaledVector(d, .85 * k * k).setY(alto * k), ASCUA, .36, { ancho: .2 * voz, cola: .29, corriente: 'brasa' });
        });
      }
    });
    munecos.forEach((m, i) => c.en(suelta + 0.14, () => { const d = m.raiz.position.clone().normalize(), p = m.raiz.position.clone().setY(1); m.sacudir(d, segun(voz, 1, 4, 8)); if (i) efectos.estallido(p, color, segun(voz, 0.28, 0.6, 1.1)); else impacto(c, p, voz, BRASA); danio(c, m.raiz, voz, puntos(a, voz)); }));
    return suelta + 2.6;
  },

  lanza(c, a, voz) {
    const { yo, munecos: [m], efectos } = c, color = tono(voz, AGUA), blanco = () => m.raiz.position.clone().setY(segun(voz, 0.7, 1.05, 1.1));
    c.situar({ munecos: [[a.alcance!, 0]], lejos: 1.6, mira: 3.2 });
    const suelta = recitar(c, 'lanza', voz, a, { desde: .2, pausa: .85, suelta: 1, color: AGUA })(1);
    const vuelo = segun(voz, .5, .32, .25), llega = suelta + vuelo, chorro = segun(voz, .35, .5, .95);
    // La cresta se divide en chorros que llegan sucesivamente mientras el blanco retrocede.
    for (let i = 0; i < voz * 2 - 1; i++) c.en(suelta + i * .12, () => {
      // Se adelanta solo el desplazamiento que aún falta cuando se libera cada chorro.
      const destino = blanco(), empuje = segun(voz, 0, .45, 1.5), traslado = voz === 3 ? .85 : .4;
      const progreso = (s: number) => sale(Math.min(1, Math.max(0, s / traslado)));
      destino.x += empuje * (progreso(i * .12) - progreso(i * .12 - vuelo));
      const linea = arco(yo.mano, destino, .35 + .09 * i), fase = i * 2.4;
      const va = (k: number) => {
        const p = linea(k), r = Math.sin(k * Math.PI) * (.2 + .087 * i);
        p.y += Math.sin(k * 7 + fase) * r; p.z += Math.cos(k * 7 + fase) * r;
        return p;
      };
      cinta(efectos, va, i % 2 ? new THREE.Color('#2389ea') : color, vuelo,
        { ancho: (i === 0 ? .31 : .17) * voz, cola: .19, sostener: i ? .02 : chorro * .18, corriente: 'agua' });
      c.emitir(suelta + i * .12, vuelo, (k) => efectos.soltar({ n: 3, en: va(k), hacia: ADELANTE, abre: .7, rapidez: [1, 3], color, tam: .085, dura: [.22, .52], cae: 8, tapa: .75 }));
    });
    c.en(llega, () => {
      impacto(c, blanco(), voz, AGUA); m.sacudir(ADELANTE, segun(voz, 1, 6, 10)); danio(c, m.raiz, voz, puntos(a, voz));
      huella(efectos, blanco(), 'agua', .7 + .67 * voz, 2.33);
      brote(efectos, blanco(), 'agua', .54 * voz, .96 * voz, .92);
    });
    if (voz === 3) c.en(llega + .38, () => brote(efectos, blanco(), 'agua', 1.12, 1.87, .83));
    c.emitir(llega, chorro, () => efectos.soltar({ n: segun(voz, 1, 4, 7), en: () => cerca(blanco().setY(0.8), 0.6), hacia: new THREE.Vector3(0.7, 1, 0), abre: 0.9, rapidez: segun(voz, [0.4, 1.2], [1.4, 3.8], [2.5, 7]), color, tam: segun(voz, 0.05, 0.065, 0.08), dura: [0.35, 0.8], cae: 9, tapa: 0.75 }));
    if (voz > 1) c.mueve(m.raiz, m.raiz.position.clone().add(new THREE.Vector3(segun(voz, 0, 0.45, 1.5), 0, 0)), llega, segun(voz, 0, 0.4, 0.85), sale);
    return llega + 2.4;
  },

  manto(c, a, voz) {
    const { yo, aliados: [o], munecos: [m], efectos } = c, color = tono(voz, AGUA);
    c.situar({ aliados: [[a.alcance!, 0]], munecos: [[a.alcance! + 1, 0]], lejos: 1.45, mira: 2.4 });
    const suelta = recitar(c, 'manto', voz, a, { desde: 0.25, pausa: 0.92, suelta: 1.3, color: AGUA })(1.3), golpe = suelta + 1.45, pies = () => o.raiz.position;
    c.en(suelta, () => enviar(efectos, yo.mano, pies().clone().setY(1.6), color, .35, .52 * voz));
    c.emitir(suelta, 0.35, (k) => { const p = yo.mano.lerp(pies().clone().setY(1.6), k); p.y += Math.sin(Math.PI * k) * segun(voz, 0.3, 0.7, 1.2); efectos.soltar({ n: segun(voz, 2, 7, 16), en: () => cerca(p, segun(voz, 0.1, 0.25, 0.5)), color, tam: segun(voz, 0.06, 0.08, 0.12), rapidez: [0.2, 0.9], dura: [0.25, 0.6], cae: 3, tapa: 0.75 }); }, vaiven);
    // Débil: le cubre los pies. Normal: hasta la cintura. Potente: dos muros que giran por encima de su cabeza.
    c.en(suelta + 0.3, () => {
      sello(efectos, pies(), 'oma', yo.marca, color, .85 + voz * .3, .36, { dura: 2.1 });
      huella(efectos, pies(), 'agua', 1.21 + .4 * voz, 2.76);
      espiral(efectos, pies().clone(), color, 1.1, 1.12, .41, voz * .78, voz, 1.22, .2);
      efectos.agua(pies(), segun(voz, 0.55, 0.66, 0.72), 2.3, segun(voz, 0.32, 1, 1.75)); if (voz === 3) { efectos.agua(pies(), 1.05, 2.1, 1.05); c.temblar(0.05); }
      if (voz > 1) efectos.alumbrar(pies().clone().setY(1.1), AGUA, segun(voz, 0, 5, 14), 1.8); c.decir(`Escudo ${puntos(a, voz)}`, o.raiz, 2.05, `golpe-${voz}`);
    });
    c.embiste(m, pies().clone(), golpe, segun(voz, 0.95, 0.75, 0.55));
    c.en(golpe, () => brote(efectos, pies().clone().addScaledVector(ADELANTE, .77), 'agua', .42 * voz, .76 * voz));
    c.en(golpe, () => { const p = m.raiz.position.clone().lerp(pies(), 0.5).setY(segun(voz, 0.5, 1.1, 1.3)); efectos.estallido(p, color, segun(voz, 0.3, 0.6, 1.1)); efectos.soltar({ n: segun(voz, 10, 36, 80), en: p, hacia: new THREE.Vector3(0.9, 0.7, 0), abre: 0.9, rapidez: segun(voz, [0.6, 1.6], [1.5, 4], [2.5, 7]), color, tam: segun(voz, 0.05, 0.06, 0.09), dura: [0.35, 0.7], cae: 9, tapa: 0.75 }); c.temblar(0.02 * voz); if (voz === 3) m.sacudir(ADELANTE, 8); }); // el muro potente rebota a quien pega
    return golpe + 1.8;
  },

  palabra(c, a, voz) {
    const { yo, munecos: [m], efectos } = c, metros = a.alcance! * 2, boca = () => yo.pecho.setY(1.55).add(new THREE.Vector3(0.35, 0, 0));
    c.situar({ munecos: [[a.alcance!, 0]], lejos: 1.75, mira: 3.9 });
    const suelta = recitar(c, 'palabra', voz, a, { desde: 0.6, pausa: 0.96, suelta: 1.12, color: ORO })(1.12), llega = suelta + segun(voz, 0.5, 0.36, 0.24), color = tono(voz, ORO);
    // Una palabra escrita en el aire. Los sellos sucesivos se encienden al pasar la voz.
    c.en(suelta, () => {
      const de = boca(), fin = m.raiz.position.clone().setY(1.2);
      cinta(efectos, arco(de, fin, .14), color, llega - suelta, { ancho: .17 * voz });
      for (let i = 1; i <= voz; i++) {
        const k = i / (voz + 1);
        c.despues((llega - suelta) * k, () => sello(efectos, de.clone().lerp(fin, k), 'tir', yo.marca, color, .52 + k * .65, .13, { normal: ADELANTE, dura: .57 }));
      }
      efectos.voces(de, Math.PI / 2, metros, .71, color);
    });
    c.emitir(suelta, llega - suelta, (k) => efectos.soltar({ n: segun(voz, 1, 5, 12), en: boca().add(new THREE.Vector3(metros * 0.9 * k, 0, (Math.random() - 0.5) * 2.4 * k)), hacia: ADELANTE, abre: 0.4, rapidez: [0.5, 2], color: color.clone().multiplyScalar(1.5), tam: segun(voz, 0.035, 0.05, 0.08), dura: [0.3, 0.6], cae: 0 }));
    c.en(llega, () => {
      impacto(c, m.raiz.position.clone().setY(1.2), voz, ORO);
      brote(efectos, m.raiz.position, 'voz', .52 * voz, 1.35 * voz, .92);
      huella(efectos, m.raiz.position, 'voz', .8 + .52 * voz, 1.25);
      m.freno = segun(voz, 6, 3, 1.6); m.sacudir(ADELANTE, segun(voz, 1, 6, 10)); danio(c, m.raiz, voz, puntos(a, voz));
    });
    return llega + 2.3;
  },

  librazo(c, a) {
    const { yo, munecos: [m], efectos } = c, golpe = 1.02, brasero = lugar(0, 1);
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('librazo'); c.estocada(0.3, 0.84, golpe, 1.5, 2.1);
    if (a.gasta) { efectos.fuego(brasero, 0.55, 0.75, 0.95, { sube: 0.05, baja: 0.7, a: () => yo.libro }); c.emitir(0.5, 0.5, () => efectos.soltar({ n: 2, en: () => cerca(yo.libro, 0.35), hacia: ARRIBA, color: ASCUA, tam: 0.06, rapidez: [0.3, 1.2], dura: [0.25, 0.5], cae: -1 })); }
    c.en(.72, () => espiral(efectos, yo.libro, ASCUA, .3, .32, .15, .45, 2));
    c.en(golpe, () => { const p = m.raiz.position.clone().add(new THREE.Vector3(-0.2, 1.2, 0)); efectos.chispas(p, new THREE.Vector3(0.3, 1, 0.2), 40); efectos.polvo(m.raiz.position, 20, 0.5); m.sacudir(ADELANTE, 5); c.temblar(0.06); c.decir(`−${a.valor}`, m.raiz); });
    if (a.gasta?.quema) c.en(golpe + 0.08, () => efectos.fuego(m.raiz.position.clone(), 0.5, 0.9, 1.9));
    if (a.gasta?.quema) c.en(golpe + 0.8, () => c.decir('Quemado', m.raiz));
    return 3.6;
  },

  guardia(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('guardia');
    c.en(.29, () => sello(efectos, yo.raiz.position.clone().set(1, 1.12, 0), 'oma', yo.marca, HUESO, .88, .55, { normal: ADELANTE, dura: .82 }));
    c.en(0.32, () => { c.decir(`Escudo ${a.valor}`, yo.raiz); efectos.soltar({ n: 18, en: yo.libro, color: HUESO, tam: 0.04, dura: [0.2, 0.4], cae: 2 }); });
    c.embiste(m, yo.raiz.position.clone(), 0.93, 0.5);
    c.en(0.93, () => { efectos.estallido(yo.libro, HUESO, 0.5); efectos.chispas(yo.libro, new THREE.Vector3(1, 0.8, 0.2), 18); efectos.polvo(yo.raiz.position, 10); c.temblar(0.025); });
    return 2.7;
  },

  empujon(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('empujon'); c.estocada(0.42, 0.28, 0.42, 0.7, 1.2);
    c.en(.42, () => esquirlas(efectos, yo.libro, HUESO, .85));
    c.en(0.42, () => { efectos.estallido(yo.libro, HUESO, 0.45); efectos.polvo(yo.raiz.position, 10); m.sacudir(ADELANTE, 3.6); c.temblar(0.03); c.decir(`−${a.valor}`, m.raiz); });
    return 2;
  },

  reves(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[1, 0]] });
    yo.heroe.hacer('reves'); c.estocada(0.32, 0.36, 0.52, 0.8, 1.3);
    c.en(0.55, () => { efectos.polvo(yo.raiz.position, 10); m.sacudir(new THREE.Vector3(0.6, 0, -0.9), 5); m.rumbo += 0.9; c.temblar(0.045); c.decir(`−${a.valor}`, m.raiz); });
    return 2.2;
  },

  curar(c, a) {
    const { yo, aliados: [o], efectos } = c, charco = lugar(1, -1), toca = 0.95;
    c.situar({ aliados: [[1, 0]], lejos: 1.1 });
    o.heroe.mirar(-Math.PI / 2, true); yo.heroe.hacer('curar');
    if (a.gasta) { efectos.agua(charco, 0.4, 1); c.emitir(0.3, 0.75, () => efectos.soltar({ n: 3, en: () => cerca(charco.clone().setY(0.2), 0.7), color: AGUA, tam: 0.06, dura: [0.35, 0.6], cae: 0, tapa: 0.75, a: () => yo.mano })); }
    c.emitir(toca, 0.8, () => efectos.soltar({ n: 2, en: () => cerca(o.raiz.position.clone().setY(0.1), 0.9), hacia: ARRIBA, abre: 0.15, rapidez: [0.9, 1.9], color: Math.random() < 0.5 ? HUESO : AGUA, tam: 0.05, dura: [0.5, 1], cae: 0 }));
    c.en(toca, () => {
      enviar(efectos, yo.mano, o.pecho, AGUA, .25);
      espiral(efectos, o.raiz.position.clone(), AGUA, 1, .74, .25, 2.15);
      sello(efectos, o.raiz.position, 'oma', yo.marca, AGUA, 1.22, .43); efectos.alumbrar(o.raiz.position.clone().setY(1.2), AGUA, 5, 1.1); });
    c.en(toca + 0.25, () => c.decir(`Cura ${a.valor! + (a.gasta?.suma ?? 0)}`, o.raiz));
    return 3;
  },

  leer: (c, a) => andar(c, a.valor!, 'leer', 1.04, 0),
  apurar: (c, a) => andar(c, a.valor!, 'apurar', 1.56 / 0.82, 3),
  correr: (c, a) => andar(c, a.valor!, 'correr', 2 / 0.68, 8),
};

/** Avanza en línea recta con esa animación. `rapidez` va en metros por segundo, para que no patine; `polvo` es cuánto levanta cada paso. */
export function andar(c: Campo, casillas: number, nombre: string, rapidez: number, polvo: number): number {
  const { yo, efectos } = c, dura = (casillas * 2) / rapidez, medio = (casillas - 1) / 2;
  c.situar({ yo: [-Math.ceil(medio), 0], lejos: 1.05, mira: 0.6 });
  const fin = lugar(casillas - Math.ceil(medio), 0); yo.heroe.mirar(hacia(yo.raiz.position, fin), true);
  c.en(0.05, () => { yo.heroe.hacer(nombre, nombre); efectos.zona([fin], dura + 0.6); });
  c.mueve(yo.raiz, fin, 0.05, dura, polvo > 5 ? (k) => mezcla(entra(k), k, 0.8) : parejo);
  if (nombre === 'leer' || nombre === 'apurar') {
    c.emitir(.28, dura - .36, () => efectos.soltar({ n: 1, en: yo.libro, hacia: new THREE.Vector3(-1, .82, 0), color: HUESO, tam: .049, rapidez: [.45, 1.23], dura: [.32, .56], cae: .51 }));
  }
  if (nombre === 'escurrir' || nombre === 'correr' || nombre === 'cubrirse') {
    const de = yo.raiz.position.clone();
    for (const lado of [-1, 1]) cinta(efectos, (k) => {
      const p = de.clone().lerp(fin, polvo > 5 ? mezcla(entra(k), k, .8) : k);
      p.z += lado * (.3 + .13 * Math.cos(14 * k)); p.y = .34 + .22 * Math.sin(14 * k + lado);
      return p;
    }, HUESO, dura, { ancho: .094, cola: .28, suave: true });
  }
  if (polvo) for (let t = 0.3; t < dura; t += 0.36) c.en(t, () => efectos.polvo(yo.raiz.position, polvo, 0.22));
  c.en(dura + 0.05, () => { yo.heroe.reposar(); if (polvo) efectos.polvo(fin, polvo * 2, 0.4); });
  return dura + 1;
}
