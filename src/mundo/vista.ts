import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { limitar, mezcla, suave } from './ruido.ts';
import type { Campo } from './geografia.ts';

/** Hasta dónde se aleja la vista, en metros, y su inclinación ahí: 0 es desde arriba y 1.57 es a ras de suelo. */
export const LEJOS = 28, AEREA = 0.5;
const CERCA = 2.6, CENITAL = 0.12, BAJA = 1.55; // lo más cerca, y lo más arriba y abajo que se puede inclinar
const RUEDA = 0.0011, GIRO = 1.7; // qué tanto aleja la rueda y cuántos radianes por segundo giran las teclas
/** La cámara de juego: siempre el mismo ángulo, con lente larga para que el pueblo se lea como un tablero. */
const FIJA = { giro: 0.62, inclina: Math.PI / 2 - 0.8, lente: 24, lejos: 25, min: 14, max: 38 };
/** Lo que hay que mover la rueda para llegar hasta arriba: unas seis vueltas o más, según la distancia. */
export const tramo = (desde: number) => Math.max(0.66, Math.abs(Math.log(LEJOS / desde)));

/** Un encuadre fijo. `alta` es para pantallas más altas que anchas. */
export type Toma = { desde: number[]; mira: number[]; lente: number };

/** La vista del pueblo: se arrastra, se gira, vuela a los lugares y al alejarse sube hasta ver a los personajes desde el aire. */
export class Vista {
  private control: MapControls;
  private avanzar: () => void;
  private vuelo: { t: number; de: THREE.Vector3[]; a: THREE.Vector3[] } | null = null;
  private desde = LEJOS; // distancia e inclinación en que la persona dejó la vista
  private elegida = 1.3;
  private sube = 0; // lo recorrido desde ahí: menos de 0 es más cerca y en el tramo completo ya se ve desde el aire
  private meta = 0; // el recorrido al que lleva la rueda
  private sobre = false; // si al subir ya debe pasar por encima de las casas
  private junto = false; // si se veía al grupo antes de subir
  private alza = 0; // lo que se levanta la cámara para no meterse en el suelo ni en una casa
  /** Parte de la pantalla que tapan los botones de abajo, de 0 a 1. */
  margen = 0;
  private teclas = new Set<string>();
  private giro = 0;
  private esfera = new THREE.Spherical();
  private brazo = new THREE.Vector3();
  private jugando = false;
  private sigue: THREE.Vector3 | null = null; // a quién acompaña la cámara de juego
  private lejos = FIJA.lejos;
  private libre: number; // la lente de las demás vistas
  private toma: { ancha: Toma; alta: Toma; t: number } | null = null; // la portada

