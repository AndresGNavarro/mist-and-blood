import * as THREE from 'three';
import { hacia, lugar, parejo, sale, vaiven, type Campo, type Guion } from './campo.ts';
import { AGUA, ASCUA, BRASA, HUESO, ORO } from './efectos.ts';
import { arco, cinta, enviar, espiral, esquirlas, virote } from './estelas.ts';
import { danio, impacto, recitar, segun, tono } from './fuerza.ts';
import { ADELANTE, ARRIBA, puntos } from './habilidades.ts';
import { andar } from './habilidades_cronista.ts';
import { sello } from './sellos.ts';
import { alas, brote, huella, polillas } from './materia.ts';
import { abrojos, lazo, mira, naipes } from './utileria.ts';
import { construir } from './piezas.ts';
import { Taller, type Material } from './taller.ts';

// Los segundos de salida y contacto son los de arte3d/habilidades_ballestera.py y habilidades_velada.py.
const VERDE = new THREE.Color('#82efb0'), NIEBLA = new THREE.Color('#9982ce');
const pecho = (o: THREE.Object3D) => o.position.clone().setY(1.15);
const laterales: [number, number][] = [[1, 0], [0, -1], [-1, 1]];

const disparar = (nombre: string, t: number): Guion => (c, a) => {
  const { yo, munecos: [m], efectos } = c, lejos = a.alcance!, vuelo = .09 + .044 * lejos;
  const color = a.marca ? ORO : a.quieto ? HUESO : VERDE;
  c.situar({ munecos: [[lejos, 0]], lejos: 1.05 + lejos * .15, mira: lejos });
  yo.heroe.hacer(nombre);
  if (a.tipo === 'acechar') {
    const inicio = lugar(lejos - 1, -1), fin = lugar(lejos, 0);
    m.poner(inicio, hacia(inicio, fin)); c.mueve(m.raiz, fin, .6, 1.07);
  }
  if (a.quieto || a.tipo === 'acechar') c.en(t - .74, () => mira(efectos, () => pecho(m.raiz), c.camara, color, .76));
  c.en(t, () => {
    const de = yo.mano;
    virote(efectos, de, pecho(m.raiz), color, vuelo, { tam: a.quieto ? 1.52 : 1 });
    efectos.estallido(de, color, a.quieto ? .61 : .4, .19);
    if (a.atrae) lazo(efectos, () => yo.izquierda, () => pecho(m.raiz), vuelo, 1.42, 'cuerda');
  });
  c.en(t + vuelo, () => {
    const p = pecho(m.raiz), valor = a.valor! + (a.adelanta ?? 0);
    efectos.estallido(p, color, .35 + valor * .13); esquirlas(efectos, p, color, .5 + valor * .26);
    m.sacudir(ADELANTE, 2 + valor * 1.6); c.temblar(.015 * valor); c.decir(`−${valor}`, m.raiz);
    if (a.marca) {
      mira(efectos, () => pecho(m.raiz), c.camara, ORO, 1.72);
      c.despues(.54, () => c.decir(`Marcado +${a.marca}`, m.raiz));
    }
    if (a.quieto) { c.detenerse(.05); efectos.polvo(m.raiz.position, 15); }
  });
  if (a.atrae) {
    c.mueve(m.raiz, lugar(lejos - a.atrae, 0), 1, .49, sale);
    c.emitir(1, .49, () => efectos.polvo(m.raiz.position, 1, .19));
    c.en(1.03, () => m.sacudir(ADELANTE, -4));
  }
  return yo.heroe.dura(nombre) + .78;
};

