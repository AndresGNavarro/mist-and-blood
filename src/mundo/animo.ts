import * as THREE from 'three';
import type { Lampara } from './luces.ts';
import { limitar, mezcla, suave } from './ruido.ts';

const RAPIDEZ = 6.5, TOTAL = 60; // metros por segundo a los que corre el aire frío, y dónde deja de contarse
export const PALIDO = '#ffe0a6'; // la luz del acero: clara, porque por escalones un dorado fuerte ensucia los colores
const ACEROS = 5;

export const RUIDO = /* glsl */ `
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }`;

/** El hueso que lleva el acero de cada héroe. */
export const ACERO: Record<string, string> = { baluarte: 'escudo', ballestera: 'arma', cronista: 'manoR', velada: 'incensario' };

/** Un pedazo de acero que brilla dentro de la niebla y la aparta. */
export type Acero = { en: THREE.Vector3; k: number; meta: number };
type Cosas = {
  sol: THREE.DirectionalLight; lumbre: THREE.SpotLight; foco: THREE.SpotLight; escena: THREE.Scene; render: THREE.WebGLRenderer;
  velas: Lampara[]; /** La del hogar y la del rincón, que se apaga con las velas. */ tibias: Lampara[]; llama: THREE.IUniform<number>; mechas: THREE.Vector3[];
  /** Por dónde entra el aire. */
  desde: THREE.Vector2; cuarto: THREE.Vector2; reloj: THREE.IUniform<number>;
};

/** El ánimo del cuarto: de noche tranquila a noche de niebla. Apaga velas, mete la niebla y enciende el acero. */
export class Animo {
  readonly grupo = new THREE.Group();
  /** xy: por dónde entró el aire; z: hasta dónde ha llegado. Antes de ese borde todo sigue encendido. */
  readonly soplo = { value: new THREE.Vector4(0, 0, -1, 0) };
  /** Qué tanto se ha cerrado la niebla sobre el lago, de 0 a 1. */
  readonly niebla = { value: 0 };
  readonly aceros: Acero[] = Array.from({ length: ACEROS }, () => ({ en: new THREE.Vector3(), k: 0, meta: 0 }));
  private lugares = { value: Array.from({ length: ACEROS }, () => new THREE.Vector4()) };
  private corre = false;
  private cierra = false;
  private dentro = { value: 0 };
  private metaDentro = 0;
  private negro = 0; // la oscuridad de un momento, antes de que brille el acero
  private halos: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
  private cortina: THREE.Mesh;
  private antes: { velas: Lampara[]; tibias: number[]; sol: number; foco: number; exposicion: number; ambiente: number; llama: number; tinte: THREE.Color };

  constructor(private c: Cosas) {
    this.soplo.value.set(c.desde.x, c.desde.y, -1, 0);
    this.antes = { velas: c.velas.map((l) => ({ ...l, en: l.en.clone() })), tibias: c.tibias.map((l) => l.fuerza), sol: c.sol.intensity, foco: c.foco.intensity, exposicion: c.render.toneMappingExposure, ambiente: c.escena.environmentIntensity, llama: c.llama.value, tinte: c.sol.color.clone() };
    this.halos = this.aceros.map(() => brillo(c.reloj)); this.cortina = this.levantar();
    this.grupo.add(...this.halos, this.cortina, this.bruma(), this.humo());
  }

  /** Cuánto queda encendido en ese punto, de 0 a 1. */
  private queda(p: { x: number; z: number }): number { const { x, y, z } = this.soplo.value; return suave(-0.9, 0, Math.hypot(p.x - x, p.z - y) - z); }
  /** Qué parte del cuarto recorrió el aire. */
  get frio(): number { return limitar(this.soplo.value.z / 17, 0, 1); }
  /** Ya no queda ninguna vela encendida. */
  get apagado(): boolean { return this.frio === 1; }

