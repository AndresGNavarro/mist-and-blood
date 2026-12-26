import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Dado } from './dado.ts';

const ORO = new THREE.Color('#f0a83c');
const CENTRO = new THREE.Vector3(0, 0.62, 0);
const RADIOS = [1.12, 1.55, 1.98];
const FONDO_Z = -6;
const CHISPAS = 140;
const suave = (t: number) => 1 - (1 - t) ** 3;

/** La calle, el d20 y los tres arcos. Solo dibuja cuando algo cambia, para dejarle la tarjeta gráfica a la voz. */
export class Escena {
  private render: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  private compositor: EffectComposer;
  private fondo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private arcos: THREE.MeshStandardMaterial[] = [];
  private brillo = [0, 0, 0];
  private meta = [0, 0, 0];
  private dado = new Dado(0.72);
  private luzVoz = new THREE.PointLight(ORO, 0, 9);
  private chispas: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private velocidades = new Float32Array(CHISPAS * 3);
  private vidaChispas = 0;
  private tirada: { inicio: number; final: THREE.Quaternion; eje: THREE.Vector3; fin: () => void } | null = null;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)');
  private puntero = new THREE.Vector2();
  private pedido = 0;
  private previo = 0;
  /** Da el volumen de la voz mientras se graba; null cuando no se graba. */
  medidor: (() => number) | null = null;

  constructor(private lienzo: HTMLCanvasElement, imagen: string) {
    this.render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
    this.render.toneMapping = THREE.ACESFilmicToneMapping;
    const textura = new THREE.TextureLoader().load(imagen, () => { this.ajustar(); });
    textura.colorSpace = THREE.SRGBColorSpace;
    this.fondo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: textura, color: '#a9b1bb' }));
    this.fondo.position.z = FONDO_Z;

    this.escena.add(this.fondo, new THREE.HemisphereLight('#b9c6d6', '#2b2320', 1.5), this.dado.malla, this.luzVoz);
    const luna = new THREE.DirectionalLight('#dbe6f2', 2.6);
    luna.position.set(-3, 5, 5);
    const vela = new THREE.PointLight('#ff9a4a', 14, 12);
    vela.position.set(3.2, -0.6, 2.4);
    this.escena.add(luna, vela);

    for (const radio of RADIOS) {
      const material = new THREE.MeshStandardMaterial({ color: '#59616b', metalness: 0.7, roughness: 0.45, emissive: ORO, emissiveIntensity: 0 });
      const arco = new THREE.Mesh(new THREE.TorusGeometry(radio, 0.045, 12, 90, Math.PI * 0.86), material);
      arco.rotation.z = Math.PI * 0.07;
      arco.position.copy(CENTRO).setZ(-0.25);
      this.arcos.push(material);
      this.escena.add(arco);
    }
    this.dado.malla.position.copy(CENTRO).setY(CENTRO.y + 0.06);
    this.luzVoz.position.set(CENTRO.x, CENTRO.y + 2.2, 0.9); // desde arriba, para no deslumbrar el número

    const puntos = new THREE.BufferGeometry();
    puntos.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CHISPAS * 3), 3));
    this.chispas = new THREE.Points(puntos, new THREE.PointsMaterial({ color: ORO.clone().multiplyScalar(3), size: 0.045, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.chispas.frustumCulled = false;
    this.escena.add(this.chispas);

    this.compositor = new EffectComposer(this.render);
    this.compositor.addPass(new RenderPass(this.escena, this.camara));
    // Umbral 1: solo brilla lo que emite luz propia (los arcos y las chispas), no las velas pintadas.
    this.compositor.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.45, 1));
    this.compositor.addPass(new OutputPass());

    new ResizeObserver(() => this.ajustar()).observe(lienzo);
    addEventListener('pointermove', (e) => {
      if (this.quieto.matches || e.pointerType !== 'mouse') return;
      this.puntero.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
      this.despertar();
    });
    this.ajustar();
    this.dado.malla.quaternion.copy(this.dado.orientacion(20, this.camara));
  }

  /** Enciende 1, 2 o 3 arcos según la calificación. Con 0 los apaga. */
  encender(cantidad: number): void {
    this.meta = this.meta.map((_, i) => (i < cantidad ? 1 : 0));
    if (cantidad && !this.quieto.matches) this.soltarChispas(cantidad);
    this.despertar();
  }

  /** Anima el dado hasta mostrar el número que ya decidieron las reglas. */
  tirar(numero: number): Promise<void> {
    const final = this.dado.orientacion(numero, this.camara);
    this.tirada?.fin();
    if (this.quieto.matches) {
      this.dado.malla.quaternion.copy(final);
      this.despertar();
      return Promise.resolve();
    }
    return new Promise((fin) => {
      this.tirada = { inicio: performance.now(), final, eje: new THREE.Vector3(Math.random() - 0.2, 1, Math.random() - 0.5).normalize(), fin };
      this.despertar();
    });
  }

  despertar(): void {
    if (this.pedido) return;
    this.previo = performance.now();
    this.pedido = requestAnimationFrame((t) => this.cuadro(t));
  }

  private soltarChispas(cantidad: number): void {
    const p = this.chispas.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < CHISPAS; i++) {
      const activa = i < (CHISPAS * cantidad) / 3, a = Math.PI * (0.07 + 0.86 * Math.random()), r = RADIOS[i % cantidad];
      p.setXYZ(i, activa ? CENTRO.x + Math.cos(a) * r : 99, CENTRO.y + Math.sin(a) * r, -0.2);
      this.velocidades.set([Math.cos(a) * 0.5 * Math.random(), Math.sin(a) * 0.5 + 0.2 * Math.random(), 0.5 * Math.random()], i * 3);
    }
    p.needsUpdate = true;
    this.vidaChispas = 1;
  }

  private cuadro(ahora: number): void {
    const dt = Math.min(0.05, Math.max(0, ahora - this.previo) / 1000);
    this.previo = ahora;
    this.pedido = 0;
    let sigue = false;

    const voz = this.medidor?.();
    this.arcos.forEach((material, i) => {
      // Al grabar, el volumen va llenando los arcos de dentro hacia afuera.
      const meta = voz === undefined ? this.meta[i] : Math.min(1, Math.max(0, voz * 3 - i)) * 0.55;
      this.brillo[i] += (meta - this.brillo[i]) * Math.min(1, dt * (voz === undefined ? 5 : 16));
      if (Math.abs(meta - this.brillo[i]) > 0.004) sigue = true;
      material.emissiveIntensity = this.brillo[i] * 1.9;
    });
    this.luzVoz.intensity = (this.brillo[0] + this.brillo[1] + this.brillo[2]) * 4;
    if (voz !== undefined) sigue = true;

    if (this.tirada) {
      const { inicio, final, eje, fin } = this.tirada;
      const t = Math.min(1, Math.max(0, ahora - inicio) / 1500);
      const resto = 1 - suave(t);
      this.dado.malla.quaternion.setFromAxisAngle(eje, resto * Math.PI * 7).multiply(final);
      this.dado.malla.position.y = CENTRO.y + 0.06 + Math.abs(Math.cos(t * Math.PI * 2.5)) * resto * 0.7;
      if (t === 1) { this.tirada = null; fin(); } else sigue = true;
    }

    if (this.vidaChispas > 0) {
      this.vidaChispas = Math.max(0, this.vidaChispas - dt / 1.6);
      const p = this.chispas.geometry.getAttribute('position') as THREE.BufferAttribute;
      const posiciones = p.array as Float32Array;
      for (let i = 0; i < posiciones.length; i++) posiciones[i] += this.velocidades[i] * dt;
      p.needsUpdate = true;
      sigue = true;
    }
    this.chispas.material.opacity = this.vidaChispas;

    const x = -this.puntero.x * 0.35, y = this.puntero.y * 0.2;
    this.fondo.position.x += (x - this.fondo.position.x) * Math.min(1, dt * 4);
    this.fondo.position.y += (y - this.fondo.position.y) * Math.min(1, dt * 4);
    if (Math.abs(x - this.fondo.position.x) + Math.abs(y - this.fondo.position.y) > 0.002) sigue = true;

    this.compositor.render();
    if (sigue && !this.pedido) this.pedido = requestAnimationFrame((t) => this.cuadro(t));
  }

  private ajustar(): void {
    const { clientWidth: ancho, clientHeight: alto } = this.lienzo;
    if (!ancho || !alto) return;
    const densidad = Math.min(devicePixelRatio, 1.5);
    this.render.setPixelRatio(densidad);
    this.render.setSize(ancho, alto, false);
    this.compositor.setPixelRatio(densidad);
    this.compositor.setSize(ancho, alto);
    this.camara.aspect = ancho / alto;
    // En pantallas angostas la cámara se aleja para que quepan los arcos.
    this.camara.position.set(0, 0, Math.max(9, 7.4 / this.camara.aspect));
    this.camara.updateProjectionMatrix();
    const imagen = this.fondo.material.map?.image as HTMLImageElement | undefined;
    if (imagen?.width) {
      const altoVisible = 2 * (this.camara.position.z - FONDO_Z) * Math.tan((this.camara.fov * Math.PI) / 360) * 1.06;
      const escala = Math.max(altoVisible, (altoVisible * this.camara.aspect * imagen.height) / imagen.width);
      this.fondo.scale.set((escala * imagen.width) / imagen.height, escala, 1);
    }
    this.despertar();
  }
}
