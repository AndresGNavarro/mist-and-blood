import * as THREE from 'three';
import { RUIDO } from './animo.ts';
import { velados } from './tinta.ts';

const ALTO = 1.55; // a qué altura queda el centro del banco de niebla
type Estado = { /** Cuánto se distingue su silueta. */ asoma: number; /** Cuánto se ve su color. */ claro: number; /** Cuánta niebla lo rodea. */ bruma: number; /** Cuánto se ha apartado esa niebla. */ abre: number };

/** La niebla que envuelve a una criatura: primero deja ver una luz, luego una silueta y al final el cuerpo. */
export class Velo {
  private u = { uAsoma: { value: 1 }, uClaroV: { value: 1 }, uBruma: { value: 0 }, uAbre: { value: 0 }, uLuzV: { value: new THREE.Vector3() }, uFarol: { value: 1 }, uT: { value: Math.random() * 40 } };
  private cuerpo: THREE.Mesh[] = [];
  private fondo: THREE.Mesh[] = []; // solo escribe la profundidad, para que el cuerpo a medio salir no se vea por dentro
  private bancos: THREE.Mesh[];

  /** `lugar` es su sitio en la lista de velos de la página. */
  constructor(private raiz: THREE.Object3D, modelo: THREE.Object3D, private lugar: number) {
    modelo.traverse((o) => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).name !== 'luz') this.cuerpo.push(o); });
    for (const o of this.cuerpo) {
      const m = o.material as THREE.Material, linea = m.side === THREE.BackSide; o.material = this.conVelo(m, linea); o.renderOrder = 1.2; if (linea) continue;
      const mat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), f = o instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mat) : new THREE.Mesh(o.geometry, mat);
      if (f instanceof THREE.SkinnedMesh && o instanceof THREE.SkinnedMesh) f.bind(o.skeleton, o.bindMatrix);
      f.frustumCulled = false; f.renderOrder = 1.1; f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale); o.parent!.add(f); this.fondo.push(f);
    }
    this.bancos = [this.banco(-1.1, 1, 0), this.banco(1, 0.62, 17)]; raiz.add(...this.bancos);
  }

  poner(e: Partial<Estado>): void {
    const { uAsoma, uClaroV, uBruma, uAbre } = this.u; uAsoma.value = e.asoma ?? uAsoma.value; uClaroV.value = e.claro ?? uClaroV.value; uBruma.value = e.bruma ?? uBruma.value; uAbre.value = e.abre ?? uAbre.value;
    for (const o of this.cuerpo) o.visible = uAsoma.value > 0.004;
    for (const o of this.fondo) o.visible = uAsoma.value > 0.004 && uClaroV.value < 1;
    for (const o of this.bancos) o.visible = uBruma.value > 0.004 && uAbre.value < 1;
  }
  /** `luz` es dónde está su farol, y `brillo`, cuánto alumbra. */
  actualizar(dt: number, luz: THREE.Vector3, brillo: number): void {
    this.u.uT.value += dt; this.u.uLuzV.value.copy(luz); this.u.uFarol.value = brillo;
    const { x, z } = this.raiz.position, si = this.raiz.visible ? 1 : 0; velados.value[this.lugar]?.set(x, si * this.u.uBruma.value * (1 - this.u.uAbre.value), z, si * (1 - this.u.uClaroV.value));
  }

  private conVelo(m: THREE.Material, linea: boolean): THREE.Material {
    const n = m.clone(), antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey.bind(m); n.defines = m.defines && { ...m.defines }; n.transparent = true;
    n.onBeforeCompile = (s, r) => {
      antes(s, r); Object.assign(s.uniforms, this.u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAsoma, uClaroV, uFarol; uniform vec3 uLuzV;').replace('#include <opaque_fragment>', linea
        ? 'diffuseColor.a *= uAsoma * uClaroV;\n#include <opaque_fragment>'
        : /* glsl */ `{
          float lejosV = distance(-vViewPosition, (viewMatrix * vec4(uLuzV, 1.)).xyz); // lo que está junto al farol sale primero
          diffuseColor.a *= smoothstep(0., .5, uAsoma * 1.5 - .5 * smoothstep(.2, 2.4, lejosV));
          vec3 sombraV = vec3(.004, .012, .020) + vec3(.20, .070, .012) * exp(-lejosV * 2.2) * uFarol;
          outgoingLight = mix(sombraV, outgoingLight, smoothstep(0., .6, uClaroV * 1.6 - smoothstep(.2, 3., lejosV)));
        }
        #include <opaque_fragment>`);
    };
    n.customProgramCacheKey = () => `${clave()}|velo${linea ? '-linea' : ''}`; return n;
  }

  /** Un banco de niebla a pincel que siempre mira a la cámara. `ante` es a cuántos metros por delante de la criatura va. */
  private banco(ante: number, fuerza: number, semilla: number): THREE.Mesh {
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 5), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...this.u, uFuerza: { value: fuerza }, uS: { value: semilla } },
      vertexShader: /* glsl */ `varying vec2 vP, vL; varying float vAlto; uniform vec3 uLuzV;
        void main(){ vec4 c = modelViewMatrix[3]; c.xyz += mat3(viewMatrix) * vec3(0., ${ALTO.toFixed(2)}, 0.); vP = position.xy; vL = (viewMatrix * vec4(uLuzV, 1.)).xy - c.xy; vAlto = position.y + ${ALTO.toFixed(2)}; c.xy += position.xy; c.z += ${ante.toFixed(2)}; gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */ `varying vec2 vP, vL; varying float vAlto; uniform float uT, uBruma, uAbre, uFarol, uFuerza, uS, uClaroV; ${RUIDO}
        void main(){
          vec2 p = vP / (1. + uAbre * .9), q = p * vec2(.75, 1.25) + uS; // jirones echados, que se estiran al apartarse
          float n = r(q * .9 + vec2(-uT * .16, uT * .05)) * .55 + r(q * 2.2 + vec2(-uT * .30, 0.)) * .30 + r(q * 5.1 - vec2(uT * .4, 0.)) * .15;
          float forma = 1. - smoothstep(.30, 1., length(p / vec2(3.3, 2.2)) + (n - .5) * 1.5);
          float d = forma * 1.05 + (n - .5) * .95 - (1. - uBruma) * 1.5 - uAbre * (1.55 - .55 * length(p) / 3.); if (d < 0.) discard;
          float tono = floor(min(d, .8) * 3.75) / 3.;
          vec3 c = mix(vec3(.016, .036, .066), vec3(.030, .076, .104), tono);
          float l = length(vP - vL); c += (vec3(.24, .085, .014) * exp(-l * 1.9) + vec3(.030, .010, .002) * (1. - smoothstep(1.1, 1.3, l + (n - .5) * .9))) * uFarol;
          gl_FragColor = vec4(c, smoothstep(0., .45, d) * uFuerza * .92 * smoothstep(0., .55, vAlto + (n - .5) * .5)${ante > 0 ? ' * (1. - uClaroV)' : ''});
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }));
    malla.frustumCulled = false; malla.renderOrder = ante < 0 ? 1 : 3; return malla;
  }
}
