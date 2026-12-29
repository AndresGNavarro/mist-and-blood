import * as THREE from 'three';
import type { Efectos } from './efectos.ts';
import { suave } from './ruido.ts';

// Zarka quema, Nelúa moja, Pálem hace vibrar. El vapor de la Velada no deja fuego.
const MEDIOS = { brasa: 0, agua: 1, voz: 2, vapor: 3, tierra: 4 };
type Medio = keyof typeof MEDIOS;

const ruido = /* glsl */ `
  float dado(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float grano(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(dado(i),dado(i+vec2(1.,0.)),f.x),
               mix(dado(i+vec2(0.,1.)),dado(i+1.),f.x),f.y);
  }
  float linea(float x,float w){ return 1.-smoothstep(.0,w,abs(x)); }
`;
const uvPlano = 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function superficie(medio: Medio, fragmentShader: string, vertexShader = uvPlano) {
  return new THREE.ShaderMaterial({
    uniforms: { medio: { value: MEDIOS[medio] }, t: { value: 0 }, k: { value: 0 } },
    vertexShader, fragmentShader: `varying vec2 v; uniform float medio, t, k;\n${ruido}\n${fragmentShader}`,
    side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

const suelo = /* glsl */ `
  void main(){
    vec2 p=2.*v-1.;
    float r=length(p);
    if (r>1.) discard;
    float a=atan(p.y,p.x+.00001);
    float roca=grano(p*7.)*.68+grano(p*23.)*.32;
    float d=r+.22*(roca-.5)+.054*sin(7.*a+2.*r);
    float frente=1.-pow(1.-min(1.,t*2.65),3.);
    float borde=frente*(.85-.16*k)-d;
    float queda=(1.-smoothstep(.56,1.,k))*smoothstep(-.05,.04,borde)*(1.-smoothstep(.88,1.,r));
    if(queda<=.001) discard;
    vec3 luz; float tapa;
    if(medio<.5) {
      // La rotura queda fija. Solo viajan por ella los puntos de mayor temperatura.
      float g=1.91*a + .6*roca + .18*grano(p*37.);
      float z=abs(fract(g)-.5);
      float ramal=abs(fract(g*1.61+.85*r+.22*roca)-.5)+.18*z;
      float fisura=min(z,ramal);
      float hierro=linea(fisura,.18);
      float ascuas=linea(fisura,.087)*smoothstep(.1,.52,roca+.15*sin(d*36.-7.*t)-k*.26);
      float calor=(1.-smoothstep(.05,.9,k))*(1.-smoothstep(.57,.98,r));
      luz=vec3(.055,.008,.013)*(1.-hierro)+vec3(.44,.025,.004)*hierro*calor;
      luz+=vec3(2.45,.33,.018)*ascuas*calor+vec3(.39,.048,.006)*exp(-r*4.)*calor;
      tapa=.54+.28*hierro;
    } else if(medio>3.5) {
      // Lajas concéntricas de tierra partida. El oro se ve solo en los cantos.
      float veta=3.4*r+.29*roca+.16*cos(6.*a);
      float junta=min(abs(fract(veta)-.5),abs(fract(a*2.86+.26*roca+floor(veta+.5)*.38)-.5));
      float arista=linea(junta-.083,.052)*smoothstep(.22,.72,roca);
      luz=mix(vec3(.024,.012,.018), vec3(.32,.15,.056)*roca, smoothstep(.02,.11,junta));
      luz+=vec3(.92,.44,.14)*arista;
      tapa=.90;
    } else if(medio<1.5) {
      vec2 q=p*4.6+vec2(sin(p.y*9.-t*3.),cos(p.x*7.+t*2.))*.34;
      float trama=grano(q+vec2(-.4,.5)*t)-grano(q*1.41+vec2(.52,-.4)*t);
      float reflejo=linea(trama,.11)*(.18+.7*max(0.,cos(p.y*7.+2.*t)));
      float cresta=linea(fract(3.7*r-1.8*t+.25*roca)-.5,.115)*smoothstep(.06,.36,r);
      float espuma=linea(borde-.034,.06)*smoothstep(.32,.55,roca);
      luz=vec3(.008,.103,.21)+vec3(.075,.68,.86)*(reflejo*.58+cresta*.53+espuma);
      luz+=vec3(.53,.94,1.)*pow(espuma,3.);
      tapa=.47+.18*cresta;
    } else {
      float onda=linea(fract(3.3*r-t*2.6+.17*roca)-.5,.11)*smoothstep(.28,.65,roca);
      float rayos=pow(.5+.5*cos(18.*a+roca*1.5),6.)*(1.-r);
      luz=medio<2.5 ? vec3(1.35,.59,.095)*(.42*onda+.36*rayos+.072)
                    : mix(vec3(.023,.009,.069),vec3(.35,.121,.61),roca*roca+onda*.26);
      tapa=medio<2.5 ? .19 : .64;
    }
    gl_FragColor=vec4(luz*queda,tapa*queda);
  }`;

/** Una marca pasajera anclada al punto de contacto aunque el blanco se desplace. */
export function huella(e: Efectos, pie: THREE.Vector3, medio: Medio, radio: number, dura = 1.7): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), superficie(medio, suelo));
  m.position.copy(pie).setY(.034); m.scale.setScalar(radio);
  e.agregar(m, dura, (k, t) => {
    m.material.uniforms.t.value = t; m.material.uniforms.k.value = k;
  });
}

