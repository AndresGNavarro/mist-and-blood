import * as T from 'three';
import type { Simple, Terreno } from '../../reglas/losetas.ts';
import type { Campo } from '../campo.ts';
import { limitar, suave } from '../ruido.ts';
import { macizo, v3, velo, type Pintura } from './base.ts';
import { ASPECTOS } from './elementos.ts';
import { TINTES, type Tinte } from './grabado.ts';
import { PALETAS, type Paleta } from './trazosTinta.ts';

/** Las piezas del Cronista en Corte de tinta: hojas arrancadas, cintas, olas, lenguas y letras. `grimorio` las combina en cada momento de sus cartas. */

const claro = (hex: string, f: number) => new T.Color(hex).multiplyScalar(f);
const PROPIAS: Partial<Record<Terreno, Paleta>> = { fuego: PALETAS.fuego, lava: PALETAS.lava, tierra: PALETAS.tierra, lodo: [new T.Color(0.022, 0.012, 0.007), new T.Color(0.068, 0.035, 0.018), new T.Color(0.2, 0.115, 0.062)], aire: [new T.Color(0.02, 0.2, 0.24), new T.Color(0.1, 0.62, 0.62), new T.Color(0.72, 1.12, 1.02)], incendio: [new T.Color(0.4, 0.02, 0.004), new T.Color(1.6, 0.42, 0.02), new T.Color(2, 1.6, 0.66)] };
/** Sin elemento, sus trazos son de la tinta del libro. */
export const TINTA_LIBRO: Tinte = 'obsidiana';
/** Barro sin cocer: opaco, para que las letras manden. */
export const BARRO: Paleta = [new T.Color(0.05, 0.022, 0.011), new T.Color(0.15, 0.068, 0.031), new T.Color(0.24, 0.12, 0.058)];
export const tinteDe = (t: Terreno | null): Tinte => t ?? TINTA_LIBRO;
export function paleta(t: Terreno | null): Paleta {
  const propia = t && PROPIAS[t];
  if (propia) return propia;
  const [a, b, c] = TINTES[tinteDe(t)];
  return [claro(a, 0.9), claro(b, 1.25), claro(c, 1.42)];
}
/** El color plano de los fotogramas de impacto. */
export const acento = (t: Terreno | null) => new T.Color(t ? ASPECTOS[t].tinte[1] : '#5a5cd0');

type U = Record<string, T.IUniform>;
const colores = (p: Paleta, q: Paleta = p): U => ({ hondo: { value: p[0] }, vivo: { value: p[1] }, claro: { value: p[2] }, hondo2: { value: q[0] }, vivo2: { value: q[1] }, claro2: { value: q[2] } });
const COLOR = 'uniform vec3 hondo,vivo,claro,hondo2,vivo2,claro2;';
/** Una franja que sigue un camino y siempre da el ancho a la cámara. */
const CINTA = /* glsl */ `
  vec4 cinta(vec3 a,vec3 b,float w){
    vec4 p=modelViewMatrix*vec4(a,1.), q=modelViewMatrix*vec4(b,1.);
    vec2 d=q.xy-p.xy; d/=max(length(d),.0001);
    p.xy+=vec2(-d.y,d.x)*w;
    return projectionMatrix*p;
  }`;
/** Los planos de un trazo: orillas de tinta, tres colores y cerdas secas. */
const TRAZO = /* glsl */ `${COLOR}
  vec3 trazo(vec2 v,vec3 a,vec3 b,vec3 c){
    float y=v.y+.05*sin(31.*v.x)+.028*sin(83.*v.x);
    if(y<.03||y>.97||(y>.80&&fract(9.*y+2.*v.x)<.34))discard;
    return y<.16||y>.88?tinta:y<.36?a:y<.62?b:c;
  }`;
const paso = (s: number) => Math.floor(s * 18) / 18;

type Traza = { n?: number; seg?: [number, number]; u?: U; datos?: Record<string, [number, number[]]>; orden?: number; solido?: boolean; mueve?: (m: T.InstancedMesh, u: U, s: number, k: number) => void };
/** Una sola llamada de dibujo con varias franjas. `t` avanza a dieciocho dibujos por segundo y `k`, de 0 a 1. */
function traza(c: Campo, en: T.Vector3, dura: number, vertice: string, fragmento: string, { n = 1, seg = [36, 1], u = {}, datos = {}, orden = 4, solido = false, mueve }: Traza) {
  const g = new T.PlaneGeometry(1, 1, ...seg), uu: U = { k: { value: 0 }, dura: { value: dura }, ...u };
  for (const [nombre, [tam, valores]] of Object.entries(datos)) g.setAttribute(nombre, new T.InstancedBufferAttribute(new Float32Array(valores), tam));
  const cabeza = 'uniform float t,k,dura;\n', mat: Pintura = (solido ? macizo : velo)(cabeza + CINTA + vertice, cabeza + TRAZO + fragmento, uu);
  const m = new T.InstancedMesh(g, mat, n);
  m.position.copy(en);
  m.frustumCulled = false;
  m.renderOrder = orden;
  c.efectos.agregar(m, dura, (k, s) => {
    mat.uniforms.k.value = k;
    mat.uniforms.t.value = paso(s);
    mueve?.(m, mat.uniforms, s, k);
  });
  return mat.uniforms;
}

// ---------- hojas y letras ----------
/** Los signos con que escribe: el triángulo de cada elemento, el sol y la luna. `n` sigue el orden de SIMPLES. */
const SIGNO = /* glsl */ `
  float raya(vec2 p,vec2 a,vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
  float signo(vec2 p,float n){
    if(n>3.5&&n<4.5) return min(abs(length(p)-.62),length(p)*.55);
    if(n>4.5) return abs(max(length(p)-.66,.56-length(p-vec2(.30,.14))));
    bool baja=n>.5&&n<2.5; float barra=step(1.5,n); if(baja) p.y=-p.y;
    vec2 a=vec2(0.,.72), b=vec2(-.70,-.48), c=vec2(.70,-.48);
    float d=min(raya(p,a,b),min(raya(p,b,c),raya(p,c,a)));
    return barra>.5?min(d,raya(p,vec2(-.62,.10),vec2(.62,.10))):d;
  }`;
