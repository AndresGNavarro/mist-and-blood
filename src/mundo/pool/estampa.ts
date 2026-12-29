import * as THREE from 'three';
import { RADIO } from '../../reglas/hexagonos.ts';
import type { Campo } from '../campo.ts';
import { BRASA, HUESO, type Efectos } from '../efectos.ts';
import { arco } from '../estelas.ts';
import { limitar, sembrar, suave } from '../ruido.ts';
import { grabar } from '../sellos.ts';
import { TAU, estela, macizo, rafaga, v3, velo } from './base.ts';
import type { Elemento, Pool } from './pool.ts';

type Tinte = Elemento | 'ceniza';
const TINTES: Record<Tinte, [string, string, string]> = { fuego: ['#8d0f0b', '#ee5a12', '#ffd27a'], tierra: ['#26180f', '#7a5230', '#c9a873'], lava: ['#5b0610', '#e02a0c', '#ffab2e'], ceniza: ['#3a3442', '#8d8790', '#eee4d4'] };
const tintes = (t: Tinte) => Object.fromEntries(['hondo', 'vivo', 'papel'].map((n, i) => [n, { value: new THREE.Color(TINTES[t][i]) }]));
// Todo se mueve a doce dibujos por segundo, como animado a mano, y se sombrea con líneas de buril.
const BURIL = /* glsl */ `
  uniform vec3 hondo, vivo, papel;
  float trama(float x,float tono){ float f=fwidth(x), w=f*1.2+.02; return mix(smoothstep(tono-w,tono+w,abs(fract(x)-.5)*2.),1.,max(smoothstep(.16,.34,f),1.-smoothstep(.02,.09,tono))); } // de lejos, color liso y no ruido
  float filo(float e,float x){ float w=fwidth(x)*.75+.0001; return smoothstep(e-w,e+w,x); }
  vec3 graba(float tono,float linea){ vec3 c=mix(vivo,papel,smoothstep(.70,.74,tono)); c=mix(hondo,c,smoothstep(.28,.32,tono)); return mix(tinta,c,trama(linea,clamp(.50-tono*.72,0.,.5))); }
`;
const paso = (s: number) => Math.floor(s * 12) / 12;

