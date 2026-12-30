import * as THREE from 'three';
import type { Campo } from '../campo.ts';

import { limitar, sembrar, suave } from '../ruido.ts';
import { grabar } from '../sellos.ts';
import { TAU, macizo, v3 } from './base.ts';
import { BURIL, paso, tintes, type Tinte } from './grabado.ts';
import type { Insignia } from './pool.ts';

/** Piezas de bulto de Estampa: piedras, púas, lingotes y eslabones tallados, y las medallas que dicen el estado de alguien. */
export type Molde = 'roca' | 'punta' | 'lingote' | 'eslabon' | 'crisol';

/** Las caras de una piedra: hacia dónde miran y a qué distancia del centro están. */
const PLANOS = (() => { const azar = sembrar(23); return Array.from({ length: 11 }, (_, i) => { const y = 1 - 2 * (i + .5) / 11, a = i * 2.4 + azar() * .9, r = Math.sqrt(1 - y * y), n = v3(Math.cos(a) * r, y + (azar() - .5) * .3, Math.sin(a) * r).normalize(); return new THREE.Vector4(n.x, n.y, n.z, .66 + .24 * azar()); }); })();

function molde(m: Molde): THREE.BufferGeometry {
  if (m === 'crisol') {
    const perfil = [[0, 0], [.26, .02], [.42, .16], [.50, .40], [.48, .62], [.60, .66], [.60, .78], [.44, .78], [.40, .60], [0, .50]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(perfil, 18).toNonIndexed();
  }
  if (m === 'eslabon') return new THREE.TorusGeometry(.5, .17, 6, 12).scale(1, .66, 1).toNonIndexed();
  if (m === 'lingote') {
    const g = new THREE.BoxGeometry(1, .42, .56).toNonIndexed(), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * .78, p.getY(i), p.getZ(i) * .62);
    return g;
  }
  if (m === 'punta') return new THREE.OctahedronGeometry(1, 0).scale(.19, 1, .14).translate(0, .3, 0); // el pie queda en y = -.7 y la punta en 1.3
  // Una piedra labrada a cincel: una esfera recortada por once planos.
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.getAttribute('position'), q = v3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const r = Math.min(1.3, ...PLANOS.map((n) => { const k = n.x * q.x + n.y * q.y + n.z * q.z; return k > .05 ? n.w / k : 9; })); p.setXYZ(i, q.x * r, q.y * r, q.z * r); }
  return g;
}

