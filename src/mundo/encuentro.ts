import * as THREE from 'three';
import guion from '../datos/escenas/encuentro.json';
import type { Sonido } from '../musica.ts';
import { CERCA, FORMACION, formar, JEFE, puestos, VUELVEN, type Puesto } from '../reglas/encuentro.ts';
import { ANCHO, camino, celdaEn, centro, clave, distancia, RADIO, type Celda } from '../reglas/hexagonos.ts';
import { HUESO, type Efectos } from './efectos.ts';
import { encuadrar, type Encuadre } from './encuadre.ts';
import { BANDA } from './grupo.ts';
import type { Heroe } from './heroe.ts';
import { piso } from './terreno.ts';
import { modeloRival } from './exterior.ts';
import { MarcasMapa } from './marcha.ts';

const VAHO = new THREE.Color('#2f7f86'), ROJO = new THREE.Color('#e8563e'), CLARO = new THREE.Color('#ece7da');
const PASO = { jefe: 1.54 / 1.05, bandido: 1.45 / 0.92 }, TONOS = [1, 1.122, 1.335, 1.498]; // metros por segundo al andar, y la altura a la que suena cada acero
const GOLPES = [0.42, 0.74, 1.06], SILBA = 1.52; // cuándo pega el asta y cuándo silba, en arte3d/habilidades_bandidos.py

type Bandido = { puesto: Puesto; heroe: Heroe; raiz: THREE.Group };
/** Alguien que va de camino: por dónde, a qué velocidad, y qué hace al llegar. */
type Marcha = { raiz: THREE.Object3D; heroe?: Heroe; puntos: THREE.Vector3[]; va: number; lleva: number; llega: () => void };
type Reparto = {
  camara: THREE.PerspectiveCamera; escena: THREE.Scene; efectos: Efectos; figuras: THREE.Object3D[]; heroes: Map<number, Heroe>; libres: Map<string, Celda>; quieto: { matches: boolean };
  /** Dibuja el contorno de esas casillas. */
  cuadricula: (celdas: Celda[]) => THREE.LineSegments;
  /** Prepara lo nuevo para que no trabe el primer cuadro en que sale. */
  compilar: () => Promise<void>;
  /** Coloca la vista de juego en ese punto. */
  asentar: (p: THREE.Vector3) => void;
};
export type Paso = 'escena' | 'listo';
const SE_DETIENE = 1.1; // lo que el jefe mira al grupo antes de llamar a los suyos
const punto = (c: Celda) => { const [x, z] = centro(c); return new THREE.Vector3(x, piso(x, z), z); };
const rumbo = (de: THREE.Vector3, a: THREE.Vector3) => Math.atan2(a.x - de.x, a.z - de.z);

/** La banda le sale al paso al grupo en la plazoleta, y todos quedan en sus casillas para empezar la misión. */
export class Encuentro {
  estado: 'lejos' | 'escena' | 'listo' = 'lejos';
  /** Avisa al empezar y cuando todo está en su lugar. */
  alCambiar: (p: Paso) => void = () => {};
  sonar: (s: Sonido, fuerza: number, rapidez?: number) => void = () => {};
  /** Cuenta lo que se ve, y dice cuánto tarda en contarlo: ninguna toma termina antes. */
  narrador: { decir: (texto: string) => void; tarda: (texto: string) => number } = { decir: () => {}, tarda: () => 0 };
  /** A quién alumbra la luz del juego mientras dura la escena. */
  alumbra: THREE.Vector3 | null = null;
  private banda: Bandido[] = [];
  private marchas: Marcha[] = [];
  private luego: { en: number; hace: () => void }[] = [];
  private edad = 0;
  private corte = 0; // cuándo empezó la toma
  private toma: Encuadre = guion.tomas.llega;
  private tiembla = 0;
  private tablero = new THREE.Group();
  private rivales?: MarcasMapa;
  private cargada = false;
  /** Quiénes pelean, por su lugar en la fila. La escena es de los cuatro; al tablero entran solo ellos. Se elige antes de `cargar`. */
  pelean: number[];
  /** Quienes no están en el tablero. */
  readonly fuera = new Set<number>();
  constructor(private r: Reparto) { this.pelean = r.figuras.map((_, i) => i); this.tablero.visible = false; r.escena.add(this.tablero); }