const FORMAS = { llama: 0, pena: 1, colada: 2, nube: 3 };
type Recorte = { x: number; z: number; alto: number; ancho: number; nace?: number; va?: number };
/** Recortes de papel que se levantan del suelo y miran siempre a la cámara. */
function recortes(e: Efectos, pie: THREE.Vector3, forma: keyof typeof FORMAS, lista: Recorte[], tinte: Tinte, dura: number, baja = .3): void {
  const g = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0);
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => [l.x, l.z, l.alto, l.ancho])), 4));
  g.setAttribute('dato', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => [l.nace ?? 0, l.va ?? 0])), 2));
  const mat = macizo(/* glsl */ `
    attribute vec4 sitio; attribute vec2 dato; uniform float t, dura, baja; varying vec2 v; flat varying float vS;
    void main(){
      vS=float(gl_InstanceID); v=vec2(position.x,position.y); float s=max(0.,t-dato.x)/.20;
      float sube=s>=1.?1.+.22*exp(-(s-1.)*2.)*cos((s-1.)*5.):s*1.22; sube*=1.-smoothstep(dura-baja,dura-.03,t+fract(vS*.618)*.12);
      vec3 o=modelMatrix[3].xyz, p=o+vec3(sitio.x,0.,sitio.y)*(1.+dato.y*(1.-exp(-3.*max(0.,t-dato.x))));
      float cerca=1.-.38*smoothstep(-.2,.9,dot(normalize(sitio.xy+.0001),normalize(cameraPosition.xz-o.xz))); // enfrente van bajos: nunca tapan a quien está en medio
      vec3 al=normalize(vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z)), lado=vec3(al.z,0.,-al.x);
      p+=lado*position.x*sitio.w*sqrt(cerca)*(.55+.45*min(1.,sube))+vec3(0.,1.,0.)*position.y*sitio.z*cerca*sube-al*position.y*.12;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`, `${BURIL}${/* glsl */ `
    uniform float t, forma; varying vec2 v; flat varying float vS;
    float lengua(vec2 p,float ancho,float alto,float s){ float y=p.y/alto; if(y<0.||y>1.) return -1.; float c=.34*sin(y*5.2-t*7.+s)*y+.16*y*y*sin(s*7.); return ancho*(.18+1.32*pow(max(0.,sin(3.1416*pow(y,.52))),1.15))*(1.-y*.38)-abs(p.x-c)-.02; }
    void main(){
      float d=-1., tono=.6, linea=v.y*18., rizo=0.; vec3 c;
      if(forma<.5){
        float s=vS*2.7; d=max(lengua(v,.42,.96,s),max(lengua(v+vec2(.42,0.),.25,.60,s+2.),lengua(v-vec2(.44,0.),.24,.52,s+4.)));
        tono=d*2.7-v.y*.34+.10; linea=v.x*9.+v.y*5.+sin(v.y*7.-t*6.)*.8;
      } else if(forma<1.5){
        float q=fract(vS*.37)*.5-.25, x=v.x-q*v.y*1.4; float a=min(.60-.24*v.y-.10*step(.55,v.y)-abs(x),(.96-.34*abs(x+.18)-v.y)*1.2), b=min(.34-.12*v.y-abs(v.x+.55),.50-.3*abs(v.x+.45)-v.y), g=min(.30-abs(v.x-.62),.30-.2*abs(v.x-.6)-v.y); d=max(max(a,b),g)-.02;
        float cara=a>b?step(.02+.10*sin(v.y*7.+vS),x):step(-.50,v.x), cima=a>b?step(.74-.30*abs(x+.18),v.y):0.; tono=mix(.62,.26,cara)+.40*cima-.10*step(.5,fract(v.y*1.9+x*.5+vS*.3))*(1.-cima); linea=mix(v.y*13.-x*8.,v.y*18.+x*15.,cara); d=min(d,min(abs(x-.02-.10*sin(v.y*7.+vS))+.012+step(max(b,g),a)*0.+(a>b?0.:1.),d));
      } else if(forma<2.5){
        // Un salpicón: loma, tres lenguas y la gota que se les desprende.
        float pulso=.5+.5*sin(t*5.+vS*2.1), loma=.36*sqrt(max(0.,1.-v.x*v.x*1.25))-v.y; d=loma;
        for(int i=0;i<3;i++){ float f=float(i)-1., h=(.62-.20*abs(f))*(.72+.28*sin(t*5.+vS*2.1+f*1.7)), y=v.y/h, x=v.x-f*(.26+.30*y*y)-.07*sin(y*4.+vS+f*2.)*y; d=max(d,y<1.?.25*pow(1.-y,.75)-abs(x):-1.);
          float cae=fract(t*.9+vS*.37+f*.31); vec2 o=vec2(f*(.52+.2*cae),h+.10+.42*cae-.55*cae*cae); d=max(d,.12*(1.-cae*.5)-length((v-o)*vec2(1.,2.1))); }
        tono=.18+d*3.2+.20*step(.0,.045-abs(length(v-vec2(-.35,.12))-.10)); linea=v.y*13.+v.x*4.;
      } else {
        // Nube de cinco bultos con base recta. Cada bulto lleva su espiral.
        float m=-1., bajo=0.; vec2 cen=vec2(0.); for(int i=0;i<5;i++){ float f=float(i), a=dado(vec3(f,vS,1.)), r=.25+.13*a; vec2 q=vec2(-.60+f*.30,.15+.36*sin(3.1416*(f+.5+.5*(vS-floor(vS*.5)*2.)-.25)/5.)); float k=r-length((v-q)*vec2(1.,1.15)); if(k>m){ m=k; cen=q; bajo=r; } }
        d=min(max(m,min(.66-abs(v.x),.24-v.y)),v.y*1.3);
        vec2 w=v-cen; float g=length(w*vec2(1.,1.15)), a=atan(w.y,w.x), vira=abs(fract(g*6.2-a/TAU-.2*t)-.5); rizo=(1.-filo(.115,vira))*(1.-filo(bajo*.74,g))*step(.0,m);
        tono=.80-.45*smoothstep(.15,.03,v.y); linea=v.y*13.;
      }
      if(d<0.) discard; c=graba(clamp(tono,.0,1.),linea); c=mix(mix(c,tinta,rizo),tinta,1.-filo(.032,d)); gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), forma: { value: FORMAS[forma] }, dura: { value: dura }, baja: { value: baja } });
  const m = new THREE.InstancedMesh(g, mat, lista.length); m.position.copy(pie); m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => { mat.uniforms.t.value = paso(s); });
}
const ronda = (n: number, r: number, alto: number, ancho: number, semilla = 1, mas: Partial<Recorte> = {}): Recorte[] => {
  const azar = sembrar(semilla); return Array.from({ length: n }, (_, i) => { const a = (i + azar() * .5) / n * TAU, k = r * (.85 + .3 * azar()), h = .7 + .6 * azar(); return { x: Math.cos(a) * k, z: Math.sin(a) * k, alto: alto * h, ancho: ancho * (.8 + .4 * h * .5), nace: azar() * .14, ...mas }; });
};

