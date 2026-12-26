import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import datos from '../datos/escenarios/junquera.json';
import { gente, ocupa, piezas, type Habitante } from '../reglas/escenario.ts';
import { preparar, type Obra } from './edificios.ts';
import { sembrar } from './ruido.ts';
import type { Material } from './taller.ts';
import { altura, enPuente, piso } from './terreno.ts';

const FUNDIDO = 0.35, PAUSA = 4, CERCA = 1.7; // segundos, segundos y metros
/** Qué hacen al detenerse quienes caminan. */
const ESPERA: Record<string, string> = { andar: 'escuchar', andar_cesto: 'cesto', andar_atado: 'esperar_atado' };
const giroHacia = (de: number, a: number) => { const d = (a - de) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

/** Alguien del pueblo: hace lo suyo en su sitio o va y viene por su ruta. */
class Vecino {
  readonly modelo: THREE.Object3D;
  private mezclador: THREE.AnimationMixer;
  private actual: THREE.AnimationAction;
  private atras = 0; // tiempo sin animar, mientras nadie lo ve
  private meta = 1;
  private sentido = 1;
  private pausa = 0;
  private esfera: THREE.Sphere;

  constructor(private dato: Habitante, base: THREE.Object3D, private clips: THREE.AnimationClip[], utiles: Map<string, string>, private zancada: number, semilla: number) {
    const a = sembrar(semilla * 7 + 1), escala = dato.escala ?? 1, [x, z] = dato.ruta?.[0] ?? [dato.x!, dato.z!];
    this.modelo = clone(base); this.modelo.scale.setScalar(escala);
    const lleva = utiles.get(dato.hace), sobra: THREE.Object3D[] = [];
    this.modelo.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      if (o.name !== dato.quien && o.name !== lleva) { sobra.push(o); return; }
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5); // cabe en cualquiera de sus posturas
      if (dato.tono) { const m = (o.material as THREE.MeshStandardMaterial).clone(); m.color.set(dato.tono); o.material = m; }
    });
    sobra.forEach((o) => o.removeFromParent());
    this.modelo.position.set(x, piso(x, z), z);
    this.modelo.rotation.y = dato.ruta ? this.rumbo() : ((dato.giro ?? 0) * Math.PI) / 180;
    this.esfera = new THREE.Sphere(this.modelo.position.clone().setY(this.modelo.position.y + 0.9), 1.6);
    this.mezclador = new THREE.AnimationMixer(this.modelo);
    this.actual = this.accion(dato.hace); this.actual.play().time = a() * this.actual.getClip().duration; // cada quien va a su ritmo
    if (!dato.ruta) this.actual.timeScale = 0.88 + a() * 0.24;
    this.mezclador.update(0);
  }
  private accion(nombre: string): THREE.AnimationAction {
    const clip = this.clips.find((c) => c.name === nombre);
    if (!clip) throw new Error(`A la gente le falta la animación «${nombre}»`);
    return this.mezclador.clipAction(clip);
  }
  private pasar(nombre: string): void {
    const nueva = this.accion(nombre); if (nueva === this.actual) return;
    nueva.reset().play(); this.actual.crossFadeTo(nueva, FUNDIDO, false); this.actual = nueva;
  }
  private rumbo(): number { const [x, z] = this.dato.ruta![this.meta], p = this.modelo.position; return Math.atan2(x - p.x, z - p.z); }

  /** Avanza por su ruta. Espera en las puntas y cuando alguien del grupo se le atraviesa. */
  private andar(dt: number, grupo: THREE.Vector3[]): void {
    const ruta = this.dato.ruta!, p = this.modelo.position, escala = this.dato.escala ?? 1;
    const frente = grupo.some((g) => { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); return d < 0.7 || (d < CERCA && Math.abs(giroHacia(Math.atan2(dx, dz), this.rumbo())) < 1.1); });
    this.pausa = frente ? Math.max(this.pausa, 0.8) : this.pausa - dt;
    if (this.pausa > 0) { this.pasar(ESPERA[this.dato.hace]); return; }
    this.pasar(this.dato.hace);
    const [mx, mz] = ruta[this.meta], falta = Math.hypot(mx - p.x, mz - p.z), paso = (this.zancada * escala * dt) / this.actual.getClip().duration;
    const gira = giroHacia(this.modelo.rotation.y, this.rumbo()); this.modelo.rotation.y += gira * Math.min(1, dt * 4.5);
    const avanza = Math.min(falta, paso * Math.max(0.15, Math.cos(gira))); // primero voltea y luego camina
    if (falta > 1e-3) { p.x += ((mx - p.x) / falta) * avanza; p.z += ((mz - p.z) / falta) * avanza; }
    p.y = piso(p.x, p.z); this.esfera.center.set(p.x, p.y + 0.9, p.z);
    if (falta - avanza > 0.12) return;
    if (this.meta + this.sentido < 0 || this.meta + this.sentido >= ruta.length) { this.sentido *= -1; this.pausa = PAUSA; }
    this.meta += this.sentido;
  }
  /** Devuelve si se movió a la vista y de cerca, para saber si hay que rehacer las sombras. */
  actualizar(dt: number, vista: THREE.Frustum, ojo: THREE.Vector3, grupo: THREE.Vector3[]): boolean {
    if (this.dato.ruta) this.andar(dt, grupo);
    this.atras += dt;
    const lejos = ojo.distanceTo(this.esfera.center); this.modelo.visible = lejos > 1.8; // que nadie tape la vista
    if (!vista.intersectsSphere(this.esfera) || this.atras < (lejos > 45 ? 0.12 : lejos > 24 ? 0.045 : 0)) return false; // de lejos basta con menos cuadros
    this.mezclador.update(this.atras); this.atras = 0;
    return !!this.dato.ruta && this.pausa <= 0 && lejos < 22;
  }
}

