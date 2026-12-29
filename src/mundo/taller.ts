import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ruido, sembrar } from './ruido.ts';

export type Material = 'yeso' | 'madera' | 'paja' | 'fleco' | 'piedra' | 'roca' | 'hierro' | 'junco' | 'ventana' | 'rojo' | 'red' | 'corteza' | 'ramitas' | 'oscuro' | 'hoja' | 'cera' | 'lona' | 'barro' | 'brasa' | 'forja';
export type Trio = [number, number, number];
/** Metros que cubre cada repetición de la textura. */
const TILE: Partial<Record<Material, number>> = { paja: 2.4, madera: 1.7, yeso: 2.6, piedra: 2.3, roca: 1.6, junco: 1.4, corteza: 1.6 };

/** Reúne las partes por material para dibujar todo el pueblo con pocas llamadas. */
export class Taller {
  private lotes = new Map<Material, THREE.BufferGeometry[]>();
  private base = new THREE.Matrix4();
  azar = sembrar(1);

  /** Todo lo que se ponga dentro de `hacer` queda respecto a este punto. */
  en(x: number, y: number, z: number, giro: number, hacer: () => void, inclina = 0): void {
    const previa = this.base.clone();
    this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(inclina, giro, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    hacer();
    this.base.copy(previa);
  }
  punto(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.base); }

  poner(material: Material, geo: THREE.BufferGeometry, { p = [0, 0, 0], r = [0, 0, 0], tono = '#ffffff', uv = true }: { p?: Trio; r?: Trio; tono?: string; uv?: boolean } = {}): void {
    let g = geo;
    if (uv && TILE[material]) { g = g.index ? g.toNonIndexed() : g; cubrir(g, TILE[material]!, material === 'madera' || material === 'junco', this.azar()); }
    else if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)));
    g.applyMatrix4(this.base);
    const n = g.getAttribute('position').count, color = new Float32Array(n * 3), c = new THREE.Color(tono).multiplyScalar(0.88 + this.azar() * 0.24);
    for (let i = 0; i < n; i++) color.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
    if (!this.lotes.has(material)) this.lotes.set(material, []);
    this.lotes.get(material)!.push(g);
  }

  caja(material: Material, w: number, h: number, d: number, p: Trio, r: Trio = [0, 0, 0], tono?: string, cortes: Trio = [1, 1, 1]): void {
    this.poner(material, new THREE.BoxGeometry(w, h, d, ...cortes), { p, r, tono });
  }
  /** Viga recta entre dos puntos. */
  viga(a: Trio, b: Trio, grueso: number, material: Material = 'madera', tono?: string): void {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.BoxGeometry(d.length(), grueso, grueso);
    if (TILE[material]) cubrirIndexada(g, TILE[material]!, this.azar());
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()));
    this.poner(material, g, { p: p.add(q).multiplyScalar(0.5).toArray() as Trio, tono, uv: false });
  }
  /** Rama o cuerda que se adelgaza. En `uv.y` queda qué tan lejos está de su origen, para que el viento la mueva. */
  rama(material: Material, puntos: THREE.Vector3[], r0: number, r1: number, lados = 5, tono?: string): void {
    const pos: number[] = [], uv: number[] = [], ind: number[] = [], n = puntos.length, giro = new THREE.Quaternion(), arriba = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), dir = puntos[Math.min(n - 1, i + 1)].clone().sub(puntos[Math.max(0, i - 1)]).normalize(), r = r0 + (r1 - r0) * t;
      giro.setFromUnitVectors(arriba, dir);
      for (let k = 0; k <= lados; k++) { const a = (k / lados) * Math.PI * 2; v.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(giro).add(puntos[i]); pos.push(v.x, v.y, v.z); uv.push(k / lados, t); }
      if (i) for (let k = 0; k < lados; k++) { const a = (i - 1) * (lados + 1) + k, b = a + lados + 1; ind.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    this.poner(material, armar(pos, uv, ind), { uv: false, tono });
  }
  /** Piedra redondeada e irregular. */
  piedra(radio: number, p: Trio, semilla: number, achatada = 0.72, detalle = 3, tono = '#b4b3a8'): void {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, detalle).deleteAttribute('normal').deleteAttribute('uv')), a = g.getAttribute('position');
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = radio * (0.68 + 0.5 * ruido(x * 1.3 + semilla, y * 1.3, z * 1.3 + semilla) + 0.18 * ruido(x * 4 + semilla, y * 4, z * 4));
      a.setXYZ(i, x * k, y * k * achatada, z * k);
    }
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(a.count * 2), 2));
    this.poner('roca', g, { p, tono });
  }

  /** Junta cada material en una sola malla. `retocar` recibe cada vértice para darle irregularidad, sombra y musgo. */
  terminar(materiales: Record<Material, THREE.Material>, retocar?: (g: THREE.BufferGeometry, m: Material) => void): THREE.Mesh[] {
    return [...this.lotes].map(([nombre, partes]) => {
      const g = mergeGeometries(partes);
      partes.forEach((p) => p.dispose());
      retocar?.(g, nombre);
      const malla = new THREE.Mesh(g, materiales[nombre]);
      malla.castShadow = nombre !== 'ventana'; malla.receiveShadow = true;
      return malla;
    });
  }
}

export function armar(pos: number[], uv: number[], ind: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

/** Textura en metros, proyectada según hacia dónde mira cada cara. Con `veta`, las líneas siguen el lado más largo. */
function cubrir(g: THREE.BufferGeometry, metros: number, veta: boolean, corrida: number): void {
  g.computeBoundingBox();
  const s = g.boundingBox!.getSize(new THREE.Vector3()), largo = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2;
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  let cara = 0;
  for (let i = 0; i < p.count; i++) {
    if (i % 3 === 0) { const nn = [0, 1, 2].map((e) => Math.abs(n.getComponent(i, e) + n.getComponent(i + 1, e) + n.getComponent(i + 2, e))); cara = nn.indexOf(Math.max(...nn)); } // las tres esquinas del triángulo usan el mismo lado
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    let [a, b] = cara === 0 ? [2, 1] : cara === 1 ? [0, 2] : [0, 1];
    if (veta && b === largo) [a, b] = [b, a];
    uv[i * 2] = v[a] / metros + corrida; uv[i * 2 + 1] = v[b] / metros + corrida;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function cubrirIndexada(g: THREE.BufferGeometry, metros: number, corrida: number): void { // vigas: cada cara de la caja, con la veta a lo largo de x
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / metros + corrida, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / metros + corrida);
}
