import * as THREE from 'three';
import { avivar, brillo, lucir, PALIDO, RUIDO, type Acero } from './animo.ts';
import { alcance, cenizas, DURACION, FRENTE, impregnar, type Superficies } from './invasion.ts';
import type { Lampara } from './luces.ts';
import { mascara, paisajeOriginal } from './paisaje.ts';
import type { Geografia } from './geografia.ts';

const LEJOS = new THREE.Color().setRGB(0.069, 0.108, 0.184);
export const ESPESA = 0.021;
const ALTOS = [0.12, 0.40, 0.72]; // dónde se arrastra, y a qué altura va cada capa
const FUEGO = '#ff6a2a';

export type RegionNiebla = {
  terreno: Geografia; origen: { x: number; z: number }; lumbre: THREE.IUniform<number>;
  manto: { x: number[]; z: number[]; paso: number }; polvo: { x: number[]; z: number[] };
};
type Cosas = {
  region: RegionNiebla;
  escena: THREE.Scene; sol: THREE.DirectionalLight; foco: THREE.SpotLight; lamparas: Lampara[]; ventana: THREE.MeshStandardMaterial;
  /** Lo que ya no está cuando entra la niebla: la campana y la gente, que se refugió en la taberna. */
  ausentes: THREE.Object3D[]; reloj: THREE.IUniform<number>; cuantos: number;
  superficies: Superficies; fogatas: THREE.Group[];
};

/** El pueblo después de que rompen la campana: sin velas y cubierto de niebla, que se abre alrededor del acero de cada héroe. */
export class Niebla {
  readonly grupo = new THREE.Group();
  readonly aceros: Acero[];
  puesta = false;
  private lugares: { value: THREE.Vector4[] };
  private halos: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
  private segundos = 0;
  /** Avance de la invasión, también para la transición de color de la escena. */
  get avance(): number { return this.segundos / DURACION; }
  private frente = { value: alcance(0) };
  private mapa = { value: 0 };
  private carga?: Promise<void>;
  private origen: THREE.IUniform<THREE.Vector2>;

  constructor(private c: Cosas) {
    const { x, z } = c.region.origen; this.origen = { value: new THREE.Vector2(x, z) };
    this.aceros = Array.from({ length: c.cuantos }, () => ({ en: new THREE.Vector3(), k: 0, meta: 1 }));
    this.lugares = { value: this.aceros.map(() => new THREE.Vector4()) };
    this.halos = this.aceros.map(() => brillo(c.reloj)); this.grupo.add(this.manto(), ...this.halos); this.grupo.visible = false;
  }

  /** Se precarga solo al salir bajo la niebla, antes de compilar la escena. */
  preparar(): Promise<void> {
    if (paisajeOriginal()) return Promise.resolve();
    return this.carga ??= mascara('raices').then(textura => {
      const uniformes = { uOrigen: this.origen, uAlcance: this.frente, uPulso: this.c.reloj, uAceros: this.lugares };
      impregnar(this.c.superficies, textura, uniformes);
      this.grupo.add(cenizas(textura, uniformes, this.c.region.terreno, this.c.region.polvo));
    }).catch(error => console.warn('La niebla se mostrará sin las raíces del paisaje.', error));
  }

  /** Cubre el pueblo. No se quita: al volver a la pantalla inicial, la página se abre de nuevo. */
  poner(): void {
    if (this.puesta) return;
    void this.preparar();
    this.puesta = this.grupo.visible = true;
    const { escena, sol, foco, lamparas, ventana, ausentes } = this.c;
    escena.fog = new THREE.FogExp2(LEJOS.getHex(), ESPESA); escena.background = LEJOS; escena.environmentIntensity = 0.2;
    sol.intensity = 1.25; sol.color.set('#8fd6de'); foco.intensity *= 0.6; ventana.emissiveIntensity = 0.03; this.c.region.lumbre.value = 0;
    for (const o of ausentes) o.visible = false;
    for (const fuego of this.c.fogatas) fuego.scale.set(.78, .55, .78);
    for (const l of lamparas) l.fuerza *= l.color === FUEGO ? 0.6 : l.tiembla ? 0 : 0.7; // el aire frío apagó las velas; las fogatas solo se encogen
    for (const a of this.aceros) { a.k = 1; lamparas.push({ en: a.en, color: PALIDO, alcance: 5.6, fuerza: 15, cambia: true }); }
  }