type Gallina = { casa: THREE.Vector2; p: THREE.Vector2; meta: THREE.Vector2; rumbo: number; espera: number; picotea: number; prisa: number };

/** Gallinas sueltas: picotean, caminan unos pasos y corren si alguien se acerca. */
class Gallinas {
  readonly mallas: THREE.InstancedMesh[];
  private aves: Gallina[] = [];
  private a = sembrar(33);
  constructor({ modelo }: Obra, mats: Record<Material, THREE.Material>) {
    for (const { x, z, cuantas } of datos.gallinas) for (let i = 0; i < cuantas; i++) {
      const casa = new THREE.Vector2(x, z), p = this.cerca(casa);
      this.aves.push({ casa, p, meta: p.clone(), rumbo: this.a() * 6, espera: this.a() * 4, picotea: this.a() * 6, prisa: 0 });
    }
    const plumas = ['#cdbfa8', '#8a4a24', '#5b3a26', '#d8cfc0', '#3a322d', '#a5673a'];
    this.mallas = ['gallina', 'gallina_cabeza'].map((n) => {
      let geo: THREE.BufferGeometry | undefined;
      modelo.getObjectByName(n)!.traverse((o) => { if (o instanceof THREE.Mesh) geo = preparar(o.geometry, new THREE.Matrix4(), null); });
      const m = new THREE.InstancedMesh(geo!, mats.barro, this.aves.length);
      this.aves.forEach((_, i) => m.setColorAt(i, new THREE.Color(plumas[i % plumas.length])));
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      return m;
    });
    this.mover(0, []);
  }
  private cerca(casa: THREE.Vector2, r = 1.9): THREE.Vector2 {
    for (let i = 0; i < 12; i++) {
      const g = this.a() * Math.PI * 2, d = r * Math.sqrt(this.a()), x = casa.x + Math.cos(g) * d, z = casa.y + Math.sin(g) * d;
      if (!piezas.some((p) => ocupa(p, x, z, 0.2)) && altura(x, z) > -0.25 && !enPuente(x, z)) return new THREE.Vector2(x, z);
    }
    return casa.clone();
  }
  mover(dt: number, grupo: THREE.Vector3[]): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1.15, 1.15, 1.15), cuello = new THREE.Vector3();
    this.aves.forEach((g, i) => {
      const susto = grupo.find((h) => Math.hypot(h.x - g.p.x, h.z - g.p.y) < 1.5);
      if (susto && g.prisa <= 0) { const h = Math.atan2(g.p.x - susto.x, g.p.y - susto.z) + this.a() - 0.5; g.prisa = 1.2; g.meta = this.cerca(new THREE.Vector2(g.p.x + Math.sin(h) * 2.4, g.p.y + Math.cos(h) * 2.4), 0.5); g.espera = 0; }
      g.prisa -= dt; g.espera -= dt; g.picotea += dt;
      const dx = g.meta.x - g.p.x, dz = g.meta.y - g.p.y, falta = Math.hypot(dx, dz), anda = falta > 0.05 && g.espera <= 0;
      if (anda) {
        g.rumbo += giroHacia(g.rumbo, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
        const paso = Math.min(falta, (g.prisa > 0 ? 2.3 : 0.42) * dt); g.p.x += (dx / falta) * paso; g.p.y += (dz / falta) * paso;
      } else if (g.espera <= 0) { g.espera = 2 + this.a() * 6; g.meta = this.cerca(g.casa); }
      // Al caminar mueve la cabeza a tirones; parada, da dos o tres picotazos y se queda mirando.
      const t = g.picotea % 5.2, pica = anda ? 0.12 * Math.sin(g.picotea * 13) : t < 1.9 ? 1.75 * Math.pow(Math.abs(Math.sin(t * 4.96)), 0.8) : 0, agacha = anda ? 0 : Math.min(0.42, pica * 0.3), y = piso(g.p.x, g.p.y) + 0.005;
      q.setFromEuler(e.set(agacha, g.rumbo, 0, 'YXZ')); this.mallas[0].setMatrixAt(i, m.compose(v.set(g.p.x, y, g.p.y), q, uno));
      cuello.set(0, 0.245, 0.095).multiply(uno).applyQuaternion(q).add(v);
      q.setFromEuler(e.set(agacha + pica, g.rumbo, 0, 'YXZ')); this.mallas[1].setMatrixAt(i, m.compose(cuello, q, uno));
    });
    for (const x of this.mallas) x.instanceMatrix.needsUpdate = true;
  }
}

