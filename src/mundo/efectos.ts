import type { Suelos } from './pool/grabado.ts';
import * as THREE from 'three';
import { RADIO } from '../reglas/hexagonos.ts';
import { arco, cinta } from './estelas.ts';
import { limitar, mezcla, suave } from './ruido.ts';
import { TINTA } from './tinta.ts';

/** El oro vivo es solo para la voz y los hechizos. */
export const ORO = new THREE.Color('#f0a83c');
export const HUESO = new THREE.Color('#ece7da');
export const BRONCE = new THREE.Color('#b98a4e');
export const POLVO = new THREE.Color('#a7a2b8');
export const BRASA = new THREE.Color('#fa5c0e');
/** Una brasa que vuela: brilla más que la llama. */
export const ASCUA = new THREE.Color(1.5, 0.5, 0.06);
export const AGUA = new THREE.Color('#5fd0e6');
export const HUMO = new THREE.Color('#2c3550');
const CHISPA = new THREE.Color('#ffc48a');

const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ronda(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = mod(i.x, n), b = mod(i.x + 1., n); return mix(mix(azar(vec2(a, i.y)), azar(vec2(b, i.y)), f.x), mix(azar(vec2(a, i.y + 1.)), azar(vec2(b, i.y + 1.)), f.x), f.y); }`;
const VERTICE = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/** Material propio cuyo color ya viene multiplicado por su opacidad: con opacidad 0 suma luz y con 1 tapa. */
function material(fragmento: string, color: THREE.Color, vertice = VERTICE, mas: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uFuerza: { value: 1 }, uColor: { value: color.clone() }, uTinta: { value: TINTA }, ...mas }, vertexShader: vertice,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uT, uFuerza; uniform vec3 uColor, uTinta; ${RUIDO}\nvoid main(){ ${fragmento} }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// Todos se pintan por escalones y con orilla de tinta, como lo demás.
const LLAMA = /* glsl */ `
  uniform float uT; varying vec2 vUv; varying vec3 vP;
  void main(){
    vUv = uv; vP = position;
    float g = 6.283185*uv.x, y = uv.y;
    vec3 p = position;
    p.xz *= 1.-.51*y*y;
    p.xz += vec2(cos(3.*g+uT*4.+y*4.),sin(4.*g+uT*5.-y*4.))*.16*y;
    p.x += .24*y*y*sin(uT*5.+y*4.);
    p.z += .19*y*sin(uT*4.+y*5.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const FUEGO = /* glsl */ `
  float y = vUv.y, t = uT;
  float u = vUv.x + .026*y*sin(31.4159*vUv.x + y*7.-t*6.) + .033*y*y;
  float n = ronda(vec2(u*12., y*2.5-t*3.),12.)*.62 + ronda(vec2(u*27., y*4.-t*5.),27.)*.38;
  float lengua = .44+.52*ronda(vec2(u*9.,t*1.65),9.);
  float f = .42+1.04*n-y/lengua - (1.-uFuerza)*1.28;
  f += .19*y*sin(62.832*u+t*3.) + .09*sin(37.699*u-4.*t);
  if(f < .145) discard;
  vec3 c = f < .21 ? vec3(.15,.008,.017) : f < .4 ? vec3(.82,.022,.009) : f < .64 ? vec3(1.36,.19,.01) : f < .83 ? vec3(1.58,.49,.04) : vec3(1.85,1.01,.24);
  float a = (gl_FrontFacing ? .78 : .94)*smoothstep(0.,.22,uFuerza);
  gl_FragColor=vec4(c*a,a);`;
const REMOLINO = /* glsl */ `
  float y = vUv.y, n = ronda(vec2(vUv.x * 7. - y * 3.5 + uT * 7., y * 3. + uT), 7.) * .7 + ronda(vec2(vUv.x * 19. - y * 8. + uT * 15., y * 7.), 19.) * .3;
  float f = n * smoothstep(0., .08, y) * (1.-smoothstep(.60, 1.05, y + (n - .5) * .4)) * uFuerza * (gl_FrontFacing ? .92 : 1.35); // del lado de la cámara se abre, para no tapar a quien está adentro
  if (f < .40) discard;
  vec3 c = f < .455 ? uTinta : f < .58 ? vec3(.012,.095,.29) : f < .76 ? vec3(.02,.38,.62) : f < .9 ? vec3(.08,.74,.8) : vec3(.6,1.,1.15);
  float a = gl_FrontFacing ? .69 : .9; gl_FragColor = vec4(c * a, a);`;
const VAPOR = /* glsl */ `
  float h = vUv.y;
  float x = vUv.x * 7. - h * 2.3 + uT * 1.62;
  float nube = ronda(vec2(x,h*3.5-uT*1.3),7.);
  float hilo = ronda(vec2(3.*x,h*8.-uT*1.6),21.);
  float d = (.73*nube + .27*hilo + .17 - .62*h) * uFuerza;
  if(d < .15) discard;
  float frente = gl_FrontFacing ? .64 : 1.;
  float a = frente * smoothstep(.14,.36,d) * (.8-.46*h);
  vec3 c = mix(vec3(.025,.017,.073),uColor, d>.45 ? .42 : .18);
  if(d<.26) c = mix(uColor,vec3(.68,.69,.98),.4);
  gl_FragColor=vec4(c*a,a);`;
const ONDA = /* glsl */ `
  float r = length(vP.xz), g = atan(vP.x, vP.z) * 1.9099 + 6., roto = ronda(vec2(g * 2.5, 3.), 30.);
  float pico = fract(g*.5 + uFuerza*1.3 + roto*.28);
  float ancho = uT*(.18+.82*roto)*smoothstep(0.,.35,uFuerza)*sin(3.14159*pico);
  float d = (1.-r - .055*roto*(1.-uFuerza))/max(.0001,ancho);
  if(d<0. || d>1.) discard;
  float a = smoothstep(.0,.18,uFuerza)*(.63+.25*roto);
  vec3 c = d < .16 ? mix(uColor,vec3(1.),.54) : d < .64 ? uColor : mix(uTinta,uColor,.27);
  gl_FragColor = vec4(c*a,a);`;
const PLACA = /* glsl */ `
  float x = vUv.x, y = vUv.y, d = abs(x*2.-1.);
  float alto = 1.-d*.16+.035*cos(d*6.283), bajo = .018+.21*d*d;
  if (y > alto || y < bajo || y > uFuerza * 1.25) discard;
  float orilla = min(min(x, 1. - x) * 1.3, min(y - bajo, alto - y));
  float marco = step(.018,orilla)*step(orilla,.047) + step(.068,orilla)*step(orilla,.079);
  float raya = max(marco,step(abs(d-.77)+abs(y-.52)*.43,.021));
  float brilla = 1.-smoothstep(.0,.13,abs(fract(x*.8+y*.55-uT*.45)-.5));
  float a = (orilla < .018 ? .9 : mix(.12 + .25 * brilla, .95, raya)) * smoothstep(0., .25, uFuerza);
  gl_FragColor = vec4((orilla < .022 ? uTinta : uColor * mix(.75, 1.15, raya)) * a, a);`;
const ESTALLIDO = /* glsl */ `
  vec2 p=(vUv-.5)*2.;
  float r=length(p), a=atan(p.y,p.x+.00001);
  float abre=1.-pow(1.-smoothstep(-.13,.42,uT),2.);
  float cae=1.-smoothstep(.19,1.,uT);
  float q=(a/6.283185+.5)*15., i=floor(q);
  float semilla=azar(vec2(i+1.,7.));
  float filo=abs(fract(q)-.5)*2.;
  float largo=abre*(.38+.62*semilla);
  float punta=1.-smoothstep(.0,.072+.09*semilla,filo+.24*r/max(.001,largo));
  float brizna=punta*smoothstep(.0,.2,r)*(1.-smoothstep(.32,.84,uT));
  float estrella=pow(abs(cos(2.*a)),23.);
  float lanza=pow(max(0.,1.-r),1.4)*estrella*abre;
  float hueco=smoothstep(.04,.16,r-.43*smoothstep(.24,.94,uT));
  float centro=exp(-9.*r/max(.25,abre))*(1.-smoothstep(.12,.78,uT));
  float halo=exp(-r*4.7)*cae;
  vec3 sol=vec3(2.82,2.37,2.04)*centro;
  vec3 luz=sol+uColor*halo*1.37+(uColor*2.5+vec3(.66))*(lanza*cae+brizna)*hueco;
  gl_FragColor=vec4(luz*(1.-smoothstep(.85,1.,r)),centro*.52);`;
/** Los tres arcos de la voz, que avanzan abriéndose. */
const VOCES = /* glsl */ `
  float r=length(vP.xz), g=atan(vP.x,vP.z+.00001), lejos=1.-pow(1.-uT,2.2);
  if(abs(g)>.62) discard;
  float filo=0., eco=0., canta=0.;
  for (int i = 0; i < 3; i++) {
    float j=float(i), radio=lejos*(1.-j*.17)-j*.015;
    float silaba=cos(g*26.+8.*uT+j)*.5+.5;
    float ancho=(.021-.003*j)*(.61+.54*silaba)*(1.-smoothstep(.35,.62,abs(g)));
    float d=r-radio-.005*sin(g*15.+j+6.*uT);
    float a=smoothstep(.03,.16,radio)*(1.-smoothstep(.45,.62,abs(g)));
    filo+=a*(1.-smoothstep(.0,ancho+.001,abs(d)));
    eco+=a*exp(-45.*abs(d+.021))*(.4+.6*silaba);
    canta+=a*(1.-smoothstep(.002,.008,abs(d+.046)))*smoothstep(.63,.84,silaba);
  }
  float op=1.-smoothstep(.56,.99,uT);
  vec3 luz=(uColor*1.34+vec3(.32))*filo+uColor*(eco*.64+.96*canta);
  gl_FragColor=vec4(luz*op,(.83*filo+.26*eco+.6*canta)*op);`;

type Vivo = { objeto: THREE.Object3D; edad: number; dura: number; paso: (k: number, edad: number) => void };
type Chorro = { n: number; en: THREE.Vector3 | (() => THREE.Vector3); hacia?: THREE.Vector3; abre?: number; rapidez?: [number, number]; color: THREE.Color; tam?: number; dura?: [number, number]; cae?: number; tapa?: number; a?: () => THREE.Vector3 };

const MAX = 1600;

/** Una fogata que no se apaga. `t` es el reloj que la mueve. */
export function fogata(en: THREE.Vector3, radio: number, alto: number, t: THREE.IUniform<number>): THREE.Group {
  const g = new THREE.Group(), m = material(FUEGO, BRASA, LLAMA); m.uniforms.uT = t; m.uniforms.uFuerza.value = 0.78;
  for (const [r, h] of [[1, 1], [0.72, 1.35], [0.45, 1.1]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(radio * r * 0.45, radio * r, alto * h, 24, 6, true).translate(0, (alto * h) / 2, 0), m); c.rotation.y = r * 9; g.add(c); }
  g.position.copy(en); return g;
}

/** Chispas, polvo, ondas, fuego, agua, escudos y arcos de voz. Todo se borra solo al terminar. */
export class Efectos {
  /** Solo para el terreno elemental. No cambia las reglas ni los gestos del héroe. */
  corteDeTinta = false;
  /** Suelos con cuerpo de «El patio responde». Van con Corte de tinta; lo que no cubren se dibuja plano. */
  suelos: Suelos | null = null;
  get conCuerpo(): Suelos | null { return this.corteDeTinta ? this.suelos : null; }
  readonly grupo = new THREE.Group();
  readonly luz = new THREE.PointLight(ORO, 0, 9, 1.6); // siempre encendida en 0: agregar luces a medio juego traba el dibujo
  private vivos: Vivo[] = [];
  private luces: { edad: number; dura: number; fuerza: number } | null = null;
  private puntos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private motas: ({ v: THREE.Vector3; edad: number; dura: number; tam: number; cae: number; a?: () => THREE.Vector3 } | null)[] = Array.from({ length: MAX }, () => null);
  private libre = 0;
  private destinos = new Map<() => THREE.Vector3, THREE.Vector3>();

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('velocidad', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('tinte', new THREE.BufferAttribute(new Float32Array(MAX * 4), 4));
    g.setAttribute('dato', new THREE.BufferAttribute(new Float32Array(MAX * 2), 2));
    this.puntos = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uAlto: { value: 900 }, uTinta: { value: TINTA } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 tinte; attribute vec2 dato; attribute vec3 velocidad;
        uniform float uAlto; varying vec4 vTinte; varying float vTapa; varying vec3 vEje;
        void main(){
          vTinte=tinte; vTapa=dato.y;
          vec4 p=modelViewMatrix*vec4(position,1.);
          vec3 v=mat3(modelViewMatrix)*velocidad;
          vec2 rumbo=(v.xy-p.xy*v.z/min(-.01,p.z))*vec2(1.,-1.);
          float rapidez=length(rumbo);
          float largo=1.+(dato.y<.55?2.9:1.18)*smoothstep(.85,6.,rapidez);
          if (dato.y>=.8 || (dato.y>=.55 && dato.y<.7)) largo=1.;
          vEje=vec3(rapidez>.001?rumbo/rapidez:vec2(1.,0.),largo);
          gl_Position=dato.x>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
          gl_PointSize=max(1.,dato.x*largo*uAlto/max(.01,-p.z));
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vTinte; varying float vTapa; varying vec3 vEje; uniform vec3 uTinta;
        void main(){
          vec2 q=gl_PointCoord*2.-1.;
          if(vEje.z>1.){
            q=vec2(dot(q,vEje.xy),dot(q,vec2(-vEje.y,vEje.x))*vEje.z);
          }
          float r=length(q), a=atan(q.y,q.x+.0001), giro=vTinte.a*6.283;
          if(vTapa<.55 && vEje.z>1.2) {
            float d=abs(q.y)+abs(q.x-.18)*.64;
            float op=1.-smoothstep(.11,.66,d);
            gl_FragColor=vec4((vTinte.rgb*1.72+vec3(.35))*op,op*.78);
          } else if(vTapa < .55) {
            float d = .26+.64*pow(abs(cos(a*2.+giro)),7.);
            if(r>d) discard;
            float b=1.-smoothstep(.0,.31,r);
            gl_FragColor=vec4(vTinte.rgb*(.96+.44*b)+vec3(b*.32),.90);
          } else if(vTapa>=.7 && vTapa<.8) {
            float borde=1.-smoothstep(.6,.83,r);
            float luz=1.-smoothstep(.07,.36,length(q-vec2(.27,.13)));
            gl_FragColor=vec4((vTinte.rgb*.78+vec3(.66,.94,1.13)*luz)*borde,.68*borde);
          } else {
            float humo = step(.8,vTapa);
            r /= mix(1.,.81+.12*cos(a*5.+giro)+.07*cos(a*8.-giro),humo);
            if (r > 1.) discard;
            float luz = 1.-smoothstep(.32,.65,length(q+vec2(.26,.34)));
            vec3 c = r > .88 ? uTinta : vTinte.rgb * (.66+.62*luz);
            float op = mix(.9,.49,humo);
            gl_FragColor=vec4(c*op,op);
          }
        }`,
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
      p.setXYZ(k, o.x, o.y, o.z); t.setXYZW(k, color.r, color.g, color.b, Math.random()); d.setXY(k, 0, tapa); // el último número de `tinte` da a cada nube su propio contorno
    }
  }
  chispas(en: THREE.Vector3, hacia: THREE.Vector3, n = 34): void {
    this.soltar({ n, en, hacia, abre: 0.9, rapidez: [1.5, 6], color: new THREE.Color(2, 1.25, 0.6), tam: 0.022, dura: [0.18, 0.5], cae: 9 });
    this.alumbrar(en, CHISPA, 1.6, 0.16);
  }
  polvo(en: THREE.Vector3, n = 22, ancho = 0.35): void {
    this.soltar({ n, en: () => en.clone().add(new THREE.Vector3((Math.random() - 0.5) * ancho * 2, 0.06, (Math.random() - 0.5) * ancho * 2)), hacia: new THREE.Vector3(0, 0.35, 0), abre: 1, rapidez: [0.3, 1.3], color: POLVO.clone().multiplyScalar(0.7), tam: 0.27, dura: [0.5, 1.1], cae: 0.3, tapa: 0.9 });
  }

  /** Quita algo antes de tiempo. Sale en el siguiente cuadro. */
  retirar(objeto: THREE.Object3D): void { for (const v of this.vivos) if (v.objeto === objeto) v.dura = 0; }
  /** Cada efecto es dueño de sus mallas. Se retiran tanto al expirar como al cambiar de carta. */
  agregar(objeto: THREE.Object3D, dura: number, paso: Vivo['paso']): void {
    this.grupo.add(objeto); paso(0, 0); this.vivos.push({ objeto, edad: 0, dura, paso });
  }
  alumbrar(en: THREE.Vector3, color: THREE.Color, fuerza: number, dura: number): void {
    this.luz.position.copy(en); this.luz.color.copy(color); this.luces = { edad: 0, dura, fuerza };
  }
  /** Una luz que acompaña a algo mientras dura. Un destello puede taparla un momento. */
  arder(sigue: () => THREE.Vector3, color: THREE.Color, fuerza: number | (() => number), dura: number, sube = .2, baja = .4): void {
    this.agregar(new THREE.Object3D(), dura, (_, s) => {
      const f = typeof fuerza === 'number' ? fuerza : fuerza(); if (this.luces || !f) return;
      this.luz.position.copy(sigue()); this.luz.color.copy(color);
      this.luz.intensity = f * suave(0, sube, s) * suave(0, baja, dura - s) * (1 + .09 * Math.sin(s * 23) + .07 * Math.sin(s * 37));
    });
  }
  /** Anillo que se abre sobre el suelo. */
  onda(en: THREE.Vector3, radio: number, dura: number, color: THREE.Color, fuerza = 0.8): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), material(ONDA, color)), u = m.material.uniforms;
    m.position.copy(en).setY(0.04); m.renderOrder = 1;
    this.agregar(m, dura, (k) => { const s = Math.max(0.01, radio * (1 - (1 - k) ** 2.2)); m.scale.set(s, 1, s); u.uT.value = Math.min(0.5, (0.20 + 0.16 * fuerza) / s); u.uFuerza.value = (1 - k) ** 1.3; });
  }
  /** Llamas en círculo. Suben en `sube` segundos y se apagan al final; con `a`, se van hacia ese punto al apagarse. */
  fuego(en: THREE.Vector3, radio: number, alto: number, dura: number, { sube = 0.3, baja = 0.6, a }: { sube?: number; baja?: number; a?: () => THREE.Vector3 } = {}): void {
    const g = new THREE.Group(), m = material(FUEGO, BRASA, LLAMA);
    for (const [r, h] of [[1, 1], [0.88, 0.86], [0.74, 0.62]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(radio * r * 0.94, radio * r, alto * h, 48, 7, true).translate(0, (alto * h) / 2, 0), m); c.rotation.y = r * 9; g.add(c); }
    g.position.copy(en).setY(0.02); g.renderOrder = 2;
    let cuenta = 0;
    this.agregar(g, dura, (_, s) => {
      const f = suave(0, sube, s) * suave(0, baja, dura - s); m.uniforms.uT.value = s; m.uniforms.uFuerza.value = f;
      if (f > 0.4 && !this.luces) { this.luz.position.copy(en).setY(0.9); this.luz.color.copy(BRASA); this.luz.intensity = f * (4 + 0.9 * Math.sin(s * 23) + 0.7 * Math.sin(s * 37)); }
      const orilla = () => { const t = Math.random() * Math.PI * 2; return new THREE.Vector3(en.x + Math.cos(t) * radio, 0.15 + Math.random() * 0.5, en.z + Math.sin(t) * radio); }, va = dura - s < baja ? a : undefined;
      const total = s * 42 + (va ? Math.max(0, s - Math.max(0, dura - baja)) * 118 : 0);
      if (total > cuenta) {
        const n = Math.ceil(total - cuenta); cuenta += n;
        this.soltar({ n, en: orilla, hacia: new THREE.Vector3(0, 1.4, 0), abre: 0.5, rapidez: [0.6, 1.8], color: new THREE.Color(2.6, 0.95, 0.2), tam: 0.03, dura: [0.5, 1], cae: -0.8, a: va });
      }
    });
  }
  /** Agua que gira alrededor de un punto. */
  agua(en: THREE.Vector3, radio: number, dura: number, alto = 1): void {
    const perfil = [[0.9, 0], [1.02, 0.18], [1.2, 0.5], [1.5, 0.95], [1.78, 1.25]].map(([r, y]) => new THREE.Vector2(r * radio, y)), m = new THREE.Mesh(new THREE.LatheGeometry(perfil, 56), material(REMOLINO, AGUA)), u = m.material.uniforms;
    m.position.copy(en).setY(0.02); m.renderOrder = 2;
    let cuenta = 0;
    this.agregar(m, dura, (_, s) => {
      u.uT.value = s; u.uFuerza.value = suave(0, 0.22, s) * suave(0, 0.35, dura - s); m.scale.set(1, alto * mezcla(0.4, 1, suave(0, 0.5, s)), 1);
      while (cuenta < s * 190) { cuenta++; const t = s * -7 + Math.random() * 1.6, r = radio * mezcla(1.1, 1.8, Math.random()); this.soltar({ n: 1, en: new THREE.Vector3(en.x + Math.cos(t) * r, 0.2 + Math.random(), en.z + Math.sin(t) * r), hacia: new THREE.Vector3(Math.sin(t) * 1.5, 0.9, -Math.cos(t) * 1.5), abre: 0.4, rapidez: [1.5, 3.6], color: AGUA.clone().multiplyScalar(0.8), tam: 0.035, dura: [0.3, 0.6], cae: 8, tapa: 0.6 }); }
    });
  }
  /** El vapor queda en la casilla. Dos velos irregulares suben a distinta velocidad. */
  vapor(en: THREE.Vector3, radio: number, alto: number, dura: number, color: THREE.Color): void {
    const g = new THREE.Group(), m = material(VAPOR, color);
    for (const r of [1, .67]) {
      const perfil = [[.71, 0], [1, .13], [.86, .42], [.93, .61], [1.14, 1]].map(([x, y]) => new THREE.Vector2(x * radio * r, y * alto / r));
      const o = new THREE.Mesh(new THREE.LatheGeometry(perfil, 42), m); g.add(o);
    }
    g.position.copy(en).setY(.03); g.renderOrder = 2;
    this.agregar(g, dura, (k, t) => {
      const f = suave(0, .36, t) * (1 - suave(.62, 1, k));
      m.uniforms.uT.value = t; m.uniforms.uFuerza.value = .54 + .46 * f;
      g.scale.setScalar(.34 + .66 * suave(0, .36, t) + .24 * k); g.scale.y = f;
      g.children[1].rotation.y = t * .91;
    });
  }
  /** Un trozo de campana hecho de luz, delante de alguien que mira hacia `rumbo`. */
  placa(en: THREE.Vector3, rumbo: number, dura: number, tam = 1): void {
    const abre = 1.9, m = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 1.5, 24, 1, true, -abre / 2, abre).translate(0, 0.78, 0), material(PLACA, ORO)), u = m.material.uniforms;
    m.position.copy(en); m.rotation.y = rumbo; m.scale.setScalar(tam); m.renderOrder = 2;
    this.agregar(m, dura, (_, s) => { u.uT.value = s; u.uFuerza.value = suave(0, 0.35, s) * suave(0, 0.5, dura - s); });
  }
  /** El centro se apaga primero. El fogonazo mira a la cámara, las esquirlas vuelan en 3D. */
  estallido(en: THREE.Vector3, color: THREE.Color, radio: number, dura = 0.26): void {
    const mat = material(ESTALLIDO, color, /* glsl */ `
      varying vec2 vUv; varying vec3 vP;
      void main(){
        vUv=uv; vP=position;
        vec4 p=modelViewMatrix[3]; p.xy+=position.xy; p.z+=.06;
        gl_Position=projectionMatrix*p;
      }`);
    mat.side = THREE.FrontSide;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * radio, 2.4 * radio).rotateZ((Math.random() - .5) * .92), mat);
    m.position.copy(en); m.renderOrder = 6;
    this.agregar(m, dura, (k) => { mat.uniforms.uT.value = k; });
  }
  /** La voz que sale de alguien: tres arcos que se abren en el aire hacia `rumbo`. */
  voces(en: THREE.Vector3, rumbo: number, alcance: number, dura = 0.6, color = ORO): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), material(VOCES, color));
    m.position.copy(en); m.rotation.y = rumbo; m.scale.set(alcance, 1, alcance); m.renderOrder = 4;
    this.agregar(m, dura, (k) => { m.material.uniforms.uT.value = k; });
  }
  /** Deja listo cada efecto fuera de la vista, para que el primero no trabe el juego. */
  calentar(): void {
    const p = new THREE.Vector3(0, -60, 0), dura = 0.001;
    cinta(this, arco(p, p.clone().setX(1), .1), ORO, dura, { ancho: .1, cola: dura }); this.estallido(p, ORO, 0.1, dura); this.voces(p, 0, 0.1, dura); this.onda(p, 0.1, dura, ORO); this.vivos[this.vivos.length - 1].objeto.position.y = -60;
  }
  /** Los tres arcos de la voz sobre quien recita; brillan uno, dos o tres. */
  voz(sigue: () => THREE.Vector3, nivel: number, camara: THREE.Camera, dura = 1.5): void {
    const g = new THREE.Group(), hierro = new THREE.Color('#4a525c'), vivo = ORO.clone().multiplyScalar(1.45);
    const arcos = [0.15, 0.25, 0.35].map((r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r * .75, .014, 6, 32, Math.PI * .76), new THREE.MeshBasicMaterial({ color: hierro, transparent: true, depthWrite: false })); m.rotation.z = Math.PI * .12; g.add(m); return m; });
    this.agregar(g, dura, (_, s) => {
      g.position.copy(sigue()); g.quaternion.copy(camara.quaternion);
      arcos.forEach((m, i) => { const b = i < nivel ? suave(0.1 + i * 0.16, 0.3 + i * 0.16, s) : 0; m.material.color.lerpColors(hierro, vivo, b); m.material.opacity = suave(0, 0.12, s) * suave(0, .28, dura - s) * mezcla(.35, .93, b); });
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
    const velocidad = g.getAttribute('velocidad') as THREE.BufferAttribute;
    this.motas.forEach((m, i) => {
      if (!m) return;
      m.edad += dt; const k = m.edad / m.dura;
      if (k >= 1) { this.motas[i] = null; d.setX(i, 0); return; }
      o.fromBufferAttribute(p, i);
      if (m.a) {
        let destino = this.destinos.get(m.a);
        if (!destino) { destino = m.a(); this.destinos.set(m.a, destino); }
        o.lerp(destino, 1 - Math.exp(-dt * mezcla(2, 9, k)));
        const paso = Math.max(.001, dt);
        velocidad.setXYZ(i, (o.x - p.getX(i)) / paso, (o.y - p.getY(i)) / paso, (o.z - p.getZ(i)) / paso);
      } else {
        m.v.y -= m.cae * dt; o.addScaledVector(m.v, dt);
        if (o.y < 0.02) { o.y = 0.02; m.v.set(m.v.x * 0.5, Math.abs(m.v.y) * 0.3, m.v.z * 0.5); }
        velocidad.setXYZ(i, m.v.x, m.v.y, m.v.z);
      }
      p.setXYZ(i, o.x, o.y, o.z); d.setX(i, m.tam * suave(0, 0.12, k) * (d.getY(i) > 0.7 ? (0.6 + k) * suave(1, 0.5, k) : suave(1, 0.35, k))); // se encogen hasta desaparecer, sin volverse transparentes
    });
    this.destinos.clear();
    p.needsUpdate = t.needsUpdate = d.needsUpdate = velocidad.needsUpdate = true;
  }
  private quitar(o: THREE.Object3D): void {
    this.grupo.remove(o);
    const materiales = new Set<THREE.Material>(), formas = new Set<THREE.BufferGeometry>();
    o.traverse((h) => {
      if (!(h instanceof THREE.Mesh)) return;
      if (h instanceof THREE.InstancedMesh) h.dispose();
      formas.add(h.geometry);
      for (const m of [h.material].flat()) materiales.add(m);
    });
    formas.forEach((g) => g.dispose()); materiales.forEach((m) => m.dispose());
  }
  limpiar(): void {
    this.vivos.forEach((v) => this.quitar(v.objeto)); this.vivos = []; this.luces = null; this.luz.intensity = 0;
    const d = this.puntos.geometry.getAttribute('dato'); this.motas.forEach((_, i) => { this.motas[i] = null; d.setX(i, 0); }); d.needsUpdate = true;
  }
}
