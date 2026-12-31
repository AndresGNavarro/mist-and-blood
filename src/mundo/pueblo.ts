import * as THREE from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ajustarExterior, componerExterior, modeloDelGrupo, renderExterior } from './exterior.ts';
import { cuadricula, Marcha, MarcasMapa } from './marcha.ts';
import datos from '../datos/escenarios/junquera.json';
import { base, libre, MODELADAS, ocupa, piezas, SOBRE_AGUA, TECHO } from '../reglas/escenario.ts';
import { FORMACION } from '../reglas/encuentro.ts';
import { camino, celdaEn, centro, clave, type Celda } from '../reglas/hexagonos.ts';
import { ACERO } from './animo.ts';
import { agua } from './agua.ts';
import { detallar } from './flora.ts';
import { calado, cascada, lluvia, reflejos, tiempo, vapores, vegetacion } from './ambiente.ts';
import { armarGolpe, Sacudida, type Golpe } from './ataques.ts';
import { Belforte } from './belforte.ts';
import { CLARO, NOCHE, pintarCielo } from './cielo.ts';
import { Efectos, fogata } from './efectos.ts';
import { Encuentro, type Aparte, type Reparto } from './encuentro.ts';
import { Puestas } from './puestas.ts';
import { Recorrido } from './recorrido.ts';
import { campanaDePueblo } from './campanario.ts';
import { cargarObra, levantar, materiales, type Obra } from './edificios.ts';
import { Frases } from './frases.ts';
import { Gente } from './gente.ts';
import type { Figura, Miembro } from './grupo.ts';
import { Heroe } from './heroe.ts';
import { Luces, type Lampara } from './luces.ts';
import { ESPESA, Niebla } from './niebla.ts';
import { construir, cuelga, farolesDePuerta, muelle, puente } from './piezas.ts';
import { Captura } from './captura.ts';
import { acabadoTinta } from './pintura.ts';
import { estandarte } from './estandarte.ts';
import { Tormenta } from './tormenta.ts';
import { mezcla, ruido, suave } from './ruido.ts';
import { guijarros, lumbre, suelo } from './suelo.ts';
import { Taller, type Material } from './taller.ts';
import { altura, geografia, muelles, piso, regionJunquera } from './terreno.ts';
import { abrirHuecos } from './tinta.ts';
import { Vista } from './vista.ts';

