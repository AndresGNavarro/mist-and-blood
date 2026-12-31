import * as T from 'three';
import type { Terreno } from '../../reglas/losetas.ts';
import type { Efectos } from '../efectos.ts';
import { suave } from '../ruido.ts';
import { velo } from './base.ts';
import { ASPECTOS } from './elementos.ts';
import type { Gajo, Vida } from './grabado.ts';

// Los trazos siguen el movimiento del elemento. El último número controla el relieve
// de los símbolos que aún hacen falta para reconocer la casilla (campanas, fauces…).
type Perfil = [cantidad: number, arco: number, alto: number, ancho: number, giro: number, relieve: number];
export const CORTES: Record<Terreno, Perfil> = {
  fuego: [5, 0.94, 0.89, 0.38, 1.63, 0],
  agua: [5, 1.65, 0.46, 0.27, 2.9, 0],
  tierra: [6, 0.68, 0.37, 0.35, 0, 0.96],
  aire: [3, 2.87, 0.89, 0.17, -3.52, 0],
  luz: [8, 0.46, 0.91, 0.13, 0.42, 0.84],
  oscuridad: [5, 1.28, 0.98, 0.36, -1.3, 0],
  vapor: [4, 1.43, 0.67, 0.19, -0.84, 0.76],
  lodo: [4, 1.16, 0.23, 0.23, 0.48, 0.84],
  incendio: [5, 1.65, 1.07, 0.47, 2.9, 0],
  lava: [5, 1.29, 0.32, 0.38, 0.73, 0.71],
  escarcha: [6, 0.58, 0.47, 0.18, -0.36, 0.93],
  remolino: [3, 2.94, 1.1, 0.18, 4.1, 0.84],
  fulgor: [6, 0.88, 0.43, 0.16, 1.49, 1],
  manantial: [4, 1.88, 0.59, 0.21, -1.84, 0.91],
  cristal: [5, 0.72, 0.51, 0.15, 0.58, 0.93],
  claridad: [3, 2.28, 0.32, 0.12, 1.06, 0.91],
  brasa: [3, 0.95, 0.23, 0.16, 0.17, 0.99],
  ponzona: [4, 1.39, 0.39, 0.19, -0.86, 0.88],
  fosa: [5, 1.16, 0.22, 0.17, -0.65, 1],
  silencio: [3, 1.51, 0.21, 0.17, 0, 0.93],
  eclipse: [3, 2.25, 0.34, 0.19, -0.7, 1],
};

// Dentro del marco se conserva el motivo de cada terreno. Hacia afuera se abre
// en tajos diagonales. Los gajos pequeños usan su propia coordenada local.
export const SUELO_CORTE = /* glsl */ `
  if(estilo>.5){
    float ang=atan(visto.y,visto.x), rad=length(visto);
    float giro=ang/TAU*3.-rad*.61+t*ritmo*.085;
    float cu=fract(giro), filoT=.39+.51*cu-rad;
    vec3 carbon=mix(tinta,hondo,.22);
    vec3 fondo=mix(carbon,c,.36+.49*(1.-smoothstep(.18,.6,rad)));
    float surco=1.-smoothstep(.012,.038,abs(filoT)-.103*cu);
    vec3 trazo=mix(vivo*1.32,papel*1.37,step(.048,filoT));
    fondo=mix(fondo,carbon,1.-smoothstep(.02,.06,abs(filoT)-.12*cu));
    fondo=mix(fondo,trazo,surco);
    float rayo=ang*24./TAU, punta=1.-abs(fract(rayo)-.5)*2.;
    float raya=smoothstep(.7,1.,punta)*smoothstep(.62+.23*dado(vec3(floor(rayo),0.,1.)),.99,rad);
    c=mix(fondo,papel,raya*.78*step(rad,1.));
    if(lente.z>1.15)c=mix(c,carbon,smoothstep(1.,1.26,rad));
  }
`;

