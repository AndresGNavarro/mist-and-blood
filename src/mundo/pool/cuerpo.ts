import * as T from 'three';
import type { Campo } from '../campo.ts';
import { RADIO } from '../../reglas/hexagonos.ts';
import { limitar, sembrar, suave } from '../ruido.ts';
import { macizo, TAU, v3, velo } from './base.ts';

/** Tinta con cuerpo: las piezas de bulto de las propuestas. Tienen volumen, reciben la luz del conjuro y escriben profundidad,
 * así que el acabado les dibuja la misma línea de tinta que a los personajes. */

export type Tonos = readonly [hondo: T.Color, vivo: T.Color, claro: T.Color];
const k = (r: number, g: number, b: number) => new T.Color(r, g, b);
export const TONOS = {
  humo: [k(.008, .007, .016), k(.032, .027, .056), k(.105, .092, .165)],
  polvo: [k(.026, .021, .024), k(.095, .074, .064), k(.27, .205, .155)],
  suelo: [k(.010, .008, .012), k(.044, .035, .036), k(.135, .105, .088)],
  basalto: [k(.010, .009, .016), k(.045, .040, .062), k(.15, .135, .18)],
  tierra: [k(.018, .009, .006), k(.082, .042, .021), k(.25, .150, .078)],
  lava: [k(.24, .004, .001), k(.98, .10, .005), k(1.35, .50, .045)],
  agua: [k(.002, .014, .070), k(.005, .070, .26), k(.035, .28, .56)],
  espuma: [k(.045, .14, .29), k(.24, .45, .62), k(.74, .87, .93)],
  aire: [k(.006, .055, .075), k(.045, .29, .31), k(.50, 1.0, .94)],
  bruma: [k(.014, .042, .060), k(.050, .125, .150), k(.18, .32, .34)],
} satisfies Record<string, Tonos>;

export const colores = (p: Tonos) => ({ hondo: { value: p[0] }, vivo: { value: p[1] }, claro: { value: p[2] } });
export const LUZ = /* glsl */ `
  uniform vec3 hondo,vivo,claro,foco; uniform float lumbre;
  float bulbos(vec3 p){ vec3 i=floor(p), f=fract(p); float a=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(float(x),float(y),float(z)), d=o+dado3(i+o)*.9-f; a=min(a,dot(d,d)); } return 1.-sqrt(a); }
  float luz(vec3 N){ return dot(N,normalize(vec3(-.50,.74,.46)))*.5+.5; }
  vec3 plano(float l){ return l<.40?hondo:l<.72?vivo:claro; }
  // La lava alumbra lo que tiene cerca, también por escalones.
  vec3 calienta(vec3 N, vec3 w){ vec3 d=foco-w; float f=lumbre*(.35+.65*max(0.,dot(N,normalize(d))))/(1.+dot(d,d)*.42); return f>.62?vec3(.62,.13,.012):f>.36?vec3(.27,.040,.005):f>.20?vec3(.085,.012,.003):vec3(0.); }
`;
type Extra = { foco?: () => T.Vector3; lumbre?: (s: number) => number };
/** Agrega una pieza y le pasa el tiempo y la luz del conjuro. */
function pon(c: Campo, m: T.Mesh, mat: T.ShaderMaterial, dura: number, { foco, lumbre }: Extra, paso?: (k: number, s: number) => void): void {
  m.frustumCulled = false;
  c.efectos.agregar(m, dura, (q, s) => { mat.uniforms.t.value = s; if (foco) mat.uniforms.foco.value.copy(foco()); mat.uniforms.lumbre.value = lumbre?.(s) ?? 0; paso?.(q, s); });
}
const base = (p: Tonos) => ({ ...colores(p), foco: { value: v3() }, lumbre: { value: 0 } });
const NORMAL = (f: string) => /* glsl */ `
  vec3 T0=normalize(cross(q,abs(q.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), B0=cross(q,T0), p0=${f}(q), pa=${f}(normalize(q+T0*.11)), pb=${f}(normalize(q+B0*.11)), n0=normalize(cross(pa-p0,pb-p0)); if(dot(n0,q)<0.) n0=-n0;`;

