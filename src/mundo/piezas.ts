import * as THREE from 'three';
import type { Pieza } from '../reglas/escenario.ts';
import { sembrar } from './ruido.ts';
import { armar, type Taller } from './taller.ts';
import { altura, lomoDelPuente, NIVEL_AGUA } from './terreno.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const grados = Math.PI / 180;

/** Atado de juncos recargado en un muro. */
function haz(t: Taller, x: number, z: number, a: () => number): void {
  for (let i = 0; i < 16; i++) { const dx = (a() - 0.5) * 0.45, h = 1.7 + a() * 0.5; t.viga([x + dx, 0, z + (a() - 0.5) * 0.22], [x + dx * 1.7, h, z - 0.3 + (a() - 0.5) * 0.12], 0.045, 'junco'); }
  t.caja('junco', 0.5, 0.06, 0.3, [x, 0.95, z - 0.15], [0.15, 0, 0], '#c9b58c');
}

const extruir = (f: THREE.Shape, fondo: number) => new THREE.ExtrudeGeometry(f, { depth: fondo, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -fondo / 2);

export function puente(t: Taller, { x, z, ancho, largo }: { x: number; z: number; ancho: number; largo: number }): void {
  const L = largo / 2, f = new THREE.Shape(), a = sembrar(61);
  f.moveTo(-L, -1.7); f.lineTo(-L, lomoDelPuente(-L));
  for (let i = 1; i <= 16; i++) { const d = -L + (largo * i) / 16; f.lineTo(d, lomoDelPuente(d)); }
  f.lineTo(L, -1.7); f.lineTo(2.15, -1.7); f.absarc(0, -1.55, 2.15, 0, Math.PI, false); f.lineTo(-L, -1.7);
  t.en(x, 0, z, Math.PI / 2, () => {
    t.poner('piedra', extruir(f, ancho));
    for (const lado of [-1, 1]) {
      const n = 11;
      for (let i = 0; i < n; i++) { const d = -L + (largo * (i + 0.5)) / n; t.caja('piedra', largo / n - 0.03, 0.52 + a() * 0.08, 0.36, [d, lomoDelPuente(d) + 0.22, lado * (ancho / 2 + 0.02)], [0, (a() - 0.5) * 0.06, -Math.atan((lomoDelPuente(d) - lomoDelPuente(d + 0.1)) / 0.1)], '#f2f0e6', [2, 2, 1]); }
      for (let i = 0; i <= 12; i++) { const g = 0.12 + (i / 12) * (Math.PI - 0.24); t.caja('roca', 0.36, 0.46, 0.2, [Math.cos(g) * 2.36, -1.55 + Math.sin(g) * 2.36, lado * (ancho / 2 + 0.06)], [0, 0, g - Math.PI / 2], '#c9c4b6'); }
    }
  });
}

export function muelle(t: Taller, { x, z, largo, ancho, giro }: { x: number; z: number; largo: number; ancho: number; giro: number }): void {
  const a = sembrar(62);
  t.en(x, 0, z, giro * grados, () => {
    for (let i = 0; i < largo / 0.34; i++) t.caja('madera', 0.3, 0.09, ancho - 0.1 + a() * 0.2, [-largo / 2 + 0.17 + i * 0.34, 0.06 + (a() - 0.5) * 0.03, (a() - 0.5) * 0.08], [(a() - 0.5) * 0.02, (a() - 0.5) * 0.05, 0], '#cfc8bc');
    for (let i = 0; i <= 4; i++) for (const k of [-1, 1]) t.poner('madera', new THREE.CylinderGeometry(0.12, 0.14, 3.1, 7), { p: [-largo / 2 + 0.2 + (i * (largo - 0.4)) / 4, -0.9 + a() * 0.25, k * (ancho / 2)], tono: '#a79f93' });
  });
}

const muro = (t: Taller, p: Pieza) => {
  const a = sembrar(p.x * 13 + p.z), L = p.largo ?? 3;
  t.caja('piedra', L, 1.1, 0.5, [0, 0.3, 0], [0, 0, 0], '#e4e0d4', [Math.ceil(L * 2), 3, 1]);
  for (let x = -L / 2; x < L / 2 - 0.15;) { const w = 0.42 + a() * 0.38; t.caja('piedra', w - 0.03, 0.2 + a() * 0.14, 0.58 + a() * 0.1, [x + w / 2, 0.94, (a() - 0.5) * 0.08], [(a() - 0.5) * 0.12, (a() - 0.5) * 0.2, (a() - 0.5) * 0.12], '#f6f2e8'); x += w; }
  for (const k of [-1, 1]) t.piedra(0.34, [k * (L / 2 + 0.1), 0.1, a() * 0.2], a() * 90, 0.7, 1);
};
const cerca = (t: Taller, p: Pieza) => {
  const a = sembrar(p.x * 7 + p.z), L = p.largo ?? 4, n = Math.round(L / 1.35), P: number[] = [];
  const suelo = (x: number) => { const q = t.punto(x, 0, 0); return altura(q.x, q.z) - q.y; };
  for (let i = 0; i <= n; i++) { const x = -L / 2 + (L * i) / n, h = 1.05 + a() * 0.3; P.push(suelo(x)); t.viga([x, P[i] - 0.3, 0], [x + (a() - 0.5) * 0.16, P[i] + h, (a() - 0.5) * 0.16], 0.17); if (i) for (const y of [0.42, 0.86]) t.viga([x - L / n - 0.1, P[i - 1] + y + (a() - 0.5) * 0.14, 0.09], [x + 0.1, P[i] + y + (a() - 0.5) * 0.14, 0.09], 0.11); }
};
const gavilla = (t: Taller, p: Pieza) => {
  const a = sembrar(p.x * 3 + p.z), e = p.escala ?? 1;
  t.poner('junco', new THREE.LatheGeometry([[0.02, 0], [0.4, 0], [0.3, 0.5], [0.17, 1.2], [0.24, 1.7], [0.02, 1.8]].map(([r, y]) => new THREE.Vector2(r * e, y * e)), 14), { tono: '#6b5a3c' });
  for (let i = 0; i < 74; i++) { // cada junco se abre abajo y arriba, y se junta en el amarre
    const g = (i / 74) * 6.28 + a() * 0.2, r = (0.55 + 0.45 * Math.sqrt(a())) * e, c = Math.cos(g) * r, s = Math.sin(g) * r, gira = (a() - 0.5) * 0.3, tono = ['#fff1d0', '#d9c08c', '#b89a66'][i % 3];
    t.viga([c * 0.58, 0, s * 0.58], [c * 0.24, 1.2 * e, s * 0.24], 0.042, 'junco', tono);
    t.viga([c * 0.24, 1.18 * e, s * 0.24], [(c + s * gira) * (0.42 + a() * 0.2), (1.9 + a() * 0.55) * e, (s - c * gira) * (0.42 + a() * 0.2)], 0.036, 'junco', tono);
  }
  t.poner('junco', new THREE.TorusGeometry(0.25 * e, 0.045, 6, 18), { p: [0, 1.2 * e, 0], r: [Math.PI / 2, 0, 0], tono: '#a08a5c' });
};
const barril = (t: Taller, p: Pieza) => {
  const e = p.escala ?? 1;
  t.poner('madera', new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.39, 0.5], [0.3, 1], [0, 0.98]].map(([r, y]) => new THREE.Vector2(r * e, y * e)), 14));
  for (const y of [0.2, 0.8]) t.poner('hierro', new THREE.CylinderGeometry(0.365 * e, 0.365 * e, 0.07, 14, 1, true), { p: [0, y * e, 0] });
};
const mesa = (t: Taller) => {
  const a = sembrar(8);
  for (const x of [-1, 1]) for (const k of [-1, 1]) t.viga([x, 0, k * 0.4], [x, 0.85, -k * 0.18], 0.11);
  for (let i = 0; i < 26; i++) t.viga([-1.35 - a() * 0.2, 0.86 + a() * 0.24, (a() - 0.5) * 0.5], [1.3 + a() * 0.25, 0.86 + a() * 0.24, (a() - 0.5) * 0.5], 0.055, 'junco');
};
const carreta = (t: Taller) => {
  const a = sembrar(6);
  for (let i = 0; i < 5; i++) t.caja('madera', 2.1, 0.07, 0.23, [0, 0.72, -0.48 + i * 0.24]);
  for (const k of [-1, 1]) {
    t.caja('madera', 2.1, 0.3, 0.07, [0, 0.95, k * 0.6]); t.viga([0.9, 0.7, k * 0.45], [2.4, 0.5, k * 0.36], 0.09);
    t.poner('madera', new THREE.TorusGeometry(0.52, 0.06, 6, 20), { p: [-0.25, 0.55, k * 0.75] });
    for (let i = 0; i < 4; i++) { const g = (i / 4) * Math.PI; t.viga([-0.25 - Math.cos(g) * 0.5, 0.55 - Math.sin(g) * 0.5, k * 0.75], [-0.25 + Math.cos(g) * 0.5, 0.55 + Math.sin(g) * 0.5, k * 0.75], 0.07); }
  }
  for (let i = 0; i < 38; i++) t.viga([-1.15 - a() * 0.2, 0.85 + a() * 0.42, (a() - 0.5) * 0.9], [1.2 + a() * 0.2, 0.85 + a() * 0.42, (a() - 0.5) * 0.9], 0.06, 'junco');
};
const redes = (t: Taller, p: Pieza) => {
  const L = p.largo ?? 4, n = Math.max(1, Math.round(L / 2.4));
  for (let i = 0; i <= n; i++) { const x = -L / 2 + (L * i) / n; for (const k of [-1, 1]) t.viga([x, -0.9, k * 0.55], [x, 2.35, -k * 0.1], 0.13); }
  t.viga([-L / 2 - 0.4, 2.15, 0], [L / 2 + 0.4, 2.15, 0], 0.13);
  for (let i = 0; i < n; i++) {
    const w = L / n - 0.35, g = new THREE.PlaneGeometry(w, 1.5, 12, 6), q = g.getAttribute('position'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < q.count; k++) { const u = q.getX(k) / w + 0.5, v = 0.5 - q.getY(k) / 1.5; q.setY(k, 2.1 - v * (0.45 + 1.15 * Math.max(0, Math.sin(Math.PI * u)) ** 0.8)); q.setZ(k, Math.sin(u * 9) * 0.07 * v); uv.setXY(k, u * w * 1.6, v * 2.4); }
    t.poner('red', g, { p: [-L / 2 + (L * (i + 0.5)) / n, 0, 0], uv: false });
  }
};
const barca = (t: Taller) => {
  const n = 16, m = 8, pos: number[] = [], uv: number[] = [], ind: number[] = [], borde: THREE.Vector3[][] = [[], []];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * 2 - 1, w = 0.62 * (1 - Math.abs(s) ** 2.6), h = 0.5 + 0.3 * s * s;
    for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI, y = h - 0.62 * (1 - 0.35 * s * s) * Math.sin(a) ** 0.7; pos.push(s * 1.95, y, -Math.cos(a) * w); uv.push(s * 1.1, j / m); if (j === 0) borde[0].push(V(s * 1.95, y, -w)); if (j === m) borde[1].push(V(s * 1.95, y, w)); }
    if (i) for (let j = 0; j < m; j++) { const a = (i - 1) * (m + 1) + j, b = a + m + 1; ind.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  t.poner('madera', armar(pos, uv, ind), { uv: false, tono: '#a39a8e' });
  for (const b of borde) t.rama('madera', b, 0.055, 0.055, 5);
  for (const x of [-0.8, 0.5]) t.caja('madera', 0.26, 0.06, 1, [x, 0.36, 0]);
  t.viga([-1.3, 0.5, 0.3], [1.5, 0.62, -0.2], 0.05); t.caja('madera', 0.5, 0.03, 0.17, [1.6, 0.63, -0.22]);
};
const lapida = (t: Taller, p: Pieza) => {
  const a = sembrar((p.semilla ?? 1) + 200), w = 0.72 + a() * 0.2, h = 1 + a() * 0.35, f = new THREE.Shape();
  if (p.semilla === 3) { t.en(0, 0, 0, 0, () => { t.caja('roca', 0.24, 1.5, 0.2, [0, 0.6, 0]); t.caja('roca', 0.86, 0.24, 0.2, [0, 0.95, 0]); }, 0.1); return; }
  f.moveTo(-w / 2, -0.4); f.lineTo(w / 2, -0.4); f.lineTo(w / 2, h - w / 2); f.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); f.lineTo(-w / 2, -0.4);
  t.poner('roca', extruir(f, 0.2), { r: [(a() - 0.6) * 0.3, 0, (a() - 0.5) * 0.24], tono: '#c4c3b8' });
};

