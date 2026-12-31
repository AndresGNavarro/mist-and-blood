import * as THREE from 'three';
import guion from '../datos/escenas/farolero.json';
import plaza from '../datos/escenas/encuentro.json';
import { FORMACION, formar } from '../reglas/encuentro.ts';
import { acechan, CAE } from '../reglas/faroleros.ts';
import type { Celda } from '../reglas/hexagonos.ts';
import { desarmar } from './desarmar.ts';
import { HUESO } from './efectos.ts';
import { encuadrar, type Encuadre } from './encuadre.ts';
import type { Aparte, Paso, Reparto } from './encuentro.ts';
import { modeloRival } from './exterior.ts';
import { Farol } from './farol.ts';
import { BANDA, NIEBLA } from './grupo.ts';
import type { Heroe } from './heroe.ts';
import { MarcasMapa } from './marcha.ts';
import type { Mesa } from './pool/sonido.ts';
import { SONIDO, voz } from './sonido_farolero.ts';
import { punto, rumbo, tablero } from './tablero.ts';
import { piso } from './terreno.ts';
import { Velo } from './velo.ts';

const VAHO = new THREE.Color('#2f7f86');
// Los segundos de arte3d/caida_bandido.py y arte3d/habilidades_farolero.py.
const RODILLAS = [0.62, 1.02], SUELTA = 1.55, AVANZA = 0.56 / 1.30, SE_TAPA = 1.62, ALETAZO = 0.8, SALTA = [0.5, 0.98], PICA = 1;
const CLIPS = ['cae', 'rendido', 'nota', 'arrastra', 'implora', 'encoge'], CAIDA = `${import.meta.env.BASE_URL}heroes/caida_bandido.glb`;
const suave = (k: number) => k * k * (3 - 2 * k), acelera = (k: number) => k * k;

const OCULTO = { asoma: 0, claro: 0, bruma: 0, abre: 0 }, A_LA_VISTA = { asoma: 1, claro: 1, bruma: 0, abre: 0 };

type Criatura = { heroe: Heroe; raiz: THREE.Group; va: Celda; farol: Farol; velo: Velo };
type Tramo = { de: number; dura: number; hace: (k: number) => void };

/** «La luz»: cae el último bandido, llega El Farolero y empieza la segunda fase. */
export class Llegada implements Aparte {
  estado: 'lejos' | 'escena' | 'listo' = 'lejos';
  alCambiar: (p: Paso) => void = () => {};
  sonar: Mesa = { suena: () => {}, agacha: () => {}, tensa: () => {} };
  /** Lo que se detiene al saltarse la escena. */
  callar: () => void = () => {};
  narrador: { decir: (texto: string) => void; tarda: (texto: string) => number } = { decir: () => {}, tarda: () => 0 };
  alumbra: THREE.Vector3 | null = null;
  /** Dónde cayó de verdad el último bandido: ahí se queda la primera criatura. */
  cae: Celda = CAE;
  /** El jefe mira desde su lugar cómo cae el último de los suyos. En la siguiente toma ya no está, y nadie lo dice. */
  jefe: THREE.Object3D | null = null;
  private bandido!: { heroe: Heroe; raiz: THREE.Group; arma: ReturnType<typeof desarmar> };
  private criaturas: Criatura[] = [];
  private luego: { en: number; hace: () => void }[] = [];
  private tramos: Tramo[] = [];
  private edad = 0;
  private corte = 0;
  private toma: Encuadre = guion.tomas.cae;
  private tiembla = 0;
  private marcas = new THREE.Group();
  private rivales?: MarcasMapa;

  constructor(private r: Reparto, private pelean: number[]) { this.marcas.visible = false; }