  actualizar(dt: number, camara: THREE.Camera, quieto = false, mapa = 0): void {
    if (!this.puesta) return;
    this.mapa.value = mapa;
    this.segundos = quieto ? DURACION : Math.min(DURACION, this.segundos + dt);
    this.frente.value = alcance(this.segundos);
    this.aceros.forEach((a, i) => { avivar(a, dt); this.lugares.value[i].set(a.en.x, a.en.y, a.en.z, a.k); lucir(this.halos[i], a, camara, this.c.reloj.value, i); });
  }

  /** Tres capas de jirones que siguen el relieve. Lejos de los héroes se cierran. */
  private manto(): THREE.InstancedMesh {
    const { x: [x0, x1], z: [z0, z1], paso } = this.c.region.manto, n = Math.round((x1 - x0) / paso), m = Math.round((z1 - z0) / paso);
    const { altura, NIVEL_AGUA } = this.c.region.terreno;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n, m).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(altura(p.getX(i), p.getZ(i)), NIVEL_AGUA));
    const tela = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uOrigen: this.origen, uT: this.c.reloj, uAceros: this.lugares, uAlcance: this.frente, uMapa: this.mapa },
      vertexShader: 'varying vec3 vP; varying vec2 vUv; varying float vCapa; void main(){ vec4 p = instanceMatrix * vec4(position, 1.); vUv = uv; vCapa = float(gl_InstanceID); vP = p.xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec3 vP; varying vec2 vUv; varying float vCapa; uniform float uT, uMapa; uniform vec4 uAceros[${this.c.cuantos}]; ${RUIDO} ${FRENTE}
        void main(){
          vec2 p = vP.xz, v = vec2(p.x * .94 - p.y * .34, (p.x * .34 + p.y * .94) * 2.1); // jirones a lo largo del viento
          float n = r(v * .20 + vec2(-uT * .10, uT * .03) + vCapa * 3.7) * .56 + r(v * .58 + vec2(-uT * .20, 0.) + vCapa * 7.) * .30 + r(v * 1.8 - vec2(uT * .34, 0.)) * .14, libre = 0., cerca = 99.;
          for (int i = 0; i < ${this.c.cuantos}; i++) { float d = distance(p, uAceros[i].xz); cerca = min(cerca, d); libre = max(libre, uAceros[i].w * (1. - smoothstep(1.7, 3.9, d + (n - .5) * 2.))); }
          float paso = llegada(p,n), lejos = smoothstep(8., 26., cerca);
          float d = n + .26 * lejos - .082 * vCapa - libre * .8 - .425;
          if (d < 0.) discard;
          float tono = floor(min(d, .34) * 9.) / 3.;
          vec3 color = mix(vec3(.037,.047,.123), vec3(.116,.246,.308), tono);
          float hebra = (1. - smoothstep(.0,.034,abs(d - .06))) * smoothstep(.21,.64,n);
          color += vec3(.086,.21,.26) * (hebra + 2. * paso * (1. - paso));
          gl_FragColor = vec4(color, smoothstep(.0,.055,d) * mix(.16,.37,tono) * (1. + .38 * lejos) * mix(.42,1.,paso));
          // Desde arriba hay que distinguir los caminos y perder el borde de la malla en el agua.
          vec2 margen = min(vUv, 1. - vUv);
          float orilla = smoothstep(0., .13, min(margen.x, margen.y) * (.65 + n));
          gl_FragColor.a *= mix(1., .32, uMapa) * mix(1., orilla, smoothstep(0., .5, uMapa));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const malla = new THREE.InstancedMesh(g, tela, ALTOS.length); ALTOS.forEach((y, i) => malla.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, y, 0)));
    malla.frustumCulled = false; malla.renderOrder = 2; return malla;
  }
}