/** Puntos a lo largo de una guirnalda, cada tantos metros. Baja en medio por su propio peso. */
export function cuelga({ x, z, x2 = x, z2 = z, alto = 3, alto2 = alto }: Pieza, cada: number): THREE.Vector3[] {
  const a = V(x, altura(x, z) + alto, z), b = V(x2, altura(x2, z2) + alto2, z2), n = Math.max(2, Math.round(a.distanceTo(b) / cada));
  return Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n, p = a.clone().lerp(b, t); p.y -= a.distanceTo(b) * 0.055 * 4 * t * (1 - t); return p; });
}
/** Cuerda con farolitos de papel de un techo a otro. */
function guirnalda(t: Taller, p: Pieza): void {
  const orilla = [V(p.x, altura(p.x, p.z) + p.alto!, p.z), V(p.x2!, altura(p.x2!, p.z2!) + p.alto2!, p.z2!)], a = sembrar(p.x * 5 + p.z);
  t.rama('junco', [orilla[0], ...cuelga(p, 0.8), orilla[1]], 0.022, 0.022, 4, '#c9b58c');
  cuelga(p, 1.45).forEach((q, i) => {
    const r = 0.10 + a() * 0.03, g = new THREE.LatheGeometry([[0.01, -1.1], [0.62, -0.9], [1, -0.2], [0.94, 0.35], [0.55, 0.9], [0.01, 1]].map(([u, v]) => new THREE.Vector2(u * r, v * r * 1.25)), 8), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.3, 0.25 + uv.getY(k) * 0.15); // el vidrio más claro de la ventana
    t.viga([q.x, q.y, q.z], [q.x, q.y - 0.12, q.z], 0.02, 'junco');
    t.poner('ventana', g, { p: [q.x, q.y - 0.24, q.z], uv: false, tono: i % 3 ? '#ffffff' : '#ffd9b0' });
    // Dos aros sujetan el papel. De la base cuelga un rombo como los del puente.
    const y = q.y - 0.24;
    for (const lado of [-1, 1]) {
      t.poner('hierro', new THREE.CylinderGeometry(r * .72, r * .72, .028, 8), { p: [q.x, y + lado * r * 1.12, q.z] });
    }
    t.poner('barro', new THREE.CylinderGeometry(r * 1.02, r * 1.02, .012, 8), { p: [q.x, y, q.z], tono: '#9d4025' });
    t.poner('barro', new THREE.OctahedronGeometry(.038).scale(1, 1.7, 1), { p: [q.x, y - r * 1.3 - .05, q.z], tono: i % 3 ? '#ca4926' : '#f7b456' });
  });
}

