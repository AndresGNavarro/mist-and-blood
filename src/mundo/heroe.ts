import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const FUNDIDO = 0.25; // segundos para pasar de una animación a otra
const GIRO = 7; // qué tan rápido voltea

/** Cuánto crece cada hueso respecto a como se modeló, para que se lea de lejos. */
export type Proporcion = Record<string, number>;

const TODOS = ['reposo', 'caminar', 'golpe']; // las que trae cualquier personaje

/** Un personaje modelado: espera, camina, golpea y hace las habilidades que traiga su archivo. Mira hacia donde avanza. */
export class Heroe {
  private mezclador: THREE.AnimationMixer;
  private acciones: Map<string, THREE.AnimationAction>;
  private anclas = new Map<string, { hueso: THREE.Bone; inversa: THREE.Matrix4 }>();
  private actual = 'reposo';
  private luego = 'reposo'; // lo que sigue al terminar una habilidad
  private rumbo = 0;
  private espera = 0; // segundos que sostiene la postura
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
      if (o instanceof THREE.SkinnedMesh) {
        const esqueleto: THREE.Skeleton = o.skeleton;
        esqueleto.bones.forEach((hueso, i) => this.anclas.set(hueso.name, { hueso, inversa: esqueleto.boneInverses[i] }));
      }
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false; // las armas y las capas salen de la caja de reposo
      const m = o.material as THREE.MeshStandardMaterial;
      m.envMapIntensity = 1.45; // el acero vive de lo que refleja
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    });
  }

  static async cargar(archivo: string, proporcion: Proporcion = {}): Promise<Heroe> {
    const { scene, animations } = await new GLTFLoader().loadAsync(archivo);
    for (const [hueso, k] of Object.entries(proporcion)) {
      const o = scene.getObjectByName(hueso);
      if (!o) throw new Error(`Al modelo le falta el hueso «${hueso}»`);
      o.scale.multiplyScalar(k);
      for (const c of animations) for (const t of c.tracks) if (t.name === `${hueso}.scale`) t.values = t.values.map((v) => v * k); // las animaciones traen su propia escala
    }
    return new Heroe(scene, animations);
  }

  /** Otro igual, que se mueve por su cuenta y comparte forma y textura. */
  copia(): Heroe { return new Heroe(clone(this.modelo), [...this.acciones.values()].map((a) => a.getClip())); }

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
  /** Aprende un movimiento que viene en otro archivo, hecho para su mismo esqueleto. Si trae varios, toma el que se llama igual. */
  async aprender(nombre: string, archivo: string): Promise<void> {
    const { animations } = await new GLTFLoader().loadAsync(archivo), clip = animations.find((c) => c.name === nombre) ?? animations[0];
    const escala = (t: THREE.KeyframeTrack) => t.name.endsWith('.scale'), reposo = this.acciones.get('reposo')!.getClip();
    clip.tracks = [...clip.tracks.filter((t) => !escala(t)), ...reposo.tracks.filter(escala)]; // el tamaño de cada parte, y lo que va oculto, es como en reposo
    this.acciones.set(nombre, this.mezclador.clipAction(clip));
  }
  /** Se queda en la postura en la que va: así carga más tiempo quien recita más fuerte. */
  sostener(segundos: number): void { this.espera = segundos; }
  reposar(directo = false): void {
    this.espera = 0;
    if (directo) { this.mezclador.stopAllAction(); this.actual = 'reposo'; this.acciones.get('reposo')!.reset().play(); } else this.pasar('reposo', 0.35);
  }
  /** Dónde está ahora un punto del modelo que se mueve con ese hueso. `p` es su lugar con los brazos en reposo de modelado. */
  punto(hueso: string, p: THREE.Vector3): THREE.Vector3 {
    const ancla = this.anclas.get(hueso);
    if (!ancla) return p.clone();
    // Solo hace falta recorrer la rama de esta mano, aun cuando la sigan muchas partículas.
    ancla.hueso.updateWorldMatrix(true, false);
    return p.clone().applyMatrix4(ancla.inversa).applyMatrix4(ancla.hueso.matrixWorld);
  }

  /** Dónde está ahora ese hueso. */
  lugar(hueso: string, en = new THREE.Vector3()): THREE.Vector3 { return this.anclas.get(hueso)!.hueso.getWorldPosition(en); }

  dura(animacion: string): number { return this.acciones.get(animacion)!.getClip().duration; }
  /** En qué segundo de esa animación va, o -1 si está haciendo otra cosa. */
  va(animacion: string): number { return this.actual === animacion ? this.acciones.get(animacion)!.time : -1; }
  /** Por dónde pasan esos puntos a lo largo de una animación, vistos desde el propio personaje. */
  recorrer(animacion: string, pasos: number, puntos: [string, THREE.Vector3][]): THREE.Vector3[][] {
    const m = new THREE.AnimationMixer(this.modelo), clip = this.acciones.get(animacion)!.getClip(), lista: THREE.Vector3[][] = [];
    this.mezclador.stopAllAction(); m.clipAction(clip).play();
    for (let i = 0; i < pasos; i++) { m.setTime((i / pasos) * clip.duration); lista.push(puntos.map(([h, p]) => this.modelo.worldToLocal(this.punto(h, p)))); }
    m.stopAllAction(); m.uncacheRoot(this.modelo); this.reposar(true); this.mezclador.update(0);
    return lista;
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
    const quieto = Math.min(dt, this.espera); this.espera -= quieto;
    if (animado || !this.enReposo) this.mezclador.update(dt - quieto);
  }
}
