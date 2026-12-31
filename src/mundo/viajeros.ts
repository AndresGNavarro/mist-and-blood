import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Elenco } from './gente.ts';
import { mezcla } from './ruido.ts';
import type { Lampara } from './luces.ts';
import { entintar } from './tinta.ts';

export const PASO = 0.86; // qué tan rápido caminan respecto al ciclo de su modelo
const AMBAR = '#ff9a4a', LEJOS = -500;

/** Dobla un brazo de dos huesos para que la mano llegue a `meta`. `codo` es hacia dónde se abre. */
function alcanzar(brazo: THREE.Object3D, antebrazo: THREE.Object3D, mano: THREE.Object3D, meta: THREE.Vector3, codo: THREE.Vector3): void {
  const a = brazo.getWorldPosition(new THREE.Vector3()), b = antebrazo.getWorldPosition(new THREE.Vector3()), c = mano.getWorldPosition(new THREE.Vector3());
  const la = a.distanceTo(b), lb = b.distanceTo(c), hacia = meta.clone().sub(a), d = THREE.MathUtils.clamp(hacia.length(), Math.abs(la - lb) + 1e-3, la + lb - 1e-3); hacia.normalize();
  const cos = THREE.MathUtils.clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), lado = codo.clone().addScaledVector(hacia, -codo.dot(hacia)).normalize();
  const e = a.clone().addScaledVector(hacia, la * cos).addScaledVector(lado, la * Math.sqrt(1 - cos * cos));
  const girar = (hueso: THREE.Object3D, de: THREE.Vector3, a2: THREE.Vector3) => {
    const q = new THREE.Quaternion().setFromUnitVectors(de.normalize(), a2.normalize()).multiply(hueso.getWorldQuaternion(new THREE.Quaternion()));
    hueso.quaternion.copy(hueso.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); hueso.updateWorldMatrix(false, true);
  };
  girar(brazo, b.clone().sub(a), e.clone().sub(a));
  const b2 = antebrazo.getWorldPosition(new THREE.Vector3()), c2 = mano.getWorldPosition(new THREE.Vector3());
  girar(antebrazo, c2.sub(b2), a.clone().addScaledVector(hacia, d).sub(b2));
}