  async cargar(): Promise<void> {
    const { escena, efectos, libres, cuadricula, compilar } = this.r, puestos = acechan(this.pelean.length, this.cae);
    const [heroe, primero] = await Promise.all([modeloRival(BANDA.bandido), modeloRival(NIEBLA.farolero)]);
    for (const c of CLIPS) await heroe.aprender(c, CAIDA);
    const raiz = new THREE.Group().add(heroe.modelo), arma = desarmar(heroe.modelo, 'manoR'); this.bandido = { heroe, raiz, arma };
    const modelos = puestos.map((_, i) => (i ? primero.copia() : primero));
    this.criaturas = modelos.map((h, i) => {
      const g = new THREE.Group().add(h.modelo), velo = new Velo(g, h.modelo, i);
      g.position.copy(punto(puestos[i].va)); escena.add(g); return { heroe: h, raiz: g, va: puestos[i].va, farol: new Farol(h, efectos), velo };
    });
    this.marcas.add(tablero(plaza.centro, libres.values(), cuadricula, FORMACION.slice(0, this.pelean.length), puestos.map((p) => p.va))); this.rivales = new MarcasMapa(this.criaturas.map((c) => c.raiz.position), true);
    escena.add(raiz, arma.suelto, this.marcas, this.rivales); await compilar();
    raiz.visible = arma.suelto.visible = false; for (const c of this.criaturas) c.raiz.visible = false;
  }