  cerrarNiebla(): void { this.cierra = true; }
  soplar(): void { this.cierra = this.corre = true; this.metaDentro = 1; this.negro = Math.max(this.negro, 0.001); }
  /** La niebla de adentro se retira a las orillas del cuarto. */
  cuidar(): void { this.metaDentro = 0.42; }
  /** Pasa de una vez a como todo termina. */
  terminar(): void { this.soplar(); this.niebla.value = 1; this.soplo.value.z = TOTAL; this.dentro.value = this.metaDentro; this.negro = 0; for (const a of this.aceros) a.k = a.meta; this.convertir(); }
  /** Vuelve a la noche tranquila, con todo encendido. */
  reiniciar(): void {
    this.corre = this.cierra = false; this.niebla.value = this.dentro.value = this.metaDentro = this.negro = 0; this.soplo.value.z = -1;
    for (const a of this.aceros) a.k = a.meta = 0;
    this.c.velas.forEach((l, i) => Object.assign(l, this.antes.velas[i], { en: this.antes.velas[i].en.clone(), cambia: true }));
  }
  /** Las luces de las primeras velas, ya apagadas, pasan a ser las del acero: así nunca hay más luces que antes. */
  private convertir(): void { this.c.velas.slice(0, ACEROS).forEach((l, i) => Object.assign(l, { en: this.aceros[i].en, color: PALIDO, alcance: i === 4 ? 4 : 5.2, tiembla: false, cambia: true, fuerza: 0 })); }

  actualizar(dt: number, camara: THREE.Camera): void {
    const { c, antes, aceros } = this, era = this.apagado;
    if (this.corre) this.soplo.value.z = Math.min(TOTAL, this.soplo.value.z + dt * RAPIDEZ);
    if (this.cierra) this.niebla.value = Math.min(1, this.niebla.value + dt / 4);
    if (this.apagado && !era) this.convertir();
    this.dentro.value += limitar(this.metaDentro - this.dentro.value, -dt * 0.22, dt * 0.3);
    let brilla = 0;
    aceros.forEach((a, i) => {
      avivar(a, dt); if (i < 4) brilla = Math.max(brilla, a.k);
      this.lugares.value[i].set(a.en.x, a.en.y, a.en.z, a.k);
      lucir(this.halos[i], a, camara, c.reloj.value, i);
    });
    if (this.negro > 0) this.negro = brilla > 0.05 ? Math.max(0, this.negro - dt * 0.55) : this.frio;

    const f = this.frio, t = c.reloj.value, k = suave(0, 1, f);
    c.velas.forEach((l, i) => { l.fuerza = this.apagado && i < ACEROS ? aceros[i].k * (i === 4 ? 9 : 17) * (1 + 0.05 * Math.sin(t * 2.1 + i * 1.7)) : antes.velas[i].fuerza * this.queda(antes.velas[i].en); });
    c.tibias.forEach((l, i) => { l.fuerza = antes.tibias[i] * mezcla(1, i ? 0 : mezcla(0.2, 0.04, this.negro), k); });
    c.llama.value = antes.llama * mezcla(1, mezcla(0.70, 0.52, this.negro), k); // el hogar se encoge, pero no se apaga
    c.lumbre.intensity *= mezcla(1, mezcla(0.13, 0.03, this.negro), k);
    c.sol.intensity = antes.sol * mezcla(1, mezcla(0.62, 0.42, this.negro), k); c.sol.color.copy(antes.tinte).lerp(new THREE.Color('#8fd6de'), k);
    c.foco.intensity = antes.foco * mezcla(1, 0.12, k); c.escena.environmentIntensity = antes.ambiente * mezcla(1, 0.55, k);
    c.render.toneMappingExposure = antes.exposicion * mezcla(1, mezcla(0.94, 0.38, this.negro), k);
  }