/** Todos los que viven en La Junquera. */
export class Gente {
  readonly grupo = new THREE.Group();
  private vecinos: Vecino[] = [];
  private gallinas: Gallinas;
  private vista = new THREE.Frustum();
  private m = new THREE.Matrix4();
  constructor(obra: Obra, mats: Record<Material, THREE.Material>) { this.gallinas = new Gallinas(obra, mats); this.grupo.add(...this.gallinas.mallas); }

  async cargar(): Promise<void> {
    const { scene, animations } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}heroes/gente.glb`);
    let zancada = 1.1, utiles = new Map<string, string>();
    scene.traverse((o) => {
      if (typeof o.userData.zancada === 'number') { zancada = o.userData.zancada; utiles = new Map((o.userData.utiles as string).split(',').map((p) => p.split(':') as [string, string])); }
      if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial; m.envMapIntensity = 1.45; for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8; }
    });
    this.vecinos = gente.map((g, i) => new Vecino(g, scene, animations, utiles, zancada, i));
    this.grupo.add(...this.vecinos.map((v) => v.modelo));
  }
  actualizar(dt: number, camara: THREE.Camera, grupo: THREE.Vector3[]): boolean {
    this.vista.setFromProjectionMatrix(this.m.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
    this.gallinas.mover(dt, grupo);
    let mueve = false; for (const v of this.vecinos) mueve = v.actualizar(dt, this.vista, camara.position, grupo) || mueve;
    return mueve;
  }
}
