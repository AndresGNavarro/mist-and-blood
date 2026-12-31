import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import datos from '../datos/escenarios/taberna.json';
import type { Musica } from '../musica.ts';
import type { Frase } from '../reglas/escenario.ts';
import { camino, celdaEn, centro, clave, RADIO, type Celda } from '../reglas/hexagonos.ts';
import { ALZADO, cercana, libres, muebles, parroquianos, sitios } from '../reglas/taberna.ts';
import { ACERO, Animo } from './animo.ts';
import { Apertura } from './apertura.ts';
import { NOCHE, pintarCielo } from './cielo.ts';
import { materiales, preparar, type Obra } from './edificios.ts';
import { fogata } from './efectos.ts';
import { Frases } from './frases.ts';
import { cargarElenco, Vecino } from './gente.ts';
import { GRUPO, type Miembro } from './grupo.ts';
import { Heroe } from './heroe.ts';
import { Luces, type Lampara } from './luces.ts';
import { MarcasMapa } from './marcha.ts';
import { cargarModelo } from './modelo.ts';
import { cargarPaisaje } from './paisaje.ts';
import { Captura } from './captura.ts';
import { acabadoTinta } from './pintura.ts';
import type { Material } from './taller.ts';
import { dibujarConTinta, entintar } from './tinta.ts';
import { Vista } from './vista.ts';

dibujarConTinta();
// Un píxel roto o altísimo se vuelve una mancha blanca al pasar por el resplandor: se limita al salir de cada material.
if (!THREE.ShaderChunk.opaque_fragment.startsWith('outgoingLight = clamp')) THREE.ShaderChunk.opaque_fragment = `outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));\n${THREE.ShaderChunk.opaque_fragment}`;

const CARPETA = `${import.meta.env.BASE_URL}pueblo/`, FOTOS = ['piedra', 'yeso', 'madera', 'roca', 'corteza', 'lona'] as const;
const VELOCIDAD = 2, AGUA = -0.95; // metros por segundo al caminar, y altura del lago respecto al piso
const TODO = 36, JUEGO = 25; // metros a los que se ve el cuarto completo, y los de siempre al jugar
const FUEGO = 95; // lo que alumbra el hogar
const VENTANA = new THREE.Vector2(-8.4, 2.95); // la que abre Mencía
const reloj = { value: 0 };
type Puntos = Partial<Record<'vela' | 'farol' | 'fuego' | 'vapor' | 'noche' | 'puerta', [number, number, number][]>>;
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Un héroe y lo que ocupa: su asiento o una casilla. */
export class Comensal {
  postura = 'sentado'; // cómo está mientras no se levanta
  readonly pies = new THREE.Vector3();
  celda: Celda | null = null; // null mientras está sentado
  private ruta: THREE.Vector3[] = [];
  private alLlegar: () => void = () => {};
  constructor(readonly heroe: Heroe, readonly quien: Miembro, readonly sitio: { x: number; z: number; giro: number }) { this.sentar(true); }

  get camina(): boolean { return this.ruta.length > 0; }
  sentar(directo = false): void {
    const { x, z, giro } = this.sitio; this.celda = null; this.pies.set(x, 0, z); this.heroe.mirar((giro * Math.PI) / 180, directo); this.heroe.hacer(this.postura, this.postura); this.ruta = [];
  }
  /** De pie en ese punto, de golpe, viendo hacia el otro. */
  parar(x: number, z: number, haciaX: number, haciaZ: number): void { this.ruta = []; this.pies.set(x, 0, z); this.celda = cercana(x, z); this.heroe.mirar(Math.atan2(haciaX - x, haciaZ - z), true); }
  /** Va a pie por esas casillas. Si `alAsiento`, al final se sienta en su lugar. */
  ir(celdas: Celda[], alAsiento: boolean, alLlegar: () => void = () => {}): void {
    this.ruta = celdas.map((c) => { const [x, z] = centro(c); return new THREE.Vector3(x, 0, z); });
    if (alAsiento) this.ruta.push(new THREE.Vector3(this.sitio.x, 0, this.sitio.z)); else this.celda = celdas.at(-1) ?? this.celda;
    this.alLlegar = () => { if (alAsiento) this.sentar(); alLlegar(); };
  }
  actualizar(dt: number, animado: boolean): void {
    if (this.ruta.length) {
      let queda = animado ? VELOCIDAD * dt : Infinity;
      while (this.ruta.length && queda > 0) {
        const falta = this.pies.distanceTo(this.ruta[0]);
        if (falta > queda) { this.heroe.mirar(Math.atan2(this.ruta[0].x - this.pies.x, this.ruta[0].z - this.pies.z)); this.pies.lerp(this.ruta[0], queda / falta); break; }
        this.pies.copy(this.ruta.shift()!); queda -= falta;
      }
      this.heroe.caminar(this.ruta.length ? VELOCIDAD : 0);
      if (!this.ruta.length) this.alLlegar();
    }
    this.heroe.modelo.position.copy(this.pies); this.heroe.actualizar(dt, animado);
  }
}