/** Loseta grabada: el motivo del elemento llena la casilla, con marco de tinta. */
function loseta(e: Efectos, pie: THREE.Vector3, tinte: Tinte, dura: number, radio = 1, hexagono = true, sube = .35): void {
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, abre, motivo, hexagono; uniform sampler2D trazos; varying vec2 v;
    void main(){
      float r=length(v), h=mix(r,hexa(v),hexagono), a=atan(v.y,v.x); if(h>.97) discard;
      float corte=abre*1.25-r-.06*sin(a*9.); if(corte<0.) discard;
      vec3 c; float g=r, orden=0.;
      if(motivo<.5){ for(int i=0;i<4;i++){ float f=float(i), n=6.+f*2., q=.88-f*.23, giro=a+(mod(f,2.)*2.-1.)*t*.22, pico=abs(fract(giro/TAU*n)-.5)*2., b=q-.17*pow(pico,.65)-.03*sin(giro*n+t*5.); if(r<b){ orden=f+1.; g=b-r; } }
        c=orden<.5?hondo:orden<1.5?vivo:orden<2.5?papel:orden<3.5?vivo:hondo; c=mix(tinta,c,smoothstep(.018,.03,orden<.5?1.:g)); if(orden<1.5) c=mix(tinta,c,trama(a*13.+r*6.,.34)); }
      else if(motivo<1.5){ vec2 j=placas(vec3(v*2.4,2.)); float n=hexa(v)*5.; float tono=.25+.75*j.y; c=graba(tono,dot(v,vec2(cos(j.y*6.),sin(j.y*6.)))*11.); c=mix(tinta,c,filo(.05,j.x)); float marco=abs(fract(n)-.5); if(n>4.) c=mix(papel,vivo,step(.25,marco)); }
      else if(motivo<2.5){ vec2 q=v*2.5; q.y+=t*.28; float m=9.; vec2 cc=vec2(0.); for(int i=2;i>=-1;i--){ float f=floor(q.y*2.)+float(i); vec2 o=vec2((floor(q.x-mod(f,2.)*.5+.5)+mod(f,2.)*.5),f*.5); float k=length(q-o); if(k<.56){ m=k; cc=o; } }
        float an=m/.56; float s=dado(vec3(cc,3.)); vec3 c1=papel, c2=vivo, c3=hondo; if(s>.30){ c1=vivo; c2=hondo; c3=vivo; } c=mix(c3,tinta,filo(.24,an)); c=mix(c,c2,filo(.29,an)); c=mix(c,tinta,filo(.55,an)); c=mix(c,c1,filo(.60,an)); c=mix(c,tinta,filo(.89,an)); }
      else { float e1=fract(a/TAU*3.+r*1.7-t*.12), e2=fract(a/TAU*3.+r*1.7-t*.12+.5); c=graba(.42+.55*abs(e1-.5)*2.,r*12.); c=mix(tinta,c,smoothstep(.022,.036,min(e1,1.-e1))); float ru=texture2D(trazos,v*.60+.5).g; c=mix(c,papel,ru*step(.42,r)); }
      float marco=min(.97-h,corte); c=mix(papel,c,step(.055,.97-h)); c=mix(tinta,c,smoothstep(.0,.012,abs(.97-h-.058)-.008)); c=mix(tinta,c,smoothstep(.012,.022,marco));
      gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes(tinte), abre: { value: 0 }, motivo: { value: { fuego: 0, tierra: 1, lava: 2, ceniza: 3 }[tinte] }, hexagono: { value: Number(hexagono) }, trazos: { value: grabar('oma') } });
  // Con el lado de arriba en ±z, igual que las casillas.
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), mat); m.position.copy(pie); m.position.y += tinte === 'ceniza' ? .036 : .042; m.scale.setScalar(radio); m.renderOrder = 1;
  e.agregar(m, dura, (_, s) => { const p = paso(s); mat.uniforms.t.value = p; mat.uniforms.abre.value = suave(0, sube, p) * suave(0, .3, dura - p); });
}

