import * as THREE from 'three';
import type { Sonido } from '../musica.ts';
import { ACERO, brillo, lucir, PALIDO, RUIDO, type Acero } from './animo.ts';
import type { Belforte } from './belforte.ts';
import type { Elenco } from './gente.ts';
import type { Heroe } from './heroe.ts';
import type { Lampara } from './luces.ts';
import { alturaParaje, BRUMA, cuerdaEn, ESPESA, LUGAR, Paraje, type Tiron } from './paraje.ts';
import { construir } from './piezas.ts';
import { mezcla, sembrar, suave } from './ruido.ts';
import { Taller, type Material } from './taller.ts';
import { NIVEL_AGUA, piso } from './terreno.ts';
import { entintar } from './tinta.ts';
import type { Tormenta } from './tormenta.ts';
import { PASO, resplandor, Viajero } from './viajeros.ts';

/** Lo que ocurre frente a la cámara en una toma de la presentación. Las primeras son en el paraje; las demás, en el pueblo. */
export const EN_PARAJE = ['marcha', 'manos', 'suelta', 'silueta', 'acero'] as const;
export const EN_PUEBLO = ['ciudad', 'campana', 'puente', 'lago', 'siega', 'faroles', 'muelle'] as const;
export type Puesta = (typeof EN_PARAJE)[number] | (typeof EN_PUEBLO)[number];
export const enParaje = (p?: Puesta): boolean => (EN_PARAJE as readonly string[]).includes(p ?? '');

const ANDA = (1.12 * PASO) / (13 / 12), FILA = 1.95, ESTE = Math.PI / 2; // metros por segundo, metros entre uno y otro, y hacia dónde va el camino
export const TANIDOS = [0.75, 3.05]; // cuándo suena la campana en su toma, en segundos
export const VEN = 1.15; // cuándo notan que hay alguien a lo lejos
export const FRENA = 3; // cuándo la campana detiene la niebla en el puente
const SUELTA = 0.55, APAGA = 2.75; // cuándo suelta la cuerda y cuándo se apaga su farol
const QUIEN = 0, HUESO = ACERO.baluarte; // quien cruza sin cuerda; solo se le ve de espaldas

const SIEGA = { x: 14.2, z: 10.7, rumbo: 0.9 }; // dónde cortan el junco, y hacia dónde
const CORTES = [0.4, 1.55]; // cuándo pasa la hoz por los tallos

type Cosas = {
  escena: THREE.Scene; sol: THREE.DirectionalLight; contraluz: THREE.DirectionalLight; claro: THREE.IUniform<THREE.Vector3>;
  mats: Record<Material, THREE.Material>; fotos: Map<string, THREE.Texture>; reloj: THREE.IUniform<number>; lamparas: Lampara[];
  /** Los faroles de las casas. */
  puertas: THREE.Vector3[];
  /** La luz pintada en el suelo frente a cada ventana. */
  lumbre: THREE.IUniform<number>;
  tormenta: Tormenta; ciudad: Belforte; lago: THREE.Object3D; campana: THREE.Group; figuras: THREE.Group[]; heroes: Map<number, Heroe>;
  calma: { matches: boolean }; temblar: (fuerza: number) => void;
};

/** Pone en escena la presentación. Todo depende del segundo de la toma, así que cada vez sale igual. */
export class Puestas {
  /** Entre cuántos metros se borra la línea de tinta, para que no dibuje lo que tapa la niebla. Sin esto, como en el resto del pueblo. */
  trazo?: { cerca: number; lejos: number };
  sonar: (s: Sonido, fuerza: number, rapidez?: number) => void = () => {};
  private paraje: Paraje;
  private fila: Viajero[] = [];
  private barquero?: Viajero;
  private segador?: Viajero;
  private ayudante?: Viajero;
  private barca = new THREE.Group();
  private hoz = new THREE.Group();
  private tallos = new THREE.Group();
  private muro: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private onda: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private metal: Acero = { en: new THREE.Vector3(0, -500, 0), k: 0, meta: 1 };
  private halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private brilla = resplandor(11, [1, 0.62, 0.22], 2.4);
  private luzAcero: Lampara = { en: this.metal.en, color: PALIDO, alcance: 9, fuerza: 0, cambia: true };
  private esperan: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[]; // el brillo de cada farol de las puertas
  private despierto: { lamparas: Map<Lampara, number>; ventana: number; lumbre: number } | null = null; // cómo estaban las demás luces del pueblo
  private antes: { niebla: THREE.Color; espesa: number; sol: number; contra: number; claro: THREE.Vector3 } | null = null;
  private actual?: Puesta;
  private previo = 0;