/** Varias tallas iguales en una sola malla. `mueve` coloca cada una en el segundo `s`; con escala 0 no se ve. `brasa` enciende sus grietas. */
export function tallas({ efectos: e }: Campo, forma: Molde, n: number, tinte: Tinte, dura: number, mueve: (o: THREE.Object3D, i: number, s: number) => void, { brasa = 0, nucleo = 'fuego', fundible = false }: { brasa?: number; nucleo?: Tinte; fundible?: boolean } = {}): Record<string, THREE.IUniform> {
  const g = molde(forma), pos = g.getAttribute('position'), liso = new Float32Array(pos.count * 3), q = v3(); g.computeVertexNormals();
  for (let i = 0; i < pos.count; i++) { q.fromBufferAttribute(pos, i); if (forma === 'punta') q.setY(0); q.normalize().toArray(liso, i * 3); }
  g.setAttribute('liso', new THREE.BufferAttribute(liso, 3)); g.setAttribute('canto', new THREE.BufferAttribute(new Float32Array(pos.count * 3).map((_, i) => Number(Math.floor(i / 3) % 3 === i % 3)), 3));
  const mat = macizo(/* glsl */ `attribute vec3 liso, canto; varying vec3 v, vN, vC, vL; varying float vF; flat varying float vS; varying mat3 vM;
    void main(){ v=position; vL=normal; vC=canto; vS=float(gl_InstanceID); mat3 m=mat3(modelMatrix)*mat3(instanceMatrix); vN=normalize(m*normal); vM=m; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 r=mat3(viewMatrix)*m*liso; vF=dot(r,r)<.0000001?1.:abs(dot(normalize(r),normalize(p.xyz))); gl_Position=projectionMatrix*p; }`, `${BURIL}${/* glsl */ `
    uniform float t, brasa, corte, junta, arista, labrada, cuenco; uniform vec4 planos[11]; uniform vec3 nucleo, ascua; varying vec3 v, vN, vC, vL; varying float vF; flat varying float vS; varying mat3 vM;
    void main(){
      // Cada cara lleva un solo tono y los cantos van a tinta. Encendida, los cantos son las grietas.
      vec3 n=normalize(vN); float e=min(vC.x,min(vC.y,vC.z)), id=dado(floor(n*9.+.5)+vS);
      if(labrada>.5){ float d1=9., d2=9.; int k=0; for(int i=0;i<11;i++){ float d=planos[i].w-dot(planos[i].xyz,v); if(d<d1){ d2=d1; d1=d; k=i; } else if(d<d2) d2=d; } e=d2-d1; n=normalize(vM*planos[k].xyz); id=dado(vec3(float(k),vS,2.)); }
      float luz=.32+.10*step(.05,brasa)+.40*dot(n,normalize(vec3(.5,.62,.6)))+.14*(id-.5)-.17*seco*labrada*step(brasa,.05), ancho=.040+.075*brasa*(.8+.2*sin(t*6.+vS*2.)); vec3 c=graba(clamp(luz,0.,1.),dot(v,vec3(5.,8.,3.))*junta);
      if(arista>0.){ c=mix(tinta,c,filo(ancho+.05*step(.05,brasa),e)); if(brasa>.05){ c=mix(ascua,c,filo(ancho,e)); c=mix(nucleo,c,filo(ancho*.45,e)); } }
      else if(cuenco>.5){ // el crisol: por dentro arde, por fuera es hierro con dos aros
        bool dentro=v.y>.45&&dot(vL.xz,v.xz)<.02&&length(v.xz)<.46; float y=v.y;
        if(dentro) c=brasa>.05?mix(nucleo,ascua,filo(.5,abs(fract(length(v.xz)*7.-t*1.5)-.5)*2.)):hondo;
        else { if(y>.64) c=mix(papel,vivo,filo(.70,y)); if(brasa>.05&&abs(y-.34)<.035) c=ascua; float l=min(min(abs(y-.64),abs(y-.29)),abs(y-.39)); c=mix(tinta,c,filo(.014,l)); }
      }
      else if(brasa>.05){ vec2 j=placas(v*junta*2.+vS*3.1); c=mix(tinta,c,filo(.13*brasa+.05,j.x)); c=mix(ascua,c,filo(.13*brasa,j.x)); c=mix(nucleo,c,filo(.06*brasa,j.x)); }
      ${fundible ? /* glsl */ `
      // Las vetas nacen en las aristas de la piedra. La costra se abre desde dentro
      // y a partir del contacto el magma alcanza también el centro de cada placa.
      float grano=bruma(v*8.+vS), veta=placas(v*1.9+grano*.18).x;
      float juntaCaliente=min(veta,e*.65)+.055*(grano-.45);
      float calor=.62*brasa+.12*grano-4.5*juntaCaliente;
      vec3 basalto=graba(clamp(luz+.16*(grano-.5),0.,1.),dot(v,vec3(6.,11.,4.)));
      c=mix(basalto,lava(calor),smoothstep(.04,.16,calor));
      ` : ''}
      c=mix(tinta,c,filo(corte,vF)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte, e.corteDeTinta), brasa: { value: brasa }, nucleo: { value: tintes(nucleo).papel.value }, ascua: { value: tintes(nucleo).vivo.value }, labrada: { value: Number(forma === 'roca') }, cuenco: { value: Number(forma === 'crisol') }, planos: { value: PLANOS }, arista: { value: forma === 'roca' || forma === 'punta' ? 1 : 0 }, corte: { value: { roca: .16, punta: .06, lingote: 0, eslabon: 0, crisol: .1 }[forma] }, junta: { value: { roca: 1, punta: .8, lingote: 1, eslabon: 1.6, crisol: 1.3 }[forma] } });
  const m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(); m.frustumCulled = false; o.rotation.order = 'YXZ';
  e.agregar(m, dura, (_, s) => {
    mat.uniforms.t.value = paso(s);
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); mueve(o, i, s); if (o.scale.x < .001) o.scale.setScalar(.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.instanceMatrix.needsUpdate = true;
  });
  return mat.uniforms;
}
/** Tiempo a saltos de 1/24: lo que vuela se sigue con la vista y no deja de verse dibujado. */
export const vuelo = (s: number) => Math.floor(s * 24) / 24;

/** Un puñado de piedras que cae en una casilla, bota y se queda hasta el final. */
export function derrumbe(c: Campo, pie: THREE.Vector3, n: number, tam: number, tinte: Tinte, dura: number, { alto = 4.2, semilla = 1, desde = v3(), abre = .74, brasa = 0, nucleo = 'fuego' as Tinte } = {}): void {
  const azar = sembrar(semilla), piedras = Array.from({ length: n }, (_, i) => { const a = (i + azar() * .7) / n * TAU, r = abre * (.45 + .6 * azar()); return { x: Math.cos(a) * r, z: Math.sin(a) * r, t: azar() * .30, k: tam * (.62 + .7 * azar()), g: azar() * 6, v: 5 + 6 * azar() }; });
  tallas(c, 'roca', n, tinte, dura, (o, i, s) => {
    const p = piedras[i], q = vuelo(s) - p.t, cae = .30, k = limitar(q / cae), tras = Math.max(0, q - cae), bota = tras < .26 ? .42 * Math.sin(Math.PI * tras / .26) : tras < .40 ? .12 * Math.sin(Math.PI * (tras - .26) / .14) : 0, rueda = Math.min(tras, .42), hunde = suave(0, .32, dura - s - p.t * .5);
    o.position.set(pie.x + p.x * (.55 + 1.05 * rueda) + desde.x * (1 - k), p.k * .55 + alto * (1 - k * k) + bota - (1 - hunde) * p.k * 1.8, pie.z + p.z * (.55 + 1.05 * rueda) + desde.z * (1 - k));
    o.rotation.set(p.g + p.v * (k * cae + rueda), p.g * 2, p.g * .7 + p.v * .6 * rueda); o.scale.setScalar(q < 0 ? 0 : p.k);
  }, { brasa, nucleo });
}