/** Un sol grabado que amanece detrás de quien lanza, con su emblema y su anillo de runas. */
function sol(c: Campo, tinte: Tinte, radio: number, dura: number, { alto = 1.45, sube = .5, rayos = 16, atras = 1.6, sigue }: { alto?: number; sube?: number; rayos?: number; atras?: number; sigue?: () => THREE.Vector3 } = {}): void {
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
function estrella(c: Campo, en: THREE.Vector3, radio: number, tinte: Tinte, dura = .42, puntas = 13): void {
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

/** Pincelada de tinta con cuerpo de color y cerdas secas en la cola. */
const PINCEL = `${BURIL}${/* glsl */ `uniform float t, sale; varying vec2 v; varying vec3 vP;
  void main(){
    float y=v.y*2.-1., cerda=dado(vec3(floor(v.y*9.),4.,1.)), seco=.62+.42*cerda; if(v.x>seco || v.x<sale*1.2-.2*cerda) discard;
    float borde=.94-.10*sin(v.x*17.)-.26*v.x*cerda, d=abs(y)/borde; if(d>1.) discard;
    vec3 c=mix(papel,vivo,filo(.24,d)); c=mix(c,hondo,filo(.56,d)); c=mix(c,tinta,filo(.86,d)); gl_FragColor=vec4(c,1.);
  }`}`;
const pincel = (e: Efectos, sigue: () => THREE.Vector3, dura: number, ancho: number, cola: number, tinte: Tinte) => estela(e, sigue, dura, ancho, cola, PINCEL, tintes(tinte));
/** Pincelada que recorre un camino por su cuenta. */
function trazo(e: Efectos, va: (k: number) => THREE.Vector3, dura: number, ancho: number, cola: number, tinte: Tinte): void { let s = 0; const o = new THREE.Object3D(); e.agregar(o, dura, (k) => { s = k; }); pincel(e, () => va(Math.min(1, s + .001)), dura * .97, ancho, cola, tinte); }
/** Un círculo de tinta de una sola pincelada alrededor de los pies. */
const circulo = (e: Efectos, pie: THREE.Vector3, radio: number, dura: number, ancho: number, tinte: Tinte, alto = .12) => trazo(e, (k) => { const a = -k * TAU * 1.08 + 1.2; return v3(pie.x + Math.cos(a) * radio, alto + .05 * Math.sin(a * 3), pie.z + Math.sin(a) * radio); }, dura, ancho, dura * 1.5, tinte);

/** Corazón llameante de estampa antigua. `clavos` son los usos: cada herida enciende uno. */
function corazonGrabado(c: Campo, dura: number, mueve: (m: THREE.Mesh, u: Record<string, THREE.IUniform>, s: number) => void): void {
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
function broquel(c: Campo, giro: number, dura: number, i: number): void {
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
function losas({ efectos: e, camara }: Campo, pie: THREE.Vector3, celdas: THREE.Vector3[], nivel: number, sube: (i: number, y: number) => void): void {
  const tope = [.20, .42, .92][nivel - 1], inclina = [.05, .20, .36][nivel - 1], g = new THREE.CylinderGeometry(RADIO * .955, RADIO * .84, 1.5, 6).translate(0, -.75, 0).toNonIndexed(); g.computeVertexNormals();
  const mat = macizo('varying vec3 v, vN; flat varying float vS; void main(){ v=position; vN=normal; vS=float(gl_InstanceID); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    varying vec3 v, vN; flat varying float vS;
    void main(){
      vec3 c; float h=hexa(v.xz);
      if(vN.y>.5){ vec2 j=placas(vec3(v.xz*.98+vS*3.7,vS)); c=graba(.36+.44*j.y,dot(v.xz,vec2(cos(j.y*6.),sin(j.y*6.)))*8.); c=mix(tinta,c,filo(.045,j.x)); c=mix(papel,c,filo(.075,.955-h)); c=mix(tinta,c,filo(.018,abs(.955-h-.085))); }
      else { float y=-v.y, capa=fract(y*2.6+.10*sin(v.x*5.+v.z*4.+vS)), luz=.30+.30*dot(vN,vec3(.55,0.,.8)); c=graba(luz+.18*step(.5,capa),v.y*15.); c=mix(tinta,c,filo(.07,abs(capa-.5))*filo(.07,capa)); c=mix(papel,c,filo(.07,y)); }
      gl_FragColor=vec4(c,1.);
    }`}`, tintes(nivel === 1 ? 'ceniza' : 'tierra'));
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
function grietaGrabada(e: Efectos, de: THREE.Vector3, a: THREE.Vector3, dura: number): { abre: number; brasa: number } {
  const va = { abre: 0, brasa: 0 }, largo = de.distanceTo(a), mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${BURIL}${/* glsl */ `
    uniform float t, abre, brasa, largo; uniform vec3 orilla; varying vec2 v;
    void main(){
      float lejos=length(vec2(max(abs(v.x)-largo*.5,0.),v.y)), alcance=.42+.17*abre, k=1.-lejos/alcance; if(k<0.) discard;
      vec2 j=placas(vec3(v*1.05+vec2(4.3,1.9),2.6)); float zig=(abs(fract(v.x*.85+.2)-.5)*4.-1.)*.17+.05*sin(v.x*9.);
      float d=max((.050+.013*abre)*smoothstep(0.,.35,k)-abs(v.y-zig),((.17+.03*abre)*smoothstep(0.,.8,k)-j.x)*.62); if(d<-.030*smoothstep(0.,.40,k)) discard;
      vec3 c=d<0.?orilla:tinta; float hondura=.020; if(d>hondura) c=mix(tinta,hondo,step(.01,brasa)); if(d>hondura+.018) c=mix(c,vivo,step(.30,brasa)); if(d>hondura+.075+.010*sin(v.x*11.-t*6.)) c=mix(c,papel,step(.95,brasa));
      gl_FragColor=vec4(c,1.);
    }`}`, { ...tintes('fuego'), orilla: { value: new THREE.Color(TINTES.ceniza[2]) }, abre: { value: 0 }, brasa: { value: 0 }, largo: { value: largo } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largo + 3.6, 3.6).rotateX(-Math.PI / 2), mat); m.position.lerpVectors(de, a, .5).setY(.045); m.rotation.y = Math.atan2(de.z - a.z, a.x - de.x); m.renderOrder = 1;
  let antes = 0, k = 0;
  e.agregar(m, dura, (_, s) => { k += (va.abre - k) * (1 - Math.exp(-(s - antes) * 16)); antes = s; mat.uniforms.t.value = paso(s); mat.uniforms.abre.value = Math.round(k * 12) / 12 * suave(0, .35, dura - s); mat.uniforms.brasa.value = va.brasa; });
  return va;
}

type Fauces = { radio?: number; alto?: number; n?: number; sombra?: number; de?: number; a?: number; cierra?: number; tarda?: number; dura: number };
/** Colmillos de roca en círculo. Se inclinan de `de` a `a` radianes en el segundo `cierra`: hacia fuera es una corona; hacia dentro, un bocado. */
function fauces(c: Campo, sitio: () => THREE.Vector3, tinte: Tinte, { radio = .82, alto = 1.15, n = 9, sombra = 0, de = .45, a = -.62, cierra = .22, tarda = .10, dura }: Fauces): void {
  const g = new THREE.ConeGeometry(.5, 1, 5, 5).translate(0, .5, 0), pos = g.getAttribute('position'); for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - .62 * pos.getY(i) ** 2 * Math.sign(-a || 1) * .9); // el colmillo se curva hacia donde muerde
  const plano = g.toNonIndexed(); plano.computeVertexNormals();
  plano.setAttribute('ronda', new THREE.Float32BufferAttribute(Array.from({ length: plano.getAttribute('position').count }, (_, i) => { const p = v3().fromBufferAttribute(plano.getAttribute('position') as THREE.BufferAttribute, i), z = p.z + .62 * p.y ** 2 * Math.sign(-a || 1) * .9; return Math.hypot(p.x, z) < .001 ? [0, 0] : [p.x, z]; }).flat(), 2));
  const mat = macizo('attribute vec2 ronda; varying vec3 v, vN; varying float vF; void main(){ v=position; vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 r=mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(ronda.x,0.,ronda.y); vF=dot(r,r)<.000001?1.:abs(dot(normalize(r),normalize(p.xyz))); gl_Position=projectionMatrix*p; }', `${BURIL}${/* glsl */ `
    varying vec3 v, vN; varying float vF; uniform float sombra;
    void main(){ float luz=.38-sombra+.34*dot(normalize(vN),normalize(vec3(.5,.55,.65)))+.42*smoothstep(.45,1.,v.y)-.12*step(v.y,.16); vec3 c=graba(clamp(luz,0.,1.),v.y*8.+v.x*2.); c=mix(c,tinta,(1.-filo(.022,abs(v.y-.17)))); c=mix(tinta,c,filo(.24,vF)); gl_FragColor=vec4(c,1.); }`}`, { ...tintes(tinte), sombra: { value: sombra } });
  const m = new THREE.InstancedMesh(plano, mat, n), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => {
    const p = paso(s), en = sitio(), mira = c.camara.position.clone().sub(en).setY(0).normalize(), sube = suave(0, .18, p + .04) * suave(0, .22, dura - p), t = limitar((p - cierra) / tarda), giro = de + (a - de) * t * t;
    for (let i = 0; i < n; i++) {
      const b = (i + .5) / n * TAU, x = Math.cos(b), z = Math.sin(b), h = alto * (i % 2 ? .72 : 1) * (1 - .42 * suave(0, .9, x * mira.x + z * mira.z));
      o.position.set(en.x + x * radio, en.y - h * (1 - sube) - .03, en.z + z * radio); o.rotation.set(giro, Math.atan2(x, z), 0); o.scale.set(radio * .50 * (9 / n), h, radio * .44); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true; m.visible = sube > .02;
  });
}

/** Una cuerda de ceniza entre dos puntos que se mueven. Sale de `de`, llega a `a` y al final se recoge. */
function cuerda(e: Efectos, de: () => THREE.Vector3, a: () => THREE.Vector3, llega: number, dura: number, ancho: number): void {
  const mat = macizo(/* glsl */ `uniform vec3 pa, pb; uniform float t, tensa, ancho; varying vec2 v; varying float vL;
    vec3 sitio(float u){ vec3 p=mix(pa,pb,u); float f=sin(3.1416*u)*tensa; p.y+=f*(.42*sin(u*7.-t*13.)-.12); p.z+=f*.34*cos(u*6.-t*11.); return p; }
    void main(){ v=uv; vL=length(pb-pa); vec3 q=sitio(uv.x), r=sitio(uv.x+.02)-q; vec4 p=viewMatrix*vec4(q,1.); vec3 l=cross(mat3(viewMatrix)*r,normalize(p.xyz)); p.xyz+=l/max(length(l),.0001)*(uv.y-.5)*ancho; gl_Position=projectionMatrix*p; }`, `${BURIL}${/* glsl */ `
    varying vec2 v; varying float vL;
    void main(){ float y=abs(v.y*2.-1.), s=fract(v.x*vL*2.6+v.y*.9); vec3 c=mix(papel,vivo,filo(.42,s)); c=mix(c,hondo,filo(.78,s)); c=mix(c,tinta,1.-filo(.09,min(s,1.-s))); c=mix(c,tinta,filo(.74,y)); if(y>.96) discard; gl_FragColor=vec4(c,1.); }`}`,
    { ...tintes('ceniza'), pa: { value: v3() }, pb: { value: v3() }, tensa: { value: 1 }, ancho: { value: ancho } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 48, 1), mat); m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => { const p = paso(s), k = limitar(s / llega) * suave(0, .16, dura - s), u = mat.uniforms; u.t.value = p; u.pa.value.copy(de()); u.pb.value.copy(de()).lerp(a(), k); u.tensa.value = 1 - .92 * suave(llega, llega + .16, p); m.visible = k > .02; });
}

/** El elemento llena la casilla: loseta grabada y pocas figuras, grandes. */
function siembra({ efectos: e }: Campo, pie: THREE.Vector3, elemento: Elemento, dura: number): void {
  loseta(e, pie, elemento, dura);
  if (elemento === 'fuego') recortes(e, pie, 'llama', [...ronda(6, .70, 1.05, .40, 4), ...ronda(2, .22, .7, .30, 6)], 'fuego', dura);
  else if (elemento === 'tierra') recortes(e, pie, 'pena', ronda(6, .70, .92, .36, 5), 'tierra', dura);
  else recortes(e, pie, 'colada', ronda(5, .68, .86, .34, 7), 'lava', dura);
  e.arder(() => pie.clone().setY(.9), elemento === 'tierra' ? HUESO : BRASA, elemento === 'tierra' ? 3 : 7, dura);
}

/** Tinta, papel y fuego: el elemento es un grabado que cobra vida. */
export const estampa: Pool = {
  nombre: 'Estampa', idea: 'El elemento es un grabado que cobra vida: tinta, buril y recortes que se levantan.', tardaArea: .3, encuadre: .94,
  conjura(c, nivel, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    sol(c, 'ceniza', 1.25 + .42 * nivel, dura + .35 + .25 * nivel, { sube: dura * .7, rayos: 8 + 4 * nivel }); loseta(e, pie, 'ceniza', dura + 1.3, .75 + .32 * nivel, false, dura * .8);
    circulo(e, pie, .8 + .34 * nivel, dura * .9, .22 + .08 * nivel, nivel === 3 ? 'lava' : 'ceniza'); e.arder(() => pie.clone().setY(1.4), HUESO, 2 * nivel, dura + .3);
  },
  brota(c, nivel) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), golpe = yo.maza.setY(.35);
    // Una cosa a la vez: golpe y luego nube. Cada capa deja ver la siguiente.
    estrella(c, golpe, .55 + .36 * nivel, nivel === 3 ? 'lava' : 'ceniza'); if (nivel > 1) rafaga(e, golpe, HUESO, 2.1 + .35 * nivel, .3, .44);
    recortes(e, pie, 'nube', ronda(3 + nivel, 1.0 + .12 * nivel, .52 + .12 * nivel, .46 + .10 * nivel, 3, { va: .3 + .22 * nivel }), 'ceniza', nivel === 3 ? .8 : 1.0);
    if (nivel < 3) c.despues(.1, () => trazo(e, (k) => { const a = 2.1 + k * TAU * .95; return v3(pie.x + Math.cos(a) * 1.3, .12 + .2 * nivel * k, pie.z + Math.sin(a) * 1.3); }, .7, .24, .45, 'ceniza'));
  },
  rastro(c, pie, elemento, dura) { siembra(c, pie, elemento, dura); },
  escudo(c, piezas, dura) { [[0], [-.56, .56], [-1.08, 0, 1.08]][piezas - 1].forEach((giro, i) => c.despues(i * .1, () => broquel(c, giro, dura - i * .1, i + piezas))); circulo(c.efectos, c.yo.raiz.position.clone(), 1.3, .4, .2, 'fuego', .5); },
  area(c, pie, celdas) {
    const { efectos: e } = c; rafaga(e, pie.clone().setY(1), BRASA, 4.4, .32, .5); e.alumbrar(pie.clone().setY(1.2), BRASA, 24, .8);
    celdas.forEach((p, i) => c.despues(.03 + i * .05, () => { loseta(e, p, 'lava', 1.45, 1, true, .2); recortes(e, p, 'colada', ronda(3, .48, 1.1, .46, i + 9), 'lava', 1.3); }));
  },
  terreno(c, pie, elemento, dura) { siembra(c, pie, elemento, dura); estrella(c, pie.clone().setY(.3), .9, elemento, .3, 9); },
  carga(c, furia, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    sol(c, 'lava', 1.5 + .24 * furia, dura + .5, { sube: dura * .55, rayos: 12 + 4 * furia }); loseta(e, pie, 'lava', dura + .45, .95 + .14 * furia, false, .5);
    circulo(e, pie, 1.15 + .12 * furia, .5, .3, 'fuego'); for (let i = 0; i < Math.max(1, furia); i++) c.despues(.35 + i * .13, () => trazo(e, (k) => { const a = i * 2.2 + k * 3.4, r = 1.35 * (1 - k); return yo.maza.add(v3(Math.cos(a) * r, .8 * r * Math.sin(a * 1.3), Math.sin(a) * r)); }, .45, .2, .3, 'fuego'));
    c.despues(dura - .24, () => pincel(e, () => yo.maza, .34, .50 + .10 * furia, .32, 'fuego')); e.arder(() => yo.maza, BRASA, 7 + 3 * furia, dura + .1, dura * .6, .1);
  },
  lanza(c, blanco, vuelo, furia) {
    const { yo, efectos: e } = c, va = arco(yo.maza, blanco, .55), tam = .42 + .09 * furia; let k = 0;
    corazonGrabado(c, vuelo, (m, u, s) => { k = limitar(s / vuelo); m.position.copy(va(k)); m.scale.setScalar(tam); m.rotateZ(-.5 + .9 * k); u.late.value = .6; u.clavos.value = furia; u.arde.value = 1.2; });
    pincel(e, () => va(k), vuelo, tam * 1.5, .24, 'lava'); e.arder(() => va(k), BRASA, 11, vuelo, .02, .02);
  },
  impacto(c, pie, en, furia) {
    const { efectos: e } = c; estrella(c, en, 1.2 + .24 * furia, 'fuego', .46, 11 + 2 * furia); rafaga(e, en, BRASA, 2.5 + .1 * furia, .32, .46); loseta(e, pie, 'lava', 1.9, 1.02 + .12 * furia, false, .2);
    c.despues(.12, () => recortes(e, pie, 'llama', ronda(5 + furia, .95 + .05 * furia, 1.1 + .30 * furia, .38 + .05 * furia, 21, { va: .12 }), 'fuego', 1.55));
    if (furia > 1) sol(c, 'fuego', 1.25 + .3 * furia, 1.2, { alto: 1.7, sube: .22, rayos: 20, atras: 2.1, sigue: () => pie }); e.alumbrar(en, BRASA, 14 + 6 * furia, .7);
  },
  baja(c, m, dura) {
    const { yo, efectos: e } = c, pie = m.raiz.position.clone(); estrella(c, pie.clone().setY(1.1), 1.15, 'ceniza', .4); recortes(e, pie, 'nube', ronda(4, .5, .95, .56, 11, { va: .3 }), 'ceniza', dura * .7); loseta(e, pie, 'ceniza', dura, .8, false, .2);
    c.despues(.12, () => { m.raiz.visible = false; });
    for (let i = 0; i < 3; i++) c.despues(.25 + i * .22, () => { const de = pie.clone().setY(.5 + .5 * i); trazo(e, (k) => { const q = de.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), a = i * 2.1 + k * 7, r = .55 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(a) * r, .5 * r + r * Math.sin(a), Math.sin(a) * r)); }, dura * .52, .26, .5, i === 1 ? 'fuego' : 'ceniza'); });
  },
  corazon(c, dura) {
    const { yo, efectos: e } = c; let late = 0, antes = 0, clavos = 0, vive = 1; const sitio = v3();
    corazonGrabado(c, dura, (m, u, s) => { const dt = s - antes; antes = s; late = late * Math.exp(-dt * 6); const k = suave(0, .5, paso(s)) * vive; sitio.copy(yo.raiz.position).setY(1.5 + 1.28 * k); m.position.copy(sitio); m.scale.setScalar(.72 * k + .0001); u.late.value = .5 * Math.max(0, Math.sin(paso(s) * 5.2)) ** 4 + late; u.clavos.value = clavos; u.arde.value = .5 + .3 * clavos; });
    e.arder(() => sitio, BRASA, 6, dura, .6, .3); circulo(e, yo.raiz.position.clone(), 1.05, .5, .22, 'lava');
    return {
      cura() { late = 1; yo.ardor?.aliviar(); circulo(e, yo.raiz.position.clone(), .95, .5, .24, 'ceniza', .3); trazo(e, (k) => { const a = k * 9; return sitio.clone().lerp(yo.pecho, k).add(v3(Math.cos(a) * .5 * (1 - k), 0, Math.sin(a) * .5 * (1 - k))); }, .5, .2, .3, 'fuego'); },
      hiere(uso) {
        late = 1.6; clavos = uso + 1; yo.ardor?.latir(); yo.ardor?.hasta((uso + 1) / 3); const pie = yo.raiz.position.clone();
        estrella(c, yo.pecho.add(v3(.35, 0, .2)), .7 + .15 * uso, 'fuego', .32, 11); rafaga(e, yo.pecho, BRASA, 2.3 + .2 * uso, .3, .54); loseta(e, pie, 'lava', 1.3, .95 + .12 * uso, false, .2); recortes(e, pie, 'llama', ronda(4 + uso, .98, .7 + .28 * uso, .32, 30 + uso), 'fuego', 1.05);
      },
      fin() { vive = 0; estrella(c, sitio.clone(), 1.45, 'lava', .5, 15); rafaga(e, sitio.clone(), BRASA, 2.6, .32, .5); sol(c, 'fuego', 2.1, 1.3, { sube: .2, rayos: 24 }); recortes(e, yo.raiz.position.clone(), 'nube', ronda(5, 1.05, .8, .54, 41, { va: .4 }), 'ceniza', 1.2); e.alumbrar(sitio, BRASA, 22, .8); },
    };
  },
  grieta(c, a, dura) {
    const { yo, efectos: e } = c, de = yo.raiz.position.clone(), va = grietaGrabada(e, de, a, dura), medio = de.clone().lerp(a, .5);
    return {
      sacude(i, furia) {
        va.abre = i + 1; va.brasa = furia / 3; estrella(c, medio.clone().setY(.35), .8 + .12 * i, i ? 'fuego' : 'ceniza', .34, 11);
        for (const p of [de, a]) circulo(e, p, .95 + .10 * i, .34, .22, 'ceniza');
        if (i === 0) recortes(e, medio, 'nube', ronda(4, .8, .5, .42, 17, { va: .35 }), 'ceniza', .8);
      },
      // Cada punto de vida perdido vuelve como Furia: sale de la grieta y entra al pecho.
      sube() { trazo(e, (k) => { const q = medio.clone().setY(.1).lerp(yo.pecho, k * k * (3 - 2 * k)), r = .5 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(k * 7) * r, .5 * r, Math.sin(k * 7) * r)); }, .42, .26, .4, 'fuego'); yo.ardor?.latir(1.2); },
      fin() { sol(c, 'fuego', 1.9, 1.5, { sube: .24, rayos: 20 }); rafaga(e, yo.pecho, BRASA, 2.5, .32, .52); circulo(e, de, 1.25, .5, .3, 'fuego'); },
    };
  },
  tiembla(c, celdas, nivel, sube) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), tinte = nivel === 1 ? 'ceniza' : 'tierra';
    estrella(c, pie.clone().setY(.75), .8 + .42 * nivel, tinte, .42, 11 + 2 * nivel); if (nivel > 1) rafaga(e, pie.clone().setY(.6), HUESO, 3.2 + .4 * nivel, .32, .5);
    losas(c, pie, celdas, nivel, sube); circulo(e, pie, 1.05 + .12 * nivel, .45, .2 + .07 * nivel, tinte);
    // Las nubes salen por fuera, cuando las losas ya cayeron.
    c.despues(nivel === 3 ? .55 : .34, () => recortes(e, pie, 'nube', ronda(4 + 2 * nivel, 2.5, .34 + .16 * nivel, .40 + .10 * nivel, 13, { va: .12 + .05 * nivel }), 'ceniza', .95));
  },
  ventaja(c) { sol(c, 'tierra', 1.75, 1.5, { sube: .25, rayos: 16 }); circulo(c.efectos, c.yo.raiz.position.clone(), 1.2, .5, .26, 'tierra', .3); },
  boca(c, nivel, dura) { const pie = c.yo.raiz.position.clone(); fauces(c, () => pie, 'ceniza', { radio: .94 + .05 * nivel, alto: .74 + .15 * nivel, n: 7 + nivel, sombra: .30, de: -.35, a: .42, cierra: .16, tarda: .3, dura }); },
  muerde(c, pie, elemento, nivel) {
    const { efectos: e } = c; loseta(e, pie, elemento, 1.15, 1, true, .14); fauces(c, () => pie, elemento, { alto: 1.35 + .15 * nivel, n: 8, dura: .95, cierra: .16 });
    c.despues(.24, () => { estrella(c, pie.clone().setY(1.05), 1.05, elemento, .36, 11); rafaga(e, pie.clone().setY(1.05), BRASA, 1.6, .3, .6); });
  },
  cura(c, de, nivel, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), n = 2 + nivel;
    for (let i = 0; i < n; i++) c.despues(i * dura * .11, () => {
      const b = i * 2.4 + .8, sale = de.length ? de[i % de.length].clone().setY(.6 + .35 * (i % 3)) : pie.clone().add(v3(Math.cos(b) * 1.25, .05, Math.sin(b) * 1.25));
      trazo(e, (k) => { const q = sale.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), g = b + k * 5, r = .5 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(g) * r, .45 * r, Math.sin(g) * r)); }, dura * .58, .22 + .02 * nivel, .45, i % 2 ? 'fuego' : 'ceniza');
    });
    c.despues(dura, () => { sol(c, 'ceniza', 1.2 + .22 * nivel, 1.35, { sube: .2, rayos: 8 + 4 * nivel }); circulo(e, pie, 1.0, .5, .24, 'ceniza', .3); yo.ardor?.aliviar(); });
  },
  traga(c, m, camino, llega, dura) {
    const { yo, efectos: e } = c, sitio = () => m.raiz.position.clone(), agarre = () => sitio().setY(.85);
    cuerda(e, () => yo.maza, agarre, llega, dura, .20); c.despues(llega, () => { estrella(c, agarre(), .85, 'ceniza', .34, 11); fauces(c, sitio, 'ceniza', { radio: .72, alto: .85, n: 8, cierra: .12, a: -.5, dura: dura - llega }); });
    // El suelo gira en cada casilla por la que lo arrastra.
    [sitio(), ...camino].forEach((p, i) => c.despues(llega + i * .16, () => loseta(e, p, 'ceniza', dura - llega - .1 * (camino.length - i), .98, true, .25)));
  },
};