// ---------- humo, polvo y espuma ----------
export type Bocanada = { x: number; y: number; z: number; r: number; /** 1 es fuego y 0, humo frío */ calor?: number; /** de 0 a 1, cuánto se ha deshecho */ roe: number };
const ESFERA = new T.IcosahedronGeometry(1, 9);
/** Nubes de coliflor. `mueve` da el lugar, el tamaño, el calor y el desgaste de cada una. */
export function nubes(c: Campo, n: number, dura: number, p: Tonos, mueve: (i: number, s: number) => Bocanada, extra: Extra = {}): void {
  const mat = macizo(/* glsl */ `${LUZ}
    uniform float t; attribute vec3 dato; varying vec3 vN,vQ,vW; varying vec3 vD;
    vec3 cuerpo(vec3 q){ return q*(.70+.50*bulbos(q*1.55+dato.z*7.+vec3(0.,-t*.55,0.))); }
    void main(){
      vec3 q=normalize(position); ${NORMAL('cuerpo')}
      vec4 w=modelMatrix*instanceMatrix*vec4(p0,1.); vN=normalize(mat3(instanceMatrix)*n0); vQ=q; vW=w.xyz; vD=dato; gl_Position=projectionMatrix*viewMatrix*w;
    }`, /* glsl */ `${LUZ}
    uniform float t; varying vec3 vN,vQ,vW; varying vec3 vD;
    void main(){
      float n=capas(vQ*2.5+vD.z*5.+vec3(0.,-t*.35,0.)), roe=vD.y>0.?mix(.16,.90,vD.y*vD.y):0.; if(n<roe) discard;
      vec3 N=normalize(vN); float l=luz(N)+(n-.5)*.10; vec3 c=plano(l)+calienta(N,vW);
      float arde=vD.x*1.25-.10; if(n<arde) c=l>.74?vec3(1.45,.62,.07):l>.46?vec3(1.05,.13,.006):vec3(.34,.010,.002); else if(n<arde+.045) c=tinta;
      if(vD.y>0.&&vD.y<.80&&n<roe+.030) c=tinta;
      gl_FragColor=vec4(c,1.);
    }`, base(p), T.FrontSide);
  const g = ESFERA.clone(), dato = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), m = new T.InstancedMesh(g, mat, n), o = new T.Object3D(); g.setAttribute('dato', dato);
  const azar = sembrar(n + 3), semillas = Array.from({ length: n }, () => azar());
  pon(c, m, mat, dura, extra, (_, s) => {
    for (let i = 0; i < n; i++) { const b = mueve(i, s); o.position.set(b.x, b.y, b.z); o.rotation.set(semillas[i] * 6, semillas[i] * 11 + s * .4, 0); o.scale.setScalar(b.roe >= 1 ? 0 : Math.max(0, b.r) * (1 - .55 * limitar(b.roe) ** 2)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); dato.setXYZ(i, b.calor ?? 0, limitar(b.roe), semillas[i]); }
    m.instanceMatrix.needsUpdate = dato.needsUpdate = true;
  });
}

// ---------- líquidos ----------
/** Un chorro con peso: sale de golpe, se hincha por dentro y al final se corta desde abajo. */
export function chorro(c: Campo, en: T.Vector3, p: Tonos, { alto = 4.4, ancho = .62, dura = 1.7, sube = .22 } = {}): void {
  const FORMA = /* glsl */ `
    uniform float t, alto, ancho, dura, sube;
    vec3 forma(vec2 q){
      float a=q.x*TAU, y=q.y, sale=1.-pow(1.-clamp(t/sube,0.,1.),2.4), va=smoothstep(dura-.55,dura,t), h=alto*sale*(1.+.05*sin(t*17.));
      float n=capas(vec3(cos(a)*1.3,y*4.6-t*9.5,sin(a)*1.3)), g=capas(vec3(cos(a)*3.1,y*9.-t*13.,sin(a)*3.1));
      float r=ancho*(.62+1.15*exp(-y*9.)+.42*smoothstep(.55,.95,y)); r*=.72+.72*n+.22*g; r*=sqrt(max(0.,1.-pow(max(0.,(y-.80)/.20),2.2))); r*=1.-va*(1.-y*.5);
      vec2 eje=vec2(sin(y*4.-t*7.),cos(y*3.3-t*6.))*.10*y; return vec3(cos(a)*r+eje.x,y*h,sin(a)*r+eje.y);
    }`;
  const mat = macizo(/* glsl */ `${LUZ}${FORMA} varying vec2 v; varying vec3 vN; void main(){ v=uv; vec3 a=forma(uv), b=forma(uv+vec2(.012,0.)), d=forma(uv+vec2(0.,.012)); vN=normalize(cross(d-a,b-a)); gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.); }`, /* glsl */ `${LUZ}
    uniform float t, dura; varying vec2 v; varying vec3 vN;
    void main(){
      float a=v.x*TAU; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 q=vec3(cos(a)*2.2,v.y*5.-t*10.,sin(a)*2.2); float n=capas(q), m=capas(q*vec3(2.1,1.4,2.1)+3.);
      float va=smoothstep(dura-.6,dura,t); if(m<va*1.05-.55*v.y*(1.-va)) discard;
      float x=n*.75+m*.35+.20*luz(N)-.22*v.y; vec3 c=x>.74?vec3(1.75,1.05,.24):x>.58?claro:x>.43?vivo:x>.32?hondo:vec3(.07,.004,.004); if(abs(x-.43)<.013) c=tinta;
      gl_FragColor=vec4(c,1.);
    }`, { ...base(p), alto: { value: alto }, ancho: { value: ancho }, dura: { value: dura }, sube: { value: sube } });
  const m = new T.Mesh(new T.PlaneGeometry(1, 1, 56, 90), mat); m.position.copy(en); pon(c, m, mat, dura, {});
}

