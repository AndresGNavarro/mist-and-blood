import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FUNDIDO = 0.25; // segundos para pasar de una animación a otra
const GIRO = 7; // qué tan rápido voltea

const TODOS = ['reposo', 'caminar', 'golpe']; // las que trae cualquier personaje

/** Un personaje modelado: espera, camina, golpea y hace las habilidades que traiga su archivo. Mira hacia donde avanza. */
export class Heroe {
  private mezclador: THREE.AnimationMixer;
  private acciones: Map<string, THREE.AnimationAction>;
  private actual = 'reposo';
  private luego = 'reposo'; // lo que sigue al terminar una habilidad
  private rumbo = 0;
  private zancada = 1.4; // metros que avanza el ciclo de caminar; cada modelo trae la suya

  private constructor(readonly modelo: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mezclador = new THREE.AnimationMixer(modelo);
    this.acciones = new Map(clips.map((c) => [c.name, this.mezclador.clipAction(c)]));
    for (const n of TODOS) if (!this.acciones.has(n)) throw new Error(`Al modelo le falta la animación «${n}»`);
    this.mezclador.addEventListener('finished', ({ action }) => { if (action === this.acciones.get(this.actual)) this.pasar(this.luego); });
    const reposo = this.acciones.get('reposo')!;
    reposo.play().time = Math.random() * reposo.getClip().duration; // que no respiren todos a la vez
    this.mezclador.update(0);
    modelo.traverse((o) => {
      if (typeof o.userData.zancada === 'number') this.zancada = o.userData.zancada;
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false; // las armas y las capas salen de la caja de reposo
      const m = o.material as THREE.MeshStandardMaterial;
      m.envMapIntensity = 1.45; // el acero vive de lo que refleja
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    });
  }

  static async cargar(archivo: string): Promise<Heroe> {
    const { scene, animations } = await new GLTFLoader().loadAsync(archivo);
    return new Heroe(scene, animations);
  }

  /** Está quieto salvo por la respiración y el viento. */
  get enReposo(): boolean { return this.actual === 'reposo'; }

  private pasar(estado: string, fundido = FUNDIDO): void {
    if (estado === this.actual) return;
    this.acciones.get(estado)!.reset().play().crossFadeFrom(this.acciones.get(this.actual)!, fundido, false);
    this.actual = estado;
  }

  /** Hace una de sus habilidades. Al terminar pasa a `luego`; si es la misma, la repite hasta que se le pida otra cosa. */
  hacer(nombre: string, luego = 'reposo'): void {
    const accion = this.acciones.get(nombre);
    if (!accion) throw new Error(`Al modelo le falta la animación «${nombre}»`);
    accion.setLoop(luego === nombre ? THREE.LoopRepeat : THREE.LoopOnce, Infinity).clampWhenFinished = true;
    this.luego = luego; this.pasar(nombre, 0.14);
  }
  reposar(directo = false): void {
    if (directo) { this.mezclador.stopAllAction(); this.actual = 'reposo'; this.acciones.get('reposo')!.reset().play(); } else this.pasar('reposo', 0.35);
  }
  /** Dónde está ahora un punto del modelo que se mueve con ese hueso. `p` es su lugar con los brazos en reposo de modelado. */
  punto(hueso: string, p: THREE.Vector3): THREE.Vector3 {
    let lugar = p.clone();
    this.modelo.updateWorldMatrix(true, true);
    this.modelo.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const i = o.skeleton.bones.findIndex((b) => b.name === hueso);
      if (i >= 0) lugar = p.clone().applyMatrix4(o.skeleton.boneInverses[i]).applyMatrix4(o.skeleton.bones[i].matrixWorld);
    });
    return lugar;
  }

  /** Velocidad en metros por segundo; 0 es quedarse quieto. */
  caminar(velocidad: number): void {
    if (velocidad) { this.acciones.get('caminar')!.timeScale = velocidad / this.zancada; this.pasar('caminar'); } else if (this.actual === 'caminar') this.pasar('reposo');
  }
  golpear(): void { if (this.enReposo) this.hacer('golpe'); }

  mirar(rumbo: number, directo = false): void { this.rumbo = rumbo; if (directo) this.modelo.rotation.y = rumbo; }

  actualizar(dt: number, animado = true): void {
    const falta = Math.atan2(Math.sin(this.rumbo - this.modelo.rotation.y), Math.cos(this.rumbo - this.modelo.rotation.y));
    this.modelo.rotation.y += falta * Math.min(1, dt * GIRO);
    if (animado || !this.enReposo) this.mezclador.update(dt);
  }
}
