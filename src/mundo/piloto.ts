import * as THREE from 'three';

const carpeta = `${import.meta.env.BASE_URL}effekseer/`;
const archivos = ['cometa', 'pira', 'marea', 'rocio', 'anima'] as const;
let motor: Promise<void> | undefined;

/** El patio comparte el WebGL de Three. El resto del juego no descarga el motor. */
function iniciar(): Promise<void> {
  return motor ??= new Promise((ok, falla) => {
    const script = document.createElement('script');
    script.src = carpeta + 'runtime/effekseer.min.js';
    script.onerror = () => falla(new Error('No se pudo cargar Effekseer'));
    script.onload = () => effekseer.initRuntime(carpeta + 'runtime/effekseer.wasm', ok, () => falla(new Error('No se pudo iniciar WebAssembly')));
    document.head.append(script);
  });
}

export class Piloto {
  private contexto: effekseer.EffekseerContext;
  private efectos = new Map<string, effekseer.EffekseerEffect>();
  private activos = new Set<effekseer.EffekseerHandle>();
  private matriz = new Float32Array(16);
  private capa = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));

  /** `lista` cambia los efectos que se cargan; por defecto, los cinco del piloto. */
  static async cargar(render: THREE.WebGLRenderer, escena: THREE.Scene, lista: readonly string[] = archivos): Promise<Piloto> {
    let limite = 0;
    const cargar = async () => {
      await iniciar();
      const p = new Piloto(render);
      await Promise.all(lista.map((n) => p.cargarEfecto(n)));
      return p;
    };
    // Algunas versiones del cargador no avisan si falla el WASM o una textura.
    const espera = new Promise<never>((_, falla) => {
      limite = window.setTimeout(() => falla(new Error('Effekseer tardó demasiado en cargar')), 15000);
    });
    try {
      const p = await Promise.race([cargar(), espera]);
      escena.add(p.capa);
      return p;
    } finally { clearTimeout(limite); }
  }

  private constructor(render: THREE.WebGLRenderer) {
    const c = this.contexto = effekseer.createContext();
    c.init(render.getContext(), { instanceMaxCount: 1024, squareMaxCount: 2048 });
    // Evita consultar al controlador de la GPU por cada estado de WebGL en cada cuadro.
    c.setRestorationOfStatesFlag(false);
    render.resetState();
    // El último objeto transparente se dibuja antes de resolver el antialias y el brillo.
    // La geometría vacía solo sitúa esa llamada en la cola de Three. Se conserva la profundidad del patio.
    this.capa.geometry.setDrawRange(0, 0);
    this.capa.frustumCulled = this.capa.visible = false;
    this.capa.renderOrder = 1000;
    this.capa.onAfterRender = (renderer, _, camara) => {
      c.setProjectionMatrix(camara.projectionMatrix.toArray(this.matriz));
      c.setCameraMatrix(camara.matrixWorldInverse.toArray(this.matriz));
      const destino = renderer.getRenderTarget();
      try { c.draw(); }
      finally {
        // Three vuelve al mismo destino para resolver el suavizado antes de aplicar el brillo.
        renderer.resetState();
        renderer.setRenderTarget(destino);
      }
    };
  }

  private cargarEfecto(nombre: string): Promise<void> {
    return new Promise((ok, falla) => {
      const efecto = this.contexto.loadEffect(carpeta + nombre + '.efkefc', 1, ok,
        (motivo, ruta) => falla(new Error(`${motivo} (${ruta})`)));
      this.efectos.set(nombre, efecto);
    });
  }

  lanzar(nombre: string, p: THREE.Vector3, escala: number, velocidad = 1): effekseer.EffekseerHandle | undefined {
    const h = this.contexto.play(this.efectos.get(nombre)!, p.x, p.y, p.z);
    if (!h) return;
    h.setScale(escala, escala, escala);
    h.setSpeed(velocidad);
    this.activos.add(h);
    this.capa.visible = true;
    return h;
  }

  actualizar(dt: number): void {
    if (!this.activos.size || dt <= 0) return;
    this.contexto.update(dt * 60);
    for (const h of this.activos) if (!h.exists) this.activos.delete(h);
    this.capa.visible = !!this.activos.size;
  }

  limpiar(): void {
    if (!this.activos.size) return;
    this.contexto.stopAll();
    // El motor retira las partículas y después recicla sus grupos.
    this.contexto.update(1);
    this.contexto.update(1);
    this.activos.clear();
    this.capa.visible = false;
  }
}