export type Lugar = (typeof datos.lugares)[number];
const BRUMA = 0.006;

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
  readonly captura = new Captura();
  private render: THREE.WebGLRenderer;
  private sol = new THREE.DirectionalLight('#8fd4de', 1.6);
  private contraluz = new THREE.DirectionalLight('#82bde4', 0.38);
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(38, 1, 0.3, 900);
  readonly vista: Vista;
  private frases: Frases;
  private compositor: EffectComposer;
  private acabado = acabadoTinta(this.camara, 'junquera');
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
  private reparto: Reparto;
  private aparte: Aparte | null = null;
  readonly recorrido: Recorrido;
  readonly puestas: Puestas;
  private aceros: string[] = []; // el hueso que lleva el acero de cada quien
  private quien = -1; // a quién acompaña la vista; -1 es a nadie
  private fijos: THREE.Object3D[] = []; // lo que puede tapar la vista de cerca
  private sombras = 0;
  private hueco = 0; // cuánto se abren los techos sobre el grupo
  private marcha = new Marcha(this.figuras, this.heroes, piso);
  private marcasMapa: MarcasMapa;
  private libres = new Map<string, Celda>();
  private cuadricula!: THREE.LineSegments;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  private previo = 0;
  private lentos = 0;
  private cuadros = 0;
  private suma = 0;
  private densidad = Math.min(Math.max(devicePixelRatio, 1.5), 2);
  private listo: Promise<void>;
  /** Señales que flotan sobre cada personaje cuando se ve desde el aire, en el orden de la fila. */
  senales: HTMLElement[] = [];
  /** Monta otra escena en la plazoleta, con la misma cámara y el mismo grupo. */
  montar<E extends Aparte>(crea: (r: Reparto) => E): E { const e = crea(this.reparto); this.aparte = e; return e; }
  /** Con la pausa se sigue dibujando, pero el tiempo no pasa. */
  pausa = false;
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
    this.render = renderExterior(lienzo);
    const { fondo, ambiente } = pintarCielo(this.render, true);
    this.escena.background = fondo; this.escena.environment = ambiente; this.escena.environmentIntensity = 0.22;
    this.escena.fog = new THREE.FogExp2(NOCHE, BRUMA);
    const sol = this.sol;
    sol.position.set(-43, 46, 21); sol.target.position.set(-9, 0, -11); // alumbra las fachadas que se ven desde la loma
    const contraluz = this.contraluz; contraluz.position.copy(CLARO).multiplyScalar(60);
    sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06; sol.shadow.radius = 1; // orilla dura: difusa se llena de puntos al pasar por los escalones
    Object.assign(sol.shadow.camera, { left: -50, right: 50, top: 46, bottom: -46, near: 5, far: 160 });
    this.escena.add(sol, sol.target, contraluz);

    const t = new Taller(), mats = materiales(obra, tiempo), { fijos, rueda, salidas } = levantar(obra, piezas, mats), puertas = farolesDePuerta(piezas);
    this.suelo = suelo(obra, [...salidas.velas, ...salidas.fuego, ...salidas.puertas, ...salidas.faroles, ...puertas, ...piezas.filter((p) => p.tipo === 'guirnalda').flatMap((p) => cuelga(p, 2.6))]);
    construir(t, piezas); guijarros(t); puente(t, datos.puente); for (const m of muelles) muelle(t, m);
    this.matas = vegetacion(obra.fotos.get('clima'));
    this.fijos = [...fijos, ...t.terminar(mats, envejecer)];
    const lago = agua(geografia, tiempo, ambiente, obra.fotos, salidas.rueda), reflejo = reflejos(salidas.reflejos);
    this.escena.add(this.suelo, ...this.fijos, lago, ...this.matas, cascada(salidas.caida), reflejo, ...piezas.filter((p) => SOBRE_AGUA.includes(p.tipo)).map(calado), this.rueda, this.campana);
    this.gente = new Gente(obra, mats); this.escena.add(this.gente.grupo);
    this.rueda.add(...rueda); this.rueda.position.copy(salidas.rueda);
    this.humo = vapores(salidas.humo, salidas.caida, salidas.vapor); this.escena.add(this.humo, this.lluvia);
    const lejos = this.ciudad.grupo;
    lejos.position.set(177, -0.6, -331);
    lejos.rotation.y = -0.45;
    lejos.scale.setScalar(1.42);
    const claro = new THREE.Vector3(118, 27, -246).normalize();
    this.acabado.uniforms.uClaro.value.copy(claro);
    this.tormenta = new Tormenta(this.render, tiempo, Math.atan2(claro.x, -claro.z), this.ciudad.rayo);
    this.escena.add(lejos, this.tormenta.malla, this.estandarte);

    const lampara = (color: string, fuerza: number, alcance: number) => (en: THREE.Vector3): Lampara => ({ en, color, fuerza, alcance, tiembla: true });
    const lamparas: Lampara[] = [...salidas.velas.map(lampara('#ff8a3c', 10, 7.5)), ...salidas.fuego.map(lampara('#ff6a2a', 18, 9)), ...salidas.puertas.map(lampara('#ff8a3c', 10, 10)), ...salidas.faroles.map(lampara('#ff9a4a', 20, 10)), ...puertas.map(lampara('#ff9a4a', 6, 6)),
      ...datos.luces.map(({ x, y, z, color, fuerza, alcance }) => ({ en: new THREE.Vector3(x, altura(x, z) + y, z), color, fuerza, alcance }))];
    this.luces = new Luces(lamparas);
    const fogatas = salidas.fuego.map((en) => fogata(en, 0.36, 0.62, tiempo));
    this.niebla = new Niebla({
      region: { ...regionJunquera, lumbre },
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
    this.cuadricula = cuadricula(this.libres.values(), altura, piso); this.escena.add(this.cuadricula);
    this.escena.add(this.marcha.marcas);
    this.formar(figuras);
    this.marcasMapa = new MarcasMapa(this.figuras.map((f) => f.position));
    this.escena.add(this.marcasMapa);
    this.recorrido = new Recorrido(this.camara, this.quieto);
    this.puestas = new Puestas({
      escena: this.escena, sol, contraluz, claro: this.acabado.uniforms.uClaro, mats, fotos: obra.fotos, reloj: tiempo, lamparas, puertas, lumbre, tormenta: this.tormenta, ciudad: this.ciudad, lago,
      campana: this.campana, figuras: this.figuras, heroes: this.heroes, calma: this.quieto, temblar: (f) => { if (!this.quieto.matches) this.sacudida.dar(f); },
    });
    this.reparto = { camara: this.camara, escena: this.escena, efectos: this.efectos, figuras: this.figuras, heroes: this.heroes, libres: this.libres, quieto: this.quieto, cuadricula: (c) => cuadricula(c, altura, piso), compilar: () => this.compilar(), asentar: (p) => this.asentar(p) };
    this.encuentro = new Encuentro(this.reparto);
    this.marcha.alPisar = (c) => {
      this.alPisar(c);
      // Con movimiento reducido se pueden recorrer muchas casillas en un solo cuadro.
      if (this.encuentro.toca(c)) this.marcha.parar();
    };
    this.aceros = figuras.map((f) => ACERO[(f as Miembro).marca]);

    const casas = piezas.filter((p) => p.largo && MODELADAS.includes(p.tipo));
    this.vista = new Vista(this.camara, lienzo, datos, this.quieto, (x, z) => Math.max(...casas.map((p) => (ocupa(p, x, z, 1.5) ? base(p) + (TECHO[p.tipo] ?? 6.8) : -Infinity))), piso);
    this.compositor = componerExterior(this.render, this.escena, this.camara, this.acabado);

    new ResizeObserver(() => this.ajustar()).observe(lienzo);
    this.escuchar();
    this.ajustar();
    this.ir(datos.lugares[0], true);
    this.render.shadowMap.needsUpdate = true;
    // Prepara los materiales sin congelar la página y luego empieza a dibujar.
    this.listo = this.preparar(figuras);
  }
  private async preparar(figuras: Figura[]): Promise<void> {
    await Promise.all([['#niebla', '#bandidos', '#farolero'].includes(location.hash) ? this.niebla.preparar() : null,
      ...figuras.map((f, i) => (f.modelo ? this.vestir(i, f) : null)), this.gente.cargar().then(() => this.puestas.poblar(this.gente.elenco!)).catch((error) => console.error('No se pudo cargar a la gente del pueblo', error))]);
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
  private async vestir(i: number, figura: Figura): Promise<void> {
    const { ataque, modelo: archivo } = figura;
    try {
      const h = await modeloDelGrupo(figura);
      if (ataque) { const g = armarGolpe(h, this.efectos, ataque); this.golpes.set(i, g); this.escena.add(g.grupo); }
      this.figuras[i].clear().add(h.modelo); this.heroes.set(i, h);
      // En la fila inicial, deja libre la vista entre la maza y el escudo.
      h.mirar([-1.29, -0.25, -0.8, -0.35][i % 4], true);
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
    this.recorrido.parar(); this.puestas.actualizar(undefined, 0, 0, this.camara); this.quien = -1; this.vista.posar(datos.portada); this.alumbrar(true);
    this.figuras.forEach((f, i) => { const { x, z, rumbo } = datos.portada.heroes[i]; f.position.set(x, piso(x, z), z); this.heroes.get(i)?.mirar(rumbo, true); });
    this.render.shadowMap.needsUpdate = true;
  }
  private elegidos: { van: Set<number>; k: number[]; aros: THREE.Mesh[] } | null = null;
  /** Al armar el grupo, los elegidos dan la cara y un paso al frente, sobre su casilla y con luz. Los demás siguen de espaldas. `null` termina. */
  elegir(quienes: number[] | null): void {
    if (!quienes) {
      if (!this.elegidos) return;
      for (const a of this.elegidos.aros) a.removeFromParent();
      this.elegidos = null; this.luces.foco.color.set('#ffe6b4'); this.portada(); return;
    }
    const antes = this.elegidos; this.elegidos ??= { van: new Set(), k: this.figuras.map(() => 0), aros: this.figuras.map((_, i) => {
      const { x, z } = datos.portada.heroes[i], aro = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc861', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false }));
      aro.position.set(x, piso(x, z) + 0.05, z); aro.visible = false; this.escena.add(aro); return aro;
    }) };
    const { van } = this.elegidos;
    this.figuras.forEach((_, i) => {
      const si = quienes.includes(i), h = this.heroes.get(i); if (si === van.has(i) && antes) return;
      if (si) van.add(i); else van.delete(i);
      if (si && antes && !this.quieto.matches) h?.golpear();
    });
  }
  private destacar(dt: number): void {
    const e = this.elegidos; if (!e) return;
    const paso = this.quieto.matches ? 1 : Math.min(1, dt * 5); let mueve = false;
    this.figuras.forEach((f, i) => {
      const va = e.van.has(i) ? 1 : 0, falta = va - e.k[i]; e.k[i] = Math.abs(falta) < 0.004 ? va : e.k[i] + falta * paso; mueve ||= falta !== 0;
      const { x, z } = datos.portada.heroes[i], hx = this.camara.position.x - x, hz = this.camara.position.z - z, l = (e.k[i] * 0.7) / Math.hypot(hx, hz), a = e.aros[i];
      this.heroes.get(i)?.mirar(va ? Math.atan2(hx, hz) : datos.portada.heroes[i].rumbo, this.quieto.matches); // aquí, porque un modelo puede llegar después de elegirlo
      f.position.set(x + hx * l, 0, z + hz * l); f.position.y = piso(f.position.x, f.position.z);
      a.visible = e.k[i] > 0.01; a.position.set(f.position.x, f.position.y + 0.14, f.position.z); a.scale.setScalar(0.5 + e.k[i] / 2); (a.material as THREE.MeshBasicMaterial).opacity = e.k[i];
    });
    if (mueve) this.render.shadowMap.needsUpdate = true;
    // La luz les llega de frente, porque la ciudad les queda detrás.
    const { foco } = this.luces; foco.color.set('#ffd9a0'); foco.intensity = 210; foco.target.position.set(-2.2, piso(-2.2, 44.2) + 1, 44.2); foco.position.copy(this.camara.position).lerp(foco.target.position, 0.3); foco.position.y += 4;
  }
  /** Dónde se ve a alguien en la ventana: el centro de su cuerpo y cuánto mide, en pixeles. */
  silueta(i: number): { x: number; y: number; alto: number } {
    const { left, top, width, height } = this.lienzo.getBoundingClientRect(), en = (sube: number) => { const p = this.figuras[i].position.clone(); p.y += sube; p.project(this.camara); return [left + ((p.x + 1) / 2) * width, top + ((1 - p.y) / 2) * height]; }, [x, pies] = en(0), [, cabeza] = en(1.75);
    return { x, y: (pies + cabeza) / 2, alto: pies - cabeza };
  }
  /** Empieza el recorrido por el pueblo. Los héroes no salen: todavía no llegan. */
  presentar(): void { this.quien = -1; this.alumbrar(false); for (const f of this.figuras) f.position.y = -60; this.render.shadowMap.needsUpdate = true; this.recorrido.empezar(); }
  /** En la portada, el grupo se ve a contraluz de la ciudad y hay un estandarte clavado en la loma. */
  private alumbrar(portada: boolean): void {
    if (!this.niebla.puesta) {
      this.contraluz.color.set(portada ? '#ff743f' : '#82bde4'); this.contraluz.intensity = portada ? 1.1 : 0.38;
      this.luces.foco.intensity = portada ? 26 : 190; this.sol.intensity = portada ? 0.85 : 1.6;
    }
    const { x, z, giro } = datos.portada.estandarte; this.estandarte.visible = portada; this.estandarte.position.set(x, altura(x, z) - 0.15, z); this.estandarte.rotation.y = giro;
  }
  /** El grupo acaba de salir de la taberna: aparece en el muelle, de cara al pueblo. */
  salirDeTaberna(): void {
    this.marcha.situar(datos.salida);
    this.figuras.forEach((f, i) => { const [x, z] = centro(datos.salida[i]); f.position.set(x, piso(x, z), z); this.heroes.get(i)?.mirar(-Math.PI / 2 + [0, 0.3, -0.25, 0.2][i % 4], true); });
    this.jugar(true); this.render.shadowMap.needsUpdate = true;
  }
  /** Entra la niebla: la gente ya está en la taberna y en la plazoleta espera la banda. */
  async conNiebla(): Promise<void> {
    this.niebla.poner(); this.frases.hablantes = []; this.render.shadowMap.needsUpdate = true;
    try { await this.encuentro.cargar(); } catch (error) { console.error('No se pudo cargar a los bandidos', error); }
  }
  /** Todos están en sus casillas: la vista de juego se queda sobre el tablero. */
  private asentar(p: THREE.Vector3): void {
    this.marcha.situar(FORMACION); this.quien = this.encuentro.pelean[0]; this.vista.jugar(p, true); this.vista.mira.copy(p); this.vista.acercarse(this.camara.aspect < 1.3 ? 38 : 32); this.render.shadowMap.needsUpdate = true;
  }
  /** Pasa a la cámara de juego, que acompaña a quien va al frente. */
  jugar(directo = this.quieto.matches): void { this.quien = this.encuentro.fuera.has(0) ? this.encuentro.pelean[0] : 0; this.alumbrar(false); this.vista.jugar(this.figuras[this.quien].position, directo); }
  /** Acerca la vista a un personaje. */
  verHeroe(i = 0, directo = this.quieto.matches): void {
    const f = this.figuras[i], frente = this.heroes.get(i)?.modelo.rotation.y ?? 0, mira = f.position.clone().add(new THREE.Vector3(0, 1.02, 0)), rayo = new THREE.Raycaster(), hacia = new THREE.Vector3();
    // De frente se distinguen ambos luceros de la maza, las astas y el friso de la campana.
    const escudo = this.aceros[i] === 'escudo', angulos = [-0.35, 0.35, -0.8, 0.8, -1.3, 1.3, 2.2, Math.PI];
    if (escudo) {
      angulos.unshift(-0.08, 0.1);
      mira.y -= Math.min(0.16, this.vista.margen * 0.85);
    }
    const lejos = 4.6 * Math.max(1, 0.8 / this.camara.aspect), desde = angulos.map((a) => mira.clone().add(new THREE.Vector3(Math.sin(frente + a), escudo ? 0.1 : 0.16, Math.cos(frente + a)).normalize().multiplyScalar(lejos)));
    // Busca un lado desde donde nada tape la cabeza, las manos ni las piernas.
    const cuerpo = [[0, 0.8], [-0.45, -0.1], [0.55, 0], [0, -0.6]].map(([x, y]) => new THREE.Vector3(x * Math.cos(frente), y, -x * Math.sin(frente)).add(mira));
    const seVen = (d: THREE.Vector3) => cuerpo.filter((p) => { rayo.set(d, hacia.subVectors(p, d).normalize()); rayo.far = d.distanceTo(p) - 0.3; return !this.tapan(rayo.ray, d.distanceTo(p), i) && !rayo.intersectObjects(this.fijos).length; }).length;
    let lugar = desde[0], mejor = -1;
    for (const d of desde) { const n = seVen(d); if (n > mejor) { mejor = n; lugar = d; } if (n === cuerpo.length) break; }
    this.quien = i; this.vista.volar(lugar, mira, directo);
  }
  /** ¿Algún compañero se atraviesa antes de llegar a esa distancia? */
  private tapan(rayo: THREE.Ray, lejos: number, menos: number): boolean {
    return this.figuras.some((g, j) => j !== menos && !this.encuentro.fuera.has(j) && g.position.distanceTo(rayo.origin) < lejos && rayo.distanceSqToSegment(g.position, g.position.clone().setY(g.position.y + 1.7)) < 0.2);
  }
  /** Hace el ataque de alguien; si no se dice de quién, de quien se está viendo. */
  golpear(i = Math.max(0, this.quien)): void { this.heroes.get(i)?.golpear(); }
  verCuadricula(si: boolean): void { this.cuadricula.visible = si; }

  /** Coloca al grupo. Figuras provisionales: el retrato de cada héroe sobre una base de su color. */
  private formar(figuras: Figura[]): void {
    const w = 0.52, h = 1.72, forma = new THREE.Shape(); forma.moveTo(-w, 0); forma.lineTo(w, 0); forma.lineTo(w, h - w); forma.absarc(0, h - w, w, 0, Math.PI, false); forma.lineTo(-w, 0);
    const cargador = new THREE.TextureLoader(), cuerpo = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false, curveSegments: 16 }), cara = new THREE.ShapeGeometry(forma, 16), uv = cara.getAttribute('uv') as THREE.BufferAttribute, p = cara.getAttribute('position');
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (h / 1.5) * 0.92, 0.06 + (p.getY(i) / h) * 0.92);
    const inicio = datos.inicio as Celda, fila = [inicio, ...[1, 2, 3].map((k) => ({ x: inicio.x - (k % 2 && !(inicio.y & 1) ? 1 : 0), y: inicio.y + k }))].map((c) => (this.libres.has(clave(c)) ? c : inicio));
    this.marcha.situar(fila);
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
      const bajo = [...this.heroes.keys()].filter((i) => { if (this.encuentro.fuera.has(i)) return false; const f = this.figuras[i].position; return rayo.ray.distanceSqToSegment(f, f.clone().setY(f.y + 1.8)) < 0.2 && !(tapa && tapa.distance < f.distanceTo(o)); });
      return bajo.sort((a, c) => this.figuras[a].position.distanceTo(o) - this.figuras[c].position.distanceTo(o))[0] ?? -1;
    };
    /** Quién o qué está bajo el puntero, si no lo tapa un edificio. Los puestos no cuentan: su gente está adentro. */
    const mirar = () => { const tapa = rayo.intersectObjects(this.bultos.children).find((t) => t.object.name !== 'puesto'); return { quien: this.frases.buscar(rayo.ray, (tapa?.distance ?? Infinity) + 1), taberna: tapa?.object.name === 'taberna' }; };
    const rutaA = (c: Celda | null) => (c && this.encuentro.estado === 'lejos' ? camino(this.marcha.actual, c, (v) => this.libres.has(clave(v))) : null);
    this.lienzo.addEventListener('pointerdown', (e) => { abajo = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; this.vista.soltar(); });
    this.lienzo.addEventListener('pointercancel', () => { abajo = null; });
    this.lienzo.addEventListener('pointermove', (e) => {
      if (espera || this.marcha.andando || e.buttons) return;
      espera = true; requestAnimationFrame(() => { espera = false; const r = rutaA(celda(e)), h = tocaHeroe() >= 0, { quien, taberna } = mirar(), habla = h || e.pointerType === 'touch' ? null : quien;
        this.frases.mostrar(habla); this.marcha.marcar(h || habla ? null : r); this.lienzo.style.cursor = habla ? 'help' : h || taberna || r?.length ? 'pointer' : ''; this.lienzo.title = !h && !habla && taberna ? 'Entrar a La Barcaza' : '';
      });
    });
    const limpiar = () => {
      this.lienzo.style.cursor = this.lienzo.title = '';
      this.frases.mostrar(null);
      if (!this.marcha.andando) this.marcha.marcar(null);
    };
    this.lienzo.addEventListener('pointerleave', limpiar);
    this.vista.alMapa(limpiar);
    this.lienzo.addEventListener('pointerup', (e) => {
      if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6 || this.marcha.andando) return;
      const r = rutaA(celda(e)), h = tocaHeroe(), { quien, taberna } = mirar();
      this.frases.mostrar(h < 0 ? quien : null, e.pointerType === 'touch');
      if (h >= 0) this.golpear(h); else if (quien) return; else if (taberna) this.alEntrar(); else if (r?.length) this.caminar(r);
    });
  }
  caminar(ruta: Celda[]): void {
    if (!this.vista.enMapa) this.jugar();
    this.frases.mostrar(null); this.marcha.caminar(ruta); this.alCaminar(); this.lienzo.style.cursor = '';
  }

  private cuadro(ahora: number): void {
    const dt = this.pausa ? 0 : Math.min(0.1, Math.max(0, ahora - this.previo) / 1000); this.previo = ahora;
    if (!this.quieto.matches) { tiempo.value += dt; this.rueda.rotation.z -= dt * 0.5; }
    this.marcha.actualizar(dt, this.quieto.matches);
    // También puede ser la última casilla de la ruta o haber terminado la carga de la banda.
    if (this.niebla.puesta && this.encuentro.toca(this.marcha.actual)) {
      this.marcha.parar();
      this.vista.mapa(false, true);
      this.encuentro.empezar();
    }
    // Las sombras del pueblo son fijas: se rehacen seguido solo cuando alguien se mueve.
    let mueve = this.marcha.andando || this.encuentro.mueve || !!this.aparte?.mueve;
    for (const h of this.heroes.values()) { h.actualizar(dt, !this.quieto.matches); mueve ||= !h.enReposo; }
    if (!this.quieto.matches && !this.niebla.puesta) mueve = this.gente.actualizar(dt, this.camara, this.figuras.map((f) => f.position), this.recorrido.despeja) || mueve;
    if (++this.sombras >= (mueve ? 2 : this.quieto.matches ? Infinity : 10)) { this.sombras = 0; this.render.shadowMap.needsUpdate = true; }
    this.vista.actualizar(dt, this.quien >= 0 ? 9 : 3, this.figuras.reduce((v, f) => v.addScaledVector(f.position, 1 / this.figuras.length), new THREE.Vector3()));
    const mapa = this.vista.pesoMapa;
    this.lluvia.visible = !this.quieto.matches && mapa < 0.5;
    this.marcasMapa.mostrar(mapa > 0.7);
    this.encuentro.verMapa(mapa > 0.7);
    this.encuentro.actualizar(dt, this.vista.mira); this.aparte?.verMapa(mapa > 0.7); this.aparte?.actualizar(dt, this.vista.mira); this.recorrido.actualizar(dt, this.vista.mira);
    if (this.recorrido.activo) { const { puesta, segundo, lleva, corta } = this.recorrido; this.luces.corte = corta; this.puestas.actualizar(puesta, segundo, lleva, this.camara); }
    if (this.niebla.puesta) { this.aceros.forEach((hueso, i) => { const { en } = this.niebla.aceros[i]; this.heroes.get(i)?.lugar(hueso, en); if (this.encuentro.fuera.has(i)) en.y = -60; }); this.niebla.actualizar(dt, this.camara, this.quieto.matches, mapa); }
    for (const [i, g] of this.golpes) if (g.actualizar(dt, this.heroes.get(i)!.va('golpe'), piso) && !this.quieto.matches) this.sacudida.dar((this.vista.fija ? 0.3 : 0.08) * (i ? 0.45 : 1)); // el mazazo es el que más pesa
    this.efectos.actualizar(dt); this.aparte?.alumbrar(dt);
    const temblor = this.sacudida.paso(dt); if (temblor.lengthSq()) this.camara.position.addScaledVector(temblor.applyQuaternion(this.camara.quaternion), 1 - mapa);
    this.camara.updateMatrixWorld(); this.frases.actualizar(dt, this.camara);
    this.hueco += ((this.vista.fija ? 1 : 0) - this.hueco) * Math.min(1, dt * 5); abrirHuecos(this.camara, this.figuras.map((f) => f.position), this.hueco, this.compositor.readBuffer.width, this.compositor.readBuffer.height);
    const exposicion = mezcla(this.quien >= 0 ? 1.35 : 1.95, 2.1, mapa);
    this.render.toneMappingExposure += (exposicion - this.render.toneMappingExposure) * (this.quieto.matches ? 1 : Math.min(1, dt * 3));
    this.luces.actualizar(dt, this.vista.mira, this.aparte?.alumbra ?? this.encuentro.alumbra ?? this.figuras[Math.max(0, this.quien)].position, this.quieto.matches ? 0 : tiempo.value);
    this.destacar(dt);
    this.tormenta.actualizar(dt, this.camara.position, this.quieto.matches);
    this.senalar();
    detallar(this.matas, this.camara.position);
    (this.lluvia.material as THREE.ShaderMaterial).uniforms.uCentro.value.copy(this.camara.position).lerp(this.vista.mira, 0.45);
    for (const [i, f] of this.figuras.entries()) {
      if (this.encuentro.fuera.has(i)) { f.visible = false; continue; }
      const d = f.position.distanceTo(this.camara.position); // que nadie tape la vista al pasar junto a la cámara
      if (this.heroes.has(i)) { f.visible = i === this.quien || d > 1.9; continue; } // los modelados miran hacia donde caminan
      f.rotation.y = Math.atan2(this.camara.position.x - f.position.x, this.camara.position.z - f.position.z);
      f.visible = d > 2.8 && !(this.quien >= 0 && d < this.figuras[this.quien].position.distanceTo(this.camara.position) + 0.5);
    }

    this.render.info.reset();
    this.acabado.uniforms.uPeligro.value = this.niebla.avance;
    this.acabado.uniforms.uAlta.value = this.vista.aire;
    this.acabado.uniforms.uMapa.value = mapa;
    // La bruma se mide respecto al suelo. Conserva el manto sobrenatural sin tapar los tejados.
    const distancia = this.camara.position.distanceTo(this.vista.mira);
    if (!this.recorrido.activo && this.escena.fog instanceof THREE.FogExp2) {
      const base = this.niebla.puesta ? ESPESA : BRUMA, fondo = this.niebla.puesta ? 0.42 : 0.17;
      this.escena.fog.density = mezcla(base, Math.min(base, fondo / distancia), mapa);
    }
    // Cerca de los personajes mantiene la tinta. La bruma separa las casas de la orilla opuesta.
    if (mapa > 0.55) this.acabado.uniforms.uTrazo.value.set(0.58, distancia + 4, distancia + 22);
    else if (this.puestas.trazo) this.acabado.uniforms.uTrazo.value.set(0.8, this.puestas.trazo.cerca, this.puestas.trazo.lejos);
    else this.acabado.uniforms.uTrazo.value.set(0.83, 12 + 18 * this.vista.aire, 59 + 22 * this.vista.aire);
    this.acabado.uniforms.tFondo.value = this.compositor.readBuffer.depthTexture; // los dos lienzos se turnan
    const alto = (this.lienzo.clientHeight * this.densidad) / (2 * Math.tan((this.camara.fov * Math.PI) / 360)); (this.humo.material as THREE.ShaderMaterial).uniforms.uAlto.value = alto; this.efectos.alto = alto;
    this.compositor.render();
    this.captura.tomar(this.lienzo, this.vista);
    this.cuidarRitmo(dt);
  }

  private senalar(): void {
    const aire = this.vista.aire * (1 - suave(0, 0.4, this.vista.pesoMapa)), { clientWidth: w, clientHeight: h } = this.lienzo, p = new THREE.Vector3();
    this.senales.forEach((s, i) => {
      s.hidden = !aire || this.encuentro.fuera.has(i); if (s.hidden) return;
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
    ajustarExterior(this.render, this.compositor, this.camara, this.acabado, this.densidad);
  }
  /** Datos de dibujo, para medir el rendimiento. */
  get medidas(): { triangulos: number; llamadas: number } { return { triangulos: this.render.info.render.triangles, llamadas: this.render.info.render.calls }; }
}