/** Dónde cuelga el farol de una casa, junto a su puerta. La puerta queda donde la pone `casa` en arte3d/edificios.py. */
const juntoALaPuerta = (p: Pieza) => V((p.alda ? 0.6 : [0.6, -0.4, 0.9][p.semilla! % 3]) + 0.8, 1.5, p.ancho! / 2 + 0.62);
/** El farol que espera en la puerta de cada casa a quien salió a la mina. Son nueve casas y nueve vecinos. */
function farolDePuerta(t: Taller, { x, y, z }: THREE.Vector3): void {
  t.viga([x, y + 0.42, z - 0.56], [x, y + 0.42, z + 0.05], 0.035, 'hierro'); t.viga([x, y + 0.12, z - 0.54], [x, y + 0.42, z - 0.12], 0.028, 'hierro'); t.viga([x, y + 0.42, z], [x, y + 0.22, z], 0.014, 'hierro');
  t.poner('hierro', new THREE.ConeGeometry(0.17, 0.13, 6), { p: [x, y + 0.2, z] }); t.poner('hierro', new THREE.CylinderGeometry(0.14, 0.155, 0.04, 6), { p: [x, y - 0.17, z] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, dx = Math.sin(a) * 0.125, dz = Math.cos(a) * 0.125; t.viga([x + dx, y - 0.16, z + dz], [x + dx, y + 0.15, z + dz], 0.017, 'hierro'); }
  const g = new THREE.CylinderGeometry(0.095, 0.105, 0.28, 8), uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.3, 0.32); // el vidrio más claro de la ventana
  t.poner('ventana', g, { p: [x, y, z], uv: false, tono: '#ffe2b4' });
}
/** Los faroles de las puertas, ya en su lugar del mapa. */
export const farolesDePuerta = (piezas: Pieza[]): THREE.Vector3[] => piezas.filter((p) => p.tipo === 'casa').map((p) => juntoALaPuerta(p).applyAxisAngle(new THREE.Vector3(0, 1, 0), (p.giro ?? 0) * grados).add(V(p.x, altura(p.x, p.z), p.z)));

