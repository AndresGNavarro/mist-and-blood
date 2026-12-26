import * as THREE from 'three';
import { HUMO, type Efectos } from './efectos.ts';
import { arco, cinta, esquirlas, virote } from './estelas.ts';
import type { Heroe } from './heroe.ts';
import { limitar, sembrar, suave } from './ruido.ts';
import { TINTA } from './tinta.ts';

const PASOS = 72, ANCHO = 0.95, COLA = 0.8, GRIETAS = 1.5; // ancho en metros, cola en partes del recorrido y grietas en segundos
const MARCO = `varying vec2 vK; void main(){ vK = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const AZAR = 'float azar(float n){ return fract(sin(n * 91.7) * 4375.5); }';

/** Con qué ataca cada quien. `hueso` y `punta` son el extremo de su arma, en el lugar que tiene con los brazos en reposo de modelado; los tiempos, segundos de la animación. */
export type Ataque = { hueso: string; punta: [number, number, number]; color: string } & (
  | { tipo: 'tajo'; desde?: number; hasta?: number; pega?: number; rompe?: boolean }
  | { tipo: 'tiro' | 'voz'; en: number });
type Piso = (x: number, z: number) => number;

/** El dibujo que acompaña a un ataque. */
export interface Golpe {
  /** Lo que queda en el suelo. */
  readonly grupo: THREE.Group;
  limpiar(): void;
  /** `t` es el segundo en que va la animación, o -1 si no está atacando. Devuelve si acaba de pegar. */
  actualizar(dt: number, t: number, piso: Piso): boolean;
}
export const armarGolpe = (heroe: Heroe, efectos: Efectos, a: Ataque, animacion = 'golpe'): Golpe => (a.tipo === 'tajo' ? new Tajo(heroe, efectos, a, animacion) : new Disparo(heroe, efectos, a));

/** El rastro del arma: núcleo blanco, orilla de color y una pincelada negra. Sigue el recorrido real de la animación; con `rompe`, al caer abre grietas en el suelo. */
class Tajo implements Golpe {
  readonly grupo = new THREE.Group();
  private inicio: number;
  private fin: number;
  private impacto: number; // segundo en que el arma pega
  private color: THREE.Color;
  private punta: THREE.Vector3;
  private estela: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rotura: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private golpe = new THREE.Vector3(); // dónde pega, respecto al personaje
  private antes = -1;
  private edad = Infinity;

  constructor(private heroe: Heroe, private efectos: Efectos, private ataque: Ataque & { tipo: 'tajo' }, animacion: string) {
    const { hueso, desde, hasta } = ataque, punta = (this.punta = new THREE.Vector3(...ataque.punta)); this.color = new THREE.Color(ataque.color);
    const dura = heroe.dura(animacion), n = 120, cabos = heroe.recorrer(animacion, n, [[hueso, punta], ['pecho', new THREE.Vector3(0, 1.3, 0.05)]]), rapidez = cabos.map(([p], i) => (i ? (p.distanceTo(cabos[i - 1][0]) * n) / dura : 0));
    // Si no se dice cuándo, el arma sube despacio y cae: el tajo es lo que recorre desde lo alto hasta donde se frena abajo.
    const alto = cabos.reduce((m, [p], i) => (p.y > cabos[m][0].y ? i : m), 0), pico = rapidez.reduce((m, v, i) => (i > alto && v > rapidez[m] ? i : m), alto + 1); let a = pico, b = pico;
    while (a > alto && rapidez[a - 1] > rapidez[pico] * 0.22) a--;
    while (b < n - 1 && cabos[b + 1][0].y < cabos[b][0].y - 0.004) b++;
    let pega = b;
    if (desde !== undefined && hasta !== undefined) { // sin `pega`, golpea donde va más rápido
      a = Math.round((desde / dura) * n); b = Math.min(n - 1, Math.round((hasta / dura) * n)); pega = rapidez.reduce((m, v, i) => (i > a && i <= b && v > rapidez[m] ? i : m), a + 1);
      if (ataque.pega !== undefined) pega = Math.min(b, Math.round((ataque.pega / dura) * n));
    }
    this.inicio = (a / n) * dura; this.fin = (b / n) * dura; this.impacto = (pega / n) * dura; this.golpe.copy(cabos[pega][0]);

    // Una cinta que siempre da la cara a la cámara: así se lee igual desde cualquier lado. Pasa un poco más afuera que el arma, para exagerarla.
    const curva = new THREE.CatmullRomCurve3(cabos.slice(a, b + 1).map(([p, eje]) => eje.clone().lerp(p, 1.08))), pos: number[] = [], rumbo: number[] = [], uv: number[] = [], ind: number[] = [];
    for (let i = 0; i <= PASOS; i++) {
      const p = curva.getPoint(i / PASOS), t = curva.getTangent(i / PASOS);
      for (const w of [0, 1]) { pos.push(p.x, Math.max(p.y, 0.1), p.z); rumbo.push(t.x, t.y, t.z); uv.push(i / PASOS, w); }
      if (i) { const o = i * 2; ind.push(o - 2, o - 1, o, o - 1, o + 1, o); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rumbo', new THREE.Float32BufferAttribute(rumbo, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
    this.estela = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFrente: { value: 0 }, uColor: { value: this.color }, uTinta: { value: TINTA } },
      vertexShader: /* glsl */ `attribute vec3 rumbo; varying vec2 vK;
        void main(){ vK = uv; vec4 v = modelViewMatrix * vec4(position, 1.); v.xyz += normalize(cross(normalize(mat3(modelViewMatrix) * rumbo), normalize(v.xyz)) + 1e-5) * (uv.y - .5) * ${ANCHO.toFixed(2)}; v.xyz *= .97; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `varying vec2 vK; uniform float uFrente; uniform vec3 uColor, uTinta; ${AZAR}
        void main(){
          float a = (uFrente - vK.x) / ${COLA.toFixed(2)}, raya = azar(floor(vK.y * 17.)); if (a < 0. || a > .66 + .34 * raya) discard;
          float gordo = mix(.96, .16, a) * smoothstep(-.02, .14, a) - raya * .22 * a, d = abs(vK.y - .5 - .10 * a) * 2.; if (d > gordo) discard;
          float dentro = step(d, gordo * .80 - .03), nucleo = step(d, gordo * .48 - .05) * step(a, .74);
          gl_FragColor = vec4(mix(uTinta, mix(uColor, vec3(1.25), nucleo), dentro), 1.);
        }`,
    }));
    this.estela.renderOrder = 5; this.estela.visible = false; this.estela.frustumCulled = false; heroe.modelo.add(this.estela);

    this.rotura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uEdad: { value: 0 }, uColor: { value: this.color }, uTinta: { value: TINTA } }, vertexShader: MARCO, polygonOffset: true, polygonOffsetFactor: -6,
      fragmentShader: /* glsl */ `varying vec2 vK; uniform float uEdad; uniform vec3 uColor, uTinta; ${AZAR}
        void main(){
          vec2 p = (vK - .5) * 2.; float r = length(p), g = (atan(p.y, p.x) / 6.28318 + .5) * 11., i = floor(g), f = abs(fract(g + .22 * sin(r * 9. + i * 3.)) - .5) * 2.;
          float largo = .45 + .55 * azar(i + 2.), abre = 1. - pow(1. - min(uEdad / .12, 1.), 3.), queda = 1. - smoothstep(.55, 1., uEdad / ${GRIETAS.toFixed(1)});
          float punta = step(f, (1. - r / (largo * abre)) * .62 * queda), estalla = step(r, (.20 + .20 * f) * abre) * step(uEdad, .09);
          float brasa = step(f, (1. - r / (largo * abre * .8)) * .20) * step(uEdad, .30 + .18 * azar(i));
          if (max(punta, estalla) < .5) discard;
          gl_FragColor = vec4(mix(uTinta, mix(uColor, vec3(1.05), estalla), max(brasa, estalla)), 1.);
        }`,
    }));
    this.rotura.renderOrder = 1; this.rotura.visible = false; this.rotura.scale.setScalar(3.6); this.grupo.add(this.rotura);
  }

  limpiar(): void { this.antes = -1; this.edad = GRIETAS; this.rotura.visible = this.estela.visible = false; }

  actualizar(dt: number, t: number, piso: Piso): boolean {
    const dura = this.fin - this.inicio, k = t < this.inicio ? -1 : (t - this.inicio) / dura, pega = t >= this.impacto && this.antes >= 0 && this.antes < this.impacto; this.antes = t;
    this.estela.visible = k >= 0 && k < 1 + COLA;
    this.estela.material.uniforms.uFrente.value = k < 1 ? k : 1 + (k - 1) * 0.8;
    if (pega) { if (this.ataque.rompe) this.romper(piso); else this.tocar(); }
    if (!this.ataque.rompe && k >= 0 && k < 1) this.efectos.soltar({ n: 2, en: this.heroe.punto(this.ataque.hueso, this.punta), color: this.color.clone().multiplyScalar(1.6), hacia: new THREE.Vector3(0, 0.4, 0), abre: 0.6, rapidez: [0.3, 1.4], tam: 0.05, dura: [0.3, 0.7], cae: 1 });
    this.edad += dt; this.rotura.visible = this.edad < GRIETAS; this.rotura.material.uniforms.uEdad.value = this.edad;
    return pega;
  }
  /** Pega en el aire o en alguien, sin tocar el suelo. */
  private tocar(): void {
    const en = this.heroe.modelo.localToWorld(this.golpe.clone()), e = this.efectos; e.grupo.position.y = 0;
    e.estallido(en, this.color, 0.62); e.alumbrar(en, this.color, 8, 0.35);
    esquirlas(e, en, this.color, 1.15);
    e.soltar({ n: 26, en, abre: 1, rapidez: [1.5, 4.5], color: this.color.clone().multiplyScalar(1.7), tam: 0.05, dura: [0.25, 0.6], cae: 6 });
    e.soltar({ n: 9, en, hacia: new THREE.Vector3(0, 0.8, 0), abre: 0.7, rapidez: [0.4, 1.2], color: HUMO, tam: 0.26, dura: [0.5, 1], cae: -0.5, tapa: 0.8 });
  }
  private romper(piso: Piso): void {
    const p = this.heroe.modelo.localToWorld(this.golpe.clone()), y = piso(p.x, p.z), hacia = new THREE.Vector3(0, 0.9, 0.7).transformDirection(this.heroe.modelo.matrixWorld);
    this.rotura.position.set(p.x, y + 0.05, p.z); this.rotura.rotation.y = this.heroe.modelo.rotation.y; this.edad = 0;
    const e = this.efectos, en = new THREE.Vector3(p.x, 0.12, p.z); e.grupo.position.y = y; // los efectos toman por suelo su propio cero
    e.soltar({ n: 46, en, hacia, abre: 1.1, rapidez: [2.5, 7.5], color: this.color.clone().multiplyScalar(2.2), tam: 0.05, dura: [0.2, 0.55], cae: 12 });
    e.soltar({ n: 26, en, hacia: new THREE.Vector3(0, 1, 0), abre: 1.1, rapidez: [1.5, 4.5], color: TINTA, tam: 0.13, dura: [0.35, 0.8], cae: 11, tapa: 0.65 });
    e.alumbrar(en.clone().setY(0.9), this.color, 9, 0.3);
    esquirlas(e, en, this.color, 1.7, 19);
  }
}