/** El interior de La Barcaza, donde empieza la aventura. */
export class Taberna {
  readonly captura = new Captura();
  private render: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(24, 1, 1, 300);
  readonly vista: Vista;
  readonly frases: Frases;
  private compositor: EffectComposer;
  private acabado = acabadoTinta(this.camara, 'barcaza');
  private sol = new THREE.DirectionalLight('#93cfe4', 1.02);
  private lumbre = new THREE.SpotLight('#ff9d4f', FUEGO, 13, 1.15, 0.8, 1.5);
  private luces!: Luces;
  private vecinos: Vecino[] = [];
  private gato!: THREE.Object3D;
  private vaho!: THREE.Points;
  private trapo!: THREE.Mesh;
  private cera!: THREE.MeshStandardMaterial;
  private animo!: Animo;
  private cargada!: Promise<unknown>;

  apertura!: Apertura;
  private suelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private puerta = new THREE.Box3(new THREE.Vector3(datos.puerta.x - 0.75, 0, -6), new THREE.Vector3(datos.puerta.x + 0.75, 2.3, -5.4));
  private cuadricula!: THREE.LineSegments;
  private marcas: THREE.InstancedMesh;
  private aro: THREE.Mesh; // señala a quien se está moviendo
  private frustum = new THREE.Frustum();
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  private previo = 0;
  private sombras = 0;
  private lentos = 0;
  private cuadros = 0;
  private suma = 0;
  private densidad = Math.min(Math.max(devicePixelRatio, 1.5), 2);
  comensales: Comensal[] = [];
  /** Con la pausa se sigue dibujando, pero el tiempo no pasa. */
  pausa = false;
  private marcasMapa!: MarcasMapa;
  elegido = 0;
  /** Avisa cuando cambia a quién se mueve. */
  alElegir: (i: number) => void = () => {};
  /** Avisa la primera vez que alguien se levanta. */
  alCaminar: () => void = () => {};
  /** Avisa cuando alguien llega a la puerta. */
  alSalir: () => void = () => {};