/** Gotas pesadas en parábola. Se estiran al volar y se apagan en el suelo. */
export function gotas(c: Campo, en: T.Vector3, p: Tonos, { n = 40, abre = 1, sube = 3.6, tam = .09, dura = 1.1, atras }: { n?: number; abre?: number; sube?: number; tam?: number; dura?: number; atras?: T.Vector3 } = {}): void {
  const mat = macizo(/* glsl */ `${LUZ}
    uniform float t, abre, sube, tam, dura, piso; uniform vec3 empuje; varying vec3 vN; varying float vE;
    vec3 va(float s,vec3 z,float a){ return vec3(cos(a)*z.x*abre*s*2.2,sube*(.5+.7*z.y)*s-5.4*s*s,sin(a)*z.x*abre*s*2.2)+empuje*s; }
    void main(){
      float i=float(gl_InstanceID); vec3 z=dado3(vec3(i*1.7,i*.31+2.,.7)); float s=max(0.,t-.12*z.z), a=i*2.399; vec3 o=va(s,z,a), d=va(s+.02,z,a)-o; float v=length(d); d/=max(v,.0001);
      vec3 l=normalize(cross(d,vec3(.31,.9,.23))), e=cross(l,d); float r=tam*(.45+z.z)*smoothstep(0.,.05,s)*(1.-smoothstep(dura*.62,dura,t))*step(piso,o.y+.06), largo=1.+min(1.25,v*9.);
      vec3 q=position; q.xz*=1.-.55*smoothstep(.1,-1.,q.y); q=l*q.x+e*q.z+d*q.y*largo*(q.y<0.?1.35:.8); vN=normalize(l*normal.x+e*normal.z+d*normal.y/largo); vE=s/dura; gl_Position=projectionMatrix*modelViewMatrix*vec4(o+q*r,1.);
    }`, `${LUZ} varying vec3 vN; varying float vE; void main(){ float l=luz(normalize(vN)); gl_FragColor=vec4(plano(l+.12-.25*vE),1.); }`, { ...base(p), abre: { value: abre }, sube: { value: sube }, tam: { value: tam }, dura: { value: dura }, piso: { value: -en.y }, empuje: { value: atras ?? v3() } }, T.FrontSide);
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), mat, n); m.position.copy(en); pon(c, m, mat, dura, {});
}

/** La corona que levanta algo pesado al caer en un líquido. */
export function corona(c: Campo, pie: T.Vector3, p: Tonos, { radio = .85, alto = 1.1, dura = .75, picos = 9 } = {}): void {
  const mat = macizo(/* glsl */ `${LUZ}
    uniform float t, radio, alto, dura, picos; varying vec2 v; varying vec3 vN;
    vec3 forma(vec2 q){ float a=q.x*TAU, y=q.y, s=t/dura, b=1.-pow(1.-s,2.6); float h=alto*4.*b*(1.-b)*(.62+.38*cos(q.x*picos*TAU)*(.4+.6*dado(vec3(floor(q.x*picos+.5),3.,1.)))); float r=radio*(.30+.80*b)*(1.+.42*y*y*b)+.03*sin(a*7.+t*9.); return vec3(cos(a)*r,h*y,sin(a)*r); }
    void main(){ v=uv; vec3 a=forma(uv), b=forma(uv+vec2(.01,0.)), d=forma(uv+vec2(0.,.05)); vN=normalize(cross(d-a,b-a)); gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.); }`, /* glsl */ `${LUZ}
    uniform float t, dura, picos; varying vec2 v; varying vec3 vN;
    void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float n=capas(vec3(cos(v.x*TAU)*3.,v.y*3.-t*4.,sin(v.x*TAU)*3.)), va=smoothstep(.45,1.,t/dura); if(n<va*.9) discard; vec3 c=plano(luz(N)*.7+n*.5); if(v.y>.86) c=claro; if(v.y>.955||(va>0.&&n<va*.9+.03)) c=tinta; gl_FragColor=vec4(c,1.); }`,
    { ...base(p), radio: { value: radio }, alto: { value: alto }, dura: { value: dura }, picos: { value: picos } });
  const m = new T.Mesh(new T.PlaneGeometry(1, 1, 108, 8), mat); m.position.copy(pie).setY(.03); pon(c, m, mat, dura, {});
}