/** Papel arrancado: orilla rota, renglones y un margen de color. `q` va de 0 a 1. */
const PAPEL = /* glsl */ `
  vec3 papel(vec2 q,float semilla){
    float roto=.94+.030*sin(q.x*23.+semilla)+.022*sin(q.x*57.);
    if(q.y>roto||q.x<.03+.012*sin(q.y*41.+semilla)||q.x>.97||q.y<.03)discard;
    vec3 c=vec3(.70,.59,.40);
    if(min(min(q.x-.03,.97-q.x),min(q.y-.03,roto-q.y))<.035)return tinta;
    float r=q.y*8., f=fract(r), i=floor(r);
    if(f>.34&&f<.62&&q.x>.16&&q.x<.62+.28*dado(vec3(i,semilla,1.))&&dado(vec3(floor(q.x*13.),i,semilla))>.22)c=tinta;
    return q.x<.12?vivo:c;
  }`;
/** Hojas que salen del libro, giran alrededor de quien recita y terminan en su mano. */
export function hojas(c: Campo, n: number, dura: number, p: Paleta, { radio = 0.75, tam = 1, llega = () => c.yo.mano, sale = () => c.yo.libro }: { radio?: number; tam?: number; llega?: () => T.Vector3; sale?: () => T.Vector3 } = {}): void {
  const pie = c.yo.raiz.position.clone();
  traza(c, pie, dura, /* glsl */ `
    uniform vec3 libro,punta; uniform float radio,tam; varying vec2 v; flat varying float semilla;
    void main(){
      float i=float(gl_InstanceID); vec3 z=dado3(vec3(i*1.7,2.3,6.1)); semilla=i;
      float s=clamp((k-.34*z.y)/.66,0.,1.), a=i*2.4+s*(4.6+2.*z.x), o=sin(3.14159*s);
      vec3 q=mix(libro,punta,s*s)+vec3(cos(a),0.,sin(a))*radio*(.72+.5*z.x)*o; q.y+=o*(.12+.75*z.z);
      float b=s*8.+i, h=.7*sin(b*.6+i); vec2 e=position.xy*vec2(.24,.33)*tam*(.75+.5*z.z)*smoothstep(0.,.16,s)*smoothstep(1.,.82,s);
      vec3 w=vec3(e.x,e.y*cos(h),e.y*sin(h)+.09*sin(uv.y*3.1+b)*tam); w.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*w.xz;
      v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(q+w,1.);
    }`, /* glsl */ `${PAPEL} varying vec2 v; flat varying float semilla; void main(){ gl_FragColor=vec4(papel(v,semilla),1.); }`,
    { n, seg: [1, 6], solido: true, u: { ...colores(p), libro: { value: v3() }, punta: { value: v3() }, radio: { value: radio }, tam: { value: tam } }, mueve: (_, u) => { u.libro.value.copy(sale()).sub(pie); u.punta.value.copy(llega()).sub(pie); } });
}
/** Una hoja suelta cae a la casilla y se deshace en su signo. */
export function hojaQueCae(c: Campo, de: T.Vector3, pie: T.Vector3, cual: Simple | null, p: Paleta, dura = 0.42): void {
  traza(c, pie, dura, /* glsl */ `
    uniform vec3 de; varying vec2 v;
    void main(){ float s=k*k, b=k*5.; vec3 q=mix(de,vec3(0.,.12,0.),s); q.x+=.24*sin(b)*(1.-s); vec2 e=position.xy*vec2(.34,.44)*(1.+.7*s); float h=mix(.4+.6*sin(b),1.5708,s);
      vec3 w=vec3(e.x,e.y*cos(h),-e.y*sin(h)); v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(q+w,1.); }`, /* glsl */ `${PAPEL}${SIGNO}
    uniform float cual; varying vec2 v; void main(){ vec3 c=papel(v,3.); if(cual>=0.){ c=v.x<.12?vivo:vec3(1.05,.93,.70); float d=signo((v-.5)*vec2(2.3,3.),cual); if(d<.15)c=d<.09?vivo:tinta; } gl_FragColor=vec4(c,1.); }`,
    { seg: [1, 1], solido: true, u: { ...colores(p), cual: { value: cual ? ORDEN.indexOf(cual) : -1 }, de: { value: de.clone().sub(pie) } } });
}
const ORDEN: Simple[] = ['fuego', 'agua', 'tierra', 'aire', 'luz', 'oscuridad'];

