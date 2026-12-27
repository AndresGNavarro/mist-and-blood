import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import datos from '../datos/escenarios/junquera.json';
import { base, libre, MODELADAS, ocupa, piezas, SOBRE_AGUA, TECHO } from '../reglas/escenario.ts';
import { FORMACION } from '../reglas/encuentro.ts';
import { ANCHO, camino, celdaEn, centro, clave, RADIO, type Celda } from '../reglas/hexagonos.ts';
import { ACERO } from './animo.ts';
import { agua, calado, cascada, detallar, lluvia, reflejos, tiempo, vapores, vegetacion } from './ambiente.ts';
import { armarGolpe, Sacudida, type Golpe } from './ataques.ts';
import { Belforte } from './belforte.ts';
import { CLARO, NOCHE, pintarCielo } from './cielo.ts';
import { Efectos, fogata } from './efectos.ts';
import { Encuentro } from './encuentro.ts';
import { Recorrido } from './recorrido.ts';
import { campanaDePueblo } from './campanario.ts';
import { cargarObra, levantar, materiales, type Obra } from './edificios.ts';
import { Frases } from './frases.ts';
import { Gente } from './gente.ts';
import type { Figura, Miembro } from './grupo.ts';
import { Heroe } from './heroe.ts';
import { Luces, type Lampara } from './luces.ts';
import { Niebla } from './niebla.ts';
import { construir, cuelga, muelle, puente } from './piezas.ts';
import { acabadoTinta } from './pintura.ts';
import { estandarte } from './estandarte.ts';
import { Tormenta } from './tormenta.ts';
import { limitar, mezcla, ruido, suave } from './ruido.ts';
import { guijarros, suelo } from './suelo.ts';
import { Taller, type Material } from './taller.ts';
import { altura, muelles, piso } from './terreno.ts';
import { abrirHuecos, dibujarConTinta, entintar } from './tinta.ts';
import { Vista } from './vista.ts';

export type Lugar = (typeof datos.lugares)[number];

dibujarConTinta();
// Un solo píxel roto o altísimo se vuelve una mancha blanca al pasar por el resplandor: se limita al salir de cada material.
THREE.ShaderChunk.opaque_fragment = `outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));\n${THREE.ShaderChunk.opaque_fragment}`;

const PASO = 1; // segundos por casilla
const MAX_RUTA = 60;

/** Quita lo recto y nuevo a los objetos sueltos: los tuerce un poco y los oscurece junto al suelo. */
function envejecer(g: THREE.BufferGeometry, m: Material): void {
  const p = g.getAttribute('position'), c = g.getAttribute('color'), chueco = ['madera', 'piedra', 'hierro'].includes(m);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sombra = mezcla(0.5, 1, suave(-0.15, 1.3, y - altura(x, z)));
    c.setXYZ(i, c.getX(i) * sombra, c.getY(i) * sombra, c.getZ(i) * sombra);
    if (chueco) p.setXYZ(i, x + (ruido(x * 0.7, y * 0.7, z * 0.7) - 0.5) * 0.14, y + (ruido(x * 0.6 + 9, y * 0.6, z * 0.6) - 0.5) * 0.12, z + (ruido(x * 0.7, y * 0.7 + 20, z * 0.7) - 0.5) * 0.14);
  }
}