const levantar = /* glsl */ `
  varying vec2 v;
  uniform float medio,t,k;
  void main(){
    v=uv;
    float a=uv.x*6.2831853, y=uv.y;
    float golpe=1.-pow(1.-min(1.,k*2.7),3.);
    float punta=.5+.5*cos(a*9.+sin(5.*a)*1.3);
    float varia=.68+.19*cos(a*7.-.3)+.13*sin(a*4.);
    float r,h;
    if(medio<.5){
      // Puntas de fuego dobladas por el aire, con la raíz fija.
      r=.43+.2*golpe+.28*y*y+.09*sin(a*5.+y*4.-5.*t)*y;
      h=varia*(.54+.83*punta)*golpe*(1.-.37*k);
      a+=y*(.36*sin(6.*t+a*3.)+.36);
    } else if(medio<1.5) {
      // La base de la salpicadura se abre al caer, la cresta se vuelve hacia fuera.
      r=.23+.51*golpe+.31*y*y+.08*varia;
      h=varia*(.74+.34*punta)*4.*k*(1.-k);
      a+=.59*k+.37*y;
      r+=.18*y*y*sin(k*3.14);
    } else {
      r=.49+.42*golpe+.1*y;
      h=varia*(.61+.42*punta)*golpe;
      a+=.23*k;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,h*y,sin(a)*r,1.);
  }`;
const crestas = /* glsl */ `
  void main(){
    float y=v.y,a=6.2831853*v.x;
    vec2 dir=vec2(cos(a),sin(a));
    float n=grano(dir*8.+vec2(y*1.3,y*3.-t*4.));
    float lomo=.57+.21*sin(a*9.+sin(a*5.)*1.3+1.5708)+.28*n;
    float cortes=.5+.5*sin(a*16.+sin(5.*a)+y*.8);
    float d=lomo-y-.46*smoothstep(.54,1.,k);
    float f=smoothstep(0.,.12,k)*(1.-smoothstep(.48,1.,k));
    vec3 luz; float alfa;
    if(medio<.5){
      d-=.26*cortes+.15*sin(a*21.-y*4.+t*7.);
      if(d<0.) discard;
      luz=mix(vec3(.72,.016,.006),vec3(2.1,.27,.018),smoothstep(.015,.08,d));
      luz=mix(luz,vec3(2.35,1.14,.19),smoothstep(.21,.31,d));
      if (d<.019) luz=vec3(.21,.012,.01);
      alfa=.46+.37*smoothstep(.04,.26,d);
    } else if(medio<1.5) {
      d-=.12*cortes;
      if(d<0. || (y>.29 && n<.18)) discard;
      float filo=1.-smoothstep(.03,.10,d);
      float espuma=smoothstep(.75,.9,cortes)*smoothstep(.12,.67,y);
      luz=mix(vec3(.008,.085,.38),vec3(.025,.55,.93),smoothstep(.19,.28,n+.16*y));
      luz=mix(luz,vec3(.67,1.38,1.68),max(filo,espuma));
      alfa=.41+.42*max(filo,espuma);
    } else {
      float x=abs(fract(v.x*30.)-.5);
      float alto=.27+.63*pow(.5+.5*cos(floor(v.x*30.)*2.513),2.);
      float canto=1.-smoothstep(.013,.059,x+.19*y/alto-.15);
      luz=vec3(1.67,.83,.19)*canto*(1.-smoothstep(.0,alto,y));
      alfa=.36*luz.g;
    }
    float op=f*smoothstep(.0,.09,y)*alfa;
    gl_FragColor=vec4(luz*op,op);
  }`;

/** Una sola superficie en 3D para el frente que sube del impacto y se fragmenta. */
export function brote(e: Efectos, pie: THREE.Vector3, medio: Exclude<Medio, 'vapor' | 'tierra'>, radio: number, alto: number, dura = .76): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 136, 11), superficie(medio, crestas, levantar));
  m.position.copy(pie).setY(.042); m.renderOrder = 2;
  m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), 1.65);
  e.agregar(m, dura, (k, t) => {
    const r = radio * (.55 + .45 * suave(0, .43, k));
    m.scale.set(r, alto, r);
    m.material.uniforms.t.value = t; m.material.uniforms.k.value = k;
  });
}