/** Una ola con espesor: lomo, cresta, labio que se enrosca y cara hueca. Viaja, rompe y se desploma. */
export function olaViva(c: Campo, de: T.Vector3, a: T.Vector3, p: Tonos, espuma: Tonos, { ancho = 3.4, alto = 2.3, llega = .4, dura = 1.2 } = {}): void {
  const eje = a.clone().sub(de).setY(0), FORMA = /* glsl */ `
    uniform float t, llega, dura, ancho, alto; uniform vec3 eje;
    vec2 punto(int i,float k){
      if(i<=0) return vec2(-1.55,0.); if(i==1) return vec2(-1.05,.10); if(i==2) return vec2(-.62,.42); if(i==3) return vec2(-.26,.80);
      if(i==4) return mix(vec2(-.02,.98),vec2(.16,1.02),k); if(i==5) return mix(vec2(.10,.98),vec2(.58,.93),k); if(i==6) return mix(vec2(.16,.90),vec2(.86,.62),k);
      if(i==7) return mix(vec2(.14,.74),vec2(.62,.70),k); if(i==8) return mix(vec2(.12,.52),vec2(.20,.62),k); if(i==9) return mix(vec2(.16,.26),vec2(.02,.30),k); return vec2(.34,0.);
    }
    vec2 perfil(float v,float k){ float x=v*10.; int i=int(floor(x)); float f=fract(x); vec2 a=punto(i-1,k), b=punto(i,k), d=punto(i+1,k), e=punto(i+2,k); return .5*((2.*b)+(d-a)*f+(2.*a-5.*b+4.*d-e)*f*f+(3.*b-a-3.*d+e)*f*f*f); }
    vec3 forma(vec2 q){
      float x=q.x*2.-1., s=t/llega, va=s<1.?s*(.45+.55*s):1.+.30*(1.-exp(-(s-1.)*2.2)), cae=smoothstep(llega*1.05,dura,t); vec3 d=normalize(eje), l=vec3(-d.z,0.,d.x);
      float orilla=pow(max(0.,1.-x*x),.80), n=capas(vec3(x*2.2,t*2.6,1.)), h=alto*smoothstep(0.,.75,s)*orilla*(.82+.36*n)*(1.-cae*.97), rompe=smoothstep(.35,1.05,s-.12*abs(x)+.18*(n-.5));
      vec2 w=perfil(clamp(q.y,0.,.9999),rompe); w.y+=.035*sin(q.y*31.+x*9.-t*13.)*step(.01,w.y)*smoothstep(1.,.6,q.y);
      vec3 o=eje*va*(1.-.10*x*x)+d*(w.x*(.55+.45*h/alto)*1.05*(1.+cae*.9)-.12*x*x)+l*x*ancho*.5*(.72+.28*min(1.,s)+.22*cae); o.y=max(0.,w.y*h)+.02; return o;
    }`;
  const mat = macizo(/* glsl */ `${LUZ}${FORMA} varying vec2 v; varying vec3 vN,vW; void main(){ v=uv; vec3 a=forma(uv), b=forma(uv+vec2(.012,0.)), d=forma(uv+vec2(0.,.012)); vN=normalize(cross(b-a,d-a)); vec4 w=modelMatrix*vec4(a,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */ `${LUZ}
    uniform float t, llega, dura; uniform vec3 espuma0,espuma1; varying vec2 v; varying vec3 vN,vW;
    void main(){
      float x=v.x*2.-1., cae=smoothstep(llega*1.05,dura,t), n=capas(vec3(x*3.4,v.y*7.-t*3.4,1.7)), m=capas(vec3(x*9.,v.y*15.-t*6.,4.)); if(n<cae*.95-.04) discard;
      vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float l=luz(N)*.74-.02+(n-.5)*.46; bool hueco=v.y>.66;
      vec3 c=plano(hueco?l-.20:l); float g=x*6.5*(1.+.35*v.y)+.9*n+.14*sin(v.y*11.-t*5.), hebra=abs(fract(g)-.5); if(hebra<.075&&m>.36) c=mod(floor(g),2.)<.5?hondo:claro;
      float cresta=.115+.09*(m-.5)*2.+.05*sin(x*17.+t*8.), d=cresta-abs(v.y-.55); if(d>0.) c=d<.018?tinta:m>.44||d>.07?espuma1:espuma0;
      if(v.y<.16&&m>.56) c=espuma0; if(cae>0.&&n<cae*.95) c=espuma1;
      gl_FragColor=vec4(c,1.);
    }`, { ...base(p), espuma0: { value: espuma[1] }, espuma1: { value: espuma[2] }, eje: { value: eje }, llega: { value: llega }, dura: { value: dura }, ancho: { value: ancho }, alto: { value: alto } });
  const m = new T.Mesh(new T.PlaneGeometry(1, 1, 72, 96), mat); m.position.copy(de).setY(0); pon(c, m, mat, dura, {});
}

// ---------- viento ----------
/** Un embudo que se mece. Son cintas anchas en espiral: por los huecos se ve a quien está adentro. */
export function embudo(c: Campo, sitio: (s: number) => T.Vector3, p: Tonos, { alto = 3.6, radio = 1.5, dura = 1.6, crece = (s: number) => suave(0, .35, s) } = {}): void {
  for (const [i, r] of [1, .62].entries()) {
    const mat = macizo(/* glsl */ `${LUZ}
      uniform float t, alto, radio, vive, capa; varying vec2 v; varying vec3 vN;
      vec3 forma(vec2 q){ float a=q.x*TAU, y=q.y, r=radio*(.17+.20*exp(-y*13.)+.74*pow(y,1.35))*(1.+.07*sin(a*3.+y*9.-t*9.)); vec2 e=vec2(sin(y*3.3-t*5.2),cos(y*2.6-t*4.4))*.26*y; return vec3(cos(a)*r+e.x,y*alto,sin(a)*r+e.y)*vec3(vive,mix(.35,1.,vive),vive); }
      void main(){ v=uv; vec3 a=forma(uv), b=forma(uv+vec2(.01,0.)), d=forma(uv+vec2(0.,.02)); vN=normalize(cross(d-a,b-a)); gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.); }`, /* glsl */ `${LUZ}
      uniform float t, vive, capa; varying vec2 v; varying vec3 vN;
      void main(){
        float g=v.x*(4.-capa)+v.y*(3.4+capa)-t*(1.9+.8*capa), s=fract(g), id=floor(g), n=capas(vec3(v.x*22.,v.y*5.+t,capa*3.)); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
        float lleno=(gl_FrontFacing?.46:.66)*smoothstep(1.02,.72,v.y+.10*n)*(.6+.4*smoothstep(0.,.08,v.y))*vive, d=lleno-s-.025*sin(v.x*57.+v.y*30.)-.06*(n-.5); if(d<0.||vive<.02||lleno<.13) discard;
        float w=d/max(lleno,.01); vec3 c=w>.74?claro:w>.36?vivo:hondo; if(luz(N)<.36&&w<.74) c=hondo; if(d<.022||s<.018) c=tinta; if(w>.30&&w<.62&&fract(s*16.+n)<.20) c=hondo;
        gl_FragColor=vec4(c,1.);
      }`, { ...base(p), alto: { value: alto * (1 - .06 * i) }, radio: { value: radio * r }, vive: { value: 0 }, capa: { value: i } });
    const m = new T.Mesh(new T.PlaneGeometry(1, 1, 90, 60), mat);
    pon(c, m, mat, dura, {}, (_, s) => { m.position.copy(sitio(s)).setY(.03); mat.uniforms.vive.value = crece(s) * suave(0, .32, dura - s); });
  }
}

// ---------- piedra ----------
/** Peñas de canto rodado: caras planas unidas por orillas redondas. `suaviza` alto las hace más blandas. */
const PENAS = new Map<string, T.BufferGeometry>();
export function pena(semilla: number, suaviza = .16): T.BufferGeometry {
  const clave = `${semilla}:${suaviza}`, hecha = PENAS.get(clave); if (hecha) return hecha;
  const azar = sembrar(semilla), caras = Array.from({ length: 13 }, (_, i) => { const y = 1 - 2 * (i + .5) / 13, a = i * 2.4 + azar(), r = Math.sqrt(1 - y * y); return { n: v3(Math.cos(a) * r, y, Math.sin(a) * r).normalize(), w: .72 + .26 * azar() }; });
  // Mínimo suave: donde dos caras se encuentran queda un canto redondo, no un filo.
  const radio = (q: T.Vector3) => { let s = 0; for (const { n, w } of caras) { const d = n.dot(q); if (d > .08) s += Math.exp(-(w / d) / suaviza); } return Math.min(1.15, -suaviza * Math.log(Math.max(s, 1e-9))); };
  const g = new T.IcosahedronGeometry(1, 10), P = g.getAttribute('position'), N = g.getAttribute('normal'), q = v3(), a = v3(), b = v3(), x = v3(), y = v3();
  for (let i = 0; i < P.count; i++) {
    q.fromBufferAttribute(P, i).normalize(); a.set(.31, .9, .23).cross(q).normalize(); b.copy(q).cross(a); const en = (d: T.Vector3) => { const w = q.clone().addScaledVector(d, .06).normalize(); return w.multiplyScalar(radio(w)); }, o = q.clone().multiplyScalar(radio(q));
    x.copy(en(a)).sub(o); y.copy(en(b)).sub(o); x.cross(y).normalize(); if (x.dot(q) < 0) x.negate(); P.setXYZ(i, o.x, o.y, o.z); N.setXYZ(i, x.x, x.y, x.z);
  }
  g.deleteAttribute('uv'); PENAS.set(clave, g); return g;
}
const PIEDRA = /* glsl */ `varying vec3 vN,vP,vW; flat varying float vS; void main(){ vS=float(gl_InstanceID); vP=position; vN=normalize(mat3(instanceMatrix)*normal); vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** Piedras con volumen. `mueve` coloca cada una; `brasa` enciende sus grietas, de 0 a 1. */
export function piedras(c: Campo, n: number, dura: number, p: Tonos, mueve: (o: T.Object3D, i: number, s: number) => void, { semilla = 7, suaviza = .16, brasa, forma, ...extra }: Extra & { semilla?: number; suaviza?: number; brasa?: (s: number) => number; forma?: T.BufferGeometry } = {}): void {
  const mat = macizo(PIEDRA, /* glsl */ `${LUZ}
    uniform float t, brasa; varying vec3 vN,vP,vW; flat varying float vS;
    void main(){
      vec3 N=normalize(vN); float n=capas(vP*3.1+vS*3.), l=luz(N)+(n-.5)*.16+.10*smoothstep(0.,.9,N.y); vec3 c=plano(l)+calienta(N,vW); vec2 j=placas(vP*1.45+vS*2.3);
      if(j.x<.030&&n>.44) c=mix(tinta,hondo,.35);
      if(brasa>.01&&j.x<.13*brasa+.02){ float x=j.x/(.13*brasa+.02); c=x<.34?vec3(1.5,.62,.07):x<.74?vec3(1.0,.11,.005):vec3(.22,.006,.002); }
      gl_FragColor=vec4(c,1.);
    }`, { ...base(p), brasa: { value: 0 } }, T.FrontSide);
  const m = new T.InstancedMesh((forma ?? pena(semilla, suaviza)).clone(), mat, n), o = new T.Object3D(); m.castShadow = true;
  pon(c, m, mat, dura, extra, (_, s) => { mat.uniforms.brasa.value = brasa?.(s) ?? 0; for (let i = 0; i < n; i++) { o.scale.setScalar(1); o.rotation.set(0, 0, 0); mueve(o, i, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; });
}

/** Un prisma de seis lados con el canto redondo, con las puntas hacia ±z como las casillas. La cara de arriba queda en y = 0. */
export function prisma(radio: number, hondo: number, canto = .06): T.BufferGeometry {
  const s = new T.Shape(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + TAU / 12, r = radio - canto; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new T.ExtrudeGeometry(s, { depth: hondo - canto * 2, bevelEnabled: true, bevelThickness: canto, bevelSize: canto, bevelSegments: 3, curveSegments: 1 }); return g.rotateX(Math.PI / 2).translate(0, -canto, 0);
}
/** Columnas de basalto que salen alrededor de un punto, como la boca de un volcán. Enfrente van bajas, para que se vea al héroe. */
export function brocal(c: Campo, pie: T.Vector3, dura: number, { alto = 1.25, radio = .92, foco, lumbre, brasa }: Extra & { alto?: number; radio?: number; brasa?: (s: number) => number } = {}): void {
  const azar = sembrar(17), mira = c.camara.position.clone().sub(pie).setY(0).normalize(), d = Array.from({ length: 34 }, (_, i) => {
    const fila = i % 2, a = (i + azar() * .5) / 34 * TAU, r = radio * (fila ? 1.17 : .97) + .05 * azar(), cerca = Math.cos(a) * mira.x + Math.sin(a) * mira.z; return { a, x: Math.cos(a) * r, z: Math.sin(a) * r, h: alto * (.55 + .45 * azar()) * (fila ? .62 : 1) * (1 - .83 * suave(-.25, .55, cerca)), t: azar() * .10, w: .85 + .4 * azar() };
  });
  piedras(c, d.length, dura, TONOS.basalto, (o, i, s) => {
    const q = d[i], u = s - q.t, sale = u < 0 ? 0 : 1 - Math.exp(-u * 15) * Math.cos(u * 21), baja = suave(.55, 0, dura - s); o.position.set(pie.x + q.x, -.02 + q.h * sale * (1 - baja) - .16 * baja, pie.z + q.z); o.rotation.set(Math.sin(q.a) * .22, q.a, -Math.cos(q.a) * .22); o.scale.set(q.w, 1, q.w);
  }, { forma: prisma(.155, 1.7, .03), foco, lumbre, brasa });
}

/** Trozos de suelo que se levantan. En Bulto son terrones de tierra; con `piso`, el empedrado de verdad del patio. */
export function terrones(c: Campo, celdas: T.Vector3[], dura: number, mueve: (o: T.Object3D, i: number, s: number) => void, { piso, p = piso ? TONOS.suelo : TONOS.tierra, foco, lumbre, hondo = 1.1, radio = RADIO * .97 }: Extra & { p?: Tonos; piso?: T.MeshStandardMaterial; hondo?: number; radio?: number } = {}): void {
  const g = prisma(radio, hondo, .07), o = new T.Object3D(), n = celdas.length;
  const mat = macizo(PIEDRA, /* glsl */ `${LUZ}
    uniform float piso; varying vec3 vN,vP,vW; flat varying float vS;
    void main(){
      vec3 N=normalize(vN); float n=capas(vP*2.6+vS*5.), y=-vP.y, l=luz(N)+(n-.5)*.22; if(piso>.5&&y<.045) discard; vec3 c=plano(l*.92)+calienta(N,vW);
      // Estratos ondulados con cantos rodados metidos en la tierra.
      float e=y*3.4+.35*n+.10*sin(vP.x*4.+vP.z*5.), f=fract(e); if(y>.10||piso>.5){ if(f<.055) c=tinta; else if(mod(floor(e),2.)<.5) c*=.62; vec2 j=placas(vP*vec3(2.6,3.4,2.6)+vS); if(j.y>.66){ if(j.x>.20) c=plano(l+.18)*1.15+calienta(N,vW); else if(j.x>.14) c=tinta; } }
      else { vec2 j=placas(vec3(vP.x*1.5+vS*3.,.5,vP.z*1.5)); c=plano(l*.70+.32*j.y)+calienta(N,vW)*.5; if(j.x<.05) c=tinta; }
      gl_FragColor=vec4(c,1.);
    }`, { ...base(p), piso: { value: Number(!!piso) } }, T.FrontSide);
  const m = new T.InstancedMesh(g, mat, n), grupo = new T.Group(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
  // La tapa lleva el mismo empedrado, con las mismas piedras que había en ese lugar.
  const tapas = piso ? celdas.map((q) => {
    const t = g.clone(), P = t.getAttribute('position'), uv = new Float32Array(P.count * 2), col = new Float32Array(P.count * 3), tono = new T.Color('#8a92ab'); for (let i = 0; i < P.count; i++) { uv[i * 2] = (q.x + P.getX(i)) / 3.4; uv[i * 2 + 1] = (q.z + P.getZ(i)) / 3.4; tono.toArray(col, i * 3); }
    t.setAttribute('uv', new T.BufferAttribute(uv, 2)); t.setAttribute('color', new T.BufferAttribute(col, 3)); const mt = piso.clone(); mt.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto=-position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <map_fragment>', 'if(vAlto>.05) discard;\n#include <map_fragment>'); }; mt.customProgramCacheKey = () => 'tapa';
    const w = new T.Mesh(t, mt); w.castShadow = false; w.receiveShadow = true; w.frustumCulled = false; w.matrixAutoUpdate = false; grupo.add(w); return w;
  }) : [];
  c.efectos.agregar(grupo, dura, (_, s) => {
    mat.uniforms.t.value = s; if (foco) mat.uniforms.foco.value.copy(foco()); mat.uniforms.lumbre.value = lumbre?.(s) ?? 0;
    for (let i = 0; i < n; i++) { o.position.copy(celdas[i]); o.rotation.set(0, 0, 0); o.scale.setScalar(1); mueve(o, i, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tapas[i]) { tapas[i].matrix.copy(o.matrix); tapas[i].matrixWorldNeedsUpdate = true; } } m.instanceMatrix.needsUpdate = true;
  });
}

// ---------- lo que queda en el suelo ----------
/** Grietas encendidas en el empedrado: crecen desde `pie` hasta cada casilla de `hacia` y se enfrían a trozos. */
export function venas(c: Campo, pie: T.Vector3, hacia: T.Vector3[], llega: number, dura: number, radio = 1.2): void {
  const lejos = Math.max(radio, ...hacia.map((q) => q.distanceTo(pie))) + .9, van = hacia.slice(0, 6).map((q) => new T.Vector2(q.x - pie.x, q.z - pie.z)); while (van.length < 6) van.push(new T.Vector2());
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */ `
    uniform float t, llega, dura, radio; uniform vec2 van[6]; varying vec2 v;
    void main(){
      float r=length(v), n=capas(vec3(v*1.7,2.)), va=clamp(t/llega,0.,1.), hay=radio*min(1.,t*5.)-r;
      for(int i=0;i<6;i++){ float L=length(van[i]); if(L<.01) continue; vec2 d=van[i]/L; float x=dot(v,d), y=abs(d.x*v.y-d.y*v.x+.16*sin(x*5.+float(i)*2.)); hay=max(hay,min(.30-y*.9,min(x+.1,L*va-x+.2))); hay=max(hay,.62*smoothstep(.85,1.,va)-length(v-van[i])); }
      vec2 j=placas(vec3(v*2.3,.5)); float frio=smoothstep(.45,1.,t/dura+.25*(n-.5)), w=(.14*smoothstep(0.,.35,hay)+.03)*(1.-.85*frio)-j.x; if(hay<0.||w<-.022*step(frio,.96)) discard; if(frio>.97) discard;
      float x=w/.16-frio*.7; vec3 c=w<0.?tinta:x>.46?vec3(1.5,.68,.09):x>.16?vec3(1.02,.12,.005):x>-.2?vec3(.26,.007,.002):vec3(.05,.01,.012); gl_FragColor=vec4(c,1.);
    }`, { llega: { value: llega }, dura: { value: dura }, radio: { value: radio }, van: { value: van } });
  const m = new T.Mesh(new T.PlaneGeometry(lejos * 2, lejos * 2).rotateX(-Math.PI / 2), mat); m.position.copy(pie).setY(.034); m.renderOrder = 1; m.frustumCulled = false; c.efectos.agregar(m, dura, (_, s) => { mat.uniforms.t.value = s; });
}
/** Un aro de presión sobre el suelo: tinta por fuera y luz por dentro. */
export function golpeDeAire(c: Campo, pie: T.Vector3, p: Tonos, radio: number, dura = .5): void {
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */ `
    uniform float t, dura; uniform vec3 vivo,claro; varying vec2 v; void main(){ float k=t/dura, a=atan(v.y,v.x), n=capas(vec3(cos(a)*3.,sin(a)*3.,k*2.)), R=1.-pow(1.-k,3.), w=.17*(1.-k)*(.4+1.2*n), d=min(R-length(v),length(v)-R+w); if(d<0.) discard; vec3 c=d<.012?tinta:length(v)>R-w*.45?claro:vivo; gl_FragColor=vec4(c,1.); }`, { ...colores(p), dura: { value: dura } });
  const m = new T.Mesh(new T.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), mat); m.position.copy(pie).setY(.05); m.scale.setScalar(radio); m.renderOrder = 1; m.frustumCulled = false; c.efectos.agregar(m, dura, (_, s) => { mat.uniforms.t.value = s; });
}
