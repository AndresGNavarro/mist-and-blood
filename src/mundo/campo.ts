import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { centro, distancia, RADIO } from '../reglas/hexagonos.ts';
import type { Accion, Practicante } from '../reglas/acciones.ts';
import { ANIMACIONES, type AccionEnemiga, type Rival } from '../reglas/enemigos.ts';
import { armarGolpe, type Ataque, type Golpe } from './ataques.ts';
import { Captura } from './captura.ts';
import { CLARO, NOCHE, pintarCielo } from './cielo.ts';
import { Efectos } from './efectos.ts';
import { Farol } from './farol.ts';
import { BANDA, GRUPO, NIEBLA, type Criatura, type Modelado } from './grupo.ts';
import { BALUARTE } from './habilidades.ts';
import { BALLESTERA, VELADA } from './guiones.ts';
import { ASALTOS } from './guiones_bandidos.ts';
import { MOVIMIENTOS } from './movimientos.ts';
import { CRONISTA } from './habilidades_cronista.ts';
import { Heroe } from './heroe.ts';
import { armarMuneco, Muneco } from './muneco.ts';
import { acabadoTinta } from './pintura.ts';
import { crearCorte } from './pool/planoCorte.ts';
import { Piloto } from './piloto.ts';
import { limitar, mezcla, sembrar } from './ruido.ts';
import { Ardor } from './pool/ardor.ts';
import { prepararSellos } from './sellos.ts';
import { Taller } from './taller.ts';
import { dibujarConTinta, entintar } from './tinta.ts';

dibujarConTinta();
// Un píxel roto o altísimo se vuelve una mancha blanca al pasar por el resplandor: se limita al salir de cada material.
if (!THREE.ShaderChunk.opaque_fragment.startsWith('outgoingLight = clamp')) THREE.ShaderChunk.opaque_fragment = `outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));\n${THREE.ShaderChunk.opaque_fragment}`;

export const parejo = (k: number) => k, entra = (k: number) => k * k, sale = (k: number) => 1 - (1 - k) ** 3, vaiven = (k: number) => k * k * (3 - 2 * k);
export const lugar = (x: number, y: number) => { const [a, b] = centro({ x, y }); return new THREE.Vector3(a, 0, b); };
/** Hacia dónde voltear para mirar de un punto a otro. */
export const hacia = (de: THREE.Vector3, a: THREE.Vector3) => Math.atan2(a.x - de.x, a.z - de.z);
const FRENTE = Math.PI / 2; // empieza mirando a la derecha
const EXPOSICION = 1.45;
const LADO = 7; // casillas que se dibujan alrededor del centro
const LIBRO = new THREE.Vector3(0, 1.15, 0.5), BRONCE = new THREE.Vector3(0.43, 1.12, 0.52), PECHO = new THREE.Vector3(0, 1.3, 0.1);
/** Los golpes de las cartas que dejan trazo, además del ataque de cada quien. */
/** A quién se puede poner al centro del patio. */
export type Elegible = Practicante | Rival | Criatura;
const TRAZOS: Record<Elegible, Record<string, Partial<Ataque>>> = {
  baluarte: {
    campanada: {}, devolver: { desde: 1.02, hasta: 1.3 },
    magma: { desde: 1.02, hasta: 1.31, pega: 1.25, rompe: false, color: '#fa6422' },
  },
  cronista: { librazo: { hueso: 'libro', punta: [0, 1.32, 0.5], tipo: 'tajo', color: '#ff7a3a', desde: 0.9, hasta: 1.06, pega: 1.04 }, reves: { hueso: 'libro', punta: [0, 1.15, 0.56], tipo: 'tajo', color: '#8f9bff', desde: 0.38, hasta: 0.68 } },
  ballestera: {},
  velada: { cadena: { desde: 0.78, hasta: 1.02 }, amarre: { desde: 0.4, hasta: 0.62 }, nadie: { desde: 0.76, hasta: 0.98, rompe: true, pega: 0.9 } },
  bandido: { traicion: { desde: 1.02, hasta: 1.18, pega: 1.14 } },
  jefe: {},
  farolero: {},
  surcador: {},
};
const GUIONES: Record<Practicante, Record<string, Guion>> = { baluarte: BALUARTE, cronista: CRONISTA, ballestera: BALLESTERA, velada: VELADA };

