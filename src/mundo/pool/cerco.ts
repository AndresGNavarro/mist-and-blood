import * as THREE from 'three';
import type { Efectos } from '../efectos.ts';
import { velo, TAU } from './base.ts';
import { estampa } from './estampa.ts';
import type { Pool } from './pool.ts';
import { grabar } from '../sellos.ts';
import { suave } from '../ruido.ts';

// Dos pruebas de campo. La carta decide dónde y cuándo, el estilo solo recibe la posición.
export type Estilo = 'rubrica' | 'materia';
const plano = `
  varying vec2 p;
  void main(){
    p=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const comun = `
  uniform float t, golpe, agua, inicio, fase;
  varying vec2 p;
  float linea(float d, float w){return 1.-smoothstep(w,w+max(fwidth(d),.003),abs(d));}
  vec3 claro(){return mix(vec3(2.3,1.16,.21),vec3(.58,1.85,2.4),agua);}
  vec3 vivo(){return mix(vec3(1.32,.063,.003),vec3(.008,.41,1.24),agua);}
`;

// El sello lleva la marca del libro en el centro y seis plumines en las esquinas.
const rubrica =
  comun +
  `
  uniform sampler2D firma;
  void main(){
    float h=hexa(p),r=length(p),a=atan(p.y,p.x);
    if(h>.983)discard;
    float reloj=a/TAU-t*.044;
    vec2 q=vec2(cos(a),sin(a));
    float borde=linea(r-.846,.012)+linea(r-.923,.005);
    float raya=abs(fract(reloj*36.+.5)-.5);
    float marcas=(1.-smoothstep(.06,.14,raya))*linea(r-.785,.032);
    float cruce=abs(fract(6.*a/TAU)-.5);
    float rombo=abs(r-.887)+cruce*.91;
    float oro=linea(rombo-.104,.012)+linea(rombo,.047);
    float onda=.535+.07*sin(3.*a+1.55*t);
    float lazo=linea(r-onda,.017)+linea(r-1.07+onda,.009);
    float glifo=texture2D(firma,p*vec2(1.23,-1.23)+.5).a*step(r,.41);
    float escritura=smoothstep(.0,.08,inicio-fract(a/TAU+.5)*.89);
    float pulso=pow(max(0.,cos(3.*a-4.*t)),10.);
    vec3 base=mix(vec3(.09,.003,.012),vec3(.005,.021,.085),agua);
    vec3 c=base+vivo()*(.17*exp(-14.*abs(r-.72))+.16*golpe);
    c+=mix(vivo(),claro(),.52+pulso*.48)*(borde+oro+marcas)*escritura;
    c+=lazo*vivo()*.82+glifo*claro()*.92;
    c+=vivo()*(.14*linea(h-.95,.009)+.5*exp(-28.*abs(r-.84))*pulso);
    gl_FragColor=vec4(c,.93);
  }`;

const materia =
  comun +
  `
  void main(){
    float r=length(p),h=hexa(p);
    if(h>.988)discard;
    float n=capas(vec3(p*3.5,t*.58+fase));
    float orilla=r+.24*(n-.48);
    float op=1.-smoothstep(.86,.993,orilla);
    float frente=linea(r-inicio*.95,.032)*golpe;
    vec3 c;
    if(agua>.5){
      float x=capas(vec3(p*5.,fase-t*.9));
      float onda=r+.09*(n-.5);
      float cresta=pow(.5+.5*cos(25.*onda-5.*t),6.);
      float espuma=smoothstep(.82,.94,orilla)+cresta*.5+frente;
      float brillo=pow(max(0.,1.-abs(x-.51)*5.),4.);
      c=mix(vec3(.001,.032,.14),vec3(.012,.47,.66),n*n*1.6);
      c+=vec3(.23,.97,1.)*brillo*.45+espuma*vec3(.63,1.2,1.32)*(.32+x);
    }else{
      float costra=placas(vec3(p*4.4,.5)).x;
      float grieta=exp(-15.*costra)*smoothstep(.26,.69,n);
      float ascua=exp(-6.*abs(orilla-.69));
      c=vec3(.029,.004,.007)+vivo()*(grieta*.95+ascua*(.25+n)+.09*n+frente);
      c+=claro()*ascua*pow(n,3.);
    }
    gl_FragColor=vec4(c*op,op*.94);
  }`;

// Un par de trazos afilados en espiral, con el borde de una pluma partida.
const pluma = `
  uniform float t, golpe, agua, giro, inicio;
  varying vec2 v;
  void main(){
    v=uv;
    float u=v.x*inicio, a=giro+u*5.55-t*(1.27-.52*agua);
    float punta=pow(max(.0,sin(u*3.14159)),.74);
    float alto=(1.-.48*agua)*(.8+.72*golpe);
    float r=.81-.29*u*u+.057*sin(a*3.+t);
    float y=.042+alto*(.97*u*u+(.07+.41*v.y)*punta+.07*sin(a*2.)*punta);
    vec3 w=vec3(r*cos(a),y,r*sin(a));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
  }`;
const filo =
  comun.replace('varying vec2 p;', 'varying vec2 v;') +
  `
  void main(){
    float k=v.y;
    float tinta=linea(k-.22,.12)+linea(k-.84,.023);
    float oro=linea(k-.055,.042)+linea(k-.68,.015);
    float luz=pow(v.x,3.);
    vec3 c=mix(vivo(),claro(),luz);
    gl_FragColor=vec4(c*(tinta+.046)+claro()*oro,.86*tinta+.77*oro+.06);
  }`;

// Dos superficies concéntricas, desplazadas a distinta velocidad para dar profundidad.
const remolino = `
  uniform float t, golpe, agua, giro;
  varying vec2 v;
  void main(){
    v=uv;
    float a=uv.x*TAU, y=uv.y;
    float r=mix(.76-.21*giro,.55+.39*y,agua);
    r+=.046*sin(a*6.+t*3.)+.128*y*sin(a*4.+t*3.);
    a+=y*.57*sin(a*3.+t*2.)+.54*y;
    float altura=mix(1.28+.78*golpe,.31+.66*golpe,agua);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),.04+altura*y,r*sin(a),1.);
  }`;
const llama =
  comun.replace('varying vec2 p;', 'varying vec2 v;') +
  `
  uniform float giro;
  void main(){
    float y=v.y,a=TAU*v.x+.72*y-t*.65+giro*2.+fase;
    vec2 dir=vec2(cos(a),sin(a));
    float b=capas(vec3(dir*3.95,y*3.6-t*3.5));
    float n=capas(vec3(dir*6.7+b*1.1,y*5.3-t*4.8));
    float d=(b*.73+n*.56-.18)-y*.72;
    float val=smoothstep(.035,.32,d)*(1.-smoothstep(.65,1.,y));
    vec3 c;
    if(agua>.5){
      val*=.77;
      c=mix(vivo()*.43,claro(),.68*(1.-smoothstep(.08,.25,d)));
    }else{
      c=mix(vec3(.73,.006,.001),vec3(1.84,.19,.003),smoothstep(.14,.41,d));
      c=mix(c,vec3(2.7,1.52,.11),smoothstep(.39,.64,d));
    }
    gl_FragColor=vec4(c*val,val*.96);
  }`;

// Una sola malla instanciada para las motas de cada casilla.
function motas(g: THREE.Group, agua: boolean, plumin: boolean) {
  // El acabado del patio contornea la profundidad. Una chispa no debe tener borde negro.
  const mat = new THREE.MeshBasicMaterial({ color: agua ? '#bcffff' : '#ffcc61', transparent: true, depthWrite: false });
  const n = plumin ? 6 : 34;
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), mat, n);
  const o = new THREE.Object3D();
  m.frustumCulled = false;
  m.renderOrder = 4;
  g.add(m);
  return (s: number, golpe: number) => {
    for (let i = 0; i < n; ++i) {
      const f = (s * (agua ? 0.92 : 0.67) + i * 0.413 + i * i * 0.032) % 1;
      const a = (i * TAU) / (plumin ? n : 1.618) - s * (plumin ? 0.53 : 1.25) + f * 0.4;
      const r = plumin ? 0.88 : agua ? 0.56 + 0.38 * f : 0.73 + 0.16 * Math.sin(i * 3 + f * 5);
      const y = plumin
        ? 0.34 + 0.12 * Math.cos(3 * a + s * 2)
        : agua
          ? (0.44 + golpe) * 4 * f * (1 - f)
          : 0.18 + f * (1.68 + golpe * 0.72);
      o.position.set(r * Math.cos(a), y, r * Math.sin(a));
      const z = plumin ? 0.052 : (0.012 + 0.019 * (0.5 + 0.5 * Math.sin(i * 217))) * Math.sin(Math.PI * f);
      o.scale.set(z, z * (plumin ? 2.6 : agua ? 1.62 : 2.55), z);
      o.rotation.z = plumin ? 0 : 0.27 * Math.cos(a);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

export function campoCerco(e: Efectos, pie: THREE.Vector3, elemento: 'agua' | 'incendio', dura: number, estilo: Estilo) {
  const A = estilo === 'rubrica',
    agua = elemento === 'agua';
  const g = new THREE.Group();
  g.position.copy(pie);
  const u = {
    agua: { value: +agua },
    fase: { value: pie.x * 8.37 + pie.z },
    t: { value: 0 },
    golpe: { value: 0 },
    inicio: { value: 0 },
  };
  const suelo = velo(plano, A ? rubrica : materia, A ? { ...u, firma: { value: grabar('cronista') } } : u);
  const disco = new THREE.Mesh(new THREE.PlaneGeometry(2.32, 2.32).rotateX(-Math.PI / 2), suelo);
  disco.position.y = 0.038;
  disco.renderOrder = 1;
  g.add(disco);
  const superficie = new THREE.PlaneGeometry(1, 1, 80, A ? 1 : 14);
  for (const i of [0, 1]) {
    const mat = velo(A ? pluma : remolino, A ? filo : llama, { ...u, giro: { value: A ? i * Math.PI : i } });
    const curva = new THREE.Mesh(superficie, mat);
    curva.frustumCulled = false;
    curva.renderOrder = 3 - i;
    g.add(curva);
  }
  const subir = motas(g, agua, A);
  e.agregar(g, dura, (_, s) => {
    u.t.value = s;
    u.inicio.value = suave(0, 0.42, s);
    u.golpe.value = suave(0, 0.16, s) * suave(0.82, 0.18, s);
    g.scale.setScalar(Math.max(0.001, suave(0, 0.26, s) * suave(0, 0.34, dura - s)));
    subir(s, u.golpe.value);
  });
}

// Adaptador para el patio. Restringido al ensayo de esta carta.
export function poolCerco(estilo: Estilo): Pool {
  return {
    ...estampa,
    nombre: estilo === 'rubrica' ? 'Rúbrica' : 'Materia viva',
    idea: estilo === 'rubrica' ? 'El libro firma la casilla.' : 'El elemento transforma la piedra.',
    terreno(c, p, el, d) {
      if (el === 'incendio') campoCerco(c.efectos, p, el, d, estilo);
      else estampa.terreno(c, p, el, d);
    },
    rastro(c, p, el, d) {
      if (el === 'agua') campoCerco(c.efectos, p, el, d, estilo);
      else estampa.rastro(c, p, el, d);
    },
  };
}
