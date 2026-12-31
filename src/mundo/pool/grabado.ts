import * as THREE from 'three';
import { RADIO } from '../../reglas/hexagonos.ts';
import type { Campo } from '../campo.ts';
import { BRASA, HUESO, type Efectos } from '../efectos.ts';
import { limitar, sembrar, suave } from '../ruido.ts';
import { grabar } from '../sellos.ts';
import { TINTA } from '../tinta.ts';
import { TAU, estela, macizo, v3, velo } from './base.ts';
import { ASPECTOS, FIGURAS, type Figura } from './elementos.ts';
import { CORTES, SUELO_CORTE, cintasDeTinta, estallidoLocal } from './cortes.ts';
import type { Elemento } from './pool.ts';

/** Las piezas con que se arma Estampa: recortes, losetas, soles y pinceladas. El pool las combina y `tallas.ts` agrega las de bulto. */

export type Tinte = Elemento | 'ceniza' | 'obsidiana' | 'hollin' | 'carbon';
const NEUTROS = { ceniza: ['#3a3442', '#8d8790', '#eee4d4'], obsidiana: ['#1a1433', '#6552b4', '#d3dcfb'], hollin: ['#1b1722', '#3a3442', '#6f6679'], carbon: ['#170f12', '#33262a', '#705a55'] } as const;
export const TINTES = { ...NEUTROS, ...Object.fromEntries(Object.entries(ASPECTOS).map(([id, a]) => [id, a.tinte])) } as Record<Tinte, readonly [string, string, string]>;
/** `seco` cambia el buril por planos de tinta, para Corte de tinta. Siempre se manda: los dos estilos comparten programa. */
export const tintes = (t: Tinte, seco = false): Record<string, THREE.IUniform> => ({ ...Object.fromEntries(['hondo', 'vivo', 'papel'].map((n, i) => [n, { value: new THREE.Color(TINTES[t][i]) }])), seco: { value: Number(seco) } });
// Todo se mueve a doce dibujos por segundo, como animado a mano, y se sombrea con líneas de buril.
export const BURIL = /* glsl */ `
  uniform vec3 hondo, vivo, papel; uniform float seco;
  float trama(float x,float tono){ float f=fwidth(x), w=f*1.2+.02; return mix(smoothstep(tono-w,tono+w,abs(fract(x)-.5)*2.),1.,max(smoothstep(.16,.34,f),1.-smoothstep(.02,.09,tono))); } // de lejos, color liso y no ruido
  float filo(float e,float x){ float w=fwidth(x)*.75+.0001; return smoothstep(e-w,e+w,x); }
  vec3 graba(float tono,float linea){
    if(seco>.5){ float b=tono+.10*(abs(fract(linea*.5)-.5)*2.-.5); return b<.27?tinta:b<.46?hondo:b<.75?vivo*1.22:papel*1.30; }
    vec3 c=mix(vivo,papel,smoothstep(.70,.74,tono)); c=mix(hondo,c,smoothstep(.28,.32,tono)); return mix(tinta,c,trama(linea,clamp(.50-tono*.72,0.,.5))); }
`;
export const paso = (s: number) => Math.floor(s * 12) / 12;

/** Lo que le pasa a un elemento mientras está en su casilla, de 0 a 1: cuánto se desgastó, cuánto late al renovarse y cuánto se ha ido. */
export type Vida = { mengua: number; late: number; fuera: number };
const vital = () => ({ mengua: { value: 0 }, late: { value: 0 }, fuera: { value: 0 } });
/** Al desgastarse, cada color baja un escalón: el papel se vuelve vivo, el vivo hondo y el hondo, tinta. Queda liso, sin rayas. */
const vive = (u: Record<string, THREE.IUniform>, tinte: Tinte, v?: Vida) => {
  if (!v) return; u.mengua.value = v.mengua; u.late.value = v.late; u.fuera.value = v.fuera;
  const [hondo, vivo, papel] = TINTES[tinte], m = v.mengua; u.papel.value.set(papel).lerp(OTRO.set(vivo), .95 * m); u.vivo.value.set(vivo).lerp(OTRO.set(hondo), .85 * m); u.hondo.value.set(hondo).lerp(TINTA, .55 * m);
};
const OTRO = new THREE.Color();
/** Lo que ya se fue deja libre su malla, aunque a la casilla le quede tiempo. */
const seFue = (e: Efectos, m: THREE.Object3D, v?: Vida) => { if (v && v.fuera >= 1) e.retirar(m); };

/** El pedazo de casilla que le toca a cada terreno: hacia dónde mira y cuánto abre a cada lado, en radianes. */
export type Gajo = { centro: number; medio: number };
export const ENTERO: Gajo = { centro: 0, medio: 9 };
const mitades = (g?: Gajo) => !!g && g.medio < 1.7;
/** Dónde queda el dibujo dentro de su gajo y cuánto se reduce, para que se vea completo y no rebanado. */
export const lente = (g?: Gajo): [x: number, z: number, escala: number] => {
  if (!g || !mitades(g)) return [0, 0, 1]; const r = .46 + .2 * (1 - g.medio / 1.571); return [Math.cos(g.centro) * r, Math.sin(g.centro) * r, 1 / (r * Math.sin(Math.min(1.571, g.medio)) * 1.35)];
};