/** Un personaje y el punto donde está parado. Aparte, para poder acostarlo o moverlo sin tocar su giro. */
export class Actor {
  readonly raiz = new THREE.Group();
  /** Los trazos de sus golpes, por animación. */
  readonly golpes = new Map<string, Golpe>();
  private punta: THREE.Vector3;
  /** Solo el Baluarte: las grietas de su armadura. */
  readonly ardor?: Ardor;
  constructor(readonly heroe: Heroe, private quien: Modelado) { this.raiz.add(heroe.modelo); if (quien.marca === 'baluarte') this.ardor = new Ardor(heroe.modelo); this.punta = new THREE.Vector3(...quien.ataque.punta); }
  poner(p: THREE.Vector3, rumbo = FRENTE): void { this.raiz.position.copy(p); this.raiz.rotation.set(0, 0, 0); this.raiz.visible = true; this.heroe.reposar(true); this.heroe.mirar(rumbo, true); }
  /** La cabeza de la maza del Baluarte. */
  get maza(): THREE.Vector3 { return this.mano; }
  get marca() { return this.quien.marca!; } // solo la piden los conjuros, y las criaturas no recitan
  get izquierda(): THREE.Vector3 { return this.heroe.modelo.getObjectByName('manoL')!.getWorldPosition(new THREE.Vector3()); }
  /** El extremo del arma o, si no lleva, la palma con la que recita. */
  get mano(): THREE.Vector3 { return this.heroe.punto(this.quien.ataque.hueso, this.punta); }
  get libro(): THREE.Vector3 { return this.heroe.punto('libro', LIBRO); }
  get escudo(): THREE.Vector3 { return this.heroe.punto('escudo', BRONCE); }
  get pecho(): THREE.Vector3 { return this.heroe.punto('pecho', PECHO); }
}

type Tramo = { desde: number; dura: number; hace: (k: number) => void; hecho: boolean };
export type Voz = 1 | 2 | 3;
/** Lo que pasa en el campo al probar media carta. Coloca a todos y devuelve cuántos segundos dura. */
export type Guion = (c: Campo, a: Accion, voz: Voz) => number;

/** El campo de práctica: quien prueba sus cartas, sus compañeros y tres muñecos sobre hexágonos. */
export class Campo {
  private render: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  readonly camara = new THREE.PerspectiveCamera(36, 1, 0.1, 700);
  private control: OrbitControls;
  private compositor: EffectComposer;
  private acabado = acabadoTinta(this.camara);
  readonly corte = crearCorte();
  private fondoCorte: THREE.Object3D[] = [];
  /** El empedrado del patio. Los suelos con cuerpo sacan de aquí sus losas. */
  get piso(): THREE.MeshStandardMaterial { return (this.fondoCorte[0] as THREE.Mesh).material as THREE.MeshStandardMaterial; }
  private sol = new THREE.DirectionalLight('#8fcfe0', 1.9);
  readonly efectos = new Efectos();
  readonly captura = new Captura();
  private particulas?: Piloto;
  usarEffekseer = false;
  get piloto() { return this.usarEffekseer ? this.particulas : undefined; }

