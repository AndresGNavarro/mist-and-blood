import * as THREE from 'three';

const COLUMNAS = 5, FILAS = 4, CELDA = 256;
// Triángulo de cada cara dentro de su celda, con la punta hacia arriba.
const ESQUINAS = [[0.5, 0.96], [0.1, 0.27], [0.9, 0.27]] as const;

export interface Cara { numero: number; normal: THREE.Vector3; arriba: THREE.Vector3 }

/** Reparte los números de modo que dos caras opuestas siempre sumen 21, como en un d20 real. */
export function numerar(geometria: THREE.BufferGeometry): Cara[] {
  const p = geometria.getAttribute('position');
  const caras = Array.from({ length: p.count / 3 }, (_, i) => {
    const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i * 3 + k));
    const centro = v[0].clone().add(v[1]).add(v[2]).divideScalar(3);
    return { numero: 0, normal: centro.clone().normalize(), arriba: v[0].clone().sub(centro).normalize() };
  });
  // Saltar de 7 en 7 evita que los números altos queden juntos.
  const altos = Array.from({ length: 10 }, (_, i) => 20 - ((i * 7) % 10));
  for (const cara of caras) {
    if (cara.numero) continue;
    cara.numero = altos.shift()!;
    caras.find((c) => c.normal.dot(cara.normal) < -0.999)!.numero = 21 - cara.numero;
  }
  return caras;
}

function textura(caras: Cara[]): THREE.CanvasTexture {
  const lienzo = document.createElement('canvas');
  lienzo.width = COLUMNAS * CELDA;
  lienzo.height = FILAS * CELDA;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#3a4048';
  c.fillRect(0, 0, lienzo.width, lienzo.height);
  for (let i = 0; i < 5200; i++) { // hierro gastado
    c.fillStyle = Math.random() < 0.5 ? 'rgb(12 14 17 / 0.16)' : 'rgb(170 180 190 / 0.09)';
    c.fillRect(Math.random() * lienzo.width, Math.random() * lienzo.height, 1 + Math.random() * 14, 1 + Math.random() * 2);
  }
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  caras.forEach(({ numero }, i) => {
    const x = (i % COLUMNAS) * CELDA, y = Math.floor(i / COLUMNAS) * CELDA;
    c.beginPath();
    ESQUINAS.forEach(([u, v], k) => c[k ? 'lineTo' : 'moveTo'](x + u * CELDA, y + (1 - v) * CELDA));
    c.closePath();
    c.strokeStyle = '#8d97a1';
    c.lineWidth = 9;
    c.stroke();
    c.font = '700 74px "Palatino Linotype", Palatino, serif'; // sus cifras no se confunden: el 11 no parece II
    c.fillStyle = '#0b0d10';
    c.fillText(String(numero), x + CELDA / 2 + 2, y + CELDA * 0.615 + 3);
    c.fillStyle = '#e9e4d6';
    c.fillText(String(numero), x + CELDA / 2, y + CELDA * 0.615);
    if (numero === 6 || numero === 9) c.fillRect(x + CELDA / 2 - 20, y + CELDA * 0.65, 40, 5);
  });
  const t = new THREE.CanvasTexture(lienzo);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Dado {
  readonly malla: THREE.Mesh;
  private caras: Cara[];

  constructor(radio: number) {
    const geometria = new THREE.IcosahedronGeometry(radio, 0);
    this.caras = numerar(geometria);
    const uv = geometria.getAttribute('uv') as THREE.BufferAttribute;
    this.caras.forEach((_, i) => ESQUINAS.forEach(([u, v], k) => {
      uv.setXY(i * 3 + k, ((i % COLUMNAS) + u) / COLUMNAS, 1 - (Math.floor(i / COLUMNAS) + 1 - v) / FILAS);
    }));
    this.malla = new THREE.Mesh(geometria, new THREE.MeshStandardMaterial({ map: textura(this.caras), metalness: 0.45, roughness: 0.42, flatShading: true }));
  }

  /** Giro que deja el número de frente y derecho para quien mira desde `camara`. */
  orientacion(numero: number, camara: THREE.Camera): THREE.Quaternion {
    const cara = this.caras.find((c) => c.numero === numero)!;
    const base = (arriba: THREE.Vector3, frente: THREE.Vector3) => {
      const derecha = arriba.clone().cross(frente).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(derecha, frente.clone().cross(derecha), frente));
    };
    const haciaCamara = camara.position.clone().sub(this.malla.position).normalize();
    const arribaCamara = new THREE.Vector3(0, 1, 0).applyQuaternion(camara.quaternion);
    return base(arribaCamara, haciaCamara).multiply(base(cara.arriba, cara.normal).invert());
  }
}