export type Recorte = { x: number; z: number; alto: number; ancho: number; nace?: number; va?: number; /** no se encoge aunque quede enfrente */ pleno?: boolean };
/** Recortes de papel que se levantan del suelo y miran siempre a la cámara. */
export function recortes(e: Efectos, pie: THREE.Vector3, forma: Figura, lista: Recorte[], tinte: Tinte, dura: number, baja = .3, sigue?: () => THREE.Vector3, vida?: Vida): void {
  const g = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0);
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => [l.x, l.z, l.alto, l.ancho])), 4));
  g.setAttribute('dato', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => [l.nace ?? 0, l.va ?? 0, Number(!!l.pleno)])), 3));
  const mat = macizo(/* glsl */ `
    attribute vec4 sitio; attribute vec3 dato; uniform float t, dura, baja, mengua, late, fuera; varying vec2 v; flat varying float vS;
    void main(){
      vS=float(gl_InstanceID); v=vec2(position.x,position.y); float s=max(0.,t-dato.x)/.20;
      float sube=s>=1.?1.+.22*exp(-(s-1.)*2.)*cos((s-1.)*5.):s*1.22; sube*=(1.-smoothstep(dura-baja,dura-.03,t+fract(vS*.618)*.12))*(1.-mix(.46,.22,dato.z)*mengua)*(1.+.30*late)*(1.-fuera);
      vec3 o=modelMatrix[3].xyz, p=o+vec3(sitio.x,0.,sitio.y)*(1.+dato.y*(1.-exp(-3.*max(0.,t-dato.x))));
      float cerca=1.-.38*(1.-dato.z)*smoothstep(-.2,.9,dot(normalize(sitio.xy+.0001),normalize(cameraPosition.xz-o.xz))); // enfrente van bajos: nunca tapan a quien está en medio
      vec3 al=normalize(vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z)), lado=vec3(al.z,0.,-al.x);
      p+=lado*position.x*sitio.w*sqrt(cerca)*mix(.55+.45*min(1.,sube),sube,dato.z)+vec3(0.,1.,0.)*position.y*sitio.z*cerca*sube-al*position.y*.12;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`, `${BURIL}${/* glsl */ `
    uniform float t; varying vec2 v; flat varying float vS;
    float lengua(vec2 p,float ancho,float alto,float s){ float y=p.y/alto; if(y<0.||y>1.) return -1.; float c=.34*sin(y*5.2-t*7.+s)*y+.16*y*y*sin(s*7.); return ancho*(.18+1.32*pow(max(0.,sin(3.1416*pow(y,.52))),1.15))*(1.-y*.38)-abs(p.x-c)-.02; }
    void main(){
      float d=-1., tono=.6, linea=v.y*18., rizo=0.; vec3 k=vec3(-1.), c;
      { ${FIGURAS[forma]} }
      if(d<0.) discard; c=k.x<0.?graba(clamp(tono,.0,1.),linea):k; c=mix(mix(c,tinta,rizo),tinta,1.-filo(.032,d)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), ...vital(), dura: { value: dura }, baja: { value: baja } });
  const m = new THREE.InstancedMesh(g, mat, lista.length); m.position.copy(pie); m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => { mat.uniforms.t.value = paso(s); vive(mat.uniforms, tinte, vida); seFue(e, m, vida); m.visible = !vida || vida.fuera < .8; if (sigue) m.position.copy(sigue()); });
}
export const ronda = (n: number, r: number, alto: number, ancho: number, semilla = 1, mas: Partial<Recorte> = {}): Recorte[] => {
  const azar = sembrar(semilla); return Array.from({ length: n }, (_, i) => { const a = (i + azar() * .5) / n * TAU, k = r * (.85 + .3 * azar()), h = .7 + .6 * azar(); return { x: Math.cos(a) * k, z: Math.sin(a) * k, alto: alto * h, ancho: ancho * (.8 + .4 * h * .5), nace: azar() * .14, ...mas }; });
};

// El remolino de ceniza, para lo que no es un elemento.
const REMOLINO = `float e1=fract(a/TAU*3.+r*1.7-t*.12), e2=fract(a/TAU*3.+r*1.7-t*.12+.5); c=graba(.42+.55*abs(e1-.5)*2.,r*12.); c=mix(tinta,c,smoothstep(.022,.036,min(e1,1.-e1))); float ru=texture2D(trazos,v*.60+.5).g; c=mix(c,papel,ru*step(.42,r));`;
export type Mas = { vida?: Vida; /** pinta solo la mitad izquierda (-1) o la derecha (1) */ mitad?: () => number; gajo?: () => Gajo; alto?: number };
/** Otra manera de dibujar el suelo y las figuras de una casilla. Devuelven `false` si a ese elemento no le toca. */
export type Suelos = { loseta(e: Efectos, pie: THREE.Vector3, tinte: Tinte, dura: number, mas: Mas): boolean; figuras(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number, vida?: Vida, parte?: number, gajo?: Gajo): boolean };
/** Loseta grabada: el motivo del elemento llena la casilla, con marco de tinta. */
export function loseta(e: Efectos, pie: THREE.Vector3, tinte: Tinte, dura: number, radio = 1, hexagono = true, sube = .35, { vida, mitad, gajo, alto = 0 }: Mas = {}): void {
  if (hexagono && radio === 1 && e.conCuerpo?.loseta(e, pie, tinte, dura, { vida, mitad, gajo, alto })) return;
  const perfil = hexagono && tinte in CORTES ? CORTES[tinte as Elemento] : undefined;
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, abre, hexagono, mengua, late, fuera, corta, estilo, ritmo; uniform vec2 gajo; uniform vec3 lente; uniform sampler2D trazos; varying vec2 v;
    void main(){
      float r=length(v), h=mix(r,hexa(v),hexagono), a=atan(v.y,v.x); if(h>.97) discard;
      float corte=abre*(1.-fuera)*1.25-.06*sin(a*9.)-r;
      if(abs(corta)>.5) corte=min(corte,v.x*sign(corta)+(abs(corta)-2.)*1.2+.05*sin(v.y*11.));
      if(gajo.y<3.2) corte=min(corte,r*sin(clamp(gajo.y-abs(mod(a-gajo.x+TAU*.5,TAU)-TAU*.5),-1.57,1.57))); if(corte<0.) discard;
      vec3 c;
      vec2 visto=(v-lente.xy)*lente.z;
      { vec2 v=visto; float r=length(v), a=atan(v.y,v.x); ${tinte in ASPECTOS ? ASPECTOS[tinte as Elemento].motivo : REMOLINO} }
      ${SUELO_CORTE}
      c=mix(c,papel,step(.5,late)*step(abs(r-(1.-late)*2.2),.10));
      // En su última ronda el marco queda a pedazos.
      float marco=min(.97-h,corte), roto=step(.5,mengua)*step(fract(a/TAU*15.+.12*sin(a*4.)),.40);
      c=mix(mix(papel,tinta,roto),c,step(.055,.97-h)); c=mix(tinta,c,smoothstep(.0,.012,abs(.97-h-.058)-.008));
      c=mix(tinta,c,smoothstep(.012,.022,marco));
      gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), ...vital(), corta: { value: 0 }, gajo: { value: new THREE.Vector2(0, 9) }, lente: { value: new THREE.Vector3(0, 0, 1) }, abre: { value: 0 }, hexagono: { value: Number(hexagono) }, trazos: { value: grabar('oma') } });
  mat.uniforms.estilo = { value: Number(!!perfil && e.corteDeTinta) };
  mat.uniforms.ritmo = { value: perfil?.[4] ?? 0 };
  // Con el lado de arriba en ±z, igual que las casillas.
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), mat); m.position.copy(pie); m.position.y += (tinte === 'ceniza' ? .036 : .042) + alto; m.scale.setScalar(radio); m.renderOrder = 1;
  e.agregar(m, dura, (_, s) => { const p = paso(s); mat.uniforms.t.value = p; mat.uniforms.abre.value = suave(0, sube, p) * suave(0, .3, dura - p); vive(mat.uniforms, tinte, vida); seFue(e, m, vida); if (mitad) mat.uniforms.corta.value = mitad(); if (gajo) { const g = gajo(); mat.uniforms.gajo.value.set(g.centro, g.medio); mat.uniforms.lente.value.set(...lente(g)); } });
}

