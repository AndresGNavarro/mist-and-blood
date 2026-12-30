import * as T from 'three';
import { TAU, velo } from './base.ts';
import { estampa } from './estampa.ts';
import { sembrar, suave } from '../ruido.ts';
import type { Efectos } from '../efectos.ts';
import type { Pool } from './pool.ts';

export type Cine = 'corte' | 'sol';
const comunes = `
  uniform float edad, tiempo, agua, sol, fuerza, semilla;
  vec3 brasa(){ return mix(mix(vec3(1.42,.033,.003),vec3(2.,.39,.025),sol),vec3(.017,.58,1.6),agua); }
  vec3 luz(){ return mix(vec3(2.6,1.73,.66),vec3(.84,2.,2.9),agua); }
  float l(float x,float w){return 1.-smoothstep(w,w+max(.002,fwidth(x)),abs(x));}
`;
const piso =
  comunes +
  `
  varying vec2 p;
  void main(){
    float r=length(p), a=atan(p.y,p.x), h=hexa(p);
    if(h>.987)discard;
    float u=a+tiempo*1.9-r*3.6;
    vec3 c=vec3(.009,.003,.018);
    if(sol<.5){
      // Cortes en espiral con extremos secos y núcleo de tinta.
      float curva=fract(u*3./TAU);
      float radio=.42+.5*curva;
      float d=r-radio+.025*sin(9.*u)+.017*sin(37.*u);
      float quemado=step(abs(d),.116*curva+.044);
      c+=brasa()*(quemado+.48*l(d+.185,.018)+.14*step(.5,fract(u*23.)));
      c=mix(c,luz(),l(d-.085*curva,.026)*step(.24,curva));
      c+=brasa()*l(h-.954,.014)*step(.33,fract(a*12./TAU));
      c+=luz()*l(r-.32,.017);
    }else{
      float n=capas(vec3(p*4.,tiempo*.85));
      float anillo=r+.068*(n-.5);
      float disco=exp(-abs(anillo-.74)*14.);
      float chorro=pow(.5+.5*cos(27.*anillo-5.*tiempo+2.*sin(u*3.)),4.);
      c+=brasa()*(.19*chorro+disco*(.36+n)+fuerza*.38);
      c+=luz()*(l(anillo-.75,.014)+l(anillo-.89,.004)*.61+.38*disco*chorro);
      c*=1.-smoothstep(.91,1.,r);
    }
    float cobertura=mix(1.,1.-smoothstep(.88,1.,r),sol);
    gl_FragColor=vec4(c*cobertura,cobertura*.94);
  }`;

// Cintas independientes que se retuercen alrededor del poste. La punta se afina al subir.
const cintas = `
  uniform float tiempo, agua, sol, fuerza, semilla;
  uniform float i;
  varying vec2 v;
  void main(){
    v=uv;
    float s=uv.x, alto=uv.y;
    float n=mix(5.,3.,sol), fase=i*TAU/n+semilla;
    float amplitud=sin(3.14159*s);
    float pulso=.92+.14*sin(tiempo*4.2+fase);
    float a=fase+tiempo*mix(2.9,1.59,sol)+s*mix(1.65,4.8,sol);
    float r=.73+.13*sin(a*2.+tiempo)+.072*sin(a*4.+s*6.);
    float y;
    if(sol<.5){
      float ancho=.48*amplitud*(1.-s*.53);
      y=.045+(.55+.57*fract(i*.68+.32))*s*s + alto*ancho+.09*s*sin(a*4.);
      r+=.16*s*s+.12*alto*amplitud;
    }else{
      r+=.07*amplitud*alto;
      y=.047+s*(.76+.22*sin(a*2.+fase))+.146*alto*amplitud;
    }
    y*=pulso*(1.-.51*agua)*(1.+1.28*fuerza);
    vec3 w=vec3(cos(a)*r,y,sin(a)*r);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
  }`;
