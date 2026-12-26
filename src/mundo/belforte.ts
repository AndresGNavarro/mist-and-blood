import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mezcla, sembrar, suave } from './ruido.ts';

type V = [number, number, number];
/** Lo que es cada cara; el dibujo de ventanas, tejas y rosetón se hace por píxel según este número. */
const ROCA = 0, CASA = 1, TEJA = 2, LUMBRE = 3, ROSETON = 4, MURO = 5, MADERA = 6, TELA = 7;
const BASE = 17; // a esta altura descansa la campana, en lo alto de la colina

const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
float capas(vec2 p){ float v = 0., a = .5; for(int i=0;i<4;i++){ v += a*ruido(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return v; }`;

/** Lo que comparten la campana y la ciudad: la luna, el resplandor de la grieta y la niebla que sube del lago. */
const LUZ = /* glsl */ `
uniform float uTiempo, uRayo;
varying vec3 vP, vN;
const vec3 LUNA = vec3(-.62, .58, .53), HERIDA = vec3(2.6, 27., 18.);
/** Tres tonos planos, con la orilla quebrada como de pincel. */
vec3 pintar(vec3 color, vec3 n, float brocha, float calor){
  float d = dot(n, normalize(LUNA)) + brocha;
  float luz = .10 + .10 * smoothstep(.06, .12, d) + .24 * smoothstep(.48, .54, d) + .30 * smoothstep(.86, .91, d);
  vec3 c = color * mix(vec3(.26, .60, .95), vec3(.62, 1.0, 1.02), smoothstep(.1, .6, luz)) * luz;
  vec3 h = HERIDA - vP; float lejos = length(h), cae = 1. / (1. + lejos * lejos * .011), q = max(dot(n, h / lejos) * .8 + .2, 0.) * cae + brocha * .12 * cae;
  c += calor * color * vec3(1.7, .74, .20) * (smoothstep(.05, .08, q) * .35 + smoothstep(.17, .20, q) * .65 + smoothstep(.36, .40, q) * .9);
  c *= .62; return c + color * vec3(.75, .95, 1.1) * uRayo * (.25 + .9 * smoothstep(-.1, .5, dot(n, normalize(vec3(-.75, .6, -.05)))));
}
/** Lo de atrás se aclara, lo de abajo se hunde en la niebla. */
vec3 neblina(vec3 c, float densa){
  float hondo = smoothstep(34., -26., vP.z), sube = vP.y - 3.2 * ruido(vec2(vP.x * .11 + uTiempo * .05, vP.z * .13)) - 1.6 * ruido(vec2(vP.x * .37 - uTiempo * .09, vP.y * .5));
  float n = max((.26 + .50 * hondo) * densa, smoothstep(17., -2., sube) * .93);
  return mix(c, mix(vec3(.012, .040, .052), vec3(.032, .100, .114), smoothstep(22., 0., sube)), n);
}`;

/** Junta caras sueltas en una sola malla: posición, normal y `dato` (metros a lo largo y a lo alto, qué es y un número al azar). */
class Cantera {
  private pos: number[] = []; private nor: number[] = []; private dato: number[] = [];
  private punto(p: V, n: THREE.Vector3, u: number, v: number, que: number, az: number): void { this.pos.push(...p); this.nor.push(n.x, n.y, n.z); this.dato.push(u, v, que, az); }
  /** Cuadro visto de frente: abajo izquierda, abajo derecha, arriba derecha, arriba izquierda. */
  cara(a: V, b: V, c: V, d: V, que: number, az: number, alto = 0): void {
    const [A, B, C, D] = [a, b, c, d].map((p) => new THREE.Vector3(...p)), n = B.clone().sub(A).cross(D.clone().sub(A)); if (n.lengthSq() < 1e-9) n.copy(C).sub(B).cross(D.clone().sub(B)); n.normalize();
    const w = Math.max(A.distanceTo(B), 0.001), h = (A.distanceTo(D) + B.distanceTo(C)) / 2, t = C.distanceTo(D);
    const p = (q: V, u: number, v: number) => this.punto(q, n, u, v + alto, que, az);
    p(a, -w / 2, 0); p(b, w / 2, 0); p(c, t / 2, h); p(a, -w / 2, 0); p(c, t / 2, h); p(d, -t / 2, h);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(this.dato, 4));
    return g;
  }
  /** Caja con giro; `x`, `z` al centro y `y` en la base. */
  caja(x: number, y: number, z: number, w: number, h: number, d: number, giro: number, que: number, az: number, arriba = true): void {
    const p = local(x, y, z, giro), a = w / 2, b = d / 2, e: [number, number][] = [[-a, b], [a, b], [a, -b], [-a, -b]];
    for (let i = 0; i < 4; i++) { const [x0, z0] = e[i], [x1, z1] = e[(i + 1) % 4]; this.cara(p(x0, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x0, h, z0), que, az + i * 0.13); }
    if (arriba) this.cara(p(-a, h, b), p(a, h, b), p(a, h, -b), p(-a, h, -b), que === CASA || que === MURO ? ROCA : que, az);
  }
  /** Casa de dos aguas; el caballete corre a lo largo de `w`. */
  casa(x: number, y: number, z: number, w: number, h: number, d: number, sube: number, giro: number, az: number, que = CASA): void {
    const p = local(x, y, z, giro), a = w / 2, b = d / 2, v = 0.16, cae = (sube * v) / b;
    this.caja(x, y, z, w, h, d, giro, que, az, false);
    this.cara(p(a, h, b), p(a, h, -b), p(a, h + sube, 0), p(a, h + sube, 0), que, az + 0.13, h); this.cara(p(-a, h, -b), p(-a, h, b), p(-a, h + sube, 0), p(-a, h + sube, 0), que, az + 0.39, h);
    this.cara(p(-a - v, h - cae, b + v), p(a + v, h - cae, b + v), p(a + v, h + sube, 0), p(-a - v, h + sube, 0), TEJA, az); this.cara(p(a + v, h - cae, -b - v), p(-a - v, h - cae, -b - v), p(-a - v, h + sube, 0), p(a + v, h + sube, 0), TEJA, az);
  }
  /** Cuerpo de `n` lados, de un radio a otro. Con `r1` en cero es una punta. */
  fuste(x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, que: number, az: number, giro = 0): void {
    const e = (i: number, r: number, yy: number): V => { const a = giro + (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, yy, z + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) this.cara(e(i, r0, y), e(i + 1, r0, y), e(i + 1, r1, y + h), e(i, r1, y + h), que, az);
  }
  /** Torre redonda de muralla: volado de madera, almenas y techo cónico. */
  torre(x: number, y: number, z: number, r: number, h: number, techo: number, az: number, volado = MADERA): void {
    this.fuste(x, y, z, r * 1.1, r, h, 14, MURO, az); this.fuste(x, y + h, z, r, r * 1.22, 0.5, 14, ROCA, az);
    this.fuste(x, y + h + 0.5, z, r * 1.22, r * 1.22, r * 0.42, 14, volado, az); this.fuste(x, y + h + 0.5 + r * 0.42, z, r * 1.4, 0, techo, 14, TEJA, az);
    this.fuste(x, y + h + techo + r * 0.42, z, 0.09, 0.02, 1.5, 4, ROCA, az);
  }
  /** Torre gótica: cuerpo cuadrado, cuatro pináculos y aguja. */
  aguja(x: number, y: number, z: number, w: number, h: number, punta: number, giro: number, az: number, que = CASA): void {
    const p = local(x, y, z, giro); this.caja(x, y, z, w, h, w, giro, que, az); this.caja(x, y + h, z, w * 1.12, w * 0.1, w * 1.12, giro, ROCA, az);
    this.fuste(x, y + h, z, w * 0.62, 0, punta, 8, TEJA, az, giro + Math.PI / 8);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const [px, py, pz] = p(a * w * 0.46, h, b * w * 0.46); this.pinaculo(px, py, pz, w * 0.13, w * 0.34, w * 0.62, az); }
  }
  /** Ventana ojival encendida, de medio ancho `m`, sobre la cara `d` de un cuerpo. */
  ojiva(p: (a: number, b: number, d: number) => V, x: number, y: number, m: number, h: number, d: number, az: number): void { const k = h * 0.68; this.cara(p(x - m, y, d), p(x + m, y, d), p(x + m, y + k, d), p(x - m, y + k, d), LUMBRE, az); this.cara(p(x - m, y + k, d), p(x + m, y + k, d), p(x + m * 0.55, y + h * 0.88, d), p(x - m * 0.55, y + h * 0.88, d), LUMBRE, az); this.cara(p(x - m * 0.55, y + h * 0.88, d), p(x + m * 0.55, y + h * 0.88, d), p(x, y + h, d), p(x, y + h, d), LUMBRE, az); }
  /** Fuego de brasero: un bulbo que se cierra en punta. */
  llama(x: number, y: number, z: number, t: number): void { this.fuste(x, y, z, t * 0.3, t * 0.42, t * 0.4, 6, LUMBRE, 0.95); this.fuste(x, y + t * 0.4, z, t * 0.42, t * 0.2, t * 0.5, 6, LUMBRE, 0.6); this.fuste(x, y + t * 0.9, z, t * 0.2, 0, t * 0.55, 6, LUMBRE, 0.3); }
  pinaculo(x: number, y: number, z: number, r: number, h: number, punta: number, az: number): void { this.fuste(x, y, z, r, r, h, 4, ROCA, az, Math.PI / 4); this.fuste(x, y + h, z, r * 1.3, 0, punta, 4, ROCA, az, Math.PI / 4); }
  /** Tramo de puente entre dos pilares: arco ojival abajo y pretil arriba. Con `sigue`, el arco baja con el pretil: `clave` es su grueso y `arranque`, lo que abre. */
  arco(a: V, b: V, arranque: number, clave: number, grueso: number, az: number, sigue = false): void {
    const n = 10, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ox = (dz / l) * grueso * 0.5, oz = (-dx / l) * grueso * 0.5;
    const alto = (t: number) => mezcla(a[1], b[1], t), curva = (t: number) => (1 - Math.abs(2 * t - 1) ** 1.5) ** 0.6, bajo = (t: number) => (sigue ? alto(t) - clave - (1 - curva(t)) * arranque : mezcla(arranque, clave, curva(t))), p = (t: number, y: number, s: number): V => [a[0] + dx * t + ox * s, y, a[2] + dz * t + oz * s];
    for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n;
      for (const s of [1, -1]) { const [q, r] = s > 0 ? [u, t] : [t, u]; this.cara(p(q, bajo(q), s), p(r, bajo(r), s), p(r, alto(r), s), p(q, alto(q), s), ROCA, az); }
      this.cara(p(t, bajo(t), 1), p(t, bajo(t), -1), p(u, bajo(u), -1), p(u, bajo(u), 1), ROCA, az); this.cara(p(u, alto(u), 1), p(t, alto(t), 1), p(t, alto(t), -1), p(u, alto(u), -1), ROCA, az);
    }
  }
  /** Lienzo de muralla con almenas. */
  lienzo(a: V, b: V, h: number, grueso: number, az: number): void {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), giro = Math.atan2(-dz, dx), n = Math.round(l / 1.15), x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
    this.caja(x, a[1], z, l, h, grueso, giro, MURO, az); this.caja(x, a[1] + h - 0.1, z, l, 0.28, grueso * 1.25, giro, ROCA, az);
    const [ox, oz] = [Math.sin(giro) * grueso * 0.52, Math.cos(giro) * grueso * 0.52];
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.caja(a[0] + dx * t + ox, a[1] + h + 0.15, a[2] + dz * t + oz, 0.62, 0.62, 0.3, giro, ROCA, az); }
  }
}
const local = (x: number, y: number, z: number, giro: number) => { const c = Math.cos(giro), s = Math.sin(giro); return (a: number, b: number, d: number): V => [x + a * c + d * s, y + b, z - a * s + d * c]; };
const en = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

/** La muralla no es un círculo perfecto: sigue la orilla de la isla. */
const orilla = (a: number) => 41 * (1 + 0.05 * Math.sin(a * 3 + 0.6) + 0.03 * Math.sin(a * 5 + 2));
/** La colina: `k` va de 0, junto a la muralla, a 1, al pie de la campana. */
const colina = (k: number) => 0.9 + (BASE - 0.9) * k ** 1.15;
const suelo = (a: number, r: number) => colina(suave(orilla(a) - 1, 14, r) * 0.55 + 0.45 * Math.min(1, Math.max(0, (orilla(a) - r) / (orilla(a) - 14))));

function ciudad(): THREE.BufferGeometry {
  const c = new Cantera(), az = sembrar(311), PUERTA = 0.16;
  // La isla.
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2, b = ((i + 1) / 96) * Math.PI * 2, r = [1.16, 1.06, 1, 0.8, 0.62, 0.46, 0.33];
    const p = (g: number, k: number): V => { const q = orilla(g) * r[k] * (k < 2 ? 1 + 0.03 * Math.sin(g * 23) + 0.02 * Math.sin(g * 41) : 1), [x, z] = en(g, q); return [x, k === 0 ? -1.6 : k === 1 ? 0.2 : suelo(g, q), z]; };
    for (let k = 0; k < r.length - 1; k++) c.cara(p(a, k), p(b, k), p(b, k + 1), p(a, k + 1), ROCA, 0.3);
  }

  // Muralla, torres y puerta.
  const torres = 24, giro = (i: number) => PUERTA + ((i + 0.5) / torres) * Math.PI * 2, pie = (a: number, r = orilla(a)): V => { const [x, z] = en(a, r); return [x, -0.2, z]; };
  for (let i = 0; i < torres; i++) {
    const a = giro(i), b = giro(i + 1), grande = i === 0 || i === torres - 1, [x, , z] = pie(a);
    if (i < torres - 1) c.lienzo(pie(a), pie(b), 6.2, 1.5, az()); else c.lienzo(pie(a), pie(PUERTA - 0.075), 6.2, 1.5, 0.2), c.lienzo(pie(PUERTA + 0.075), pie(b), 6.2, 1.5, 0.3);
    if (Math.cos(a) < -0.5) continue;
    if (grande) c.torre(x, -0.4, z, 3.1, 10.4, 4.3, 0.1 + i * 0.01); else if (i % 3 === 2) c.torre(x, -0.4, z, 2.4, 9 + az() * 1.4, 3.4, az()); else c.torre(x, -0.4, z, 1.7, 7.2 + az() * 1.2, 2.7, az());
  }
  { // la casa de la puerta: arco, rastrillo, tres ventanas y almenas
    const [x, z] = en(PUERTA, orilla(PUERTA) + 0.6), p = local(x, -0.4, z, PUERTA), w = 7, h = 10.2, d = 3.4, m = w / 2, n = 12, v = 1.75, boca = (t: number) => 2.7 + 2.3 * (1 - Math.abs(2 * t - 1)) ** 0.6;
    c.caja(...p(0, 0, -d * 0.4), w, h, d * 0.2, PUERTA, MURO, 0.21); for (const s of [-1, 1]) c.caja(...p(s * (m + v) * 0.5, 0, 0), m - v, h, d, PUERTA, ROCA, 0.2);
    for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, X = (q: number) => mezcla(-v, v, q); c.cara(p(X(t), boca(t), d / 2), p(X(u), boca(u), d / 2), p(X(u), h, d / 2), p(X(t), h, d / 2), ROCA, 0.2); c.cara(p(X(u), boca(u), d / 2), p(X(t), boca(t), d / 2), p(X(t), boca(t), -d / 3), p(X(u), boca(u), -d / 3), ROCA, 0.1); }
    c.cara(p(-v, h, d / 2), p(v, h, d / 2), p(v, h, -d / 2), p(-v, h, -d / 2), ROCA, 0.2);
    c.cara(p(-v, 0, -d * 0.28), p(v, 0, -d * 0.28), p(v, 5, -d * 0.28), p(-v, 5, -d * 0.28), LUMBRE, 0.55); // la luz de adentro
    for (let i = 0; i < 7; i++) c.caja(...p(mezcla(-v, v, (i + 0.5) / 7), 2.2, -d * 0.1), 0.12, 3, 0.12, PUERTA, ROCA, 0);
    for (const s of [-1.5, 0, 1.5]) c.ojiva(p, s, 6.4, 0.34, 1.7, d / 2 + 0.02, 0.4);
    c.caja(...p(0, h - 0.15, 0), w + 0.5, 0.35, d + 0.5, PUERTA, ROCA, 0.4); for (let i = 0; i < 6; i++) c.caja(...p(-m + 0.6 + i * 1.16, h + 0.2, d / 2), 0.66, 0.8, 0.4, PUERTA, ROCA, 0.3);
    for (const s of [-1, 1]) for (const y of [2.4]) { c.fuste(...p(s * (v + 0.55), y, d / 2 + 0.35), 0.12, 0.3, 0.45, 6, MADERA, 0.2); c.llama(...p(s * (v + 0.55), y + 0.45, d / 2 + 0.35), 0.5); }
    for (const s of [-1, 1]) { const q = p(s * (m + 1.8), 8.6, d / 2 + 1.6), e = 0.62; c.cara([q[0] - e, q[1] - 5, q[2]], [q[0] + e, q[1] - 5.6, q[2]], [q[0] + e, q[1], q[2]], [q[0] - e, q[1], q[2]], TELA, 0.5); }
    // Ningún puente la une a tierra: a la puerta se llega en barca, por unos escalones de piedra.
    for (let k = 0; k < 3; k++) c.caja(...p(0, -1.4, d / 2 + 0.9 + k * 0.9), 7.4 - k * 0.5, 2.5 - k * 0.55, 1.4, PUERTA, ROCA, 0.35 + k * 0.1);
    for (const s of [-1, 1]) { const b = p(s * 3.1, 0.9, d / 2 + 1.4); c.fuste(...b, 0.2, 0.34, 0.9, 7, MADERA, 0.1); c.llama(b[0], b[1] + 0.85, b[2], 0.6); }
  }

  // Al pie de la muralla: peñas, casas del arrabal sobre el agua y antorchas.
  for (let i = 0; i < 90; i++) { const a = -1.9 + az() * 3.8, [x, z] = en(a, orilla(a) * (1.07 + az() * 0.13)), r = 0.8 + az() * 1.7; if (Math.abs(a - PUERTA) > 0.09) c.fuste(x, -1.4, z, r * 1.3, r * 0.35, 1.4 + az() * 2, 5, ROCA, az(), az() * 6); }
  for (let i = 0; i < 34; i++) { const a = -1.5 + (i / 34) * 3 + az() * 0.05, [x, z] = en(a, orilla(a) * 1.05 + 1.2 + az() * 1.6), g = a * 0.8 + (az() - 0.5) * 0.5; if (Math.abs(a - PUERTA) < 0.2 || az() < 0.35) continue; c.casa(x, 0.5, z, 1.7 + az() * 1.2, 1.5 + az() * 1.5, 1.7, 1.2 + az() * 0.6, g + (az() > 0.5 ? Math.PI / 2 : 0), az()); c.caja(x, -1.4, z, 1.9, 1.9, 1.5, g, MADERA, az()); }
  for (let i = 0; i < torres; i++) { const a = giro(i) + 0.13, [x, z] = en(a, orilla(a) * 0.99 + 1.15); if (Math.cos(a) < -0.2 || Math.abs(a - PUERTA) < 0.12) continue; c.caja(x, 2.9, z, 0.16, 0.5, 0.5, a, MADERA, 0.2); c.llama(x, 3.35, z, 0.6); }

  // Lo grande se pone primero; las casas llenan lo que queda.
  const ocupado: [number, number, number][] = [], libre = (x: number, z: number, r: number) => ocupado.every(([a, b, q]) => Math.hypot(x - a, z - b) > q + r);
  { // la catedral: fachada con rosetón entre dos torres, nave y crucero
    const a = -0.62, [x, z] = en(a, 29.5), y = suelo(a, 29.5) - 0.9, g = -0.18, p = local(x, y, z, g), w = 5.4; ocupado.push([x, z, 5.6], [...en(a, 21), 4.6]);
    c.casa(...p(0, 0, -5.6), 12.5, 9.2, w, 3.8, g + Math.PI / 2, 0.62, CASA); c.casa(...p(0, 0, -7.4), 11.4, 8.4, 4.2, 3.2, g, 0.61, CASA);
    c.cara(p(-1.75, 6.6, 0.75), p(1.75, 6.6, 0.75), p(1.75, 10.1, 0.75), p(-1.75, 10.1, 0.75), ROSETON, 0.8);
    for (const s of [-1, 0, 1]) c.ojiva(p, s * 1.5, 0.6, 0.42, s ? 3.3 : 4.1, 0.76, s ? 0.3 : 0.6);
    c.aguja(...p(-3.7, 0, -0.6), 2.7, 13, 6.6, g, 0.66); c.aguja(...p(3.7, 0, -0.6), 2.7, 16.5, 8.2, g, 0.67); c.aguja(...p(0, 11.2, -7.4), 1.5, 2.6, 6.4, g, 0.7);
    for (const s of [-1, 1]) for (const k of [-3.4, -5.6, -10]) { c.arco(p(s * 5.6, 6.2, k), p(s * 2.7, 8.6, k), 3.4, 6, 0.36, 0.4); c.pinaculo(...p(s * 5.7, 0, k), 0.42, 6.2, 2.2, 0.4); }
  }
  { // el palacio, del otro lado: torreón y cuatro torres
    const a = 0.74, [x, z] = en(a, 27), y = suelo(a, 27) - 1.2, g = 0.35, p = local(x, y, z, g); ocupado.push([x, z, 6]);
    c.caja(...p(0, 0, 0), 8.4, 8, 6.4, g, CASA, 0.31); for (let i = 0; i < 7; i++) c.caja(...p(-3.9 + i * 1.3, 8, 3.2), 0.7, 0.7, 0.4, g, ROCA, 0.3); c.casa(...p(0, 8, -0.6), 6.6, 1.4, 4.4, 2.8, g, 0.3);
    for (const [s, t, h] of [[-1, 1, 10.5], [1, 1, 12.5], [1, -1, 11.5], [-1, -1, 14.5]]) c.torre(...p(s * 4.2, 0, t * 3.2), 1.35, h, 3.6, 0.3 + h * 0.01, ROCA);
  }
  for (const [a, r, w, h, t] of [[-0.12, 33.5, 2, 7.4, 5], [0.34, 24, 1.9, 7.5, 5.6], [-1.02, 25, 2.1, 9, 6], [1.12, 31, 2, 8.4, 5.4], [-0.98, 35, 1.8, 7, 4.8], [0.02, 20.5, 1.6, 5.4, 4.4], [1.3, 21.5, 2.1, 10, 6.4], [0.52, 35.5, 1.7, 6.2, 4.6], [-1.34, 31, 2, 9.5, 6]]) {
    const [x, z] = en(a, r); ocupado.push([x, z, w * 0.75]); c.aguja(x, suelo(a, r) - 0.8, z, w, h, t, a * 0.4, az());
  }

  // Contrafuertes: pilares con pináculos y viaductos que cargan la campana por los dos lados.
  for (const [a, dist] of [[-1.5, [17.4, 23.6, 30, 36.6]], [1.5, [17.4, 23.6, 30, 36.6]]] as [number, number[]][]) {
    const alto = (r: number) => Math.min(31, 32 - (r - 14) * 0.62), g = a;
    dist.forEach((r, i) => {
      const [x, z] = en(a, r), y = suelo(a, r) - 1, w = i ? 1.5 : 1.3; ocupado.push([x, z, 1.5]);
      c.caja(x, y, z, w, alto(r) - y + 0.4, w * 1.2, g, ROCA, 0.4 + i * 0.05); c.caja(x, alto(r) + 0.3, z, w * 1.25, 0.35, w * 1.45, g, ROCA, 0.5); c.pinaculo(x, alto(r) + 0.6, z, w * 0.46, 1.3, 3.6, 0.45);
      for (const s of [-1, 1]) { const q = local(x, alto(r) + 0.6, z, g)(s * w * 0.5, 0, w * 0.5); c.pinaculo(...q, 0.2, 0.5, 1.4, 0.4); }
      const r0 = i ? dist[i - 1] : 9.9, [bx, bz] = en(a, r0);
      c.arco([bx, alto(r0), bz], [x, alto(r), z], 9, 0.95, 0.9, 0.42, true); if (i) c.arco([bx, alto(r0) - 11.5, bz], [x, alto(r) - 11.5, z], 9, 0.7, 0.8, 0.38, true);
    });
  }

  // Las casas, en terrazas: las de atrás asoman sobre las de adelante.
  for (let r = 17; r < 39.5; r += 2.35) for (let a = -1.95 + az() * 0.1; a < 1.95;) {
    const w = 1.5 + az() * 1.5, d = 1.6 + az() * 0.9, q = Math.min(r + (az() - 0.5) * 1.2, orilla(a) - 2.6), [x, z] = en(a, q); a += (w + 0.35 + az() * 0.7) / r;
    if (!libre(x, z, 0.9) || (Math.abs(a - PUERTA) < 0.04 && r > 24)) continue; // una calle sube derecho desde la puerta
    const h = 2.2 + az() * 2.4, t = 1.3 + az() * 1.3, de = az() > 0.55, y = suelo(a, q) - 0.9, g = a * 0.75 + (az() - 0.5) * 0.35, k = az();
    if (k > 0.94) { c.aguja(x, y, z, 1.25, h + 3, 3.4, g, az()); continue; }
    c.casa(x, y, z, de ? d + 0.5 : w, h + 0.9, de ? w * 0.85 : d, t, g + (de ? Math.PI / 2 : 0), az());
    if (k < 0.45) { const p = local(x, y, z, g); c.caja(...p((az() - 0.5) * w * 0.6, h + 0.9 + t * 0.3, 0.2), 0.34, t * 0.95 + 0.3, 0.34, g, ROCA, az()); }
  }

  // Los andamios de la mina, junto a la grieta.
  for (const [a, pisos] of [[0.34, 4], [0.5, 3]] as [number, number][]) {
    const g = a, [x, z] = en(a, 15.9), p = local(x, BASE - 0.6, z, g);
    for (const s of [-1, 1]) for (const t of [-0.6, 0.6]) c.caja(...p(s * 1.15, 0, t), 0.16, pisos * 2 + 0.9, 0.16, g, MADERA, 0.3);
    for (let i = 1; i <= pisos; i++) { c.caja(...p(0, i * 2, 0), 2.7, 0.14, 1.5, g, MADERA, 0.5); if (i % 2 === (pisos % 2)) { c.fuste(...p(i % 4 ? 0.9 : -0.9, i * 2 + 0.14, 0.4), 0.12, 0.26, 0.35, 6, MADERA, 0.2); c.llama(...p(i % 4 ? 0.9 : -0.9, i * 2 + 0.45, 0.4), 0.5); } }
  }
  return c.geo();
}

/** El perfil de la campana, del labio a la corona. */
const PERFIL = new THREE.SplineCurve([[14.4, 0], [15.1, 0.35], [14.9, 1.3], [13.7, 2.9], [12.5, 5.2], [11.7, 8], [11.2, 10.8], [10.6, 13.2], [9.4, 15.4], [7.2, 17], [4, 17.8], [0.01, 18]].map(([r, y]) => new THREE.Vector2(r, y)));
const LADOS = 160, PASOS = 72;

/** Lo grabado en el bronce: en rojo el relieve, en verde la grieta y en azul su resplandor. */
function grabado(): THREE.CanvasTexture {
  const W = 3072, H = 1024, l = document.createElement('canvas'); l.width = W; l.height = H;
  const x = l.getContext('2d')!, puntos = PERFIL.getSpacedPoints(PASOS), az = sembrar(77);
  /** Fila del lienzo para una altura de la campana. */
  const fila = (y: number) => { const k = puntos.findIndex((p) => p.y >= y), a = puntos[Math.max(0, k - 1)], b = puntos[k]; return H * (1 - (k - 1 + (y - a.y) / (b.y - a.y || 1)) / PASOS); };
  const col = (a: number) => W * (0.5 + a / (Math.PI * 2));
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.strokeStyle = x.fillStyle = '#f00'; x.lineCap = x.lineJoin = 'round';
  const raya = (y: number, g: number) => { x.lineWidth = g; x.beginPath(); x.moveTo(0, fila(y)); x.lineTo(W, fila(y)); x.stroke(); };
  for (const [y, g] of [[0.75, 9], [1.55, 5], [3.5, 5], [3.95, 9], [6.7, 9], [7.15, 5], [11.35, 5], [11.75, 9], [14.4, 9], [14.75, 5]]) raya(y, g);
  /** Medio sol con rayos, como el de la mina. */
  const sol = (cx: number, cy: number, r: number, rayos: number) => {
    x.lineWidth = r * 0.075; for (const k of [1, 0.86, 0.34]) { x.beginPath(); x.arc(cx, cy, r * k, Math.PI, 0); x.stroke(); }
    x.lineWidth = r * 0.055; for (let i = 0; i <= rayos; i++) { const a = Math.PI + (i / rayos) * Math.PI; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4); x.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); x.stroke(); }
    x.beginPath(); x.arc(cx, cy, r * 0.17, Math.PI, 0); x.fill();
  };
  const aro = (cx: number, cy: number, r: number) => { x.lineWidth = r * 0.2; for (const k of [1, 0.58]) { x.beginPath(); x.arc(cx, cy, r * k, 0, 7); x.stroke(); } x.beginPath(); x.arc(cx, cy, r * 0.22, 0, 7); x.fill(); };
  const rombo = (cx: number, cy: number, r: number) => { x.beginPath(); x.moveTo(cx, cy - r * 1.5); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r * 1.5); x.lineTo(cx - r, cy); x.fill(); };
  for (let i = 0; i < 18; i++) { const c = ((i + 0.5) / 18) * W, m = W / 36; sol(c, fila(7.35), m * 0.86, 12); aro(c + m, fila(10.35), m * 0.24); rombo(c + m, fila(8.6), m * 0.1); }
  for (let i = 0; i < 26; i++) { const c = ((i + 0.5) / 26) * W, m = W / 52; sol(c, fila(12), m * 0.88, 8); aro(c + m, fila(13.75), m * 0.22); }
  for (let i = 0; i < 90; i++) { // letras sueltas en el labio
    const c = ((i + 0.5) / 90) * W, y = fila(2.55), t = 15; x.lineWidth = 6; x.beginPath(); x.moveTo(c, y - t); x.lineTo(c, y + t); const k = Math.floor(az() * 5);
    if (k === 0) { x.moveTo(c, y - t); x.lineTo(c + 13, y); x.lineTo(c, y + 4); } else if (k === 1) { x.moveTo(c - 9, y + t); x.lineTo(c + 11, y - t); } else if (k === 2) { x.moveTo(c - 10, y - 5); x.lineTo(c + 10, y + 6); } else if (k === 3) { x.moveTo(c, y); x.lineTo(c + 12, y + t); }
    x.stroke();
  }

  // La grieta: baja del hombro al labio, se tuerce y se abre.
  const via: [number, number, number][] = [[0.36, 17.1, 0.05], [0.33, 16.2, 0.16], [0.42, 15.3, 0.22], [0.36, 14.3, 0.3], [0.45, 13.1, 0.3], [0.38, 11.9, 0.42], [0.41, 10.7, 0.4], [0.27, 9.6, 0.55], [0.3, 8.6, 0.5], [0.17, 7.3, 0.72], [0.21, 6.2, 0.66], [0.07, 4.9, 0.95], [0.1, 3.8, 0.95], [-0.02, 2.4, 1.35], [0.01, 1.2, 1.6], [-0.05, -0.4, 2]];
  const lado = (s: number): [number, number][] => via.flatMap(([a, y, g], i) => { const sig = via[i + 1] ?? via[i], o: [number, number][] = [[col(a) + s * g * 38 * (0.75 + az() * 0.5), fila(Math.max(0.01, y))]]; for (const t of [0.33, 0.67]) o.push([col(mezcla(a, sig[0], t)) + s * (mezcla(g, sig[2], t) * 38 + (az() - 0.5) * 20), fila(Math.max(0.01, mezcla(y, sig[1], t)))]); return o; });
  const forma = new Path2D(); [...lado(-1), ...lado(1).reverse()].forEach(([a, b], i) => (i ? forma.lineTo(a, b) : forma.moveTo(a, b))); forma.closePath();
  const ramas = new Path2D(); for (const [a, y, da, dy] of [[0.45, 13.1, 0.13, -1.3], [0.27, 9.6, -0.12, -1.5], [0.41, 10.7, 0.15, 0.5], [0.21, 6.2, 0.17, -1.2], [0.07, 4.9, -0.17, -0.9], [0.42, 15.3, 0.12, 0.7], [0.1, 3.8, 0.2, -1.1]]) { ramas.moveTo(col(a), fila(y)); ramas.lineTo(col(a + da * 0.35), fila(y + dy * 0.6)); ramas.lineTo(col(a + da * 0.6), fila(y + dy * 0.5)); ramas.lineTo(col(a + da), fila(y + dy)); }
  x.shadowColor = '#00f'; x.fillStyle = x.strokeStyle = '#00f'; for (const [b, g] of [[210, 50], [90, 26]]) { x.shadowBlur = b; x.lineWidth = g; x.stroke(forma); } x.shadowBlur = 0;
  x.fillStyle = x.strokeStyle = '#0f0'; x.fill(forma); x.lineWidth = 8; x.stroke(ramas);
  const t = new THREE.CanvasTexture(l); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function campana(): THREE.BufferGeometry {
  const partes: THREE.BufferGeometry[] = [new THREE.LatheGeometry(PERFIL.getSpacedPoints(PASOS), LADOS, -Math.PI).translate(0, BASE, 0)];
  const asa = (puntos: V[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p))), 26, r, 9);
  const sueltas = [...Array.from({ length: 6 }, (_, i) => (i ? [asa([[0.9, 17.2, 0], [1.1, 19.8, 0], [2.6, 21.7, 0], [4.9, 21.2, 0], [6.4, 18.9, 0], [6.7, 16.2, 0]], 0.82)] : [asa([[0.9, 17.2, 0], [1.1, 19.8, 0], [2, 21.1, 0], [2.7, 21.6, 0]], 0.82), asa([[6.2, 19.3, 0], [6.5, 18, 0], [6.7, 16.2, 0]], 0.82)]).map((g) => g.rotateY((i / 6) * Math.PI * 2 + 0.25))).flat(), asa([[-1.7, 17.4, 0], [-1.9, 20.6, 0], [0, 23, 0], [1.9, 20.6, 0], [1.7, 17.4, 0]], 0.95), new THREE.TorusGeometry(1.35, 0.5, 8, 20).rotateX(Math.PI / 2).translate(0, 18.3, 0)];
  for (const g of sueltas) { const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.985); partes.push(g.translate(0, BASE, 0)); } // ahí el grabado está liso
  return mergeGeometries(partes.map((g) => g.toNonIndexed()));
}

const VERTICE = 'vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);';

/** Belforte, la ciudad de la campana rota: isla, muralla y casas escalonadas hasta el bronce. El frente mira hacia +z. */
export class Belforte {
  readonly grupo = new THREE.Group();
  /** Cuánto alumbra el relámpago, de 0 a 1. */
  readonly rayo = { value: 0 };

  constructor(tiempo: { value: number }) {
    const uniforms = { uTiempo: tiempo, uRayo: this.rayo };
    const casas = new THREE.ShaderMaterial({
      uniforms, vertexShader: `attribute vec4 dato; varying vec4 vDato; varying vec3 vP, vN; void main(){ vDato = dato; ${VERTICE} }`,
      fragmentShader: /* glsl */ `varying vec4 vDato; ${RUIDO} ${LUZ}
      void main(){
        float que = floor(vDato.z + .5), az = fract(vDato.w * 7.31); vec2 m = vDato.xy; vec3 n = normalize(vN), luces = vec3(0.);
        float brocha = (capas(vP.xz * .55 + vP.yy * vec2(.5, .3)) - .47) * .55; vec3 c;
        if (que == ${LUMBRE}.) { // fuego y ventanas grandes
          float late = .86 + .14 * sin(uTiempo * (5. + az * 4.) + vP.x);
          gl_FragColor = vec4(neblina(mix(vec3(.62, .17, .025), vec3(1.15, .46, .10), smoothstep(.2, .9, vDato.w)) * late, .5), 1.); return;
        }
        if (que == ${TEJA}.) {
          c = mix(vec3(.10, .15, .20), vec3(.20, .19, .20), az); c = mix(c, vec3(.25, .13, .10), step(.80, az));
          float hilera = fract(m.y * 2.1 + .12 * sin(m.x * 7.)); c *= .82 + .30 * step(.32, hilera) * (.6 + .6 * azar(vec2(floor(m.x * 2.4), floor(m.y * 2.1))));
        } else if (que == ${MADERA}.) { c = vec3(.17, .12, .09) * (.7 + .5 * step(.2, fract(m.x * 2.2))); }
        else if (que == ${TELA}.) { c = vec3(.42, .05, .07) * (.75 + .4 * smoothstep(-.2, .2, sin(m.x * 7. + m.y * .6))); }
        else {
          c = mix(vec3(.27, .28, .30), vec3(.40, .37, .33), az) * (que == ${CASA}. ? 1. : .86); vec2 s = vec2(m.x + .5 * mod(floor(m.y * 1.7), 2.) * .9, m.y * 1.7);
          c *= 1. - .20 * step(.62, azar(floor(vec2(s.x * 1.1, s.y)) + az)); // unas piedras más oscuras que otras
          if (que == ${CASA}. || que == ${MURO}.) {
            vec2 paso = que == ${CASA}. ? vec2(.80, 1.55) : vec2(2.6, 2.9), q = m + vec2(paso.x * .5, -.55), i = floor(q / paso), f = (fract(q / paso) - .5) * paso; f.y -= .06;
            vec2 mide = que == ${CASA}. ? vec2(.19, .40) : vec2(.10, .46); float d = max(abs(f.x) + max(f.y - mide.y * .3, 0.) * .5 - mide.x, abs(f.y) - mide.y);
            float hueco = 1. - smoothstep(-.02, .02, d), s1 = azar(i + vec2(az * 91., vDato.w * 37.)), hay = step(.30, azar(i * 1.7 + vDato.w * 53.));
            c = mix(c, vec3(.035, .05, .07), hueco * hay); c = mix(c, c * 1.35, (1. - smoothstep(.02, .09, d)) * (1. - hueco) * hay);
            float viva = step(que == ${CASA}. ? .60 : .72, s1); luces = mix(vec3(.62, .19, .03), vec3(.95, .42, .10), fract(s1 * 17.)) * hueco * hay * viva * (.8 + .2 * sin(uTiempo * (1. + s1 * 3.) + s1 * 40.));
          }
          if (que == ${ROSETON}.) {
            float r = length(m - vec2(0., 1.75)) / 1.7, g = atan(m.x, m.y - 1.75), vano = smoothstep(.03, .06, abs(fract(g * 12. / 6.2832) - .5) * r) * step(r, .92) * step(.30, r) * (1. - smoothstep(.02, .0, abs(r - .62)));
            luces = mix(vec3(.62, .07, .05), vec3(.75, .26, .05), step(.30, r)) * max(vano, step(r, .20)); c *= 1. - .75 * step(r, 1.);
          }
          c *= mix(.62, 1., smoothstep(-.2, 2.6, m.y)); // el pie de cada muro queda en sombra
        }
        gl_FragColor = vec4(neblina(pintar(c, n, brocha, .8) + luces, 1.), 1.);
      }`,
    });
    const bronce = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uGrabado: { value: grabado() } }, side: THREE.DoubleSide, vertexShader: `varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; ${VERTICE} }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uGrabado; ${RUIDO} ${LUZ}
      void main(){
        vec3 g = texture2D(uGrabado, vUv).rgb, n = normalize(vN); vec2 m = vec2(atan(vP.x, vP.z) * 12., vP.y);
        float canto = texture2D(uGrabado, vUv + vec2(-.0005, .0022)).r - texture2D(uGrabado, vUv - vec2(-.0005, .0022)).r;
        float mancha = capas(m * vec2(.42, .30)), escurre = ruido(vec2(m.x * 2.3, m.y * .16)), grano = ruido(m * vec2(1.6, 5.));
        float verde = smoothstep(.45, .50, mancha * .72 + escurre * .30 + (grano - .5) * .07 - .05 * g.r);
        vec3 c = mix(vec3(.33, .20, .09), vec3(.47, .30, .13), smoothstep(.44, .48, capas(m * .8 + 7.))); c = mix(c, vec3(.13, .37, .35) * (.8 + .5 * step(.52, capas(m * .9 + 3.))), verde);
        c = mix(c, vec3(.60, .41, .18), g.r * .62); c *= 1. - .62 * clamp(canto, 0., 1.); // el relieve, con su sombra
        vec3 luz = pintar(c, n, (mancha - .47) * .5 + (grano - .5) * .12, 0.) * 1.25 + vec3(.50, .62, .55) * clamp(-canto, 0., 1.) * .16 * smoothstep(-.1, .5, dot(n, normalize(LUNA)));
        luz *= mix(.45, 1., smoothstep(${BASE}., ${BASE + 5}., vP.y)); // al pie, la sombra de las casas
        float late = .90 + .10 * sin(uTiempo * .9), abre = smoothstep(.45, .75, g.g), tinta = smoothstep(.03, .3, g.g) * (1. - abre);
        luz += c * vec3(2.6, 1.05, .25) * (smoothstep(.10, .16, g.b) * .10 + smoothstep(.34, .42, g.b) * .20 + smoothstep(.66, .74, g.b) * .42) * late;
        luz = mix(luz, vec3(.02, .012, .01), tinta);
        float hondo = ruido(m * vec2(1.4, .7) + vec2(0., -uTiempo * .25)); luz = mix(luz, mix(vec3(1.15, .33, .035), vec3(2.0, 1.0, .26), smoothstep(.35, .6, hondo)) * late, abre);
        gl_FragColor = vec4(neblina(luz, .30), 1.);
      }`,
    });
    this.grupo.add(new THREE.Mesh(ciudad(), casas), new THREE.Mesh(campana(), bronce), this.bandada(tiempo), ...this.vapor(tiempo));
    for (const o of this.grupo.children) o.frustumCulled = false;
  }

  /** Cuervos dando vueltas a la campana. */
  private bandada(tiempo: { value: number }): THREE.Mesh {
    const n = 26, az = sembrar(12), g = new THREE.InstancedBufferGeometry(), vuelo = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.32, -0.42, 0, 0.05, 0, 0, -0.3, -0.42, 0, 0.05, -1.05, 0, -0.18, 0, 0, -0.3, 0, 0, 0.32, 0, 0, -0.3, 0.42, 0, 0.05, 0.42, 0, 0.05, 0, 0, -0.3, 1.05, 0, -0.18], 3));
    for (let i = 0; i < n; i++) vuelo.set([15 + az() * 24, BASE + 9 + az() * 15, az() * 6.28, (0.05 + az() * 0.05) * (az() > 0.25 ? 1 : -1)], i * 4);
    g.setAttribute('vuelo', new THREE.InstancedBufferAttribute(vuelo, 4)); g.instanceCount = n;
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTiempo: tiempo }, fragmentShader: 'void main(){ gl_FragColor = vec4(.0015, .003, .006, 1.); }',
      vertexShader: /* glsl */ `attribute vec4 vuelo; uniform float uTiempo;
      void main(){
        float a = vuelo.z + uTiempo * vuelo.w, s = sign(vuelo.w), aleteo = sin(uTiempo * 7. + vuelo.z * 9.) * smoothstep(-.2, .5, sin(uTiempo * .7 + vuelo.z * 5.)); vec3 p = position * .95; p.y += abs(p.x) * (.28 + .75 * aleteo);
        vec2 f = vec2(cos(a), -sin(a)) * s; vec3 w = vec3(p.x * -f.y + p.z * f.x, p.y, p.x * f.x + p.z * f.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(w + vec3(sin(a) * vuelo.x, vuelo.y + sin(uTiempo * .4 + vuelo.z) * .8, cos(a) * vuelo.x), 1.);
      }` }));
  }
  /** Bancos de niebla entre las casas y sobre el lago, y el reflejo del cielo y de las luces en el agua. */
  private vapor(tiempo: { value: number }): THREE.Mesh[] {
    const pos: number[] = [], dato: number[] = [];
    for (const [i, [z, y, w, h, densa]] of ([[-34, 6, 260, 30, 0.85], [-4, 9, 112, 13, 0.5], [21, 6, 116, 13, 0.62], [33, 3, 136, 13, 0.66], [45, -0.6, 210, 13, 0.76], [62, -0.6, 270, 10, 0.72], [92, -0.6, 340, 11, 0.72], [126, -0.6, 400, 9, 0.7], [160, -0.6, 460, 7.5, 0.62]] as number[][]).entries())
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push((u - 0.5) * w, y + v * h, z); dato.push(u, v, i * 3.7 + w * 0.001, densa); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 4));
    const bancos = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTiempo: tiempo, uRayo: this.rayo }, vertexShader: 'attribute vec4 dato; varying vec4 vDato; varying vec3 vP; void main(){ vDato = dato; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec4 vDato; varying vec3 vP; uniform float uTiempo, uRayo; ${RUIDO}
      void main(){
        float s = vDato.z, v = vDato.y; vec2 p = vec2(vP.x * .045 + uTiempo * (.014 + .006 * sin(s)) + s * 5., vP.y * .17 - uTiempo * .01); float n = capas(p + capas(p * 1.7 + s) * .8);
        float a = smoothstep(.95, .15, v + (.52 - n) * 1.9) * smoothstep(0., .14, vDato.x) * smoothstep(1., .86, vDato.x); a = mix(a, floor(a * 4. + .5) / 4., .55) * (vP.z < 40. ? smoothstep(0., .25, v) : 1.);
        vec3 c = mix(vec3(.016, .052, .066), vec3(.040, .118, .132), smoothstep(.40, .62, n)); c += vec3(.060, .010, .008) * smoothstep(20., -60., vP.x) * step(40., vP.z);
        gl_FragColor = vec4(c * (1. + uRayo * 1.2), a * vDato.w);
      }` }));
    bancos.renderOrder = 3;
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(420, 150, 1, 1).rotateX(-Math.PI / 2).translate(-60, 0.12, 105), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTiempo: tiempo, uRayo: this.rayo }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uTiempo, uRayo; ${RUIDO}
      void main(){
        float d = vP.z - 42., onda = ruido(vec2(vP.x * .16 + uTiempo * .10, vP.z * .85 - uTiempo * .35)) * .6 + ruido(vec2(vP.x * .5 - uTiempo * .15, vP.z * 1.9 + uTiempo * .5)) * .4;
        float isla = smoothstep(48., 40., abs(vP.x + (onda - .5) * 9.)) * smoothstep(62., 20., d + (onda - .5) * 26.); // la sombra de la ciudad
        float rojo = smoothstep(30., -40., vP.x) * smoothstep(-230., -120., vP.x) * smoothstep(95., 10., d) * smoothstep(.50, .56, onda);
        vec3 c = mix(vec3(.30, .030, .024) * rojo, vec3(.004, .013, .020), isla);
        float x = vP.x + (onda - .5) * 2.4, hilos = 0.; // la luz de cada fuego baja en hilos
        for (int i = 0; i < 9; i++) { float k = float(i), cx = i == 0 ? 6.6 : (azar(vec2(k, 3.)) - .5) * 78.; hilos += smoothstep(i == 0 ? 2.2 : .75, .0, abs(x - cx)) * smoothstep(i == 0 ? 46. : 26., 2., d) * (i == 0 ? 1. : .6); }
        hilos *= smoothstep(.44, .56, onda); c += vec3(.75, .24, .045) * hilos;
        float a = max(max(isla * .72, rojo * .55), min(hilos, 1.)) * smoothstep(-1., 1.5, d); gl_FragColor = vec4(c + vec3(.05, .09, .1) * uRayo * step(.5, onda), a);
      }` }));
    agua.renderOrder = 1;
    return [bancos, agua];
  }
}
