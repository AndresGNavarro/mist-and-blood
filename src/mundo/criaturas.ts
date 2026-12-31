import * as THREE from 'three';
import laminas from '../datos/criaturas.json';
import { RUIDO } from './animo.ts';
import { limitar, mezcla, suave } from './ruido.ts';

/** El contorno de una lámina, cortado en piezas que giran sobre su `eje`. Todo va en píxeles de la lámina: `suelo` es donde pisa y `centro`, su mitad. Con `espejo`, solo está dibujado un lado. */
type Pieza = { n: string; eje?: number[]; puntos?: number[][]; trazo?: number[][]; grueso?: number[] };
type Lamina = { ancho: number; suelo: number; centro: number; espejo?: number; partes: Pieza[] };
export type Criatura = keyof typeof laminas;
/** Cómo está una criatura: cuánto camina, cuánto abre las alas y cuánto alumbra su farol, de 0 a 1. */
export type Gesto = { anda?: number; abre?: number; farol?: number };
type Ajustes = { alto: number; voltea?: boolean; pies?: number; fuerza?: number; tinta?: THREE.Color; ancho?: number };

const MARGEN = 260; // píxeles libres alrededor, para lo que se mueve y para el halo del farol
const CUELGA = [750, 110], BRASA = [921, 605]; // de dónde cuelga el farol de El Farolero, y dónde está
const seno = (t: number, f: number, n = 0) => Math.sin(t * f + n);

/** Cuánto gira cada pieza en el segundo `t`. */
const poses: Record<Criatura, (t: number, anda: number) => Record<string, number>> = {
  lavandera: (t) => ({ cabeza: 0.05 * seno(t, 1.1) - 0.16 * suave(1.2, 2.6, t), brazo: -0.42 + 0.07 * seno(t, 1.7, 1) }),
  bestia: (t, anda) => {
    const p = t * 5.2, c = 0.42 + 0.035 * seno(t, 2.1) + 0.04 * anda * Math.sin(p + 1), pata = (n: number) => anda * 0.3 * Math.sin(p + n);
    return { cabeza: c, barba1: c * 1.6, barba2: c * 1.9, barba3: c * 2.2, cola: 0.16 * seno(t, 1.6), pata1: pata(0), pata2: pata(2.4), pata3: pata(4.3), pata4: pata(1.2), pata5: pata(3.9) };
  },
  farolero: (t, anda) => ({ tallo: 0.055 * seno(t, 1.5), farol: 0.055 * seno(t, 1.5), pata1: anda * 0.16 * seno(t, 2.6), pata2: -anda * 0.16 * seno(t, 2.6) }),
  espinoso: (t, anda) => {
    const paso = anda * seno(t, 3.4);
    return { cabeza: 0.07 * seno(t, 1.3) + 0.1 * suave(1.8, 2.15, t), brazo1: 0.06 * seno(t, 1.4) + 0.14 * paso, brazo2: -0.06 * seno(t, 1.2) - 0.14 * paso, pierna1: -0.16 * paso, pierna2: 0.16 * paso };
  },
  mortaja: (t) => ({ antena: 0.05 * seno(t, 2.3), pata1: 0.05 * seno(t, 1.9), pata2: 0.05 * seno(t, 1.6, 2) }),
};

let cuantas = 0;
/** Una criatura de la niebla vista a lo lejos: una sombra plana con las piezas de su lámina, que la bruma borra por las orillas. No es un modelo. */
export class Sombra {
  readonly malla: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lamina: Lamina;
  private lienzo = document.createElement('canvas');
  private pincel = this.lienzo.getContext('2d')!;
  private tela = new THREE.CanvasTexture(this.lienzo);
  private k: number; // píxeles del lienzo por cada uno de la lámina
  private m: number; // metros por cada píxel de la lámina
  private dibujada = -1;

