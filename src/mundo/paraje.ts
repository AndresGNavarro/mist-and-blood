import * as THREE from 'three';
import { RUIDO } from './animo.ts';
import { detallar, plantar, type Mata } from './flora.ts';
import { ruido, sembrar, suave } from './ruido.ts';
import { armar, Taller, type Material } from './taller.ts';

/** Dónde queda el paraje: lejos del pueblo, para que ninguno se vea desde el otro. */
export const LUGAR = new THREE.Vector3(-420, 0, 260);
export const CUERDA = 0.5; // a qué lado del camino va la cuerda, en metros
const TRAMO = 5.5, POSTES = 15, ALTO = 1.06, CUELGA = 0.13;
/** El color en que se pierde lo lejano, y qué tan pronto. */
export const BRUMA = new THREE.Color().setRGB(0.017, 0.060, 0.076), ESPESA = 0.047;

export const alturaParaje = (x: number, z: number): number => {
  const camino = suave(0.7, 2.6, Math.abs(z)), h = (ruido(x * 0.16 + 40, z * 0.16) - 0.5) * 0.9 + (ruido(x * 0.6, z * 0.6 + 9) - 0.5) * 0.2;
  return h * camino + 0.05 * (ruido(x * 1.1, z * 2.2) - 0.5) - 0.06;
};

/** Un golpe que corre por la cuerda: dónde y cuándo nació, y con qué fuerza. */
export type Tiron = { x: number; t: number; fuerza: number };
/** La cuerda en un punto del camino. */
export function cuerdaEn(x: number, t: number, tirones: Tiron[] = [], en = new THREE.Vector3()): THREE.Vector3 {
  const u = x / TRAMO, k = u - Math.floor(u), seno = Math.sin(k * Math.PI), viento = Math.sin(t * 1.3 + x * 0.4) * 0.018 + Math.sin(t * 2.9 + x) * 0.007;
  let y = ALTO - CUELGA * 4 * k * (1 - k) + viento * seno, z = CUERDA + viento * 1.6 * seno;
  for (const { x: x0, t: t0, fuerza } of tirones) {
    const s = t - t0, d = Math.abs(x - x0); if (s <= 0) continue;
    const llega = suave(0, 0.12, s - d / 22), v = fuerza * llega * Math.exp(-s * 1.15 - d * 0.07) * (0.25 + 0.75 * seno); // el tirón viaja y se apaga
    y += v * Math.sin(s * 15 - d * 1.1); z += v * 0.7 * Math.sin(s * 12.3 - d * 0.9 + 1);
  }
  return en.set(x, alturaParaje(x, 0) * 0.4 + y, z);
}