/** Dos abanicos se abren detrás del aliado. Cada pluma se dobla y se suelta desde la base. */
export function alas(e: Efectos, pie: THREE.Vector3, camara: THREE.Camera, voz: number, sube: number): void {
  const n = 3 + voz * 2;
  const mat = new THREE.ShaderMaterial({
    uniforms: { n: { value: n }, abre: { value: 0 }, recoge: { value: 0 } },
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      varying vec2 v; varying float orden;
      uniform float n, abre, recoge;
      void main(){
        float i=float(gl_InstanceID);
        float lado=mod(i,2.)*2.-1.;
        float j=floor(i*.5)/(n-1.);
        v=uv; orden=j;
        float s=uv.x, r=2.*uv.y-1.;
        float ala=smoothstep(0.,1.,min(1.,abre*(1.45-.42*j)));
        float eje=.25+ala*(.92-1.61*j)+recoge*.4;
        float t=s*(2.09-.75*j)*(.29+.71*ala);
        float ancho=sin(3.14159*s)*(.18+.07*j);
        float pliegue=ancho*r-.25*sin(s*3.14159);
        vec3 p=vec3(.09+t*cos(eje)-pliegue*sin(eje),t*sin(eje)+pliegue*cos(eje),0.);
        p.x*=lado;
        p.y+=recoge*(.34+.86*s+.34*j);
        p.z=-.34-.26*j+abs(r)*ancho+(1.-ala)*t*.51+.32*s*s;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 v; varying float orden;
      uniform float abre, recoge;
      void main(){
        float x=v.x, y=abs(v.y*2.-1.);
        float veta=sin(56.*x-4.*y+orden*5.);
        float seVa=1.-smoothstep(x,x+.14,recoge*1.34-.1*orden+.045*veta);
        float brillo=1.-smoothstep(0.,.12,abs(x-abre));
        float borde=smoothstep(.74,.98,y);
        float op=smoothstep(.0,.34,abre)*seVa*(.54+.36*borde);
        float tono=clamp(x+.08*veta-.28*orden,0.,1.);
        vec3 c=mix(vec3(.015,.067,.27),vec3(.085,.87,1.31),tono);
        c=mix(c,vec3(.72,1.22,1.43),max(borde,1.-smoothstep(.01,.081,y)));
        gl_FragColor=vec4((c+vec3(.18,.33,.38)*brillo)*op,op*.92);
      }`,
  });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 24, 4), mat, n * 2);
  m.position.copy(pie); m.rotation.y = Math.atan2(camara.position.x - pie.x, camara.position.z - pie.z);
  m.scale.setScalar(.48 + .16 * voz); m.frustumCulled = false; m.renderOrder = 3;
  e.agregar(m, sube + .85, (_, t) => {
    mat.uniforms.abre.value = suave(0, sube + .11, t);
    mat.uniforms.recoge.value = suave(sube + .12, sube + .85, t);
    m.position.y = .52 + .73 * suave(0, sube, t);
  });
}

/** Las polillas salen en espiral. Cada par de alas bate con una frecuencia propia. */
export function polillas(e: Efectos, pie: THREE.Vector3, color: THREE.Color, radio: number, n: number, dura: number): void {
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: color }, t: { value: 0 }, k: { value: 0 }, radio: { value: radio } },
    transparent: true, depthWrite: false, forceSinglePass: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 v;
      uniform float t,k,radio;
      void main(){
        float i=float(gl_InstanceID), j=fract(i*.61803);
        float vida=clamp(k*1.33-.33*j,0.,1.);
        float a=i*2.4+vida*(1.8+j*2.3);
        float r=radio*(.35+.81*vida+.22*sin(2.*i+vida*3.));
        vec3 p=vec3(cos(a)*r,.47+vida*(1.85+1.25*j)+.13*cos(9.*t+i),sin(a)*r);
        float escala=(.107+.084*j)*smoothstep(0.,.17,vida)*(1.-smoothstep(.67,1.,vida));
        float bate=sin(t*(15.+j*5.)+2.*i);
        v=position.xy;
        vec3 ala=vec3(v.x*(.76-.22*bate),v.y*.84+abs(v.x)*.45*bate,abs(v.x)*bate);
        float giro=.72*sin(a*3.+t);
        ala.xy=mat2(cos(giro),sin(giro),-sin(giro),cos(giro))*ala.xy;
        vec4 mv=modelViewMatrix*vec4(p,1.); mv.xyz+=ala*escala;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      uniform vec3 color;
      void main(){
        vec2 q=vec2(abs(v.x),v.y);
        float d=length((q-vec2(.49,.43))*vec2(1.94,2.8)+vec2(0.,1.86*(.49-q.x)));
        d=min(d,length((q-vec2(.34,-.29))*vec2(2.98,2.6)+vec2(0.,1.8*(q.x-.34))));
        d=min(d,length(q*vec2(13.,2.12)));
        if(d>1.)discard;
        vec3 luz=mix(color*1.52,vec3(1.55,1.31,1.23),smoothstep(.55,.98,d));
        gl_FragColor=vec4(luz,.93);
      }`,
  });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2, 4, 2), mat, n);
  m.position.copy(pie); m.frustumCulled = false; m.renderOrder = 5;
  e.agregar(m, dura, (k, t) => { mat.uniforms.t.value = t; mat.uniforms.k.value = k; });
}
