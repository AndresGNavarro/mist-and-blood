import * as THREE from 'three';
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
};
