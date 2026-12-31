import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { limitar, mezcla, suave } from './ruido.ts';
import type { Campo } from './geografia.ts';

/** Final de la aproximación local, antes de encuadrar el mapa entero. */
export const LEJOS = 28, AEREA = 0.5;
const CERCA = 2.6, CENITAL = 0.12, BAJA = 1.55; // lo más cerca, y lo más arriba y abajo que se puede inclinar
const RUEDA = 0.0011, GIRO = 1.7; // qué tanto aleja la rueda y cuántos radianes por segundo giran las teclas
/** La cámara de juego: siempre el mismo ángulo, con lente larga para que el pueblo se lea como un tablero. */
const FIJA = { giro: 0.62, inclina: Math.PI / 2 - 0.8, lente: 24, lejos: 25, min: 14, max: 38 };
/** Lo que hay que mover la rueda para llegar hasta arriba: unas seis vueltas o más, según la distancia. */
export const tramo = (desde: number) => Math.max(0.66, Math.abs(Math.log(LEJOS / desde)));

/** Un encuadre fijo. `alta` es para pantallas más altas que anchas. */
export type Toma = { desde: number[]; mira: number[]; lente: number };

/** Cada escenario declara el cuadrado que debe caber en el lado corto de la pantalla, en metros. */
type Escenario = { limites: { x: number[]; z: number[] }; mapa: { x: number; z: number; lado: number } };