  /** Trae a la banda. Mientras no esté, el grupo puede seguir caminando. */
  async cargar(): Promise<void> {
    const { escena, libres, cuadricula, compilar } = this.r, cuantos = this.pelean.length;
    const [jefe, bandido] = await Promise.all([modeloRival(BANDA.jefe), modeloRival(BANDA.bandido)]); let usado = false;
    this.banda = puestos(cuantos).map((puesto) => {
      const heroe = puesto.quien === 'jefe' ? jefe : usado ? bandido.copia() : bandido, raiz = new THREE.Group(); usado ||= puesto.quien === 'bandido';
      raiz.add(heroe.modelo); raiz.position.copy(punto(puesto.sale)); escena.add(raiz); return { puesto, heroe, raiz };
    });
    this.rivales = new MarcasMapa(this.banda.map((b) => b.raiz.position), true);
    escena.add(this.rivales);
    const [cx, cz] = guion.centro, zona = [...libres.values()].filter((c) => { const [x, z] = centro(c); return Math.hypot(x - cx, (z - cz) * 1.25) < 11.5; });
    const anillo = new THREE.RingGeometry(RADIO * 0.70, RADIO * 0.84, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), casillas = [...FORMACION.slice(0, cuantos), ...this.banda.map((b) => b.puesto.va)];
    const marcas = new THREE.InstancedMesh(anillo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), casillas.length);
    casillas.forEach((c, i) => { marcas.setMatrixAt(i, new THREE.Matrix4().setPosition(punto(c).add(new THREE.Vector3(0, 0.1, 0)))); marcas.setColorAt(i, i < cuantos ? CLARO : ROJO); });
    marcas.frustumCulled = false; marcas.renderOrder = 3; const lineas = cuadricula(zona); lineas.visible = true; lineas.renderOrder = 3; this.tablero.add(lineas, marcas);
    await compilar(); for (const b of this.banda) b.raiz.visible = false;
    this.cargada = true;
  }
  /** ¿Ya se trajo a la banda? */
  get preparada(): boolean { return this.cargada; }
  /** ¿Ya está el grupo lo bastante cerca para que salgan? */
  toca(c: Celda): boolean { return this.cargada && this.estado === 'lejos' && distancia(c, JEFE) <= CERCA; }

  empezar(): void {
    this.fuera.clear(); this.estado = 'escena'; this.edad = this.tiembla = 0; this.luego = []; this.marchas = []; this.tablero.visible = false;
    if (this.r.quieto.matches) { this.terminar(); return; }
    this.alCambiar('escena');
    const { figuras, heroes, efectos } = this.r, [jefe, ...otros] = this.banda, frente = punto(FORMACION[0]), lugar = formar(this.pelean, figuras.length), { narracion: cuenta } = guion, { narrador } = this;
    for (const b of this.banda) { b.raiz.visible = false; b.raiz.position.copy(punto(b.puesto.sale)); b.heroe.reposar(true); }
    figuras.forEach((f, i) => { const h = heroes.get(i), fin = FORMACION[lugar[i]]; h?.caminar(ANCHO); this.marchar(f, h, this.ruta(celdaEn(f.position.x, f.position.z), fin, f.position), ANCHO, () => { h?.caminar(0); h?.mirar(rumbo(punto(fin), punto(JEFE))); }); });
    // El jefe sale solo, pega tres veces con el asta y silba.
    this.cortar(guion.tomas.llega); this.alumbra = jefe.raiz.position; narrador.decir(cuenta.llega);
    const para = Math.max(this.sale(jefe, PASO.jefe, 'caminar', frente) + 0.25, narrador.tarda(cuenta.llega)), llega = para + SE_DETIENE, silba = llega + SILBA, salen = Math.max(silba + 0.95, para + narrador.tarda(cuenta.llama));
    this.despues(para, () => { this.cortar(guion.tomas.llama); narrador.decir(cuenta.llama); });
    this.despues(llega, () => jefe.heroe.hacer('llamar'));
    for (const t of GOLPES) this.despues(llega + t, () => { const p = jefe.raiz.position.clone().add(new THREE.Vector3(0.45, 0, 0.3)); efectos.onda(p, 1.1, 0.5, HUESO, 0.5); efectos.soltar({ n: 8, en: p, abre: 1.4, rapidez: [0.5, 1.6], color: VAHO, tam: 0.09, dura: [0.4, 0.8], cae: 1.5, tapa: 0.6 }); this.tiembla = 0.03; this.sonar('asta', 0.9); });
    this.despues(silba, () => { const p = jefe.raiz.position; efectos.voces(p.clone().setY(p.y + 1.95), rumbo(p, frente), 5, 0.6, HUESO); this.sonar('silbido', 0.8); });
    // Los demás aparecen entre la niebla.
    this.despues(salen, () => { this.cortar(guion.tomas.banda); narrador.decir(cuenta.banda); this.alumbra = punto(otros[0].puesto.va); });
    let ultimo = salen + narrador.tarda(cuenta.banda) - 0.35;
    otros.forEach((b, i) => { const t = salen + 0.1 + i * 0.16; ultimo = Math.max(ultimo, t + this.largo(b) / PASO.bandido); this.despues(t, () => this.sale(b, PASO.bandido, 'sigilo', frente)); });
    this.despues(ultimo + 0.35, () => { this.cortar(guion.tomas.frente); this.alumbra = frente; narrador.decir(cuenta.frente); TONOS.slice(0, figuras.length).forEach((k, i) => this.despues(this.edad + 0.25 + i * 0.22, () => this.sonar('acero', 0.5, k))); });
    this.despues(ultimo + 0.35 + Math.max(4, narrador.tarda(cuenta.frente)), () => this.terminar());
  }
  /** Deja a todos en su casilla, con el tablero a la vista. También sirve para saltarse la escena. */
  terminar(): void {
    const { figuras, heroes, camara, asentar } = this.r, jefe = punto(JEFE), frente = punto(FORMACION[0]), lugar = formar(this.pelean, figuras.length);
    this.marchas = []; this.luego = []; this.tiembla = 0; this.alumbra = punto(this.banda[1].puesto.va);
    // Quien no pelea se queda con el primero, sin verse: así la vista y el mapa no lo siguen a otra parte.
    figuras.forEach((f, i) => { const pelea = this.pelean.includes(i); if (!pelea) this.fuera.add(i); f.position.copy(pelea ? punto(FORMACION[lugar[i]]) : frente); heroes.get(i)?.caminar(0); heroes.get(i)?.mirar(rumbo(f.position, jefe)); });
    for (const { puesto, heroe, raiz } of this.banda) { raiz.visible = true; raiz.position.copy(punto(puesto.va)); heroe.reposar(); heroe.mirar(rumbo(raiz.position, frente)); }
    this.estado = 'listo'; this.tablero.visible = true; camara.clearViewOffset(); const [x, z] = guion.centro; asentar(new THREE.Vector3(x, piso(x, z), z)); this.alCambiar('listo');
  }
  /** Regresa al grupo unos pasos y vuelve a empezar. */
  repetir(): void { const lugar = formar(this.pelean, this.r.figuras.length); this.r.figuras.forEach((f, i) => { f.position.copy(punto(VUELVEN[lugar[i]])); this.r.heroes.get(i)?.mirar(-Math.PI / 2, true); }); this.empezar(); }

  private cortar(t: Encuadre): void { this.toma = t; this.corte = this.edad; }
  private despues(en: number, hace: () => void): void { this.luego.push({ en, hace }); }
  /** El camino por las casillas libres, empezando donde está parado. */
  private ruta(de: Celda, a: Celda, desde = punto(de)): THREE.Vector3[] { return [desde.clone(), ...(camino(de, a, (c) => this.r.libres.has(clave(c))) ?? [a]).map(punto)]; }
  private largo({ puesto: { sale, va } }: Bandido): number { const p = this.ruta(sale, va); return p.slice(1).reduce((s, q, i) => s + q.distanceTo(p[i]), 0); }
  private marchar(raiz: THREE.Object3D, heroe: Heroe | undefined, puntos: THREE.Vector3[], va: number, llega: () => void): void { this.marchas.push({ raiz, heroe, puntos, va, lleva: 0, llega }); }
  /** Un rival aparece entre un jirón de niebla y camina a su casilla. Devuelve en cuántos segundos llega. */
  private sale(b: Bandido, va: number, modo: string, frente: THREE.Vector3): number {
    const p = this.ruta(b.puesto.sale, b.puesto.va); b.raiz.visible = true; b.raiz.position.copy(p[0]); b.heroe.mirar(rumbo(p[0], p[1]), true); b.heroe.hacer(modo, modo);
    this.r.efectos.vapor(p[0], 0.8, 2, 1.5, VAHO);
    this.marchar(b.raiz, b.heroe, p, va, () => { b.heroe.reposar(); b.heroe.mirar(rumbo(b.raiz.position, frente)); });
    return this.largo(b) / va;
  }

  /** ¿Hay alguien de la banda a la vista? Sirve para rehacer las sombras. */
  get mueve(): boolean { return this.estado === 'escena'; }
  /** El mapa solo muestra a la banda una vez que se ha revelado en la plaza. */
  verMapa(mapa: boolean): void {
    this.tablero.visible = this.estado === 'listo' && !mapa;
    this.rivales?.mostrar(this.estado === 'listo' && mapa);
  }
  actualizar(dt: number, mira: THREE.Vector3): void {
    if (this.estado === 'lejos') return;
    for (const b of this.banda) if (b.raiz.visible) b.heroe.actualizar(dt, !this.r.quieto.matches);
    if (this.estado !== 'escena') return;
    this.edad += dt; this.tiembla *= Math.exp(-dt * 7);
    for (const l of this.luego.filter((x) => x.en <= this.edad)) { if (!this.luego.includes(l)) continue; this.luego.splice(this.luego.indexOf(l), 1); l.hace(); }
    for (const m of [...this.marchas]) {
      m.lleva += m.va * dt; let falta = m.lleva, i = 1;
      while (i < m.puntos.length && falta > m.puntos[i].distanceTo(m.puntos[i - 1])) falta -= m.puntos[i].distanceTo(m.puntos[i++ - 1]);
      if (i >= m.puntos.length) { m.raiz.position.copy(m.puntos.at(-1)!); this.marchas.splice(this.marchas.indexOf(m), 1); m.llega(); continue; }
      const a = m.puntos[i - 1], b = m.puntos[i]; m.raiz.position.lerpVectors(a, b, falta / a.distanceTo(b)); m.heroe?.mirar(rumbo(a, b));
    }
    if (this.mueve) { encuadrar(this.r.camara, this.toma, this.edad - this.corte, false, this.tiembla, 1.35); mira.set(...(this.toma.mira as [number, number, number])); }
  }
}