  constructor(private camara: THREE.PerspectiveCamera, lienzo: HTMLElement, private limites: { x: number[]; z: number[] }, private quieto: { matches: boolean }, private tejado: (x: number, z: number) => number = () => -Infinity, private piso: Campo = () => 0) {
    this.libre = camara.fov;
    // La rueda se atiende aquí, antes que en los controles, para que acerque y aleje sin brincos.
    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopImmediatePropagation(); this.soltar();
      const avance = e.deltaY * [1, 33, 400][e.deltaMode] * (e.ctrlKey ? 8 : 1); // con Control llega el gesto de pellizcar, que es más corto
      if (this.jugando) { this.meta = this.enTablero(this.meta * Math.exp(limitar(avance, -240, 240) * RUEDA)); return; }
      this.meta = this.caber(this.meta + limitar(avance, -240, 240) * RUEDA);
    }, { passive: false });
    this.control = new MapControls(camara, lienzo);
    // Los controles solo juntan lo que hace la mano; la vista avanza una vez por cuadro, en actualizar().
    this.avanzar = this.control.update.bind(this.control); this.control.update = () => false;
    Object.assign(this.control, { enableDamping: true, minPolarAngle: CENITAL, maxPolarAngle: BAJA });
    this.control.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE;
    window.addEventListener('keydown', (e) => { if (['KeyQ', 'KeyE'].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { this.soltar(); this.teclas.add(e.code); } });
    window.addEventListener('keyup', (e) => this.teclas.delete(e.code));
    window.addEventListener('blur', () => this.teclas.clear());
  }

  /** El punto que se mira. */
  get mira(): THREE.Vector3 { return this.control.target; }
  get volando(): boolean { return !!this.vuelo; }
  /** Qué tan desde el aire se ve: 0 es desde el pueblo y 1 es desde arriba. */
  get aire(): number { return this.jugando ? (this.vuelo ? 0 : suave(33, 36, this.lejos)) : suave(16, 22, this.camara.position.y - this.mira.y); }

  /** Se está usando la cámara de juego. */
  get fija(): boolean { return this.jugando; }
  /** Vista norte arriba. El encuadre reserva un margen para los controles en pantallas estrechas. */
  plano(ancho: number, fondo: number, x: number, z: number): void {
    this.jugando = false; this.sigue = null; this.vuelo = null; this.control.enabled = false;
    const distancia = Math.max(fondo, ancho / this.camara.aspect) / (2 * Math.tan(this.libre*Math.PI/360));
    this.mira.set(x,0,z); this.camara.position.set(x,distancia,z+0.01);
    this.camara.fov = this.libre; this.camara.updateProjectionMatrix(); this.camara.lookAt(this.mira);
  }
  /** Pasa a la cámara de juego y acompaña a quien está en `p`, que puede moverse. */
  jugar(p: THREE.Vector3, directo = this.quieto.matches, lejos = FIJA.lejos): void {
    this.control.enabled = true;
    if (!this.jugando) { this.lejos = this.meta = lejos; this.alza = 0; this.vuelo = { t: directo ? 1 : 0, de: [this.camara.position.clone(), this.mira.clone()], a: [] }; }
    this.jugando = true; this.control.enableRotate = false; this.sigue = p;
  }
  /** Acerca o aleja la cámara de juego, poco a poco, hasta esa distancia. */
  acercarse(lejos: number): void { this.meta = this.enTablero(lejos); }
  volar(desde: THREE.Vector3, mira: THREE.Vector3, directo = this.quieto.matches): void {
    this.control.enabled = true;
    this.jugando = false; this.control.enableRotate = true; this.sigue = null;
    this.sobre = false; this.vuelo = { t: directo ? 1 : 0, de: [this.camara.position.clone(), this.mira.clone()], a: [desde, mira] };
  }
  /** Se queda en la toma de la portada, sin atender la mano; sin tomas, devuelve la vista. */
  posar(tomas: { ancha: Toma; alta: Toma } | null): void {
    this.toma = tomas && { ...tomas, t: 0 };
    if (!tomas) { this.camara.fov = this.libre; this.camara.updateProjectionMatrix(); }
  }
  /** La portada entra despacio hacia el grupo y luego se mece. */
  private contemplar(dt: number): void {
    const { camara, mira, toma } = this, { ancha, alta } = toma!, k = suave(1.5, 0.6, camara.aspect), t = (toma!.t += dt), quieta = this.quieto.matches;
    const entra = quieta ? 0 : Math.exp(-t / 2.2), mece = quieta ? 0 : 1 - Math.exp(-t / 5), de = (i: number) => mezcla(ancha.desde[i], alta.desde[i], k), a = (i: number) => mezcla(ancha.mira[i], alta.mira[i], k);
    mira.set(a(0), a(1) + entra * 1.6, a(2));
    camara.position.set(de(0) + Math.sin(t * 0.16) * 0.9 * mece, de(1) + entra * 1.2 + Math.sin(t * 0.11) * 0.22 * mece, de(2) + entra * 4);
    camara.fov = mezcla(ancha.lente, alta.lente, k); camara.updateProjectionMatrix(); camara.lookAt(mira);
  }
  /** Deja la vista donde está para que la persona la mueva. */
  soltar(): void { if (this.vuelo && !this.jugando) { this.vuelo = null; this.fijar(); } }
  /** Avanza un cuadro. Si el grupo se veía antes de subir, no deja que se salga de la vista. */
  actualizar(dt: number, techo: number, grupo?: THREE.Vector3): void {
    const { camara, mira, esfera, vuelo } = this;
    if (this.toma) { this.contemplar(dt); return; }
    this.enfocar(dt); if (this.jugando) { this.tablero(dt); return; }
    if (vuelo) {
      vuelo.t = Math.min(1, vuelo.t + dt / 1.7); const k = suave(0, 1, vuelo.t);
      camara.position.lerpVectors(vuelo.de[0], vuelo.a[0], k); mira.lerpVectors(vuelo.de[1], vuelo.a[1], k); this.alza = 0;
    }
    camara.position.y -= this.alza;
    const { phi, theta, radius } = this.medir();
    this.control.dampingFactor = this.quieto.matches ? 1 : 1 - Math.exp(-dt * 11);
    this.avanzar(); this.medir();
    if (vuelo) { if (vuelo.t === 1) { this.vuelo = null; this.fijar(); } }
    else {
      const giro = Math.abs(Math.sin(esfera.theta - theta)); // si la mano va sobre todo de lado, la vista gira sin cabecear
      const dedos = Math.log(esfera.radius / radius), total = tramo(this.desde), s0 = suave(0, total, this.sube);
      if (Math.abs(esfera.phi - phi) > Math.max(1e-6, giro / 2) && this.sube < total * 0.75) this.inclinar(esfera.phi, radius, s0);
      if (Math.abs(dedos) > 1e-9) this.meta = this.sube = this.caber(this.sube + dedos);
      const falta = this.meta - this.sube; this.sube = this.quieto.matches || Math.abs(falta) < 0.002 ? this.meta : this.sube + falta * (1 - Math.exp(-dt * 9));
      if (this.sube > 0) this.sobre = true; else if (falta < 0) this.sobre = false;
      const s = suave(0, tramo(this.desde), this.sube);
      if (this.sube <= 0) this.junto = !!grupo && this.enCuadro(grupo); else if (this.junto && grupo && s > s0) this.acercar(grupo, (s - s0) / (1 - s0), esfera.theta);
      esfera.radius = this.desde * Math.exp(this.sube <= 0 ? this.sube : (Math.log(LEJOS / this.desde) * this.sube) / tramo(this.desde));
      this.giro += (GIRO * (Number(this.teclas.has('KeyQ')) - Number(this.teclas.has('KeyE'))) - this.giro) * Math.min(1, dt * 10);
      esfera.theta += this.giro * dt;
      esfera.phi = mezcla(this.elegida, AEREA, s);
    }
    const { x, z } = this.limites;
    mira.set(limitar(mira.x, x[0], x[1]), limitar(mira.y, 0, techo), limitar(mira.z, z[0], z[1]));
    camara.position.setFromSpherical(esfera).add(mira); // sale siempre de la mira: así el borde del pueblo no tuerce la vista
    const p = camara.position, casa = Math.max(0, this.sobre ? this.tejado(p.x, p.z) - p.y : 0);
    this.alza = Math.max(0, this.piso(p.x, p.z) + 1.3 - p.y, this.quieto.matches ? casa : mezcla(this.alza, casa, 1 - Math.exp(-dt * 9)));
    p.y += this.alza; camara.lookAt(mira);
  }

  /** La cámara de juego: no gira ni cabecea. Arrastrar la suelta de quien acompañaba, hasta que vuelva a caminar. */
  private tablero(dt: number): void {
    const { camara, mira, esfera, vuelo, control } = this, antes = this.brazo.copy(mira).clone(), lejos = this.medir().radius, directo = this.quieto.matches;
    control.dampingFactor = directo ? 1 : 1 - Math.exp(-dt * 11); this.avanzar();
    if (vuelo) mira.copy(antes); else {
      this.meta = this.enTablero((this.meta * this.medir().radius) / lejos); // dos dedos
      if (mira.distanceTo(antes) > 0.004) this.sigue = null;
    }
    this.lejos = directo ? this.meta : this.lejos + (this.meta - this.lejos) * (1 - Math.exp(-dt * 9));
    const llega = this.sigue ? this.sigue.clone().add(new THREE.Vector3(0, 1, 0)) : mira.clone(), { x, z } = this.limites;
    llega.set(limitar(llega.x, x[0], x[1]), llega.y, limitar(llega.z, z[0], z[1]));
    if (!vuelo) mira.lerp(llega, directo ? 1 : 1 - Math.exp(-dt * 5));
    esfera.set(this.lejos, FIJA.inclina, FIJA.giro); camara.position.setFromSpherical(esfera);
    if (vuelo) { vuelo.t = Math.min(1, vuelo.t + dt / 1.7); const k = suave(0, 1, vuelo.t); camara.position.add(llega).lerp(vuelo.de[0], 1 - k); mira.lerpVectors(vuelo.de[1], llega, k); if (vuelo.t === 1) this.vuelo = null; } else camara.position.add(mira);
    camara.lookAt(mira);
  }
  private enTablero(lejos: number): number { return limitar(lejos, FIJA.min, FIJA.max); }
  /** Cambia de lente poco a poco, junto con el vuelo. */
  private enfocar(dt: number): void {
    const meta = this.jugando ? FIJA.lente : this.libre, falta = meta - this.camara.fov; if (!falta) return;
    this.camara.fov = this.quieto.matches || Math.abs(falta) < 0.02 || (!this.vuelo && Math.abs(falta) < 0.4) ? meta : this.camara.fov + falta * (1 - Math.exp(-dt * 4)); this.camara.updateProjectionMatrix();
  }

  /** Cambia la inclinación. Si se puede, al acercarse la vista vuelve a bajar como antes; si no, se queda en esta. */
  private inclinar(phi: number, lejos: number, s: number): void {
    const elegida = (phi - AEREA * s) / (1 - s);
    if (elegida >= CENITAL && elegida <= BAJA) this.elegida = elegida; else { this.elegida = phi; this.desde = lejos; this.sube = this.meta = 0; }
  }
  private caber(recorrido: number): number { return limitar(recorrido, Math.log(CERCA / this.desde), tramo(this.desde)); }
  private enCuadro(p: THREE.Vector3): boolean { const { x, y, z } = this.brazo.copy(p).project(this.camara); return Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1; }
  /** Recorre la vista lo que falta para que ese punto quede dentro del cuadro al terminar de subir. */
  private acercar(p: THREE.Vector3, parte: number, giro: number): void {
    const alto = LEJOS * Math.tan((this.camara.fov * Math.PI) / 360), ancho = alto * this.camara.aspect, c = Math.cos(giro), n = Math.sin(giro), x = p.x - this.mira.x, z = p.z - this.mira.z;
    const lado = x * c - z * n, fondo = x * n + z * c, a = (lado - limitar(lado, -ancho * 0.6, ancho * 0.6)) * parte, b = (fondo - limitar(fondo, -alto * 0.4, alto * Math.max(-0.4, 0.5 - this.margen * 1.8))) * parte;
    this.mira.x += a * c + b * n; this.mira.z += b * c - a * n;
  }
  private medir(): THREE.Spherical { return this.esfera.setFromVector3(this.brazo.subVectors(this.camara.position, this.mira)); }
  private fijar(): void { const { radius, phi } = this.medir(); this.desde = Math.max(radius, CERCA); this.elegida = limitar(phi, CENITAL, BAJA); this.sube = this.meta = 0; }
}