  static async crear(lienzo: HTMLCanvasElement, capa: HTMLElement, musica: Musica): Promise<Taberna> {
    const t = new Taberna(lienzo, capa, musica);
    await t.preparar();
    return t;
  }
  private constructor(private lienzo: HTMLCanvasElement, capa: HTMLElement, private musica: Musica) {
    this.render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    this.render.toneMapping = THREE.NeutralToneMapping; this.render.toneMappingExposure = 1.35; this.render.info.autoReset = false;
    this.render.shadowMap.enabled = true; this.render.shadowMap.type = THREE.PCFShadowMap; this.render.shadowMap.autoUpdate = false;
    const { fondo, ambiente } = pintarCielo(this.render, true), { escena, sol, lumbre } = this;
    escena.background = fondo; escena.environment = ambiente; escena.environmentIntensity = 0.3; escena.fog = new THREE.FogExp2(NOCHE, 0.006);
    // Una luz fría y alta deja leer las formas; el fuego del hogar echa las sombras largas.
    sol.position.set(-7, 17, 9); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 4, far: 36 });
    lumbre.castShadow = true; lumbre.shadow.mapSize.set(1024, 1024); Object.assign(lumbre.shadow.camera, { near: 0.4, far: 15 });
    for (const l of [sol, lumbre]) { l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; l.shadow.radius = 1; }
    escena.add(sol, sol.target, lumbre, lumbre.target);

    const color = new THREE.MeshBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.marcas = new THREE.InstancedMesh(new THREE.RingGeometry(RADIO * 0.72, RADIO * 0.86, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), color, 40); this.marcas.count = 0; this.marcas.frustumCulled = false;
    this.aro = new THREE.Mesh(new THREE.RingGeometry(0.50, 0.57, 40).rotateX(-Math.PI / 2), color); this.aro.renderOrder = 1;
    this.cuadricula = this.hacerCuadricula(); escena.add(this.marcas, this.aro, this.cuadricula);

    this.vista = new Vista(this.camara, lienzo, datos, this.quieto);
    this.vista.jugar(new THREE.Vector3(0.2, -1.4, 0.1), true, TODO);
    this.frases = new Frases(capa);
    this.compositor = new EffectComposer(this.render, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }));
    for (const p of [new RenderPass(escena, this.camara), new UnrealBloomPass(new THREE.Vector2(1, 1), 0.21, 0.44, 1.08), new OutputPass(), this.acabado]) this.compositor.addPass(p);
    new ResizeObserver(() => this.ajustar()).observe(lienzo); this.ajustar(); this.escuchar();
  }

  private async preparar(): Promise<void> {
    const [obra, elenco, ...heroes] = await Promise.all([this.traerObra(), cargarElenco('parroquianos'), ...GRUPO.map((g) => this.traerHeroe(g))]);
    this.amueblar(obra);
    this.vecinos = parroquianos.map((p, i) => new Vecino(p, elenco, i, () => (p.asiento === 'alto' ? ALZADO : 0)));
    this.comensales = heroes.map((h, i) => new Comensal(h, GRUPO[i], sitios[i]));
    this.marcasMapa = new MarcasMapa(this.comensales.map((c) => c.pies), false, 0.55);
    this.escena.add(this.marcasMapa);
    this.escena.add(...this.vecinos.map((v) => v.modelo), ...heroes.map((h) => h.modelo));
    this.platicar(false);
    this.apertura = new Apertura({ camara: this.camara, comensales: this.comensales, vecinos: this.vecinos, animo: this.animo, frases: this.frases, musica: this.musica, quieto: this.quieto, trapo: this.trapo, puerta: { x: datos.puerta.x, z: -5.62 } });
    this.elegir(0, false);
    this.render.setRenderTarget(this.compositor.readBuffer);
    const compila = this.render.compileAsync(this.escena, this.camara);
    this.render.setRenderTarget(null); await compila;
    this.render.shadowMap.needsUpdate = true;
    this.render.setAnimationLoop((ahora) => this.cuadro(ahora));
    // Lo de la escena se trae después, para no hacer esperar a quien entra.
    const carpeta = `${import.meta.env.BASE_URL}heroes/apertura_`;
    this.cargada = Promise.all([cargarModelo(`${carpeta}gente.glb`).then(({ animations }) => elenco.clips.push(...animations)), ...this.comensales.map(({ heroe, quien }) => heroe.aprender('alerta', `${carpeta}${quien.marca}.glb`)), this.comensales[1].heroe.aprender('detener', `${carpeta}ballestera.glb`)]);
    for (const s of ['golpe', 'quiebre', 'ventana', 'soplo', 'acero', 'botas', 'cuerda'] as const) this.musica.traer(s).catch(() => {}); // si falta un sonido, la escena sigue
  }
  /** Lo que se lee al poner el puntero sobre cada quien, antes o después de que entre la niebla. */
  private platicar(tras: boolean): void {
    const de = (o: { frases?: unknown; tras?: unknown }) => ((tras && o.tras) || o.frases) as Frase[];
    this.frases.hablantes = [...this.vecinos.flatMap((v) => { const h = v.hablante; return h ? { ...h, frases: de(v.dato as { frases: Frase[]; tras?: Frase[] }) } : []; }), { nombre: 'El gato', frases: de(datos.gato), pies: this.gato.position, alto: 0.25 }];
  }
  /** Deja todo como al entrar y arranca la escena de apertura. */
  async comenzar(): Promise<void> {
    await this.cargada; this.marcar(null); this.frases.mostrar(null); this.lienzo.style.cursor = this.lienzo.title = ''; this.platicar(false); this.apertura.empezar();
  }
  /** Al terminar la escena, la vista vuelve poco a poco a quien se está moviendo. */
  devolver(): void {
    this.platicar(true); this.vista.volar(this.camara.position.clone(), this.apertura.mira, true); this.vista.mira.copy(this.apertura.mira);
    this.vista.jugar(new THREE.Vector3(0.2, -1.4, 0.1), this.quieto.matches, TODO);
  }
  private async traerObra(): Promise<Obra> {
    const imagenes = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), draco = new DRACOLoader(), fotos = new Map<string, THREE.Texture>();
    const foto = async (nombre: string, archivo: string, color = false) => {
      const t = new THREE.Texture(await imagenes.loadAsync(`${CARPETA}${archivo}.webp`)); t.flipY = false; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      fotos.set(nombre, t);
    };
    const [gltf] = await Promise.all([new GLTFLoader().setDRACOLoader(draco).loadAsync(`${CARPETA}taberna.glb`), cargarPaisaje(fotos, true),
      ...FOTOS.flatMap((n) => [foto(n, `tinta/${n}`, true), foto(`${n}_relieve`, `tinta/${n}_relieve`), foto(`${n}_brillo`, `${n}_brillo`)]), foto('ventana', 'ventana', true), foto('sombras', 'taberna_sombras')]);
    const s = fotos.get('sombras')!; s.format = THREE.RedFormat; s.wrapS = s.wrapT = THREE.ClampToEdgeWrapping;
    draco.dispose();
    return { modelo: gltf.scene, fotos };
  }
  private async traerHeroe({ modelo, pintura, proporcion, marca }: Miembro): Promise<Heroe> {
    const [h, textura] = await Promise.all([Heroe.cargar(modelo, proporcion), new THREE.TextureLoader().loadAsync(pintura)]);
    textura.flipY = false; textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 8;
    entintar(h.modelo, textura, true); await h.aprender('sentado', `${import.meta.env.BASE_URL}heroes/sentado_${marca}.glb`);
    return h;
  }

  /** Pone el cuarto, sus luces, sus llamas y el gato. */
  private amueblar(obra: Obra): void {
    const mats = materiales(obra, reloj, true);
    mats.cera.emissiveIntensity = 0.45; this.cera = mats.cera; calmarPiso(mats.madera, obra.fotos.get('desgaste'));
    const traer = (nombre: string, padre: THREE.Object3D, m: THREE.Matrix4): Puntos => {
      const raiz = obra.modelo.getObjectByName(nombre)!;
      for (const o of [raiz, obra.modelo.getObjectByName(`${nombre}_ligero`)]) o?.traverse((malla) => {
        if (!(malla instanceof THREE.Mesh)) return;
        const material = (malla.material as THREE.Material).name.split('.')[0] as Material, x = new THREE.Mesh(preparar(malla.geometry, m, null), mats[material]);
        x.castShadow = !['ventana', 'brasa'].includes(material); x.receiveShadow = true; padre.add(x);
      });
      return JSON.parse(raiz.userData.puntos ?? '{}') as Puntos;
    };
    const encendida = { uSoplo: { value: new THREE.Vector4() }, uNiebla: { value: 0 } }; conNoche(mats.ventana, encendida);
    const cuarto = new THREE.Group(), puntos = traer('taberna', cuarto, new THREE.Matrix4()), en = (n: keyof Puntos) => (puntos[n] ?? []).map((v) => new THREE.Vector3(...v));
    this.gato = new THREE.Group(); traer('gato', this.gato, new THREE.Matrix4()); this.gato.position.set(datos.gato.x, 0.01, datos.gato.z); this.gato.rotation.y = (datos.gato.giro * Math.PI) / 180;
    const [fuego] = en('fuego'), velas = en('vela');
    this.lumbre.position.set(fuego.x, 1.0, fuego.z + 0.75); this.lumbre.target.position.set(fuego.x - 3.2, 0.2, 3);
    this.vaho = vaho([...en('vapor').map((p) => ({ p, n: 9, talla: 1 })), ...muebles.filter((m) => m.tipo === 'mesa').map((m) => ({ p: new THREE.Vector3(m.x, 0.84, m.z - 0.15), n: 3, talla: 0.42 }))]);
    // Las velas y los faroles cercanos alumbran como una sola luz: son pocas y se quedan todas encendidas.
    const juntas: { p: THREE.Vector3; n: number }[] = [];
    for (const [lista, n] of [[en('farol'), 2.4], [velas, 1]] as const) for (const v of lista) {
      const j = juntas.find((g) => g.p.distanceTo(v) < 2.5);
      if (j) { j.p.lerp(v, n / (j.n + n)); j.n += n; } else juntas.push({ p: v.clone(), n });
    }
    const de = (en: THREE.Vector3, color: string, fuerza: number, alcance: number): Lampara => ({ en, color, fuerza, alcance, tiembla: true });
    const lamparas = [de(fuego.clone().add(new THREE.Vector3(0, 0.55, 0.95)), '#ff8a48', 15, 7), ...juntas.map(({ p, n }) => de(p.setY(p.y + 0.4), '#ffae68', 6 + 2.6 * n, 5 + 0.5 * n)), ...datos.luces.map(({ x, y, z, color, fuerza, alcance }) => ({ en: new THREE.Vector3(x, y, z), color, fuerza, alcance }))];
    this.luces = new Luces(lamparas, lamparas.length); this.luces.foco.intensity = 60;
    if (import.meta.env.DEV) console.info(`${lamparas.length} luces`);
    const hoguera = fogata(fuego.clone().setZ(fuego.z + 0.12), 0.52, 0.8, reloj), tibia = lamparas.findIndex((l) => l.color === datos.luces[0].color); this.trapo = trapo();
    this.animo = new Animo({
      sol: this.sol, lumbre: this.lumbre, foco: this.luces.foco, escena: this.escena, render: this.render, velas: lamparas.slice(1, 1 + juntas.length), tibias: [lamparas[0], lamparas[tibia]], mechas: velas,
      llama: ((hoguera.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uFuerza as THREE.IUniform<number>, desde: VENTANA, cuarto: new THREE.Vector2(datos.cuarto.ancho, datos.cuarto.fondo), reloj,
    });
    encendida.uSoplo = this.animo.soplo; encendida.uNiebla = this.animo.niebla;
    this.escena.add(cuarto, this.gato, this.vaho, this.trapo, this.luces.grupo, this.animo.grupo, this.lago(), llamas(velas, this.animo.soplo), hoguera);
  }

  /** El lago de noche alrededor de la barcaza, con ondas por escalones y el reflejo de sus luces. */
  private lago(): THREE.Mesh {
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: reloj, uNiebla: this.animo.niebla, uSoplo: this.animo.soplo, uNoche: { value: NOCHE }, uCasco: { value: new THREE.Vector2(datos.cuarto.ancho / 2 + 0.8, datos.cuarto.fondo / 2 + 0.8) } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uT; uniform float uNiebla; uniform vec4 uSoplo; uniform vec3 uNoche; uniform vec2 uCasco;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
        void main(){
          vec2 p = vP.xz, q = abs(p) - uCasco; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
          float n = r(p * vec2(.55, 1.5) + vec2(uT * .16, uT * .05)) * .6 + r(p * vec2(1.3, 3.6) - vec2(uT * .22, 0.)) * .4;
          vec3 c = mix(vec3(.006, .030, .046), vec3(.012, .072, .092), smoothstep(.44, .47, n)); c = mix(c, vec3(.030, .170, .190), smoothstep(.66, .685, n));
          float onda = abs(fract(d * .9 - uT * .14 + r(p * .8) * .5) - .5); c = mix(c, vec3(.060, .300, .320), step(onda, .045) * smoothstep(3.4, .4, d) * step(.35, r(p * 1.7 + uT * .1)));
          c = mix(c, vec3(.50, .24, .08), smoothstep(2.6, .4, d) * smoothstep(.70, .73, r(vec2(dot(p, vec2(.81, -.58)) * .9, dot(p, vec2(.58, .81)) * 7. - uT * .35))) * .75 * (1. - .85 * smoothstep(2., 16., uSoplo.z))); // lo tibio que se escapa del cuarto
          c *= mix(.45, 1., smoothstep(0., .8, d));
          c = mix(c, uNoche * .55, smoothstep(12., 46., length(p)));
          float nube = r(p * .16 + vec2(uT * .05, -uT * .03)) * .6 + r(p * .46 - vec2(uT * .09, 0.)) * .4, cubre = length(p * vec2(.86, 1.1)) + nube * 9. - mix(64., 13.5, smoothstep(0., .95, uNiebla)) - 3.;
          if (uNiebla > .01) c = mix(c, nube > .56 ? vec3(.060, .195, .215) : nube > .40 ? vec3(.040, .145, .170) : vec3(.026, .100, .126), .5 * smoothstep(0., .5, cubre) + .45 * smoothstep(1.6, 2., cubre)); // la niebla se cierra alrededor de la barcaza
          gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), m); g.position.y = AGUA; return g;
  }
  private hacerCuadricula(): THREE.LineSegments {
    const pos: number[] = [];
    for (const c of libres.values()) {
      const [x, z] = centro(c), v = Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + Math.PI / 6; return [x + Math.cos(a) * RADIO * 0.95, 0.03, z + Math.sin(a) * RADIO * 0.95]; });
      v.forEach((p, i) => pos.push(...p, ...v[(i + 1) % 6]));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.5, depthWrite: false })); l.visible = false; l.renderOrder = 1; return l;
  }
  private verCeldas = false;
  verCuadricula(si: boolean): void { this.verCeldas = si; }

  /** Deja listo a alguien para moverlo y, si se pide, lleva la vista con él. */
  elegir(i: number, acercar = true): void {
    this.elegido = i; if (acercar) { this.vista.acercarse(JUEGO); this.vista.jugar(this.comensales[i].pies); }
    this.alElegir(i);
  }
  /** Vuelve a mostrar el cuarto completo. */
  verTodo(): void { this.vista.acercarse(TODO); this.vista.jugar(new THREE.Vector3(0.2, -1.4, 0.1)); }

  private libre(c: Celda): boolean { return libres.has(clave(c)) && !this.comensales.some((o, j) => j !== this.elegido && o.celda && clave(o.celda) === clave(c)); }
  /** Por dónde iría quien está elegido hasta esa casilla. */
  private rutaA(c: Celda): Celda[] | null {
    const yo = this.comensales[this.elegido]; if (!this.libre(c)) return null;
    if (yo.celda) return camino(yo.celda, c, (v) => this.libre(v));
    const sale = cercana(yo.sitio.x, yo.sitio.z, new Set(this.comensales.flatMap((o) => (o.celda ? [clave(o.celda)] : [])))), r = camino(sale, c, (v) => this.libre(v));
    return r && [sale, ...r];
  }
  private rutaAlAsiento(): Celda[] | null {
    const yo = this.comensales[this.elegido]; if (!yo.celda) return null;
    const c = cercana(yo.sitio.x, yo.sitio.z, new Set(this.comensales.flatMap((o) => (o !== yo && o.celda ? [clave(o.celda)] : [])))); return camino(yo.celda, c, (v) => this.libre(v));
  }
  /** Lleva a quien está elegido a la puerta, y luego sale el grupo. */
  salir(): void {
    const yo = this.comensales[this.elegido], r = this.rutaA(datos.puerta.celda);
    if (yo.camina) return;
    this.vista.acercarse(JUEGO); this.vista.jugar(yo.pies);
    if (r?.length) { this.marcar(r); this.alCaminar(); yo.ir(r, false, () => this.alSalir()); } else this.alSalir();
  }

  private escuchar(): void {
    const { lienzo } = this, rayo = new THREE.Raycaster(), punto = new THREE.Vector2(), toca = new THREE.Vector3();
    let abajo: [number, number] | null = null, espera = false;
    const apuntar = (e: PointerEvent) => { const r = lienzo.getBoundingClientRect(); punto.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayo.setFromCamera(punto, this.camara); };
    const celda = (): Celda | null => (rayo.ray.intersectPlane(this.suelo, toca) ? celdaEn(toca.x, toca.z) : null);
    /** Qué héroe está bajo el puntero, o -1. */
    const heroe = (): number => this.comensales.map((c, i) => [rayo.ray.distanceSqToSegment(c.pies, c.pies.clone().setY(c.celda ? 1.8 : 1.4)), i]).filter(([d]) => d < 0.12).sort((a, b) => a[0] - b[0])[0]?.[1] ?? -1;
    const asiento = (): boolean => { const yo = this.comensales[this.elegido]; return !!yo.celda && Math.hypot(toca.x - yo.sitio.x, toca.z - yo.sitio.z) < 0.6; };
    lienzo.addEventListener('pointerdown', (e) => { abajo = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; });
    lienzo.addEventListener('pointercancel', () => { abajo = null; });
    lienzo.addEventListener('pointermove', (e) => {
      if (espera || e.buttons || e.pointerType === 'touch') return;
      espera = true; requestAnimationFrame(() => {
        espera = false; if (!this.comensales.length) return; apuntar(e);
        const h = heroe(), n = h < 0 ? this.frases.buscar(rayo.ray) : null, puerta = h < 0 && !n && rayo.ray.intersectsBox(this.puerta), c = celda();
        this.frases.mostrar(n); this.lienzo.title = h >= 0 ? this.comensales[h].quien.nombre : puerta ? 'Salir al muelle' : '';
        if (this.comensales[this.elegido].camina) return;
        const r = h < 0 && !n && !puerta && c ? (asiento() ? this.rutaAlAsiento() : this.rutaA(c)) : null;
        this.marcar(r); lienzo.style.cursor = h >= 0 || puerta || r?.length ? 'pointer' : n ? 'help' : '';
      });
    });
    const limpiar = () => {
      lienzo.style.cursor = lienzo.title = '';
      this.frases.mostrar(null);
      if (!this.comensales[this.elegido]?.camina) this.marcar(null);
    };
    lienzo.addEventListener('pointerleave', limpiar);
    this.vista.alMapa(limpiar);
    lienzo.addEventListener('pointerup', (e) => {
      if (!abajo || !this.comensales.length || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
      apuntar(e); const h = heroe(), yo = this.comensales[this.elegido]; if (h >= 0) { this.elegir(h, !this.vista.enMapa); return; }
      const n = this.frases.buscar(rayo.ray); if (n) { this.frases.mostrar(n, e.pointerType === 'touch'); return; }
      this.frases.mostrar(null); if (yo.camina) return;
      if (rayo.ray.intersectsBox(this.puerta)) { this.salir(); return; }
      const c = celda(), sienta = asiento(), r = sienta ? this.rutaAlAsiento() : c && this.rutaA(c); if (!r || (!r.length && !sienta)) return;
      if (!this.vista.enMapa) { this.vista.acercarse(JUEGO); this.vista.jugar(yo.pies); }
      this.alCaminar(); this.marcar(r); yo.ir(r, sienta, () => this.marcar(null));
    });
    // Con el teclado se recorre a la gente para leer lo que dice.
    lienzo.addEventListener('keydown', (e) => { const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key] as 1 | -1 | undefined; if (paso) { e.preventDefault(); this.frases.pasar(paso); } else if (e.key === 'Escape') this.frases.mostrar(null); });
    lienzo.addEventListener('blur', () => this.frases.mostrar(null));
  }
  private marcar(ruta: Celda[] | null): void {
    const m = new THREE.Matrix4(), n = Math.min(ruta?.length ?? 0, 40);
    for (let i = 0; i < n; i++) { const [x, z] = centro(ruta![i]), k = i === n - 1 ? 1.12 : 0.42; this.marcas.setMatrixAt(i, m.makeScale(k, 1, k).setPosition(x, 0.035, z)); }
    this.marcas.count = n; this.marcas.instanceMatrix.needsUpdate = true;
  }

  private cuadro(ahora: number): void {
    const dt = this.pausa ? 0 : Math.min(0.1, Math.max(0, ahora - this.previo) / 1000), animado = !this.quieto.matches, { camara } = this; this.previo = ahora;
    if (animado) reloj.value += dt;
    for (const c of this.comensales) c.actualizar(dt, animado);
    const pies = this.comensales.map((c) => c.pies);
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
    if (animado) for (const v of this.vecinos) v.actualizar(dt, this.frustum, camara.position, pies);
    if (++this.sombras >= (animado ? 3 : 30)) { this.sombras = 0; this.render.shadowMap.needsUpdate = true; }
    const respira = Math.sin(reloj.value * 1.7) * 0.025; this.gato.scale.set(1 + respira * 0.4, 1 + respira, 1 + respira * 0.4);
    const yo = this.comensales[this.elegido]; this.aro.visible = !!yo.celda || yo.camina; this.aro.position.copy(yo.pies).setY(0.036);
    const escena = this.apertura.activa; if (escena) this.apertura.actualizar(dt); else this.vista.actualizar(dt, 3); camara.updateMatrixWorld();
    const mapa = this.vista.pesoMapa;
    this.marcasMapa.mostrar(!escena && mapa > 0.7);
    this.acabado.uniforms.uMapa.value = mapa;
    this.acabado.uniforms.uAlta.value = mapa;
    if (escena) { this.aro.visible = false; this.cuadricula.visible = false; } else this.cuadricula.visible = this.verCeldas;
    const t = animado ? reloj.value : 0; this.luces.actualizar(dt, this.vista.mira, yo.pies, t); this.lumbre.intensity = FUEGO * (1 + 0.06 * Math.sin(t * 9) + 0.05 * Math.sin(t * 21 + 2));
    this.comensales.forEach((c, i) => c.heroe.lugar(ACERO[c.quien.marca], this.animo.aceros[i].en)); this.animo.actualizar(dt, camara); this.cera.emissiveIntensity = 0.45 * (1 - this.animo.frio);
    this.frases.actualizar(dt, camara);
    this.acabado.uniforms.uPeligro.value = this.animo.frio;
    this.render.info.reset(); this.acabado.uniforms.tFondo.value = this.compositor.readBuffer.depthTexture;
    (this.vaho.material as THREE.ShaderMaterial).uniforms.uAlto.value = (this.lienzo.clientHeight * this.densidad) / (2 * Math.tan((camara.fov * Math.PI) / 360));
    this.compositor.render();
    this.captura.tomar(this.lienzo, this.vista);
    this.cuidarRitmo(dt);
  }

  /** Si el equipo no alcanza 40 cuadros por segundo, baja la resolución por pasos, y con ella la finura de las sombras. */
  private cuidarRitmo(dt: number): void {
    if (dt >= 0.1 || document.hidden) return;
    this.suma += dt; if (++this.cuadros < 90) return;
    const lento = this.suma / this.cuadros > 0.025; this.suma = this.cuadros = 0; this.lentos = lento ? this.lentos + 1 : 0;
    if (this.lentos < 2 || this.densidad <= 0.7) return;
    this.lentos = 0; this.densidad = this.densidad > 1 ? 1 : 0.7;
    this.sol.shadow.mapSize.set(1024, 1024); this.sol.shadow.map?.dispose(); this.sol.shadow.map = null; this.lumbre.castShadow = false; this.ajustar();
  }
  private ajustar(): void {
    const { clientWidth: w, clientHeight: h } = this.lienzo, { densidad } = this; if (!w || !h) return;
    this.render.setPixelRatio(densidad); this.render.setSize(w, h, false); this.compositor.setPixelRatio(densidad); this.compositor.setSize(w, h);
    this.acabado.uniforms.uPaso.value.set(1 / (w * densidad), 1 / (h * densidad)); this.acabado.uniforms.uGrueso.value = Math.max(1, (h * densidad) / 1000);
    this.camara.aspect = w / h; this.camara.updateProjectionMatrix();
  }
  get medidas(): { triangulos: number; llamadas: number } { return { triangulos: this.render.info.render.triangles, llamadas: this.render.info.render.calls }; }
}

