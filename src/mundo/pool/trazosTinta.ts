import * as T from 'three';
import type { Campo } from '../campo.ts';
import { limitar, suave } from '../ruido.ts';
import { macizo, velo } from './base.ts';

/** Los trazos de Corte de tinta que comparten las cartas: tajos, oleaje, astillas y corrientes. */

/** Hondo, vivo y claro. El claro pasa de 1 para que resplandezca. */
export type Paleta = readonly [hondo: T.Color, vivo: T.Color, claro: T.Color];
const tono = (r: number, g: number, b: number) => new T.Color(r, g, b);
export const PALETAS = {
  ceniza: [tono(0.05, 0.07, 0.14), tono(0.44, 0.58, 0.84), tono(1.42, 1.4, 1.3)],
  tierra: [tono(0.09, 0.03, 0.008), tono(0.82, 0.36, 0.08), tono(1.62, 1.18, 0.62)],
  fuego: [tono(0.36, 0.01, 0.004), tono(1.42, 0.25, 0.014), tono(1.8, 1.15, 0.42)],
  lava: [tono(0.24, 0.002, 0.004), tono(1.42, 0.04, 0.002), tono(1.85, 1.03, 0.44)],
  obsidiana: [tono(0.03, 0.02, 0.12), tono(0.36, 0.2, 1.3), tono(1.2, 1.28, 1.72)],
  hollin: [tono(0.012, 0.009, 0.02), tono(0.1, 0.075, 0.17), tono(0.62, 0.55, 0.78)],
  vida: [tono(0.004, 0.12, 0.05), tono(0.12, 1, 0.62), tono(1.15, 1.77, 1.29)],
} satisfies Record<string, Paleta>;
export type Color = keyof typeof PALETAS;

const colores = (p: Paleta) => ({ hondo: { value: p[0] }, vivo: { value: p[1] }, claro: { value: p[2] } });
const COLORES = 'uniform vec3 hondo,vivo,claro;';
const sigueA = (en: T.Vector3 | (() => T.Vector3)) => (typeof en === 'function' ? en : () => en);