function trenzada(): THREE.CanvasTexture {
  const l = document.createElement('canvas'); l.width = 64; l.height = 32; const x = l.getContext('2d')!; x.fillStyle = '#b98a4e'; x.fillRect(0, 0, 64, 32); x.lineCap = 'round';
  for (const [g, color, d] of [[9, '#3a2415', 0], [5, '#e6bd78', 14]] as [number, string, number][]) for (let i = -2; i < 5; i++) { x.strokeStyle = color; x.lineWidth = g; x.beginPath(); x.moveTo(i * 32 + d - 14, 36); x.lineTo(i * 32 + d + 14, -4); x.stroke(); }
  const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const LADOS = 6, PARTES = 14;
class Cuerda {
  readonly malla: THREE.Mesh;
  private n = (POSTES - 1) * PARTES;
  constructor() {
    const pos: number[] = [], uv: number[] = [], ind: number[] = [], total = TRAMO * (POSTES - 1);
    for (let i = 0; i <= this.n; i++) { for (let k = 0; k <= LADOS; k++) { pos.push(0, 0, 0); uv.push((i / this.n) * total * 5, k / LADOS); } if (i) for (let k = 0; k < LADOS; k++) { const a = (i - 1) * (LADOS + 1) + k, b = a + LADOS + 1; ind.push(a, a + 1, b, b, a + 1, b + 1); } }
    this.malla = new THREE.Mesh(armar(pos, uv, ind), new THREE.MeshStandardMaterial({ map: trenzada(), roughness: 0.95, side: THREE.DoubleSide })); this.malla.frustumCulled = false;
  }
  mover(t: number, tirones: Tiron[]): void {
    const p = this.malla.geometry.getAttribute('position'), n = this.malla.geometry.getAttribute('normal'), c = new THREE.Vector3(), x0 = (-TRAMO * (POSTES - 1)) / 2, r = 0.027;
    for (let i = 0, j = 0; i <= this.n; i++) { cuerdaEn(x0 + (i / this.n) * -2 * x0, t, tirones, c); for (let k = 0; k <= LADOS; k++, j++) { const a = (k / LADOS) * Math.PI * 2, y = Math.sin(a), z = Math.cos(a); p.setXYZ(j, c.x, c.y + y * r, c.z + z * r); n.setXYZ(j, 0, y, z); } }
    p.needsUpdate = n.needsUpdate = true;
  }
}

/** Tiras de tela atadas a los postes, para encontrarlos en la niebla. */
function tiras(reloj: THREE.IUniform<number>): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(0.62, 0.11, 10, 1).translate(0.31, 0, 0), m = new THREE.MeshStandardMaterial({ color: '#c22a26', roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = reloj;
    s.vertexShader = `uniform float uT;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float l = position.x, f = float(gl_InstanceID) * 1.9; transformed.y -= l * l * .75; transformed.x *= .88; transformed.z += l * .34 * sin(uT * 3.4 - l * 7. + f); transformed.y += l * .16 * sin(uT * 2.3 - l * 5. + f); transformed.y *= 1. - .25 * l; }`)}`;
  };
  m.customProgramCacheKey = () => 'tira';
  const malla = new THREE.InstancedMesh(g, m, POSTES * 2), o = new THREE.Object3D(), a = sembrar(17);
  for (let i = 0; i < POSTES * 2; i++) { const x = (Math.floor(i / 2) - (POSTES - 1) / 2) * TRAMO; o.position.set(x + 0.05, alturaParaje(x, 0) * 0.4 + ALTO + 0.07 - (i % 2) * 0.07, CUERDA + 0.05); o.rotation.set(0, -0.5 - a() * 0.7, 0); o.scale.setScalar(0.8 + a() * 0.5); o.updateMatrix(); malla.setMatrixAt(i, o.matrix); }
  malla.frustumCulled = false; return malla;
}

/** Las siluetas del fondo: dónde están, qué tan altas son y en qué segundo empiezan a verse. Las del centro caben también en un celular. */
const LEJANAS: [number, number, number, number, number][] = [[-1.6, 0.55, -23, 1, 0.8], [2.6, 0.7, -26, 1.06, 1.6], [-7.2, 0.6, -25, 0.96, 2.2], [6.9, 0.6, -24, 1.02, 2.5], [0.6, 1.1, -32, 1.08, 2.8], [-12.4, 0.9, -29, 1.04, 3], [11.8, 1, -30, 0.98, 3.2], [-4.3, 1.2, -34, 1, 3.4]];
const CAPAS = [2.6, 6.5, 11, 17, 25, 36]; // metros de la cámara a cada velo de niebla

/** Un paraje entre dos pueblos: el camino, la cuerda que lo sigue y niebla por todos lados. */
export class Paraje {
  readonly grupo = new THREE.Group();
  /** Lo que aparta la niebla: el acero. xyz es dónde, y w, a cuántos metros. */
  readonly claro = { value: new THREE.Vector4(0, -99, 0, 0) };
  /** Dónde la niebla se cierra de golpe sobre alguien, y cuánto. */
  readonly boca = { value: new THREE.Vector4(0, -99, 0, 0) };
  /** Los segundos que llevan las siluetas del fondo; van saliendo de una en una. En 0 no hay ninguna. */
  readonly asoman = { value: 0 };
  readonly densa = { value: 1 };
  /** Cuánta claridad hay detrás de la niebla. */
  readonly fondo = { value: 1 };
  private cuerda = new Cuerda();
  private matas: THREE.InstancedMesh[];
  private velos: THREE.InstancedMesh;
  private siluetas: THREE.InstancedMesh;

  constructor(mats: Record<Material, THREE.Material>, fotos: Map<string, THREE.Texture>, private reloj: THREE.IUniform<number>) {
    const t = new Taller(), a = sembrar(61); t.azar = sembrar(62);
    for (let i = 0; i < POSTES; i++) {
      const x = (i - (POSTES - 1) / 2) * TRAMO, y = alturaParaje(x, 0) * 0.4, tuerce = (a() - 0.5) * 0.16;
      t.en(x, y, CUERDA - 0.075, a() * 0.5, () => {
        t.poner('madera', new THREE.CylinderGeometry(0.062, 0.085, 1.75, 7, 4), { p: [0, 0.52, 0], r: [tuerce, 0, (a() - 0.5) * 0.12], tono: '#8d7768' });
        for (const [k, r] of [[0, 0.1], [0.045, 0.095], [-0.045, 0.1]]) t.poner('junco', new THREE.TorusGeometry(r, 0.024, 5, 12), { p: [0, ALTO + k, 0], r: [Math.PI / 2 + tuerce, 0, 0], tono: '#c79b5e' });
      });
      if (i % 3 === 1) t.piedra(0.3 + a() * 0.25, [x + 1.6 * (a() - 0.5), y, CUERDA + 1.1 + a()], i * 7, 0.6, 2, '#9fb0b3');
    }
    for (let i = 0; i < 46; i++) { const x = (a() - 0.5) * 70, z = (a() < 0.5 ? -1 : 1) * (1.8 + a() * 16), r = 0.12 + a() ** 3 * 0.8; t.piedra(r, [x, alturaParaje(x, z) + r * 0.1, z], i * 13, 0.6, 2, '#9fb0b3'); }
    const obra = t.terminar(mats); for (const m of obra) m.frustumCulled = false;

    const suelo = this.suelo(fotos), hierbas: Mata[] = [], juncos: Mata[] = [];
    for (let i = 0; i < 9000 && hierbas.length < 1700; i++) { const x = (a() - 0.5) * 76, z = (a() - 0.5) * 50, d = Math.abs(z); if (d > 0.95 && !(z < 0 && z > -15 && Math.abs(x + 1.2) < 1.5 - z * 0.12) && ruido(x * 0.28, z * 0.28) > 0.42 + 0.25 * suave(3, 1, d)) hierbas.push([x, z, 0.75 + a() * 0.6]); }
    for (let i = 0; i < 4000 && juncos.length < 420; i++) { const x = (a() - 0.5) * 76, z = (a() - 0.5) * 50; if (Math.abs(z) > 2.6 && (z < 0 || Math.abs(x) > 9 + z * 0.3 || z > 17) && ruido(x * 0.15 + 30, z * 0.15) > 0.6) juncos.push([x, z, 0.8 + a() * 0.4]); }
    this.matas = plantar({ altura: alturaParaje, NIVEL_AGUA: -9 } as Parameters<typeof plantar>[0], reloj, undefined, juncos, hierbas, [], sembrar(63));
    this.velos = this.niebla(); this.siluetas = this.lejanas();
    this.grupo.add(suelo, ...obra, ...this.matas, this.cuerda.malla, tiras(reloj), this.telon(), this.siluetas, this.velos);
    this.grupo.position.copy(LUGAR); this.grupo.visible = false;
  }

  actualizar(camara: THREE.Camera, t: number, tirones: Tiron[]): void {
    this.cuerda.mover(t, tirones); detallar(this.matas, camara.position.clone().sub(LUGAR));
    // Los velos siguen a la cámara, pero su dibujo está fijo en el mundo: al avanzar, pasan de largo.
    const ve = camara.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), giro = Math.atan2(-ve.x, -ve.z), o = new THREE.Object3D();
    const boca = this.boca.value, frente = boca.w > 0 ? ve.dot(new THREE.Vector3(boca.x, 0, boca.z).add(LUGAR).sub(camara.position).setY(0)) : 0; // un velo va justo delante de quien se pierde
    CAPAS.forEach((capa, i) => { const d = i === 1 && frente ? frente : capa; o.position.copy(camara.position).sub(LUGAR).addScaledVector(ve, d).setY(0); o.rotation.y = giro; o.scale.set(d * 2.4 + 4, 1, 1); o.updateMatrix(); this.velos.setMatrixAt(CAPAS.length - 1 - i, o.matrix); });
    this.velos.instanceMatrix.needsUpdate = true; this.siluetas.visible = this.asoman.value > 0;
  }

  private suelo(fotos: Map<string, THREE.Texture>): THREE.Mesh {
    const g = new THREE.PlaneGeometry(130, 90, 170, 118).rotateX(-Math.PI / 2), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { p.setY(i, alturaParaje(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 3.6, p.getZ(i) / 3.6); }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: fotos.get('pasto') ?? null, normalMap: fotos.get('pasto_relieve') ?? null, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, color: '#a9c4bf' });
    m.onBeforeCompile = (s) => {
      s.uniforms.uLodo = { value: fotos.get('lodo') };
      s.vertexShader = `varying vec2 vPlano;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlano = position.xz;')}`;
      s.fragmentShader = `varying vec2 vPlano; uniform sampler2D uLodo; ${RUIDO}\n${s.fragmentShader.replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        float orilla = abs(vPlano.y) + (r(vPlano * vec2(.7, 1.3)) - .5) * .9 + (r(vPlano * 3.1) - .5) * .35, camino = smoothstep(1.35, 1.05, orilla);
        vec3 lodo = texture2D(uLodo, vMapUv * 1.4).rgb * vec3(1.05, .98, 1.02) * (.72 + .5 * smoothstep(.25, .5, abs(orilla - .55)));
        diffuseColor.rgb = mix(diffuseColor.rgb, lodo, camino);`)}`;
    };
    m.customProgramCacheKey = () => 'paraje';
    const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; return malla;
  }

  /** El fondo: bancos de niebla redondos, en filas, con una claridad detrás. */
  private telon(): THREE.Mesh {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uT: this.reloj, uFondo: this.fondo },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uT, uFondo; ${RUIDO}
        float lomos(float a, float s, float dir){ vec2 v = vec2(cos(a), sin(a)); float w = r(v * 2.3 + s) * 2.8; return abs(sin(a * 6. + w + s + uT * .030 * dir)) * .56 + abs(sin(a * 15. - w * 1.7 + s * 2. - uT * .05 * dir)) * .28 + abs(sin(a * 34. + w * 2.3 + uT * .08 * dir)) * .16; }
        void main(){
          float a = atan(vP.x, -vP.z), y = vP.y, claro = exp(-pow(abs(a - .10) / .55, 2.)) * uFondo; // la claridad queda hacia el fondo del camino
          vec3 arriba = vec3(.005, .017, .027), c = mix(mix(vec3(.018, .062, .078), vec3(.104, .212, .206), claro), arriba, smoothstep(2., 26., y));
          c *= 1. + .16 * step(.52, r(vec2(a * 9. - uT * .02, y * .16)) * .6 + r(vec2(a * 22. + uT * .03, y * .42)) * .4);
          for (int i = 0; i < 4; i++) { float k = float(i), h = mix(17., 4.5, k / 3.) * (.42 + .72 * lomos(a, k * 3.7 + 1., mod(k, 2.) * 2. - 1.)), d = h - y; if (d < 0.) continue;
            vec3 q = mix(mix(vec3(.013, .048, .062), vec3(.064, .148, .150), claro), vec3(.017, .060, .076), k / 3.) * (1. - .15 * step(.9, d) - .13 * step(2.6, d)); c = mix(c, q, .84); c += vec3(.030, .068, .068) * claro * smoothstep(.34, .0, d); }
          gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const malla = new THREE.Mesh(new THREE.CylinderGeometry(88, 88, 70, 96, 1, true).translate(0, 30, 0), m); malla.frustumCulled = false; malla.renderOrder = -4; return malla;
  }

  /** Velos de niebla entre la cámara y el fondo. El acero los aparta y se tiñen con su luz. */
  private niebla(): THREE.InstancedMesh {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.reloj, uClaro: this.claro, uBoca: this.boca, uDensa: this.densa },
      vertexShader: 'varying vec3 vP; varying float vCapa, vLado; void main(){ vec4 p = instanceMatrix * vec4(position, 1.); vP = p.xyz; vCapa = float(gl_InstanceID); vec3 l = normalize(instanceMatrix[0].xyz); vLado = dot(p.xyz, l); gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec3 vP; varying float vCapa, vLado; uniform float uT, uDensa; uniform vec4 uClaro, uBoca; ${RUIDO}
        void main(){
          float lejos = 1. - vCapa / ${(CAPAS.length - 1).toFixed(1)}, y = vP.y; vec2 v = vec2(vLado * .16 - uT * (.10 + .05 * vCapa), y * .42 + vCapa * 5.3);
          v += .7 * vec2(r(v * 1.7 + 3.), r(v * 1.7 + 9.)); // jirones que se enroscan
          float n = r(v) * .56 + r(v * 2.3 + vec2(-uT * .06, vCapa)) * .30 + r(v * 5.9 - vec2(uT * .16, 0.)) * .14;
          float baja = smoothstep(mix(2.6, 9., lejos), -.2, y), d = n + .30 * baja - mix(.70, .60, lejos) + .05 * (uDensa - 1.);
          float b = distance(vP * vec3(1., .8, 1.), uBoca.xyz) + (n - .5) * 6.5, cubre = uBoca.w * step(vCapa, 4.5); d += cubre * smoothstep(3.4, .4, b) * .9;
          float c = distance(vP, uClaro.xyz), abre = uClaro.w > 0. ? smoothstep(uClaro.w * 1.5, uClaro.w * .7, c + (n - .5) * 3.4) : 0.; d -= abre * .8;
          if (d < 0.) discard;
          float tono = floor(min(d, .33) * 9.1) / 3.; vec3 color = mix(vec3(.012, .046, .060), vec3(.050, .132, .144), tono) * mix(.86, 1.12, lejos);
          color += vec3(.034, .080, .083) * (1. - smoothstep(0., .022, abs(d - .045))) * smoothstep(.25, .6, n); // la hebra clara en la orilla
          if (uClaro.w > 0.) color += vec3(.62, .335, .095) * smoothstep(uClaro.w * 2.3, uClaro.w * .8, c) * (.22 + .5 * tono);
          gl_FragColor = vec4(color, smoothstep(0., .05, d) * min(.97, mix(.17, .44, tono) * mix(.62, 1.1, lejos) * uDensa + cubre * smoothstep(2.8, .8, b) * .85) * smoothstep(17., 9., y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 19).translate(0, 8.6, 0), m, CAPAS.length); malla.frustumCulled = false; malla.renderOrder = 3; return malla;
  }

  /** Unas figuras pequeñas y quietas a lo lejos. La niebla se come sus orillas: podrían ser personas o no. */
  private lejanas(): THREE.InstancedMesh {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: this.reloj, uVan: this.asoman },
      vertexShader: 'attribute vec2 aSale; varying vec2 vP, vSale; void main(){ vP = position.xy; vSale = aSale; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vP, vSale; uniform float uT, uVan; ${RUIDO}
        float tramo(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, e = b - a; float k = clamp(dot(q, e) / dot(e, e), 0., 1.); return length(q - e * k) - mix(ra, rb, k); }
        void main(){
          float s = vSale.y, sale = smoothstep(vSale.x, vSale.x + 1.1, uVan); if (sale <= 0.) discard;
          vec2 p = vP; p.x -= p.y * (.035 * sin(s * 4.1) + .012 * sin(uT * .7 + s * 3.)); p += (vec2(r(vP * 2.2 + s + uT * .16), r(vP * 2.2 + s * 3. - uT * .13)) - .5) * .13;
          float lado = sign(sin(s * 7.)), d = length((p - vec2(.07 * lado, 1.75)) / vec2(.82, 1.)) - .135; // la cabeza, un poco de lado
          d = min(d, tramo(p, vec2(0., 1.42), vec2(0., .92), .185, .135)); d = min(d, tramo(p, vec2(-.17, 1.47), vec2(.17, 1.47), .07, .07));
          d = min(d, tramo(p, vec2(-.20, 1.43), vec2(-.27, .62), .06, .035)); d = min(d, tramo(p, vec2(.20, 1.43), vec2(.26, .56), .06, .035)); // los brazos, algo largos
          d = min(d, tramo(p, vec2(-.07, .92), vec2(-.11, -.1), .09, .05)); d = min(d, tramo(p, vec2(.07, .92), vec2(.12, -.1), .09, .05));
          float a = smoothstep(.085, -.035, d), pisos = floor(a * 3. + .4) / 3.; if (pisos <= 0.) discard;
          float n = r(vP * vec2(.7, 1.6) + vec2(s * 5. - uT * .30, 0.)); // la bruma que las cruza; los pies no se ven
          gl_FragColor = vec4(vec3(.003, .012, .019), pisos * sale * mix(1., .72, smoothstep(.45, .7, n)) * smoothstep(-.1, .6, vP.y + .5 * (n - .5)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 2.5).translate(0, 1, 0), m, LEJANAS.length), o = new THREE.Object3D();
    LEJANAS.forEach(([x, y, z, alto], i) => { o.position.set(x, y, z); o.scale.set(alto, alto, 1); o.updateMatrix(); malla.setMatrixAt(i, o.matrix); });
    malla.geometry.setAttribute('aSale', new THREE.InstancedBufferAttribute(new Float32Array(LEJANAS.flatMap(([, , , , cuando], i) => [cuando, i + 1])), 2));
    malla.renderOrder = 1; malla.frustumCulled = false; malla.visible = false; return malla;
  }
}