const vertice = /* glsl */ `
  uniform float t, fase, fuerza, alto, ancho, arco, giro, n, parte, mineral, carbon;
  uniform vec2 sector;
  varying vec2 v;varying vec2 plano;flat varying float chispa, pulso;
  void main(){
    float i=float(gl_InstanceID), u=uv.x, a=i*TAU/n+fase;
    chispa=step(n,i);
    pulso=0.;
    if(chispa>.5){
      float sal=dado(vec3(i,1.,2.)), k=fract(t*(.63+.26*sal)+sal*7.);
      float giroMota=i*2.4+fase+t*giro*.36, r=.48+.43*sal;
      plano=r*vec2(cos(giroMota),sin(giroMota));
      float sube=.18+k*(.34+alto*1.18+.36*sal);
      float escala=sin(k*3.14159)*(.036+.066*sal)*(1.+fuerza);
      if(mineral+carbon>.5){
        // Cada sector recibe destellos propios, incluso si ocupa solo un sexto de loseta.
        float aMota=sector.y<3.2?sector.x+(sal*1.72-.86)*sector.y:i*2.4+fase;
        float latido=sin(k*3.14159);
        pulso=latido;
        if(mineral>.5){
          sube=.67+sal*.54+.27*k;
          escala=(.15+.16*sal)*pow(latido,2.)*(1.+.5*fuerza);
          r=.52+.36*fract(i*.62);
        }else{
          aMota+=.13*sin(k*6.+i);
          sube=.20+k*(.70+.94*sal);
          escala=(.055+.083*sal)*sqrt(max(0.,latido))*(1.+fuerza*.58);
          r=.37+.44*fract(i*.618);
        }
        plano=r*vec2(cos(aMota),sin(aMota));
      }
      vec4 o=modelViewMatrix*vec4(plano.x,sube,plano.y,1.);
      v=uv; o.xy+=(mineral>.5?position.xy*vec2(.86,1.24):vec2(position.x*.61+position.y*.48,position.y*1.83))*escala;
      gl_Position=projectionMatrix*o;
      return;
    }
    float k=sin(3.14159*u), z=uv.y;
    a+=t*giro+u*arco;
    float r=.73+.12*sin(a*2.+t)+.07*sin(a*4.+u*6.)+.027*z*k;
    float y=(.61+.48*fract(i*.68+.32))*u*u*alto+z*ancho*k*(1.-u*.53);
    if(abs(giro)<.01){r=.71+.14*u; y=.032+alto*.2*u+z*ancho*k;}
    else y+=.079*sin(a*4.)*u*alto;
    y*=1.+fuerza*.73;
    vec2 direccion=vec2(cos(a),sin(a));
    plano=r*direccion;
    vec2 ojo=cameraPosition.xz-modelMatrix[3].xz;
    float frente=dot(direccion,normalize(ojo+.0001));
    y*=1.-.38*smoothstep(.1,.94,frente);
    v=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(plano.x,.054+y,plano.y,1.);
  }`;

const piel = /* glsl */ `
  uniform float parte,estado,fuerza,mineral,carbon;
  uniform vec2 sector;
  uniform vec3 vivo,papel,hondo;
  varying vec2 v;varying vec2 plano;flat varying float chispa, pulso;
  void main(){
    if(parte*plano.x<-.001)discard;
    float a=atan(plano.y,plano.x);
    if(abs(mod(a-sector.x+TAU*.5,TAU)-TAU*.5)>sector.y)discard;
    if(chispa>.5){
      vec2 q=abs(v*2.-1.);
      if(mineral>.5){
        float cruz=sqrt(q.x)+sqrt(q.y);
        if(cruz>1.06)discard;
        vec3 oro=mix(vec3(3.,2.6,1.68),vec3(1.65,.88,.23),smoothstep(.48,1.02,cruz));
        gl_FragColor=vec4(oro*(1.-.64*estado),1.);return;
      }
      if(carbon>.5){
        float d=q.x+.73*q.y;
        if(d>.97)discard;
        vec3 ascua=mix(vec3(1.9,.077,.004),vec3(3.6,1.42,.17),pulso*(1.-smoothstep(.23,.85,d)));
        gl_FragColor=vec4(ascua*(1.-.66*estado),1.);return;
      }
      if(abs(v.y-.5)+abs(v.x-.5)>.5)discard;
      gl_FragColor=vec4(mix(papel*1.8,vivo,estado),1.);
      return;
    }
    // La tierra lleva la orilla ondulada; los demás tajos, desgarrada.
    float d=v.y+(mineral>.5?.06*sin(v.x*7.+1.):.11*sin(v.x*15.)+.04*sin(v.x*44.));
    vec3 c=mix(vivo*1.38,papel*1.36,step(.54,d));
    if(d<.19||d>.84)c=tinta;
    if(d>.72&&v.x<.37&&fract(52.*v.y+v.x*3.)<.54)discard;
    c=mix(c,hondo,.64*estado);
    gl_FragColor=vec4(c*(1.+fuerza*.43),1.);
  }`;