  empezar(): void {
    this.estado = 'escena'; this.edad = this.tiembla = 0; this.luego = []; this.tramos = []; this.marcas.visible = false;
    if (this.r.quieto.matches) { this.terminar(); return; }
    this.alCambiar('escena');
    const { efectos, figuras, heroes } = this.r, { bandido: b, narrador, sonar } = this, [f, ...otras] = this.criaturas, { narracion: dice, tomas } = guion;
    const cae = punto(CAE), acecha = new THREE.Vector3(guion.acecha[0], piso(guion.acecha[0], guion.acecha[1]), guion.acecha[1]), frente = punto(FORMACION[0]), haciaLuz = rumbo(cae, acecha), haciaGrupo = rumbo(cae, frente);
    figuras.forEach((g, i) => { if (this.pelean.includes(i)) heroes.get(i)?.mirar(rumbo(g.position, cae)); });
    for (const c of this.criaturas) { c.raiz.visible = false; c.heroe.reposar(true); c.farol.brillo = 0; c.velo.poner(OCULTO); }
    b.raiz.visible = true; b.raiz.position.copy(cae); b.heroe.reposar(true); b.heroe.mirar(haciaGrupo, true); b.arma.poner(true);
    f.raiz.position.copy(acecha); f.heroe.mirar(rumbo(acecha, cae), true);
    const compas = (de: number) => ({ en: (t: number, hace: () => void) => this.despues(de + t, hace), ritmo: 1 }), toca = (de: number) => voz(compas(de), sonar).toca;

    if (this.jefe) this.jefe.visible = true;
    // 1. El último bandido cae de rodillas y suelta el podón.
    this.cortar(tomas.cae); this.alumbra = cae; narrador.decir(dice.cae);
    const golpe = 0.35; this.despues(golpe, () => b.heroe.hacer('cae', 'rendido'));
    for (const [i, t] of RODILLAS.entries()) this.despues(golpe + t, () => { efectos.polvo(cae, 10, 0.4); this.tiembla = 0.008; toca(this.edad)(0, 'pisada', 0.7 + 0.2 * i, { rapidez: 0.85 }); });
    toca(golpe)(0.05, 'ladron_jadeo', 0.6); this.despues(golpe + SUELTA, () => this.soltar(golpe + SUELTA));

    // 2. Detrás de él se enciende una luz, a la altura de una persona.
    const luz = Math.max(golpe + 3.1, narrador.tarda(dice.cae));
    this.despues(luz, () => { if (this.jefe) this.jefe.visible = false; this.cortar(tomas.luz); narrador.decir(dice.luz); });
    const prende = luz + 0.9; this.encender(f, prende, 1.4); toca(prende)(0, 'bestia_farol', 0.4, { valle: 0.15 });
    this.despues(prende + 0.7, () => b.heroe.hacer('nota', 'nota')); this.despues(prende + 0.6, () => f.heroe.hacer('senuelo', 'senuelo')); this.despues(prende + 0.7 + 1.45, () => b.heroe.sostener(20));

    // 3. Voltea y se arrastra hacia ella. La luz se mece sin acercarse.
    const llama = luz + Math.max(4.2, narrador.tarda(dice.luz)), gatea = 3.4, pide = llama + gatea, llega = cae.clone().addScaledVector(new THREE.Vector3(Math.sin(haciaLuz), 0, Math.cos(haciaLuz)), gatea * AVANZA);
    this.despues(llama, () => { this.cortar(tomas.llama); this.alumbra = b.raiz.position; b.heroe.sostener(0); b.heroe.hacer('arrastra', 'arrastra'); f.heroe.reposar(true); f.heroe.hacer('senuelo', 'senuelo'); narrador.decir(dice.llama); });
    SONIDO.senuelo(compas(llama), sonar); toca(llama)(0.2, 'ladron_jadeo', 0.5); toca(llama)(2.2, 'ladron_jadeo', 0.4); for (let t = 0.5; t < gatea; t += 0.65) toca(llama)(t, 'ladron_harapos', 0.35);
    this.tramo(llama, 1.1, (k) => b.heroe.mirar(haciaGrupo + (2 * Math.PI + haciaLuz - haciaGrupo) % (2 * Math.PI) * (0.55 + 0.45 * suave(k)), true));
    this.tramo(llama, gatea, (k) => b.raiz.position.lerpVectors(cae, llega, k));
    this.despues(pide, () => b.heroe.hacer('implora', 'implora'));

    // Mientras se acerca, detrás de la luz se adivina un bulto.
    this.tramo(llama + 0.8, gatea, (k) => f.velo.poner({ asoma: 0.42 * suave(k) }));

    // 4. La sombra crece dentro de la niebla, y las alas la apartan de un golpe.
    const alas = Math.max(pide + 1.5, llama + narrador.tarda(dice.llama)), abre = alas + 1.25;
    this.despues(alas, () => { this.cortar(tomas.alas); narrador.decir(''); this.alumbra = f.raiz.position; f.heroe.reposar(true); });
    this.tramo(alas, abre + 0.5 - alas, (k) => f.velo.poner({ asoma: 0.42 + 0.58 * suave(k), claro: 0.3 * acelera(k) }));
    this.tramo(abre + ALETAZO - 0.3, 0.55, (k) => f.velo.poner({ claro: 0.3 + 0.7 * suave(k) })); this.tramo(abre + ALETAZO - 0.12, 1.1, (k) => f.velo.poner({ abre: 1 - (1 - k) ** 2 }));
    this.despues(abre, () => f.heroe.hacer('desplegar')); SONIDO.desplegar(compas(abre), sonar);
    this.despues(abre + ALETAZO + 0.12 - SE_TAPA, () => b.heroe.hacer('encoge', 'encoge')); this.despues(abre + ALETAZO + 0.12 + 1.6, () => b.heroe.sostener(20));
    this.despues(abre + ALETAZO, () => { efectos.onda(f.raiz.position, 4.2, 0.7, HUESO, 0.5); efectos.polvo(f.raiz.position, 34, 1.4); efectos.polvo(b.raiz.position, 14, 0.6); this.tiembla = 0.05; });

    // 5. El picotazo, desde donde están los héroes. La sombra lo tapa y no se ve más.
    const pico = abre + 2.35, salta = pico + 0.55, blanco = llega.clone().add(new THREE.Vector3(Math.sin(haciaLuz), 0, Math.cos(haciaLuz)).multiplyScalar(guion.junto));
    this.despues(pico, () => { this.cortar(tomas.pico); this.alumbra = b.raiz.position; });
    this.despues(salta, () => f.heroe.hacer('golpe')); SONIDO.golpe(compas(salta), sonar);
    this.tramo(salta + SALTA[0], SALTA[1] - SALTA[0], (k) => { f.raiz.position.lerpVectors(acecha, blanco, acelera(k)); f.raiz.position.y += 0.7 * Math.sin(Math.PI * k); });
    this.despues(salta + PICA, () => { efectos.onda(llega, 3, 0.6, HUESO, 0.5); efectos.polvo(llega, 46, 1.1); efectos.vapor(llega, 1.5, 1.7, 2.2, VAHO); this.tiembla = 0.06; });
    this.despues(salta + PICA + 0.06, () => { b.raiz.visible = false; });

    // 6. Se encienden más luces cerca del puente.
    const mas = salta + PICA + 1.5;
    this.despues(mas, () => { this.cortar(tomas.mas); narrador.decir(dice.mas); this.alumbra = otras[0].raiz.position; });
    otras.forEach((c, i) => { const t = mas + 0.5 + i * 0.75; c.raiz.position.copy(punto(c.va)); c.heroe.mirar(rumbo(c.raiz.position, frente), true); this.encender(c, t, 0.7); toca(t)(0, 'bestia_farol', 0.45, { valle: 0.2, rapidez: 1 - 0.07 * i }); toca(t)(0.5, 'bestia_acecho', 0.45, { valle: 0.25 }); this.tramo(t + 0.7, 1.5, (k) => c.velo.poner({ asoma: suave(k) })); this.tramo(t + 1.5, 1.6, (k) => c.velo.poner({ claro: suave(k), abre: 0.55 * suave(k) })); });
    this.despues(mas + Math.max(0.5 + 0.75 * otras.length + 3.4, narrador.tarda(dice.mas)), () => this.terminar());
  }