type Tajo = { radio?: number; giros?: number[]; dura?: number; ancho?: number };
/** Medias lunas que cruzan un punto y miran a la cámara. Entran por un extremo y se borran por donde entraron. */
export function tajo(c: Campo, en: T.Vector3 | (() => T.Vector3), p: Paleta, { radio = 1, giros = [0.44, -1.1], dura = 0.42, ancho = 1 }: Tajo = {}) {
  const u = { k: { value: 0 }, radio: { value: radio }, ancho: { value: ancho }, ...colores(p) };
  const g = new T.PlaneGeometry(1, 1, 32, 1);
  g.setAttribute('giro', new T.InstancedBufferAttribute(new Float32Array(giros), 1));
  const mat = velo(
    `
    attribute float giro;
    uniform float k,radio,ancho;
    varying vec2 v;flat varying float nace;
    void main(){
      nace=float(gl_InstanceID)*.13;
      float x=uv.x*2.-1., grueso=pow(max(0.,1.-x*x),.8)*.27*ancho;
      vec2 q=vec2(x*1.08,.30*(1.-x*x)-.15+position.y*grueso)*radio*(.86+.22*k);
      vec4 o=viewMatrix*vec4(modelMatrix[3].xyz,1.);
      o.xy+=mat2(cos(giro),sin(giro),-sin(giro),cos(giro))*q;
      v=uv;gl_Position=projectionMatrix*o;
    }`,
    `
    ${COLORES}
    uniform float k;
    varying vec2 v;flat varying float nace;
    void main(){
      float s=(k-nace)/(1.-nace);
      float y=v.y+.05*sin(38.*v.x)+.03*sin(91.*v.x);
      if(s<0.||v.x>s*4.2||v.x<(s-.34)*1.62+.12*y||y<.03||y>.97)discard;
      if(y>.74&&fract(13.*y+2.*v.x)<.36*v.x)discard;
      vec3 c=y<.17||y>.86?tinta:y<.33?hondo:y<.55?vivo:claro;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(g, mat, giros.length), sitio = sigueA(en);
  m.frustumCulled = false;
  m.renderOrder = 6;
  c.efectos.agregar(m, dura, (k) => {
    m.position.copy(sitio());
    u.k.value = k;
  });
}

/** La onda se levanta en las casillas que reciben daño y se deshace por la punta. */
export function oleaje(c: Campo, pie: T.Vector3, celdas: T.Vector3[], p: Paleta = PALETAS.lava, alto = 1, dura = 0.53) {
  const u = { k: { value: 0 }, sube: { value: alto }, ...colores(p) };
  const mat = velo(
    `
    uniform float k,sube;
    varying vec2 v;
    void main(){
      vec3 eje=normalize(instanceMatrix[3].xyz);
      float x=uv.x, f=1.-pow(1.-k,3.), curva=sin(x*3.14159);
      float alto=(1.14+.47*fract(float(gl_InstanceID)*.63))*x*f*sube;
      vec3 p=instanceMatrix[3].xyz+eje*(x*x*.8+.42*f-.58+position.y*.42*curva);
      p+=vec3(eje.z,0.,-eje.x)*(.4*curva+position.y*.26*curva);
      p.y+=.11+alto;
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `
    ${COLORES}
    uniform float k;
    varying vec2 v;
    void main(){
      float y=v.y+.04*sin(42.*v.x);
      if(v.x<k*k+.12*y||y<.02||y>.96)discard;
      vec3 c=y<.19||y>.89?tinta:y<.54?vivo:claro;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 30, 1), mat, celdas.length);
  m.position.copy(pie);
  celdas.forEach((q, i) => m.setMatrixAt(i, new T.Matrix4().makeTranslation(q.clone().sub(pie))));
  m.frustumCulled = false;
  m.renderOrder = 4;
  c.efectos.agregar(m, dura, (k) => {
    u.k.value = k;
  });
}

const MAGMA: Paleta = [tono(0.69, 0.012, 0.002), tono(1.32, 0.23, 0.014), tono(1.5, 1.14, 0.46)];
/** Lajas en parábola. La caída termina en el suelo, incluso al romperse en alto. */
export function astillas(c: Campo, origen: T.Vector3, fuerza: number, p: Paleta = MAGMA, n = 32) {
  const u = { k: { value: 0 }, altura: { value: origen.y }, fuerza: { value: fuerza }, ...colores(p) };
  const mat = macizo(
    `
    uniform float k,altura,fuerza;
    varying float brillo;
    void main(){
      float i=float(gl_InstanceID),a=i*2.4;
      vec3 z=dado3(vec3(i*1.7,3.+i*.23,.91));
      float f=min(1.,k*(1.+.5*z.y));
      float r=(.55+.95*z.z)*f*fuerza;
      vec3 salto=vec3(r*cos(a),4.*f*(1.-f)*(.24+z.x*fuerza)-altura*f*f,r*sin(a));
      float b=i+8.*f;
      vec3 p=position*vec3(.084,.24,.075)*(.62+z.z)*fuerza*(1.-f*f);
      p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;
      brillo=dot(normal,vec3(-.48,.7,.42))+.45*z.y-.29*f;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+salto,1.);
    }`,
    `
    ${COLORES}
    varying float brillo;
    void main(){
      vec3 c=brillo<.1?tinta:brillo<.44?hondo:brillo<.93?vivo:claro;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.OctahedronGeometry(1), mat, n);
  m.frustumCulled = false;
  m.position.copy(origen);
  c.efectos.agregar(m, 0.87, (k) => {
    u.k.value = k;
  });
}

type Corriente = { cintas?: number; copos?: number; grueso?: number };
/** Trazos y copos que van de un punto a otro que se mueve. Cambian de un color al otro en el camino. */
export function corriente(c: Campo, origen: T.Vector3, a: () => T.Vector3, dura: number, sale: T.Color, llega: T.Color, { cintas = 3, copos = 54, grueso = 1 }: Corriente = {}) {
  const u = { k: { value: 0 }, destino: { value: new T.Vector3() }, cintas: { value: cintas }, grueso: { value: grueso }, sale: { value: sale }, llega: { value: llega } };
  const mat = velo(
    `
    uniform float k,cintas,grueso;
    uniform vec3 destino;
    varying vec2 v;
    varying float vida;
    flat varying float copo,semilla;
    void main(){
      float i=float(gl_InstanceID);
      vec3 z=dado3(vec3(i*1.71,7.33+i*.46,.28+i*3.52));
      copo=step(cintas,i);
      semilla=z.z;
      float avance=clamp((k-.25*z.y)/.75,0.,1.);
      float f=mix(clamp((k-.035*i)*1.86-(1.-uv.x)*.72,0.,1.),avance,copo);
      float pulso=sin(3.14159*f);
      float giro=i*2.094+6.4*f;
      float ancho=mix(.31,.16+.49*z.x,copo);
      float r=ancho*(1.-f)*(.42+pulso);
      vec3 p=mix(vec3(0.),destino,f*f*(3.-2.*f));
      p.y+=pulso*(.86+.33*z.y)+copo*(z.z-.5)*1.57*(1.-f);
      p.x+=pulso*.58;
      p+=vec3(cos(giro)*r,sin(giro)*r,.5*sin(giro+1.3)*r);
      vec4 o=modelViewMatrix*vec4(p,1.);
      if(copo>.5){
        float b=5.*f+i*2.4;
        float tam=(.045+.084*z.y)*(.66+.48*pulso)*(1.-f*f);
        o.xy+=mat2(cos(b),sin(b),-sin(b),cos(b))*position.xy*vec2(tam,1.65*tam);
      }else{
        float curva=sin(3.14159*uv.x);
        o.xy+=vec2(.22*sin(giro),1.)*position.y*curva*(.26-.058*min(i,3.))*grueso*smoothstep(0.,.1,pulso);
      }
      vida=smoothstep(.18,.88,f);
      v=uv;
      gl_Position=projectionMatrix*o;
    }`,
    `
    uniform vec3 sale,llega;
    varying vec2 v;
    varying float vida;
    flat varying float copo,semilla;
    void main(){
      vec3 luz=mix(sale,llega,vida);
      vec3 c;
      if(copo>.5){
        vec2 p=abs(2.*v-1.);
        float d=p.x+.85*p.y;
        if(d>1.)discard;
        c=d>.79||semilla<.33?tinta:semilla<.89?luz:luz*1.45;
      }else{
        float y=v.y+.04*sin(43.*v.x);
        if(y<.02||y>.98||y<.25&&fract(10.*y+v.x)<.4)discard;
        c=y<.25||y>.85?tinta:y<.56?luz*.57:luz;
      }
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 36, 1), mat, cintas + copos);
  m.position.copy(origen);
  m.frustumCulled = false;
  m.renderOrder = 5;
  c.efectos.agregar(m, dura, (k) => {
    u.k.value = k;
    u.destino.value.copy(a()).sub(origen);
  });
}

/** Un aro de tinta abierto, detrás de quien está en `sigue`. El centro queda libre para que se distinga. */
export function halo(c: Campo, sigue: () => T.Vector3, p: Paleta, radio: number, dura: number, alto = 1.25) {
  const u = { k: { value: 0 }, t: { value: 0 }, ...colores(p) };
  const mat = velo(
    `
    varying vec2 v;
    void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `
    ${COLORES}
    uniform float k,t;
    varying vec2 v;
    void main(){
      float r=length(v), a=fract(atan(v.y,v.x)/TAU+.62), giro=a+.04*t;
      float abre=min(1.,k*4.5), cierra=smoothstep(.72,1.,k);
      if(a>abre||a<cierra)discard;
      float grueso=(.036+.085*pow(sin(3.14159*a),1.4))*(1.-.4*cierra);
      float y=(r-.70)/grueso+.10*sin(a*61.)+.07*sin(a*137.);
      // Púas de tinta, más largas unas que otras, por fuera del aro.
      float n=giro*46., z=dado(vec3(floor(n),4.,2.)), punta=pow(1.-abs(fract(n)-.5)*2.,1.5);
      float largo=.79+(.03+.18*z)*punta;
      if(abs(y)>1.){
        if(r<.74||r>largo||z<.34)discard;
        gl_FragColor=vec4(z>.72?vivo:tinta,1.);return;
      }
      if(y>.35&&fract(6.*y+a*9.)<.30)discard;
      vec3 c=abs(y)>.76?tinta:y<-.30?claro:y<.34?vivo:hondo;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat), lado = new T.Vector3();
  m.frustumCulled = false;
  m.renderOrder = 2;
  c.efectos.agregar(m, dura, (k, s) => {
    const en = sigue();
    lado.copy(c.camara.position).sub(en).normalize();
    m.position.copy(en).setY(en.y + alto).addScaledVector(lado, -1.1);
    m.quaternion.copy(c.camara.quaternion);
    m.scale.setScalar(radio * (0.82 + 0.18 * suave(0, 0.2, k)));
    u.k.value = k;
    u.t.value = Math.floor(s * 18) / 18;
  });
}

/** Hojas de tinta que brotan del suelo entre dos casillas, una tras otra, y se vuelven a hundir. */
export function cresta(c: Campo, de: T.Vector3, a: T.Vector3, p: Paleta, alto: number, dura = 0.62) {
  const N = 13, eje = a.clone().sub(de);
  const u = { k: { value: 0 }, eje: { value: eje }, alto: { value: alto }, ...colores(p) };
  const mat = velo(
    `
    uniform float k,alto;
    uniform vec3 eje;
    varying vec2 v;
    void main(){
      float i=float(gl_InstanceID), q=(i+.5)/${N}., lado=mod(i,2.)*2.-1.;
      vec3 z=dado3(vec3(i,2.7,5.1));
      // Nace en el centro de la grieta y corre hacia los dos extremos.
      float s=clamp((k-.34*abs(q-.5)*2.)/.66,0.,1.);
      float sube=min(1.,s*5.)*(1.-smoothstep(.42,1.,s));
      float h=alto*(.46+.62*z.x)*(1.-.45*abs(q-.5)*2.)*sube;
      vec3 d=normalize(eje), n=vec3(-d.z,0.,d.x), o=modelMatrix[3].xyz+eje*(.14+.72*q)+n*lado*(.10+.13*z.y);
      vec3 al=normalize(vec3(cameraPosition.x-o.x,0.,cameraPosition.z-o.z)), der=vec3(al.z,0.,-al.x);
      float y=uv.y;
      vec3 w=o+vec3(0.,.03+y*h,0.)+n*lado*y*y*h*.42+der*position.x*(.27+.11*z.z)*(1.-y)*(.4+.6*sube);
      v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    `
    ${COLORES}
    varying vec2 v;
    void main(){
      float x=v.x+.05*sin(17.*v.y);
      if(x<.03||x>.97)discard;
      vec3 c=x<.16||x>.86||v.y>.94?tinta:x<.36?hondo:x<.64?vivo:claro;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 10), mat, N);
  m.position.copy(de).setY(0);
  m.frustumCulled = false;
  m.renderOrder = 3;
  c.efectos.agregar(m, dura, (k) => {
    u.k.value = k;
  });
}

/** Cintas de humo que dan vueltas alrededor de una cabeza y no dejan ver. */
export function venda(c: Campo, sigue: () => T.Vector3, p: Paleta, dura: number) {
  const N = 9, u = { t: { value: 0 }, crece: { value: 0 }, ...colores(p) };
  const mat = velo(
    `
    uniform float t,crece;
    varying vec2 v;flat varying float claridad;
    void main(){
      float i=float(gl_InstanceID), x=uv.x, lado=mod(i,2.)*2.-1.;
      vec3 z=dado3(vec3(i,8.3,1.9));
      float a=i*2.4+lado*(x*(2.3+z.x)+t*(1.5+1.1*z.y)), curva=sin(3.14159*x);
      float r=(.30+.27*z.z+.05*sin(a*2.+t*3.))*(1.7-.7*crece);
      float h=(i/${N - 1}.-.5)*.86+.10*sin(a+t*2.+i)+(x-.5)*.20*lado;
      vec3 q=vec3(cos(a)*r,h+position.y*curva*(.20+.13*z.x)*crece,sin(a)*r);
      claridad=z.y;
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`,
    `
    ${COLORES}
    varying vec2 v;flat varying float claridad;
    void main(){
      float y=v.y+.07*sin(23.*v.x)+.04*sin(57.*v.x);
      if(y<.05||y>.95||(y>.72&&fract(9.*y+2.*v.x)<.30))discard;
      vec3 c=y<.20||y>.86?tinta:y<.62?mix(hondo,vivo,step(.5,claridad)):y<.74?claro:vivo;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 34, 1), mat, N);
  m.frustumCulled = false;
  m.renderOrder = 4;
  c.efectos.agregar(m, dura, (_, s) => {
    m.position.copy(sigue());
    u.t.value = Math.floor(s * 20) / 20;
    u.crece.value = limitar(suave(0, 0.28, s) * suave(0, 0.35, dura - s), 0.0001, 1);
  });
}
