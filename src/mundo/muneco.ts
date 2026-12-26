import * as THREE from 'three';
import { Taller, type Material } from './taller.ts';

/** Muñeco de práctica con ruedas: hace de enemigo mientras se modelan los de verdad. Mira hacia +Z. */
export function armarMuneco(mats: Partial<Record<Material, THREE.Material>>): THREE.Mesh[] {
  const t = new Taller();
  // Base de tablones con cuatro ruedas
  for (const x of [-0.2, 0, 0.2]) t.caja('madera', 0.19, 0.07, 0.78, [x, 0.2, 0], [0, 0, 0], '#9a8f80');
  for (const z of [-0.27, 0.27]) {
    t.caja('madera', 0.86, 0.07, 0.09, [0, 0.14, z], [0, 0, 0], '#7d7468');
    for (const x of [-0.4, 0.4]) { t.poner('madera', new THREE.CylinderGeometry(0.13, 0.13, 0.06, 18), { p: [x, 0.13, z], r: [0, 0, Math.PI / 2], tono: '#8a7d6b' }); t.poner('hierro', new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10), { p: [x, 0.13, z], r: [0, 0, Math.PI / 2], uv: false }); }
  }
  t.viga([0, 0.2, 0], [0, 1.62, 0], 0.1);
  for (const [x, z] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) t.viga([x, 0.24, z], [x * 0.2, 0.62, z * 0.2], 0.05);
  t.viga([-0.52, 1.3, 0], [0.52, 1.3, 0], 0.075);
  // Costal relleno de paja, amarrado al poste
  const saco = [[0.02, 0.66], [0.15, 0.68], [0.235, 0.78], [0.262, 0.95], [0.255, 1.12], [0.225, 1.27], [0.15, 1.38], [0.075, 1.43], [0.06, 1.46]].map(([r, y]) => new THREE.Vector2(r, y));
  t.poner('lona', new THREE.LatheGeometry(saco, 26), { tono: '#b3a688' });
  const cabeza = [[0.05, 1.45], [0.085, 1.48], [0.145, 1.56], [0.155, 1.66], [0.12, 1.76], [0.05, 1.81], [0.045, 1.84], [0.075, 1.88], [0.01, 1.89]].map(([r, y]) => new THREE.Vector2(r, y));
  t.poner('lona', new THREE.LatheGeometry(cabeza, 22), { tono: '#c0b394' });
  for (const [r, y] of [[0.245, 0.82], [0.24, 1.2], [0.075, 1.455], [0.052, 1.825]]) t.poner('junco', new THREE.TorusGeometry(r + 0.012, 0.014, 6, 30), { p: [0, y, 0], r: [Math.PI / 2, 0, 0], tono: '#6f5f45', uv: false });
  for (const x of [-0.5, 0.5]) for (let i = 0; i < 9; i++) { const a = i * 0.7; t.viga([x * 0.9, 1.3, 0], [x * 1.26, 1.3 + Math.sin(a) * 0.05, Math.cos(a) * 0.05], 0.011, 'junco', '#b9a268'); }
  // Blanco pintado en el pecho
  for (const [r0, r1] of [[0, 0.035], [0.075, 0.1]]) {
    const g = new THREE.RingGeometry(r0, r1, 28, 3), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, y + 1.0, Math.sqrt(0.262 ** 2 - x * x) + 0.006 - Math.abs(y) * 0.12); }
    g.computeVertexNormals(); t.poner('rojo', g, { tono: '#5f2430', uv: false });
  }
  return t.terminar(mats as Record<Material, THREE.Material>);
}

/** Se ladea como un resorte cuando lo golpean. */
export class Muneco {
  readonly raiz = new THREE.Group();
  private cuerpo = new THREE.Group();
  private ladeo = new THREE.Vector2();
  private empuje = new THREE.Vector2();
  /** Qué tan pronto se endereza: poco cuando está aturdido. */
  freno = 5;
  rumbo = 0;

  constructor(mallas: THREE.Mesh[]) {
    this.cuerpo.add(...mallas.map((m) => { const c = m.clone(); c.frustumCulled = false; return c; }));
    this.raiz.add(this.cuerpo); this.raiz.visible = false;
  }
  poner(p: THREE.Vector3, rumbo: number): void {
    this.raiz.position.copy(p); this.rumbo = this.raiz.rotation.y = rumbo; this.raiz.visible = true;
    this.ladeo.set(0, 0); this.empuje.set(0, 0); this.freno = 5;
  }
  /** `hacia` va en coordenadas de la escena. */
  sacudir(hacia: THREE.Vector3, fuerza: number): void { this.empuje.x += hacia.x * fuerza; this.empuje.y += hacia.z * fuerza; }
  actualizar(dt: number): void {
    const r = this.raiz.rotation, falta = Math.atan2(Math.sin(this.rumbo - r.y), Math.cos(this.rumbo - r.y));
    r.y += falta * Math.min(1, dt * 7);
    for (let resto = dt; resto > 0; resto -= 0.01) { const h = Math.min(0.01, resto); this.empuje.addScaledVector(this.ladeo, -130 * h).multiplyScalar(Math.exp(-this.freno * h)); this.ladeo.addScaledVector(this.empuje, h); }
    this.ladeo.clampLength(0, 0.95);
    const largo = this.ladeo.length();
    const eje = new THREE.Vector3(this.ladeo.y, 0, -this.ladeo.x).applyAxisAngle(new THREE.Vector3(0, 1, 0), -r.y).normalize();
    this.cuerpo.quaternion.setFromAxisAngle(eje, largo);
  }
}
