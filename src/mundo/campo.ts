import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { centro, distancia, RADIO } from '../reglas/hexagonos.ts';
import type { Accion } from '../reglas/acciones.ts';
import { BRUMA, CLARO, pintarCielo } from './cielo.ts';
import { Efectos } from './efectos.ts';
import { GUIONES } from './habilidades.ts';
import { Heroe } from './heroe.ts';
import { armarMuneco, Muneco } from './muneco.ts';
import { acabado } from './pintura.ts';
import { limitar, mezcla, sembrar } from './ruido.ts';
import { Taller } from './taller.ts';

// Un píxel roto o altísimo se vuelve una mancha blanca al pasar por el resplandor: se limita al salir de cada material.
if (!THREE.ShaderChunk.opaque_fragment.startsWith('outgoingLight = clamp')) THREE.ShaderChunk.opaque_fragment = `outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));\n${THREE.ShaderChunk.opaque_fragment}`;

export const parejo = (k: number) => k, entra = (k: number) => k * k, sale = (k: number) => 1 - (1 - k) ** 3, vaiven = (k: number) => k * k * (3 - 2 * k);
export const lugar = (x: number, y: number) => { const [a, b] = centro({ x, y }); return new THREE.Vector3(a, 0, b); };
/** Hacia dónde voltear para mirar de un punto a otro. */
export const hacia = (de: THREE.Vector3, a: THREE.Vector3) => Math.atan2(a.x - de.x, a.z - de.z);
const FRENTE = Math.PI / 2; // el Baluarte empieza mirando a la derecha
const LADO = 7; // casillas que se dibujan alrededor del centro
const MAZA = new THREE.Vector3(-0.493, 0.9, 0.6), BRONCE = new THREE.Vector3(0.43, 1.12, 0.52), PECHO = new THREE.Vector3(0, 1.3, 0.1);

/** Un personaje y el punto donde está parado. Aparte, para poder acostarlo o moverlo sin tocar su giro. */
export class Actor {
  readonly raiz = new THREE.Group();
  constructor(readonly heroe: Heroe) { this.raiz.add(heroe.modelo); }
  poner(p: THREE.Vector3, rumbo = FRENTE): void { this.raiz.position.copy(p); this.raiz.rotation.set(0, 0, 0); this.raiz.visible = true; this.heroe.reposar(true); this.heroe.mirar(rumbo, true); }
  get maza(): THREE.Vector3 { return this.heroe.punto('manoR', MAZA); }
  get escudo(): THREE.Vector3 { return this.heroe.punto('escudo', BRONCE); }
  get pecho(): THREE.Vector3 { return this.heroe.punto('pecho', PECHO); }
}

type Tramo = { desde: number; dura: number; hace: (k: number) => void; hecho: boolean };
export type Voz = 1 | 2 | 3;

/** El campo de práctica: el Baluarte, dos compañeros y tres muñecos sobre hexágonos. */
export class Campo {
  private render: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  readonly camara = new THREE.PerspectiveCamera(36, 1, 0.1, 700);
  private control: OrbitControls;
  private compositor: EffectComposer;
  private acabado = acabado();
  private sol = new THREE.DirectionalLight('#dfe6ee', 2.3);
  readonly efectos = new Efectos();
  yo!: Actor;
  aliados: Actor[] = [];
  munecos: Muneco[] = [];
  private tramos: Tramo[] = [];
  private reloj = 0;
  private fin = 0;
  private lejos = 1;
  private mira = 1; // metros por delante del Baluarte que quedan al centro
  private temblor = 0;
  private foco = new THREE.Vector3();
  private letreros: { nodo: HTMLElement; de: THREE.Object3D; alto: number; edad: number }[] = [];
  private previo = 0;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  /** 1 es la velocidad normal. */
  ritmo = 1;
  alTerminar: () => void = () => {};