/** La Junquera: el pueblo, la vista y el grupo que lo recorre. */
export class Pueblo {
  private render: THREE.WebGLRenderer;
  private sol = new THREE.DirectionalLight('#7fc4d8', 1.5);
  private contraluz = new THREE.DirectionalLight('#5a6cff', 0.25);
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(38, 1, 0.3, 900);
  readonly vista: Vista;
  private frases: Frases;
  private compositor: EffectComposer;
  private acabado = acabadoTinta(this.camara);
  private luces: Luces;
  private efectos = new Efectos();
  private golpes = new Map<number, Golpe>();
  private sacudida = new Sacudida();
  private rueda = new THREE.Group();
  private campana = new THREE.Group();
  private ciudad = new Belforte(tiempo);
  private tormenta!: Tormenta;
  private estandarte = estandarte(tiempo);
  private suelo: THREE.Mesh;
  private matas: THREE.InstancedMesh[];
  private pisables = new THREE.Group();
  private bultos = new THREE.Group(); // cajas invisibles: tapan el suelo que está detrás de cada edificio
  private lluvia = lluvia();
  private humo!: THREE.Points;
  private figuras: THREE.Group[] = [];
  private heroes = new Map<number, Heroe>(); // por su lugar en la fila
  private gente: Gente;
  readonly niebla: Niebla;
  readonly encuentro: Encuentro;
  readonly recorrido: Recorrido;
  private aceros: string[] = []; // el hueso que lleva el acero de cada quien
  private quien = -1; // a quién acompaña la vista; -1 es a nadie
  private fijos: THREE.Object3D[] = []; // lo que puede tapar la vista de cerca
  private sombras = 0;
  private hueco = 0; // cuánto se abren los techos sobre el grupo
  private rastro: Celda[] = [];
  private origen: Celda[] = [];
  private ruta: Celda[] = [];
  private avance = 0;
  private libres = new Map<string, Celda>();
  private cuadricula!: THREE.LineSegments;
  private marcas: THREE.InstancedMesh;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  private previo = 0;
  private lentos = 0;
  private cuadros = 0;
  private suma = 0;
  private densidad = Math.min(Math.max(devicePixelRatio, 1.5), 2);
  private listo: Promise<void>;
  /** Señales que flotan sobre cada personaje cuando se ve desde el aire, en el orden de la fila. */
  senales: HTMLElement[] = [];
  /** Avisa cuando el grupo echa a andar. */
  alCaminar: () => void = () => {};
  /** Avisa cada vez que quien va adelante llega a otra casilla. */
  alPisar: (c: Celda) => void = () => {};
  /** Avisa cuando se hace clic en la taberna. */
  alEntrar: () => void = () => {};

  /** Trae los edificios y arma la escena. En `capa` se abren las ventanitas de la gente. */
  static async crear(lienzo: HTMLCanvasElement, figuras: Figura[], capa: HTMLElement): Promise<Pueblo> {
    const pueblo = new Pueblo(lienzo, figuras, capa, await cargarObra());
    await pueblo.listo;
    return pueblo;
  }
  private constructor(private lienzo: HTMLCanvasElement, figuras: Figura[], capa: HTMLElement, obra: Obra) {
    this.frases = new Frases(capa);
    this.render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    this.render.toneMapping = THREE.NeutralToneMapping; // respeta los colores planos
    this.render.toneMappingExposure = 1.35;
    this.render.info.autoReset = false; // para medir el cuadro completo, no solo la última pasada
    this.render.shadowMap.enabled = true;
    this.render.shadowMap.type = THREE.PCFShadowMap;
    this.render.shadowMap.autoUpdate = false; // las casas no se mueven; se actualiza cuando camina el grupo

    const { fondo, ambiente } = pintarCielo(this.render, true);
    this.escena.background = fondo; this.escena.environment = ambiente; this.escena.environmentIntensity = 0.22;
    this.escena.fog = new THREE.FogExp2(NOCHE, 0.006);
    const sol = this.sol;
    sol.position.set(-43, 46, 21); sol.target.position.set(-9, 0, -11); // alumbra las fachadas que se ven desde la loma
    const contraluz = this.contraluz; contraluz.position.copy(CLARO).multiplyScalar(60);
    sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06; sol.shadow.radius = 1; // orilla dura: difusa se llena de puntos al pasar por los escalones
    Object.assign(sol.shadow.camera, { left: -50, right: 50, top: 46, bottom: -46, near: 5, far: 160 });
    this.escena.add(sol, sol.target, contraluz);

    const t = new Taller(), mats = materiales(obra, tiempo), { fijos, rueda, salidas } = levantar(obra, piezas, mats);
    this.suelo = suelo(obra, [...salidas.velas, ...salidas.fuego, ...salidas.puertas, ...salidas.faroles, ...piezas.filter((p) => p.tipo === 'guirnalda').flatMap((p) => cuelga(p, 2.6))]);
    construir(t, piezas); guijarros(t); puente(t, datos.puente); for (const m of muelles) muelle(t, m);
    this.matas = vegetacion(obra.fotos.get('clima'));
    this.fijos = [...fijos, ...t.terminar(mats, envejecer)];
    const lago = agua(salidas.rueda, ambiente, obra.fotos), reflejo = reflejos(salidas.reflejos);
    this.escena.add(this.suelo, ...this.fijos, lago, ...this.matas, cascada(salidas.caida), reflejo, ...piezas.filter((p) => SOBRE_AGUA.includes(p.tipo)).map(calado), this.rueda, this.campana);
    this.gente = new Gente(obra, mats); this.escena.add(this.gente.grupo);
    this.rueda.add(...rueda); this.rueda.position.copy(salidas.rueda);
    this.humo = vapores(salidas.humo, salidas.caida, salidas.vapor); this.escena.add(this.humo, this.lluvia);
    const lejos = this.ciudad.grupo; lejos.position.set(177, -0.6, -331); /* a unos 420 m de la loma, en la misma dirección */ lejos.rotation.y = -0.45; lejos.scale.setScalar(1.42); this.tormenta = new Tormenta(this.render, tiempo, Math.atan2(118, 246), this.ciudad.rayo); this.escena.add(lejos, this.tormenta.malla, this.estandarte);

    const lampara = (color: string, fuerza: number, alcance: number) => (en: THREE.Vector3): Lampara => ({ en, color, fuerza, alcance, tiembla: true });
    const lamparas: Lampara[] = [...salidas.velas.map(lampara('#ff8a3c', 10, 7.5)), ...salidas.fuego.map(lampara('#ff6a2a', 18, 9)), ...salidas.puertas.map(lampara('#ff8a3c', 10, 10)), ...salidas.faroles.map(lampara('#ff9a4a', 20, 10)),
      ...datos.luces.map(({ x, y, z, color, fuerza, alcance }) => ({ en: new THREE.Vector3(x, altura(x, z) + y, z), color, fuerza, alcance }))];
    this.luces = new Luces(lamparas);
    const fogatas = salidas.fuego.map((en) => fogata(en, 0.36, 0.62, tiempo));
    this.niebla = new Niebla({
      escena: this.escena, sol, foco: this.luces.foco, lamparas, ventana: mats.ventana,
      ausentes: [this.campana, this.gente.grupo, reflejo], reloj: tiempo, cuantos: figuras.length, fogatas,
      superficies: { suelo: this.suelo, agua: lago, matas: this.matas, obra: mats },
    });
    this.escena.add(this.niebla.grupo, this.luces.grupo, this.efectos.grupo, ...fogatas);

    this.campana.add(...campanaDePueblo(mats)); this.campana.position.copy(salidas.campana); this.campana.rotation.y = salidas.giroCampana;
    for (const d of [{ w: datos.puente.ancho, l: datos.puente.largo, x: datos.puente.x, z: datos.puente.z, g: 0, y: 0.75 }, ...muelles.map((m) => ({ w: m.largo, l: m.ancho, x: m.x, z: m.z, g: (m.giro * Math.PI) / 180, y: 0.12 }))]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(d.w, 0.05, d.l)); m.position.set(d.x, d.y, d.z); m.rotation.y = d.g; m.updateMatrixWorld(); this.pisables.add(m);
    }

