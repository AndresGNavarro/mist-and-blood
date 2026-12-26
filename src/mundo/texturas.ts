import * as THREE from 'three';
import { mezcla, ruido, sembrar } from './ruido.ts';

const LADO = 512, FINURA = 2; // se dibuja en unidades de 512 y se guarda al doble de resolución
type Pincel = (ctx: CanvasRenderingContext2D, azar: () => number) => void;

/** Pinta una textura que se repite sin costura: cada trazo cerca del borde se vuelve a dibujar del otro lado. */
function lienzo(fondo: string, semilla: number, pintar: Pincel): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = LADO * FINURA;
  const ctx = c.getContext('2d')!;
  ctx.scale(FINURA, FINURA);
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, LADO, LADO);
  pintar(ctx, sembrar(semilla));
  return c;
}
function repetido(ctx: CanvasRenderingContext2D, x: number, y: number, alcance: number, dibujar: () => void): void {
  for (const dx of [-LADO, 0, LADO]) for (const dy of [-LADO, 0, LADO]) {
    if (x + dx < -alcance || x + dx > LADO + alcance || y + dy < -alcance || y + dy > LADO + alcance) continue;
    ctx.save(); ctx.translate(x + dx, y + dy); dibujar(); ctx.restore();
  }
}
function trazos(ctx: CanvasRenderingContext2D, azar: () => number, n: number, largo: number, grueso: number, giro: number, desorden: number, colores: string[], opaco = 0.6): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const l = largo * (0.4 + azar()), g = grueso * (0.5 + azar()), a = giro + (azar() - 0.5) * desorden, curva = (azar() - 0.5) * l * 0.2, color = colores[Math.floor(azar() * colores.length)], alfa = opaco * (0.4 + azar() * 0.6);
    repetido(ctx, azar() * LADO, azar() * LADO, l, () => {
      ctx.rotate(a); ctx.globalAlpha = alfa; ctx.strokeStyle = color; ctx.lineWidth = g;
      ctx.beginPath(); ctx.moveTo(-l / 2, 0); ctx.quadraticCurveTo(0, curva, l / 2, 0); ctx.stroke();
    });
  }
}

const pinturas: Record<string, () => HTMLCanvasElement> = {
  junco: () => lienzo('#8a7146', 7, (c, a) => {
    trazos(c, a, 1500, 300, 5, 0, 0.06, ['#b2955f', '#6b5531', '#c9ad75', '#4a3a22', '#9a7f4e'], 0.75);
  }),
};

/** Color y relieve de una superficie, a partir del mismo dibujo. */
export function superficie(nombre: string): { map: THREE.Texture; bumpMap: THREE.Texture } {
  const c = pinturas[nombre](), hacer = (color: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: hacer(true), bumpMap: hacer(false) };
}

/** Red de pesca: cuerdas cruzadas sobre fondo transparente. */
export function red(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = '#a3977a'; ctx.lineWidth = 3.5;
  for (let i = -8; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32 + 256, 256); ctx.moveTo(i * 32 + 256, 0); ctx.lineTo(i * 32, 256); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Relieve del agua en los canales rojo y verde, repetible. */
export function ondas(): THREE.DataTexture {
  const n = 256, datos = new Uint8Array(n * n * 4), alto = new Float32Array(n * n);
  const vuelta = (x: number, y: number, f: number) => { // ruido que se repite cada n
    const u = x / n, v = y / n, m = (a: number, b: number) => ruido(a * f + 50, b * f + 50);
    return mezcla(mezcla(m(u, v), m(u - 1, v), u), mezcla(m(u, v - 1), m(u - 1, v - 1), u), v);
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) alto[y * n + x] = vuelta(x, y, 9) * 0.6 + vuelta(x, y, 22) * 0.3 + vuelta(x, y, 47) * 0.12;
  const h = (x: number, y: number) => alto[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) datos.set([128 + (h(x + 1, y) - h(x - 1, y)) * 900, 128 + (h(x, y + 1) - h(x, y - 1)) * 900, h(x, y) * 255, 255], (y * n + x) * 4);
  const t = new THREE.DataTexture(datos, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
