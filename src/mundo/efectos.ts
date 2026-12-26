import * as THREE from 'three';
import { RADIO } from '../reglas/hexagonos.ts';
import { limitar, mezcla, suave } from './ruido.ts';

/** El oro vivo es solo para la voz y los hechizos. */
export const ORO = new THREE.Color('#f0a83c');
export const HUESO = new THREE.Color('#ece7da');
export const BRONCE = new THREE.Color('#b98a4e');
export const POLVO = new THREE.Color('#8d8a83');
export const BRASA = new THREE.Color('#ff6a1c');
export const AGUA = new THREE.Color('#9fc4cf');
const CHISPA = new THREE.Color('#ffc48a');

const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ronda(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = mod(i.x, n), b = mod(i.x + 1., n); return mix(mix(azar(vec2(a, i.y)), azar(vec2(b, i.y)), f.x), mix(azar(vec2(a, i.y + 1.)), azar(vec2(b, i.y + 1.)), f.x), f.y); }`;
const VERTICE = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/** Material propio cuyo color ya viene multiplicado por su opacidad: con opacidad 0 suma luz y con 1 tapa. */
function material(fragmento: string, color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uFuerza: { value: 1 }, uColor: { value: color.clone() } }, vertexShader: VERTICE,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uT, uFuerza; uniform vec3 uColor; ${RUIDO}\nvoid main(){ ${fragmento} }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

const FUEGO = /* glsl */ `
  float u = vUv.x, y = vUv.y, t = uT;
  float n = ronda(vec2(u * 15., y * 1.7 - t * 2.), 15.) * .52 + ronda(vec2(u * 38., y * 4. - t * 3.6), 38.) * .31 + ronda(vec2(u * 90., y * 9. - t * 5.6), 90.) * .17;
  float lengua = min(.82, .22 + .9 * ronda(vec2(u * 12., t * 1.7), 12.) * ronda(vec2(u * 29. + 3., t * 2.6), 29.) + .3 * ronda(vec2(u * 5., t * .8), 5.));
  float f = 1. - y / lengua + (n - .5) * 1.9 - (1. - uFuerza) * 1.8;
  float a = smoothstep(.06, .34, f) * mix(.45, 1., smoothstep(0., .22, y));
  vec3 c = mix(vec3(.30, .025, .006), vec3(.95, .22, .02), smoothstep(.1, .62, f)); c = mix(c, vec3(1.4, .66, .15), smoothstep(.75, 1.35, f + (n - .5) * 1.3));
  gl_FragColor = vec4(c * a, a * .5);`;
const REMOLINO = /* glsl */ `
  float y = vUv.y, n = ronda(vec2(vUv.x * 9. - y * 3.5 + uT * 7., y * 5. + uT), 9.) * .62 + ronda(vec2(vUv.x * 27. - y * 8. + uT * 15., y * 13.), 27.) * .38;
  float borde = smoothstep(0., .1, y) * smoothstep(1., .55, y + (n - .5) * .5), a = smoothstep(.40, .56, n) * borde * uFuerza;
  vec3 c = mix(vec3(.05, .13, .17), vec3(.44, .62, .68), smoothstep(.56, .80, n));
  gl_FragColor = vec4(c * a, a * .88);`;
const ONDA = /* glsl */ `
  float r = length(vP.xz), g = fwidth(r) * 1.2, a = (smoothstep(1. - uT, 1. - uT * .1, r) * smoothstep(1. + g, 1. - g, r)) * uFuerza;
  gl_FragColor = vec4(uColor * a, a * .35);`;
const PLACA = /* glsl */ `
  float x = vUv.x, y = vUv.y, alto = .90 + .07 * step(.35, fract(x * 3.1)) - .10 * smoothstep(.55, 1., x);
  float entra = step(y, alto) * smoothstep(0., .06, uFuerza * 1.2 - y);
  float orilla = 1. - smoothstep(.0, .035, min(min(x, 1. - x) * 1.3, min(y, alto - y)));
  float bandas = smoothstep(.018, .0, min(abs(y - .24), min(abs(y - .52), abs(y - .78))));
  float a = entra * (.05 + 1.1 * orilla + .45 * bandas + .10 * ronda(vec2(x * 7., y * 9. - uT * .7), 999.)) * smoothstep(0., .25, uFuerza);
  gl_FragColor = vec4(uColor * a * 1.1, a * .25);`;

type Vivo = { objeto: THREE.Object3D; edad: number; dura: number; paso: (k: number, edad: number) => void };
type Chorro = { n: number; en: THREE.Vector3 | (() => THREE.Vector3); hacia?: THREE.Vector3; abre?: number; rapidez?: [number, number]; color: THREE.Color; tam?: number; dura?: [number, number]; cae?: number; tapa?: number; a?: () => THREE.Vector3 };

const MAX = 1600;

/** Chispas, polvo, ondas, fuego, agua, escudos y arcos de voz. Todo se borra solo al terminar. */
export class Efectos {
  readonly grupo = new THREE.Group();
  readonly luz = new THREE.PointLight(ORO, 0, 9, 1.6); // siempre encendida en 0: agregar luces a medio juego traba el dibujo
  private vivos: Vivo[] = [];
  private luces: { edad: number; dura: number; fuerza: number } | null = null;
  private puntos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private motas: ({ v: THREE.Vector3; edad: number; dura: number; tam: number; cae: number; a?: () => THREE.Vector3 } | null)[] = Array.from({ length: MAX }, () => null);
  private libre = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('tinte', new THREE.BufferAttribute(new Float32Array(MAX * 4), 4));
    g.setAttribute('dato', new THREE.BufferAttribute(new Float32Array(MAX * 2), 2));
    this.puntos = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uAlto: { value: 900 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 tinte; attribute vec2 dato; uniform float uAlto; varying vec4 vTinte; varying float vTapa; void main(){ vTinte = tinte; vTapa = dato.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = dato.x * uAlto / -p.z; }',
      fragmentShader: 'varying vec4 vTinte; varying float vTapa; void main(){ float r = length(gl_PointCoord - .5) * 2., a = smoothstep(1., mix(.55, 0., vTapa), r) * vTinte.a; gl_FragColor = vec4(vTinte.rgb * a, a * vTapa); }',
    }));
    this.puntos.frustumCulled = false; this.puntos.renderOrder = 3;
    this.grupo.add(this.puntos, this.luz);
  }
  set alto(v: number) { this.puntos.material.uniforms.uAlto.value = v; }

  /** Suelta motas. `hacia` y `abre` forman el cono; con `a`, todas van a dar a ese punto. */
  soltar({ n, en, hacia = new THREE.Vector3(0, 1, 0), abre = 1, rapidez = [1, 3], color, tam = 0.05, dura = [0.3, 0.7], cae = 6, tapa = 0, a }: Chorro): void {
    const p = this.puntos.geometry.getAttribute('position'), t = this.puntos.geometry.getAttribute('tinte'), d = this.puntos.geometry.getAttribute('dato');
    for (let i = 0; i < n; i++) {
      const k = (this.libre = (this.libre + 1) % MAX), o = typeof en === 'function' ? en() : en;
      const v = new THREE.Vector3().randomDirection().multiplyScalar(abre).add(hacia).normalize().multiplyScalar(mezcla(...rapidez, Math.random()));
      this.motas[k] = { v, edad: 0, dura: mezcla(...dura, Math.random()), tam: tam * mezcla(0.6, 1.4, Math.random()), cae, a };
      p.setXYZ(k, o.x, o.y, o.z); t.setXYZW(k, color.r, color.g, color.b, 0); d.setXY(k, 0, tapa);
    }
  }
  chispas(en: THREE.Vector3, hacia: THREE.Vector3, n = 34): void {
    this.soltar({ n, en, hacia, abre: 0.9, rapidez: [1.5, 6], color: new THREE.Color(2, 1.25, 0.6), tam: 0.022, dura: [0.18, 0.5], cae: 9 });
    this.alumbrar(en, CHISPA, 1.6, 0.16);
  }
  polvo(en: THREE.Vector3, n = 22, ancho = 0.35): void {
    this.soltar({ n, en: () => en.clone().add(new THREE.Vector3((Math.random() - 0.5) * ancho * 2, 0.06, (Math.random() - 0.5) * ancho * 2)), hacia: new THREE.Vector3(0, 0.35, 0), abre: 1, rapidez: [0.3, 1.3], color: POLVO.clone().multiplyScalar(0.55), tam: 0.34, dura: [0.5, 1.1], cae: 0.3, tapa: 0.75 });
  }

  private agregar(objeto: THREE.Object3D, dura: number, paso: Vivo['paso']): void {
    this.grupo.add(objeto); paso(0, 0); this.vivos.push({ objeto, edad: 0, dura, paso });
  }
  alumbrar(en: THREE.Vector3, color: THREE.Color, fuerza: number, dura: number): void {
    this.luz.position.copy(en); this.luz.color.copy(color); this.luces = { edad: 0, dura, fuerza };
  }
  /** Anillo que se abre sobre el suelo. */
  onda(en: THREE.Vector3, radio: number, dura: number, color: THREE.Color, fuerza = 0.8): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), material(ONDA, color)), u = m.material.uniforms;
    m.position.copy(en).setY(0.04); m.renderOrder = 1;
    this.agregar(m, dura, (k) => { const s = Math.max(0.01, radio * (1 - (1 - k) ** 2.2)); m.scale.set(s, 1, s); u.uT.value = Math.min(0.5, 0.26 / s); u.uFuerza.value = (1 - k) ** 1.3 * fuerza; });
  }
  /** Llamas en círculo. Suben en `sube` segundos y se apagan al final; con `a`, se van hacia ese punto al apagarse. */
  fuego(en: THREE.Vector3, radio: number, alto: number, dura: number, { sube = 0.3, baja = 0.6, a }: { sube?: number; baja?: number; a?: () => THREE.Vector3 } = {}): void {
    const g = new THREE.Group(), m = material(FUEGO, BRASA);
    for (const [r, h] of [[1, 1], [0.88, 0.86], [0.74, 0.62]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(radio * r * 0.94, radio * r, alto * h, 48, 1, true).translate(0, (alto * h) / 2, 0), m); c.rotation.y = r * 9; g.add(c); }
    g.position.copy(en).setY(0.02); g.renderOrder = 2;
    let cuenta = 0;
    this.agregar(g, dura, (_, s) => {
      const f = suave(0, sube, s) * suave(0, baja, dura - s); m.uniforms.uT.value = s; m.uniforms.uFuerza.value = f;
      if (f > 0.4 && !this.luces) { this.luz.position.copy(en).setY(0.9); this.luz.color.copy(BRASA); this.luz.intensity = f * (4 + 0.9 * Math.sin(s * 23) + 0.7 * Math.sin(s * 37)); }
      const orilla = () => { const t = Math.random() * Math.PI * 2; return new THREE.Vector3(en.x + Math.cos(t) * radio, 0.15 + Math.random() * 0.5, en.z + Math.sin(t) * radio); }, va = dura - s < baja ? a : undefined;
      if (s * (va ? 160 : 42) > cuenta || va) { cuenta = Math.max(cuenta, s * 42) + 1; this.soltar({ n: va ? 3 : 1, en: orilla, hacia: new THREE.Vector3(0, 1.4, 0), abre: 0.5, rapidez: [0.6, 1.8], color: new THREE.Color(2.6, 0.95, 0.2), tam: 0.03, dura: [0.5, 1], cae: -0.8, a: va }); }
    });
  }
  /** Agua que gira alrededor de un punto. */
  agua(en: THREE.Vector3, radio: number, dura: number): void {
    const perfil = [[0.9, 0], [1.02, 0.18], [1.2, 0.5], [1.5, 0.95], [1.78, 1.25]].map(([r, y]) => new THREE.Vector2(r * radio, y)), m = new THREE.Mesh(new THREE.LatheGeometry(perfil, 56), material(REMOLINO, AGUA)), u = m.material.uniforms;
    m.position.copy(en).setY(0.02); m.renderOrder = 2;
    let cuenta = 0;
    this.agregar(m, dura, (_, s) => {
      u.uT.value = s; u.uFuerza.value = suave(0, 0.22, s) * suave(0, 0.35, dura - s); m.scale.set(1, mezcla(0.4, 1, suave(0, 0.5, s)), 1);
      while (cuenta < s * 190) { cuenta++; const t = s * -7 + Math.random() * 1.6, r = radio * mezcla(1.1, 1.8, Math.random()); this.soltar({ n: 1, en: new THREE.Vector3(en.x + Math.cos(t) * r, 0.2 + Math.random(), en.z + Math.sin(t) * r), hacia: new THREE.Vector3(Math.sin(t) * 1.5, 0.9, -Math.cos(t) * 1.5), abre: 0.4, rapidez: [1.5, 3.6], color: AGUA.clone().multiplyScalar(0.8), tam: 0.035, dura: [0.3, 0.6], cae: 8, tapa: 0.6 }); }
    });
  }
  /** Un trozo de campana hecho de luz, delante de alguien que mira hacia `rumbo`. */
  placa(en: THREE.Vector3, rumbo: number, dura: number): void {
    const abre = 1.9, m = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 1.5, 24, 1, true, -abre / 2, abre).translate(0, 0.78, 0), material(PLACA, ORO)), u = m.material.uniforms;
    m.position.copy(en); m.rotation.y = rumbo; m.renderOrder = 2;
    this.agregar(m, dura, (_, s) => { u.uT.value = s; u.uFuerza.value = suave(0, 0.35, s) * suave(0, 0.5, dura - s); });
  }
  /** Los tres arcos de la voz sobre quien recita; brillan uno, dos o tres. */
  voz(sigue: () => THREE.Vector3, nivel: number, camara: THREE.Camera, dura = 1.5): void {
    const g = new THREE.Group(), hierro = new THREE.Color('#4a525c'), vivo = ORO.clone().multiplyScalar(1.45);
    const arcos = [0.15, 0.25, 0.35].map((r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 8, 40, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: hierro, transparent: true })); m.rotation.z = Math.PI * 0.05; g.add(m); return m; });
    this.agregar(g, dura, (_, s) => {
      g.position.copy(sigue()); g.quaternion.copy(camara.quaternion);
      arcos.forEach((m, i) => { const b = i < nivel ? suave(0.1 + i * 0.16, 0.3 + i * 0.16, s) : 0; m.material.color.lerpColors(hierro, vivo, b); m.material.opacity = suave(0, 0.12, s) * suave(0, 0.3, dura - s) * mezcla(0.6, 1, b); });
    });
    this.alumbrar(sigue(), ORO, 3 + nivel * 2, dura);
  }
  /** Resalta unas casillas del suelo por su centro. */
  zona(centros: THREE.Vector3[], dura: number, color = HUESO): void {
    const g = new THREE.Group(), forma = new THREE.RingGeometry(RADIO * 0.84, RADIO * 0.92, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    for (const c of centros) { const o = new THREE.Mesh(forma, m); o.position.copy(c).setY(0.03); g.add(o); }
    this.agregar(g, dura, (_, s) => { m.opacity = 0.75 * suave(0, 0.25, s) * suave(0, 0.4, dura - s); });
  }

  actualizar(dt: number): void {
    this.vivos = this.vivos.filter((v) => {
      v.edad += dt;
      if (v.edad < v.dura) { v.paso(v.edad / v.dura, v.edad); return true; }
      this.quitar(v.objeto); return false;
    });
    if (this.luces) { const l = this.luces; l.edad += dt; this.luz.intensity = l.fuerza * limitar(1 - l.edad / l.dura); if (l.edad >= l.dura) this.luces = null; }
    else if (!this.vivos.length) this.luz.intensity = 0;
    const g = this.puntos.geometry, p = g.getAttribute('position') as THREE.BufferAttribute, t = g.getAttribute('tinte') as THREE.BufferAttribute, d = g.getAttribute('dato') as THREE.BufferAttribute, o = new THREE.Vector3();
    this.motas.forEach((m, i) => {
      if (!m) return;
      m.edad += dt; const k = m.edad / m.dura;
      if (k >= 1) { this.motas[i] = null; d.setX(i, 0); return; }
      o.fromBufferAttribute(p, i);
      if (m.a) o.lerp(m.a(), Math.min(1, dt * mezcla(2, 9, k))); else { m.v.y -= m.cae * dt; o.addScaledVector(m.v, dt); if (o.y < 0.02) { o.y = 0.02; m.v.set(m.v.x * 0.5, Math.abs(m.v.y) * 0.3, m.v.z * 0.5); } }
      p.setXYZ(i, o.x, o.y, o.z); t.setW(i, suave(0, 0.12, k) * (1 - k)); d.setX(i, m.tam * (d.getY(i) > 0.7 ? 0.6 + k : 1));
    });
    p.needsUpdate = t.needsUpdate = d.needsUpdate = true;
  }
  private quitar(o: THREE.Object3D): void {
    this.grupo.remove(o);
    o.traverse((h) => { if (h instanceof THREE.Mesh) { h.geometry.dispose(); (h.material as THREE.Material).dispose(); } });
  }
  limpiar(): void {
    this.vivos.forEach((v) => this.quitar(v.objeto)); this.vivos = []; this.luces = null; this.luz.intensity = 0;
    const d = this.puntos.geometry.getAttribute('dato'); this.motas.forEach((_, i) => { this.motas[i] = null; d.setX(i, 0); }); d.needsUpdate = true;
  }
}