/** Un sol grabado que amanece detrás de quien lanza, con su emblema y su anillo de runas. */
export function sol(c: Campo, tinte: Tinte, radio: number, dura: number, { alto = 1.45, sube = .5, rayos = 16, atras = 1.6, sigue }: { alto?: number; sube?: number; rayos?: number; atras?: number; sigue?: () => THREE.Vector3 } = {}): void {
  const { yo, efectos: e } = c, mat = velo(/* glsl */ `varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, `${BURIL}${/* glsl */ `
    uniform float t, abre, rayos; uniform sampler2D firma; varying vec2 v;
    void main(){
      vec2 p=v/max(.05,abre); float r=length(p), a=atan(p.y,p.x), giro=a+t*.18; if(r>1.) discard;
      float q=fract(giro/TAU*rayos), i=floor(giro/TAU*rayos), par=mod(i,2.), f=abs(q-.5+.16*par*sin(r*19.-t*6.))*2.;
      float largo=par>.5?.97:.86, rayo=(largo-r)/(largo-.52)*(par>.5?.62:.86)-f;
      vec3 c=vec3(0.); float op=0.;
      if(r>.50&&rayo>0.&&r<largo){ op=1.; c=par>.5?vivo:hondo; c=mix(tinta,c,trama(r*25.,q>.5?.34:0.)); c=mix(tinta,c,smoothstep(.07,.12,rayo)); }
      if(r<.56){
        // El centro es claro para que el héroe se recorte; su emblema queda en segundo tono.
        op=1.; vec2 w=p/.56; float g=length(w), s=texture2D(firma,w*.90+.5).a*step(max(abs(w.x),abs(w.y)),.55);
        c=mix(papel,mix(tinta,vivo,trama(w.y*13.,.26)),s);
        c=mix(c,tinta,filo(.635,g)); c=mix(c,hondo,filo(.665,g)); c=mix(c,papel,1.-filo(.007,abs(g-.70))); c=mix(c,tinta,filo(.868,g)); c=mix(c,papel,filo(.893,g)); c=mix(c,tinta,filo(.96,g));
      }
      if(op<.5) discard; gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), abre: { value: 0 }, rayos: { value: rayos }, firma: { value: grabar('baluarte') } });
  mat.transparent = false; mat.depthWrite = true; mat.blending = THREE.NoBlending;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.scale.setScalar(radio); m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => {
    const p = paso(s), k = suave(0, sube, p) * suave(0, .28, dura - p), en = sigue ? sigue() : yo.raiz.position;
    m.position.copy(en).setY(alto - (1 - k) * 1.5).addScaledVector(c.camara.position.clone().sub(m.position).normalize(), -atras); if (m.position.y < .2) m.position.y = .2; m.quaternion.copy(c.camara.quaternion); mat.uniforms.t.value = p; mat.uniforms.abre.value = .25 + .75 * k + .05 * Math.sin(p * 9) * k;
    m.visible = k > .02;
  });
}

/** El golpe de historieta: una estrella de picos planos que crece a saltos. */
export function estrella(c: Campo, en: THREE.Vector3, radio: number, tinte: Tinte, dura = .42, puntas = 13): void {
  const mat = macizo('varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, k, puntas, semilla; varying vec2 v;
    void main(){
      float r=length(v), a=atan(v.y,v.x)+semilla, q=a/TAU*puntas, i=floor(q), f=abs(fract(q)-.5)*2., s=dado(vec3(mod(i,puntas),semilla,1.));
      float b=(.42+.55*s)*(1.-f)+.36*f, hueco=k<.52?0.:mix(.50,1.,(k-.52)/.48); float d=b-r; if(d<0.||r<hueco*(.42+.55*s)) discard;
      float n=r/b; vec3 c=mix(vivo,hondo,filo(.72,n)); c=mix(tinta,c,mix(1.,trama(q*3.,.16),filo(.50,n)*(1.-filo(.70,n)))); c=mix(papel,c,filo(.46,n)); c=mix(c,tinta,filo(.94,n)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), k: { value: 0 }, puntas: { value: puntas }, semilla: { value: Math.random() * 6 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.position.copy(en); m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => { const k = Math.floor(s * 15) / 15 / dura; mat.uniforms.k.value = k; m.quaternion.copy(c.camara.quaternion); m.scale.setScalar(radio * (.45 + .55 * suave(0, .28, k + .1))); });
}

/** El golpe de un elemento al caer en su casilla: una onda con la misma forma que ella, que se abre y se parte. Sin picos, para que no parezca una flor. */
export function oleada(e: Efectos, en: THREE.Vector3, radio: number, tinte: Tinte, dura = .42): void {
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float k; varying vec2 v;
    void main(){
      float h=hexa(v), va=.22+.74*(1.-pow(1.-k,2.4)), grueso=.24*(1.-k)+.035, d=min(va-h,h-va+grueso), a=atan(v.y,v.x)/TAU*6.; if(d<0.) discard;
      if(k>.45&&abs(fract(a+.5)-.5)<(k-.45)*.62) discard; // las esquinas se quedan al final
      float n=(va-h)/grueso; vec3 c=n<.30?vivo:papel; if(n>.72) c=hondo; c=mix(tinta,c,filo(.014,d)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), k: { value: 0 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), mat); m.position.copy(en).setY(.075); m.scale.setScalar(radio); m.renderOrder = 2;
  e.agregar(m, dura, (_, s) => { mat.uniforms.k.value = Math.min(1, Math.floor(s * 15) / 15 / dura); });
}

/** Pincelada de tinta con cuerpo de color y cerdas secas en la cola. */
const PINCEL = `${BURIL}${/* glsl */ `uniform float t, sale; varying vec2 v; varying vec3 vP;
  void main(){
    float y=v.y*2.-1., cerda=dado(vec3(floor(v.y*9.),4.,1.)), seco=.62+.42*cerda; if(v.x>seco || v.x<sale*1.2-.2*cerda) discard;
    float borde=.94-.10*sin(v.x*17.)-.26*v.x*cerda, d=abs(y)/borde; if(d>1.) discard;
    vec3 c=mix(papel,vivo,filo(.24,d)); c=mix(c,hondo,filo(.56,d)); c=mix(c,tinta,filo(.86,d)); gl_FragColor=vec4(c,1.);
  }`}`;
export const pincel = (e: Efectos, sigue: () => THREE.Vector3, dura: number, ancho: number, cola: number, tinte: Tinte) => estela(e, sigue, dura, ancho, cola, PINCEL, tintes(tinte));
/** Pincelada que recorre un camino por su cuenta. */
export function trazo(e: Efectos, va: (k: number) => THREE.Vector3, dura: number, ancho: number, cola: number, tinte: Tinte): void { let s = 0; const o = new THREE.Object3D(); e.agregar(o, dura, (k) => { s = k; }); pincel(e, () => va(Math.min(1, s + .001)), dura * .97, ancho, cola, tinte); }
/** Un círculo de tinta de una sola pincelada alrededor de los pies. */
export const circulo = (e: Efectos, pie: THREE.Vector3, radio: number, dura: number, ancho: number, tinte: Tinte, alto = .12) => trazo(e, (k) => { const a = -k * TAU * 1.08 + 1.2; return v3(pie.x + Math.cos(a) * radio, alto + .05 * Math.sin(a * 3), pie.z + Math.sin(a) * radio); }, dura, ancho, dura * 1.5, tinte);

/** Corazón llameante de estampa antigua. `clavos` son los usos: cada herida enciende uno. */
export function corazonGrabado(c: Campo, dura: number, mueve: (m: THREE.Mesh, u: Record<string, THREE.IUniform>, s: number) => void): void {
  const mat = macizo('varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, late, clavos, arde; varying vec2 v;
    float corazon(vec2 p){ p.x=abs(p.x); p.y=p.y*1.02-.62*p.x+.30*p.x*p.x; return .60-length(p*vec2(1.06,1.)); }
    void main(){
      vec2 p=(v+vec2(0.,.22))/(1.+.09*late); float d=corazon(p), a=atan(p.y,p.x), r=length(p); vec3 c=vec3(0.); float op=0.;
      float n=15., q=fract(a/TAU*n+.25), i=floor(a/TAU*n+.25), largo=.80+.15*mod(i,2.)+.05*sin(t*9.+i*2.); if(r>.5&&r<largo&&abs(q-.5)*2.<(largo-r)*2.4){ op=1.; c=mod(i,2.)>.5?papel:vivo; if(abs(q-.5)*2.>(largo-r)*2.4-.26) c=tinta; }
      for(int j=0;j<5;j++){ float f=float(j)-2., h=(.80-.15*abs(f))*(.75+.45*arde), y=(p.y-.30)/h, x=p.x-f*.13-.10*sin(y*5.-t*9.+f)*y; if(y>0.&&y<1.){ float w=.150*pow(max(0.,sin(3.1416*pow(y,.55))),1.1)*(1.-.3*y)-abs(x); if(w>0.){ op=1.; c=w<.022?tinta:w<.055?hondo:w<.082?vivo:papel; } } }
      if(d>0.){ op=1.; float luz=.55+.55*dot(normalize(p+vec2(.001)),vec2(-.55,.75))*smoothstep(.62,.0,d)+.25*late; c=graba(clamp(luz*.9,.12,1.),p.y*15.+p.x*5.+sin(p.x*6.)*.9); 
        float cinta1=abs(p.y+.02+.34*p.x-.16*p.x*p.x); if(cinta1<.075){ c=cinta1>.052?tinta:mix(papel,hondo,step(.5,fract(p.x*9.))); }
        c=mix(tinta,c,smoothstep(.028,.045,d)); }
      for(int j=0;j<3;j++){ float f=float(j); vec2 o=vec2(-.26+f*.26,.02-abs(f-1.)*-.10), w=p-o; float z=mix(.0,1.,step(f+.5,clavos)); float e=max(abs(w.x)*1.15+abs(w.y)*.8-.075,0.); if(e<=0.){ op=1.; c=abs(w.x)*1.15+abs(w.y)*.8>.052?tinta:mix(vec3(.02,.016,.03),vec3(1.35,1.02,.50),z); } }
      if(op<.5) discard; gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes('lava'), late: { value: 0 }, clavos: { value: 0 }, arde: { value: .6 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), mat); m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => { mat.uniforms.t.value = paso(s); m.quaternion.copy(c.camara.quaternion); mueve(m, mat.uniforms, s); });
}

/** Escudo heráldico recortado: silueta de campana rota, con su emblema. */
export function broquel(c: Campo, giro: number, dura: number, i: number): void {
  const { yo, efectos: e } = c, mat = macizo('varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, k; uniform sampler2D firma; varying vec2 v;
    void main(){
      vec2 p=vec2(v.x*2.-1.,v.y); float roto=.95-.10*step(.3,fract(p.x*2.1+.2))-.07*sin(p.x*9.), ancho=.74+.20*pow(1.-p.y,4.)+.05*(1.-p.y); float d=min(ancho-abs(p.x),min((roto-p.y)*1.3,(p.y-.02)*1.3)); if(d<0.||p.y>k*1.02) discard;
      vec3 c=graba(.60-.30*p.x,p.y*20.); float o=min(min(abs(p.y-.10),abs(p.y-.16)),min(abs(p.y-.70),abs(p.y-.76))); if(p.y>.70&&p.y<.76||p.y>.10&&p.y<.16) c=papel; if(o<.008) c=tinta;
      vec2 q=vec2(p.x*1.12+.5,(p.y-.255)/.355); if(q.y>-.02&&q.y<1.02&&abs(p.x)<.60){ c=hondo; if(abs(p.x)>.575) c=tinta; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) c=mix(c,papel,texture2D(firma,q).a); }
      c=mix(tinta,c,smoothstep(.03,.05,d)); if(p.y>k-.05&&k<1.) c=papel; gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(i % 2 ? 'ceniza' : 'fuego'), k: { value: 0 }, firma: { value: grabar('baluarte') } });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.18, 1.45, 14, 1, true, -.5, 1).translate(0, .78, 0), mat); m.frustumCulled = false;
  // Vista desde adentro la figura saldría al revés: el emblema es simétrico y no se nota.
  e.agregar(m, dura, (_, s) => { const p = paso(s); mat.uniforms.t.value = p; mat.uniforms.k.value = suave(0, .3, p) * 1.05 * suave(0, .3, dura - p); m.position.copy(yo.raiz.position); m.position.y = .03 * Math.sin(p * 3 + i); m.rotation.y = yo.heroe.modelo.rotation.y + giro; });
}

/** Las losas del patio saltan con el golpe y vuelven a su sitio: el suelo es el arma. `sube` avisa la altura de cada una. */
export function losas({ efectos: e, camara }: Campo, pie: THREE.Vector3, celdas: THREE.Vector3[], nivel: number, sube: (i: number, y: number) => void): void {
  const tope = [.20, .42, .92][nivel - 1], inclina = [.05, .20, .36][nivel - 1], g = new THREE.CylinderGeometry(RADIO * .955, RADIO * .84, 1.5, 6).translate(0, -.75, 0).toNonIndexed(); g.computeVertexNormals();
  const mat = macizo('varying vec3 v, vN; flat varying float vS; void main(){ v=position; vN=normal; vS=float(gl_InstanceID); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    varying vec3 v, vN; flat varying float vS;
    void main(){
      vec3 c; float h=hexa(v.xz);
      if(vN.y>.5){ vec2 j=placas(vec3(v.xz*.98+vS*3.7,vS)); c=graba(.36+.44*j.y,dot(v.xz,vec2(cos(j.y*6.),sin(j.y*6.)))*8.); c=mix(tinta,c,filo(.045,j.x)); c=mix(papel,c,filo(.075,.955-h)); c=mix(tinta,c,filo(.018,abs(.955-h-.085))); }
      else { float y=-v.y, capa=fract(y*2.6+.10*sin(v.x*5.+v.z*4.+vS)), luz=.30+.30*dot(vN,vec3(.55,0.,.8)); c=graba(luz+.18*step(.5,capa),v.y*15.); c=mix(tinta,c,filo(.07,abs(capa-.5))*filo(.07,capa)); c=mix(papel,c,filo(.07,y)); }
      gl_FragColor=vec4(c,1.);
    }`}`, tintes(nivel === 1 ? 'ceniza' : 'tierra', e.corteDeTinta));
  if (nivel === 1 && e.corteDeTinta) { const { hondo, vivo, papel } = mat.uniforms; papel.value.lerp(vivo.value, .35); vivo.value.lerp(hondo.value, .62); } // en planos, la ceniza clara parecía un balón
  const m = new THREE.InstancedMesh(g, mat, celdas.length), o = new THREE.Object3D(), eje = v3(), azar = sembrar(nivel), nace = celdas.map(() => azar() * .09), SALTOS = [[[.42, 1]], [[.46, 1], [.32, .42], [.2, .14]], [[.66, 1], [.34, .28], [.2, .08]]][nivel - 1]; m.frustumCulled = false;
  e.agregar(m, 1.5, (_, s) => {
    celdas.forEach((p, i) => {
      const mira = eje.copy(camara.position).sub(pie).setY(0).normalize(), alto = tope * (1 - .62 * suave(.1, .8, mira.dot(o.position.copy(p).sub(pie).normalize()))); // las de enfrente, más bajas: no tapan al héroe
      let q = paso(s) - nace[i], y = 0; const antes = q < 0;
      for (const [dura, k] of SALTOS) { if (q >= 0 && q < dura) y = alto * k * Math.sin(Math.PI * q / dura) ** (nivel === 3 ? .55 : 1); q -= dura; }
      eje.set(p.z - pie.z, 0, pie.x - p.x).normalize(); o.position.copy(p).setY(antes ? -.2 : .045 + y - .2 * suave(.02, .18, q)); o.quaternion.setFromAxisAngle(eje, inclina * y / tope); o.updateMatrix(); m.setMatrixAt(i, o.matrix); sube(i, y * (nivel === 3 ? 1.35 : 1)); // en arcano salen despedidos de su losa
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

/** Una grieta que une dos casillas. `abre` va de 0 a 4 y `brasa`, de 0 a 1. */
export function grietaGrabada(e: Efectos, de: THREE.Vector3, a: THREE.Vector3, dura: number): { abre: number; brasa: number } {
  const va = { abre: 0, brasa: 0 }, largo = de.distanceTo(a), mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, abre, brasa, largo; uniform vec3 orilla; varying vec2 v;
    void main(){
      float lejos=length(vec2(max(abs(v.x)-largo*.5,0.),v.y)), alcance=.42+.17*abre, k=1.-lejos/alcance; if(k<0.) discard;
      vec2 j=placas(vec3(v*1.05+vec2(4.3,1.9),2.6)); float zig=(abs(fract(v.x*.85+.2)-.5)*4.-1.)*.17+.05*sin(v.x*9.);
      float d=max((.050+.013*abre)*smoothstep(0.,.35,k)-abs(v.y-zig),((.17+.03*abre)*smoothstep(0.,.8,k)-j.x)*.62); if(d<-.030*smoothstep(0.,.40,k)) discard;
      vec3 c=d<0.?orilla:tinta; float hondura=.020; if(d>hondura) c=mix(tinta,hondo,step(.01,brasa)); if(d>hondura+.018) c=mix(c,vivo,step(.30,brasa)); if(d>hondura+.075+.010*sin(v.x*11.-t*6.)) c=mix(c,papel,step(.95,brasa));
      gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes('fuego', e.corteDeTinta), orilla: { value: new THREE.Color(TINTES.ceniza[2]) }, abre: { value: 0 }, brasa: { value: 0 }, largo: { value: largo } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largo + 3.6, 3.6).rotateX(-Math.PI / 2), mat); m.position.lerpVectors(de, a, .5).setY(.045); m.rotation.y = Math.atan2(de.z - a.z, a.x - de.x); m.renderOrder = 1;
  let antes = 0, k = 0;
  e.agregar(m, dura, (_, s) => { k += (va.abre - k) * (1 - Math.exp(-(s - antes) * 16)); antes = s; mat.uniforms.t.value = paso(s); mat.uniforms.abre.value = Math.round(k * 12) / 12 * suave(0, .35, dura - s); mat.uniforms.brasa.value = va.brasa; });
  return va;
}

export type Fauces = { vida?: Vida; radio?: number; alto?: number; n?: number; sombra?: number; de?: number; a?: number; cierra?: number; tarda?: number; dura: number; /** Con planos de tinta en vez de buril. */ seco?: boolean };
/** Colmillos de roca en círculo. Se inclinan de `de` a `a` radianes en el segundo `cierra`: hacia fuera es una corona; hacia dentro, un bocado. */
export function fauces(c: Campo, sitio: () => THREE.Vector3, tinte: Tinte, { radio = .82, alto = 1.15, n = 9, sombra = 0, de = .45, a = -.62, cierra = .22, tarda = .10, dura, vida, seco = false }: Fauces): void {
  const g = new THREE.ConeGeometry(.5, 1, 5, 5).translate(0, .5, 0), pos = g.getAttribute('position'); for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - .62 * pos.getY(i) ** 2 * Math.sign(-a || 1) * .9); // el colmillo se curva hacia donde muerde
  const plano = g.toNonIndexed(); plano.computeVertexNormals();
  plano.setAttribute('ronda', new THREE.Float32BufferAttribute(Array.from({ length: plano.getAttribute('position').count }, (_, i) => { const p = v3().fromBufferAttribute(plano.getAttribute('position') as THREE.BufferAttribute, i), z = p.z + .62 * p.y ** 2 * Math.sign(-a || 1) * .9; return Math.hypot(p.x, z) < .001 ? [0, 0] : [p.x, z]; }).flat(), 2));
  const mat = macizo('attribute vec2 ronda; varying vec3 v, vN; varying float vF; void main(){ v=position; vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 r=mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(ronda.x,0.,ronda.y); vF=dot(r,r)<.000001?1.:abs(dot(normalize(r),normalize(p.xyz))); gl_Position=projectionMatrix*p; }', `${BURIL}${/* glsl */ `
    varying vec3 v, vN; varying float vF; uniform float sombra;
    void main(){ float luz=.38-sombra+.34*dot(normalize(vN),normalize(vec3(.5,.55,.65)))+.42*smoothstep(.45,1.,v.y)-.12*step(v.y,.16)*(1.-seco); vec3 c=graba(clamp(luz,0.,1.),seco>.5?v.x*3.+v.z*3.:v.y*8.+v.x*2.); c=mix(c,tinta,(1.-filo(.022,abs(v.y-.17)))*(1.-seco)); c=mix(tinta,c,filo(.24,vF)); gl_FragColor=vec4(c,1.); }`}`, { ...tintes(tinte, seco), sombra: { value: sombra } });
  const m = new THREE.InstancedMesh(plano, mat, n), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => {
    const p = paso(s), en = sitio(), mira = c.camara.position.clone().sub(en).setY(0).normalize(), sube = suave(0, .18, p + .04) * suave(0, .22, dura - p) * (vida ? (1 - .46 * vida.mengua) * (1 + .3 * vida.late) * (1 - vida.fuera) : 1), t = limitar((p - cierra) / tarda), giro = de + (a - de) * t * t;
    for (let i = 0; i < n; i++) {
      const b = (i + .5) / n * TAU, x = Math.cos(b), z = Math.sin(b), h = alto * (i % 2 ? .72 : 1) * (1 - .42 * suave(0, .9, x * mira.x + z * mira.z));
      o.position.set(en.x + x * radio, en.y - h * (1 - sube) - .03, en.z + z * radio); o.rotation.set(giro, Math.atan2(x, z), 0); o.scale.set(radio * .50 * (9 / n), h, radio * .44); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true; m.visible = sube > .02; seFue(c.efectos, m, vida);
  });
}

/** Una cuerda de ceniza entre dos puntos que se mueven. Sale de `de`, llega a `a` y al final se recoge. */
export function cuerda(e: Efectos, de: () => THREE.Vector3, a: () => THREE.Vector3, llega: number, dura: number, ancho: number): void {
  const mat = macizo(/* glsl */ `uniform vec3 pa, pb; uniform float t, tensa, ancho; varying vec2 v; varying float vL;
    vec3 sitio(float u){ vec3 p=mix(pa,pb,u); float f=sin(3.1416*u)*tensa; p.y+=f*(.42*sin(u*7.-t*13.)-.12); p.z+=f*.34*cos(u*6.-t*11.); return p; }
    void main(){ v=uv; vL=length(pb-pa); vec3 q=sitio(uv.x), r=sitio(uv.x+.02)-q; vec4 p=viewMatrix*vec4(q,1.); vec3 l=cross(mat3(viewMatrix)*r,normalize(p.xyz)); p.xyz+=l/max(length(l),.0001)*(uv.y-.5)*ancho; gl_Position=projectionMatrix*p; }`, `${BURIL}${/* glsl */ `
    varying vec2 v; varying float vL;
    void main(){ float y=abs(v.y*2.-1.), s=fract(v.x*vL*2.6+v.y*.9); vec3 c=mix(papel,vivo,filo(.42,s)); c=mix(c,hondo,filo(.78,s)); c=mix(c,tinta,1.-filo(.09,min(s,1.-s))); c=mix(c,tinta,filo(.74,y));
      if(seco>.5) c=y>.62?tinta:y<.20&&fract(v.x*vL*.9)>.14?vivo*1.25:hondo; // oscura, con una sola línea clara cortada a trechos
      if(y>.96) discard; gl_FragColor=vec4(c,1.); }`}`,
    { ...tintes('ceniza', e.corteDeTinta), pa: { value: v3() }, pb: { value: v3() }, tensa: { value: 1 }, ancho: { value: ancho } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 48, 1), mat); m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => { const p = paso(s), k = limitar(s / llega) * suave(0, .16, dura - s), u = mat.uniforms; u.t.value = p; u.pa.value.copy(de()); u.pb.value.copy(de()).lerp(a(), k); u.tensa.value = 1 - .92 * suave(llega, llega + .16, p); m.visible = k > .02; });
}

/** Una figura sola y hueca, del tamaño de la casilla: quien esté adentro se sigue viendo. `radio` da su silueta según la altura `y`, de 0 a 1, y `encoge`, cuánto baja en su última ronda. */
function hueca(c: Campo, pie: THREE.Vector3, tinte: Tinte, alto: number, dura: number, vida: Vida | undefined, encoge: number, escala: number, radio: string, eje: string, dibujo: string): void {
  const mat = macizo(/* glsl */ `
    uniform float t; varying float vY, vA, vF;
    void main(){
      float y=position.y, a=atan(position.z,position.x), R=${radio}; vec2 e=${eje}; vY=y; vA=a;
      vec3 w=(modelMatrix*vec4(cos(a)*R+e.x,y,sin(a)*R+e.y,1.)).xyz; vF=dot(normalize(vec3(cos(a),-.35,sin(a))),normalize(cameraPosition-w)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`, `${BURIL}uniform float t, mengua; varying float vY, vA, vF; void main(){ vec3 c=vivo; ${dibujo} gl_FragColor=vec4(c,1.); }`, { ...tintes(tinte), ...vital() });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 60, 30, true).translate(0, .5, 0), mat); m.position.copy(pie); m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => {
    const p = paso(s), k = suave(0, .26, p) * suave(0, .28, dura - p), v = vida ? (1 - encoge * vida.mengua) * (1 + .22 * vida.late) * (1 - vida.fuera) : 1, ancho = escala * (.35 + .65 * k * Math.sqrt(v));
    mat.uniforms.t.value = p; vive(mat.uniforms, tinte, vida); m.scale.set(ancho, Math.max(.01, alto * k * v), ancho); m.visible = k * v > .04; seFue(c.efectos, m, vida);
  });
}
/** Un solo remolino. Por delante son cintas con hueco; por detrás, la pared entera. */
const torbellino = (c: Campo, pie: THREE.Vector3, tinte: Tinte, alto: number, dura: number, vida?: Vida, escala = 1) => hueca(c, pie, tinte, alto, dura, vida, .46, escala, '.17+.70*pow(y,1.35)+.035*sin(a*3.+y*9.-t*9.)*y', '.17*y*vec2(sin(y*4.-t*3.4),cos(y*3.4-t*3.4))', /* glsl */ `
  float z=vY*4.6+vA/TAU-t*1.5, f=fract(z), ancho=mix(.60,.50,vY), borde=.965-vY-.03*sin(vA*4.+t*7.); if(borde<0.) discard;
  if(vF>0.){ if(f>ancho&&vY>.10) discard; float raya=fract(vA/TAU*3.+z*.5-t*.9); c=f<ancho*.40?papel:vivo; if(raya<.22&&f>ancho*.40) c=hondo; c=mix(tinta,c,filo(.055,min(f,ancho-f))); c=mix(tinta,c,filo(.16,vF)); }
  else { c=f<.5?hondo:vivo; c=mix(tinta,c,filo(.05,min(abs(f-.5),min(f,1.-f)))); c=mix(tinta,c,filo(.14,-vF)); }
  c=mix(tinta,c,filo(.020,borde));`);
/** Una aureola en llamas que flota por encima de quien esté en la casilla. Detrás, los rayos que deja caer. */
const aureola = (c: Campo, pie: THREE.Vector3, tinte: Tinte, alto: number, radio: number, dura: number, vida?: Vida, escala = 1) => hueca(c, pie, tinte, alto, dura, vida, .06, escala, `mix(.80,${radio.toFixed(2)},smoothstep(0.,.78,y))`, 'vec2(0.)', /* glsl */ `
  float y=vY-.010*sin(t*2.6), q=vA/TAU*9.+.35*sin(vY*22.-t*7.), f=abs(fract(q)-.5)*2., punta=.855+(.125-.080*mengua)*pow(1.-f,.8)*(.70+.30*sin(floor(q)*2.4+t*6.));
  if(y>.80){ float d=y>.855?punta-y:y-.80; if(d<0.) discard; c=y<.850?papel:d<.030?hondo:vivo; c=mix(tinta,c,filo(.007,min(abs(y-.850),d))); }
  else { float s=vA/TAU*12.+.5, i=floor(s), g=abs(fract(s)-.5)*2., par=mod(i,2.), al=((par>.5?.74:.50)+.035*sin(t*5.+i*2.1))*(1.-.60*mengua), an=1.-pow(vY/al,.85); if(vF>-.42||vY>al||g>an) discard; c=g<an*.50?papel:vivo; c=mix(tinta,c,filo(.07,(an-g)*(.5+vY))); }`);

/** Las figuras de un elemento alrededor de la casilla. `parte` se queda solo con las de un lado, y `gajo`, con las de su pedazo. Si es una sola, va detrás de quien esté en medio. */
export function figuras(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number, vida?: Vida, parte = 0, gajo?: Gajo): void {
  if (c.efectos.conCuerpo?.figuras(c, pie, elemento, dura, vida, parte, gajo)) return;
  const { figura, ronda: r } = ASPECTOS[elemento]; if (!r) return;
  const relieve = c.efectos.corteDeTinta ? CORTES[elemento][5] : 1;
  if (c.efectos.corteDeTinta) {
    cintasDeTinta(c.efectos, pie, elemento, dura, vida, parte, gajo);
    if (!relieve) return;
  }
  const [n, radio, altura, ancho, semilla] = r, alto = altura * relieve;
  if (gajo && mitades(gajo)) return apretadas(c, pie, elemento, dura, gajo, vida);
  if (elemento === 'fosa') return fauces(c, () => pie, elemento, { radio, alto, n, de: .35, a: -.55, cierra: .3, dura, vida });
  if (elemento === 'remolino') torbellino(c, pie, elemento, 2.05, dura, vida);
  if (elemento === 'fulgor') return aureola(c, pie, elemento, alto, radio, dura, vida);
  if (n === 1) return recortes(c.efectos, pie, figura!, [{ x: 0, z: 0, alto, ancho, pleno: true }], elemento, dura, .3, () => pie.clone().sub(c.camara.position).setY(0).setLength(radio).add(pie), vida);
  const lista = [...ronda(n, radio, alto, ancho, semilla), ...(elemento === 'fuego' ? ronda(2, .22, .7, .30, 6) : [])].filter((l) => (!parte || l.x * parte > .04) && (!gajo || dentroDe(gajo, Math.atan2(l.z, l.x)) > .1));
  if (lista.length) recortes(c.efectos, pie, figura!, lista, elemento, dura, .3, undefined, vida);
}
const dentroDe = ({ centro, medio }: Gajo, a: number) => medio - Math.abs(Math.atan2(Math.sin(a - centro), Math.cos(a - centro)));
/** Varios en una casilla: de una a tres figuras por gajo. Las que van solas se achican y se paran en el suyo. */
function apretadas(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number, { centro, medio }: Gajo, vida?: Vida): void {
  const { figura, ronda: r } = ASPECTOS[elemento], [, , alto, ancho] = r!, cabe = medio > 1.3 ? 1 : medio > .9 ? .86 : .74, en = (a: number, k: number) => ({ x: Math.cos(centro + a) * k, z: Math.sin(centro + a) * k }), q = en(0, .58), aqui = pie.clone().add(v3(q.x, 0, q.z));
  if (elemento === 'remolino') return torbellino(c, aqui, elemento, 1.45 * cabe, dura, vida, .56 * cabe);
  if (elemento === 'fulgor') return aureola(c, aqui, elemento, 1.55 * cabe, .5, dura, vida, .56 * cabe);
  if (elemento === 'fosa') return fauces(c, () => aqui, elemento, { radio: .42 * cabe, alto: .52 * cabe, n: 6, de: .35, a: -.55, cierra: .3, dura, vida });
  if (elemento === 'eclipse') return recortes(c.efectos, aqui, figura!, [{ x: 0, z: 0, alto: 1.05 * cabe, ancho: .525 * cabe, pleno: true }], elemento, dura, .3, undefined, vida);
  const van = medio > 1.3 ? [-.62, 0, .62] : medio > .9 ? [-.42, .42] : [0], abre = Math.min(1.35, medio);
  recortes(c.efectos, pie, figura!, van.map((a, i) => ({ ...en(a * abre * 1.1, van.length > 2 && i === 1 ? .78 : .64), alto: alto * cabe * (i === 1 && van.length > 1 ? 1.05 : .9), ancho: ancho * Math.sqrt(cabe) * .92, nace: i * .05 })), elemento, dura, .3, undefined, vida);
}
/** El elemento llena la casilla: loseta grabada y pocas figuras, grandes. Un compuesto se ve entero, sin los colores de quienes lo formaron. */
export function siembra(c: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number, vida?: Vida, alto = 0): void {
  if (c.efectos.corteDeTinta) estallidoLocal(c.efectos, pie, elemento, .91, Math.min(dura, .32));
  const { luz = 0 } = ASPECTOS[elemento]; loseta(c.efectos, pie, elemento, dura, 1, true, .35, { vida, alto }); figuras(c, pie, elemento, dura, vida);
  if (luz) c.efectos.arder(() => pie.clone().setY(.9), elemento === 'tierra' ? HUESO : BRASA, luz, dura);
}
