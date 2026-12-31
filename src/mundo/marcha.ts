import * as THREE from 'three';
import { ANCHO, centro, RADIO, type Celda } from '../reglas/hexagonos.ts';
import type { Heroe } from './heroe.ts';
import type { Campo } from './geografia.ts';
import { limitar, mezcla } from './ruido.ts';

const MAX_RUTA = 60;

/** Las posiciones son las de los personajes, incluso a medio paso. Los anillos siguen
 * siendo legibles bajo ramas y sobre pendientes, sin agrandar los modelos. */
export class MarcasMapa extends THREE.InstancedMesh {
  private matriz = new THREE.Matrix4();

  constructor(private pies: THREE.Vector3[], rival = false, escala = 1) {
    const aro = new THREE.RingGeometry(0.83 * escala, 1.09 * escala, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
    const color = new THREE.MeshBasicMaterial({
      color: rival ? '#ff4933' : '#ffdf76', toneMapped: false, fog: false, transparent: true, depthTest: false, depthWrite: false,
    });
    super(aro, color, pies.length);
    this.visible = this.frustumCulled = false;
    this.renderOrder = 10;
  }

  mostrar(si: boolean): void {
    this.visible = si;
    if (!si) return;
    this.pies.forEach(({ x, y, z }, i) => this.setMatrixAt(i, this.matriz.setPosition(x, y + 0.12, z)));
    this.instanceMatrix.needsUpdate = true;
  }
}

/** Contorno de cada casilla libre, pegado al relieve. */
export function cuadricula(celdas: Iterable<Celda>, altura: Campo, piso: Campo): THREE.LineSegments {
  const pos: number[] = [];
  for (const c of celdas) {
    const [x, z] = centro(c),
      y0 = piso(x, z),
      v = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3 + Math.PI / 6,
          px = x + Math.cos(a) * RADIO * 0.95,
          pz = z + Math.sin(a) * RADIO * 0.95;
        return [px, Math.max(altura(px, pz), y0 - 0.25) + 0.09, pz];
      });
    v.forEach((p, i) => pos.push(...p, ...v[(i + 1) % 6]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.5, depthWrite: false }));
  l.visible = false;
  l.renderOrder = 1;
  return l;
}

/** Una casilla por paso. Cada integrante pisa la anterior de quien lo precede. */
export class Marcha {
  private rastro: Celda[] = [];
  private origen: Celda[] = [];
  private ruta: Celda[] = [];
  private avance = 0;
  readonly marcas: THREE.InstancedMesh;
  alPisar: (c: Celda) => void = () => {};
  constructor(
    private figuras: THREE.Group[],
    private heroes: Map<number, Heroe>,
    private piso: Campo,
    private paso = 1
  ) {
    const anillo = new THREE.RingGeometry(RADIO * 0.72, RADIO * 0.86, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
    this.marcas = new THREE.InstancedMesh(
      anillo,
      new THREE.MeshBasicMaterial({ color: '#ece7da', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      MAX_RUTA
    );
    this.marcas.count = 0;
    this.marcas.frustumCulled = false;
  }
  get andando(): boolean {
    return this.ruta.length > 0;
  }
  get actual(): Celda {
    return this.origen[0];
  }
  situar(celdas: Celda[]): void {
    this.parar();
    this.origen = this.rastro = celdas;
  }
  parar(): void {
    this.ruta = [];
    this.marcar(null);
  }
  caminar(ruta: Celda[]): void {
    if (!ruta.length) return;
    this.marcar(ruta);
    this.ruta = [...ruta];
    this.avance = 0;
    this.origen = this.rastro;
    this.rastro = [this.ruta[0], ...this.origen].slice(0, this.figuras.length);
  }
  marcar(ruta: Celda[] | null): void {
    const m = new THREE.Matrix4(),
      n = Math.min(ruta?.length ?? 0, MAX_RUTA);
    for (let i = 0; i < n; i++) {
      const [x, z] = centro(ruta![i]),
        k = i === n - 1 ? 1.12 : 0.42;
      this.marcas.setMatrixAt(i, m.makeScale(k, 1, k).setPosition(x, this.piso(x, z) + 0.1, z));
    }
    this.marcas.count = n;
    this.marcas.instanceMatrix.needsUpdate = true;
  }
  actualizar(dt: number, quieto: boolean): void {
    if (!this.ruta.length) return;
    this.avance += quieto ? 1 : dt / this.paso;
    while (this.avance >= 1 && this.ruta.length) {
      this.alPisar(this.ruta.shift()!);
      this.avance = this.ruta.length ? this.avance - 1 + (quieto ? 1 : 0) : 1;
      if (this.ruta.length) {
        this.origen = this.rastro;
        this.rastro = [this.ruta[0], ...this.origen].slice(0, this.figuras.length);
      }
    }
    const t = limitar(this.avance),
      sigue = this.ruta.length > 0;
    this.figuras.forEach((f, i) => {
      const [ax, az] = centro(this.origen[i]),
        [bx, bz] = centro(this.rastro[i]),
        x = mezcla(ax, bx, t),
        z = mezcla(az, bz, t);
      const h = this.heroes.get(i),
        anda = sigue && (ax !== bx || az !== bz);
      f.position.set(x, mezcla(this.piso(ax, az), this.piso(bx, bz), t) + (h ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * 0.07), z);
      h?.caminar(anda ? ANCHO / this.paso : 0);
      if (ax !== bx || az !== bz) h?.mirar(Math.atan2(bx - ax, bz - az));
    });
    if (!this.ruta.length) {
      this.origen = this.rastro;
      this.marcar(null);
    }
  }
}