    for (const p of piezas) if (p.largo && MODELADAS.includes(p.tipo) || p.tipo === 'puesto') {
      const [w, h, d] = p.largo ? [p.largo + 0.6, Math.max(5, (TECHO[p.tipo] ?? 0) - 1.5), p.ancho! + 0.6] : [3, 2.5, 2.1], m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(p.x, base(p) + h / 2 - 0.3, p.z); m.rotation.y = ((p.giro ?? 0) * Math.PI) / 180; m.updateMatrixWorld(); m.name = p.tipo; this.bultos.add(m);
    }

    for (let y = -30; y <= 16; y++) for (let x = -24; x <= 16; x++) if (libre({ x, y })) this.libres.set(clave({ x, y }), { x, y });
    this.cuadricula = this.hacerCuadricula(); this.escena.add(this.cuadricula);
    const anillo = new THREE.RingGeometry(RADIO * 0.72, RADIO * 0.86, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
    this.marcas = new THREE.InstancedMesh(anillo, new THREE.MeshBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), MAX_RUTA);
    this.marcas.count = 0; this.marcas.frustumCulled = false; this.escena.add(this.marcas);
    this.formar(figuras);
    this.recorrido = new Recorrido(this.camara, this.quieto);
    this.encuentro = new Encuentro({ camara: this.camara, escena: this.escena, efectos: this.efectos, figuras: this.figuras, heroes: this.heroes, libres: this.libres, quieto: this.quieto, cuadricula: (c) => this.hacerCuadricula(c), compilar: () => this.compilar(), asentar: (p) => this.asentar(p) });
    this.aceros = figuras.map((f) => ACERO[(f as Miembro).marca]);