const INSIGNIAS: Record<Insignia, [number, Tinte]> = { herido: [0, 'fuego'], inmovil: [1, 'tierra'], desventaja: [2, 'hollin'], sincura: [3, 'obsidiana'], represalia: [4, 'fuego'] };
/** Medalla grabada junto a alguien: un dibujo por estado, siempre a la derecha de quien mira. */
export function medalla(c: Campo, sigue: () => THREE.Vector3, cual: Insignia, dura: number, puesto = 0): void {
  const [glifo, tinte] = INSIGNIAS[cual], mat = macizo('varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, glifo; varying vec2 v;
    float eslabon(vec2 p){ return .075-abs(length(p*vec2(1.,1.45))-.25); }
    void main(){
      float r=length(v), a=atan(v.y,v.x), orla=seco>.5?.93/max(.0001,max(abs(v.x)*.966+abs(v.y)*.26,abs(v.y)*.966+abs(v.x)*.26))*r:.90+.05*cos(a*14.); if(r>orla) discard; vec3 c=hondo; float d=-1., tacha=-1.;
      if(glifo<.5){ vec2 q=v+vec2(0.,.16); d=q.y<0.?.33-length(q):.33*pow(max(0.,1.-q.y/.74),.72)-abs(q.x); if(q.y>.74) d=-1.; }
      else if(glifo<1.5) d=max(eslabon(v-vec2(.21,.04)),eslabon(v+vec2(.21,.04)));
      else if(glifo<2.5){ d=.64-max(length(v-vec2(0.,.40)),length(v+vec2(0.,.40))); d=min(d,abs(length(v)-.10)-.045); tacha=.085-abs(v.x*.70+v.y*.72); }
      else if(glifo<3.5){ d=max(min(.17-abs(v.x),.50-abs(v.y)),min(.17-abs(v.y),.50-abs(v.x))); tacha=.085-abs(v.x*.72+v.y*.70); }
      else { float q=a/TAU*8.+.5, f=abs(fract(q)-.5)*2.; d=.20+.34*(1.-f)-r; d=min(d,r-.11); }
      c=mix(c,papel,filo(0.,d)); if(d<0.&&d>-.045) c=tinta; if(tacha>-.05&&r<.62) c=tacha>0.?vec3(.78,.05,.02):tinta; 
      c=mix(c,tinta,filo(.66,r)); c=mix(c,papel,filo(.695,r)); c=mix(c,tinta,filo(orla-.075,r)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte, c.efectos.corteDeTinta), glifo: { value: glifo } });
  if (tinte === 'hollin') mat.uniforms.papel.value = new THREE.Color('#e6dccb');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), lado = v3(); m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => {
    const p = paso(s), k = suave(0, .16, p) * suave(0, .2, dura - p), brinca = 1 + .55 * Math.exp(-p * 9) * Math.cos(p * 16);
    lado.set(1, 0, 0).applyQuaternion(c.camara.quaternion); m.position.copy(sigue()).addScaledVector(lado, .98); m.position.y += 1.80 - .62 * puesto; m.position.addScaledVector(lado.copy(c.camara.position).sub(m.position).normalize(), .7); m.quaternion.copy(c.camara.quaternion); m.scale.setScalar(.30 * k * brinca + .0001);
  });
}

/** Rodela de madera delante de un enemigo: su Escudo. `pasa` abre el agujero por donde entra lo que lo ignora, de 0 a 1. */
export function rodela(c: Campo, sigue: () => THREE.Vector3, hacia: THREE.Vector3, dura: number): { pasa: number; golpea(): void } {
  const va = { pasa: 0, golpe: 9, golpea() { va.golpe = 0; } }, mat = macizo('varying vec2 v; void main(){ v=position.xy; vec3 p=position; p.z-=.22*dot(p.xy,p.xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, pasa; uniform vec3 fuego, claro; varying vec2 v;
    void main(){
      float r=length(v), a=atan(v.y,v.x), hueco=pasa*(.60+.05*sin(a*7.)+.04*sin(a*11.+2.)); if(r>.98||r<hueco) discard;
      vec3 c=graba(.50+.22*dot(v,vec2(-.5,.7)),v.x*15.); c=mix(tinta,c,filo(.05,abs(fract(v.x*2.6)-.5)*2.*.5));
      c=mix(c,papel,filo(.76,r)); c=mix(c,tinta,1.-filo(.012,abs(r-.77))); if(r>.80&&r<.92&&fract(a/TAU*12.)<.18) c=tinta;
      if(r<.27){ c=graba(.62+.5*dot(v,vec2(-.8,1.4)),v.y*14.); if(r>.235) c=tinta; }
      if(pasa>.02){ float b=r-hueco; if(b<.16) c=b<.05?claro:b<.11?fuego:tinta; }
      c=mix(c,tinta,filo(.93,r)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes('tierra', c.efectos.corteDeTinta), pasa: { value: 0 }, fuego: { value: tintes('fuego').vivo.value }, claro: { value: tintes('fuego').papel.value } });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 36), mat), d = v3(); m.frustumCulled = false; let abre = 0, antes = 0;
  c.efectos.agregar(m, dura, (_, s) => {
    const p = paso(s), dt = s - antes; antes = s; va.golpe += dt; abre += (va.pasa - abre) * (1 - Math.exp(-dt * 22)); d.copy(hacia).sub(sigue()).setY(0).normalize();
    m.position.copy(sigue()).addScaledVector(d, .60 - .16 * Math.exp(-va.golpe * 9) * Math.cos(va.golpe * 22)); m.position.y = .92; m.rotation.y = Math.atan2(d.x, d.z); m.scale.setScalar(.56 * suave(0, .18, p) * suave(0, .2, dura - p) + .0001); mat.uniforms.t.value = p; mat.uniforms.pasa.value = abre;
  });
  return va;
}