  static async crear(lienzo: HTMLCanvasElement, capa: HTMLElement): Promise<Campo> {
    const c = new Campo(lienzo, capa);
    await c.preparar();
    return c;
  }
  private constructor(private lienzo: HTMLCanvasElement, private capa: HTMLElement) {
    this.render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    this.render.toneMapping = THREE.ACESFilmicToneMapping; this.render.toneMappingExposure = 1.5;
    this.render.shadowMap.enabled = true; this.render.shadowMap.type = THREE.PCFShadowMap;
    const { fondo, ambiente } = pintarCielo(this.render), { escena, sol } = this;
    escena.background = fondo; escena.environment = ambiente; escena.environmentIntensity = 0.95; escena.fog = new THREE.FogExp2(BRUMA, 0.02);
    sol.position.set(-6, 11, 9); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; sol.shadow.radius = 4;
    Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 32 });
    const contraluz = new THREE.DirectionalLight('#c9d6e4', 0.9); contraluz.position.copy(CLARO).multiplyScalar(60);
    escena.add(sol, sol.target, contraluz, this.efectos.grupo);
    this.control = new OrbitControls(this.camara, lienzo);
    Object.assign(this.control, { enableDamping: true, dampingFactor: 0.08, minPolarAngle: 0.3, maxPolarAngle: 1.52, minDistance: 2.4, maxDistance: 18, enablePan: false });
    this.control.target.set(1, 0.95, 0); this.camara.position.set(3.5, 2.1, 5.4);
    this.compositor = new EffectComposer(this.render, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    for (const p of [new RenderPass(escena, this.camara), new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 1), new OutputPass(), this.acabado]) this.compositor.addPass(p);
    new ResizeObserver(() => this.ajustar()).observe(lienzo);
  }

  private async preparar(): Promise<void> {
    const base = import.meta.env.BASE_URL, cargador = new THREE.TextureLoader();
    const foto = async (n: string, color = false) => { const t = await cargador.loadAsync(`${base}pueblo/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const material = async (n: string, brillo = true) => {
      const [map, normalMap, roughnessMap] = await Promise.all([foto(n, true), foto(`${n}_relieve`), brillo ? foto(`${n}_brillo`) : null]);
      return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, vertexColors: true, roughness: brillo ? 1 : 0.86 });
    };
    const personaje = (n: string) => Heroe.cargar(`${base}heroes/${n}.glb`);
    const [yo, ballestera, cronista, madera, lona, roca, empedrado, pasto] = await Promise.all([personaje('baluarte'), personaje('ballestera'), personaje('cronista'), material('madera'), material('lona'), material('roca'), material('empedrado', false), material('pasto', false)]);
    this.yo = new Actor(yo); this.aliados = [ballestera, cronista].map((h) => new Actor(h));
    const liso = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
    const mallas = armarMuneco({ madera, lona, hierro: liso({ color: '#2b2d30', metalness: 0.6, roughness: 0.55 }), junco: liso({}), rojo: liso({}) });
    this.munecos = [0, 1, 2].map(() => new Muneco(mallas));
    this.escena.add(this.yo.raiz, ...this.aliados.map((a) => a.raiz), ...this.munecos.map((m) => m.raiz), ...this.suelo(empedrado, pasto, roca));
    this.situar({}); this.yo.poner(lugar(0, 0));
    this.ajustar();
    await this.render.compileAsync(this.escena, this.camara);
    this.render.setAnimationLoop((t) => this.cuadro(t));
  }

  /** Patio de piedra con hexágonos, hierba alrededor y rocas en la orilla. */
  private suelo(empedrado: THREE.Material, pasto: THREE.Material, roca: THREE.Material): THREE.Object3D[] {
    const disco = (r0: number, r1: number, m: THREE.Material, metros: number, y: number, tono: number) => {
      const g = new THREE.RingGeometry(r0, r1, 96, 6).rotateX(-Math.PI / 2), p = g.getAttribute('position'), uv = g.getAttribute('uv'), color = new Float32Array(p.count * 3).fill(tono);
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / metros, p.getZ(i) / metros);
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
      const malla = new THREE.Mesh(g, m); malla.position.y = y; malla.receiveShadow = true; return malla;
    };
    const t = new Taller(), azar = sembrar(12), lineas: number[] = [];
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + azar() * 0.1, r = 15.4 + azar() * 1.6, s = 0.25 + azar() * 0.6; t.piedra(s, [Math.cos(a) * r, s * 0.15, Math.sin(a) * r], i, 0.7, 2); }
    for (let y = -LADO; y <= LADO; y++) for (let x = -LADO; x <= LADO; x++) if (distancia({ x: 0, y: 0 }, { x, y }) <= LADO) {
      const o = lugar(x, y), v = [0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 3 + Math.PI / 6; return [o.x + Math.cos(a) * RADIO, 0.025, o.z + Math.sin(a) * RADIO]; });
      for (let i = 0; i < 3; i++) lineas.push(...v[i], ...v[i + 1]); // tres lados: los otros los dibujan las vecinas
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lineas, 3));
    const malla = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.2, depthWrite: false }));
    return [disco(0, 16, empedrado, 3, 0, 0.8), disco(15.6, 150, pasto, 3.4, -0.03, 0.85), ...t.terminar({ roca } as never), malla];
  }
  // ---------- lo que usan las habilidades ----------
  /** Coloca a todos en sus casillas; quien no se menciona, sale del campo. Los muñecos miran al Baluarte. */
  situar({ yo = [0, 0], munecos = [], aliados = [], lejos = 1, mira = 1 }: { yo?: [number, number]; munecos?: [number, number][]; aliados?: [number, number][]; lejos?: number; mira?: number }): void {
    const p = lugar(...yo); this.yo.poner(p);
    this.munecos.forEach((m, i) => { m.raiz.visible = false; if (munecos[i]) { const q = lugar(...munecos[i]); m.poner(q, hacia(q, p)); } });
    this.aliados.forEach((a, i) => { a.raiz.visible = false; if (aliados[i]) a.poner(lugar(...aliados[i])); });
    const d = this.camara.position.clone().sub(this.control.target); // conserva el ángulo y el acercamiento que eligió la persona
    this.mira = mira; this.foco.set(p.x + mira, 0.95, p.z * 0.5); this.control.target.copy(this.foco); this.camara.position.copy(this.foco).add(d.multiplyScalar(lejos / this.lejos)); this.lejos = lejos;
  }
  /** Hace algo en el segundo `t` de la habilidad. */
  en(t: number, hace: () => void): void { this.tramo(t, 0, hace); }
  /** Llama a `hace` en cada cuadro durante ese tramo, con el avance de 0 a 1. */
  tramo(desde: number, dura: number, hace: (k: number) => void, curva: (k: number) => number = parejo): void { this.tramos.push({ desde, dura, hace: (k) => hace(curva(k)), hecho: false }); }
  mueve(o: THREE.Object3D, a: THREE.Vector3, desde: number, dura: number, curva = vaiven): void { let de = o.position.clone(); this.en(desde, () => { de = o.position.clone(); }); this.tramo(desde, dura, (k) => o.position.lerpVectors(de, a, k), curva); }
  /** Paso adelante al golpear y regreso a su casilla. */
  estocada(metros: number, sale0: number, llega: number, vuelve: number, fin: number): void {
    const o = this.yo.raiz.position, x = o.x;
    this.tramo(sale0, llega - sale0, (k) => { o.x = x + metros * k; }, entra); this.tramo(vuelve, fin - vuelve, (k) => { o.x = x + metros * (1 - k); }, vaiven);
  }
  /** Un muñeco se lanza contra alguien y golpea en el segundo `t`. */
  embiste(m: Muneco, a: THREE.Vector3, t: number, metros = 0.6): void {
    const o = m.raiz.position, de = o.clone(), d = a.clone().sub(de).setY(0).normalize();
    this.en(t - 0.3, () => { m.rumbo = hacia(de, a); m.sacudir(d, -1.6); });
    this.tramo(t - 0.18, 0.18, (k) => o.copy(de).addScaledVector(d, metros * k), entra); this.en(t, () => m.sacudir(d, 4)); this.tramo(t + 0.04, 0.4, (k) => o.copy(de).addScaledVector(d, metros * (1 - k)), vaiven);
  }
  /** Mueve la cámara de golpe, un instante. */
  temblar(fuerza: number): void { if (!this.quieto.matches) this.temblor = fuerza; }
  /** Texto corto que sube sobre alguien: lo que hizo la carta. */
  decir(texto: string, o: THREE.Object3D, alto = 2.05): void {
    const nodo = Object.assign(document.createElement('span'), { className: 'letrero', textContent: texto });
    for (const l of this.letreros) if (l.de === o) l.alto += 0.3; // los anteriores le hacen lugar
    this.capa.append(nodo); this.letreros.push({ nodo, de: o, alto, edad: 0 });
  }

  probar(nombre: string, a: Accion, voz: Voz): void {
    this.detener();
    this.fin = GUIONES[nombre](this, a, voz);
  }
  detener(): void { this.tramos = []; this.reloj = this.fin = 0; this.efectos.limpiar(); this.letreros.forEach((l) => l.nodo.remove()); this.letreros = []; }

  private cuadro(ahora: number): void {
    const real = Math.min(0.1, Math.max(0, ahora - this.previo) / 1000); this.previo = ahora;
    this.avanzar(real * this.ritmo);
    // La cámara acompaña al Baluarte sin perder el ángulo que eligió la persona.
    const p = this.yo.raiz.position, d = new THREE.Vector3(p.x + this.mira, 0.95, p.z * 0.5).sub(this.foco).multiplyScalar(1 - Math.exp(-real * 4));
    this.foco.add(d); this.control.target.add(d); this.camara.position.add(d);
    this.control.update();
    this.sol.position.set(this.foco.x - 6, 11, 9); this.sol.target.position.set(this.foco.x, 0, 0);
    const c = this.camara.position.clone();
    if (this.temblor > 0.001) { this.camara.position.add(new THREE.Vector3().randomDirection().multiplyScalar(this.temblor)); this.temblor *= Math.exp(-real * 11); }
    this.compositor.render();
    this.rotular(real * this.ritmo);
    this.camara.position.copy(c);
  }
  /** Avanza la escena `dt` segundos. */
  avanzar(dt: number): void {
    if (this.fin) {
      this.reloj += dt;
      for (const t of this.tramos) if (!t.hecho && this.reloj >= t.desde) { const k = t.dura ? limitar((this.reloj - t.desde) / t.dura) : 1; t.hecho = k === 1; t.hace(k); }
      if (this.reloj >= this.fin) { this.fin = 0; this.alTerminar(); }
    }
    for (const a of [this.yo, ...this.aliados]) a.heroe.actualizar(dt, !this.quieto.matches);
    for (const m of this.munecos) m.actualizar(dt);
    this.efectos.actualizar(dt);
  }
  private rotular(dt: number): void {
    const { clientWidth: w, clientHeight: h } = this.lienzo;
    this.letreros = this.letreros.filter((l) => {
      l.edad += dt;
      if (l.edad > 1.9) { l.nodo.remove(); return false; }
      const p = l.de.position.clone().setY(l.alto + 0.16 * l.edad).project(this.camara);
      l.nodo.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -100%)`; l.nodo.style.opacity = String(mezcla(1, 0, limitar((l.edad - 1.4) / 0.5)));
      return true;
    });
  }
  private ajustar(): void {
    const { clientWidth: w, clientHeight: h } = this.lienzo, densidad = Math.min(Math.max(devicePixelRatio, 1.25), 2);
    if (!w || !h) return;
    this.render.setPixelRatio(densidad); this.render.setSize(w, h, false); this.compositor.setPixelRatio(densidad); this.compositor.setSize(w, h);
    this.acabado.uniforms.uPaso.value.set(1 / (w * densidad), 1 / (h * densidad));
    this.camara.aspect = w / h; this.camara.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(18)) * Math.max(1, 1.35 / this.camara.aspect))); this.camara.updateProjectionMatrix();
    this.efectos.alto = (h * densidad) / (2 * Math.tan((this.camara.fov * Math.PI) / 360));
  }
}