export const BALLESTERA: Record<string, Guion> = {
  adelantar: disparar('adelantar', .3), marcar: disparar('marcar', .68), cuerda: disparar('cuerda', .44),
  asentar: disparar('asentar', 1.32), acechar: disparar('acechar', 1.72),

  punta(c, a, voz) {
    const { yo, munecos: [m, n], efectos } = c, color = tono(voz, BRASA);
    c.situar({ munecos: [[2, 0], [3, 0]], lejos: 1.58, mira: 3.1 });
    const t = recitar(c, 'punta', voz, a, { desde: .2, pausa: .45, suelta: 1.08, color: BRASA })(1.08);
    const vuelo = segun(voz, .52, .34, .26);
    c.en(t, () => {
      const de = yo.mano, fin = pecho(n.raiz), alto = segun(voz, .21, .065, .02);
      const va = arco(de, fin, alto);
      virote(efectos, de, fin, color, vuelo, { alto, tam: .58 + .43 * voz });
      if (voz > 1) cinta(efectos, va, BRASA, vuelo, { ancho: .23 * voz, cola: .34, corriente: 'brasa' });
      c.emitir(t, vuelo, (k) => efectos.soltar({ n: voz * 2, en: va(k), color: voz === 1 ? NIEBLA : ASCUA, tam: .11, rapidez: [.5, 2], cae: -1, tapa: voz === 1 ? .85 : 0 }));
      const toca = vuelo * (m.raiz.position.x - de.x) / (fin.x - de.x);
      c.despues(toca, () => {
        impacto(c, va(toca / vuelo), voz, BRASA); m.sacudir(ADELANTE, 2.6 * voz); danio(c, m.raiz, voz, puntos(a, voz));
        huella(efectos, m.raiz.position, 'brasa', .47 * voz, 1.95);
      });
      if (voz === 3) for (let i = 0; i < 6; i++) c.despues(vuelo * (i + 1) / 6, () => efectos.fuego(va((i + 1) / 6), .24, .76, 1.27));
    });
    c.en(t + vuelo, () => {
      brote(efectos, n.raiz.position, 'brasa', .43 * voz, .84 * voz, .68);
      huella(efectos, n.raiz.position, 'brasa', .64 * voz, 2.02);
      esquirlas(efectos, pecho(n.raiz), color, 1.1); n.sacudir(ADELANTE, 4); c.decir(`−${a.atraviesa}`, n.raiz);
    });
    return t + 2.41;
  },

  grito(c, a, voz) {
    const { yo, munecos, efectos } = c, color = tono(voz, ORO);
    c.situar({ munecos: laterales, lejos: 1.72, mira: .4 });
    const t = recitar(c, 'grito', voz, a, { desde: .2, pausa: .55, suelta: .94, color: ORO, mano: () => yo.pecho.setY(1.57) })(.94);
    for (let i = 0; i < voz; i++) c.en(t + i * .14, () => efectos.onda(yo.raiz.position, 4.6 - i * .31, .74, color));
    c.en(t, () => {
      huella(efectos, yo.raiz.position, 'voz', 4.42, 1.42);
      brote(efectos, yo.raiz.position, 'voz', 2.34, .9 * voz, .74);
    });
    munecos.forEach((m, i) => {
      const d = m.raiz.position.clone().normalize(), destino = m.raiz.position.clone().addScaledVector(d, 2 * a.empuja!);
      c.en(t, () => efectos.voces(yo.pecho, hacia(yo.raiz.position, destino), 4.42, .57, color));
      c.en(t + .16, () => {
        const p = pecho(m.raiz);
        if (!i) impacto(c, p, voz, ORO); else esquirlas(efectos, p, color, .53 * voz);
        danio(c, m.raiz, voz, puntos(a, voz)); m.sacudir(d, 2.35 * voz);
      });
      c.mueve(m.raiz, destino, t + .19, segun(voz, .67, .49, .32), sale);
      c.emitir(t + .21, .35, () => efectos.polvo(m.raiz.position, 1, .18));
    });
    return t + 2.15;
  },

  lluvia(c, a, voz) {
    const { yo, efectos, munecos } = c, n = segun(voz, 1, 3, 5), total = puntos(a, voz), color = tono(voz, ORO);
    c.situar({ munecos: [[3, 0], [2, 1], [2, -1]].slice(0, Math.min(n, a.blancos!)) as [number, number][], lejos: 1.78, mira: 3 });
    const t = recitar(c, 'lluvia', voz, a, { desde: .2, pausa: .8, suelta: .92, color: ORO })(.92);
    // La ballesta suelta 1, 3 o 5 virotes. El daño total es el de tir, no se multiplica por blanco.
    const blancos = munecos.filter((m) => m.raiz.visible);
    for (let i = 0; i < n; i++) {
      const sale = t + i * .13, vuelo = .69 - .04 * voz, m = blancos[i % blancos.length];
      const valor = Math.floor(total / n) + Number(i < total % n);
      c.en(sale, () => {
        const de = yo.mano;
        virote(efectos, de, pecho(m.raiz), color, vuelo, { alto: .87 + .35 * voz, lado: (i - (n - 1) / 2) * .57, tam: 1.17 });
        efectos.estallido(de, color, .41, .15);
        if (i < blancos.length) sello(efectos, m.raiz.position, 'tir', yo.marca, color, .93, vuelo, { dura: .43 });
      });
      c.en(sale + vuelo, () => {
        if (i < blancos.length) brote(efectos, m.raiz.position, 'voz', .3 * voz, .85 * voz, .62);
        if (!i) impacto(c, pecho(m.raiz), voz, ORO);
        else { esquirlas(efectos, pecho(m.raiz), color, 1.21); efectos.estallido(pecho(m.raiz), color, .78); }
        m.sacudir(ADELANTE, 1 + voz * 1.45); danio(c, m.raiz, voz, valor);
      });
    }
    return t + 2.93;
  },

  abrojos(c, a) {
    const { yo, munecos: [m], efectos } = c, fin = lugar(a.alcance!, 0);
    c.situar({ munecos: [[a.alcance! + 1, 0]], mira: 3, lejos: 1.42 }); yo.heroe.hacer('abrojos');
    c.en(.64, () => { abrojos(efectos, yo.izquierda, fin); efectos.zona([fin], 1.68, VERDE); });
    c.mueve(m.raiz, fin, 1.31, .74);
    c.en(2.05, () => { esquirlas(efectos, fin.clone().setY(.21), HUESO, 1.27); efectos.chispas(fin, ARRIBA); m.sacudir(ADELANTE, 5); c.decir(`Trampa −${a.valor}`, m.raiz); });
    return 3.69;
  },
  avistar(c) {
    c.situar({ munecos: [[2, -1], [2, 1]], mira: 2.5, lejos: 1.5 }); c.yo.heroe.hacer('avistar');
    c.munecos.slice(0, 2).forEach((m, i) => c.en(.51 + .81 * i, () => {
      mira(c.efectos, () => pecho(m.raiz), c.camara, VERDE, 1.04);
      if (i) naipes(c.efectos, pecho(m.raiz), c.camara, 1, VERDE);
    }));
    return 3.23;
  },
  recargar(c) {
    c.situar({ mira: .29 }); c.yo.heroe.hacer('recargar');
    c.en(1.15, () => { c.efectos.chispas(c.yo.izquierda, ARRIBA, 11); naipes(c.efectos, c.yo.pecho.clone().addScaledVector(ADELANTE, .84), c.camara, 1, VERDE); });
    c.en(1.36, () => c.decir('Recupera un disparo', c.yo.raiz));
    return 3;
  },
  apuntar(c, a) {
    c.situar({ munecos: [[3, 0]], lejos: 1.52, mira: 3 }); c.yo.heroe.hacer('apuntar');
    c.en(.49, () => mira(c.efectos, () => pecho(c.munecos[0].raiz), c.camara, VERDE, 1.8));
    c.en(1.47, () => { c.efectos.estallido(c.yo.mano, VERDE, .36); c.decir(`Alcance +${a.valor}`, c.yo.raiz); });
    return 3.21;
  },
  escurrir: (c, a) => andar(c, a.valor!, 'escurrir', 1.5 / .74, 2),
  encender(c, a) {
    const dura = andar(c, a.valor!, 'encender', 1.39, 3), fuego = lugar(0, -1);
    c.efectos.fuego(fuego, .54, .85, 1.73, { baja: .72, a: () => c.yo.mano });
    c.emitir(1.34, dura - 1.94, () => c.efectos.soltar({ n: 2, en: c.yo.mano, hacia: ARRIBA, color: ASCUA, tam: .085, cae: -1, dura: [.15, .36] }));
    c.en(dura - 1.07, () => c.decir('Virote encendido', c.yo.raiz)); return dura + .6;
  },
  cubrirse(c, a) {
    const dura = andar(c, a.alcance!, 'cubrirse', 1.8 / .62, 7);
    const t = new Taller(); construir(t, [{ tipo: 'lapida', x: 0, z: 0, semilla: 2 }]);
    const roca: THREE.Material = new THREE.MeshStandardMaterial({ color: '#9297ae', vertexColors: true });
    const [piedra] = t.terminar({ roca } as Record<Material, THREE.Material>);
    piedra.geometry.center(); piedra.position.copy(lugar(2, -1)).setY(.52);
    c.efectos.agregar(piedra, dura, (k) => { piedra.scale.y = 1 - Math.max(0, k - .94) / .06; });
    return dura;
  },
  retroceder(c, a) {
    c.situar({ yo: [1, 0], munecos: [[2, 0]], lejos: 1.35, mira: 1 });
    const dura = a.valor! * 2 / 1.35; c.yo.heroe.hacer('retroceder', 'retroceder');
    c.mueve(c.yo.raiz, lugar(1 - a.valor!, 0), .05, dura, parejo);
    for (let t = .3; t < dura; t += .37) c.en(t, () => c.efectos.polvo(c.yo.raiz.position, 4, .23));
    c.en(dura + .05, () => c.yo.heroe.reposar()); return dura + 1;
  },
};