  /** La niebla que se ve venir por detrás de la barcaza. Solo se dibuja la mitad del fondo, para no tapar el cuarto. */
  private levantar(): THREE.Mesh {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { uT: this.c.reloj, uNiebla: this.niebla },
      vertexShader: 'varying vec3 vP; varying vec2 vUv; uniform float uNiebla; void main(){ vUv = uv; vec3 p = position; float lejos = mix(2.4, 1., smoothstep(0., .95, uNiebla)); p.xz *= lejos; vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: /* glsl */ `varying vec3 vP; varying vec2 vUv; uniform float uT, uNiebla; ${RUIDO}
        // Lomos redondos, como de nube, que dan la vuelta completa sin costura. Tres filas: la de atrás es la más alta y clara.
        float lomos(float a, vec2 v, float s, float dir){
          float w = r(v * 1.9 + s) * 2.6;
          return abs(sin(a * 5. + w + s + uT * .045 * dir)) * .58 + abs(sin(a * 13. - w * 1.7 + s * 2. - uT * .07 * dir)) * .28 + abs(sin(a * 29. + w * 2.3 + uT * .10 * dir)) * .14;
        }
        void main(){
          if (uNiebla < .01) discard;
          float a = vUv.x * 6.2831853, y = vP.y + 1., sube = smoothstep(.05, .7, uNiebla); vec2 v = vec2(cos(a), sin(a));
          float h1 = sube * (2.6 + 5.8 * lomos(a, v, 1., 1.)), h2 = sube * (1.5 + 3.9 * lomos(a, v, 4.3, -1.)), h3 = sube * (.5 + 2.5 * lomos(a, v, 7.7, 1.)), d = h1 - y; if (d < 0.) discard;
          vec3 c = vec3(.066, .215, .235); if (y < h2) { c = vec3(.042, .150, .175); d = h2 - y; } if (y < h3) { c = vec3(.026, .098, .124); d = h3 - y; }
          c *= 1. - .16 * step(.55, d) - .14 * step(1.5, d);
          gl_FragColor = vec4(c, smoothstep(0., .25, uNiebla) * (.55 + .41 * step(.35, h1 - y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const x = this.c.cuarto.x / 2 + 5.5, z = this.c.cuarto.y / 2 + 4.5, g = new THREE.CylinderGeometry(1, 1, 11, 72, 1, true).scale(x, 1, z).translate(0, 4.5, 0);
    const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; malla.renderOrder = -1; return malla;
  }

  /** La niebla que se arrastra por el piso, en capas. Se abre alrededor de cada acero. */
  private bruma(): THREE.InstancedMesh {
    const { x: ancho, y: fondo } = this.c.cuarto, m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: this.c.reloj, uSoplo: this.soplo, uDentro: this.dentro, uAceros: this.lugares, uCuarto: { value: new THREE.Vector2(ancho / 2, fondo / 2) } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uT, uDentro; uniform vec4 uSoplo, uAceros[${ACEROS}]; uniform vec2 uCuarto; ${RUIDO}
        void main(){
          if (uDentro < .01) discard;
          vec2 p = vP.xz, q = uCuarto - abs(p); float orilla = smoothstep(3.6, .2, min(q.x, q.y)), capa = vP.y * 9.;
          vec2 v = vec2(p.x * .94 - p.y * .34, (p.x * .34 + p.y * .94) * 2.3); // jirones a lo largo del viento
          float n = r(v * .34 + vec2(-uT * .16, uT * .04) + capa) * .60 + r(v * .95 + vec2(-uT * .26, 0.) + capa * 2.) * .28 + r(v * 2.6 - vec2(uT * .4, 0.)) * .12;
          float llega = smoothstep(0., 5., uSoplo.z - distance(p, uSoplo.xy)), libre = 0.;
          for (int i = 0; i < ${ACEROS}; i++) libre = max(libre, uAceros[i].w * smoothstep(3.1, 1.3, distance(p, uAceros[i].xz) + (n - .5) * 1.5));
          float d = n + llega * (uDentro * .44 + orilla * .30) - .30 * vP.y - libre * .75 - .86; if (d < 0.) discard;
          float tono = floor(min(d, .34) * 9.) / 3.; // se espesa por escalones, sin orilla marcada
          gl_FragColor = vec4(mix(vec3(.040, .150, .175), vec3(.120, .315, .330), tono), smoothstep(0., .07, d) * mix(.20, .42, tono));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const altos = [0.07, 0.24, 0.45], malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(ancho - 0.3, fondo - 0.3).rotateX(-Math.PI / 2), m, altos.length);
    altos.forEach((y, i) => malla.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, y, 0))); malla.frustumCulled = false; malla.renderOrder = 2; return malla;
  }

  /** El hilo de humo que deja cada vela al apagarse. */
  private humo(): THREE.Points {
    const pos: number[] = [], dato: number[] = [], N = 7;
    for (const p of this.c.mechas) for (let i = 0; i < N; i++) { pos.push(p.x, p.y + 0.05, p.z); dato.push(i / N, (p.x * 7.3 + p.z * 3.1) % 6.28); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 2));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uSoplo: this.soplo },
      vertexShader: `attribute vec2 dato; uniform vec4 uSoplo; varying float vA; void main(){ float t = (uSoplo.z - distance(position.xz, uSoplo.xy)) / ${RAPIDEZ.toFixed(1)} - dato.x * .8, k = clamp(t / 1.5, 0., 1.);
        vec3 p = position + vec3(sin(k * 7. + dato.y) * .05 * k + .10 * k, k * .62, cos(k * 6. + dato.y) * .04 * k); vA = step(.001, t) * (1. - k); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = vA > 0. ? (.035 + .10 * k) * projectionMatrix[1][1] * 620. / -v.z : 0.; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5 || vA <= 0.) discard; gl_FragColor = vec4(d > .36 ? vec3(.03, .07, .09) : vec3(.30, .42, .45), vA * .55); }',
    });
    const v = new THREE.Points(g, m); v.frustumCulled = false; v.renderOrder = 3; return v;
  }
}

/** El brillo que se escapa por debajo de una capa: un centro vivo y rayos por escalones. */
export function brillo(reloj: THREE.IUniform<number>): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: reloj, uK: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uT, uK;
      void main(){
        vec2 p = vUv * 2. - 1.; float d = length(p), g = atan(p.y, p.x);
        float rayo = pow(abs(cos(g * 3.5 + uT * .22)), 26.) * .72 + pow(abs(cos(g * 5.5 - uT * .16 + 1.)), 40.) * .46, orilla = (.27 + rayo * .70) * uK, v = 1. - d / max(orilla, .001);
        if (v < 0.) discard;
        vec3 c = d < .085 * uK ? vec3(1.9, 1.35, .62) : vec3(.62, .35, .080) * (.12 + .88 * floor(v * 4.) / 3.);
        gl_FragColor = vec4(c * smoothstep(0., .2, uK), 1.);
      }`,
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), m); malla.renderOrder = 4; malla.visible = false; malla.frustumCulled = false; return malla;
}
/** Se enciende o se apaga poco a poco. */
export function avivar(a: Acero, dt: number): void { a.k += (a.meta - a.k) * (1 - Math.exp(-dt * 2.2)); }
/** Pone el brillo delante de su acero, de cara a la cámara. De cerca se ve más chico. */
export function lucir(m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>, a: Acero, camara: THREE.Camera, t: number, i: number): void {
  m.visible = a.k > 0.01; if (!m.visible) return;
  m.position.copy(a.en).add(new THREE.Vector3().subVectors(camara.position, a.en).setLength(0.42)); m.quaternion.copy(camara.quaternion);
  m.scale.setScalar((1 + 0.05 * Math.sin(t * 2.1 + i * 1.7)) * mezcla(0.5, 1, a.k) * limitar(camara.position.distanceTo(a.en) / 15, 0.42, 1)); m.material.uniforms.uK.value = a.k;
}