/** Las ventanas que vienen teñidas de azul dan a la noche; las demás son faroles encendidos. */
function conNoche(m: THREE.MeshStandardMaterial, u: { uSoplo: THREE.IUniform; uNiebla: THREE.IUniform }): void {
  const antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s: Shader, r) => {
    antes(s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPiso;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSoplo; uniform float uNiebla; varying vec2 vPiso;').replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      if (vColor.b > vColor.r * 2.) { // niebla por franjas, más clara junto al lago
        float franja = vEmissiveMapUv.y + .05 * sin(vEmissiveMapUv.x * 7. + 1.) + .03 * sin(vEmissiveMapUv.x * 17.);
        totalEmissiveRadiance = franja < .30 ? vec3(.10, .40, .42) : franja < .46 ? vec3(.055, .27, .31) : franja < .70 ? vec3(.022, .135, .18) : vec3(.010, .066, .105);
        totalEmissiveRadiance *= 1. + 1.1 * uNiebla;
      } else totalEmissiveRadiance *= smoothstep(-.9, 0., distance(vPiso, uSoplo.xy) - uSoplo.z);`);
  };
  m.customProgramCacheKey = () => `${clave()}|noche`;
}

/** La veta del piso se junta en manchas: es lo más grande del cuarto y no debe competir con la gente. */
function calmarPiso(m: THREE.MeshStandardMaterial, desgaste?: THREE.Texture): void {
  const antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s: Shader, r) => {
    antes(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `if (vLugar.y < .03 && vCielo.y > .9 && vLugar.y > -.2) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.167, 0.091, 0.065), .62) * vec3(.86, .92, 1.02);
      #include <color_fragment>`);
    if (!desgaste) return;
    s.uniforms.uDesgaste = { value: desgaste };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDesgaste;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 uso = texture2D(uDesgaste, vLugar.xz / vec2(${datos.cuarto.ancho.toFixed(2)}, ${datos.cuarto.fondo.toFixed(2)}) + .5).rgb;
        float horizontal = smoothstep(.8,.97, vCielo.y);
        float suela = uso.r * horizontal * (1. - smoothstep(.02,.05,abs(vLugar.y)));
        float tabla = horizontal * step(.72,vLugar.y) * step(vLugar.y,1.13);
        float bebida = smoothstep(.25,.58,uso.b) * tabla;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.19,.37,.51) + vec3(.003,.007,.015), suela);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.235,.082), .34 * uso.g * tabla);`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `#include <metalnessmap_fragment>
        // El borde húmedo recoge un reflejo breve de las velas en el lado que mira la cámara.
        float brillo = smoothstep(.03,.18,dFdy(uso.b)) * (1. - smoothstep(.35,.80,uso.b)) * tabla;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.22,.065,.04) + vec3(.04,.006,.002), bebida);
        totalEmissiveRadiance += vec3(.38,.16,.037) * brillo * smoothstep(.18,.32,uso.b);
        roughnessFactor = mix(roughnessFactor, .12, max(suela, bebida));`);
  };
  m.customProgramCacheKey = () => `${clave()}|piso${desgaste ? '|desgaste' : ''}`;
}

/** Una llamita por vela, todas en una sola malla. */
function llamas(en: THREE.Vector3[], soplo: THREE.IUniform<THREE.Vector4>): THREE.InstancedMesh {
  const g = new THREE.LatheGeometry([[0.001, -0.012], [0.017, 0.004], [0.021, 0.022], [0.014, 0.052], [0.001, 0.098]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: reloj, uSoplo: soplo },
    vertexShader: 'uniform vec4 uSoplo; uniform float uT; varying float vY; void main(){ vec3 p = position; vec3 b = instanceMatrix[3].xyz; float k = max(p.y, 0.) * 9.; float a = b.x * 7. + b.z * 5.; p.xz += vec2(sin(uT * 7. + a), cos(uT * 5.3 + a)) * .010 * k * k; p.y *= 1. + .14 * sin(uT * 11. + a); float queda = distance(b.xz, uSoplo.xy) - uSoplo.z; p.xz += normalize(b.xz - uSoplo.xy) * .05 * smoothstep(1.6, .1, queda) * step(-.1, uSoplo.z) * max(p.y, 0.) * 9.; p *= smoothstep(-.35, 0., queda); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }',
    fragmentShader: 'varying float vY; void main(){ vec3 c = vY < .026 ? vec3(1.12, .72, .20) : vY < .058 ? vec3(1.12, .40, .035) : vec3(.95, .17, .01); gl_FragColor = vec4(c, 1.); }',
  });
  const i = new THREE.InstancedMesh(g, m, en.length), t = new THREE.Matrix4(); en.forEach((p, j) => i.setMatrixAt(j, t.makeScale(1.9, 1.7, 1.9).setPosition(p))); i.frustumCulled = false; return i;
}

/** El trapo que le echa Mencía a su acero. */
function trapo(): THREE.Mesh {
  const g = new THREE.SphereGeometry(0.17, 22, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), cae = 1 - (y + 0.03) / 0.2, k = 1 + 0.16 * cae * Math.cos(a * 5 + 0.7) + 0.09 * cae * Math.cos(a * 8); p.setXYZ(i, x * k, y * (0.92 + 0.1 * Math.cos(a * 3)), z * k); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#a89878', roughness: 1, side: THREE.DoubleSide })); m.position.set(-7.8, 1.04, -0.42); m.visible = false; m.castShadow = true; return m;
}

/** El vapor del caldero y de los platos servidos. */
function vaho(de: { p: THREE.Vector3; n: number; talla: number }[]): THREE.Points {
  const pos: number[] = [], dato: number[] = [];
  for (const { p, n, talla } of de) for (let i = 0; i < n; i++) { pos.push(p.x, p.y, p.z); dato.push(i / n + ((p.x * 3.7) % 1), (i * 0.618 + p.z) % 1, talla); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: reloj, uAlto: { value: 900 } },
    vertexShader: 'attribute vec3 dato; uniform float uT, uAlto; varying float vA, vG; void main(){ float t = fract(dato.x + uT * .15), k = dato.z; vG = dato.y * 6.28; vec3 p = position + vec3(sin(t * 6. + vG) * .10, t * 1.25, cos(t * 5. + vG) * .07) * k; vA = .24 * smoothstep(0., .15, t) * (1. - t); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = (.22 + t * .75) * k * uAlto / -v.z; }',
    fragmentShader: `varying float vA, vG; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
      void main(){ vec2 u = gl_PointCoord - .5; u.x += .10 * sin(u.y * 9. + vG); float a = smoothstep(.34, .40, smoothstep(.5, .05, length(u * vec2(2.1, 1.))) * (.30 + .95 * r(u * vec2(9., 4.) + vG * 3.))); gl_FragColor = vec4(.40, .52, .55, a * vA); }`,
  });
  const v = new THREE.Points(g, m); v.frustumCulled = false; v.renderOrder = 3; return v;
}