const LEJOS = 11; // metros que recorre un virote si no encuentra a nadie

/** Lo que sale de la mano o del arma en un instante: el virote de la Ballestera o la voz del Cronista. */
class Disparo implements Golpe {
  readonly grupo = new THREE.Group();
  private antes = -1;
  private color: THREE.Color;
  private punta: THREE.Vector3;
  constructor(private heroe: Heroe, private efectos: Efectos, private ataque: Ataque & { tipo: 'tiro' | 'voz' }) { this.color = new THREE.Color(ataque.color); this.punta = new THREE.Vector3(...ataque.punta); }
  limpiar(): void { this.antes = -1; }

  actualizar(_: number, t: number): boolean {
    const { hueso, en: cuando, tipo } = this.ataque, sale = t >= cuando && this.antes >= 0 && this.antes < cuando; this.antes = t;
    const e = this.efectos;
    if (tipo === 'voz' && t > 0.3 && t < cuando) { const mano = () => this.heroe.punto(hueso, this.punta); e.soltar({ n: 1, en: () => mano().add(new THREE.Vector3().randomDirection().multiplyScalar(0.8)), color: this.color.clone().multiplyScalar(1.8), tam: 0.045, dura: [0.35, 0.6], cae: 0, a: mano }); }
    if (!sale) return false;
    const en = this.heroe.punto(hueso, this.punta), rumbo = this.heroe.modelo.rotation.y, hacia = new THREE.Vector3(Math.sin(rumbo), 0, Math.cos(rumbo)); e.grupo.position.y = 0;
    if (tipo === 'tiro') {
      virote(e, en, en.clone().addScaledVector(hacia, LEJOS), this.color, .36); e.estallido(en.clone().addScaledVector(hacia, 0.25), this.color, 0.5, 0.2);
      e.soltar({ n: 16, en, hacia: hacia.clone().multiplyScalar(1.4), abre: 0.7, rapidez: [1.5, 5], color: this.color.clone().multiplyScalar(1.8), tam: 0.045, dura: [0.18, 0.4], cae: 6 });
      e.soltar({ n: 6, en, hacia, abre: 0.7, rapidez: [0.4, 1.1], color: HUMO, tam: 0.22, dura: [0.4, 0.8], cae: -0.4, tapa: 0.8 });
      e.alumbrar(en, this.color, 5, 0.22);
    } else {
      e.voces(en, rumbo, 6.5, 0.75, this.color); e.estallido(en, this.color, 0.55); e.alumbrar(en, this.color, 11, 0.7);
      for (const l of [-1, 1]) cinta(e, arco(en, en.clone().addScaledVector(hacia, 6), .34, l * .72), this.color, .43, { ancho: .26 });
      e.soltar({ n: 34, en, hacia: hacia.clone().multiplyScalar(1.2), abre: 0.8, rapidez: [1.5, 5.5], color: this.color.clone().multiplyScalar(1.8), tam: 0.05, dura: [0.35, 0.8], cae: 1 });
    }
    return true;
  }
}

/** Sacudida corta de la cámara, que se apaga sola. */
export class Sacudida {
  private fuerza = 0;
  private a = sembrar(5);
  dar(f: number): void { this.fuerza = f; }
  /** Cuánto mover la cámara en este cuadro. */
  paso(dt: number): THREE.Vector3 {
    this.fuerza = this.fuerza < 0.002 ? 0 : this.fuerza * (1 - suave(0, 1, limitar(dt * 11)));
    return new THREE.Vector3((this.a() - 0.5) * this.fuerza, (this.a() - 0.5) * this.fuerza, 0);
  }
}