  constructor(private c: Cosas) {
    this.paraje = new Paraje(c.mats, c.fotos, c.reloj); this.halo = brillo(c.reloj); this.muro = this.levantar(); this.onda = this.resonancia();
    const t = new Taller(); construir(t, [{ tipo: 'barca', x: 0, z: 0 }]); this.barca.add(...t.terminar(c.mats)); this.barca.visible = false;
    this.esperan = c.puertas.map((en) => { const h = resplandor(8, [1, 0.47, 0.13], -1.4); h.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.285, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.65, 1.3, 0.42) }))); h.position.copy(en); h.visible = false; return h; });
    this.segar();
    c.campana.rotation.order = 'YXZ'; c.lamparas.push(this.luzAcero);
    c.escena.add(this.paraje.grupo, this.halo, this.muro, this.onda, this.barca, this.brilla, this.hoz, this.tallos, ...this.esperan);
  }
  /** La gente llega después que el pueblo, con su archivo. */
  poblar(elenco: Elenco): void {
    const nuevo = (quien: string, i: number, tono: string, escala = 1, quieto = 'escuchar', anda = 'andar') => { const v = new Viajero(elenco, quien, i, piso, quieto, tono, escala, anda); this.c.escena.add(v.modelo, v.farol.grupo); this.c.lamparas.push(v.farol.luz); return v; };
    this.fila = [nuevo('pescador', 1, '#837e7a'), nuevo('tejedora', 2, '#827f7c', 0.97), nuevo('alfarero', 3, '#7c7977', 1.02), nuevo('anciana', 4, '#827d78', 0.94), nuevo('mozo', 5, '#8d8780', 0.98)];
    this.barquero = nuevo('pescador', 6, '#8f8d8c', 1, 'apoyarse'); this.segador = nuevo('pescador', 7, '#a39c92'); this.ayudante = nuevo('mozo', 8, '#a39c92', 1, 'esperar_atado', 'andar_atado');
  }

  /** Coloca todo para el segundo `t` de una toma. `lleva` es cuánto ha pasado de verdad: con ese reloj van los sonidos, aunque la imagen esté quieta. Sin `puesta`, devuelve el pueblo a lo suyo. */
  actualizar(puesta: Puesta | undefined, t: number, lleva: number, camara: THREE.Camera): void {
    const cambia = puesta !== this.actual; if (!puesta && !cambia) return;
    if (cambia) { this.recoger(); this.ambientar(enParaje(puesta)); this.actual = puesta; this.previo = -1; }
    if (!puesta) return;
    if (enParaje(puesta)) this.trazo = { cerca: 7, lejos: 26 };
    const pasa = (cuando: number) => this.previo < cuando && lleva >= cuando, tirones = this[puesta](t, pasa); this.previo = lleva;
    if (enParaje(puesta)) this.paraje.actualizar(camara, t + 20, tirones.map((x) => ({ ...x, t: x.t + 20 })));
    if (this.metal.en.y > -100) lucir(this.halo, this.metal, camara, this.c.reloj.value, 1); else this.halo.visible = false;
    this.onda.quaternion.copy(camara.quaternion);
  }
  private recoger(): void {
    for (const v of [...this.fila, this.barquero, this.segador, this.ayudante]) v?.guardar();
    for (const h of this.esperan) h.visible = false; this.dormir(false);
    this.barca.visible = this.hoz.visible = this.tallos.visible = this.muro.visible = this.onda.visible = false; this.c.campana.rotation.x = 0; this.metal.en.y = -500; this.metal.k = 0; this.luzAcero.fuerza = 0;
    if (this.actual === 'acero') { this.c.figuras[QUIEN].position.y = -60; this.c.heroes.get(QUIEN)?.caminar(0); }
    const { claro, boca, asoman, densa, fondo } = this.paraje; fondo.value = 1; this.brilla.visible = false; this.trazo = undefined; claro.value.w = boca.value.w = 0; asoman.value = 0; densa.value = 1;
  }
  private ambientar(si: boolean): void {
    const { escena, sol, contraluz, claro, tormenta, ciudad, lago } = this.c, niebla = escena.fog as THREE.FogExp2;
    this.paraje.grupo.visible = si; tormenta.malla.visible = ciudad.grupo.visible = lago.visible = !si;
    if (si && !this.antes) {
      this.antes = { niebla: niebla.color.clone(), espesa: niebla.density, sol: sol.intensity, contra: contraluz.intensity, claro: claro.value.clone() };
      niebla.color.copy(BRUMA); niebla.density = ESPESA; sol.intensity = 0.55; contraluz.intensity = 0.8; claro.value.set(0, -1, 0);
    } else if (!si && this.antes) {
      const a = this.antes; this.antes = null; niebla.color.copy(a.niebla); niebla.density = a.espesa; sol.intensity = a.sol; contraluz.intensity = a.contra; claro.value.copy(a.claro);
    }
  }

  /** Alguien de la fila, tomado de la cuerda. */
  private enFila(i: number, x: number, t: number, extra: { anda?: number; farol?: number; agarra?: number; tirones?: Tiron[] } = {}): void {
    const { anda = 1, farol, agarra = 1, tirones = [] } = extra, adelanta = 0.3 + 0.05 * Math.sin(t * 2.9 + i * 2), cerca = Math.abs(((x + adelanta) / 5.5) % 1), poste = Math.max(0, 1 - Math.min(cerca, 1 - cerca) * 14);
    const toma = cuerdaEn(x + adelanta, t + 20, tirones.map((k) => ({ ...k, t: k.t + 20 }))).add(LUGAR); toma.y += 0.03 + 0.1 * poste; toma.z -= 0.05;
    this.fila[i]?.poner({ x: LUGAR.x + x, z: LUGAR.z + 0.04 * Math.sin(i * 3), rumbo: ESTE - 0.06 * Math.sin(i * 5), t, anda, toma, agarra, farol }, alturaParaje(x, 0));
  }

  // ---- En el paraje ----
  private marcha(t: number, pasa: (c: number) => boolean): Tiron[] {
    this.fila.forEach((_, i) => this.enFila(i, 3.2 - i * FILA + ANDA * t, t, { farol: i % 2 ? undefined : 1 }));
    if (pasa(0.2)) this.sonar('pasos', 1.4);
    return [];
  }
  private manos(t: number, pasa: (c: number) => boolean): Tiron[] {
    this.fila.forEach((_, i) => this.enFila(i, 3.6 - i * FILA + ANDA * t, t + 3, { farol: i % 2 ? undefined : 1 }));
    if (pasa(0.05)) this.sonar('cuerda', 1.3);
    return [];
  }
  /** El último suelta la cuerda, se aparta unos pasos y la niebla lo cubre. Su farol se apaga. */
  private suelta(t: number, pasa: (c: number) => boolean): Tiron[] {
    const tirones = [{ x: 0.6, t: SUELTA, fuerza: 0.3 }];
    this.fila.forEach((_, i) => { if (i < 4) this.enFila(i, 2.5 + (3 - i) * FILA + ANDA * t, t + 6, { farol: i % 2 ? undefined : 1, tirones }); });
    const gira = suave(SUELTA + 0.1, SUELTA + 1.0, t), sale = Math.max(0, t - SUELTA - 0.55), x = 0.25 + ANDA * Math.min(t, SUELTA) + 0.35 * suave(0, 0.8, t - SUELTA), z = -1.15 * sale - 0.15 * suave(0, 1, sale);
    const titila = t > APAGA - 0.7 ? 0.62 + 0.38 * Math.sin(t * 43) * Math.sin(t * 27) : 1, luz = titila * (1 - suave(APAGA - 0.1, APAGA + 0.12, t));
    const agarra = 1 - suave(SUELTA, SUELTA + 0.28, t), mano = cuerdaEn(x + 0.3, t + 20).add(LUGAR);
    this.fila[4]?.poner({ x: LUGAR.x + x, z: LUGAR.z + z, rumbo: mezcla(ESTE, Math.PI * 1.06, gira), t: t + 6, anda: mezcla(1, 0.35, suave(0.1, 0.5, t - SUELTA) * (1 - suave(0.5, 0.9, t - SUELTA))), toma: mano, agarra, farol: luz }, alturaParaje(x, z));
    this.paraje.boca.value.set(x - 0.1, 0.9, z + 0.75, suave(1.7, 2.9, t)); this.trazo = { cerca: mezcla(7, 5.5, suave(1.6, 2.7, t)), lejos: mezcla(26, 8.2, suave(1.6, 2.9, t)) };
    if (pasa(SUELTA - 0.35)) this.sonar('suelta', 1); if (pasa(APAGA - 0.3)) this.sonar('apaga', 0.7);
    return tirones;
  }
  /** A lo lejos hay alguien. Luego, alguien más. Los viajeros se detienen y tapan sus faroles. */
  private silueta(t: number, pasa: (c: number) => boolean): Tiron[] {
    const quieta = suave(VEN, VEN + 0.45, t), avance = t < VEN ? t : VEN + 0.25 * (1 - Math.exp(-(t - VEN) * 4)), tapa = mezcla(1, 0.24, suave(VEN + 0.5, VEN + 1.5, t)), tirones = [{ x: 4, t: VEN, fuerza: 0.05 }];
    this.fila.forEach((_, i) => { if (i < 4) this.enFila(i, 5.4 - i * FILA + ANDA * avance, avance + 9 + 0.5 * quieta * (t - avance), { anda: 1 - quieta, farol: i % 2 ? undefined : tapa, tirones }); });
    this.paraje.asoman.value = Math.max(0.01, t); this.paraje.densa.value = 0.4; this.paraje.fondo.value = 1 + 0.75 * suave(0.2, 2.2, t);
    if (pasa(VEN)) this.sonar('pisada', 0.4, 0.85); if (pasa(2.6)) this.sonar('aliento', 0.28);
    return tirones;
  }
  /** Alguien cruza sin cuerda: la niebla se aparta de su acero. */
  private acero(t: number, pasa: (c: number) => boolean): Tiron[] {
    const heroe = this.c.heroes.get(QUIEN), figura = this.c.figuras[QUIEN]; if (!heroe || !figura) return [];
    const x = -4.0 + 0.12 * t, z = -3.4 - 1.25 * t; figura.position.set(LUGAR.x + x, alturaParaje(x, z), LUGAR.z + z); heroe.mirar(Math.PI - 0.1, this.previo < 0); heroe.caminar(1.26); figura.updateMatrixWorld(true);
    heroe.lugar(HUESO, this.metal.en); this.metal.k = 1; this.luzAcero.fuerza = 40; this.c.sol.intensity = 0.12; this.c.contraluz.intensity = 1.5; this.paraje.claro.value.set(x, 1.3, z - 2.5, 3.4);
    this.brilla.visible = true; this.brilla.position.set(LUGAR.x + x - 0.3, 1.35, LUGAR.z + z); this.brilla.material.uniforms.uK.value = 0.9 + 0.04 * Math.sin(t * 3.1); this.brilla.material.uniforms.uT.value = t;
    if (pasa(0.05)) this.sonar('filo', 0.35);
    return [];
  }

  // ---- En el pueblo ----
  private ciudad(t: number, pasa: (c: number) => boolean): Tiron[] { if (pasa(0.1)) { if (!this.c.calma.matches) this.c.tormenta.caer(-7.5, 14.5); this.sonar('trueno', 0.7); } void t; return []; }
  private campana(t: number, pasa: (c: number) => boolean): Tiron[] {
    this.tocar(t, TANIDOS); TANIDOS.forEach((c) => { if (pasa(c)) this.sonar('campana', 0.9); });
    return [];
  }
  /** La campana se mece y, en cada golpe, su sonido sale en ondas. */
  private tocar(t: number, golpes: number[], lejos = 1): void {
    const { campana } = this.c, periodo = golpes.length > 1 ? golpes[1] - golpes[0] : 2.3; campana.rotation.x = 0.5 * Math.cos(((t - golpes[0]) / periodo) * Math.PI * 2);
    const ultimo = golpes.findLast((g) => t >= g); this.onda.visible = ultimo !== undefined; if (ultimo === undefined) return;
    this.onda.position.copy(campana.position); this.onda.position.y -= 0.6; this.onda.material.uniforms.uS.value = t - ultimo; this.onda.scale.setScalar(lejos);
  }
  /** La niebla llega al otro lado del puente, quiere cruzar y la campana la detiene. */
  private puente(t: number, pasa: (c: number) => boolean): Tiron[] {
    const u = this.muro.material.uniforms, llega = mezcla(0, 1, suave(-1.2, FRENA - 0.2, t)), rechaza = suave(0, 0.5, t - FRENA) * Math.exp(-Math.max(0, t - FRENA) * 0.5);
    this.muro.visible = true; this.trazo = { cerca: 16, lejos: 23 }; u.uAvance.value = llega - 0.42 * rechaza; u.uPulso.value = t - FRENA;
    if (pasa(FRENA - 1.25)) this.sonar('niebla', 0.55); if (pasa(FRENA - 0.12)) this.sonar('campana', 0.6);
    return [];
  }
  private lago(t: number, pasa: (c: number) => boolean): Tiron[] {
    const x = mezcla(33.5, 31.2, t / 4), z = mezcla(-14.5, -17, t / 4), rumbo = Math.atan2(-2.3, -2.5), y = NIVEL_AGUA - 0.02 + 0.03 * Math.sin(t * 1.4);
    this.barca.visible = true; this.barca.position.set(x, y - NIVEL_AGUA + 0.02, z); this.barca.rotation.set(0.02 * Math.sin(t * 1.1), rumbo + Math.PI / 2, 0.03 * Math.sin(t * 1.4 + 1), 'YXZ');
    this.barquero?.poner({ x: x + 0.5, z: z + 0.5, rumbo, t, anda: 0, farol: 1 }, y + 0.06);
    if (pasa(0.1)) this.sonar('orilla', 1.6);
    return [];
  }
  /** Junta los tallos con la izquierda y los corta por abajo con la hoz: arma el golpe despacio, corta rápido y regresa. */
  private siega(t: number, pasa: (c: number) => boolean): Tiron[] {
    const { x, z, rumbo } = SIEGA, y = piso(x, z), f = new THREE.Vector3(Math.sin(rumbo), 0, Math.cos(rumbo)), d = new THREE.Vector3(-f.z, 0, f.x);
    const ultimo = CORTES.findLast((c) => t >= c - 0.6) ?? CORTES[0], u = t - ultimo, va = suave(-0.13, 0.1, u) * (1 - suave(0.24, 0.62, u)), jala = suave(0, 0.3, u) * (1 - suave(0.35, 0.75, u)); // `va` cruza la hoz de derecha a izquierda
    const mano = new THREE.Vector3(x, y + 0.6 - 0.1 * va, z).addScaledVector(f, 0.5 + 0.08 * Math.sin(va * Math.PI)).addScaledVector(d, mezcla(0.4, -0.04, va)), junta = new THREE.Vector3(x, y + 0.98 + 0.05 * jala, z).addScaledVector(f, 0.56 - 0.12 * jala).addScaledVector(d, -0.14);
    this.segador?.poner({ x, z, rumbo, t: 0.35 * t, anda: 0, inclina: 0.62 + 0.05 * va - 0.04 * jala, toma: mano, sujeta: junta });
    this.hoz.visible = this.tallos.visible = true; this.segador?.mano(this.hoz.position); this.hoz.rotation.set(0.25, rumbo - 0.7 + 1.1 * va, 0, 'YXZ');
    this.tallos.position.set(x + f.x * 0.75, y - 0.05, z + f.z * 0.75);
    this.tallos.children.forEach((c, i) => { const corta = CORTES[Math.floor(i / 7)] + 0.02 * (i % 7), k = suave(0, 0.8, t - corta) ** 1.6, lado = Math.atan2(-d.x, -d.z) + 0.5 * Math.sin(i * 2.4); c.rotation.set(k * 1.42 * Math.cos(lado) + 0.06 * Math.sin(i * 3 + t * 1.7), i, -k * 1.42 * Math.sin(lado) + 0.05 * Math.sin(i * 5 + t * 1.3), 'XZY'); });
    this.ayudante?.poner({ x: 12.7 - 0.5 * t, z: 12.1 + 0.62 * t, rumbo: -0.68, t });
    CORTES.forEach((c, i) => { if (pasa(c - 0.12)) this.sonar('siega', 0.9, i ? 1.06 : 1); });
    return [];
  }
  /** Todo el pueblo a oscuras, salvo los faroles de las puertas. */
  private dormir(si: boolean): void {
    const { lamparas, puertas, lumbre } = this.c, ventana = this.c.mats.ventana as THREE.MeshStandardMaterial;
    if (si && !this.despierto) {
      this.despierto = { lamparas: new Map(lamparas.filter((l) => !puertas.includes(l.en)).map((l) => [l, l.fuerza])), ventana: ventana.emissiveIntensity, lumbre: lumbre.value };
      for (const l of this.despierto.lamparas.keys()) l.fuerza = 0; ventana.emissiveIntensity = 0.05; lumbre.value = 0;
    } else if (!si && this.despierto) {
      const d = this.despierto; this.despierto = null; for (const [l, fuerza] of d.lamparas) l.fuerza = fuerza; ventana.emissiveIntensity = d.ventana; lumbre.value = d.lumbre;
    }
  }
  /** En nueve puertas sigue encendido un farol. */
  private faroles(t: number): Tiron[] {
    this.dormir(true);
    this.esperan.forEach((h, i) => { h.visible = true; h.material.uniforms.uK.value = 1 + 0.05 * Math.sin(t * 5.3 + i * 2) + 0.03 * Math.sin(t * 13 + i); h.material.uniforms.uT.value = t + i * 3; });
    return [];
  }
  /** Van llegando a la taberna con sus faroles. */
  private muelle(t: number, pasa: (c: number) => boolean): Tiron[] {
    const g = (14 * Math.PI) / 180;
    this.fila.slice(0, 4).forEach((v, i) => { const s = -0.75 - [0, 1.25, 3.4, 4.5][i] + ANDA * t, lado = [0.32, -0.38, 0.1, -0.3][i]; const x = 24.2 + Math.cos(g) * s + Math.sin(g) * lado, z = -1.05 - Math.sin(g) * s + Math.cos(g) * lado; v.poner({ x, z, rumbo: ESTE + g, t: t + i, farol: i % 2 ? undefined : 1 }); });
    if (pasa(0.3)) this.sonar('taberna', 1.2);
    return [];
  }

  /** La hoz y los tallos que caen con ella. */
  private segar(): void {
    const hierro = new THREE.MeshStandardMaterial({ color: '#8f9aa3', roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide }), palo = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 0.9 });
    const hoja = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.013, 4, 18, Math.PI * 1.15).scale(1, 1, 0.45).rotateX(-Math.PI / 2).translate(0, 0, 0.24), hierro), mango = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.17, 7).rotateX(Math.PI / 2), palo); this.hoz.add(hoja, mango);
    const verde = new THREE.MeshStandardMaterial({ color: '#3c5a4c', roughness: 0.9 }), pardo = new THREE.MeshStandardMaterial({ color: '#6e3c1a', roughness: 0.9 }), a = sembrar(91);
    for (let i = 0; i < 14; i++) {
      const alto = 1.5 + a() * 0.5, tallo = new THREE.Group(), r = 0.3 * Math.sqrt(a()), g = a() * 7; tallo.position.set(Math.sin(g) * r, 0, Math.cos(g) * r);
      tallo.add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, alto, 5).translate(0, alto / 2, 0), verde), new THREE.Mesh(new THREE.ConeGeometry(0.03, alto * 0.85, 4).scale(1, 1, 0.25).translate(0.02, alto * 0.42, 0), verde));
      if (i % 2) tallo.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.13, 3, 7).translate(0, alto, 0), pardo)); this.tallos.add(tallo);
    }
    for (const o of [this.hoz, this.tallos]) { entintar(o); o.visible = false; }
  }
  /** El banco de niebla que espera al otro lado del arroyo. */
  private levantar(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.c.reloj, uAvance: { value: 0 }, uPulso: { value: -1 } },
      vertexShader: /* glsl */ `varying vec3 vP; varying float vFila; uniform float uT, uAvance; ${RUIDO}
        void main(){ vec3 p = position; vFila = uv.y; float puente = exp(-pow((p.x + 2.) / 2.6, 2.)); // donde está el puente se adelanta
          p.z += mix(9., 0., uAvance) * (1. - .25 * vFila) - puente * 1.7 * uAvance * (1. - vFila) + 1.2 * (r(vec2(p.x * .25, vFila * 3. + uT * .12)) - .5); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vP; varying float vFila; uniform float uT, uAvance, uPulso; ${RUIDO}
        void main(){
          float s = vFila * 9.7, w = r(vec2(vP.x * .16 + s, uT * .05)) * 2.8, lomo = abs(sin(vP.x * .22 + w + s + uT * .10)) * .46 + abs(sin(vP.x * .56 - w * 1.4 - uT * .17 + s * 2.)) * .34 + abs(sin(vP.x * 1.3 + w * 2. + uT * .30)) * .20;
          float alto = mix(1.5, 9.5, vFila) * (.55 + .62 * lomo) * mix(.45, 1., uAvance), d = alto - vP.y; if (d < 0.) discard;
          vec3 c = mix(vec3(.108, .262, .275), vec3(.030, .098, .118), vFila) * (1. - .20 * step(.45, d) - .20 * step(1.3 + vFila, d) - .15 * step(3.2, d));
          c += vec3(.10, .21, .20) * smoothstep(.16, .0, d) * (1. - .5 * vFila);
          c *= .78; float onda = uPulso * 8.5 - length(vec2(vP.x + 2., vP.y)) - 1.5 * r(vP.xy * .8); c += (vec3(1., .57, .17) * smoothstep(1.1, 0., abs(onda)) * .8 + vec3(.42, .23, .06) * smoothstep(-.4, .6, onda)) * exp(-max(0., uPulso) * 1.15) * step(0., uPulso) * (1. - .4 * vFila); // la voz de la campana la tiñe de dorado
          gl_FragColor = vec4(c, mix(.80, .97, step(.35, d)) * smoothstep(0., .10, d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const filas = 6, pos: number[] = [], uv: number[] = [], ind: number[] = [], n = 90;
    for (let f = filas - 1; f >= 0; f--) { const k = f / (filas - 1), o = pos.length / 3; for (let i = 0; i <= n; i++) for (const y of [-1.6, 13]) { const x = -46 + (i / n) * 92; pos.push(x, y, 13.4 + k * 12 + 0.006 * x * x * (1 - k)); uv.push(i / n, k); } for (let i = 0; i < n; i++) { const a = o + i * 2; ind.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
    const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; malla.renderOrder = 3; malla.visible = false; return malla;
  }
  /** Las ondas que salen de la campana, a pincel. */
  private resonancia(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform float uS; ${RUIDO}
        void main(){ float d = length(vP), a = atan(vP.y, vP.x), k = 0.;
          for (int i = 0; i < 3; i++) { float s = uS - float(i) * .16; if (s < 0.) continue; float radio = .45 + 4.6 * s, corta = smoothstep(.30, .62, r(vec2(cos(a), sin(a)) * 1.7 + float(i) * 9. + 3.)), grueso = mix(.050, .016, min(1., s * .8)) * corta; if (grueso < .002) continue; k += (1. - smoothstep(grueso * .6, grueso, abs(d - radio))) * exp(-s * 1.35) * (1. - .28 * float(i)) * (.35 + .65 * corta); }
          if (k <= .004) discard; gl_FragColor = vec4(vec3(1., .62, .22) * k * .75, 1.); }`,
    });
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), m); malla.frustumCulled = false; malla.renderOrder = 4; malla.visible = false; return malla;
  }
}