/** La niebla encendida alrededor de una luz: un degradado y dos aros planos, como de acuarela. `atras` es a cuántos metros de la luz se pinta, para que quien la lleva quede a contraluz. */
export function resplandor(tam: number, color: [number, number, number], atras: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uColor: { value: new THREE.Vector3(...color) }, uAtras: { value: atras } },
    vertexShader: `varying vec2 vP; varying float vLejos; uniform float uAtras; void main(){ vP = position.xy / ${(tam / 2).toFixed(2)}; vec4 p = modelViewMatrix[3]; vLejos = uAtras < 0. ? smoothstep(7., 24., -p.z) : mix(.22, 1., smoothstep(3., 13., -p.z)); p.xy += position.xy; p.z -= uAtras; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `varying vec2 vP; varying float vLejos; uniform float uK, uT; uniform vec3 uColor; // de cerca basta la luz del farol
      void main(){ float a = atan(vP.y, vP.x), r = length(vP) * (1. + .035 * sin(a * 5. + uT) + .025 * sin(a * 9. - uT * 1.7)) / max(uK, .001); if (r > 1.) discard;
        float k = .34 * pow(1. - r, 3.) + .042 * (1. - smoothstep(.40, .44, r)) + .020 * (1. - smoothstep(.74, .80, r));
        gl_FragColor = vec4(uColor * k * uK * vLejos, 1.); }`,
  }));
  malla.renderOrder = 4; malla.frustumCulled = false; return malla;
}

/** Un farol de mano: jaula de hierro, vidrio encendido y su resplandor. Alumbra con las luces del pueblo. */
export class FarolDeMano {
  readonly grupo = new THREE.Group();
  readonly luz: Lampara = { en: new THREE.Vector3(0, LEJOS, 0), color: AMBAR, fuerza: 0, alcance: 6.5, tiembla: true, cambia: true };
  private vidrio = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(private semilla: number) {
    const hierro = new THREE.MeshStandardMaterial({ color: '#3a3f48', roughness: 0.6 }), pon = (g: THREE.BufferGeometry, m: THREE.Material, y: number, x = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); this.grupo.add(o); };
    pon(new THREE.TorusGeometry(0.045, 0.008, 5, 12), hierro, -0.03); pon(new THREE.ConeGeometry(0.105, 0.09, 6), hierro, -0.12); pon(new THREE.CylinderGeometry(0.095, 0.105, 0.03, 6), hierro, -0.36);
    pon(new THREE.CylinderGeometry(0.066, 0.072, 0.18, 6), this.vidrio, -0.255);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; pon(new THREE.BoxGeometry(0.012, 0.2, 0.012), hierro, -0.255, Math.sin(a) * 0.086, Math.cos(a) * 0.086); }
    this.halo = resplandor(4.6, [1, 0.47, 0.13], 0.7);
    this.halo.position.y = -0.25; this.grupo.add(this.halo); this.grupo.visible = false;
  }
  /** Lo cuelga de una mano. `k` es cuánto brilla, de 0 a 1. */
  colgar(mano: THREE.Vector3, k: number, t: number, mece: number): void {
    const late = 1 + 0.05 * Math.sin(t * 7.3 + this.semilla * 2) + 0.03 * Math.sin(t * 17 + this.semilla);
    this.grupo.visible = true; this.grupo.position.copy(mano); this.grupo.rotation.set(mece * Math.sin(t * 5.2 + this.semilla), 0, mece * 0.8 * Math.sin(t * 4.1 + this.semilla * 3));
    this.vidrio.color.setRGB(0.05 + 2.6 * k, 0.05 + 1.25 * k, 0.06 + 0.36 * k); this.halo.material.uniforms.uK.value = k * late; this.halo.material.uniforms.uT.value = t + this.semilla; this.halo.visible = k > 0.01;
    this.luz.en.copy(mano).y -= 0.2; this.luz.fuerza = 8 * k * late;
  }
  guardar(): void { this.grupo.visible = false; this.luz.fuerza = 0; this.luz.en.y = LEJOS; }
}

export type Postura = { x: number; z: number; rumbo: number; /** Segundos de su animación. */ t: number; /** Cuánto camina y cuánto está quieto, de 0 a 1. */ anda?: number; /** Lo que toma con la derecha y qué tanto. */ toma?: THREE.Vector3; agarra?: number; /** Cuánto brilla su farol; sin esto, no lleva. */ farol?: number; /** Cuánto se agacha, en radianes. */ inclina?: number; /** Lo que sostiene con la izquierda, si no lleva farol. */ sujeta?: THREE.Vector3 };

/** Alguien que sale solo en la presentación. Se coloca según el segundo de la toma, así que siempre sale igual. */
export class Viajero {
  readonly modelo: THREE.Object3D;
  readonly farol: FarolDeMano;
  private mezclador: THREE.AnimationMixer;
  private anda: THREE.AnimationAction;
  private quieto: THREE.AnimationAction;
  private huesos: Record<string, THREE.Object3D> = {};
  /** Cómo dejó la animación los huesos que luego se doblan a mano. */
  private limpios = new Map<THREE.Object3D, THREE.Quaternion>();

  constructor({ base, clips, utiles }: Elenco, quien: string, private semilla: number, private suelo: (x: number, z: number) => number, quieto = 'escuchar', tono = '#c9c6c2', private escala = 1, anda = 'andar') {
    this.modelo = clone(base); this.modelo.scale.setScalar(escala); this.farol = new FarolDeMano(semilla);
    const lleva = utiles.get(quieto), sobra: THREE.Object3D[] = [];
    this.modelo.traverse((o) => {
      if (['columna', 'brazoL', 'antebrazoL', 'manoL', 'brazoR', 'antebrazoR', 'manoR'].includes(o.name)) this.huesos[o.name] = o;
      if (!(o instanceof THREE.SkinnedMesh)) return;
      if (o.name !== quien && o.name !== lleva) { sobra.push(o); return; }
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const m = (o.material as THREE.MeshStandardMaterial).clone(); m.color.set(tono); o.material = m;
    });
    sobra.forEach((o) => o.removeFromParent()); entintar(this.modelo, undefined, false, true);
    this.mezclador = new THREE.AnimationMixer(this.modelo);
    const accion = (n: string) => { const c = clips.find((k) => k.name === n); if (!c) throw new Error(`A la gente le falta la animación «${n}»`); const a = this.mezclador.clipAction(c); a.play(); return a; };
    this.anda = accion(anda); this.quieto = accion(quieto); this.guardar();
  }
  guardar(): void { this.modelo.visible = false; this.farol.guardar(); }
  /** Dónde quedó su mano derecha. */
  mano(en = new THREE.Vector3()): THREE.Vector3 { return this.huesos.manoR.getWorldPosition(en); }

  poner({ x, z, rumbo, t, anda = 1, toma, agarra = 1, farol, inclina = 0, sujeta }: Postura, y = this.suelo(x, z)): void {
    const m = this.modelo, { huesos: h, escala: e } = this; m.visible = true; m.position.set(x, y, z); m.rotation.y = rumbo;
    for (const [a, peso] of [[this.anda, anda], [this.quieto, 1 - anda]] as const) { a.setEffectiveWeight(peso); a.time = (t * (a === this.anda ? PASO : 1) + this.semilla * 0.37) % a.getClip().duration; }
    // La animación no reescribe un hueso si su valor no cambió: sin devolverlos antes, cada cuadro se doblaría sobre el anterior.
    for (const [o, q] of this.limpios) o.quaternion.copy(q);
    this.mezclador.update(0); for (const o of Object.values(h)) this.limpios.set(o, (this.limpios.get(o) ?? new THREE.Quaternion()).copy(o.quaternion));
    m.updateWorldMatrix(true, true);
    if (inclina) { const c = h.columna, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(rumbo), 0, -Math.sin(rumbo)), inclina).multiply(c.getWorldQuaternion(new THREE.Quaternion())); c.quaternion.copy(c.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); c.updateWorldMatrix(false, true); }
    const frente = new THREE.Vector3(Math.sin(rumbo), 0, Math.cos(rumbo)), izquierda = new THREE.Vector3(frente.z, 0, -frente.x), abajo = new THREE.Vector3(0, -1, 0);
    if (toma && agarra > 0.01) {
      const mano = h.manoR.getWorldPosition(new THREE.Vector3()).lerp(toma, agarra);
      alcanzar(h.brazoR, h.antebrazoR, h.manoR, mano, abajo.clone().addScaledVector(frente, -0.5).addScaledVector(izquierda, -0.35));
    }
    if (farol === undefined) { if (sujeta) alcanzar(h.brazoL, h.antebrazoL, h.manoL, sujeta, abajo.clone().addScaledVector(frente, -0.3).addScaledVector(izquierda, 0.6)); this.farol.guardar(); return; }
    const sube = 0.025 * Math.sin((t * PASO * Math.PI * 4) / this.anda.getClip().duration) * anda, mano = m.position.clone().addScaledVector(frente, mezcla(0.3, 0.38, anda) * e).addScaledVector(izquierda, 0.3 * e); mano.y += (1.16 + sube) * e;
    alcanzar(h.brazoL, h.antebrazoL, h.manoL, mano, abajo.clone().addScaledVector(frente, -0.3).addScaledVector(izquierda, 0.6));
    this.farol.colgar(h.manoL.getWorldPosition(new THREE.Vector3()), farol, t, 0.05 + 0.07 * anda);
  }
}
