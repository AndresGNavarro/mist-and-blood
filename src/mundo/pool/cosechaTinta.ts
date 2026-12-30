import * as T from 'three';
import type { Campo } from '../campo.ts';
import { grabar } from '../sellos.ts';
import { macizo } from './base.ts';
import { estallidoLocal } from './cortes.ts';
import { barrido, cenizas, color, sanar } from './gestosTinta.ts';
import { siembra } from './grabado.ts';
import type { Pool } from './pool.ts';
import { corriente, oleaje } from './trazosTinta.ts';

// Una placa curva por punto, orientadas hacia el jugador para que se puedan contar al orbitar.
function escudo(c: Campo, piezas: number, dura: number) {
  const u = {
    k: { value: 0 },
    acento: { value: color(piezas) },
    firma: { value: grabar('baluarte') },
    n: { value: piezas },
    dura: { value: dura },
  };
  const mat = macizo(
    `
    uniform float k,n,dura;
    varying vec2 v;flat varying float nace;
    void main(){
      float i=float(gl_InstanceID);
      nace=clamp((k-.1*i)*3.8,0.,1.);
      float f=smoothstep(0.,1.,nace)*smoothstep(0.,.34,dura-k);
      float a=(i-(n-1.)*.5)*.74+position.x*.65;
      float r=1.19+.4*(1.-f)+.03*sin(5.*k+i)-.23*uv.y;
      vec3 p=vec3(sin(a)*r,.14+uv.y*.9*f+.034*sin(3.5*k+i),cos(a)*r);
      v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    `
    uniform sampler2D firma;
    uniform vec3 acento;
    varying vec2 v;flat varying float nace;
    void main(){
      vec2 p=vec2(abs(v.x),v.y);
      float d=min(.97-p.x-.16*max(0.,-p.y),min(1.-.31*p.x-p.y,1.+p.y-.55*p.x));
      if(d<0.)discard;
      vec3 papel=vec3(.99,.83,.58);
      vec3 c=d<.08?tinta:d<.14?papel:d<.26?acento:tinta;
      if(d>.31) c+=acento*(.09+.26*step(.61,fract(8.*v.y+4.*v.x)));
      vec2 q=vec2(v.x*.85+.5,v.y*.82+.44);
      if(min(q.x,q.y)>0.&&max(q.x,q.y)<1.) c=mix(c,papel,texture2D(firma,q).a);
      if(abs(v.y-.43*v.x-3.*nace+1.5)<.14)c=papel*2.;
      gl_FragColor=vec4(c,1.);
    }`,
    u,
  );
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 22, 1), mat, piezas);
  m.frustumCulled = false;
  m.renderOrder = 4;
  c.efectos.agregar(m, dura, (_, s) => {
    m.position.copy(c.yo.raiz.position);
    m.rotation.y = Math.atan2(c.camara.position.x - m.position.x, c.camara.position.z - m.position.z);
    u.k.value = s;
  });
}

const PAPEL = new T.Color(0.93, 0.94, 1),
  VERDE = new T.Color(0.12, 1, 0.62);

export const cosechaTinta: Pick<Pool, 'huella' | 'baja' | 'conjura' | 'brota' | 'area' | 'escudo'> = {
  huella(c, pie) {
    barrido(c, pie, 1, 0.39, 0.78);
  },
  baja(c, m, dura) {
    const origen = m.raiz.position.clone().setY(1.1);
    const cae = 0.12,
      llega = dura - 0.2;
    c.corte.golpear(origen, 'baja');
    c.efectos.alumbrar(origen, color(1), 6, 0.29);
    c.despues(cae, () => {
      m.raiz.visible = false;
      corriente(c, origen, () => c.yo.pecho, llega - cae, PAPEL, VERDE);
    });
    c.despues(llega, () => sanar(c));
  },
  conjura(c, nivel, dura) {
    const pie = c.yo.raiz.position.clone();
    c.corte.preparar(nivel, dura, pie);
    barrido(c, pie, nivel, dura, 1.74, true);
    cenizas(c, pie, nivel, dura, true);
  },
  brota(c, nivel) {
    const en = c.yo.maza.setY(0.22),
      pie = c.yo.raiz.position.clone();
    c.corte.golpear(en);
    if (nivel === 1) c.detenerse(0.042);
    c.efectos.alumbrar(en, color(nivel), 5 + 4 * nivel, 0.44);
    barrido(c, pie, nivel, 0.68, 1.1 + 0.27 * nivel);
    cenizas(c, en, nivel, 0.88, false);
  },
  area(c, pie, celdas, lavaAdicional, dura) {
    barrido(c, pie, 3, 0.61, 3.15);
    oleaje(c, pie, celdas);
    for (const p of lavaAdicional) siembra(c, p, 'lava', dura);
    for (const p of celdas) {
      if (!lavaAdicional.some((q) => q.equals(p))) estallidoLocal(c.efectos, p, 'lava', 1.12, 0.45);
    }
    c.efectos.alumbrar(pie.clone().setY(1), color(3), 21, 0.67);
  },
  escudo,
};
