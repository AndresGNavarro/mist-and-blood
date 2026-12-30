import * as T from 'three';
import type { Campo } from '../campo.ts';
import { BRASA } from '../efectos.ts';
import { arco } from '../estelas.ts';
import { suave } from '../ruido.ts';
import { macizo, v3, velo } from './base.ts';
import { estallidoLocal } from './cortes.ts';
import { barrido, cenizas, sanar } from './gestosTinta.ts';
import { pincel } from './grabado.ts';
import type { Pool } from './pool.ts';
import { astillas } from './trazosTinta.ts';

// Dos coronas de facetas forman el bisel del corazón. El frente y el dorso comparten la silueta.
function piedra() {
  const borde = [
    [0, 0.34],
    [0.23, 0.56],
    [0.52, 0.51],
    [0.68, 0.27],
    [0.61, -0.07],
    [0.34, -0.38],
    [0, -0.76],
    [-0.34, -0.38],
    [-0.61, -0.07],
    [-0.68, 0.27],
    [-0.52, 0.51],
    [-0.23, 0.56],
  ];
  const vertices: number[] = [];
  const punto = (i: number, r: number, z: number) => {
    const [x, y] = borde[i % borde.length];
    vertices.push(x * r, y * r, z);
  };
  for (const cara of [-1, 1]) {
    for (let i = 0; i < borde.length; i++) {
      const a = cara === 1 ? i + 1 : i,
        b = cara === 1 ? i : i + 1;
      punto(a, 1, 0);
      punto(b, 1, 0);
      punto(a, 0.77, 0.22 * cara);
      punto(a, 0.77, 0.22 * cara);
      punto(b, 1, 0);
      punto(b, 0.77, 0.22 * cara);
      punto(a, 0.77, 0.22 * cara);
      punto(b, 0.77, 0.22 * cara);
      punto(0, 0, 0.32 * cara);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

// La misma pieza acompaña a la maza, cruza el campo y sirve de contador en la persistente.
type Pulso = { pulso: T.IUniform<number>; cura: T.IUniform<number> };
function nucleo(c: Campo, dura: number, marcas: number, mover: (pieza: T.Group, k: number, s: number, luz: Pulso) => void) {
  const u = { t: { value: 0 }, marcas: { value: marcas }, pulso: { value: 0 }, cura: { value: 0 } };
  const mat = macizo(
    `
    varying vec3 p,n;
    void main(){
      p=position; n=normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 p,n;
    uniform float t,marcas,pulso,cura;
    void main(){
      float luz=dot(n,normalize(vec3(-.6,.7,.4)));
      float calor=.14+.1*marcas+.29*pulso;
      vec3 c=mix(vec3(.085,.004,.016),vec3(.62,.044,.009),step(.34,luz));
      if(luz>.7)c=vec3(.97,.16,.018);
      if(luz<.05)c=tinta;
      vec2 j=placas(p*3.6+2.74);
      float ancho=.036+.062*calor+.017*sin(t*6.+j.y*26.);
      if(j.x<ancho*1.85)c=vec3(1.,.04,.002);
      if(j.x<ancho)c=mix(vec3(1.32,.25,.014),vec3(1.6,1.03,.28),calor);
      if(abs(p.z)<.038)c=tinta;
      c=mix(c,vec3(.13,1.52,.75),cura*(1.-smoothstep(.04,.16,j.x)));
      // Tres huecos en la franja de obsidiana, de izquierda a derecha.
      float y=p.y-.03-.22*abs(p.x);
      if(abs(y)<.15&&abs(p.z)>.12)c=tinta;
      for(int i=0;i<3;i++){
        float d=abs(p.x-(float(i)-1.)*.285)+.74*abs(y);
        if(d<.133)c=vec3(.84,.21,.02);
        if(d<.107)c=marcas>float(i)?vec3(1.74,1.28,.43):tinta;
      }
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const llama = velo(
    `
    varying vec2 v;
    void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    `
    varying vec2 v;
    uniform float t,marcas,pulso,cura;
    void main(){
      vec2 p=v; p.y-=.04;
      float a=atan(p.y,p.x), r=length(p), d=abs(r-.81);
      float q=fract(a/TAU*3.-t*.53);
      float arco=.054*sin(q*3.14159)-d;
      float h=-1.;
      for(int i=-2;i<=2;i++){
        float j=float(i), alto=(.82+.095*marcas+.2*pulso-.072*abs(j));
        float y=(p.y-.12)/alto;
        if(y<0.||y>=1.)continue;
        float x=p.x-j*.22-.12*y*sin(6.*y+j+t*6.)-.15*y*y;
        h=max(h,(.23+.024*sin(9.*t+j))*pow(1.-y,.72)-abs(x));
      }
      if(h<0.&&arco<0.) discard;
      vec3 c=h<.02?tinta:h<.081?vec3(1.,.046,.003):h<.139?vec3(1.4,.33,.01):vec3(1.5,1.02,.29);
      if(arco>0.)c=arco<.019?tinta:vec3(1.12,.51,.13);
      gl_FragColor=vec4(mix(c,vec3(.11,1.5,.75),cura*.81),1.);
    }`,
    u,
  );
  const corazon = new T.Group();
  corazon.add(new T.Mesh(piedra(), mat), new T.Mesh(new T.PlaneGeometry(2.4, 3.1).translate(0, 0, -0.34), llama));
  c.efectos.agregar(corazon, dura, (k, s) => {
    u.t.value = Math.floor(s * 22) / 22;
    corazon.quaternion.copy(c.camara.quaternion);
    corazon.rotateY(0.28 * Math.sin(s * 3.3));
    mover(corazon, k, s, u);
  });
  return u;
}

export const magmaTinta: Pick<Pool, 'carga' | 'lanza' | 'impacto' | 'corazon'> = {
  carga(c, furia, dura) {
    const { yo, efectos: e } = c;
    const pie = yo.raiz.position.clone();
    const nivel = 1 + Math.min(furia, 2);
    cenizas(c, pie, nivel, dura, true, BRASA);
    barrido(c, pie, nivel, dura, 1.25 + 0.17 * furia, true, BRASA);
    nucleo(c, dura, furia, (m, k, s) => {
      m.position.copy(yo.maza);
      m.scale.setScalar(suave(0, 0.48, k) * (0.52 + 0.082 * furia) * (0.96 + 0.065 * Math.cos(s * 15)));
    });
    e.arder(() => yo.maza, BRASA, 6 + 3 * furia, dura, dura * 0.5, 0.1);
    c.despues(dura - 0.28, () => pincel(e, () => yo.maza, 0.29, 0.52 + 0.1 * furia, 0.23, 'fuego'));
  },
  lanza(c, blanco, vuelo, furia) {
    const camino = arco(c.yo.maza, blanco, 0.42 + 0.05 * furia);
    const frente = camino(0),
      tam = 0.52 + 0.082 * furia;
    c.corte.proyectil(blanco, vuelo, furia);
    nucleo(c, vuelo, furia, (m, k) => {
      frente.copy(camino(k));
      m.position.copy(frente);
      m.rotateZ(-0.18 - 0.34 * k);
      m.scale.setScalar(tam * (1 + 0.15 * Math.sin(Math.PI * k)));
    });
    pincel(c.efectos, () => frente, vuelo, tam * 1.24, 0.23, 'lava');
    c.efectos.arder(() => frente, BRASA, 11, vuelo, 0.02, 0.04);
  },
  impacto(c, pie, en, furia) {
    const fuerza = 0.8 + 0.19 * furia;
    c.corte.golpear(en);
    estallidoLocal(c.efectos, en, 'lava', 1.17 * fuerza, 0.33);
    barrido(c, pie, 3, 0.63, 1.19 * fuerza);
    astillas(c, en, fuerza);
    c.efectos.alumbrar(en, BRASA, 12 + 5 * furia, 0.64);
  },
  corazon(c, dura) {
    const { yo, efectos: e } = c;
    const centro = yo.pecho;
    let tiempo = 0,
      herida = -1,
      curacion = -1,
      fin = Infinity;
    const u = nucleo(c, dura, 0, (m, k, s, luz) => {
      tiempo = s;
      const golpe = suave(0.5, 0, s - herida),
        cura = suave(0.72, 0, s - curacion);
      const latido = Math.pow(Math.max(0, Math.sin(s * 7)), 6);
      const escala = suave(0, 0.5, s) * suave(0.25, 0, s - fin);
      const lado = v3(-1, 0, 0).applyQuaternion(c.camara.quaternion);
      centro.copy(yo.pecho).addScaledVector(lado, 1.18 * suave(0, 0.55, s));
      centro.y += 0.51 + 0.075 * Math.sin(s * 3);
      m.position.copy(centro);
      m.scale.setScalar(escala * (0.75 + 0.067 * latido + 0.14 * golpe + 0.085 * cura));
      m.visible = k < 1 && escala > 0;
      luz.pulso.value = golpe + 0.38 * latido;
      luz.cura.value = cura;
    });
    e.arder(
      () => centro,
      BRASA,
      () => (tiempo < fin ? 3 + u.marcas.value : 0),
      dura,
    );
    return {
      cura() {
        curacion = tiempo;
        yo.ardor?.aliviar();
        sanar(c);
      },
      hiere(uso) {
        herida = tiempo;
        u.marcas.value = uso + 1;
        yo.ardor?.latir();
        yo.ardor?.hasta((uso + 1) / 3);
        c.corte.golpear(yo.pecho, 'herida');
        estallidoLocal(e, yo.pecho, 'fuego', 0.81, 0.32);
        barrido(c, yo.raiz.position, 1, 0.48, 0.87 + 0.12 * uso, false, BRASA);
        e.alumbrar(centro, BRASA, 9 + uso * 3, 0.35);
      },
      fin() {
        fin = tiempo;
        astillas(c, centro, 1.08);
        estallidoLocal(e, centro, 'lava', 1.28, 0.42);
        e.alumbrar(centro, BRASA, 13, 0.52);
      },
    };
  },
};
