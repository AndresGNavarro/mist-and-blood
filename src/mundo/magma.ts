import * as THREE from 'three';
import { danoDe, leerDado } from '../reglas/combate.ts';
import type { MitadFuria } from '../reglas/furia.ts';
import { activarCorazon, empezarTurno, golpeMagma, recibirDano, vidaMaxima, type Corazon } from '../reglas/magma.ts';
import { lugar, type Campo } from './campo.ts';
import { ASCUA, BRASA, BRONCE, HUESO } from './efectos.ts';
import { arco, cinta, espiral, esquirlas } from './estelas.ts';
import { suave } from './ruido.ts';

const VIDA = new THREE.Color('#65eec1'), ARRIBA = new THREE.Vector3(0, 1, 0);
const EMBLEMA = new THREE.Vector3(0, 1.45, .24);
type Narrar = (texto: string, estado?: Corazon) => void;

/** Piedra de corteza oscura. Las juntas dejan ver el núcleo incandescente al girar. */
function piedra() {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.getAttribute('position');
  const esquinas = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    esquinas[i * 3 + i % 3] = 1;
    const r = 1 + .09 * Math.sin(17 * p.getX(i) + 25 * p.getZ(i) + 8 * p.getY(i));
    p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, p.getZ(i) * r);
  }
  g.setAttribute('esquina', new THREE.BufferAttribute(esquinas, 3));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 esquina; varying vec3 vB, vP;
      void main() {
        vB = esquina;
        vec4 vista = modelViewMatrix * vec4(position, 1.);
        vP = vista.xyz;
        gl_Position = projectionMatrix * vista;
      }`,
    fragmentShader: `varying vec3 vB, vP;
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        float luz = max(0., dot(n, normalize(vec3(-.42,.85,.31))));
        float d = min(vB.x, min(vB.y,vB.z));
        vec3 costra = mix(vec3(.021,.009,.016), vec3(.24,.083,.035), floor(luz*4.)/3.);
        vec3 vena = mix(vec3(3.7,1.48,.18), vec3(1.92,.14,.006), smoothstep(.0,.04,d));
        gl_FragColor = vec4(mix(vena,costra,smoothstep(.04,.09,d)),1.);
      }`,
  }));
}

function lanzar(c: Campo, puntos: number, narrar: Narrar) {
  const { yo, efectos: e, munecos: [m] } = c;
  const { ataque, alcance, furia } = golpeMagma(puntos);
  const blanco = lugar(alcance, 0), impacto = blanco.clone().setY(1.16);
  // En el patio el dado es neutro para comparar el bono de Furia entre ensayos.
  const dano = danoDe(ataque, leerDado(10)), tam = .155 + furia * .036;
  const suelta = 1.25, vuelo = .58, llega = suelta + vuelo;
  c.situar({ munecos: [[alcance, 0]], mira: blanco.x / 2 + .24, lejos: 1.31 });
  yo.heroe.hacer('magma');
  narrar(`Golpear 2 + ${furia} de Furia · Alcance ${alcance}`);
  e.zona([lugar(1, 0)], llega, BRONCE);
  e.zona([blanco], llega + .62, BRASA);

  const proyectil = piedra();
  e.agregar(proyectil, llega, (_, t) => {
    if (t < suelta) proyectil.position.copy(yo.maza);
    proyectil.rotation.set(5 * t, 3 * t, 2 * t);
    proyectil.scale.setScalar(tam * suave(.12, .89, t));
  });
  c.emitir(.14, .83, () => e.soltar({
    n: 1 + furia, en: yo.maza, abre: 1, rapidez: [.36, 1.1], color: ASCUA, tam: .042, dura: [.21, .48], cae: -.4,
  }));
  c.en(.65, () => e.alumbrar(yo.maza, BRASA, 4 + 2 * furia, .64));
  c.en(suelta, () => {
    const trayectoria = arco(yo.maza, impacto, .42);
    cinta(e, trayectoria, BRASA, vuelo, { ancho: tam * 1.64, cola: .32, corriente: 'brasa' });
    cinta(e, trayectoria, ASCUA, vuelo, { ancho: tam * .52, cola: .23 });
    c.tramo(suelta, vuelo, (k) => proyectil.position.copy(trayectoria(k)));
    c.emitir(suelta, vuelo, (k) => e.soltar({ n: 2, en: trayectoria(k), color: BRASA, tam: .068, rapidez: [.4, 1.3], dura: [.14, .38], cae: 3 }));
  });
  c.en(llega, () => {
    m.sacudir(blanco.clone().normalize(), 2 + dano);
    e.estallido(impacto, ASCUA, .62 + .14 * furia, .35);
    e.alumbrar(impacto, BRASA, 10 + 3 * furia, .48);
    esquirlas(e, impacto, BRASA, 1.28 + .19 * furia, 13 + 3 * furia);
    e.polvo(blanco, 15, .45);
    c.temblar(.011 * dano);
    c.detenerse(.065);
    c.decir(`−${dano}`, m.raiz, 1.82, 'golpe-3');
    narrar(`${dano} de daño a ${alcance} casillas · Conservas ${furia} de Furia`);
  });
  return llega + 2;
}

/** Una brasa por uso acompaña al guerrero hasta que se olvida la carta. */
function brasa(c: Campo, uso: number, dura: number) {
  const roca = piedra();
  const desde = c.yo.heroe.punto('pecho', EMBLEMA);
  c.efectos.agregar(roca, dura, (_, t) => {
    const a = t * 1.67 + uso * 2.4, s = suave(0, .48, t);
    roca.position.set(.83 * Math.cos(a), .88 + .14 * Math.cos(a * 2), .83 * Math.sin(a)).lerp(desde, 1 - s);
    roca.rotation.set(a, 2 * t, t);
    roca.scale.setScalar(.113 * suave(0, .18, t) * suave(dura, dura - .38, t));
  });
}

function persistir(c: Campo, narrar: Narrar) {
  const { yo, efectos: e, munecos: [m] } = c;
  const pie = lugar(0, 0), pecho = () => yo.heroe.punto('pecho', EMBLEMA);
  c.situar({ munecos: [[1, 0]], mira: .86, lejos: .92 });
  yo.heroe.mirar(1.13, true);
  // Tres turnos de ejemplo. La duración real depende de los daños recibidos.
  const golpes = [3, 1, 2], intervalo = 2.72, fin = intervalo * golpes.length + .6;
  let estado = activarCorazon(vidaMaxima - 4, 0);
  narrar('Persistente en juego · Comienza el ensayo', estado);
  golpes.forEach((dano, i) => {
    const inicio = .24 + i * intervalo, cura = inicio + .54, golpe = inicio + 1.52;
    c.en(inicio, () => yo.heroe.hacer('corazon'));
    c.en(cura, () => {
      const antes = estado.vida;
      estado = empezarTurno(estado);
      const salud = estado.vida - antes;
      espiral(e, pie, VIDA, .92, .8, .22, 1.61, 2, 1.08, .16);
      e.onda(pie, 1, .72, VIDA);
      e.estallido(pecho(), VIDA, .42, .32);
      e.alumbrar(pecho(), VIDA, 6, .6);
      c.decir(`+${salud} vida`, yo.raiz, 2.13, 'curacion');
      narrar(`Turno ${i + 1} · Recuperas ${salud} de vida`, estado);
    });
    c.embiste(m, pie, golpe, 1.04);
    c.en(golpe, () => {
      estado = recibirDano(estado, dano);
      yo.heroe.hacer('latido');
      e.chispas(pecho(), ARRIBA, 26);
      e.estallido(pecho(), ASCUA, .62, .35);
      e.alumbrar(pecho(), BRASA, 8, .58);
      e.onda(pie, 1.38, .71, BRASA);
      brasa(c, i, fin - golpe);
      c.temblar(.026);
      c.decir(`−${dano} vida`, yo.raiz, 2, 'herida');
      narrar(`Recibes ${dano} de daño · +1 Furia · +1 experiencia`, estado);
    });
  });
  c.en(fin - .55, () => {
    e.soltar({ n: 48, en: pecho, hacia: ARRIBA, rapidez: [.8, 2], color: HUESO, tam: .034, cae: 1 });
    narrar('Tercer uso · Se olvida la carta', estado);
  });
  return fin + 1.6;
}

export function ensayarMagma(c: Campo, mitad: MitadFuria, furia: number, narrar: Narrar) {
  c.ensayar((patio) => mitad === 'superior' ? lanzar(patio, furia, narrar) : persistir(patio, narrar));
}