/** La Velada recoge a sus compañeros con la mano izquierda. La derecha sostiene el incensario. */
function curacion(c: Campo, o: THREE.Object3D, valor: number): void {
  const p = o.position.clone();
  espiral(c.efectos, p, AGUA, .94, .84, .28, 2.05, 2, 1.15, .15);
  c.efectos.soltar({ n: 27, en: p.clone().setY(.27), color: HUESO, rapidez: [1.1, 2.5], abre: .42, tam: .077, cae: .1, dura: [.53, 1.1] });
  c.decir(`Cura ${valor}`, o);
}

export const VELADA: Record<string, Guion> = {
  volver(c, a, voz) {
    const { yo, aliados: [o], efectos, piloto } = c, color = tono(voz, AGUA), r = o.raiz;
    c.situar({ aliados: [[2, 0]], lejos: 1.43, mira: 2 });
    r.rotation.z = -1.54; r.position.y = .22; o.heroe.mirar(-Math.PI / 2, true);
    const cuando = recitar(c, 'volver', voz, a, { desde: .2, pausa: .85, suelta: 1.25, color: AGUA, mano: () => yo.izquierda });
    const t = cuando(1.25), pie = r.position.clone().setY(0), sube = segun(voz, 1.18, .87, .7);
    c.en(t - .36, () => sello(efectos, pie, 'oma', yo.marca, color, 1.1 + .24 * voz, .71, { dura: 1.55 }));
    c.en(t, () => enviar(efectos, yo.izquierda, pie.clone().setY(.46), color, .32, .51 * voz));
    c.en(t + .31, () => {
      huella(efectos, pie, 'agua', 1.2 + .42 * voz, 2.25);
      alas(efectos, pie, c.camara, voz, sube);
      const anima = piloto?.lanzar('anima', pie, segun(voz, .78, .91, 1), 2.35 / (sube + 1.65));
      if (!anima) {
        espiral(efectos, pie, color, 1.12, 1.22, .27, 2.24, voz, 1.14);
        efectos.agua(pie, .62, 1.52, .32 * voz);
      }
      efectos.alumbrar(pie.clone().setY(.6), color, 3 * voz, 1.63);
    });
    // El Baluarte ya tiene una transición de rodilla a pie que mantiene las manos en sus armas.
    // Entra de rodillas al salir del agua y recupera el equilibrio tras apoyar los pies.
    if (o.marca === 'baluarte') c.en(t + .25, () => o.heroe.hacer('levantar'));
    c.tramo(t + .31, sube, (k) => {
      r.rotation.z = -1.54 * (1 - k);
      r.position.y = .22 * (1 - k) + (voz === 3 ? .58 * Math.sin(k * Math.PI) : 0);
    }, vaiven);
    c.en(t + .31 + sube, () => { curacion(c, r, puntos(a, voz)); efectos.polvo(pie, 6); });
    return t + sube + 2.1;
  },

  respiro(c, a, voz) {
    const { yo, aliados: [o], efectos } = c, color = tono(voz, ORO);
    c.situar({ aliados: [[2, 0]], lejos: 1.39, mira: 2 }); o.heroe.mirar(-Math.PI / 2, true);
    const t = recitar(c, 'respiro', voz, a, { desde: .2, pausa: .55, suelta: 1.15, color: ORO, mano: () => yo.izquierda })(1.15);
    c.en(t, () => {
      if (voz === 1) cinta(efectos, arco(yo.izquierda, o.pecho, -.48), color, .51, { ancho: .16 });
      else enviar(efectos, yo.izquierda, o.pecho, color, .51, .5 * voz);
      if (voz === 3) cinta(efectos, arco(yo.izquierda, o.pecho, .78), HUESO, .51, { ancho: .17 });
    });
    c.en(t + .5, () => {
      brote(efectos, o.raiz.position, 'voz', .48 * voz, 1.34 * voz, 1.43);
      polillas(efectos, o.raiz.position, color, .92, voz * 2, 1.8);
      espiral(efectos, o.raiz.position, color, 1.34, .83, .53, 1.93, voz, .9, .17);
      naipes(efectos, o.pecho.addScaledVector(ADELANTE, -.86), c.camara, voz === 3 ? 2 : 1, color);
      efectos.alumbrar(o.pecho, color, 2 * voz, 1.32);
      c.decir(segun(voz, '1 carta al azar', '1 carta', '2 cartas'), o.raiz, 2.22, `golpe-${voz}`);
    });
    return t + 2.52;
  },

  velo(c, a, voz) {
    const { yo, munecos, efectos } = c, color = tono(voz, NIEBLA);
    c.situar({ munecos: laterales, lejos: 1.5, mira: .21 });
    const cuando = recitar(c, 'velo', voz, a, { desde: .35, pausa: .45, suelta: 1.1, color: BRASA }), t = cuando(1.1);
    c.emitir(cuando(.36), t - cuando(.36), () => efectos.soltar({ n: 1, en: yo.mano, color, tam: .24, cae: 0, rapidez: [.15, .34], tapa: .93 }));
    c.en(t, () => {
      efectos.vapor(yo.raiz.position, .67 + .36 * voz, segun(voz, .74, 1.37, 2.13), 2.6, color);
      huella(efectos, yo.raiz.position, 'vapor', 2 + .62 * voz, 2.62);
      polillas(efectos, yo.raiz.position, color, 1 + .54 * voz, voz * 5, 2.46);
      espiral(efectos, yo.raiz.position, ASCUA, .62, .36, 2.27, .72, voz, -.7, .19);
    });
    munecos.forEach((m, i) => c.en(t + .19, () => {
      const p = pecho(m.raiz);
      if (!i) impacto(c, p, voz, BRASA); else esquirlas(efectos, p, ASCUA, voz * .44);
      efectos.soltar({ n: 4 * voz, en: p, color, tam: .28, tapa: .9, rapidez: [.25, 1.25], cae: -.3 });
      m.sacudir(m.raiz.position.clone().normalize(), 2.4 * voz); danio(c, m.raiz, voz, puntos(a, voz));
    }));
    return t + 2.78;
  },

  cadena(c, a) {
    const { yo, munecos: [m, n], efectos } = c, doble = a.gasta?.otro;
    c.situar({ munecos: doble ? [[2, 0], [1, -1]] : [[2, 0]], lejos: 1.45, mira: 2.1 }); yo.heroe.hacer('cadena');
    if (doble) efectos.fuego(lugar(0, 1), .55, .93, .92, { sube: .06, baja: .64, a: () => yo.mano });
    c.emitir(.32, .58, () => efectos.soltar({ n: 2, en: yo.mano, color: ASCUA, tam: .096, rapidez: [.3, .75], cae: -1 }));
    c.en(.73, () => lazo(efectos, () => yo.mano, () => pecho(m.raiz), .19, .72, 'cadena'));
    c.en(.92, () => {
      const p = pecho(m.raiz);
      esquirlas(efectos, p, ASCUA, 1.61); m.sacudir(ADELANTE, 6); c.temblar(.042); c.decir(`−${a.valor}`, m.raiz);
      if (doble) {
        cinta(efectos, arco(p, pecho(n.raiz), .36, .32), BRASA, .21, { ancho: .4 });
        c.despues(.21, () => { esquirlas(efectos, pecho(n.raiz), BRASA, 1.21); n.sacudir(ADELANTE, 5); c.decir(`−${a.valor}`, n.raiz); });
      }
    });
    return 3.08;
  },
  amarre(c, a) {
    const { yo, munecos: [m], efectos } = c;
    c.situar({ munecos: [[a.alcance!, 0]], lejos: 1.3, mira: 2 }); yo.heroe.hacer('amarre');
    c.en(.38, () => lazo(efectos, () => yo.mano, () => m.raiz.position.clone().setY(.26).addScaledVector(ADELANTE, -.34), .18, 1.77, 'amarre'));
    c.en(.56, () => { efectos.chispas(m.raiz.position, ARRIBA); m.sacudir(ADELANTE, 4); c.decir(`−${a.valor}`, m.raiz); });
    c.en(1.01, () => { m.sacudir(ADELANTE, -5); efectos.polvo(m.raiz.position, 11); c.decir('Inmovilizado', m.raiz); });
    return 2.85;
  },
  nadie(c, a) {
    const { yo, munecos: [m], aliados: [o], efectos } = c;
    c.situar({ munecos: [[1, 0]], aliados: [[-1, -1]], lejos: 1.31, mira: .55 });
    o.heroe.mirar(-Math.PI / 2, true); o.raiz.rotation.z = -1.46; o.raiz.position.y = .2; yo.heroe.hacer('nadie');
    c.en(.21, () => enviar(efectos, pecho(o.raiz).setY(.31), yo.mano.setY(1.91), NIEBLA, .55));
    c.en(.9, () => { esquirlas(efectos, pecho(m.raiz), BRASA, 1.73); m.sacudir(ADELANTE, 8); c.temblar(.07); c.detenerse(.05); c.decir(`−${a.valor! + a.duelo!}`, m.raiz); });
    return 2.88;
  },

  guiar(c, a) {
    const { yo, aliados, efectos } = c;
    c.situar({ aliados: [[-1, 1], [-1, -1]], lejos: 1.54, mira: .82 }); yo.heroe.hacer('guiar');
    aliados.slice(0, a.blancos).forEach((o, i) => {
      const t = .51 + .52 * i, fin = lugar(a.valor! - 1, i ? -1 : 1);
      c.en(t, () => { enviar(efectos, yo.mano, o.pecho, ORO, .37); efectos.zona([fin], 1.94, HUESO); });
      c.en(t + .35, () => o.heroe.caminar(2.52));
      c.mueve(o.raiz, fin, t + .35, 1.59, parejo); c.en(t + 1.94, () => o.heroe.caminar(0));
    });
    return 3.74;
  },
  humear(c, a) {
    const { yo, efectos } = c, p = lugar(a.alcance!, 0);
    c.situar({ lejos: 1.33, mira: 2 }); yo.heroe.hacer('humear');
    c.en(.78, () => {
      const va = arco(yo.mano, p.clone().setY(.15), .17, .54);
      cinta(efectos, va, NIEBLA, .48, { ancho: .5, suave: true });
      c.emitir(.78, .48, (k) => efectos.soltar({ n: 1, en: va(k), color: NIEBLA, tam: .37, rapidez: [.28, .53], cae: 0, tapa: .94 }));
    });
    c.en(1.22, () => { efectos.zona([p], 2.1, NIEBLA); efectos.vapor(p, 1.03, 1.65, 2.18, NIEBLA); polillas(efectos, p, NIEBLA, 1.34, 5, 1.74); });
    return 3.52;
  },
  ungir(c, a) {
    const { yo, efectos, aliados } = c;
    c.situar({ aliados: [[0, 1], [0, -1]], lejos: 1.42, mira: .57 }); yo.heroe.hacer('ungir');
    if (a.gasta) efectos.agua(lugar(-1, 0), .51, .9);
    aliados.slice(0, 2).forEach((o, i) => {
      c.en(.61 + .83 * i, () => {
        enviar(efectos, yo.mano, o.pecho, AGUA, .32);
        c.despues(.32, () => curacion(c, o.raiz, a.valor! + (a.gasta?.suma ?? 0)));
      });
    });
    return 3.61;
  },
  avivar(c) {
    const { yo, efectos } = c, p = lugar(1, 0);
    c.situar({ mira: 1 }); yo.heroe.hacer('avivar');
    c.en(.96, () => { cinta(efectos, arco(yo.mano, p, .27), ASCUA, .38, { ancho: .29 }); efectos.chispas(yo.mano, ADELANTE); });
    c.en(1.32, () => { efectos.fuego(p, .56, 1.16, 2); espiral(efectos, p, BRASA, .61, .66, .16, 1.29); });
    return 3.5;
  },
  ocultar(c) {
    const { yo, aliados: [o], munecos: [m], efectos } = c;
    c.situar({ munecos: [[2, 0]], aliados: [[1, -1]], lejos: 1.32, mira: 1.85 }); yo.heroe.hacer('ocultar');
    c.en(.49, () => { efectos.vapor(yo.raiz.position, .81, 2.1, 2.11, NIEBLA); espiral(efectos, yo.raiz.position, NIEBLA, .79, .96, .2, 1.8, 3); });
    c.en(1.12, () => { m.rumbo = hacia(m.raiz.position, o.raiz.position); c.decir('Oculta', yo.raiz); });
    return 3.12;
  },
  traer(c, a) {
    const { yo, aliados: [o], efectos } = c, fin = lugar(1, 0);
    c.situar({ aliados: [[a.alcance!, 0]], lejos: 1.53, mira: 2.88 }); yo.heroe.hacer('traer');
    c.en(.44, () => { enviar(efectos, yo.izquierda, o.pecho, NIEBLA, .26); efectos.vapor(o.raiz.position, .81, 1.7, 1.16, NIEBLA); });
    c.mueve(o.raiz, fin, .7, .62);
    c.tramo(.7, .62, (k) => { o.raiz.position.y = .32 * Math.sin(k * Math.PI); });
    c.emitir(.7, .62, () => efectos.soltar({ n: 3, en: o.pecho, color: NIEBLA, tam: .15, cae: -.5, rapidez: [.6, 1.4] }));
    c.en(1.28, () => { efectos.polvo(fin, 12); espiral(efectos, fin, NIEBLA, .5, .96, .26, 1.69); });
    return 2.85;
  },
  velar(c, a) {
    const { yo, aliados: [o], efectos } = c;
    c.situar({ aliados: [[1, 0]], lejos: 1.24, mira: .86 }); yo.heroe.hacer('velar', 'velando');
    c.en(.73, () => sello(efectos, yo.raiz.position, 'oma', yo.marca, AGUA, 2.62, 1.15, { dura: 2.12 }));
    c.en(1.56, () => enviar(efectos, yo.mano, o.pecho, AGUA, .38));
    c.en(1.94, () => curacion(c, o.raiz, a.valor!)); c.en(3.82, () => yo.heroe.reposar());
    return 4.47;
  },
  deslizar(c, a) {
    const dura = andar(c, a.vapor!, 'deslizar', 1.94, 0);
    c.efectos.vapor(c.yo.raiz.position, 1.1, 1.65, 1.65, NIEBLA);
    polillas(c.efectos, c.yo.raiz.position, NIEBLA, 1.22, 5, 1.5);
    c.emitir(.13, dura - 1.1, () => c.efectos.soltar({ n: 1, en: c.yo.raiz.position.clone().setY(.15), color: NIEBLA, tam: .34, rapidez: [.2, .6], cae: -.13, tapa: .88 }));
    return dura;
  },
  arrimar: (c, a) => caminarJuntos(c, a.valor!, 1.28, a.abriga),
  llevar: (c, a) => caminarJuntos(c, a.valor!, 1.07),
};

function caminarJuntos(c: Campo, pasos: number, rapidez: number, escudo?: number): number {
  const { yo, aliados: [o], efectos } = c, dura = pasos * 2 / rapidez, x = 1 - pasos;
  c.situar({ yo: [x, 0], aliados: [[escudo ? 1 : x, -1]], lejos: 1.26, mira: 1.08 });
  yo.heroe.hacer(escudo ? 'arrimar' : 'llevar', escudo ? 'arrimar' : 'llevar');
  c.mueve(yo.raiz, lugar(1, 0), 0, dura, parejo);
  if (!escudo) {
    o.heroe.caminar(rapidez); c.mueve(o.raiz, lugar(1, -1), 0, dura, parejo);
    for (let t = .2; t < dura; t += .9) c.en(t, () => enviar(efectos, yo.izquierda, o.pecho, NIEBLA, .44, .53));
  }
  c.en(dura, () => {
    yo.heroe.reposar(); o.heroe.caminar(0);
    if (escudo) for (const h of [yo, o]) {
      efectos.placa(h.raiz.position, Math.PI / 2, 1.62, .93); c.decir(`Escudo ${escudo}`, h.raiz);
    }
  });
  return dura + (escudo ? 1.74 : .87);
}
