import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { Campo } from '../campo.ts';
import { limitar, suave } from '../ruido.ts';
import { TAU, v3, velo } from '../pool/base.ts';
import type { Grimorio } from '../pool/momentosCronista.ts';
import type { Pool } from '../pool/pool.ts';
import { bultoGrimorio, crearBulto } from './bulto.ts';
import { terrones } from '../pool/cuerpo.ts';
import { viva } from './viva.ts';

/** Propuesta C, «El patio responde»: los cuerpos de A, las partículas de B y el escenario, que se rompe, se calienta y se moja. */

// ---------- aire que tiembla ----------
type Onda = { en: T.Vector3; dura: number; llega: number; fuerza: number };
type Calor = { en: () => T.Vector3; alto: number; ancho: number; dura: number; fuerza: number };
const aires = new WeakMap<Campo, { onda(o: Onda): void; calor(o: Calor): void }>();
/** Un pase al final, solo cuando hace falta: dobla la imagen ya entintada, así la línea se dobla junto con lo que dibuja. */
export function prepararAire(c: Campo): void {
  if (aires.has(c)) return;
  const u = { tDiffuse: { value: null }, onda: { value: new T.Vector4() }, fuerza: { value: 0 }, calor: { value: new T.Vector4() }, hierve: { value: 0 }, t: { value: 0 }, aspecto: { value: 1 } };
  const paso = new ShaderPass(new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec4 onda, calor; uniform float fuerza, hierve, t, aspecto; varying vec2 v;
    void main(){
      vec2 p=v, d=(v-onda.xy)*vec2(aspecto,1.6); float r=length(d), a=(r-onda.z)/onda.w; p-=normalize(d+.0001)/vec2(aspecto,1.6)*fuerza*exp(-a*a*3.)*(a<0.?-.45:1.);
      vec2 q=(v-calor.xy)/calor.zw; float k=hierve*smoothstep(1.,.25,abs(q.x))*smoothstep(-.12,.10,q.y)*smoothstep(1.,.45,q.y); p+=k*vec2(sin(v.y*92.-t*13.+sin(v.x*40.)*1.4),.45*cos(v.x*70.+t*9.))*.0042;
      gl_FragColor=texture2D(tDiffuse,p);
    }` }), 'tDiffuse'); paso.uniforms = u as never; (paso.material as T.ShaderMaterial).uniforms = u; c['compositor'].insertPass(paso, c['compositor'].passes.length - 1);
  // Se dibuja una vez al cargar: así el primer hechizo no espera a que se compile.
  paso.enabled = true; c['compositor'].render(); paso.enabled = false;
  let onda: Onda | null = null, calor: Calor | null = null; const p = v3(), b = v3(), en = (q: T.Vector3) => p.copy(q).project(c.camara);
  // Cada uno va en el reloj de los efectos: se detiene y se limpia junto con ellos.
  const vive = (dura: number, hace: (s: number) => void, quita: () => void) => { const o = new T.Object3D(); o.addEventListener('removed', () => { quita(); paso.enabled = !!(onda || calor); }); c.efectos.agregar(o, dura, (_, s) => { u.t.value = c['reloj']; u.aspecto.value = c.camara.aspect; hace(s); paso.enabled = !c['quieto'].matches; }); };
  aires.set(c, {
    onda(o) {
      onda = o; vive(o.dura, (s) => { if (onda !== o) return; const k = s / o.dura; en(o.en); const x = p.x, y = p.y; en(b.copy(o.en).add(v3(o.llega, 0, 0))); const lejos = Math.hypot((p.x - x) * .5 * c.camara.aspect, (p.y - y) * .8); u.onda.value.set(x * .5 + .5, y * .5 + .5, lejos * (1 - (1 - k) ** 2.2), .05 + .05 * k); u.fuerza.value = o.fuerza * (1 - k) ** 1.5; }, () => { if (onda === o) { onda = null; u.fuerza.value = 0; } });
    },
    calor(o) {
      calor = o; vive(o.dura, (s) => { if (calor !== o) return; const q = o.en(); en(q); const x = p.x, y = p.y; en(b.copy(q).setY(q.y + o.alto)); const alto = Math.abs(p.y - y) * .5; u.calor.value.set(x * .5 + .5, y * .5 + .5, alto * o.ancho / o.alto / c.camara.aspect, alto); u.hierve.value = o.fuerza * suave(0, .25, s) * suave(o.dura, o.dura - .6, s); }, () => { if (calor === o) { calor = null; u.hierve.value = 0; } });
    },
  });
}
const onda = (c: Campo, en: T.Vector3, llega: number, fuerza = .020, dura = .6) => aires.get(c)?.onda({ en: en.clone(), llega, fuerza, dura });
const calor = (c: Campo, en: () => T.Vector3, alto: number, ancho: number, dura: number, fuerza = 1) => aires.get(c)?.calor({ en, alto, ancho, dura, fuerza });

// ---------- lo que le queda al suelo ----------
/** Una mancha pegada al empedrado: `hollin` lo tizna y `mojado` lo oscurece y le deja un reflejo que se seca de afuera hacia adentro. */
function mancha(c: Campo, pie: T.Vector3, radio: number, dura: number, mojado = false): void {
  const mat = velo('varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */ `
    uniform float t, dura, mojado; varying vec2 v;
    void main(){
      float r=length(v), n=capas(vec3(v*2.6,1.)), k=t/dura, borde=(.55+.75*n)*(mojado>.5?1.-.75*smoothstep(.25,1.,k):1.)-r; if(borde<0.) discard;
      float a=(mojado>.5?.52:.66*smoothstep(0.,.45,borde))*smoothstep(0.,.10,t)*(1.-smoothstep(.70,1.,k)); vec3 c=mojado>.5?vec3(.004,.020,.055):vec3(.006,.004,.006); 
      if(mojado>.5&&borde>.08&&n>.52&&abs(fract((v.x*.5+v.y)*4.2+n*2.6+.05*sin(t*3.))-.5)<.05){ gl_FragColor=vec4(vec3(.16,.36,.52)*(1.-k),1.); return; }
      if(mojado>.5&&borde<.035){ gl_FragColor=vec4(vec3(.42,.68,.84),1.)*(1.-smoothstep(.45,.8,k)); return; }
      gl_FragColor=vec4(c*a,a);
    }`, { dura: { value: dura }, mojado: { value: Number(mojado) } });
  const m = new T.Mesh(new T.PlaneGeometry(2.8, 2.8).rotateX(-Math.PI / 2), mat); m.position.copy(pie).setY(.022); m.scale.setScalar(radio); m.renderOrder = 0; c.efectos.agregar(m, dura, (_, s) => { mat.uniforms.t.value = s; });
}
const piso = (c: Campo) => c.piso;
const VECINAS = Array.from({ length: 6 }, (_, i) => v3(2 * Math.cos(i * TAU / 6), 0, 2 * Math.sin(i * TAU / 6)));
const centroDe = (b: T.Vector3[]) => b.reduce((s, q) => s.add(q), v3()).divideScalar(b.length).setY(0);
const cuerpo = crearBulto(piso);

export const patioPool: Pick<Pool, 'comprime' | 'erupcion' | 'tiembla' | 'terreno'> = {
  comprime(c, dura) {
    cuerpo.comprime(c, dura); const pie = c.yo.raiz.position.clone().setY(0), foco = () => pie.clone().setY(.7), eje = v3();
    // La presión abomba el empedrado de alrededor. Con el estallido salta y vuelve a su lugar.
    terrones(c, VECINAS.map((q) => q.clone().add(pie)), dura + 1.05, (o, i, s) => {
      const q = VECINAS[i], u = s - dura - .03 * (i % 3), late = .5 + .5 * Math.sin(s * 26 + i * 2), sube = u < 0 ? .16 * suave(.2, dura, s) ** 2 + .025 * late * suave(.5, dura, s) : .16 + .42 * Math.max(0, Math.sin(Math.PI * limitar(u / .5))) * suave(.9, .3, u) - .16 * suave(.35, .6, u), fin = suave(.8, 1.02, s - dura);
      o.position.setY(.012 + sube - .05 * fin); eje.set(q.z / 2, 0, -q.x / 2); o.quaternion.setFromAxisAngle(eje, -(u < 0 ? .10 * suave(.2, dura, s) ** 2 : .10 * suave(.4, 0, u) + .20 * Math.max(0, Math.sin(Math.PI * limitar(u / .5)))));
    }, { piso: piso(c), foco, lumbre: (s) => 2.6 * suave(.3, dura, s) * suave(dura + 1, dura + .4, s), hondo: .7 });
    calor(c, () => pie, 3, 1.5, dura + .1, .8);
  },
  erupcion(c, blancos, vuela) {
    cuerpo.erupcion(c, blancos, vuela); const pie = c.yo.raiz.position.clone().setY(0); onda(c, pie.clone().setY(.5), 5.2, .030, .7); mancha(c, pie, 2.3, 4.0); viva(c, 'pavesas', pie);
    c.despues(.72, () => calor(c, () => pie, 4.4, 2.6, 2.6)); for (const b of blancos) c.despues(vuela, () => mancha(c, b, .95, 3.4));
  },
  tiembla(c, celdas, nivel, sube) { cuerpo.tiembla(c, celdas, nivel, sube); const pie = c.yo.raiz.position.clone().setY(0); onda(c, pie.clone().setY(.2), 4.6, .012 + .006 * nivel, .55); },
  terreno() {},
};
export const patioGrimorio = (g: Grimorio): Grimorio => {
  const b = bultoGrimorio(g); return {
    ...b,
    sopla(c, blancos, nivel, vuelo, t) {
      b.sopla(c, blancos, nivel, vuelo, t); const de = c.yo.raiz.position.clone().setY(0), a = centroDe(blancos), eje = a.clone().sub(de).normalize(), total = vuelo + 1.45, va = (s: number) => de.clone().addScaledVector(eje, .9).lerp(a, suave(0, vuelo, s)).addScaledVector(eje, nivel > 1 ? 4 * suave(vuelo + .14, vuelo + .62, s) : 0);
      viva(c, 'polvareda', va(0), { sigue: va, dura: total, escala: .8 + .15 * nivel }); let s0 = 0; c.tramo(c['reloj'], total, (k) => { s0 = k * total; }); calor(c, () => va(s0), 4.4, 3.4, total, .7);
      // Las piedras del empedrado se zafan y dan un salto cuando el embudo se para encima.
      const mira = blancos.map((q) => q.clone().setY(0)); c.despues(vuelo, () => { onda(c, a.clone().setY(1), 3.4, .016, .5); terrones(c, mira, .75, (o, i, s) => { const y = .30 * Math.max(0, Math.sin(Math.PI * limitar((s - .04 * i) / .5))); o.position.setY(.012 + y - .05 * suave(.6, .75, s)); o.rotation.set(y * .5, y * .8, -y * .4); }, { piso: piso(c), hondo: .55 }); });
    },
    embate(c, blancos, nivel, llega) {
      b.embate(c, blancos, nivel, llega); const a = centroDe(blancos), de = c.yo.raiz.position.clone().setY(0), eje = a.clone().sub(de).normalize(), medio = a.clone().addScaledVector(eje, .5); viva(c, 'rocio_fino', de.clone().addScaledVector(eje, .9), { gira: Math.atan2(-eje.z, eje.x), dura: llega, sigue: (s) => de.clone().addScaledVector(eje, .9).lerp(medio, s / llega) });
      c.despues(llega * .7, () => mancha(c, medio, 2.5, 3.2, true)); c.despues(llega, () => { onda(c, a.clone().setY(.8), 3.8, .022, .6); viva(c, 'rocio_fino', medio, { gira: Math.atan2(-eje.z, eje.x) }); });
    },
  };
};