/** Lo que cada familia deja junto a su fachada. */
function alPie(t: Taller, p: Pieza): void {
  const a = sembrar(p.semilla ?? 1), A = p.ancho! / 2; farolDePuerta(t, juntoALaPuerta(p));
  if (!p.alda) { for (let i = 0; i < 2; i++) if (a() > 0.35) haz(t, -p.largo! / 2 + 0.5 + i * 0.55, A + 0.5, a); return; }
  haz(t, -2.5, A + 0.55, sembrar(3)); haz(t, 2.5, A + 0.55, sembrar(4));
  t.caja('roca', 1.5, 0.42, 0.6, [2.4, 0.1, A + 0.8]);
}

/** Los objetos sueltos del mapa. Los edificios y los árboles llegan de `edificios.ts`; aquí va lo que tienen recargado. */
export function construir(t: Taller, piezas: Pieza[]): void {
  for (const p of piezas) {
    if (p.tipo === 'guirnalda') { guirnalda(t, p); continue; }
    const y = p.tipo === 'barca' ? NIVEL_AGUA - 0.02 : p.tipo === 'redes' ? Math.max(altura(p.x, p.z), NIVEL_AGUA) : altura(p.x, p.z);
    t.en(p.x, y, p.z, (p.giro ?? 0) * grados, () => {
      switch (p.tipo) {
        case 'molino': case 'capilla': case 'taberna': case 'sauce': case 'arbol': case 'puesto': case 'pozo': case 'brasero': case 'farol': case 'banca': break;
        case 'casona': case 'cordeleria': case 'palafito': case 'ahumadero': case 'atalaya': case 'horno': case 'huerto': case 'espantapajaros': break;
        case 'casa': alPie(t, p); break;
        case 'roca': t.piedra(p.radio! * 1.15, [0, p.radio! * 0.25, 0], p.semilla!); break;
        case 'muro': muro(t, p); break;
        case 'cerca': cerca(t, p); break;
        case 'gavilla': gavilla(t, p); break;
        case 'barril': barril(t, p); break;
        case 'mesa': mesa(t); break;
        case 'carreta': carreta(t); break;
        case 'redes': redes(t, p); break;
        case 'barca': barca(t); break;
        case 'lapida': lapida(t, p); break;
        default: throw new Error(`Pieza desconocida: ${p.tipo}`);
      }
    });
  }
}