export type Pagina = { escribe: number; ata: number; brilla: number; signos: (Simple | null)[] };
/** Una página grande donde la tinta se escribe sola: renglones, uno o dos signos, y el lazo que los ata. `mueve` la coloca. */
export function pagina(c: Campo, dura: number, signos: Simple[], mueve: (m: T.Object3D, s: number, va: Pagina) => void, blanca = false): Pagina {
  const va: Pagina = { escribe: 0, ata: 0, brilla: 0, signos: [...signos] }, mat = macizo(/* glsl */ `
    uniform float t; varying vec2 v; void main(){ v=uv; vec3 p=position; p.z+=.10*sin(uv.y*3.+t*2.4)+.05*sin(uv.x*4.-t*2.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, /* glsl */ `${COLOR}${SIGNO}
    uniform float t,escribe,ata,brilla,blanca; uniform vec2 signos; varying vec2 v;
    void main(){
      vec2 q=v; if(!gl_FrontFacing)q.x=1.-q.x; float roto=.955+.018*sin(q.x*21.)+.014*sin(q.x*53.), lado=.03+.008*sin(q.y*37.);
      if(q.y>roto||q.x<lado||q.x>1.-lado||q.y<.03)discard;
      vec3 c=mix(vec3(.56,.45,.29),vec3(1.4,1.2,.85),brilla); float marco=min(min(q.x-lado,1.-lado-q.x),min(q.y-.03,roto-q.y));
      vec2 p=(q-vec2(.5,.52))*vec2(2.,2.7); float dos=step(0.,signos.y);
      if(signos.x<0.&&blanca<.5){ float r=(1.-q.y)*7., i=floor(r), f=fract(r); if(i>0.&&i<6.&&q.x>.14&&q.x<.86&&(i-1.+q.x)/5.<escribe){ float y=.5+.24*sin(q.x*46.+i*2.)*sin(q.x*17.+i); if(abs(f-y)<.13)c=tinta; } }
      if(signos.x>=0.) for(int j=0;j<2;j++){
        float n=j<1?signos.x:signos.y; if(n<0.)continue;
        vec2 w=(p-vec2(dos*(float(j)*2.-1.)*.46,0.))/mix(.86,.60,dos); float d=signo(w,n), va=clamp(escribe*2.-float(j)*dos,0.,1.);
        if(d<.17&&w.y>1.-2.*va)c=d<.105?(j<1?vivo:vivo2):tinta;
      }
      float lazo=abs(length(p*vec2(1.,.92))-.98+.03*sin(atan(p.y,p.x)*3.+t*4.)); if(ata>.0&&lazo<.07&&fract(atan(p.y,p.x)/TAU+.25)<ata)c=lazo<.04?claro:tinta;
      if(marco<.022)c=tinta; else if(marco>.045&&marco<.058)c=mix(vivo,vivo2,step(.5,q.x)*dos);
      gl_FragColor=vec4(c,1.);
    }`, { ...colores(paleta(null)), escribe: { value: 0 }, ata: { value: 0 }, brilla: { value: 0 }, blanca: { value: Number(blanca) }, signos: { value: new T.Vector2(-1, -1) } });
  const m = new T.Mesh(new T.PlaneGeometry(1, 1.34, 8, 10), mat), u = mat.uniforms;
  m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => {
    mueve(m, s, va);
    const [a, b] = va.signos;
    if (a) [u.hondo.value, u.vivo.value, u.claro.value] = paleta(a);
    if (b) [u.hondo2.value, u.vivo2.value, u.claro2.value] = paleta(b);
    u.signos.value.set(a ? ORDEN.indexOf(a) : -1, b ? ORDEN.indexOf(b) : -1);
    u.t.value = paso(s);
    u.escribe.value = va.escribe;
    u.ata.value = va.ata;
    u.brilla.value = va.brilla;
  });
  return va;
}

/** Algo afilado que vuela derecho: una hoja doblada en dardo o la aguja de la rosa. */
export function dardo(c: Campo, de: T.Vector3, a: T.Vector3, vuelo: number, p: Paleta, tam = 1, forma: 'hoja' | 'aguja' = 'hoja', arco = 0): void {
  const g = new T.BufferGeometry();
  const puntas = forma === 'hoja' ? [[0, 0, 0.75], [-0.42, 0.12, -0.5], [0, 0, -0.42], [0, 0, 0.75], [0, 0, -0.42], [0.42, 0.12, -0.5], [0, 0, 0.75], [0, 0, -0.42], [0, -0.24, -0.46]] : [[0, 0, 0.95], [-0.17, 0, 0], [0, 0.07, 0], [0, 0, 0.95], [0, 0.07, 0], [0.17, 0, 0], [0, 0, -0.7], [0, 0.07, 0], [-0.17, 0, 0], [0, 0, -0.7], [0.17, 0, 0], [0, 0.07, 0]];
  g.setAttribute('position', new T.Float32BufferAttribute(puntas.flat(), 3));
  g.setAttribute('cara', new T.Float32BufferAttribute(puntas.map((_, i) => Math.floor(i / 3)), 1));
  const mat = macizo('attribute float cara; varying float vC; varying vec3 v; void main(){ vC=cara; v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `${COLOR} uniform float aguja; varying float vC; varying vec3 v; void main(){ vec3 c=aguja>.5?(vC<1.5?vivo:hondo):(vC<.5?vec3(1.05,.93,.70):vC<1.5?vec3(1.5,1.34,1.):hondo); if(aguja<.5&&fract(v.z*7.)<.26&&vC<1.5)c=vivo; if(abs(v.x)<.012)c=tinta; gl_FragColor=vec4(c,1.); }`, { ...colores(p), aguja: { value: Number(forma === 'aguja') } });
  const m = new T.Mesh(g, mat), sitio = (k: number) => de.clone().lerp(a, k).setY(de.y + (a.y - de.y) * k + arco * Math.sin(Math.PI * k));
  m.frustumCulled = false;
  c.efectos.agregar(m, vuelo, (k) => {
    const e = k * k * 0.5 + k * 0.5;
    m.position.copy(sitio(e));
    m.lookAt(sitio(e + 0.04));
    if (forma === 'aguja') m.rotateZ(k * 14);
    m.scale.setScalar(tam);
  });
}

// ---------- cintas ----------
export type Cintas = { n: number; /** abajo y arriba */ radio: [number, number]; alto: number; /** cuánto rodea cada una, en radianes */ arco: number; /** 1 trepa todo el alto; 0 da la vuelta a su altura */ sube: number; ancho: number; giro: number; q?: Paleta; abre?: (s: number) => number; crece?: (s: number) => number; junta?: (s: number) => number; entra?: number; sale?: number };
/** Cintas que rodean un punto: el cerco, el torbellino y el viento bajo los pies. Las de enfrente bajan para no tapar a nadie. */
export function cintas(c: Campo, sigue: () => T.Vector3, dura: number, p: Paleta, { n, radio, alto, arco, sube, ancho, giro, q = p, abre = () => 1, crece = () => 1, junta = () => 0, entra = 0.16, sale = 0.26 }: Cintas, final: Paleta = p): void {
  traza(c, sigue(), dura, /* glsl */ `
    uniform vec2 radio; uniform float alto,arco,sube,ancho,giro,abre,crece,n,vive; varying vec2 v; flat varying float par;
    vec3 sitio(float x,float i,float z){
      float a=i*TAU/n+x*arco+giro*t+.4*z, h=mix(fract(i*.618+.2),x,sube), r=mix(radio.x,radio.y,h)*abre*(1.+.05*sin(a*3.+t*5.)+.04*sin(a*7.));
      return vec3(cos(a)*r,.07+h*alto*crece+.05*sin(a*4.+t*6.)*alto*(1.-sube),sin(a)*r);
    }
    void main(){
      float i=float(gl_InstanceID), z=dado(vec3(i,2.,8.)); par=mod(i,2.); vec3 a=sitio(uv.x,i,z); vec3 ojo=normalize(vec3(cameraPosition.x-modelMatrix[3].x,0.,cameraPosition.z-modelMatrix[3].z));
      float frente=1.-.5*smoothstep(.1,.95,dot(normalize(vec3(a.x,0.,a.z)+.0001),ojo)), an=ancho*(.7+.6*z)*sin(3.14159*uv.x)*vive*crece*frente;
      a.y*=frente; a.y+=(position.y+.5)*an; v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);
    }`, /* glsl */ `
    uniform vec3 hondo3,vivo3,claro3; uniform float junta; varying vec2 v; flat varying float par;
    void main(){ vec3 a=par>.5?hondo2:hondo, b=par>.5?vivo2:vivo, d=par>.5?claro2:claro; float j=step(1.-junta,v.x*.9+.05); gl_FragColor=vec4(trazo(v,mix(a,hondo3,j),mix(b,vivo3,j),mix(d,claro3,j)),1.); }`,
    { n, seg: [40, 1], u: { ...colores(p, q), hondo3: { value: final[0] }, vivo3: { value: final[1] }, claro3: { value: final[2] }, junta: { value: 0 }, radio: { value: new T.Vector2(...radio) }, alto: { value: alto }, arco: { value: arco }, sube: { value: sube }, ancho: { value: ancho }, giro: { value: giro }, abre: { value: 1 }, crece: { value: 1 }, n: { value: n }, vive: { value: 0 } },
      mueve: (m, u, s) => { m.position.copy(sigue()); u.abre.value = abre(s); u.crece.value = crece(s); u.junta.value = junta(s); u.vive.value = suave(0, entra, s) * suave(0, sale, dura - s); } });
}

/** Chorros que saltan del suelo en arco: agua, lodo o lava. */
export function brote(c: Campo, pie: T.Vector3, p: Paleta, { n = 7, alto = 1.2, radio = 0.8, ancho = 0.3, dura = 0.6 } = {}): void {
  traza(c, pie, dura, /* glsl */ `
    uniform float n,alto,radio,ancho; varying vec2 v; varying float vK;
    vec3 sitio(float q,float i,vec3 z){ float a=i*TAU/n+.7*z.x, r=radio*(.55+.75*z.y)*q; return vec3(cos(a)*r,.05+alto*(.6+.6*z.z)*4.*q*(1.-q)*(1.-.18*q),sin(a)*r); }
    void main(){ float i=float(gl_InstanceID); vec3 z=dado3(vec3(i,4.4,1.3)); float e=1.-pow(1.-clamp((k-.10*z.x)/.9,0.,1.),1.7), q=clamp(e*1.35-(1.-uv.x)*.42,0.,1.); v=uv; vK=k; gl_Position=cinta(sitio(q,i,z),sitio(q+.02,i,z),position.y*ancho*(.35+.9*uv.x*(1.-uv.x)*3.)*(1.-.5*k)); }`,
    'varying vec2 v; varying float vK; void main(){ if(v.x<(vK-.55)*2.2)discard; gl_FragColor=vec4(trazo(v,hondo,vivo,claro),1.); }',
    { n, seg: [22, 1], orden: 5, u: { ...colores(p), n: { value: n }, alto: { value: alto }, radio: { value: radio }, ancho: { value: ancho } } });
}

/** Grietas encendidas que corren por el suelo hasta cada quien. */
export function grietas(c: Campo, de: T.Vector3, blancos: T.Vector3[], llega: number, dura: number, p: Paleta): void {
  traza(c, de.clone().setY(0.055), dura, /* glsl */ `
    attribute vec3 fin; uniform float llega; varying vec2 v; varying float largo; flat varying float semilla;
    // Quiebres desparejos, como los de una piedra: cada tramo se tuerce y se alarga a su modo.
    float quiebra(float x){ float f=x*1.75+.55*sin(x*1.9+semilla*2.), i=floor(f), g=smoothstep(.0,1.,fract(f)*1.25-.12); return (mix(dado(vec3(i,semilla,3.)),dado(vec3(i+1.,semilla,3.)),g)-.5)*.62; }
    void main(){ semilla=float(gl_InstanceID); largo=length(fin.xz); vec3 d=normalize(vec3(fin.x,0.,fin.z)), l=vec3(-d.z,0.,d.x); float x=uv.x*largo; v=uv; float y=quiebra(x)*smoothstep(0.,.5,x)*smoothstep(0.,.5,largo-x)+position.y*(.62-.20*uv.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(d*x+l*y,1.); }`, /* glsl */ `
    uniform float llega; varying vec2 v; varying float largo; flat varying float semilla;
    void main(){
      float x=v.x*largo, va=clamp(t/llega,0.,1.)*largo, se=clamp((t-llega-.5)/max(.1,dura-llega-.5),0.,1.); if(x>va)discard;
      float y=abs(v.y-.5)*2., punta=smoothstep(0.,.55,va-x), borde=(.46+.26*sin(x*4.3+semilla*3.)*sin(x*2.1)+.12*sin(x*23.)+.08*sin(x*41.))*(.25+.75*punta)*(1.-.75*se); if(y>borde)discard;
      float n=y/borde; vec3 c=n<.30*(1.-se*1.6)?claro:n<.58*(1.-se)?vivo:n<.80?hondo:tinta; if(va-x<.16&&va<largo)c=claro; gl_FragColor=vec4(c,1.);
    }`, { n: blancos.length, seg: [60, 1], orden: 2, datos: { fin: [3, blancos.flatMap((b) => [b.x - de.x, 0, b.z - de.z])] }, u: { ...colores(p), llega: { value: llega } } });
}

/** Hojas de viento en media luna: salen de la mano, crecen y cortan al llegar. Cada una arrastra dos ecos de tinta. */
export function hojasDeViento(c: Campo, de: T.Vector3, blancos: T.Vector3[], vuelo: number, radio: number, p: Paleta): void {
  const ecos = 3;
  traza(c, de, vuelo + 0.12, /* glsl */ `
    attribute vec4 fin; uniform float radio,vuelo; varying vec2 v; flat varying float eco;
    void main(){
      eco=fin.w; float i=floor(float(gl_InstanceID)/${ecos}.), s=clamp((t-.05*i-.045*eco)/vuelo,0.,1.), e=s*s*.6+s*.4, x=uv.x*2.-1.; vec3 en=fin.xyz*e; en.y+=.35*sin(3.14159*e);
      vec4 p=modelViewMatrix*vec4(en,1.), q=modelViewMatrix*vec4(fin.xyz,1.), o=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 d=normalize(q.xy-o.xy+.0001); float g=(mod(i,2.)*2.-1.)*.42; d=mat2(cos(g),sin(g),-sin(g),cos(g))*d; vec2 l=vec2(-d.y,d.x);
      float R=radio*(.30+.70*smoothstep(0.,.6,s))*step(.001,s)*step(s,.999); p.xy+=(l*x+d*(.62*(1.-x*x)-.4)+d*position.y*.46*pow(1.-x*x,.8)*(1.-.28*eco))*R; v=uv; gl_Position=projectionMatrix*p;
    }`, 'varying vec2 v; flat varying float eco; void main(){ vec3 c=trazo(v,hondo,vivo,claro); if(eco>.5&&fract(v.y*7.+eco*.4)<.42)discard; if(eco>.5)c=eco>1.5?tinta:hondo; gl_FragColor=vec4(c,1.); }',
    { n: blancos.length * ecos, seg: [28, 1], orden: 6, datos: { fin: [4, blancos.flatMap((b) => Array.from({ length: ecos }, (_, i) => [b.x - de.x, b.y - de.y, b.z - de.z, i]).flat())] }, u: { ...colores(p), radio: { value: radio }, vuelo: { value: vuelo } } });
}

/** La nube de tinta de donde cae el granizo. */
export function nubarron(c: Campo, en: T.Vector3, tam: number, dura: number, p: Paleta): void {
  traza(c, en, dura, 'uniform float tam; varying vec2 v; void main(){ v=position.xy*2.; vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.); o.xy+=v*vec2(1.5,.86)*tam; gl_Position=projectionMatrix*o; }', /* glsl */ `
    uniform float abre; varying vec2 v;
    void main(){
      vec2 p=v*vec2(1.5,.86); float m=-1., bajo=1.; vec2 cen=vec2(0.);
      for(int i=0;i<9;i++){ float f=float(i), z=dado(vec3(f,5.,2.)), x=-1.05+.262*f; vec2 q=vec2(x*abre,.05+.27*sin(f*2.1)*(1.-.5*abs(x))+.03*sin(t*4.+f*2.)); float r=(.26+.17*z)*(1.-.32*abs(x))*abre, d=r-length((p-q)*vec2(1.,1.12)); if(d>m){ m=d; cen=q; bajo=r; } }
      if(m<0.)discard; vec2 w=p-cen; float g=length(w), rizo=abs(fract(g*5.2-atan(w.y,w.x)/TAU-t*.35)-.5);
      vec3 c=w.y>bajo*.22-.10*sin(w.x*9.)?vivo:w.y>-bajo*.30?hondo:tinta; if(w.y>bajo*.58)c=claro; if(rizo<.085&&g<bajo*.8)c=tinta; if(m<.028)c=tinta; if(p.y<-.12&&fract(p.x*7.+p.y*2.)<.20)c=tinta; gl_FragColor=vec4(c,1.);
    }`, { seg: [1, 1], solido: true, orden: 3, u: { ...colores(p), tam: { value: tam }, abre: { value: 0 } }, mueve: (_, u, s) => { u.abre.value = suave(0, 0.34, paso(s)) * suave(0, 0.3, dura - s) + 0.001; } });
}

/** Aturdido: un aro torcido y cuatro destellos dan vueltas sobre su cabeza. */
export function mareo(c: Campo, sigue: () => T.Vector3, dura: number): void {
  const cabeza = () => sigue().clone().setY(sigue().y + 2.02), p = paleta('luz'), hielo = paleta('escarcha');
  cintas(c, () => cabeza().setY(cabeza().y - 0.06), dura, hielo, { n: 2, radio: [0.46, 0.46], alto: 0.1, arco: 2.5, sube: 0, ancho: 0.11, giro: 5.2 });
  traza(c, cabeza(), dura, /* glsl */ `
    uniform float vive; varying vec2 v; void main(){ float i=float(gl_InstanceID), a=i*TAU/4.+t*5.2; vec4 o=modelViewMatrix*vec4(cos(a)*.48,.07*sin(a*2.),sin(a)*.48,1.); v=uv*2.-1.; o.xy+=position.xy*(.30+.05*sin(t*11.+i*2.))*vive; gl_Position=projectionMatrix*o; }`,
    'varying vec2 v; void main(){ vec2 p=abs(v); float d=pow(p.x,.62)+pow(p.y,.62); if(d>1.)discard; gl_FragColor=vec4(d>.80?tinta:d>.56?vivo:claro,1.); }',
    { n: 4, seg: [1, 1], orden: 7, u: { ...colores(p), vive: { value: 0 } }, mueve: (m, u, s) => { m.position.copy(cabeza()); u.vive.value = suave(0, 0.18, s) * suave(0, 0.2, dura - s); } });
}

/** Una ola que se levanta, avanza, se enrosca y se desploma. `espuma` es el color de su cresta. */
export function ola(c: Campo, de: T.Vector3, a: T.Vector3, { ancho = 1.5, alto = 1.5, llega = 0.4, dura = 0.95, p = paleta('agua'), espuma = p[2] }: { ancho?: number; alto?: number; llega?: number; dura?: number; p?: Paleta; espuma?: T.Color } = {}): void {
  const eje = a.clone().sub(de).setY(0);
  traza(c, de.clone().setY(0), dura, /* glsl */ `
    uniform vec3 eje; uniform float ancho,alto,llega; varying vec2 v; varying float vX;
    void main(){
      float s=t/llega, va=min(1.,s*s*.5+s*.5), cae=clamp((t-llega)/(dura-llega),0.,1.), x=uv.x*2.-1., y=uv.y; vec3 d=normalize(eje), l=vec3(-d.z,0.,d.x);
      float h=alto*smoothstep(0.,.55,s)*pow(max(0.,1.-x*x*.92),.5)*(1.+.10*sin(x*9.+t*9.))*(1.-.96*cae*cae), R=h*.33, u, z;
      if(y<.52){ float q=y/.52; u=-(1.25-.25*va)*(1.-q)*(.45+h*.55); z=h*(1.-R/max(h,.001)*1.)*pow(q,1.7); }
      else { float w=(y-.52)/.48*(1.4+2.1*smoothstep(.45,1.,s)); u=R*sin(w)*1.25; z=h-R+R*cos(w)*1.0-R*(1.-1.)*.0; z=mix(h-R,z,smoothstep(0.,.12,(y-.52)/.48)); }
      vec3 q=eje*va+d*(u+.55*cae)+l*x*ancho*(.5+.18*cae+.04*sin(y*7.+t*5.)); q.y=.05+max(0.,z); v=uv; vX=x; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`, /* glsl */ `
    uniform vec3 espuma; uniform float llega; varying vec2 v; varying float vX;
    void main(){
      float orilla=1.-abs(vX)-.05*sin(v.y*23.+t*8.)-.03*sin(v.y*51.), cae=clamp((t-llega)/(dura-llega),0.,1.); if(orilla<.03)discard; if(cae>.25&&fract(v.x*9.+.6*sin(v.y*7.))<(cae-.25)*1.35)discard;
      float punta=.955-.055*abs(sin(vX*13.+t*4.)); if(v.y>punta)discard;
      // Venas de agua que suben hacia la cresta: anchas abajo, cortadas y desparejas, para que no parezca una tela a rayas.
      float f=v.y*2.7-t*2.3+.30*sin(vX*2.7+1.)+.13*sin(vX*7.-t*3.)+.05*sin(vX*19.), r=fract(f), hebra=.5+.5*sin(vX*5.3+floor(f)*2.4), filo=.05+.13*hebra; vec3 c=v.y<.30?hondo:vivo;
      if(r<.30+.22*hebra)c=hondo; if(r>.90-filo*.6&&hebra>.30)c=claro; if(abs(r-.30-.22*hebra)<.016||r>.985)c=tinta;
      if(v.y>.74+.045*sin(vX*17.+t*6.))c=espuma; if(abs(v.y-.74-.045*sin(vX*17.+t*6.))<.014)c=tinta; if(orilla<.085||punta-v.y<.022)c=tinta; gl_FragColor=vec4(c,1.);
    }`, { seg: [40, 26], solido: true, orden: 3, u: { ...colores(p), eje: { value: eje }, ancho: { value: ancho }, alto: { value: alto }, llega: { value: llega }, espuma: { value: espuma } } });
}

/** Un fuego fatuo: la cabeza en gota. Su cola la pinta quien lo mueve. */
export function llamita(c: Campo, sigue: () => T.Vector3, dura: number, p: Paleta, tam: number): void {
  traza(c, sigue(), dura, 'uniform float tam; varying vec2 v; void main(){ v=position.xy*2.; vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.); o.xy+=v*tam; gl_Position=projectionMatrix*o; }', /* glsl */ `
    varying vec2 v; void main(){ vec2 p=v+vec2(0.,.28); float h=clamp(p.y/1.15,0.,1.), x=p.x-.22*sin(h*5.-t*15.)*h; float d=p.y<0.?.50-length(vec2(x,p.y)):.50*pow(1.-h,.72)*(1.+.12*sin(h*13.-t*19.))-abs(x); if(d<0.)discard; float n=d/.5; gl_FragColor=vec4(d<.055?tinta:n<.34?hondo:n<.62?vivo:claro,1.); }`,
    { seg: [1, 1], orden: 7, u: { ...colores(p), tam: { value: tam } }, mueve: (m, u, s) => { m.position.copy(sigue()); u.tam.value = tam * suave(0, 0.08, s) * suave(0, 0.06, dura - s); } });
}

/** Zarcillos de lodo que salen del suelo, se enroscan en alguien y aprietan. Siguen ahí hasta el final. */
export function zarcillos(c: Campo, sigue: () => T.Vector3, dura: number, p: Paleta, { n = 7, alto = 1.5, ancho = 0.36 } = {}): void {
  traza(c, sigue(), dura, /* glsl */ `
    uniform float n,alto,ancho,vive; varying vec2 v;
    vec3 sitio(float x,float i,float z){ float cierra=smoothstep(.12,.40,t), a=i*TAU/n+x*mix(.3,2.5,cierra)*(mod(i,2.)*2.-1.), r=mix(1.02,.95-.55*smoothstep(0.,.45,x),cierra)+.02*sin(t*5.+i); return vec3(cos(a)*r,-.06+alto*(.55+.55*z)*pow(x,.85)*vive*mix(1.25,1.,cierra),sin(a)*r); }
    void main(){ float i=float(gl_InstanceID), z=dado(vec3(i,6.,2.)); v=uv; gl_Position=cinta(sitio(uv.x,i,z),sitio(uv.x+.03,i,z),position.y*ancho*(1.-uv.x*.94)*(1.+.22*sin(uv.x*17.+i*2.-t*3.))*vive); }`,
    'varying vec2 v; void main(){ float y=v.y+.05*sin(v.x*25.-t*5.); if(y<.04||y>.96)discard; float gota=.5+.5*sin(v.x*15.-t*4.); vec3 c=y<.15||y>.87?tinta:y<.48?hondo:vivo; if(abs(y-.68)<.075*gota*gota)c=claro; gl_FragColor=vec4(c,1.); }',
    { n, seg: [36, 1], solido: true, u: { ...colores(p), n: { value: n }, alto: { value: alto }, ancho: { value: ancho }, vive: { value: 0 } }, mueve: (m, u, s) => { m.position.copy(sigue()); u.vive.value = suave(0, 0.2, s) * suave(0, 0.3, dura - s) + 0.001; } });
}

/** Una tablilla de barro grabada. `mueve` la coloca y `borra` apaga sus letras, de 0 a 1. */
export function tablilla(c: Campo, dura: number, p: Paleta, letra: Paleta, mueve: (m: T.Object3D, s: number, va: { borra: number; raja: number }) => void): void {
  const va = { borra: 0, raja: 0 }, g = new T.BoxGeometry(1, 1.3, 0.24, 6, 8, 1), pos = g.getAttribute('position');
  // Hecha a mano: panza al centro y cantos comidos.
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), lejos = Math.max(Math.abs(x) * 2, Math.abs(y) / 0.65); pos.setXYZ(i, x * (1 - 0.05 * Math.abs(Math.sin(y * 9))), y * (1 - 0.04 * Math.abs(Math.sin(x * 11 + 1))), z * (1.25 - 0.55 * lejos ** 3)); }
  g.computeVertexNormals();
  const mat = macizo('varying vec3 v,vN; void main(){ v=position; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */ `${COLOR}
    uniform float t,borra,raja; varying vec3 v,vN;
    void main(){
      float luz=.5+.5*dot(normalize(vN),normalize(vec3(.4,.6,.7))); vec3 c=luz<.34?hondo:luz<.80?vivo:claro; vec2 q=vec2(v.x*sign(v.z+.0001),v.y);
      if(abs(v.z)>.075){
        vec2 g=vec2(q.x*3.7+2.,q.y*3.5+2.5), i=floor(g), f=fract(g)-.5; vec3 z=dado3(vec3(i,3.)); bool dentro=i.x>-.5&&i.x<3.5&&i.y>.5&&i.y<4.5&&abs(q.y)<.56;
        // Cuñas: una cabeza en triángulo y su rabo.
        float a=floor(z.x*3.)*.7854-.78; f=mat2(cos(a),-sin(a),sin(a),cos(a))*f; float cu=min(.30-abs(f.x)-(.34-f.y)*.55,min(f.y-.02,.36-f.y)), rabo=min(.085-abs(f.x),min(f.y+.42,.1-f.y)), d=max(cu,rabo);
        if(dentro&&z.y>.10&&d>-.05&&z.z>borra)c=d>0.?tinta:vivo2;
        float m=min(.5-abs(q.x),.65-abs(q.y)); if(abs(m-.055)<.010)c=tinta;
      }
      vec2 j=placas(vec3(v*2.1+4.)); if(j.x<.010+.055*raja)c=raja>.35?mix(tinta,vivo2,.7):tinta; gl_FragColor=vec4(c,1.);
    }`, { ...colores(p, letra), borra: { value: 0 }, raja: { value: 0 } });
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  c.efectos.agregar(m, dura, (_, s) => { mueve(m, s, va); mat.uniforms.borra.value = va.borra; mat.uniforms.raja.value = va.raja; mat.uniforms.t.value = paso(s); });
}

export type Cabeza = { /** cuánto se abre a un lado y hacia arriba, en metros */ lado: number; alza: number; grueso: number; tarda?: number };
/** Lenguas que salen de un punto, ondulan, se parten en dos en la punta y lamen a quien alcanzan. */
export function lenguas(c: Campo, de: () => T.Vector3, a: () => T.Vector3, cabezas: Cabeza[], llega: number, dura: number, p: Paleta, onda = 0.2): void {
  const origen = de();
  traza(c, origen, dura, /* glsl */ `
    attribute vec4 dato; uniform vec3 punta,sale; uniform float llega,onda; varying vec2 v; varying float vaciado;
    vec3 sitio(float x,float ext){
      float q=x*ext; vec3 d=punta-sale, n=normalize(vec3(-d.z,0.,d.x)); float o=sin(3.14159*min(1.,q)), lame=smoothstep(.86,1.,q)*step(1.,t/llega);
      vec3 p=sale+d*q+n*(dato.x*o+onda*sin(q*9.-t*13.+dato.x*3.)*o)+vec3(0.,dato.y*o+onda*.8*cos(q*7.-t*11.)*o,0.); return p+vec3(0.,.42*sin(t*17.+dato.x*4.)*lame,0.)+n*.24*cos(t*17.+dato.x)*lame;
    }
    void main(){ float s=clamp((t-dato.w)/llega,0.,1.), ext=1.-pow(1.-s,2.2); v=uv; vaciado=smoothstep(dura-.34,dura,t); float gordo=dato.z*mix(1.,smoothstep(vaciado,vaciado+.22,uv.x),step(.001,vaciado))*(.30+.70*smoothstep(0.,.35,uv.x))*(1.+.28*smoothstep(.62,.84,uv.x))*step(.001,s); gl_Position=cinta(sitio(uv.x,ext),sitio(uv.x+.02,ext),position.y*gordo); }`, /* glsl */ `
    varying vec2 v; varying float vaciado;
    void main(){
      if(v.x<vaciado*1.05)discard; float y=(v.y-.5)*2., punta=(v.x-.84)/.16; float borde=.90+.09*sin(v.x*37.-t*22.)-.05*sin(v.x*71.-t*31.); if(abs(y)>borde)discard;
      if(punta>0.){ float raja=punta*.52, fuera=1.-.42*punta*punta; if(abs(y)<raja*.9||abs(y)>fuera)discard; if(abs(y)<raja*.9+.12||abs(y)>fuera-.13){ gl_FragColor=vec4(tinta,1.);return; } }
      float n=abs(y)/borde, surco=abs(y+.06*sin(v.x*19.-t*14.)); vec3 c=n>.86?tinta:n>.62?hondo:n>.30?vivo:claro; if(surco<.055&&v.x>.12)c=hondo; gl_FragColor=vec4(c,1.);
    }`, { n: cabezas.length, seg: [64, 1], solido: true, orden: 6, datos: { dato: [4, cabezas.flatMap(({ lado, alza, grueso, tarda = 0 }) => [lado, alza, grueso, tarda])] }, u: { ...colores(p), punta: { value: v3() }, sale: { value: v3() }, llega: { value: llega }, onda: { value: onda } },
      mueve: (_, u) => { u.sale.value.copy(de()).sub(origen); u.punta.value.copy(a()).sub(origen); } });
}

/** Un pergamino que se desenrolla por delante de sus pies y se borra detrás. `va` dice en qué parte de la ruta anda, de 0 a 1. */
export function senda(c: Campo, ruta: T.Vector3[], dura: number, p: Paleta, va: () => number, ancho = 0.86): void {
  const curva = new T.CatmullRomCurve3(ruta, false, 'centripetal'), N = 90, largo = curva.getLength(), pos: number[] = [], uv: number[] = [], indice: number[] = [];
  for (let i = 0; i <= N; i++) {
    const q = curva.getPointAt(i / N), d = curva.getTangentAt(i / N).setY(0).normalize();
    for (const l of [-1, 1]) { pos.push(q.x - d.z * l * ancho / 2, 0.06, q.z + d.x * l * ancho / 2); uv.push(i / N, (l + 1) / 2); }
    if (i < N) indice.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2)).setIndex(indice);
  const mat = velo('uniform float va; varying vec2 v; void main(){ v=uv; vec3 p=position; p.y+=.34*smoothstep(.055,0.,abs(uv.x-va)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', /* glsl */ `${COLOR}
    uniform float va,largo,queda; varying vec2 v;
    void main(){ float x=v.x*largo, y=v.y, roto=.05+.025*sin(x*13.)+.018*sin(x*31.); if(v.x>va||v.x<queda-.03*sin(y*23.)||y<roto||y>1.-roto)discard; vec3 c=vec3(.46,.37,.23); float r=y*6., f=fract(r); if(f>.40&&f<.60&&y>.16&&y<.84&&dado(vec3(floor(x*5.),floor(r),1.))>.34)c=tinta; if(min(y,1.-y)<roto+.035||va-v.x<.010)c=tinta; else if(min(y,1.-y)<roto+.075)c=vivo; gl_FragColor=vec4(c,1.); }`,
    { ...colores(p), va: { value: 0 }, largo: { value: largo }, queda: { value: 0 } });
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  c.efectos.agregar(m, dura, (_, s) => { const q = va(); mat.uniforms.va.value = limitar(q + 0.24 * suave(0, 0.3, s)); mat.uniforms.queda.value = Math.max(q - 0.4, suave(0.5, 0, dura - s) * 1.05); });
}

/** La rosa de los vientos: un aro graduado, los cuatro signos y una aguja por viento elegido. Sin pétalos, para que no parezca una flor. */
export function rosa(c: Campo, dura: number, vientos: Simple[], mueve: (m: T.Object3D, s: number, va: { agujas: [number, number]; elige: number }) => void): void {
  const CUATRO: Simple[] = ['aire', 'fuego', 'tierra', 'agua'], va = { agujas: [0, 0] as [number, number], elige: 0 };
  const mat = velo('varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */ `${COLOR}${SIGNO}
    uniform float t,abre,elige,dos; uniform vec2 agujas; uniform vec3 tono[4],luz[4]; uniform vec4 van; uniform float cual[4]; varying vec2 v;
    float aguja(float g){ vec2 p=mat2(cos(g),-sin(g),sin(g),cos(g))*v; float l=p.x>0.?.80:.34; return .085*(1.-abs(p.x)/l)-abs(p.y); }
    void main(){
      float r=length(v), a=atan(v.y,v.x); if(r>.98*abre||fract(a/TAU+.25)>abre*1.01)discard; vec3 c=vec3(0.); float op=0.;
      if(r>.80){ op=1.; c=r>.955||r<.825?tinta:mix(hondo,vivo,.42); float q=a/TAU*32., f=abs(fract(q+.5)-.5), larga=step(mod(floor(q+.5),8.),.5); if(f<.10+.10*larga&&r<.90+.045*larga&&r>.825)c=claro; }
      if(abs(r-.74)<.012||abs(r-.30)<.010){ op=1.; c=vivo*.7; }
      for(int i=0;i<4;i++){
        float g=(float(i)*.5+.25)*3.14159, enc=i<1?van.x:i<2?van.y:i<3?van.z:van.w; enc*=elige; vec2 p=(v-.53*vec2(cos(g),sin(g)))/.21;
        float h=max(abs(p.x)*.866+abs(p.y)*.5,abs(p.y)); if(h<1.){ op=1.; c=h>.84?mix(tinta,luz[i],enc):mix(tinta*1.6,tono[i]*.8,enc); float d=signo(p*1.25,cual[i]); if(d<.15)c=mix(tono[i]*.75,luz[i],enc); }
      }
      float d=aguja(agujas.x), e=dos>.5?aguja(agujas.y):-1.; if(max(d,e)>-.018){ op=1.; vec2 p=d>e?mat2(cos(agujas.x),-sin(agujas.x),sin(agujas.x),cos(agujas.x))*v:mat2(cos(agujas.y),-sin(agujas.y),sin(agujas.y),cos(agujas.y))*v; c=max(d,e)<.008?tinta:p.x<0.?hondo:p.y>0.?claro:vivo; }
      if(r<.055){ op=1.; c=r<.03?claro:tinta; } if(op<.5)discard; gl_FragColor=vec4(c,1.);
    }`, { ...colores(paleta(null)), agujas: { value: new T.Vector2() }, elige: { value: 0 }, dos: { value: Number(vientos.length > 1) }, abre: { value: 0 }, tono: { value: CUATRO.map((e) => paleta(e)[1]) }, luz: { value: CUATRO.map((e) => paleta(e)[2]) }, van: { value: new T.Vector4(...CUATRO.map((e) => Number(vientos.includes(e))) as [number, number, number, number]) }, cual: { value: CUATRO.map((e) => ORDEN.indexOf(e)) } });
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  c.efectos.agregar(m, dura, (_, s) => {
    mueve(m, s, va);
    mat.uniforms.agujas.value.set(...va.agujas);
    mat.uniforms.elige.value = va.elige;
    mat.uniforms.abre.value = suave(0, 0.3, paso(s)) * suave(0, 0.26, dura - s);
  });
}
/** El rumbo donde la rosa guarda cada viento, en radianes. */
export const rumboDe = (e: Simple) => (['aire', 'fuego', 'tierra', 'agua'].indexOf(e) * 0.5 + 0.25) * Math.PI;