// Una sola llamada de dibujo por conjunto, incluso cuando contiene ocho cortes.
export function cintasDeTinta(e: Efectos, pie: T.Vector3, el: Terreno, dura: number, vida?: Vida, parte = 0, g?: Gajo) {
  const [n, arco, alto, ancho, giro] = CORTES[el];
  const [hondo, vivo, papel] = ASPECTOS[el].tinte.map((c) => new T.Color(c));
  if (el === 'incendio') vivo.setRGB(1.1, 0.032, 0.003);
  const u = {
    mineral: { value: Number(el === 'tierra') },
    carbon: { value: Number(el === 'brasa') },
    t: { value: 0 },
    fase: { value: pie.x * 0.73 + pie.z * 1.21 },
    fuerza: { value: 0 },
    estado: { value: 0 },
    n: { value: n },
    arco: { value: arco },
    alto: { value: alto },
    ancho: { value: ancho },
    giro: { value: giro },
    parte: { value: parte },
    sector: { value: new T.Vector2(g?.centro ?? 0, g?.medio ?? 9) },
    hondo: { value: hondo },
    vivo: { value: vivo },
    papel: { value: papel },
  };
  const cantidad = el === 'brasa' ? 19 : el === 'silencio' ? 0 : 9;
  const motas = g && g.medio < 1.7 ? Math.ceil(cantidad / 3) : cantidad;
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 38, 2), velo(vertice, piel, u), n + motas);
  m.position.copy(pie);
  m.renderOrder = 3;
  m.frustumCulled = false;
  e.agregar(m, dura, (_, s) => {
    const { mengua = 0, late = 0, fuera = 0 } = vida ?? {};
    if (fuera >= 1) {
      e.retirar(m);
      return;
    }
    u.t.value = Math.floor(s * 18) / 18;
    u.fuerza.value = Math.max(suave(0.44, 0.08, s), late);
    u.estado.value = mengua;
    const k = Math.max(0.001, suave(0, 0.24, s) * suave(0, 0.3, dura - s) * (1 - fuera));
    m.scale.set(k, k * (1 - 0.5 * mengua) * (g && g.medio < 1.7 ? 0.68 : 1), k);
  });
}

// Cortes blancos y de color de corta duración en la unión. Se limitan al lugar del impacto.
export function estallidoLocal(e: Efectos, en: T.Vector3, el: Terreno | readonly [string, string, string], radio: number, dura = 0.36) {
  const [, vivo, papel] = typeof el === 'string' ? ASPECTOS[el].tinte : el;
  const mat = velo(
    `
    varying vec2 p;
    void main(){
      p=position.xy;
      vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.);
      o.xy+=p*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*o;
    }`,
    `
    varying vec2 p;
    uniform float k;
    uniform vec3 vivo,papel;
    void main(){
      float a=atan(p.y,p.x), r=length(p);
      float i=a*21./TAU, z=dado(vec3(floor(i),2.,1.));
      float punta=pow(1.-abs(fract(i)-.5)*2.,3.);
      float largo=.13+punta*(.28+.56*z);
      float d=largo-r;
      float filo=.038*(1.-abs(p.x))-abs(p.y-.39*p.x);
      if(max(d,filo)<0.||r<k*k*.89)discard;
      vec3 c=filo>.0?papel*2.:d<.021?tinta:d<.081?vivo:papel*1.55;
      gl_FragColor=vec4(c,1.);
    }`,
    { k: { value: 0 }, vivo: { value: new T.Color(vivo) }, papel: { value: new T.Color(papel) } },
  );
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  m.position.copy(en);
  m.position.y += 0.24 * radio;
  m.frustumCulled = false;
  m.renderOrder = 5;
  e.agregar(m, dura, (k) => {
    mat.uniforms.k.value = k;
    m.scale.setScalar(radio * (0.38 + 0.62 * suave(0, 0.32, k)));
  });
}
