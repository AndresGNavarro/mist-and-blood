import * as THREE from 'three';
import type { Efectos } from './efectos.ts';
import type { Heroe } from './heroe.ts';

const AMBAR = new THREE.Color('#ff9a3c');
const FUERZA = 2.4; // lo que alumbra alrededor
const APARTE = new THREE.Vector3(0, -.2, .45); // la luz sale un poco por delante: pegada al cráneo, lo pinta todo de naranja

/** La luz viva de El Farolero: un corazón claro que late, un resplandor alrededor y lo que alcanza a pintar en el suelo. */
export class Farol {
  readonly halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** De 0, apagado, a 1. */
  brillo = 1;
  /** Dónde está ahora, en el mundo. */
  readonly en = new THREE.Vector3();
  private organo: THREE.Object3D[] = [];
  private late = { value: 1 };
  private t = Math.random() * 9;

  constructor(private heroe: Heroe, private efectos: Efectos) {
    heroe.modelo.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.material.name !== 'luz') return;
      this.organo.push(o);
      const m = o.material = (o.material as THREE.MeshStandardMaterial).clone(); // cada quien enciende la suya
      m.transparent = false; m.depthWrite = true; // es un órgano lleno, no un reflejo
      m.onBeforeCompile = (s) => {
        s.uniforms.uLate = this.late;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLate;')
          .replace('#include <opaque_fragment>', /* glsl */ `
          float c = saturate(dot(normalize(normal), normalize(vViewPosition))) * uLate;
          outgoingLight = c > .88 ? vec3(1.75, 1.22, .50) : c > .62 ? vec3(1.42, .66, .13) : c > .34 ? vec3(.92, .28, .05) : vec3(.36, .07, .03);
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'farol'; m.needsUpdate = true;
    });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: AMBAR }, uLate: this.late },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy / .85; vec4 p = modelViewMatrix[3]; p.xy += position.xy; p.z += .12; gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uColor; uniform float uLate;
        void main(){
          float r = length(vP) / uLate; if (r > 1.) discard;
          float k = .34 * pow(1. - r, 2.4) + .035 * (1. - smoothstep(.42, .50, r)); // un degradado y un aro plano, como de acuarela
          gl_FragColor = vec4(uColor * k, 1.);
        }`,
    }));
    this.halo.renderOrder = 4; this.halo.frustumCulled = false; heroe.modelo.parent!.add(this.halo);
  }

  /** Va después de los efectos: usa su misma luz cuando está libre, porque cada luz de más cuesta en toda la pantalla. */
  actualizar(dt: number, visible: boolean): void {
    this.t += dt; this.late.value = Math.max(.001, this.brillo * (1 + .045 * Math.sin(this.t * 2.6) + .02 * Math.sin(this.t * 11)));
    if (!visible) return;
    for (const o of this.organo) o.visible = this.brillo > .12; // apagado, colgaría rojo y a la vista
    const p = this.en.copy(this.heroe.punto('farol', CENTRO)), { luz } = this.efectos;
    this.halo.position.copy(this.halo.parent!.worldToLocal(p.clone()));
    if (luz.intensity < FUERZA * .5) { luz.position.copy(APARTE).applyQuaternion(this.heroe.modelo.quaternion).add(p); luz.color.copy(AMBAR); luz.intensity = FUERZA * this.late.value; }
  }
}
/** El centro del órgano, con el modelo en su postura de modelado. */
const CENTRO = new THREE.Vector3(.255, 1.665, 1.3);