  /** Deja a las criaturas en sus casillas, con el tablero a la vista. También sirve para saltarse la escena. */
  terminar(): void {
    const { camara, asentar, heroes, figuras } = this.r, frente = punto(FORMACION[0]), lugar = formar(this.pelean, figuras.length), cerca = this.criaturas[0].raiz.position;
    if (this.estado === 'escena' && this.edad) this.callar();
    this.luego = []; this.tramos = []; this.tiembla = 0; this.bandido.raiz.visible = false;
    if (this.jefe) this.jefe.visible = false;
    this.bandido.arma.suelto.visible = false; // su lugar lo ocupa la criatura
    for (const c of this.criaturas) { c.raiz.visible = true; c.raiz.position.copy(punto(c.va)); c.velo.poner(A_LA_VISTA); c.farol.brillo = 1; c.heroe.reposar(); c.heroe.mirar(rumbo(c.raiz.position, frente), true); }
    figuras.forEach((g, i) => { if (this.pelean.includes(i)) { g.position.copy(punto(FORMACION[lugar[i]])); heroes.get(i)?.mirar(rumbo(g.position, cerca)); } });
    this.alumbra = cerca; this.estado = 'listo'; this.marcas.visible = true; camara.clearViewOffset(); const [x, z] = plaza.centro; asentar(new THREE.Vector3(x, piso(x, z), z)); this.alCambiar('listo');
  }