const piel =
  comunes +
  `
  varying vec2 v;
  void main(){
    float x=v.x,y=v.y;
    if(sol<.5){
      float d=y+.11*sin(15.*x)+.04*sin(44.*x);
      vec3 c=mix(brasa(),luz(),step(.53,d));
      c=mix(c,vec3(.009,.001,.009),max(step(d,.14),step(.86,d)));
      if(d>.685&&x<.45&&fract(73.*y+3.*x)<.64)discard;
      gl_FragColor=vec4(c,1.);
    }else{
      float f=sin(3.14159*x);
      float arde=exp(-abs(y-.5)*6.)*f;
      vec3 c=(brasa()*2.3*arde+luz()*l(y-.47,.035)*f);
      gl_FragColor=vec4(c,.5*arde);
    }
  }`;

// Estallido de fragmentos con trayectoria balística y un segundo grupo en órbita.
function esquirlas(grupo: T.Group, agua: boolean, sol: boolean, fase: number) {
  const azar = sembrar(46 + Math.round(fase * 10)),
    n = sol ? 96 : 54;
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const m = new T.InstancedMesh(new T.OctahedronGeometry(1), material, n),
    o = new T.Object3D();
  m.frustumCulled = false;
  m.renderOrder = 7;
  grupo.add(m);
  const colores = agua ? [0x48bfff, 0xcbffff, 0x078dff] : sol ? [0xff9623, 0xffefa3, 0xff5b13] : [0xff3912, 0xffedab, 0x100714];
  const particulas = Array.from({ length: n }, (_, i) => {
    m.setColorAt(i, new T.Color(colores[i % 3]).multiplyScalar(sol ? 2.6 : 1.28));
    return { a: azar() * TAU, v: azar(), k: azar(), w: azar(), vuelo: i < n * 0.59 };
  });
  return (s: number) => {
    particulas.forEach(({ a, v, k, w, vuelo }, i) => {
      const t = s * (sol ? 0.77 : 1.12),
        f = vuelo ? Math.min(1, t / (0.56 + 0.63 * w)) : (t * 0.65 + w) % 1;
      const ang = a + (vuelo ? 0.48 * f : t * 1.88 + f * 2.2);
      const r = vuelo ? 0.26 + (0.76 + v * 0.96) * f : 0.54 + 0.35 * v;
      const ascenso = vuelo ? 4 * f * (1 - f) * (0.49 + 2.35 * k) : sol ? f * (0.92 + 1.38 * k) : f * (0.41 + 1.15 * k);
      const alto = ascenso * (agua ? 0.52 : 1);
      o.position.set(Math.cos(ang) * r, 0.056 + alto, Math.sin(ang) * r);
      const tam = Math.sin(Math.PI * f) * (sol ? 0.007 + 0.016 * v : 0.013 + 0.043 * v);
      o.scale.set(tam, tam * (vuelo ? 2 + 6 * (1 - f) : 1.7), tam * 0.69);
      o.rotation.set(Math.sin(ang) * (0.48 + f), 0, -Math.cos(ang) * (0.48 + f));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

const planoVertical = `
  varying vec2 p;
  void main(){
    p=position.xy;
    vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.);
    o.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    gl_Position=projectionMatrix*o;
  }`;
const fogonazo =
  comunes +
  `
  varying vec2 p;
  void main(){
    vec2 q=p;
    float r=length(q),a=atan(q.y,q.x);
    vec3 c;
    if(sol>.5){
      float y=q.y*.5+.5;
      float rayos=capas(vec3(q.x*13.,q.y*1.54-tiempo*3.,semilla));
      float d=abs(q.x+.066*(rayos-.49));
      float halo=exp(-d*8.)*.4+exp(-d*23.)*1.28;
      float haz=exp(-d*88.)*3.2+.56*pow(rayos,4.)*exp(-d*4.);
      float brillo=exp(-abs(y-.28)*90.-abs(q.x)*6.);
      c=(brasa()*halo+luz()*(brillo*2.+haz))*(1.-smoothstep(.44,1.,y))*smoothstep(.07,.19,y);
    }else{
      float g=a*19./TAU;
      float filo=pow(1.-abs(fract(g)-.5)*2.,3.)*(.34+.66*dado(vec3(floor(g),semilla,2.)));
      float d=filo+.13-r;
      if(d<0.)discard;
      c=mix(brasa(),luz(),step(.071,d));
    }
    gl_FragColor=vec4(c*fuerza,.14*fuerza);
  }`;

function animar(e: Efectos, p: T.Vector3, dura: number, agua: boolean, sol: boolean) {
  const g = new T.Group();
  g.position.copy(p);
  const fase = p.x * 0.73 + p.z * 1.21,
    u = {
      tiempo: { value: 0 },
      edad: { value: 0 },
      semilla: { value: fase },
      fuerza: { value: 1 },
      agua: { value: +agua },
      sol: { value: +sol },
    };
  const m = new T.Mesh(
    new T.PlaneGeometry(2.32, 2.32).rotateX(-Math.PI / 2),
    velo(
      `
    varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      piso,
      u,
    ),
  );
  m.position.y = 0.044;
  m.renderOrder = 1;
  g.add(m);
  const geo = new T.PlaneGeometry(1, 1, 64, 3);
  for (let i = 0; i < (sol ? 3 : 5); ++i) {
    const r = new T.Mesh(geo, velo(cintas, piel, { ...u, i: { value: i } }));
    r.frustumCulled = false;
    r.renderOrder = 3;
    g.add(r);
  }
  const golpe = new T.Mesh(new T.PlaneGeometry(2, 2), velo(planoVertical, fogonazo, u));
  golpe.renderOrder = 5;
  golpe.frustumCulled = false;
  g.add(golpe);
  const subir = esquirlas(g, agua, sol, fase);
  e.agregar(g, dura, (_, s) => {
    u.edad.value = s;
    u.tiempo.value = sol ? s : Math.floor(s * 18) / 18;
    u.fuerza.value = suave(sol ? 0.82 : 0.44, 0.08, s);
    const alto = sol ? (agua ? 1.72 : 3.65) : agua ? 0.88 : 1.66;
    golpe.position.y = sol ? alto * 0.94 : agua ? 0.27 : 0.78;
    golpe.scale.set(sol ? 1.3 : alto, alto, 1);
    golpe.visible = u.fuerza.value > 0.005;
    g.scale.setScalar(Math.max(0.001, (0.64 + 0.36 * suave(0, 0.11, s)) * suave(0, 0.36, dura - s)));
    subir(s);
  });
}

// Sol detrás del personaje, en su plano de cámara y con profundidad real.
export function eclipse(agua: boolean) {
  const mat = velo(
    planoVertical,
    comunes +
      `
    varying vec2 p;
    void main(){
      float r=length(p), a=atan(p.y,p.x);
      vec2 v=vec2(cos(a),sin(a));
      float n=capas(vec3(v*8.,tiempo*1.45+r*3.));
      float m=capas(vec3(v*20.,tiempo*.6-r*7.));
      float d=r-.475;
      vec3 c=brasa()*(1.06*exp(-abs(d)*25.)+.27*exp(-abs(d)*6.));
      c+=luz()*(exp(-abs(d)*135.)*2.8+.12*l(d-.087,.0015));
      c+=brasa()*max(0.,n+.58*m-.58)*3.6*exp(-abs(d)*10.);
      float borde=smoothstep(-.039,.001,d);
      c=mix(vec3(.002,.001,.008),c,borde);
      float destello=exp(-length(p-vec2(.386,.282))*17.);
      c+=luz()*destello*2.6;
      gl_FragColor=vec4(c*fuerza*(1.-smoothstep(.74,1.,r)),(1.-smoothstep(.465,.48,r))*fuerza);
    }`,
    { agua: { value: +agua }, sol: { value: 1 }, tiempo: { value: 0 }, fuerza: { value: 0 } },
  );
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 2;
  return m;
}

export function poolCine(estilo: Cine): Pool {
  const sol = estilo === 'sol';
  return {
    ...estampa,
    nombre: sol ? 'Sol negro' : 'Corte de tinta',
    idea: sol ? 'Corona solar y luz rasante' : 'Tinta, diagonales y pausa de impacto',
    terreno(c, p, el, d) {
      if (el === 'incendio') animar(c.efectos, p, d, false, sol);
      else estampa.terreno(c, p, el, d);
    },
    rastro(c, p, el, d) {
      if (el === 'agua') animar(c.efectos, p, d, true, sol);
      else estampa.rastro(c, p, el, d);
    },
  };
}