  constructor(private cual: Criatura, { alto, voltea = false, pies = 0.9, fuerza = 1, tinta = new THREE.Color().setRGB(0.003, 0.012, 0.019), ancho = 640 }: Ajustes) {
    const l: Lamina = (this.lamina = laminas[cual]), w = l.ancho + 2 * MARGEN, h = l.suelo + 2 * MARGEN, m = (this.m = alto / l.suelo);
    this.k = ancho / w; this.lienzo.width = ancho; this.lienzo.height = Math.round(h * this.k);
    this.tela.generateMipmaps = false; this.tela.minFilter = THREE.LinearFilter;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uM: { value: this.tela }, uT: { value: 0 }, uSale: { value: 0 }, uTinta: { value: tinta }, uFuerza: { value: fuerza }, uPies: { value: pies }, uFarol: { value: new THREE.Vector4() }, uS: { value: ++cuantas * 2.7 }, uMide: { value: new THREE.Vector2(w * m, h * m) }, uBorra: { value: new THREE.Vector2(7 / w, 7 / h) } },
      vertexShader: 'varying vec2 vUv, vP; void main(){ vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vUv, vP; uniform sampler2D uM; uniform float uT, uSale, uFuerza, uPies, uS; uniform vec2 uMide, uBorra; uniform vec3 uTinta; uniform vec4 uFarol; ${RUIDO}
        void main(){
          vec2 q = vec2(r(vP * 1.7 + uS + uT * .16), r(vP * 1.7 + uS * 3. - uT * .13)) - .5, v = vUv + q * .1 / uMide; // la bruma le mueve la orilla unos centímetros
          float f = texture2D(uM, v).a * .28; for (int i = 0; i < 6; i++) { float g = float(i) * 1.0472; f += texture2D(uM, v + vec2(cos(g), sin(g)) * uBorra).a * .12; }
          float pisos = floor(smoothstep(.18, .72, f) * 3. + .4) / 3.;
          float n = r(vP * vec2(.5, 1.2) + vec2(uS * 5. - uT * .30, 0.)), sale = smoothstep(0., 1., uSale * 1.6 - n * .6); // aparece por jirones, no de golpe
          float a = pisos * sale * mix(1., .74, smoothstep(.45, .7, n)) * smoothstep(-.05, uPies, vP.y + .5 * (n - .5)) * uFuerza;
          float d = distance(vP, uFarol.xy) / max(uFarol.z, .01), k = d + (n - .5) * .22, bulbo = uFarol.w * smoothstep(.17, .13, d);
          float h = uFarol.w * (.42 * smoothstep(.62, .52, k) + .20 * smoothstep(1., .9, k)) * (1. - .45 * min(1., d)); // dos aros de bruma encendida, como los de los viajeros
          vec3 brasa = mix(vec3(.62, .27, .07), vec3(.95, .50, .16), smoothstep(.6, .1, d)), c = uTinta + brasa * h * .14; float cubre = 1. - (1. - h) * (1. - a);
          c = mix(brasa, c, a / max(cubre, .001)); a = cubre; c = mix(c, vec3(1.3, .78, .30), bulbo); a = max(a, bulbo);
          if (a <= .003) discard;
          gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(w * m, h * m).translate((l.ancho / 2 - l.centro) * m, (h / 2 - MARGEN) * m, 0), mat);
    if (voltea) this.malla.geometry.scale(-1, 1, 1);
    this.malla.renderOrder = 1; this.malla.frustumCulled = false; this.malla.visible = false;
  }

  /** La pone en su segundo `t`. `sale` es cuánto ha salido de la niebla, de 0 a 1. */
  poner(t: number, sale: number, { anda = 0, abre = 1, farol = 0 }: Gesto = {}): void {
    this.malla.visible = sale > 0 || farol > 0; if (!this.malla.visible) return;
    const u = this.malla.material.uniforms, giros = poses[this.cual](t, anda); u.uT.value = t; u.uSale.value = limitar(sale);
    if (Math.abs(t - this.dibujada) > 0.03) { this.dibujada = t; this.dibujar(giros, abre); } // treinta veces por segundo bastan
    if (this.cual !== 'farolero') return;
    const [x, y] = CUELGA, dx = BRASA[0] - x, dy = BRASA[1] - y, g = giros.farol, { suelo, centro } = this.lamina;
    u.uFarol.value.set((x + dx * Math.cos(g) - dy * Math.sin(g) - centro) * this.m, (suelo - y - dx * Math.sin(g) - dy * Math.cos(g)) * this.m, suelo * this.m * 0.36, farol);
  }

  private dibujar(giros: Record<string, number>, abre: number): void {
    const { pincel: x, lienzo, lamina: { partes, espejo }, k } = this;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, lienzo.width, lienzo.height); x.lineJoin = x.lineCap = 'round';
    for (const lado of espejo ? [1, -1] : [1]) {
      x.setTransform(k * lado, 0, 0, k, (MARGEN + (lado < 0 ? 2 * espejo! : 0)) * k, MARGEN * k);
      for (const p of partes) this.pieza(p, giros[p.n] ?? 0, abre);
    }
    this.tela.needsUpdate = true;
  }
  private pieza({ n, eje, puntos, trazo, grueso = [9, 3] }: Pieza, giro: number, abre: number): void {
    const x = this.pincel; x.save();
    if (eje) { x.translate(eje[0], eje[1]); x.rotate(giro); if (n.startsWith('ala')) x.scale(abre, mezcla(1.08, 1, abre)); x.translate(-eje[0], -eje[1]); }
    if (puntos) { x.beginPath(); puntos.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); x.lineWidth = 5; x.stroke(); }
    trazo?.slice(1).forEach(([a, b], i) => { x.lineWidth = mezcla(grueso[0], grueso[1], i / (trazo.length - 1)); x.beginPath(); x.moveTo(trazo[i][0], trazo[i][1]); x.lineTo(a, b); x.stroke(); });
    x.restore();
  }
}