  /** El podón se le va de la mano, cae y se queda en el suelo. */
  private soltar(de: number): void {
    const { arma } = this.bandido, { suelto } = arma, M = arma.agarre(), sale = new THREE.Vector3(), gira = new THREE.Quaternion(), tam = new THREE.Vector3(); M.decompose(sale, gira, tam); arma.poner(false);
    // Gira alrededor de su centro hasta quedar acostado sobre la hoja.
    const centro = new THREE.Box3().setFromBufferAttribute(partes(suelto)).getCenter(new THREE.Vector3()), arriba = centro.clone().applyMatrix4(M), cara = new THREE.Vector3(0.91, -0.41, 0).applyQuaternion(gira), abajo = new THREE.Quaternion().setFromUnitVectors(cara, new THREE.Vector3(0, Math.sign(cara.y) || 1, 0)).multiply(gira);
    const fin = arriba.clone().addScaledVector(new THREE.Vector3(Math.sin(this.bandido.heroe.modelo.rotation.y), 0, Math.cos(this.bandido.heroe.modelo.rotation.y)), 0.16); fin.y = piso(fin.x, fin.z) + 0.03;
    const cayo = Math.sqrt((2 * Math.max(0.05, arriba.y - fin.y)) / 9.8), dura = cayo + 0.22, q = new THREE.Quaternion(), p = new THREE.Vector3(); suelto.scale.copy(tam);
    this.tramo(de, dura, (k) => {
      const t = k * dura, cae = Math.min(1, t / cayo), bota = Math.max(0, (t - cayo) / 0.22); q.slerpQuaternions(gira, abajo, cae); p.lerpVectors(arriba, fin, cae); p.y = arriba.y + (fin.y - arriba.y) * cae * cae + 0.05 * Math.sin(Math.PI * bota);
      suelto.quaternion.copy(q); suelto.position.copy(p).sub(centro.clone().multiply(tam).applyQuaternion(q));
    });
    this.despues(de + cayo, () => { this.sonar.suena('bloqueo', { fuerza: 0.5, rapidez: 1.25, eco: 0.25, valle: 0.1 }); this.r.efectos.polvo(fin, 6, 0.2); });
  }
  /** La niebla se junta y dentro se enciende una luz. Todavía no se ve quién la trae. */
  private encender(c: Criatura, de: number, dura: number): void { this.despues(de - 0.6, () => { c.raiz.visible = true; }); this.tramo(de - 0.6, 1.5, (k) => c.velo.poner({ bruma: suave(k) })); this.tramo(de, dura, (k) => { c.farol.brillo = suave(k) * (1 - 0.15 * Math.sin(k * 17) * (1 - k)); }); }
  private cortar(t: Encuadre): void { this.toma = t; this.corte = this.edad; }
  private despues(en: number, hace: () => void): void { this.luego.push({ en, hace }); }
  private tramo(de: number, dura: number, hace: Tramo['hace']): void { this.tramos.push({ de, dura, hace }); }

  get mueve(): boolean { return this.estado !== 'lejos'; }
  verMapa(mapa: boolean): void { this.marcas.visible = this.estado === 'listo' && !mapa; this.rivales?.mostrar(this.estado === 'listo' && mapa); }
  actualizar(dt: number, mira: THREE.Vector3): void {
    if (this.estado === 'lejos') return;
    const animado = !this.r.quieto.matches;
    if (this.estado === 'escena') {
      this.edad += dt; this.tiembla *= Math.exp(-dt * 7);
      for (const l of this.luego.filter((x) => x.en <= this.edad).sort((a, b) => a.en - b.en)) { const i = this.luego.indexOf(l); if (i < 0) continue; this.luego.splice(i, 1); l.hace(); }
    }
    if (this.bandido.raiz.visible) this.bandido.heroe.actualizar(dt, animado);
    for (const c of this.criaturas) if (c.raiz.visible) c.heroe.actualizar(dt, animado);
    if (this.estado !== 'escena') return;
    for (const t of this.tramos.filter((x) => x.de <= this.edad)) { const k = Math.min(1, (this.edad - t.de) / t.dura); t.hace(k); if (k === 1) this.tramos.splice(this.tramos.indexOf(t), 1); }
    encuadrar(this.r.camara, this.toma, this.edad - this.corte, false, this.tiembla, 1.35); mira.set(...(this.toma.mira as [number, number, number]));
  }
  alumbrar(dt: number): void { for (const c of this.criaturas) { c.farol.actualizar(dt, c.raiz.visible); c.velo.actualizar(dt, c.farol.en, c.farol.brillo); } }
}

/** Solo los puntos que usan sus caras: comparte la lista con el cuerpo entero. */
function partes(g: THREE.Group): THREE.BufferAttribute {
  const { geometry } = g.children[0] as THREE.Mesh, p = geometry.getAttribute('position'), i = geometry.getIndex()!;
  return new THREE.BufferAttribute(Float32Array.from({ length: i.count * 3 }, (_, k) => p.getComponent(i.getX(Math.floor(k / 3)), k % 3)), 3);
}