  async prepararPiloto(): Promise<void> {
    this.particulas ??= await Piloto.cargar(this.render, this.escena);
  }
  private actores = new Map<string, Actor>();
  private quien: Elegible = 'baluarte';
  private farol?: Farol;
  yo!: Actor;
  /** Los demás héroes. Si prueba un rival, son los cuatro, y a ellos ataca. */
  aliados: Actor[] = [];
  /** Los bandidos que acuden cuando su jefe los llama. */
  banda: Actor[] = [];
  munecos: Muneco[] = [];
  private tramos: Tramo[] = [];
  private reloj = 0;
  private fin = 0;
  private lejos = 1;
  private mira = 1; // metros por delante de quien prueba que quedan al centro
  private seguir = true;
  private temblor = 0;
  private tensa = { desde: 0, dura: 0 }; // cuándo carga una voz potente
  private apagon = 0;
  private lamparas: [THREE.Light, number][] = [];
  private sombra = { desde: 0, hasta: 0, cuanta: 0, va: 0 }; // penumbra: se apaga el patio, no los efectos
  private toma = { desde: 0, hasta: 0, cerca: 1, baja: 0, va: 0 };
  private luz = 0;
  private congela = 0;
  private foco = new THREE.Vector3();
  private foco2 = new THREE.SpotLight('#ffe6b4', 170, 34, 0.42, 0.8, 1.6); // el charco de luz sobre quien prueba
  private letreros: { nodo: HTMLElement; de: THREE.Object3D; alto: number; edad: number }[] = [];
  private previo = 0;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  /** Los trazos de arma de siempre. Un pool con los suyos los apaga. */
  trazos = true;
  /** El seguimiento y la órbita manual son independientes del zoom y de las sacudidas. */
  camaraDramatica = true;
  /** 1 es la velocidad normal. */
  ritmo = 1;
  alTerminar: () => void = () => {};

