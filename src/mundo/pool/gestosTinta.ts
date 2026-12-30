import * as T from 'three';
import type { Campo } from '../campo.ts';
import { velo } from './base.ts';

export const color = (nivel: number) => new T.Color(['#aec6e9', '#ffa832', '#ff4215'][nivel - 1]);

// Los trazos se cierran durante la carga y se abren a ras de suelo con el golpe.
export function barrido(
  c: Campo,
  centro: T.Vector3,
  nivel: number,
  dura: number,
  radio: number,
  carga = false,
  tono = color(nivel),
) {
  const u = {
    k: { value: 0 },
    carga: { value: +carga },
    radio: { value: radio },
    acento: { value: tono },
    n: { value: 3 + nivel },
  };
  const mat = velo(
    `
    uniform float k,carga,radio,n;
    varying vec2 v;
    void main(){
      float i=float(gl_InstanceID), z=dado(vec3(i,3.,4.)), x=uv.x;
      float curva=sin(x*3.14159), f=1.-pow(1.-k,3.);
      float a=i*TAU/n+x*(1.6+z)+mix(k*.85,k*4.8,carga);
      float r=radio*mix(.21+.79*f,1.-.56*k,carga)*(.94+.12*z-.18*x);
      float h=mix(.13+.32*z*(1.-k),.1+x*x*(.8+1.25*z)*k,carga);
      float ancho=curva*(.14+.17*z)*mix(1.-k,sin(k*3.14159),carga);
      vec3 p=vec3(cos(a)*r,.08+h,sin(a)*r)+vec3(.65*cos(a),1.,.65*sin(a))*position.y*ancho;
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `
    varying vec2 v;
    uniform vec3 acento;
    void main(){
      float y=v.y+.055*sin(35.*v.x)+.032*sin(84.*v.x);
      if(y<.04||y>.98||(y<.33&&fract(y*12.+v.x*1.6)<.39))discard;
      vec3 c=y<.28||y>.89?tinta:y<.66?acento*1.25:vec3(1.65,1.48,1.);
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 50, 2), mat, u.n.value);
  m.position.copy(centro);
  m.frustumCulled = false;
  m.renderOrder = 4;
  c.efectos.agregar(m, dura, (k) => {
    u.k.value = k;
  });
}

// Copos de ceniza que convergen sobre la maza. Al chocar salen astillas en parábola.
export function cenizas(c: Campo, pie: T.Vector3, nivel: number, dura: number, carga: boolean, tono = color(nivel)) {
  const u = {
    k: { value: 0 },
    carga: { value: +carga },
    acento: { value: tono },
    punta: { value: new T.Vector3() },
    nivel: { value: nivel },
  };
  const mat = velo(
    `
    uniform float k,carga,nivel;
    uniform vec3 punta;
    varying vec2 v;
    flat varying float semilla;
    void main(){
      float i=float(gl_InstanceID);
      vec3 z=dado3(vec3(i,.47,2.));
      float f=clamp((k-.19*z.y)/.81,0.,1.), a=i*2.4;
      float ancho=(.035+.116*z.z)*sin(3.14159*f);
      vec3 p;
      if(carga>.5){
        a+=f*3.;
        p=vec3(cos(a),0.,sin(a))*(.73+1.42*z.x);
        p.y=.12+f*(.36+1.58*z.y);
        p=mix(p,punta,f*f);
      } else {
        float viaje=f*(1.1+.5*nivel)*(.36+.81*z.x);
        p=vec3(cos(a)*viaje,.09+4.*f*(1.-f)*(.33+z.y*(.44+.31*nivel)),sin(a)*viaje);
      }
      vec4 o=modelViewMatrix*vec4(p,1.);
      float b=a+5.*f;
      o.xy+=mat2(cos(b),sin(b),-sin(b),cos(b))*position.xy*vec2(ancho,2.1*ancho);
      v=uv*2.-1.;semilla=z.x;
      gl_Position=projectionMatrix*o;
    }`,
    `
    uniform vec3 acento;
    varying vec2 v;flat varying float semilla;
    void main(){
      float d=abs(v.x+.16*v.y)+abs(v.y);
      if(d>1.)discard;
      vec3 c=semilla<.32?tinta:semilla<.72?acento*1.24:vec3(1.47,1.26,.94);
      gl_FragColor=vec4(d>.76?tinta:c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, 34 + nivel * 16);
  m.position.copy(pie);
  m.frustumCulled = false;
  m.renderOrder = 5;
  c.efectos.agregar(m, dura, (k) => {
    u.k.value = k;
    if (carga) u.punta.value.copy(c.yo.maza).sub(pie);
  });
}

const alivio = new T.Color('#79ffbc');

// La señal de vida aparece al recibir la ceniza, junto al rótulo de la curación.
export function sanar(c: Campo) {
  const pie = c.yo.raiz.position.clone();
  barrido(c, pie, 1, 0.59, 1.09, false, alivio);
  c.efectos.alumbrar(c.yo.pecho, alivio, 6, 0.55);
  const u = { k: { value: 0 } };
  const mat = velo(
    `
    uniform float k;
    varying vec2 v;
    flat varying float cruz;
    void main(){
      float i=float(gl_InstanceID), a=i*2.4, z=fract(i*.618);
      float f=clamp(k*1.3-.3*z,0.,1.);
      float r=.7+.21*sin(3.14159*f);
      vec3 p=vec3(r*cos(a),.19+f*(1.15+z*.95),r*sin(a));
      vec4 o=modelViewMatrix*vec4(p,1.);
      cruz=step(.65,z);
      float tam=(.24+.15*z)*sin(f*3.14159);
      o.xy+=position.xy*tam;
      v=uv*2.-1.;
      gl_Position=projectionMatrix*o;
    }`,
    `
    varying vec2 v;
    flat varying float cruz;
    void main(){
      vec2 p=abs(v);
      float d=cruz>.5?max(min(p.x,p.y)*2.9,max(p.x,p.y)):sqrt(p.x)+sqrt(p.y);
      if(d>.98)discard;
      gl_FragColor=vec4(d>.82?tinta:d>.57?vec3(.04,1.,.45):vec3(1.15,1.77,1.29),1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(), mat, 13);
  m.position.copy(pie);
  m.frustumCulled = false;
  m.renderOrder = 6;
  c.efectos.agregar(m, 0.87, (k) => {
    u.k.value = k;
  });
}