/** El chorro que cae del crisol, con escamas que bajan. */
export function chorro(c: Campo, de: () => THREE.Vector3, abajo: number, tinte: Tinte, dura: number, ancho: number): void {
  const mat = macizo('varying vec2 v; void main(){ v=vec2(position.x*2.,position.y+.5); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, baja, corta, alto; varying vec2 v;
    void main(){
      float y=1.-v.y; if(y>baja||y<corta) discard; float w=.62+.30*y*y+.10*sin(y*11.-t*15.)+.38*smoothstep(.09,.0,baja-y)*step(baja,.99), x=abs(v.x)/w; if(x>1.) discard;
      vec2 q=vec2(v.x*1.6,y*alto*2.6-t*5.2); float m=9.; for(int i=2;i>=-1;i--){ float f=floor(q.y*2.)+float(i); vec2 o=vec2(floor(q.x-mod(f,2.)*.5+.5)+mod(f,2.)*.5,f*.5); float k=length(q-o); if(k<.56) m=k; }
      float an=m/.56; vec3 c=papel; c=mix(c,vivo,filo(.42,an)); c=mix(c,tinta,filo(.86,an)); c=mix(c,vivo,filo(.62,x)); c=mix(c,hondo,filo(.78,x)); c=mix(c,tinta,filo(.90,x));
      if(seco>.5){ float onda=fract(y*alto*1.25-t*3.1+.55*x), k=abs(onda-.5); c=papel*1.2; c=mix(c,vivo*1.15,filo(.44+.18*k,x)); c=mix(c,hondo,filo(.74+.10*k,x)); c=mix(c,tinta,(1.-filo(.055,k))*filo(.16,x)); c=mix(c,tinta,filo(.90,x)); } // cuñas que bajan, sin escamas
      gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte, c.efectos.corteDeTinta), baja: { value: 0 }, corta: { value: 0 }, alto: { value: 1 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => { const p = de(), alto = p.y - abajo, q = vuelo(s); m.position.copy(p).setY(abajo + alto / 2); m.rotation.y = Math.atan2(c.camara.position.x - p.x, c.camara.position.z - p.z); m.scale.set(ancho, alto, 1); const u = mat.uniforms; u.t.value = paso(s); u.alto.value = alto; u.baja.value = limitar(q / .16); u.corta.value = suave(dura - .22, dura, q); });
}

/** Una carta del mazo, por el dorso: papel, marco y el emblema del Baluarte. */
export function naipe(c: Campo, dura: number, mueve: (m: THREE.Object3D, s: number) => void): void {
  const mat = macizo('varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t; uniform sampler2D firma; varying vec2 v;
    void main(){
      vec2 p=v*2., b=vec2(.70,1.)-abs(p); float d=min(b.x,b.y); vec3 c=papel;
      if(d>.10){ float r=length(p), a=atan(p.y,p.x); c=mix(tinta,hondo,trama(a/TAU*28.,.30)); if(r<.52){ c=papel; if(r>.47) c=tinta; float s=texture2D(firma,vec2(gl_FrontFacing?p.x:-p.x,p.y)*.98+.5).a*step(max(abs(p.x),abs(p.y)),.5); c=mix(c,vivo,s); } }
      if(abs(d-.10)<.016||d<.022) c=tinta; gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes('fuego', c.efectos.corteDeTinta), firma: { value: grabar('baluarte') } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.70, 1), mat); m.frustumCulled = false; c.efectos.agregar(m, dura, (_, s) => { mat.uniforms.t.value = paso(s); mueve(m, vuelo(s)); });
}

/** La columna del volcán: sube detrás de él, con lenguas a los lados y ondas que trepan. */
export function columna(c: Campo, pie: THREE.Vector3, tinte: Tinte, dura: number, alto: number, ancho: number, atras = .9): void {
  const mat = macizo('varying vec2 v; void main(){ v=vec2(position.x*2.,position.y); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, sube; varying vec2 v;
    void main(){
      float y=v.y/max(.02,sube); if(y>1.) discard; float x=abs(v.x), filoL=abs(fract(y*3.2-t*2.4+step(0.,v.x)*.5)-.5)*2.;
      float w=.50-.16*y+.16*pow(filoL,2.)*(1.-.4*y)+.05*sin(y*17.-t*21.), pica=1.-smoothstep(.80,1.,y+.16*abs(sin(v.x*9.+t*7.))); w*=mix(.0,1.,pica)*(1.+.55*smoothstep(.20,0.,y)); float d=w-x; if(d<0.) discard;
      float n=x/w, onda=fract(y*7.5-t*3.4+.9*n); vec3 c=mix(papel,vivo,filo(.36+.16*abs(onda-.5),n)); c=mix(c,hondo,filo(.70+.10*abs(onda-.5),n)); c=mix(c,tinta,(1.-filo(.07,abs(onda-.5)))*filo(.05,n)); c=mix(c,tinta,1.-filo(.030,d)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte, c.efectos.corteDeTinta), sube: { value: 0 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mat), d = v3(); m.frustumCulled = false; m.scale.set(ancho, alto, 1);
  c.efectos.agregar(m, dura, (_, s) => { const p = paso(s); d.copy(c.camara.position).sub(pie).setY(0).normalize(); m.position.copy(pie).addScaledVector(d, -atras); m.rotation.y = Math.atan2(d.x, d.z); mat.uniforms.t.value = p; mat.uniforms.sube.value = suave(0, .22, p + .04) * suave(0, .34, dura - p); m.visible = mat.uniforms.sube.value > .02; });
}

/** Cadena de eslabones de piedra que se cierra alrededor de un enemigo y lo sujeta. */
export function cadena(c: Campo, sigue: () => THREE.Vector3, tinte: Tinte, dura: number, brasa = 0): void {
  const N = 14, eje = v3();
  for (const [k, alto, ladeo] of [[0, .62, .34], [1, 1.08, -.30]]) tallas(c, 'eslabon', N, tinte, dura, (o, i, s) => {
    const p = paso(s), cierra = suave(0, .24, p), aprieta = .05 * Math.exp(-Math.max(0, p - .24) * 8) * Math.cos(p * 30), a = i / N * TAU + (1 - cierra) * 2.4 * (k ? -1 : 1), r = .46 + (k ? -.06 : 0) + 1.0 * (1 - cierra) + aprieta, en = sigue();
    o.position.set(en.x + Math.cos(a) * r, alto + ladeo * Math.sin(a + .7) * .55 - (1 - suave(0, .3, dura - s)) * 1.1, en.z + Math.sin(a) * r); eje.set(-Math.sin(a), ladeo * Math.cos(a + .7) * .5, Math.cos(a)).normalize();
    o.quaternion.setFromUnitVectors(v3(1, 0, 0), eje); o.rotateX(i % 2 ? Math.PI / 2 : 0); o.scale.setScalar(.20 * suave(0, .1, p + .04));
  }, { brasa, nucleo: tinte });
}


/** Añicos: una talla se rompe y sus pedazos salen en todas direcciones. */
export function anicos(c: Campo, en: THREE.Vector3, forma: Molde, n: number, tam: number, tinte: Tinte, fuerza = 2.4, dura = .7, brasa = 0): void {
  const azar = sembrar(Math.round(en.x * 7 + en.z * 13 + n) + 40), d = Array.from({ length: n }, (_, i) => { const a = (i + azar() * .8) / n * TAU; return { v: v3(Math.cos(a) * (.5 + .6 * azar()), .7 + 1.1 * azar(), Math.sin(a) * (.5 + .6 * azar())).multiplyScalar(fuerza), k: tam * (.5 + .8 * azar()), g: azar() * 6 }; });
  tallas(c, forma, n, tinte, dura, (o, i, s) => { const q = vuelo(s), p = d[i]; o.position.copy(en).addScaledVector(p.v, q); o.position.y = Math.max(p.k * .4, o.position.y - 4.9 * q * q); o.rotation.set(p.g + q * 9, p.g * 2 + q * 5, p.g); o.scale.setScalar(p.k * suave(0, .25, dura - s)); }, { brasa });
}

/** Púas que salen del suelo y se cruzan en el cuerpo de alguien. Siguen ahí hasta que se rompen. */
export function pinchos(c: Campo, sigue: () => THREE.Vector3, dura: number): { rompe(): void } {
  const N = 7, azar = sembrar(17), arriba = v3(0, 1, 0), d = Array.from({ length: N }, (_, i) => { const a = (i + .4 * azar()) / N * TAU, r = .84 + .16 * azar(), pie = v3(Math.cos(a) * r, 0, Math.sin(a) * r); return { pie, eje: v3(0, .80 + .45 * azar(), 0).sub(pie).normalize(), k: 1.08 + .19 * (i % 3), t: i * .018, giro: azar() * 6 }; }); let roto = Infinity, ahora = 0;
  tallas(c, 'punta', N, 'obsidiana', dura, (o, i, s) => {
    ahora = s; const p = d[i], q = vuelo(s) - p.t, sale = limitar(q / .10) + .10 * Math.exp(-Math.max(0, q - .1) * 9) * Math.cos(q * 40) * Number(q > .1), u = Math.max(0, vuelo(s) - roto);
    o.quaternion.setFromUnitVectors(arriba, p.eje); o.rotateY(p.giro); o.position.copy(sigue()).add(p.pie).addScaledVector(p.eje, p.k * (.45 * sale - 1.6 * (1 - Math.min(1, sale))));
    if (u) { o.position.addScaledVector(p.pie, u * 3.4); o.position.y += 2.4 * u - 6 * u * u; o.rotateX(u * 7); }
    o.scale.setScalar(q < 0 ? 0 : p.k * (1 - suave(.2, .5, u)) * suave(0, .2, dura - s));
  });
  return { rompe() { roto = ahora; } };
}

/** Las tres piezas de una persistente: giran, arden a los pies o flotan. `usa` gasta una; si es un golpe, vuela hacia `a`. */
export function testigos(c: Campo, cual: 'alud' | 'brasas' | 'roca', dura: number) {
  const { yo } = c, usado = [Infinity, Infinity, Infinity], meta: (THREE.Vector3 | undefined)[] = [], aqui = [v3(), v3(), v3()]; let ahora = 0, vive = 1;
  const lado = () => v3(1, 0, 0).applyQuaternion(c.camara.quaternion).setY(0).normalize(), nace = (s: number, i: number) => suave(i * .10, .26 + i * .10, s) * suave(0, .25, dura - s) * vive;
  if (cual === 'alud') tallas(c, 'roca', 3, 'ceniza', dura, (o, i, s) => { // tres piedras giran a su alrededor, y cada una se gasta en un golpe
    ahora = s; const p = vuelo(s), a = i / 3 * TAU + p * 1.1, u = p - usado[i], k = limitar(u / .16); aqui[i].copy(yo.raiz.position).add(v3(Math.cos(a) * 1.0, .2 + 1.25 * nace(s, i) + .10 * Math.sin(p * 2.4 + i * 2), Math.sin(a) * 1.0));
    o.position.copy(aqui[i]); if (u > 0 && meta[i]) o.position.lerp(meta[i]!, k); o.rotation.set(p * 1.3 + i, p * .9 + i * 2, 0); o.scale.setScalar(k >= 1 ? 0 : .27 * nace(s, i));
  });
  else if (cual === 'brasas') tallas(c, 'roca', 3, 'carbon', dura, (o, i, s) => { ahora = s; const a = i / 3 * TAU + .5; aqui[i].copy(yo.raiz.position).add(v3(Math.cos(a) * .92, .10, Math.sin(a) * .92)); o.position.copy(aqui[i]); o.rotation.set(i, i * 2.1, 0); o.scale.setScalar(.27 * nace(s, i)); }, { brasa: .35 });
  else tallas(c, 'lingote', 3, 'carbon', dura, (o, i, s) => { // tres lingotes sobre su cabeza; al gastarse, uno se derrite
    ahora = s; const p = vuelo(s), u = p - usado[i], k = limitar(u / .30); aqui[i].copy(yo.raiz.position).addScaledVector(lado(), (i - 1) * .80).setY(2.34 + (i === 1 ? .22 : 0) + .04 * Math.sin(p * 3 + i));
    o.position.copy(aqui[i]).setY(aqui[i].y - .25 * k); o.rotation.set(.30, Math.atan2(-lado().z, lado().x), (1 - i) * .30); const t = .60 * nace(s, i); o.scale.set(t * (1 - .5 * k), t * (1 - k), t * (1 - .5 * k)); if (k >= 1) o.scale.setScalar(0);
  }, { brasa: .8 });
  return { aqui, get ahora() { return ahora; }, usa(i: number, a?: THREE.Vector3) { usado[i] = ahora; meta[i] = a?.clone(); }, apaga() { vive = 0; } };
}
/** Un bloque entero que cae sobre alguien y se queda hasta el final. */
export function bloque(c: Campo, pie: THREE.Vector3, desde: THREE.Vector3, queda: number): void {
  tallas(c, 'roca', 1, 'ceniza', queda, (o, _, s) => { const q = vuelo(s) - .10, k = limitar(q / .24), tras = Math.max(0, q - .24); o.position.set(pie.x + desde.x * (1 - k), .56 + 4.6 * (1 - k * k) + .10 * Math.exp(-tras * 8) * Math.abs(Math.sin(tras * 14)) - 1.6 * (1 - suave(0, .32, queda - s)), pie.z + desde.z * (1 - k)); o.rotation.set(.5 + (1 - k) * 2, .8, .25); o.scale.setScalar(q < 0 ? 0 : .72); });
}
/** Nueve dagas a la altura del pecho, con la punta hacia afuera. */
export function dagas(c: Campo, sigue: () => THREE.Vector3, dura: number): void {
  const N = 9, arriba = v3(0, 1, 0), eje = v3();
  tallas(c, 'punta', N, 'fuego', dura, (o, i, s) => { const p = vuelo(s), a = i / N * TAU + p * .8, k = suave(i * .02, .2 + i * .02, p) * suave(0, .22, dura - s), r = .52 + .48 * k + .05 * Math.sin(p * 5 + i * 2); eje.set(Math.cos(a), .30, Math.sin(a)).normalize(); o.quaternion.setFromUnitVectors(arriba, eje); o.position.copy(sigue()).add(v3(Math.cos(a) * r, 1.08 + .05 * Math.sin(p * 3 + i), Math.sin(a) * r)); o.scale.set(.44 * k, .34 * k, .44 * k); });
}
/** Por enemigo, una púa grande y dos chicas que la escoltan. Esperan `carga` segundos alrededor de él y vuelan. */
export function dardos(c: Campo, blancos: THREE.Vector3[], carga: number, vuela: number): void {
  const n = blancos.length, arriba = v3(0, 1, 0), eje = v3(), centro = c.yo.raiz.position.clone().setY(1.15);
  tallas(c, 'punta', n * 3, 'obsidiana', carga + vuela + .75, (o, j, s) => {
    const i = Math.floor(j / 3), l = j % 3 - 1, a = blancos[i].clone().setY(1.05 - .25 * Math.abs(l)), q = vuelo(s), k = limitar((q - carga - .02 * Math.abs(l)) / vuela), d = a.clone().sub(centro).setY(0).normalize(), sale = suave(0, carga * .7, q);
    const espera = centro.clone().addScaledVector(d, .50 + .70 * sale - .25 * suave(carga * .75, carga, q) * Number(k === 0)).add(v3(-d.z * l * .46, .30 * Math.abs(l), d.x * l * .46)); a.addScaledVector(d, -.18);
    o.position.copy(espera).lerp(a, k * k); eje.copy(d).setY(-.10).normalize(); o.quaternion.setFromUnitVectors(arriba, eje); o.rotateY(q * 5 * (1 - k) + j); o.scale.setScalar((l ? .40 : .72) * sale * suave(0, .2, carga + vuela + .75 - s));
  });
}
/** Carbones que salen de la maza y se reparten entre las casillas. */
export function carbones(c: Campo, celdas: THREE.Vector3[], nivel: number, vuela: number): void {
  const de = c.yo.maza, n = 5 + 2 * nivel, total = n * celdas.length, azar = sembrar(21), d = Array.from({ length: total }, () => ({ x: (azar() - .5) * 1.2, z: (azar() - .5) * 1.2, t: azar() * .12, k: (.10 + .025 * nivel) * (.7 + .8 * azar()), h: .6 + 1.0 * azar(), g: azar() * 6 }));
  tallas(c, 'roca', total, nivel === 1 ? 'ceniza' : 'carbon', vuela + 1.0, (o, i, s) => {
    const p = d[i], q = vuelo(s) - p.t, k = limitar(q / vuela), tras = Math.max(0, q - vuela), a = celdas[i % celdas.length]; o.position.set(a.x + p.x, .12, a.z + p.z).lerp(de, 1 - k); o.position.y += p.h * Math.sin(Math.PI * k) + (tras < .2 ? .25 * Math.sin(Math.PI * tras / .2) : 0); o.rotation.set(p.g + 9 * Math.min(q, vuela + .2), p.g * 2, 5 * k); o.scale.setScalar(q < 0 ? 0 : p.k * suave(0, .25, vuela + 1 - s));
  }, { brasa: [0, .7, 1.1][nivel - 1], nucleo: nivel === 3 ? 'lava' : 'fuego' });
}
/** Una sola talla durante todo el salto. Las esquirlas se sueldan a la maza,
 * se separan al golpear y se aplastan sobre la misma loseta de Lava. */
export function rocaEnMaza(c: Campo, pie: THREE.Vector3, dura: number, avance: () => number): void {
  const inicio = c.yo.raiz.position.clone().setY(.08), centro = v3(), contacto = v3();
  const azar = sembrar(91), trozos = Array.from({ length: 14 }, (_, i) => {
    const a = TAU * (i + azar() * .6) / 14;
    return { a, x: Math.cos(a), z: Math.sin(a), alto: azar() * 1.6 - .8,
      demora: azar() * .23, tam: .11 + .15 * azar(), radio: .65 + .55 * azar(), impulso: 1.3 + 2.6 * azar() };
  });
  c.efectos.arder(() => c.yo.maza, new THREE.Color('#ff6921'), 9, dura, dura * .55, .08);
  let choque = -1, vetas: THREE.IUniform | undefined;
  vetas = tallas(c, 'roca', 1 + trozos.length, 'carbon', dura + 1.05, (o, i, s) => {
    const k = avance();
    if (i === 0) {
      // Se lee el hueso después de que avance el gesto, también en cámara lenta.
      centro.copy(c.yo.maza);
      if (k >= 1 && choque < 0) { choque = s; contacto.copy(centro); }
      const tiempo = choque < 0 ? 0 : s - choque, funde = suave(0, .26, tiempo);
      if (vetas) vetas.value = .28 + .95 * suave(.22, .92, k) + .20 * suave(0, .09, tiempo) - .68 * suave(.12, .62, tiempo);
      const radio = .74 * suave(.02, .54, k) * (1 - suave(.25, .54, tiempo));
      if (choque < 0) o.position.copy(centro);
      else o.position.lerpVectors(contacto, pie, funde).setY(contacto.y * (1 - funde) + .08 * funde);
      o.rotation.set(.4 * (1 - funde), 2.2 * k, .32 * (1 - funde));
      o.scale.set(radio * (1 + .28 * funde), radio * (1 - .91 * funde), radio);
      return;
    }
    const p = trozos[i - 1];
    if (choque < 0) {
      const une = suave(p.demora, .47 + p.demora, k), giro = p.a + 1.65 * (1 - une);
      const r = p.radio * (1 - une) + .63 * une;
      o.position.lerpVectors(inicio, centro, une);
      o.position.x += Math.cos(giro) * r; o.position.z += Math.sin(giro) * r;
      o.position.y += .64 * p.alto * une + .55 * Math.sin(Math.PI * une);
      o.rotation.set(giro, p.a, k * 4);
      o.scale.setScalar(p.tam * suave(0, .24, k));
      return;
    }
    // El vuelo termina al tocar suelo. Las gotas se ensanchan y entran en la loseta.
    const t = s - choque, gravedad = 15;
    const vuelo = (p.impulso + Math.sqrt(p.impulso ** 2 + 2 * gravedad * contacto.y)) / gravedad;
    const u = Math.min(t, vuelo), abre = 1 - (1 - u / vuelo) ** 2, cae = suave(vuelo - .04, vuelo + .08, t);
    o.position.lerpVectors(contacto, pie, abre);
    o.position.x += p.x * p.radio * abre; o.position.z += p.z * p.radio * abre;
    o.position.y = .08 + contacto.y + p.impulso * u - gravedad * u * u * .5;
    const tam = p.tam * (1 - .32 * abre) * (1 - suave(vuelo, vuelo + .19, t));
    o.rotation.set(0, -p.a, (1 - cae) * Math.atan2(p.impulso - gravedad * u, 2));
    o.scale.set(tam * 1.45, tam * (.74 - .5 * cae), tam * .7);
  }, { brasa: .28, fundible: true }).brasa;
}

/** El crisol aparece sobre un enemigo y se vuelca: piedras, fuego o Lava. */
export function crisol(c: Campo, pie: THREE.Vector3, nivel: number, dura: number): void {
  const esc = .74 + .16 * nivel, tinte = (['ceniza', 'fuego', 'lava'] as const)[nivel - 1], lado = v3(1, 0, 0).applyQuaternion(c.camara.quaternion).setY(0).normalize(), frente = c.camara.position.clone().sub(pie).setY(0).normalize(), alto = 2.42, boca = pie.clone().addScaledVector(frente, .42).setY(alto);
  tallas(c, 'crisol', 1, nivel === 1 ? 'ceniza' : 'carbon', dura, (o, _, s) => { const p = vuelo(s), nace = suave(0, .14, p) * suave(0, .22, dura - s), v = 1.22 * suave(.10, .24, p) * (1 - suave(dura - .4, dura - .2, p)); o.position.copy(boca).addScaledVector(lado, .92 * esc).setY(alto + .30 * esc + .5 * (1 - nace)); o.quaternion.setFromAxisAngle(frente, v); o.scale.setScalar(esc * nace); }, { brasa: [0, .7, 1.1][nivel - 1], nucleo: nivel === 3 ? 'lava' : 'fuego' });
  if (nivel === 1) c.despues(.22, () => derrumbe(c, pie, 7, .24, 'ceniza', dura - .1, { alto: 2.2, semilla: 8, abre: .6 })); else c.despues(.22, () => chorro(c, () => boca, .06, tinte, dura - .5, .34 + .20 * nivel));
}
/** Una carta sale del escudo, se muestra arriba y entra a su pecho. */
export function devuelta(c: Campo, i: number, dura: number): void {
  const { yo } = c, de = yo.escudo, lado = v3(1, 0, 0).applyQuaternion(c.camara.quaternion).setY(0).normalize(), alto = yo.raiz.position.clone().addScaledVector(lado, i ? .62 : -.62).setY(2.5);
  naipe(c, dura, (m, s) => { const k = suave(0, .34, s), w = suave(dura - .36, dura, s); m.position.copy(de).lerp(alto, k).lerp(yo.pecho, w * w); m.position.y += .05 * Math.sin(s * 4) * k; m.quaternion.copy(c.camara.quaternion); m.rotateY((1 - k) * 9 + w * 5); m.rotateZ((i ? -1 : 1) * .16); m.scale.setScalar(.78 * (.3 + .7 * k) * (1 - .8 * w)); });
}
/** Una bomba por enemigo. Devuelve el camino de cada una, para dibujarle su cola. */
export function bombas(c: Campo, alto: THREE.Vector3, blancos: THREE.Vector3[], vuela: number): (b: THREE.Vector3) => (k: number) => THREE.Vector3 {
  tallas(c, 'roca', blancos.length, 'carbon', vuela, (o, i, s) => { const k = limitar(vuelo(s) / vuela); o.position.copy(alto).lerp(blancos[i], k); o.position.y = alto.y * (1 - k * k) + 1.3 * Math.sin(Math.PI * k) + .4 * k; o.rotation.set(k * 9, i, k * 5); o.scale.setScalar(.36); }, { brasa: 1.1 });
  return (b) => (k) => alto.clone().lerp(b, k).setY(alto.y * (1 - k * k) + 1.3 * Math.sin(Math.PI * k) + .4 * k);
}