  /** `con` son los personajes que hacen falta, con quien prueba primero. Sin él vienen todos, con las criaturas de la niebla. */
  static async crear(lienzo: HTMLCanvasElement, capa: HTMLElement, con?: Elegible[]): Promise<Campo> {
    const c = new Campo(lienzo, capa);
    if (con) c.quien = con[0];
    await c.preparar(con);
    return c;
  }
  private constructor(private lienzo: HTMLCanvasElement, private capa: HTMLElement) {
    this.render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    this.render.toneMapping = THREE.NeutralToneMapping; this.render.toneMappingExposure = EXPOSICION;
    this.render.shadowMap.enabled = true; this.render.shadowMap.type = THREE.PCFShadowMap;
    const { fondo, ambiente } = pintarCielo(this.render, true), { escena, sol } = this;
    escena.background = fondo; escena.environment = ambiente; escena.environmentIntensity = 0.22; escena.fog = new THREE.FogExp2(NOCHE, 0.022);
    sol.position.set(-6, 11, 9); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; sol.shadow.radius = 1;
    Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 32 });
    const contraluz = new THREE.DirectionalLight('#5a6cff', 0.25); contraluz.position.copy(CLARO).multiplyScalar(60);
    // Un farol cálido de un lado y luz fría del otro: el patio se lee por manchas de color.
    for (const [color, fuerza, alcance, x, y, z] of [['#ff9a4a', 34, 15, -7, 3, 5], ['#24d6b0', 34, 14, 8, 2.4, -6], ['#7a68d0', 34, 14, -6, 2.4, -8], ['#3f9ae8', 20, 13, 9, 2.4, 6]] as const) { const l = new THREE.PointLight(color, fuerza, alcance, 1.6); l.position.set(x, y, z); escena.add(l); }
    this.foco2.position.set(-3, 15, 4); escena.add(this.foco2, this.foco2.target);
    escena.add(sol, sol.target, contraluz, this.efectos.grupo);
    escena.traverse((o) => { if (o instanceof THREE.Light && o !== this.efectos.luz) this.lamparas.push([o, o.intensity]); });
    this.control = new OrbitControls(this.camara, lienzo);
    Object.assign(this.control, { enableDamping: true, dampingFactor: 0.08, minPolarAngle: 0.3, maxPolarAngle: 1.52, minDistance: 2.4, maxDistance: 18, enablePan: false });
    // El ángulo de entrada deja ver el sello completo, sin renunciar a la órbita libre.
    this.control.target.set(1, 0.95, 0); this.camara.position.set(3.1, 4.05, 5.45);
    this.compositor = new EffectComposer(this.render, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }));
    for (const p of [new RenderPass(escena, this.camara), new UnrealBloomPass(new THREE.Vector2(1, 1), 0.19, 0.34, 1.06), new OutputPass(), this.acabado, this.corte.paso]) this.compositor.addPass(p);
    new ResizeObserver(() => this.ajustar()).observe(lienzo);
  }

  private async preparar(con?: Elegible[]): Promise<void> {
    const base = import.meta.env.BASE_URL, cargador = new THREE.TextureLoader();
    const foto = async (n: string, color = false) => { const t = await cargador.loadAsync(`${base}pueblo/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const material = async (n: string, brillo = true) => {
      const [map, normalMap, roughnessMap] = await Promise.all([foto(`tinta/${n}`, true), foto(`tinta/${n}_relieve`), brillo ? foto(`${n}_brillo`) : null]);
      return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap, vertexColors: true, roughness: brillo ? 1 : 0.86 });
    };
    const alta = (id: Elegible, h: Heroe, m: Modelado, clave: string = id) => {
      const a = new Actor(h, m); a.golpes.set('golpe', armarGolpe(h, this.efectos, m.ataque));
      for (const [n, t] of Object.entries(TRAZOS[id])) a.golpes.set(n, armarGolpe(h, this.efectos, { ...m.ataque, ...t } as Ataque, n));
      this.actores.set(clave, a); this.escena.add(a.raiz, ...[...a.golpes.values()].map((g) => g.grupo));
    };
    const personaje = async (id: Elegible, m: Modelado) => {
      const [h, pintura] = await Promise.all([Heroe.cargar(m.modelo, m.proporcion), cargador.loadAsync(m.pintura)]);
      pintura.flipY = false; pintura.colorSpace = THREE.SRGBColorSpace; pintura.anisotropy = 8; entintar(h.modelo, pintura); h.modelo.scale.setScalar(m.tam ?? 1);
      if (id === 'bandido') alta(id, h.copia(), m, 'otro'); // para que la banda sean dos
      alta(id, h, m);
    };
    const [madera, lona, roca, empedrado, pasto] = await Promise.all([material('madera'), material('lona'), material('roca'), material('empedrado', false), material('pasto', false), ...[...GRUPO.map((m) => [m.marca, m] as const), ...Object.entries(BANDA), ...Object.entries(NIEBLA)].filter(([q]) => !con || con.includes(q as Elegible)).map(([q, m]) => personaje(q as Elegible, m))]);
    this.actores = new Map([...GRUPO.map((m) => m.marca as string), 'bandido', 'otro', 'jefe', ...Object.keys(NIEBLA)].filter((n) => this.actores.has(n)).map((n) => [n, this.actores.get(n)!])); // en el orden del grupo, no en el que terminaron de cargar
    const farolero = this.actores.get('farolero'); if (farolero) this.farol = new Farol(farolero.heroe, this.efectos);
    this.repartir();
    const liso = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
    const mallas = armarMuneco({ madera, lona, hierro: liso({ color: '#2b2d30', metalness: 0.6, roughness: 0.55 }), junco: liso({}), rojo: liso({}) });
    this.munecos = [0, 1, 2, 3].map(() => new Muneco(mallas));
    const suelo = this.suelo(empedrado, pasto, roca);
    this.escena.add(...this.munecos.map((m) => m.raiz), ...suelo);
    this.fondoCorte = [...suelo, this.efectos.grupo];
    this.situar({}); this.ajustar(); this.efectos.calentar();
    prepararSellos(this.render, GRUPO.map((h) => h.marca), this.efectos);
    for (const a of this.actores.values()) a.raiz.visible = true; // para que todos queden listos antes de salir
    // Los muñecos y los héroes se pintan en el búfer lineal del compositor.
    // Compilar en pantalla generaría otra variante al entrar el primer enemigo.
    this.munecos.forEach((m) => { m.raiz.visible = true; });
    this.render.setRenderTarget(this.compositor.readBuffer);
    const actores = this.render.compileAsync(this.escena, this.camara);
    this.render.setRenderTarget(null); await actores;
    // Algunos controladores aplazan la preparación hasta el primer dibujo.
    this.render.setRenderTarget(this.compositor.readBuffer);
    this.render.render(this.escena, this.camara);
    this.render.setRenderTarget(null);
    this.situar({});
    this.render.setAnimationLoop((t) => this.cuadro(t));
  }
  private repartir(): void {
    const { actores } = this;
    this.yo = actores.get(this.quien)!; this.banda = ['bandido', 'otro'].flatMap((n) => actores.get(n) ?? []);
    this.aliados = GRUPO.flatMap((m) => actores.get(m.marca) ?? []).filter((a) => a !== this.yo);
  }
  /** Cambia a quien prueba sus cartas. Los demás quedan de compañeros. */
  elegir(quien: Elegible): void { this.quien = quien; this.detener(); this.repartir(); this.situar({}); }

  /** Patio de piedra con hexágonos, hierba alrededor y rocas en la orilla. */
  private suelo(empedrado: THREE.Material, pasto: THREE.Material, roca: THREE.Material): THREE.Object3D[] {
    const disco = (r0: number, r1: number, m: THREE.Material, metros: number, y: number, tono: string) => {
      const g = new THREE.RingGeometry(r0, r1, 96, 6).rotateX(-Math.PI / 2), p = g.getAttribute('position'), uv = g.getAttribute('uv'), color = new Float32Array(p.count * 3), c = new THREE.Color(tono);
      for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / metros, p.getZ(i) / metros); c.toArray(color, i * 3); }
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
    const malla = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.23, depthWrite: false }));
    return [disco(0, 16, empedrado, 3.4, 0, '#676e83'), disco(15.6, 150, pasto, 3.4, -0.03, '#86a89a'), ...t.terminar({ roca } as never), malla];
  }
  // ---------- lo que usan las habilidades ----------
  /** Coloca a todos en sus casillas; quien no se menciona o lleva `[]`, sale del campo. Los muñecos miran a quien prueba, y los héroes también si es un rival. */
  situar({ yo = [0, 0], munecos = [], aliados = [], banda = [], lejos = 1, mira = 1, alto = .95, seguir = true }: { yo?: [number, number]; munecos?: [number, number][]; aliados?: ([number, number] | [])[]; banda?: [number, number][]; lejos?: number; mira?: number; alto?: number; seguir?: boolean }): void {
    this.seguir = seguir;
    const p = lugar(...yo), rival = this.quien in BANDA || this.quien in NIEBLA; for (const a of this.actores.values()) a.raiz.visible = false; this.yo.poner(p);
    this.munecos.forEach((m, i) => { m.raiz.visible = false; if (munecos[i]) { const q = lugar(...munecos[i]); m.poner(q, hacia(q, p)); } });
    this.aliados.forEach((a, i) => { const [x, y] = aliados[i] ?? []; if (x === undefined || y === undefined) return; const q = lugar(x, y); a.poner(q, rival ? hacia(q, p) : FRENTE); });
    banda.forEach((b, i) => this.banda[i].poner(lugar(...b)));
    const d = this.camara.position.clone().sub(this.control.target); // conserva el ángulo y el acercamiento que eligió la persona
    this.mira = mira; this.foco.set(p.x + mira, alto, p.z * 0.5); this.control.target.copy(this.foco); this.camara.position.copy(this.foco).add(d.multiplyScalar(lejos / this.lejos)); this.lejos = lejos;
  }
  /** Hace algo en el segundo `t` de la habilidad. */
  en(t: number, hace: () => void): void { this.tramo(t, 0, hace); }
  /** Llama a `hace` en cada cuadro durante ese tramo, con el avance de 0 a 1. */
  tramo(desde: number, dura: number, hace: (k: number) => void, curva: (k: number) => number = parejo): void { this.tramos.push({ desde, dura, hace: (k) => hace(curva(k)), hecho: false }); }
  /** Las partículas se distribuyen en el tiempo de juego, incluso en cámara lenta o a pocos cuadros por segundo. */
  emitir(desde: number, dura: number, hace: (k: number) => void, curva = parejo): void {
    const cantidad = Math.ceil(dura * 60);
    let i = 0;
    this.tramo(desde, dura, (k) => {
      while (i < cantidad && i <= k * cantidad) hace(curva(i++ / cantidad));
    });
  }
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
  temblar(fuerza: number): void { if (this.camaraDramatica && !this.quieto.matches) this.temblor = fuerza; }
  /** Mientras carga una voz potente, la escena se apaga y la cámara se acerca. */
  tension(desde: number, dura: number): void { this.tensa = { desde, dura }; }
  /** Baja las luces del patio para que el elemento sea lo que más brilla. Héroes y efectos se siguen viendo. */
  penumbra(desde: number, dura: number, cuanta = .85): void { Object.assign(this.sombra, { desde, hasta: desde + dura, cuanta }); }
  /** Mueve la cámara un momento: `cerca` acerca o aleja y `baja` son los radianes que se agacha. Conserva el ángulo de quien mira. */
  plano(desde: number, dura: number, cerca: number, baja = 0): void { if (this.camaraDramatica) Object.assign(this.toma, { desde, hasta: desde + dura, cerca, baja }); }
  /** Un golpe de luz, al soltar una voz potente. */
  destello(): void { if (!this.quieto.matches) this.luz = 1; }
  /** Todo se detiene un instante, para que el golpe pese. */
  detenerse(segundos: number): void { if (!this.quieto.matches) this.congela = segundos; }
  /** Hace algo dentro de `t` segundos. */
  despues(t: number, hace: () => void): void { this.en(this.reloj + t, hace); }
  /** Texto corto que sube sobre alguien: lo que hizo la carta. */
  decir(texto: string, o: THREE.Object3D, alto = 2.05, clase = ''): void {
    const nodo = Object.assign(document.createElement('span'), { className: `letrero ${clase}`, textContent: texto });
    for (const l of this.letreros) if (l.de === o) l.alto += 0.3; // los anteriores le hacen lugar
    this.capa.append(nodo); this.letreros.push({ nodo, de: o, alto, edad: 0 });
  }

  ensayar(guion: (c: Campo) => number, trazos = true): void {
    this.detener(); this.trazos = trazos;
    this.fin = guion(this);
  }
  private reten: THREE.Object3D[] = []; // una copia de cada dibujo, para que su programa siga compilado
  /** Ensaya a escondidas unos guiones y deja compilado lo que pintan. Sin esto, el primer conjuro se traba a la mitad. */
  async calentar(guiones: ((c: Campo) => number)[], quien: Elegible = 'baluarte'): Promise<void> {
    const vistos = new Set<string>(), subidas = new Set<THREE.Texture>(), nuevos = new THREE.Group();
    this.elegir(quien);
    for (const g of guiones) {
      this.ensayar(g);
      while (this.fin) {
        this.avanzar(1 / 15);
        this.efectos.grupo.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const m = o.material;
          let clave: string;
          if (m instanceof THREE.ShaderMaterial) {
            for (const { value } of Object.values(m.uniforms)) if (value instanceof THREE.Texture && !subidas.has(value)) { subidas.add(value); this.render.initTexture(value); }
            clave = `${o.type}${m.transparent}${m.side}${m.vertexShader}${m.fragmentShader}`;
          } else if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial) {
            // Monedas, arcos de voz y aros del suelo también producen programas propios.
            clave = `${o.type}:${m.type}:${m.transparent}:${m.side}:${m.vertexColors}:${!!m.map}:${m.customProgramCacheKey()}`;
          } else return;
          if (vistos.has(clave)) return;
          vistos.add(clave);
          const copia = o.clone(false); copia.material = m.clone(); copia.material.onBeforeCompile = m.onBeforeCompile; copia.material.customProgramCacheKey = m.customProgramCacheKey; nuevos.add(copia); // clonar no copia el sombreado propio
        });
      }
    }
    this.detener(); this.reten.push(nuevos);
    this.render.setRenderTarget(this.compositor.readBuffer); // en pantalla se compilaría con otro color
    const lista = this.render.compileAsync(nuevos, this.camara, this.escena);
    this.render.setRenderTarget(null); await lista;
    // Forzar el primer dibujo de cada material durante la carga, fuera de la pantalla.
    // Así el controlador también prepara los trazos que solo aparecen al empujar.
    this.escena.add(nuevos);
    this.render.setRenderTarget(this.compositor.readBuffer);
    try {
      this.render.render(this.escena, this.camara);
    } finally {
      this.render.setRenderTarget(null);
      this.escena.remove(nuevos);
      for (const o of nuevos.children) if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      }
    }
    // El fotograma de siluetas se dibuja una vez aquí: si no, el primer golpe se traba medio segundo.
    this.corte.golpear(this.yo.raiz.position.clone().setY(1)); this.corte.paso.enabled = true; this.corte.pintar(this.camara, this.escena, this.fondoCorte, () => this.compositor.render()); this.corte.cancelar();
  }
  probar(nombre: string, a: Accion, voz: Voz): void {
    this.ensayar((c) => GUIONES[this.quien as Practicante][nombre](c, a, voz));
  }
  /** Una habilidad de la banda contra los héroes. */
  /** El ataque de un bandido o de su jefe. `suena` programa lo que se oye, según el nombre de su movimiento. */
  atacar(a: AccionEnemiga, suena?: (c: Campo, movimiento: string) => void): void {
    const quien = this.quien as Rival; this.detener(); suena?.(this, ANIMACIONES[quien][a.nombre]);
    this.fin = ASALTOS[quien][ANIMACIONES[quien][a.nombre]](this, a);
  }
  /** Un movimiento de la criatura elegida. `suena` programa lo que se oye. */
  gesto(g: string, suena?: (c: Campo) => void): void { this.ensayar((c) => { suena?.(c); return MOVIMIENTOS[this.quien as Criatura].hace[g](c); }); }
  detener(): void {
    this.corte.cancelar();
    this.toma.va = 0;
    this.tensa.dura = this.luz = this.congela = this.temblor = this.apagon = 0; this.sombra.hasta = this.toma.hasta = 0; this.trazos = true;
    for (const a of this.actores.values()) a.ardor?.apagar();
    this.tramos = []; this.reloj = this.fin = 0; this.efectos.limpiar();
    this.particulas?.limpiar();
    this.letreros.forEach((l) => l.nodo.remove()); this.letreros = [];
    for (const a of this.actores.values()) for (const g of a.golpes.values()) g.limpiar();
  }

  private cuadro(ahora: number): void {
    const real = Math.min(0.1, Math.max(0, ahora - this.previo) / 1000); this.previo = ahora;
    const paso = real * this.ritmo, quieto = Math.min(paso, this.congela); this.congela -= quieto; this.avanzar(paso - quieto);
    const { desde, dura } = this.tensa, carga = !!dura && this.reloj >= desde && this.reloj < desde + dura && !!this.fin && !this.quieto.matches;
    this.apagon += (Number(carga) - this.apagon) * (1 - Math.exp(-paso * (carga ? 7 : 16))); this.luz *= Math.exp(-paso * 7);
    this.render.toneMappingExposure = EXPOSICION * (1 - 0.55 * this.apagon + 0.45 * this.luz);
    const { sombra: o, toma: q } = this, dentro = (x: { desde: number; hasta: number }) => Number(!!this.fin && !this.quieto.matches && this.reloj >= x.desde && this.reloj < x.hasta);
    o.va += (dentro(o) * o.cuanta - o.va) * (1 - Math.exp(-paso * (dentro(o) ? 6 : 3))); q.va += (dentro(q) - q.va) * (1 - Math.exp(-paso * 3.4));
    for (const [l, fuerza] of this.lamparas) l.intensity = fuerza * (1 - .93 * o.va);
    this.escena.environmentIntensity = .22 * (1 - .8 * o.va); this.escena.backgroundIntensity = 1 - .85 * o.va;
    const dramatica = this.camaraDramatica && !this.quieto.matches && !!this.fin;
    const cerca = dramatica ? (1 + 0.12 * this.apagon - 0.03 * this.luz) * mezcla(1, q.cerca, q.va) : 1;
    // Al cerrar o interrumpir el conjuro, restituir el zoom exacto aunque quede menos de una diezmilésima.
    if (this.camara.zoom !== cerca && (cerca === 1 || Math.abs(this.camara.zoom - cerca) > 1e-4)) { this.camara.zoom = cerca; this.camara.updateProjectionMatrix(); }
    // La cámara acompaña a quien prueba sin perder el ángulo que eligió la persona.
    const p = this.yo.raiz.position;
    if (this.seguir) {
      const d = new THREE.Vector3(p.x + this.mira, this.foco.y, p.z * 0.5).sub(this.foco).multiplyScalar(1 - Math.exp(-real * 4));
      this.foco.add(d); this.control.target.add(d); this.camara.position.add(d);
    }
    this.control.update();
    this.sol.position.set(this.foco.x - 6, 11, 9); this.sol.target.position.set(this.foco.x, 0, 0); this.foco2.position.set(p.x - 2, 15, p.z + 4); this.foco2.target.position.copy(p);
    const c = this.camara.position.clone();
    if (dramatica && Math.abs(q.baja * q.va) > .001) { const w = new THREE.Spherical().setFromVector3(c.clone().sub(this.control.target)); w.phi = limitar(w.phi + q.baja * q.va, .2, 1.5); this.camara.position.setFromSpherical(w).add(this.control.target); this.camara.lookAt(this.control.target); }
    if (!dramatica) this.temblor = 0;
    if (this.temblor > 0.001 && !this.corte.enPausa()) { this.camara.position.add(new THREE.Vector3().randomDirection().multiplyScalar(this.temblor)); this.temblor *= Math.exp(-real * 11); }
    this.acabado.uniforms.tFondo.value = this.compositor.readBuffer.depthTexture; // los dos lienzos se turnan
    if (this.quieto.matches) this.corte.cancelar();
    if (this.corte.paso.enabled) this.corte.pintar(this.camara, this.escena, this.fondoCorte, () => this.compositor.render());
    else this.compositor.render();
    this.captura.tomar(this.lienzo);
    this.rotular(real * this.ritmo);
    this.camara.position.copy(c);
  }
  /** Avanza la escena `dt` segundos. */
  avanzar(dt: number): void {
    if (dt <= 0) return;
    if (this.fin) {
      this.reloj += dt;
      this.corte.avanzar(dt);
      for (const t of this.tramos) if (!t.hecho && this.reloj >= t.desde) { const k = t.dura ? limitar((this.reloj - t.desde) / t.dura) : 1; t.hecho = k === 1; t.hace(k); }
      if (this.reloj >= this.fin) { this.fin = 0; this.alTerminar(); }
    }
    for (const a of this.actores.values()) { a.ardor?.actualizar(dt); a.heroe.actualizar(dt, !this.quieto.matches); for (const [n, g] of a.golpes) g.actualizar(dt, a.raiz.visible && this.trazos ? a.heroe.va(n) : -1, () => 0); }
    for (const m of this.munecos) m.actualizar(dt);
    this.efectos.actualizar(dt); this.farol?.actualizar(dt, this.actores.get('farolero')!.raiz.visible);
    this.particulas?.actualizar(dt);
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
    this.acabado.uniforms.uPaso.value.set(1 / (w * densidad), 1 / (h * densidad)); this.acabado.uniforms.uGrueso.value = Math.max(1, (h * densidad) / 1000);
    this.camara.aspect = w / h; this.camara.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(18)) * Math.max(1, 1.35 / this.camara.aspect))); this.camara.updateProjectionMatrix();
    this.efectos.alto = (h * densidad) / (2 * Math.tan((this.camara.fov * Math.PI) / 360));
  }
}