    const casas = piezas.filter((p) => p.largo && MODELADAS.includes(p.tipo));
    this.vista = new Vista(this.camara, lienzo, datos.limites, this.quieto, (x, z) => Math.max(...casas.map((p) => (ocupa(p, x, z, 1.5) ? base(p) + (TECHO[p.tipo] ?? 6.8) : -Infinity))));
    this.compositor = new EffectComposer(this.render, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }));
    this.compositor.addPass(new RenderPass(this.escena, this.camara));
    this.compositor.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 1));
    this.compositor.addPass(new OutputPass()); this.compositor.addPass(this.acabado);

    new ResizeObserver(() => this.ajustar()).observe(lienzo);
    this.escuchar();
    this.ajustar();
    this.ir(datos.lugares[0], true);
    this.render.shadowMap.needsUpdate = true;
    // Prepara los materiales sin congelar la página y luego empieza a dibujar.
    this.listo = this.preparar(figuras);
  }
  private async preparar(figuras: Figura[]): Promise<void> {
    await Promise.all([location.hash === '#niebla' ? this.niebla.preparar() : null,
      ...figuras.map((f, i) => (f.modelo ? this.vestir(i, f) : null)), this.gente.cargar().catch((error) => console.error('No se pudo cargar a la gente del pueblo', error))]);
    this.efectos.calentar(); this.frases.hablantes = this.gente.hablantes;
    await this.compilar();
    this.render.shadowMap.needsUpdate = true;
    this.render.setAnimationLoop((ahora) => this.cuadro(ahora));
  }
  private async compilar(): Promise<void> {
    this.render.setRenderTarget(this.compositor.readBuffer);
    const compila = this.render.compileAsync(this.escena, this.camara);
    this.render.setRenderTarget(null);
    await compila;
  }
  /** Cambia el retrato por el personaje modelado. Si el archivo no carga, se queda el retrato. */
  private async vestir(i: number, { modelo: archivo = '', pintura, proporcion, ataque }: Figura): Promise<void> {
    try {
      const [h, textura] = await Promise.all([Heroe.cargar(archivo, proporcion), pintura ? new THREE.TextureLoader().loadAsync(pintura) : undefined]);
      if (textura) { textura.flipY = false; textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 8; }
      entintar(h.modelo, textura);
      if (ataque) { const g = armarGolpe(h, this.efectos, ataque); this.golpes.set(i, g); this.escena.add(g.grupo); }
      this.figuras[i].clear().add(h.modelo); this.heroes.set(i, h);
      h.mirar(-0.55 + [0, 0.3, -0.25, 0.2][i % 4], true);
    } catch (error) { console.error(`No se pudo cargar ${archivo}`, error); }
  }

  /** Lleva la vista a un lugar del pueblo. */
  ir(lugar: Lugar, directo = this.quieto.matches): void {
    const mira = new THREE.Vector3(...(lugar.mira as [number, number, number])), desde = new THREE.Vector3(...(lugar.desde as [number, number, number]));
    desde.sub(mira).multiplyScalar(Math.max(1, 1.45 / Math.max(this.camara.aspect, 0.7))).clampLength(0, 60).add(mira); // en pantallas angostas se aleja
    this.quien = -1; this.alumbrar(false); this.vista.volar(desde, mira, directo);
  }
  /** Pone al grupo en la loma, de espaldas, mirando hacia la capital. */
  portada(): void {
    this.recorrido.parar(); this.quien = -1; this.vista.posar(datos.portada); this.alumbrar(true);
    this.figuras.forEach((f, i) => { const { x, z, rumbo } = datos.portada.heroes[i]; f.position.set(x, piso(x, z), z); this.heroes.get(i)?.mirar(rumbo, true); });
    this.render.shadowMap.needsUpdate = true;
  }
  /** Empieza el recorrido por el pueblo. Los héroes no salen: todavía no llegan. */
  presentar(): void { this.quien = -1; this.alumbrar(false); for (const f of this.figuras) f.position.y = -60; this.render.shadowMap.needsUpdate = true; this.recorrido.empezar(); }
  /** En la portada, el grupo se ve a contraluz de la ciudad y hay un estandarte clavado en la loma. */
  private alumbrar(portada: boolean): void {
    if (!this.niebla.puesta) {
      this.contraluz.color.set(portada ? '#ff5a30' : '#5a6cff'); this.contraluz.intensity = portada ? 1.1 : 0.25;
      this.luces.foco.intensity = portada ? 26 : 190; this.sol.intensity = portada ? 0.85 : 1.5;
    }
    const { x, z, giro } = datos.portada.estandarte; this.estandarte.visible = portada; this.estandarte.position.set(x, altura(x, z) - 0.15, z); this.estandarte.rotation.y = giro;
  }
  /** El grupo acaba de salir de la taberna: aparece en el muelle, de cara al pueblo. */
  salirDeTaberna(): void {
    this.origen = this.rastro = datos.salida;
    this.figuras.forEach((f, i) => { const [x, z] = centro(this.rastro[i]); f.position.set(x, piso(x, z), z); this.heroes.get(i)?.mirar(-Math.PI / 2 + [0, 0.3, -0.25, 0.2][i % 4], true); });
    this.jugar(true); this.render.shadowMap.needsUpdate = true;
  }
  /** Entra la niebla: la gente ya está en la taberna y en la plazoleta espera la banda. */
  conNiebla(): void {
    this.niebla.poner(); this.frases.hablantes = []; this.render.shadowMap.needsUpdate = true;
    this.encuentro.cargar().catch((error) => console.error('No se pudo cargar a los bandidos', error));
  }
  /** Todos están en sus casillas: la vista de juego se queda sobre el tablero. */
  private asentar(p: THREE.Vector3): void {
    this.origen = this.rastro = FORMACION; this.quien = 0; this.vista.jugar(p, true); this.vista.mira.copy(p); this.vista.acercarse(this.camara.aspect < 1.3 ? 38 : 32); this.render.shadowMap.needsUpdate = true;
  }
  /** Pasa a la cámara de juego, que acompaña a quien va al frente. */
  jugar(directo = this.quieto.matches): void { this.quien = 0; this.alumbrar(false); this.vista.jugar(this.figuras[0].position, directo); }
  /** Acerca la vista a un personaje. */
  verHeroe(i = 0): void {
    const f = this.figuras[i], frente = this.heroes.get(i)?.modelo.rotation.y ?? 0, mira = f.position.clone().add(new THREE.Vector3(0, 1.02, 0)), rayo = new THREE.Raycaster(), hacia = new THREE.Vector3();
    const lejos = 4.6 * Math.max(1, 0.8 / this.camara.aspect), desde = [-0.35, 0.35, -0.8, 0.8, -1.3, 1.3, 2.2, Math.PI].map((a) => mira.clone().add(new THREE.Vector3(Math.sin(frente + a), 0.16, Math.cos(frente + a)).normalize().multiplyScalar(lejos)));
    // Busca un lado desde donde nada tape la cabeza, las manos ni las piernas.
    const cuerpo = [[0, 0.8], [-0.45, -0.1], [0.55, 0], [0, -0.6]].map(([x, y]) => new THREE.Vector3(x * Math.cos(frente), y, -x * Math.sin(frente)).add(mira));
    const seVen = (d: THREE.Vector3) => cuerpo.filter((p) => { rayo.set(d, hacia.subVectors(p, d).normalize()); rayo.far = d.distanceTo(p) - 0.3; return !this.tapan(rayo.ray, d.distanceTo(p), i) && !rayo.intersectObjects(this.fijos).length; }).length;
    let lugar = desde[0], mejor = -1;
    for (const d of desde) { const n = seVen(d); if (n > mejor) { mejor = n; lugar = d; } if (n === cuerpo.length) break; }
    this.quien = i; this.vista.volar(lugar, mira);
  }
  /** ¿Algún compañero se atraviesa antes de llegar a esa distancia? */
  private tapan(rayo: THREE.Ray, lejos: number, menos: number): boolean {
    return this.figuras.some((g, j) => j !== menos && g.position.distanceTo(rayo.origin) < lejos && rayo.distanceSqToSegment(g.position, g.position.clone().setY(g.position.y + 1.7)) < 0.2);
  }
  /** Hace el ataque de alguien; si no se dice de quién, de quien se está viendo. */
  golpear(i = Math.max(0, this.quien)): void { this.heroes.get(i)?.golpear(); }
  verCuadricula(si: boolean): void { this.cuadricula.visible = si; }

  /** Contorno de cada casilla libre, pegado al relieve. */
  private hacerCuadricula(celdas: Iterable<Celda> = this.libres.values()): THREE.LineSegments {
    const pos: number[] = [];
    for (const c of celdas) {
      const [x, z] = centro(c), y0 = piso(x, z), v = Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + Math.PI / 6, px = x + Math.cos(a) * RADIO * 0.95, pz = z + Math.sin(a) * RADIO * 0.95; return [px, Math.max(altura(px, pz), y0 - 0.25) + 0.09, pz]; });
      v.forEach((p, i) => pos.push(...p, ...v[(i + 1) % 6]));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.5, depthWrite: false }));
    l.visible = false; l.renderOrder = 1;
    return l;
  }

  /** Coloca al grupo. Figuras provisionales: el retrato de cada héroe sobre una base de su color. */
  private formar(figuras: Figura[]): void {
    const w = 0.52, h = 1.72, forma = new THREE.Shape(); forma.moveTo(-w, 0); forma.lineTo(w, 0); forma.lineTo(w, h - w); forma.absarc(0, h - w, w, 0, Math.PI, false); forma.lineTo(-w, 0);
    const cargador = new THREE.TextureLoader(), cuerpo = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false, curveSegments: 16 }), cara = new THREE.ShapeGeometry(forma, 16), uv = cara.getAttribute('uv') as THREE.BufferAttribute, p = cara.getAttribute('position');
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (h / 1.5) * 0.92, 0.06 + (p.getY(i) / h) * 0.92);
    const inicio = datos.inicio as Celda, fila = [inicio, ...[1, 2, 3].map((k) => ({ x: inicio.x - (k % 2 && !(inicio.y & 1) ? 1 : 0), y: inicio.y + k }))].map((c) => (this.libres.has(clave(c)) ? c : inicio));
    this.rastro = fila; this.origen = fila;
    figuras.forEach((f, i) => {
      const g = new THREE.Group(), textura = cargador.load(f.retrato); textura.colorSpace = THREE.SRGBColorSpace; textura.anisotropy = 8;
      const borde = new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.7 }), base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.13, 28), borde), carta = new THREE.Mesh(cuerpo, borde), frente = new THREE.Mesh(cara, new THREE.MeshStandardMaterial({ map: textura, roughness: 0.75, emissive: '#ffffff', emissiveMap: textura, emissiveIntensity: 0.6 }));
      base.position.y = 0.065; carta.position.set(0, 0.11, -0.03); carta.scale.setScalar(1.06); frente.position.set(0, 0.14, 0.03);
      for (const m of [base, carta]) { m.castShadow = true; m.receiveShadow = true; }
      g.add(base, carta, frente); g.name = f.nombre;
      const [x, z] = centro(fila[i]); g.position.set(x, piso(x, z), z);
      this.figuras.push(g); this.escena.add(g);
    });
  }

  private escuchar(): void {
    const rayo = new THREE.Raycaster(), punto = new THREE.Vector2();
    let abajo: [number, number] | null = null, espera = false;
    const celda = (e: PointerEvent): Celda | null => {
      const r = this.lienzo.getBoundingClientRect(); punto.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      rayo.setFromCamera(punto, this.camara);
      const [toque] = rayo.intersectObjects([this.suelo, this.pisables, this.bultos], true), c = toque && toque.object.parent !== this.bultos && celdaEn(toque.point.x, toque.point.z);
      return c && this.libres.has(clave(c)) ? c : null;
    };
    /** Lugar en la fila del personaje bajo el puntero, o -1. */
    const tocaHeroe = (): number => {
      const [tapa] = rayo.intersectObjects(this.bultos.children), o = rayo.ray.origin;
      const bajo = [...this.heroes.keys()].filter((i) => { const f = this.figuras[i].position; return rayo.ray.distanceSqToSegment(f, f.clone().setY(f.y + 1.8)) < 0.2 && !(tapa && tapa.distance < f.distanceTo(o)); });
      return bajo.sort((a, c) => this.figuras[a].position.distanceTo(o) - this.figuras[c].position.distanceTo(o))[0] ?? -1;
    };
    /** Quién o qué está bajo el puntero, si no lo tapa un edificio. Los puestos no cuentan: su gente está adentro. */
    const mirar = () => { const tapa = rayo.intersectObjects(this.bultos.children).find((t) => t.object.name !== 'puesto'); return { quien: this.frases.buscar(rayo.ray, (tapa?.distance ?? Infinity) + 1), taberna: tapa?.object.name === 'taberna' }; };
    const rutaA = (c: Celda | null) => (c && this.encuentro.estado === 'lejos' ? camino(this.rastro[0], c, (v) => this.libres.has(clave(v))) : null);
    this.lienzo.addEventListener('pointerdown', (e) => { abajo = e.button === 0 ? [e.clientX, e.clientY] : null; this.vista.soltar(); });
    this.lienzo.addEventListener('pointermove', (e) => {
      if (espera || this.ruta.length || e.buttons) return;
      espera = true; requestAnimationFrame(() => { espera = false; const r = rutaA(celda(e)), h = tocaHeroe() >= 0, { quien, taberna } = mirar(), habla = h || e.pointerType === 'touch' ? null : quien;
        this.frases.mostrar(habla); this.marcar(h || habla ? null : r); this.lienzo.style.cursor = habla ? 'help' : h || taberna || r?.length ? 'pointer' : ''; this.lienzo.title = !h && !habla && taberna ? 'Entrar a El Plato de Más' : '';
      });
    });
    this.lienzo.addEventListener('pointerleave', () => { this.frases.mostrar(null); if (!this.ruta.length) this.marcar(null); });
    this.lienzo.addEventListener('pointerup', (e) => {
      if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6 || this.ruta.length) return;
      const r = rutaA(celda(e)), h = tocaHeroe(), { quien, taberna } = mirar();
      this.frases.mostrar(h < 0 ? quien : null, e.pointerType === 'touch');
      if (h >= 0) this.golpear(h); else if (quien) return; else if (taberna) this.alEntrar(); else if (r?.length) this.caminar(r);
    });
  }
  private marcar(ruta: Celda[] | null): void {
    const m = new THREE.Matrix4(), n = Math.min(ruta?.length ?? 0, MAX_RUTA);
    for (let i = 0; i < n; i++) { const [x, z] = centro(ruta![i]), k = i === n - 1 ? 1.12 : 0.42; this.marcas.setMatrixAt(i, m.makeScale(k, 1, k).setPosition(x, piso(x, z) + 0.1, z)); }
    this.marcas.count = n; this.marcas.instanceMatrix.needsUpdate = true;
  }
  /** El grupo camina en fila: cada quien pisa donde pisó el de adelante. */
  caminar(ruta: Celda[]): void {
    this.jugar(); this.frases.mostrar(null); this.marcar(ruta); this.alCaminar(); this.lienzo.style.cursor = '';
    this.ruta = [...ruta]; this.avance = 0; this.origen = this.rastro; this.rastro = [this.ruta[0], ...this.origen].slice(0, this.figuras.length);
  }
  private andar(dt: number): void {
    if (!this.ruta.length) return;
    this.avance += this.quieto.matches ? 1 : dt / PASO;
    while (this.avance >= 1 && this.ruta.length) {
      this.alPisar(this.ruta.shift()!);
      this.avance = this.ruta.length ? this.avance - 1 + (this.quieto.matches ? 1 : 0) : 1;
      if (this.ruta.length) { this.origen = this.rastro; this.rastro = [this.ruta[0], ...this.origen].slice(0, this.figuras.length); }
    }
    const t = limitar(this.avance), sigue = this.ruta.length > 0;
    this.figuras.forEach((f, i) => {
      const [ax, az] = centro(this.origen[i]), [bx, bz] = centro(this.rastro[i]), x = mezcla(ax, bx, t), z = mezcla(az, bz, t);
      const h = this.heroes.get(i), anda = sigue && (ax !== bx || az !== bz);
      f.position.set(x, mezcla(piso(ax, az), piso(bx, bz), t) + (h ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * 0.07), z);
      h?.caminar(anda ? ANCHO / PASO : 0); if (ax !== bx || az !== bz) h?.mirar(Math.atan2(bx - ax, bz - az));
    });
    if (!this.ruta.length) { this.origen = this.rastro; this.marcar(null); }
  }

  private cuadro(ahora: number): void {
    const dt = Math.min(0.1, Math.max(0, ahora - this.previo) / 1000); this.previo = ahora;
    if (!this.quieto.matches) { tiempo.value += dt; this.rueda.rotation.z -= dt * 0.5; }
    this.lluvia.visible = !this.quieto.matches;
    this.andar(dt);
    if (this.niebla.puesta && this.ruta.length && this.encuentro.toca(this.origen[0])) { this.ruta = []; this.marcar(null); this.encuentro.empezar(); }
    // Las sombras del pueblo son fijas: se rehacen seguido solo cuando alguien se mueve.
    let mueve = this.ruta.length > 0 || this.encuentro.mueve;
    for (const h of this.heroes.values()) { h.actualizar(dt, !this.quieto.matches); mueve ||= !h.enReposo; }
    if (!this.quieto.matches && !this.niebla.puesta) mueve = this.gente.actualizar(dt, this.camara, this.figuras.map((f) => f.position), this.recorrido.despeja) || mueve;
    if (++this.sombras >= (mueve ? 2 : this.quieto.matches ? Infinity : 10)) { this.sombras = 0; this.render.shadowMap.needsUpdate = true; }
    this.vista.actualizar(dt, this.quien >= 0 ? 9 : 3, this.figuras.reduce((v, f) => v.addScaledVector(f.position, 1 / this.figuras.length), new THREE.Vector3()));
    this.encuentro.actualizar(dt, this.vista.mira); this.recorrido.actualizar(dt, this.vista.mira);
    if (this.niebla.puesta) { this.aceros.forEach((hueso, i) => this.heroes.get(i)?.lugar(hueso, this.niebla.aceros[i].en)); this.niebla.actualizar(dt, this.camara, this.quieto.matches); }
    for (const [i, g] of this.golpes) if (g.actualizar(dt, this.heroes.get(i)!.va('golpe'), piso) && !this.quieto.matches) this.sacudida.dar((this.vista.fija ? 0.3 : 0.08) * (i ? 0.45 : 1)); // el mazazo es el que más pesa
    this.efectos.actualizar(dt);
    const temblor = this.sacudida.paso(dt); if (temblor.lengthSq()) this.camara.position.add(temblor.applyQuaternion(this.camara.quaternion));
    this.camara.updateMatrixWorld(); this.frases.actualizar(dt, this.camara);
    this.hueco += ((this.vista.fija ? 1 : 0) - this.hueco) * Math.min(1, dt * 5); abrirHuecos(this.camara, this.figuras.map((f) => f.position), this.hueco, this.compositor.readBuffer.width, this.compositor.readBuffer.height);
    this.render.toneMappingExposure += ((this.quien >= 0 ? 1.35 : 1.95) - this.render.toneMappingExposure) * Math.min(1, dt * 3); // en las vistas de lejos no llega la luz que acompaña al grupo
    this.luces.actualizar(dt, this.vista.mira, this.encuentro.alumbra ?? this.figuras[Math.max(0, this.quien)].position, this.quieto.matches ? 0 : tiempo.value);
    this.tormenta.actualizar(dt, this.camara.position, this.quieto.matches);
    this.senalar();
    detallar(this.matas, this.camara.position);
    (this.lluvia.material as THREE.ShaderMaterial).uniforms.uCentro.value.copy(this.camara.position).lerp(this.vista.mira, 0.45);
    for (const [i, f] of this.figuras.entries()) {
      const d = f.position.distanceTo(this.camara.position); // que nadie tape la vista al pasar junto a la cámara
      if (this.heroes.has(i)) { f.visible = i === this.quien || d > 1.9; continue; } // los modelados miran hacia donde caminan
      f.rotation.y = Math.atan2(this.camara.position.x - f.position.x, this.camara.position.z - f.position.z);
      f.visible = d > 2.8 && !(this.quien >= 0 && d < this.figuras[this.quien].position.distanceTo(this.camara.position) + 0.5);
    }

    this.render.info.reset();
    this.acabado.uniforms.tFondo.value = this.compositor.readBuffer.depthTexture; // los dos lienzos se turnan
    const alto = (this.lienzo.clientHeight * this.densidad) / (2 * Math.tan((this.camara.fov * Math.PI) / 360)); (this.humo.material as THREE.ShaderMaterial).uniforms.uAlto.value = alto; this.efectos.alto = alto;
    this.compositor.render();
    this.cuidarRitmo(dt);
  }

  private senalar(): void {
    const aire = this.vista.aire, { clientWidth: w, clientHeight: h } = this.lienzo, p = new THREE.Vector3();
    this.senales.forEach((s, i) => {
      s.hidden = !aire; if (!aire) return;
      p.copy(this.figuras[i].position).setY(p.y + 1.9).project(this.camara);
      s.style.opacity = String(aire); s.style.translate = `${((p.x + 1) / 2) * w}px ${((1 - p.y) / 2) * h}px`;
    });
  }

  /** Si el equipo no alcanza 40 cuadros por segundo, baja la resolución por pasos, y con ella la finura de las sombras. */
  private cuidarRitmo(dt: number): void {
    if (dt >= 0.1 || document.hidden) return; // pausa o pestaña en segundo plano
    this.suma += dt;
    if (++this.cuadros < 90) return;
    const lento = this.suma / this.cuadros > 0.025; this.suma = this.cuadros = 0;
    this.lentos = lento ? this.lentos + 1 : 0;
    if (this.lentos < 2) return;
    this.lentos = 0;
    if (this.densidad <= 0.7) return;
    this.densidad = this.densidad > 1 ? 1 : 0.7;
    this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.map?.dispose(); this.sol.shadow.map = null; this.render.shadowMap.needsUpdate = true;
    this.ajustar();
  }

  private ajustar(): void {
    const { clientWidth: w, clientHeight: h } = this.lienzo;
    if (!w || !h) return;
    this.render.setPixelRatio(this.densidad); this.render.setSize(w, h, false);
    this.compositor.setPixelRatio(this.densidad); this.compositor.setSize(w, h);
    this.acabado.uniforms.uPaso.value.set(1 / (w * this.densidad), 1 / (h * this.densidad));
    this.acabado.uniforms.uGrueso.value = Math.max(1, (h * this.densidad) / 1000); // la línea se ve igual de gruesa en cualquier pantalla
    this.camara.aspect = w / h; this.camara.updateProjectionMatrix();
  }
  /** Datos de dibujo, para medir el rendimiento. */
  get medidas(): { triangulos: number; llamadas: number } { return { triangulos: this.render.info.render.triangles, llamadas: this.render.info.render.calls }; }
}