/** Cámara de exploración, seguimiento y mapa completo con el norte arriba. */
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
  private abierto = false;
  private transicion = 0;
  private inmediato = false;
  private centroGesto: THREE.Vector3 | null = null;
  private destino: THREE.Vector3 | null = null;
  private local = { posicion: new THREE.Vector3(), mira: new THREE.Vector3(), lente: 0 };
  private avisosMapa: ((abierto: boolean, explorar: boolean) => void)[] = [];

  constructor(private camara: THREE.PerspectiveCamera, lienzo: HTMLElement, private escenario: Escenario, private quieto: { matches: boolean }, private tejado: (x: number, z: number) => number = () => -Infinity, private piso: Campo = () => 0) {
    this.libre = camara.fov;
    // La rueda se atiende aquí, antes que en los controles, para que acerque y aleje sin brincos.
    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (this.toma || !e.deltaY) return;
      this.soltar();
      const avance = e.deltaY * [1, 33, 400][e.deltaMode] * (e.ctrlKey ? 8 : 1); // el panel táctil envía el pellizco con Control
      const punto = avance < 0 ? this.puntoMapa(lienzo, e.clientX, e.clientY) : null;
      this.ampliar(limitar(avance, -240, 240) * RUEDA, false, punto);
    }, { passive: false });
    // Cuando MapControls mide el pellizco ya se ha restaurado la cámara local.
    // Guardamos el punto bajo los dos dedos mientras aún se ve el mapa.
    lienzo.addEventListener('touchstart', (e) => {
      const [a, b] = e.touches;
      this.centroGesto = e.touches.length === 2
        ? this.puntoMapa(lienzo, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
        : null;
    }, { passive: true });
    lienzo.addEventListener('touchcancel', () => { this.centroGesto = null; });
    this.control = new MapControls(camara, lienzo);
    // Los controles solo juntan lo que hace la mano; la vista avanza una vez por cuadro, en actualizar().
    this.avanzar = this.control.update.bind(this.control); this.control.update = () => false;
    Object.assign(this.control, { enableDamping: true, minPolarAngle: CENITAL, maxPolarAngle: BAJA });
    this.control.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE;
    window.addEventListener('keydown', (e) => { if (!this.abierto && !this.toma && ['KeyQ', 'KeyE'].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { this.soltar(); this.teclas.add(e.code); } });
    window.addEventListener('keyup', (e) => this.teclas.delete(e.code));
    window.addEventListener('blur', () => this.teclas.clear());
  }

  /** El punto que se mira. */
  get mira(): THREE.Vector3 { return this.control.target; }
  get volando(): boolean { return !!this.vuelo; }
  /** Qué tan desde el aire se ve: 0 es desde el pueblo y 1 es desde arriba. */
  get aire(): number { return this.jugando ? mezcla(this.vuelo ? 0 : suave(33, 36, this.lejos), 1, this.pesoMapa) : suave(16, 22, this.camara.position.y - this.mira.y); }

  /** Se está usando la cámara de juego. */
  get fija(): boolean { return this.jugando; }
  get enMapa(): boolean { return this.abierto; }
  get pesoMapa(): number { return suave(0, 1, this.transicion); }
  alMapa(aviso: (abierto: boolean, explorar: boolean) => void): void { this.avisosMapa.push(aviso); }

  /** Proyecta sobre el relieve, incluidos puentes y muelles. Se puede mirar incluso donde no se puede andar. */
  private puntoMapa(lienzo: HTMLElement, x: number, y: number): THREE.Vector3 | null {
    if (!this.abierto || !this.transicion || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const { left, top, width, height } = lienzo.getBoundingClientRect();
    const dx = x - left - width / 2, dy = y - top - height / 2;
    if (!width || !height || Math.max(Math.abs(dx), Math.abs(dy)) > Math.min(width, height) / 2) return null;

    // Usar el fotograma visible también permite invertir la rueda antes de terminar el ascenso.
    this.camara.updateMatrixWorld();
    const rayo = new THREE.Raycaster();
    rayo.setFromCamera(new THREE.Vector2(2 * dx / width, -2 * dy / height), this.camara);
    const { origin, direction } = rayo.ray;
    if (direction.y >= -0.1) return null;
    const { limites } = this.escenario, punto = new THREE.Vector3();
    // Corregir la ligera paralaje de la perspectiva en laderas y pasos elevados.
    for (let i = 0; i < 4; i++) {
      const distancia = (punto.y - origin.y) / direction.y;
      if (distancia < 0) return null;
      rayo.ray.at(distancia, punto);
      punto.x = limitar(punto.x, limites.x[0], limites.x[1]);
      punto.z = limitar(punto.z, limites.z[0], limites.z[1]);
      const alto = Math.max(0, this.piso(punto.x, punto.z));
      if (Math.abs(alto - punto.y) < 0.001) break;
      punto.y = alto;
    }
    return punto;
  }

  /** La rueda y los dos dedos usan los mismos límites. Solo el usuario abre el mapa al llegar al tope. */
  private ampliar(avance: number, dedos = false, punto = this.centroGesto): void {
    if (Math.abs(avance) < 1e-9) return;
    if (this.abierto) {
      if (avance > 0) return;
      if (punto) {
        this.sigue = null; this.junto = false; this.vuelo = null;
        // Salir del mapa completo a la altura máxima local. Si aún está subiendo
        // desde una toma cercana, invertir el gesto sin saltar a esa altura.
        this.meta = mezcla(this.meta, this.jugando ? FIJA.max : tramo(this.desde), this.pesoMapa);
        if (!this.jugando && this.transicion === 1) this.sube = this.meta;
      }
      this.mapa(false, this.quieto.matches, punto);
    }
    if (this.jugando) this.meta = this.enTablero(this.meta * Math.exp(avance));
    else {
      this.meta = this.caber((dedos ? this.sube : this.meta) + avance);
      if (dedos) this.sube = this.meta;
    }
    if (avance > 0 && this.meta >= (this.jugando ? FIJA.max : tramo(this.desde))) this.mapa(true);
  }

  /** Conserva la vista local debajo del plano, incluso si el grupo sigue caminando. */
  mapa(abrir: boolean, directo = this.quieto.matches, destino: THREE.Vector3 | null = null): void {
    if (this.toma && abrir) return;
    this.destino = destino;
    this.centroGesto = null;
    this.inmediato = directo;
    if (this.abierto === abrir) return;
    this.abierto = abrir;
    this.teclas.clear(); this.giro = 0;
    // MapControls sigue leyendo el pellizco de salida, pero el mapa no gira ni se desplaza.
    this.control.enablePan = !abrir;
    this.control.enableRotate = !abrir && !this.jugando;
    for (const aviso of this.avisosMapa) aviso(abrir, !!destino);
  }

  /** Una toma nueva inicia su propio vuelo desde la imagen que se ve ahora. */
  private dejarMapa(): void {
    this.mapa(false);
    this.transicion = 0;
  }
  /** Pasa a la cámara de juego y acompaña a quien está en `p`, que puede moverse. */
  jugar(p: THREE.Vector3, directo = this.quieto.matches, lejos = FIJA.lejos): void {
    if (this.jugando) this.mapa(false, directo); else this.dejarMapa();
    if (!this.jugando) { this.lejos = this.meta = lejos; this.alza = 0; this.vuelo = { t: directo ? 1 : 0, de: [this.camara.position.clone(), this.mira.clone()], a: [] }; }
    this.jugando = true; this.control.enableRotate = false; this.sigue = p;
  }
  /** Acerca o aleja la cámara de juego, poco a poco, hasta esa distancia. */
  acercarse(lejos: number): void { this.meta = this.enTablero(lejos); }
  volar(desde: THREE.Vector3, mira: THREE.Vector3, directo = this.quieto.matches): void {
    this.dejarMapa();
    this.jugando = false; this.control.enableRotate = true; this.sigue = null;
    this.sobre = false; this.vuelo = { t: directo ? 1 : 0, de: [this.camara.position.clone(), this.mira.clone()], a: [desde, mira] };
  }
  /** Se queda en la toma de la portada, sin atender la mano; sin tomas, devuelve la vista. */
  posar(tomas: { ancha: Toma; alta: Toma } | null): void {
    this.dejarMapa();
    this.toma = tomas && { ...tomas, t: 0 };
    if (!tomas) { this.camara.fov = this.libre; this.camara.updateProjectionMatrix(); }
  }
  /** Mientras sea verdad, la portada deja de mecerse. */
  serena = false;
  private vaiven = 1;
  /** La portada entra despacio hacia el grupo y luego se mece. */
  private contemplar(dt: number): void {
    const { camara, mira, toma } = this, { ancha, alta } = toma!, k = suave(1.5, 0.6, camara.aspect), t = (toma!.t += dt), quieta = this.quieto.matches;
    const entra = quieta ? 0 : Math.exp(-t / 2.2), mece = quieta ? 0 : (1 - Math.exp(-t / 5)) * (this.vaiven += ((this.serena ? 0 : 1) - this.vaiven) * Math.min(1, dt * 2)), de = (i: number) => mezcla(ancha.desde[i], alta.desde[i], k), a = (i: number) => mezcla(ancha.mira[i], alta.mira[i], k);
    mira.set(a(0), a(1) + entra * 1.6, a(2));
    camara.position.set(de(0) + Math.sin(t * 0.16) * 0.9 * mece, de(1) + entra * 1.2 + Math.sin(t * 0.11) * 0.22 * mece, de(2) + entra * 4);
    camara.fov = mezcla(ancha.lente, alta.lente, k); camara.updateProjectionMatrix(); camara.lookAt(mira);
  }
  /** Deja la vista donde está para que la persona la mueva. */
  soltar(): void { if (this.vuelo && !this.jugando && !this.transicion && !this.abierto) { this.vuelo = null; this.fijar(); } }
  /** Avanza un cuadro. Si el grupo se veía antes de subir, no deja que se salga de la vista. */
  actualizar(dt: number, techo: number, grupo?: THREE.Vector3): void {
    if (this.toma) { this.contemplar(dt); return; }
    const { camara, mira, local } = this;
    if (this.transicion) {
      camara.position.copy(local.posicion); mira.copy(local.mira); this.lente(local.lente);
      camara.lookAt(mira);
    }
    this.explorar(dt, techo, grupo);
    const anterior = this.pesoMapa, paso = this.inmediato || this.quieto.matches ? 1 : dt / 0.68;
    this.inmediato = false;
    this.transicion = limitar(this.transicion + (this.abierto ? paso : -paso));
    if (this.destino) {
      // Desplazar juntos la cámara y su objetivo conserva el giro y el zoom local.
      // Si el mapa ya cubre la pantalla, su propia transición suaviza todo el recorrido.
      const parte = anterior === 1 || !this.transicion ? 1 : 1 - this.pesoMapa / anterior;
      const delta = this.brazo.subVectors(this.destino, mira).multiplyScalar(parte);
      camara.position.add(delta); mira.add(delta);
      if (parte === 1) this.destino = null;
    }
    if (!this.transicion) return;

    local.mira.copy(mira); local.posicion.copy(camara.position); local.lente = camara.fov;
    const { x, z, lado } = this.escenario.mapa, k = this.pesoMapa;
    const { radius, theta, phi } = this.medir();
    this.lente(mezcla(local.lente, this.libre, k));
    const distancia = lado / (2 * Math.tan(this.libre * Math.PI / 360) * Math.min(1, camara.aspect));
    mira.lerp(this.brazo.set(x, 0, z), k);
    // Una trayectoria esférica evita que la cámara corte un tejado al girar al norte.
    if (k === 1) {
      camara.position.set(x, distancia, z);
      camara.rotation.set(-Math.PI / 2, 0, 0);
    } else {
      camara.position.setFromSphericalCoords(radius * (distancia / radius) ** k, phi * (1 - k), theta * (1 - k)).add(mira);
      camara.lookAt(mira);
    }
  }

  private explorar(dt: number, techo: number, grupo?: THREE.Vector3): void {
    const { camara, mira, esfera, vuelo } = this;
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
      this.ampliar(dedos, true);
      const falta = this.meta - this.sube; this.sube = this.quieto.matches || Math.abs(falta) < 0.002 ? this.meta : this.sube + falta * (1 - Math.exp(-dt * 9));
      if (this.sube > 0) this.sobre = true; else if (falta < 0) this.sobre = false;
      const s = suave(0, tramo(this.desde), this.sube);
      if (this.sube <= 0) this.junto = !!grupo && this.enCuadro(grupo); else if (this.junto && grupo && s > s0) this.acercar(grupo, (s - s0) / (1 - s0), esfera.theta);
      esfera.radius = this.desde * Math.exp(this.sube <= 0 ? this.sube : (Math.max(0, Math.log(LEJOS / this.desde)) * this.sube) / tramo(this.desde));
      this.giro += (GIRO * (Number(this.teclas.has('KeyQ')) - Number(this.teclas.has('KeyE'))) - this.giro) * Math.min(1, dt * 10);
      esfera.theta += this.giro * dt;
      esfera.phi = mezcla(this.elegida, AEREA, s);
    }
    const { x, z } = this.escenario.limites;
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
      this.ampliar(Math.log(this.medir().radius / lejos), true);
      if (mira.distanceTo(antes) > 0.004) this.sigue = null;
    }
    this.lejos = directo ? this.meta : this.lejos + (this.meta - this.lejos) * (1 - Math.exp(-dt * 9));
    const llega = this.sigue ? this.sigue.clone().add(new THREE.Vector3(0, 1, 0)) : mira.clone(), { x, z } = this.escenario.limites;
    llega.set(limitar(llega.x, x[0], x[1]), llega.y, limitar(llega.z, z[0], z[1]));
    if (!vuelo) mira.lerp(llega, directo ? 1 : 1 - Math.exp(-dt * 5));
    esfera.set(this.lejos, FIJA.inclina, FIJA.giro); camara.position.setFromSpherical(esfera);
    if (vuelo) { vuelo.t = Math.min(1, vuelo.t + dt / 1.7); const k = suave(0, 1, vuelo.t); camara.position.add(llega).lerp(vuelo.de[0], 1 - k); mira.lerpVectors(vuelo.de[1], llega, k); if (vuelo.t === 1) this.vuelo = null; } else camara.position.add(mira);
    camara.lookAt(mira);
  }
  private enTablero(lejos: number): number { return limitar(lejos, FIJA.min, FIJA.max); }
  private lente(grados: number): void {
    if (this.camara.fov === grados) return;
    this.camara.fov = grados; this.camara.updateProjectionMatrix();
  }
  /** Cambia de lente poco a poco, junto con el vuelo. */
  private enfocar(dt: number): void {
    const meta = this.jugando ? FIJA.lente : this.libre, falta = meta - this.camara.fov; if (!falta) return;
    this.lente(this.quieto.matches || Math.abs(falta) < 0.02 || (!this.vuelo && Math.abs(falta) < 0.4) ? meta : this.camara.fov + falta * (1 - Math.exp(-dt * 4)));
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
