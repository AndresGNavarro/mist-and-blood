import * as THREE from 'three';
import { sembrar } from './ruido.ts';
import { Taller, type Material } from './taller.ts';

/** El perfil de la campana, del labio a la corona. Cuelga del yugo, que está en 0. */
const PERFIL = new THREE.SplineCurve([[0.32, -0.85], [0.365, -0.86], [0.36, -0.82], [0.31, -0.72], [0.262, -0.58], [0.232, -0.42], [0.215, -0.3], [0.185, -0.215], [0.11, -0.175], [0.01, -0.165]].map(([r, y]) => new THREE.Vector2(r, y)));
const PASOS = 40;

/** Bronce viejo a pincel: manchas, verdín que escurre y tres cenefas; la de en medio es una cuerda, por el oficio del pueblo. */
function bronce(): THREE.CanvasTexture {
  const W = 1024, H = 512, l = document.createElement('canvas'), a = sembrar(31); l.width = W; l.height = H;
  const x = l.getContext('2d')!, puntos = PERFIL.getSpacedPoints(PASOS); x.lineCap = x.lineJoin = 'round';
  /** Fila del lienzo para una altura de la campana. */
  const fila = (y: number) => { const k = Math.max(3, puntos.findIndex((p, i) => i > 2 && p.y >= y)); return H * (1 - k / PASOS); };
  /** Repite lo que se pinte cerca de la orilla, para que no se note dónde empieza la vuelta. */
  const vuelta = (pinta: () => void) => { for (const d of [-W, 0, W]) { x.save(); x.translate(d, 0); pinta(); x.restore(); } };
  const mancha = (cx: number, cy: number, w: number, h: number, color: string) => { const b = Array.from({ length: 9 }, () => 0.62 + a() * 0.55); vuelta(() => { x.fillStyle = color; x.beginPath(); b.forEach((k, i) => { const g = (i / 9) * Math.PI * 2; x.lineTo(cx + Math.cos(g) * w * k, cy + Math.sin(g) * h * k); }); x.closePath(); x.fill(); }); };
  x.fillStyle = '#9a5a30'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) mancha(a() * W, a() * H, 26 + a() * 60, 12 + a() * 34, ['#7c4226', '#84492a', '#b87238', '#a96432'][Math.floor(a() * 4)]);
  for (let i = 0; i < 30; i++) mancha(a() * W, a() * H, 6 + a() * 26, 3 + a() * 9, ['#e0a04c', '#d08a40', '#5a2c1e'][Math.floor(a() * 3)]);
  const escurre = (y: number, n: number, largo: number) => { for (let i = 0; i < n; i++) { const cx = a() * W, b = largo * (0.3 + a()); mancha(cx, y + b * 0.4, 5 + a() * 13, b * 0.6, a() < 0.6 ? '#3f8c80' : '#2c6a68'); if (a() < 0.5) mancha(cx + 3, y + b * 0.2, 3 + a() * 5, b * 0.3, '#7cc0a8'); } };
  escurre(fila(-0.2), 22, 70); escurre(fila(-0.42), 15, 46); escurre(fila(-0.7), 18, 34);
  const raya = (y: number, g: number, color: string) => { x.strokeStyle = color; x.lineWidth = g; x.beginPath(); for (let i = 0; i <= 64; i++) x.lineTo((i / 64) * W, y + Math.sin((i / 64) * Math.PI * 14) * 1.2); x.stroke(); };
  for (const [y, claro] of [[-0.27, 5], [-0.75, 7], [-0.8, 4]]) { raya(fila(y), claro + 7, '#1a0f12'); raya(fila(y) - 1, claro, '#c98a44'); }
  const y = fila(-0.43); raya(y, 40, '#1a0f12'); raya(y, 31, '#a8662f');
  for (let i = 0; i < 40; i++) { const c = (i / 40) * W; for (const [g, color, d] of [[4.5, '#1a0f12', 0], [4, '#e6ac58', 9]] as [number, string, number][]) vuelta(() => { x.strokeStyle = color; x.lineWidth = g; x.beginPath(); x.moveTo(c + d - 11, y + 13); x.quadraticCurveTo(c + d + 2, y + 3, c + d + 11, y - 13); x.stroke(); }); }
  const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

/** La campana de un pueblo, colgada de su yugo de madera. El origen queda en el yugo. */
export function campanaDePueblo(mats: Record<Material, THREE.Material>): THREE.Mesh[] {
  const metal = new THREE.MeshStandardMaterial({ map: bronce(), metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide }), t = new Taller(); t.azar = sembrar(9);
  t.caja('madera', 0.9, 0.15, 0.18, [0, -0.05, 0], [0, 0, 0], '#8a6a4c'); t.caja('madera', 0.5, 0.09, 0.14, [0, 0.05, 0], [0, 0, 0], '#7a5c42');
  for (const x of [-0.13, 0.13]) t.caja('hierro', 0.045, 0.27, 0.2, [x, -0.055, 0], [0, 0, 0], '#6a6f78');
  const badajo = new THREE.SphereGeometry(0.075, 14, 10).translate(0, -0.89, 0), uv = badajo.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, 0.12 + uv.getY(i) * 0.1);
  return [new THREE.Mesh(new THREE.LatheGeometry(PERFIL.getSpacedPoints(PASOS), 48), metal), new THREE.Mesh(badajo, metal), ...t.terminar(mats)];
}
