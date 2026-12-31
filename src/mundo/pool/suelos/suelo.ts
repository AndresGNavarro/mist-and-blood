import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Simple } from '../../../reglas/losetas.ts';
import type { Campo } from '../../campo.ts';
import type { Efectos } from '../../efectos.ts';
import { sembrar } from '../../ruido.ts';
import { GLSL, macizo, TAU, velo } from '../base.ts';
import { paso, type Gajo, type Mas, type Suelos, type Vida } from '../grabado.ts';
import { colores, LUZ, pena, TONOS, type Tonos } from '../cuerpo.ts';

/** El suelo de «El patio responde»: la casilla se parte en losas y el elemento sale por las juntas.
 * El hueco va en `loseta` y sigue al gajo mientras cambia. Las losas y los cuerpos van en `figuras`, y se rehacen al cambiar de gajo. */

export const k = (r: number, g: number, b: number) => new T.Color(r, g, b);
type Suelo = { modo: number; tonos: Tonos; /** tinte de las losas */ losa: T.Color; /** luz que les llega por debajo */ brillo: T.Color };
export type Cuerpos = (c: Campo, pie: T.Vector3, dura: number, vida: Vida | undefined, parte: number, gajo?: Gajo) => void;
/** Todo lo que hace falta para dibujar un suelo: `alza` es la altura de lo que asoma por las juntas y `pinta`, su dibujo. */
export type Casilla = Suelo & { alza: string; pinta: string; marco?: string; cuerpos: Cuerpos };
/** El viento, más claro y más verde que el agua. */
const BRISA: Tonos = [k(.012, .085, .080), k(.075, .36, .29), k(.68, 1.06, .90)];
const SUELOS: Record<Simple, Suelo> = {
  fuego: { modo: 0, tonos: TONOS.lava, losa: k(.36, .27, .26), brillo: k(.85, .085, .004) },
  agua: { modo: 1, tonos: TONOS.agua, losa: k(.50, .72, .95), brillo: k(0, .010, .030) },
  tierra: { modo: 2, tonos: TONOS.tierra, losa: k(1.0, .84, .66), brillo: k(.006, .003, .001) },
  aire: { modo: 3, tonos: BRISA, losa: k(1.18, 1.46, 1.42), brillo: k(.030, .20, .155) },
  luz: { modo: 4, tonos: [k(.26, .10, .008), k(.95, .52, .070), k(1.45, 1.20, .58)], losa: k(1.5, 1.28, .92), brillo: k(1.0, .52, .060) },
  oscuridad: { modo: 5, tonos: [k(.007, .003, .026), k(.060, .022, .185), k(.34, .21, .80)], losa: k(.46, .40, .72), brillo: k(.030, .010, .110) },
};

// ---------- lo que comparten ----------
type U = Record<string, T.IUniform>;
const vital = (dura: number): U => ({ dura: { value: dura }, mengua: { value: 0 }, late: { value: 0 }, fuera: { value: 0 } });
/** Pasa el tiempo y la vida de la casilla, y suelta la malla cuando ya se fue. */
function vive(e: Efectos, m: T.Mesh, u: U, dura: number, vida?: Vida, cada?: (s: number) => void): void {
  m.frustumCulled = false; m.userData.suelo = true;
  e.agregar(m, dura, (_, s) => { u.t.value = s; if (vida) { u.mengua.value = vida.mengua; u.late.value = vida.late; u.fuera.value = vida.fuera; if (vida.fuera >= 1) { e.retirar(m); return; } } cada?.(s); });
}
const VIVO = /* glsl */ `
  uniform float t, dura, mengua, late, fuera;
  // Brota con rebote, se encoge en su última ronda, late al renovarse y se hunde al irse.
  float brota(float nace){ float s=max(0.,t-nace)/.20, k=s<1.?s*1.24:1.+.24*exp(-(s-1.)*1.9)*cos((s-1.)*4.6); return k*(1.-smoothstep(dura-.32,dura-.04,t))*(1.-.44*mengua)*(1.+.28*late)*(1.-fuera); }
  // Lo que queda entre la cámara y quien está parado ahí va más bajo.
  float frente(vec2 p){ return 1.-.46*smoothstep(-.15,.85,dot(normalize(p+.0001),normalize(cameraPosition.xz-modelMatrix[3].xz+.0001))); }
`;
const MARCHITA = 'c=mix(c,c*vec3(.34,.36,.44),mengua);';

// ---------- el hueco ----------
/** Polar: `x` es la vuelta y `y`, del centro a la orilla del hexágono. */
const HUECO = new T.PlaneGeometry(1, 1, 120, 26);
const ALTURAS: Record<Simple, string> = {
  fuego: 'return 0.;', aire: 'return 0.;', luz: 'return 0.;', oscuridad: 'return 0.;',
  // El lomo que acompaña a cada ola mientras da la vuelta.
  agua: /* glsl */ `float s=gajo.y>3.2?fract((a-t*.55)/TAU*3.+.5):.5+(a-gajo.x)*0., sube=smoothstep(0.,.55,s)*(1.-smoothstep(.60,.95,s)), an=exp(-pow((r-.66)/.24,2.)); return .026+.012*sin(p.x*9.+t*2.3)+.012*sin(p.y*11.-t*1.9)+(.13*sube*an*frente(p))*(1.-.5*mengua)*(1.+.4*late);`,
  tierra: /* glsl */ `return (.035+.17*exp(-pow((r-.70)/.24,2.))*(.35+.9*bruma(vec3(p*2.7,3.)))*frente(p))*(1.-.4*mengua)*(1.+.3*late);`,
};
/** Mira hacia adentro de la casilla: `q` es el punto del fondo y `pared`, si antes topa con el costado. */
export const HONDO = /* glsl */ `vec3 D=normalize(vW-cameraPosition); vec2 dq=D.xz/max(.18,-D.y); float hondura=HH, pared=0.; vec2 q=v+dq*hondura;
  if(hexa(q)>.94){ float x=0., y=hondura; for(int i=0;i<7;i++){ float m=(x+y)*.5; if(hexa(v+dq*m)>.94) y=m; else x=m; } pared=y/hondura; q=v+dq*y; }`;
const PINTAS: Record<Simple, string> = {
  fuego: /* glsl */ `${HONDO.replace('HH', '.26')} float n=capas(vec3(q*2.3+vec2(.16*t,-.10*t),t*.16)), m=bruma(vec3(q*5.2-vec2(.2*t,0.),t*.3)), x=n+.20*(m-.5)+.10*late;
    c=x>.60?claro:x>.42?vivo:hondo; if(abs(x-.60)<.012) c=vivo; if(pared>0.) c=mix(vivo*.55,vec3(.05,.004,.002),step(pared,.42)); c=mix(c,hondo*.5,smoothstep(.985,1.,h)*.0);`,
  agua: /* glsl */ `float n=capas(vec3(v*2.4+vec2(t*.10,-t*.07),t*.16)), l=luz(N)*.86+(n-.5)*.34-.06; c=plano(l); float hebra=abs(fract(v.x*2.1+v.y*1.2+n*2.8+t*.12)-.5); if(hebra<.035&&n>.46) c=claro*1.25;
    vec2 pi=placas(vec3(v*3.1+.035*sin(v.yx*9.+t*2.),1.3)); if(l<.52&&pi.x<.05) c=mix(c,hondo,.75); float an=abs(fract(r*2.3-t*.16+.10*sin(a*3.))-.5); if(an<.030&&r<.80&&n>.40) c=claro*1.4; float orla=h-.885+.05*sin(a*13.+t*1.4)*sin(a*5.-t); if(orla>0.) c=orla<.014?tinta:orla<.055?vec3(.74,.87,.93):vec3(.24,.45,.62);`,
  tierra: /* glsl */ `float n=capas(vec3(v*3.4,1.)), l=luz(N)*.86+(n-.5)*.42-.03; c=plano(l); vec2 j=placas(vec3(v*4.6,2.)); if(j.y>.70){ if(j.x>.22) c=plano(l+.24)*1.12; else if(j.x>.15) c=tinta; }`,
  aire: /* glsl */ `float gi=a/TAU*3.+r*.95-t*.42, s=fract(gi), n=capas(vec3(v*3.,t*.2)), an=.62+.22*n; c=hondo*1.6; if(s<an) c=s<an*.52?claro*.80:vivo*1.25; if(abs(s-an)<.03) c=tinta;`,
  luz: /* glsl */ `${HONDO.replace('HH', '.34')} float n=bruma(vec3(q*2.,t*.25)), x=1.05-length(q)*.62+.16*(n-.5)+.05*sin(t*1.7)+.14*late; c=x>.72?claro:x>.50?vivo:hondo; if(pared>0.) c=pared<.35?hondo:pared<.7?vivo:claro;`,
  oscuridad: /* glsl */ `${HONDO.replace('HH', '1.15')} float n=capas(vec3(q*1.7+vec2(.05*t,.03*t),t*.06)), g=atan(q.y,q.x)+length(q)*2.4-t*.22, b=fract(g/TAU*2.+n*.6); c=n>.56?vivo*.8:hondo; if(b<.10&&n>.40) c=vivo*1.5;
    vec2 w=q*4.2, i=floor(w), f=fract(w)-.5; vec3 z=dado3(vec3(i,4.)); vec2 e=abs(f-(z.xy-.5)*.6)/(.05+.13*z.z*(.7+.3*sin(t*2.2+z.x*30.))); if(z.z>.50&&pow(e.x,.6)+pow(e.y,.6)<1.) c=claro*2.2;
    if(pared>0.){ float e2=fract(pared*5.+.5*bruma(vec3(q*3.,1.))); c=mix(vec3(.040,.034,.062),vec3(.008,.005,.018),step(.30,pared)); if(e2<.12) c=tinta; if(pared<.09) c=vec3(.15,.13,.22); }`,
};
/** La orilla marca la casilla. En su última ronda queda a pedazos. */
export const MARCO = 'if(m<.042) c=mix(claro,tinta,roto); else if(m<.060) c=tinta;', MARCO_FINO = 'if(m<.030) c=mix(claro,tinta,roto); else if(m<.046) c=tinta;';
const huecos = ({ alza, pinta, marco = MARCO }: Casilla) => [/* glsl */ `${LUZ}${VIVO} uniform vec2 gajo; varying vec2 v; varying vec3 vN,vW; varying float vY;
    float alza(vec2 p){ float r=length(p), a=atan(p.y,p.x); ${alza} }
    float cabe(vec2 p){ float r=length(p), k=smoothstep(.96,.84,hexa(p)); if(gajo.y<3.2){ float d=abs(mod(atan(p.y,p.x)-gajo.x+TAU*.5,TAU)-TAU*.5); k*=smoothstep(0.,.16,r*sin(clamp(gajo.y-d,-1.57,1.57))); } return k; }
    float alto(vec2 p){ return alza(p)*mix(.18,1.,cabe(p))*min(1.15,brota(0.)); }
    void main(){
      float a=uv.x*TAU; vec2 d=vec2(cos(a),sin(a)), p=d*uv.y*.97/hexa(d); v=p; float y=alto(p); vY=y; vec3 o=vec3(p.x,y,p.y);
      float ex=alto(p+vec2(.03,0.))-y, ez=alto(p+vec2(0.,.03))-y; vN=normalize(vec3(-ex,.03,-ez)); vec4 w=modelMatrix*vec4(o,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
    }`, /* glsl */ `${LUZ} uniform float t, mengua, late, fuera, abre, corta; uniform vec2 gajo; varying vec2 v; varying vec3 vN,vW; varying float vY;
    void main(){
      float r=length(v), h=hexa(v), a=atan(v.y,v.x), corte=abre*(1.-fuera)*1.30-r-.05*sin(a*7.)-.03*sin(a*17.); if(h>.97) discard;
      if(abs(corta)>.5) corte=min(corte,v.x*sign(corta)+(abs(corta)-2.)*1.2+.05*sin(v.y*11.));
      if(gajo.y<3.2) corte=min(corte,r*sin(clamp(gajo.y-abs(mod(a-gajo.x+TAU*.5,TAU)-TAU*.5),-1.57,1.57))); if(corte<0.) discard;
      vec3 N=normalize(vN), c; { ${pinta} }
      float roto=step(.5,mengua)*step(fract(a/TAU*15.+.12*sin(a*4.)),.42), m=.97-h; ${marco} if(m<.012||corte<.018) c=tinta;
      if(late>.05&&abs(r-(1.-late)*1.5)<.05) c=claro; ${MARCHITA}
      gl_FragColor=vec4(c,1.);
    }`] as const;

// ---------- las losas ----------
export type P2 = [number, number];
/** Recorta un polígono y se queda con lo que está del lado `n·p <= d`. */
const recorta = (g: P2[], nx: number, ny: number, d: number): P2[] => {
  const da: P2[] = []; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], u = a[0] * nx + a[1] * ny - d, w = b[0] * nx + b[1] * ny - d; if (u <= 0) da.push(a); if (u * w < 0) { const q = u / (u - w); da.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); } } return da;
};
const redondea = (g: P2[], veces = 2): P2[] => { for (let v = 0; v < veces; v++) g = g.flatMap((a, i) => { const b = g[(i + 1) % g.length], q = v ? .25 : .16; return [[a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q], [b[0] + (a[0] - b[0]) * q, b[1] + (a[1] - b[1]) * q]] as P2[]; }); return g; };
/** Las siete losas de la orilla. Entre una y otra queda la junta por la que sale el elemento. */
const ORILLA = (() => { const azar = sembrar(23); return Array.from({ length: 7 }, (_, i) => [(i + .5 * azar()) / 7 * TAU + .2, .70 + .08 * azar(), .02 * azar()] as const); })();
const JUNTAS = ORILLA.map(([a], i) => (a + (i < 6 ? ORILLA[i + 1][0] : ORILLA[0][0] + TAU)) / 2);
const JUNTA = .030, HECHAS = new Map<string, T.BufferGeometry | null>(), CONTORNOS = new Map<string, P2[][]>();
const claveDe = (parte: number, g?: Gajo) => (!g || g.medio > 3.1 ? `e${parte}` : `${g.centro.toFixed(2)}:${g.medio.toFixed(2)}`);
/** Parte la casilla, o el gajo, en losas de canto redondo. La del centro es la más grande: ahí se para quien esté. */
function losas(parte: number, gajo?: Gajo): T.BufferGeometry | null {
  const solo = !gajo || gajo.medio > 3.1, clave = claveDe(parte, gajo); if (HECHAS.has(clave)) return HECHAS.get(clave)!;
  let marco: P2[] = Array.from({ length: 6 }, (_, i) => { const a = i * TAU / 6 + TAU / 12, r = .90 / .8660254; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const sitios: [number, number, number][] = [];
  if (solo) { sitios.push([-.02, 0, .13]); for (const [a, r, w] of ORILLA) sitios.push([Math.cos(a) * r, Math.sin(a) * r, w]); }
  else {
    const { centro: g, medio: m } = gajo; if (m < 1.55) for (const s of [-1, 1]) { const a = g + s * m, n: P2 = [-Math.sin(a) * s, Math.cos(a) * s]; marco = recorta(marco, n[0], n[1], -.02); } else marco = recorta(marco, -Math.cos(g), -Math.sin(g), -.02);
    const n = m > 1.3 ? 3 : m > .7 ? 2 : 1; for (let i = 0; i < n; i++) { const a = g + (n > 1 ? (i / (n - 1) - .5) * m * 1.25 : 0); sitios.push([Math.cos(a) * .70, Math.sin(a) * .70, 0]); } if (m > .6) sitios.push([Math.cos(g) * .24, Math.sin(g) * .24, 0]);
  }
  const piezas: T.BufferGeometry[] = [], contornos: P2[][] = [];
  sitios.forEach(([x, z, w], i) => {
    if (parte && (x < 0 ? -1 : 1) !== parte) return; let g = marco;
    sitios.forEach(([ox, oz, ow], j) => { if (i === j) return; const dx = ox - x, dz = oz - z, l = Math.hypot(dx, dz), medio = (dx * (x + ox) + dz * (z + oz)) / 2 / l + (w - ow) / 2 / l * 1.4; g = recorta(g, dx / l, dz / l, medio - JUNTA); });
    if (g.length < 3) return; g = redondea(g); contornos.push(g); const f = new T.Shape(g.map(([a, b]) => new T.Vector2(a, -b))), q = new T.ExtrudeGeometry(f, { depth: .10, bevelEnabled: true, bevelThickness: .022, bevelSize: .022, bevelOffset: -.022, bevelSegments: 2, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -.122, 0);
    const n = q.getAttribute('position').count, cx = g.reduce((s, p) => s + p[0], 0) / g.length, cz = g.reduce((s, p) => s + p[1], 0) / g.length, dato = new Float32Array(n * 3); for (let v = 0; v < n; v++) dato.set([cx, cz, i], v * 3); q.setAttribute('losa', new T.BufferAttribute(dato, 3)); piezas.push(q);
  });
  const g = piezas.length ? mergeGeometries(piezas) : null; HECHAS.set(clave, g); CONTORNOS.set(clave, contornos); return g;
}
const MUEVE = /* glsl */ `attribute vec3 losa; uniform float modo, solo; varying float vLado, vAlto; varying vec2 vP; ${VIVO}
  vec3 giraLosa(vec3 p,vec2 w){ float cx=cos(w.x), sx=sin(w.x), cz=cos(w.y), sz=sin(w.y); p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z); return vec3(cz*p.x-sz*p.y,sz*p.x+cz*p.y,p.z); }
  // El remolino se las lleva dando la vuelta; en los demás se quedan en su lugar.
  float vueltaLosa(){ return modo>6.5&&modo<7.5?solo*t*.85*smoothstep(.16,.42,length(losa.xy)):0.; }
  vec2 giraPlano(vec2 p,float g){ return vec2(cos(g)*p.x-sin(g)*p.y,sin(g)*p.x+cos(g)*p.y); }
  // Qué le hace cada elemento a su losa: cuánto sube y hacia dónde se inclina. La del centro se queda quieta.
  float lugarLosa(out vec2 w){
    vec2 d=normalize(losa.xy+.0001); float i=losa.z, ex=smoothstep(.16,.42,length(losa.xy)), z=fract(i*.618+.31), a=atan(d.y,d.x), y=0., u=0., k=min(1.6,brota(.03*i)); w=vec2(0.);
    if(modo<.5){ y=.030+.018*sin(t*1.5+i*2.1); u=.05*sin(t*1.2+i*1.7); }
    else if(modo<1.5){ y=(mod(i,2.)>.5?.024:-.050)+.014*sin(t*1.7+i*2.); u=.07*sin(t*1.3+i); }
    else if(modo<2.5){ y=.10+.09*z; u=.16+.16*z; }
    else if(modo<3.5){ float o=pow(max(0.,sin(a-t*1.7)),3.); y=.035+.26*o; u=.42*o; }
    else if(modo<4.5){ y=.17+.13*z+.028*sin(t*1.15+i*1.9); u=.05*sin(t*.9+i*2.3); }
    else if(modo>11.5){
      if(modo<12.5){ y=.10+.10*z+.022*sin(t*1.3+i*1.9); u=.05*sin(t*.9+i*2.3); }
      else if(modo<13.5){ y=.05+.12*z+.030*sin(t*.7+i*1.7); u=-.10-.14*z; }
      else if(modo<14.5){ y=.045+.085*pow(max(0.,sin(t*2.01-i*.35)),6.); }
      else if(modo<15.5){ y=.030+.11*z; u=.16*(z-.4); }
      else if(modo<16.5){ y=.020+.022*sin(t*1.2+i*1.8); u=.06*sin(t*1.+i*2.1); }
      else if(modo<17.5){ y=.11+.32*z+.022*sin(t*.6+i*1.8); u=.75*(fract(i*.382+.2)-.5); }
      else if(modo<18.5){ y=-.030-.050*z; u=-.40-.22*z; }
      else if(modo<19.5){ y=.018*z; u=.10*(z-.5); }
      else { y=-.012+.018*sin(t*.8+i*2.2); u=(z>.5?1.:-.8)*(.12+.10*z); }
    }
    else if(modo>5.5){
      if(modo<6.5){ float g=pow(max(0.,sin(t*1.1+i*2.4)),4.); y=.030+.12*g+.022*g*sin(t*19.+i); u=.05+.26*g+.05*g*sin(t*23.+i*3.); }
      else if(modo<7.5){ y=.26+.40*z+.06*sin(t*1.6+i*2.); u=.42+.30*z+.12*sin(t*1.9+i); }
      else if(modo<8.5){ y=.022+.10*pow(max(0.,sin(a-t*.9)),4.); u=.05+.20*pow(max(0.,sin(a-t*.9)),4.); }
      else if(modo<9.5){ y=.012+.030*sin(t*.9+i*2.); u=.11*sin(t*.7+i*1.9); }
      else if(modo<10.5){ y=.075-.030*z+.012*sin(t*.6+i*2.); u=(z>.45?1.:-.7)*(.36+.14*z)+.02*sin(t*.5+i); }
      else { y=.045+.05*z; u=.12*(z-.35); }
    }
    else { y=.030-.030*z+.016*sin(t*.8+i*2.); u=-.16-.14*z+.03*sin(t*.7+i); }
    float salta=t-.03*i; y+=.16*sin(3.14159*clamp(salta/.34,0.,1.))*step(0.,salta)+.10*late; u*=ex*k*(1.-.35*mengua); w=vec2(d.y,-d.x)*u;
    return .062+(y*ex*(1.-.45*mengua)+(1.-ex)*(modo>3.5&&modo<4.5?.02:0.))*frente(giraPlano(losa.xy,vueltaLosa()))*min(1.,k)-.16*(1.-min(1.,brota(0.)*(1.+.8*mengua)));
  }`;
/** Lo que le queda encima a la piedra: ascuas, barro o escarcha. */
const PIEL = /* glsl */ `
  vec3 pielLosa(vec3 c,float lado){
    vec3 da=c;
    if(modo>9.5&&modo<10.5){ float n=capas(vec3(vP*3.1,5.)); da=n>.59-.18*lado?vec3(.105,.048,.022):n>.565-.18*lado?vec3(.012,.006,.004):c; }
    else if(modo>10.5&&modo<11.5){ float n=capas(vec3(vP*3.4,2.)); vec2 j=placas(vec3(vP*2.7,4.)); da=n>.50?vec3(.74,.92,1.02):n>.475?vec3(.06,.20,.42):mix(c,vec3(.16,.42,.68),.72); if(j.x<.035) da=vec3(.95,1.05,1.1); }
    else if(modo>12.5&&modo<13.5) da=c*(1.-.4*lado);
    else if(modo>14.5&&modo<15.5){ vec2 j=placas(vec3(vP*2.9,6.)), j2=placas(vec3(vP*2.9+.09,6.)); da=j.x<.045?vec3(.05,.006,.05):j.y<.36?vec3(.24,.030,.20):j.y<.70?vec3(.66,.17,.46):vec3(1.05,.72,.92); if(j2.x<.030&&j.x>.07) da=vec3(1.1,.95,1.05); da*=1.-.35*lado; }
    else if(modo>18.5&&modo<19.5){ float n=capas(vec3(vP*4.,3.)), m=bruma(vec3(vP*17.,1.)); da=n+.10*(m-.5)>.55?vec3(.030,.032,.038):n+.10*(m-.5)>.50?vec3(.012,.012,.015):vec3(.005,.005,.007); da*=1.-.5*lado; }
    else if(modo>19.5){ float n=capas(vec3(vP*3.3,8.)), baja=lado*step(-.030-.085*bruma(vec3(vP*11.,3.)),vAlto), b=n+.30*baja; vec2 j=placas(vec3(vP*6.5,5.)); da=b>.62?vec3(.150,.360,.020):b>.54?vec3(.048,.170,.010):b>.515?vec3(.004,.016,.003):mix(c,vec3(.060,.075,.030),.55); if(b<.515&&j.y>.45&&j.x>.16) da=j.x>.21?vec3(.006,.012,.004):vec3(.110,.150,.045); if(b>.54&&abs(fract(b*13.)-.5)<.07) da=vec3(.30,.56,.05); }
    return da;
  }
  float ascuaLosa(float lado){
    bool oro=modo>11.5&&modo<12.5; if(modo>15.5&&modo<16.5) return (1.-lado)*(step(placas(vec3(vP*2.7+.10*sin(t*.7+vP.yx*5.),t*.30)).x,.055)+.04); if((modo<7.5||modo>9.5)&&!oro) return 0.; vec2 j=placas(vec3(vP*(modo<8.5?3.6:2.6),1.));
    return (1.-lado)*step(j.x,oro?.060:.075)*step(.40,capas(vec3(vP*2.3,t*.35)))*1.5; }`;
function ponLosas(c: Campo, pie: T.Vector3, s: Casilla, dura: number, vida: Vida | undefined, parte: number, gajo?: Gajo): void {
  const forma = losas(parte, gajo); if (!forma) return; const g = forma.clone(), P = g.getAttribute('position'), n = P.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), tono = new T.Color('#676e83').multiply(s.losa);
  // Las mismas piedras que había en ese lugar del patio.
  for (let i = 0; i < n; i++) { uv[i * 2] = (pie.x + P.getX(i)) / 3.4; uv[i * 2 + 1] = (pie.z + P.getZ(i)) / 3.4; tono.toArray(col, i * 3); } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const mat = (c.piso).clone(), u: U = { t: { value: 0 }, ...vital(dura), modo: { value: s.modo }, solo: { value: Number(!gajo || gajo.medio > 3.1) }, brillo: { value: s.brillo }, canto: { value: s.tonos[0] } };
  mat.onBeforeCompile = (x) => {
    Object.assign(x.uniforms, u); x.vertexShader = x.vertexShader.replace('#include <common>', `#include <common>\n${MUEVE}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec2 giroL; float subeL=lugarLosa(giroL); vLado=objectNormal.y; objectNormal=giraLosa(objectNormal,giroL); objectNormal.xz=giraPlano(objectNormal.xz,vueltaLosa());')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto=position.y; vP=position.xz; { vec3 q=transformed-vec3(losa.x,0.,losa.y); q*=1.-.9*fuera; q.xz*=1.-smoothstep(.16,.42,length(losa.xy))*(modo>4.5?.24:modo>3.5?.08:0.); float exL=smoothstep(.16,.42,length(losa.xy)); q*=1.-exL*(modo>6.5&&modo<7.5?.40:modo>8.5&&modo<9.5||modo>19.5?.17:0.); transformed=giraLosa(q,giroL)+vec3(losa.x,subeL,losa.y); transformed.xz=giraPlano(transformed.xz,vueltaLosa()); }');
    x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}varying float vLado, vAlto; varying vec2 vP; uniform vec3 brillo, canto; uniform float mengua, late, modo, t; ${PIEL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ladoL=1.-smoothstep(.35,.60,vLado); diffuseColor.rgb*=mix(1.,.42,ladoL); diffuseColor.rgb=pielLosa(diffuseColor.rgb,ladoL); diffuseColor.rgb*=1.-.35*mengua;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=brillo*(ladoL*step(vAlto,-.030)+.35*ladoL)*(1.-.75*mengua)*(1.+.5*late)+brillo*ascuaLosa(ladoL)*(1.-.8*mengua);');
  };
  mat.customProgramCacheKey = () => 'losa-viva';
  const m = new T.Mesh(g, mat); m.receiveShadow = true; m.position.copy(pie); vive(c.efectos, m, u, dura, vida);
}

// ---------- los cuerpos ----------
export type Sitio = { x: number; z: number; alto: number; ancho: number };
/** Varias copias de una figura, colocadas y animadas en la tarjeta. `mueve` da `o`, el punto, y `n`, su normal. */
export function cuerpos(c: Campo, pie: T.Vector3, forma: T.BufferGeometry, lista: Sitio[], tonos: Tonos, dura: number, vida: Vida | undefined, mueve: string, pinta: string, { claro = false, saltos = true, lado = T.FrontSide as T.Side, centro = [0, 0] as P2, antes = '' } = {}): void {
  if (!lista.length) return; const g = forma.clone(), azar = sembrar(lista.length * 7 + 5);
  g.setAttribute('sitio', new T.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => [l.x, l.z, l.alto, l.ancho])), 4)); g.setAttribute('azar', new T.InstancedBufferAttribute(new Float32Array(lista.map(() => azar())), 1));
  const u: U = { ...colores(tonos), foco: { value: new T.Vector3() }, lumbre: { value: 0 }, eje: { value: new T.Vector2(...centro) }, ...vital(dura) };
  const mat = (claro ? velo : macizo)(/* glsl */ `${antes ? LUZ : ''}${VIVO}${antes} attribute vec4 sitio; attribute float azar; uniform vec2 eje; varying vec3 vN,vW,vP; varying vec2 vU; flat varying float vS;
    void main(){ float i=float(gl_InstanceID), z=azar, k=brota(.05+.13*z)*frente(sitio.xy), alto=sitio.z, ancho=sitio.w; vec3 o=position, n=normal; vP=position; vU=uv; vS=z*7.+i; { ${mueve} } vN=n; vec4 w=modelMatrix*vec4(o,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */ `${LUZ}
    uniform float t, mengua, late; varying vec3 vN,vW,vP; varying vec2 vU; flat varying float vS;
    void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(!gl_FrontFacing) N=-N; float mira=abs(dot(N,V)), A=1.; vec3 c; ${pinta} ${MARCHITA} gl_FragColor=vec4(c*A,A); }`, u);
  mat.side = lado; const m = new T.InstancedMesh(g, mat, lista.length); m.position.copy(pie); if (claro) m.renderOrder = 4; vive(c.efectos, m, mat.uniforms, dura, vida, saltos ? (s) => { mat.uniforms.t.value = paso(s); } : undefined);
}
/** Un tubo que se dobla: sirve de llama y de jirón. */
export const TUBO = new T.PlaneGeometry(1, 1, 14, 20);
export const tubo = (centro: string, radio: string) => /* glsl */ `float a=uv.x*TAU, y=uv.y, s=vS; { vec3 e=vec3(cos(a),0.,sin(a)), p0,p1; float r0,r1; { float y=y; p0=${centro}; r0=${radio}; } { float y=min(1.,y+.04); p1=${centro}; r1=${radio}; } vec3 T=p1-p0+vec3(0.,.0001,0.); o=p0+e*r0; n=normalize(e*length(T)-normalize(T)*(r1-r0)+vec3(0.,-T.x*e.x-T.z*e.z,0.)); }`;

const LLAMA = [tubo('vec3(sitio.x,.02,sitio.y)*vec3(1.-.10*y,1.,1.-.10*y)+vec3((.13*sin(y*4.4-t*6.4+s)+.06*sin(y*8.-t*9.+s*2.))*y*alto*.8,y*alto*k,.10*sin(y*4.-t*5.6+s*1.7)*y*alto)', 'ancho*min(1.,k)*(.30+.95*pow(max(0.,sin(3.1416*pow(y,.50))),1.1))*(1.-.42*y)*(1.-smoothstep(.80,1.,y))*(1.+.14*sin(a*3.+y*7.-t*5.+s))'),
  'float y=vU.y, q=mira+.16*sin(vU.y*9.-t*8.+vS)-.42*y; c=q>.52?claro:q>.14?vivo:hondo; if(y>.80) c=vivo;'] as const;
const JIRON = [tubo('vec3(sitio.x,.0,sitio.y)*(1.+.10*sin(y*5.+s-t*1.6)-.30*y*y)+vec3(-sitio.y,0.,sitio.x)*(.24*sin(y*5.2+s*1.7-t*1.9)*y+.55*y*y*y)+vec3(0.,(y-.42*y*y*y*y)*alto*k*1.35,0.)', 'ancho*min(1.,k)*(.42+.62*exp(-y*4.5)+.16*sin(y*3.1416))*sqrt(max(0.,1.-pow(y,5.)))*(1.+.10*sin(a*2.+y*9.-t*2.))'),
  'float y=vU.y, l=luz(N); c=l>.60?vivo:hondo; if(mira<.50&&l>.36) c=claro*(1.-.35*y); float s=abs(fract(vU.x*3.+y*1.6-t*.25+vS)-.5); if(s<.055) c=claro*.55; if(y<.07) c=hondo;'] as const;
export const PIEDRA = ['float ang=z*6.+i*2.1; mat2 g=mat2(cos(ang),sin(ang),-sin(ang),cos(ang)); o.xz=g*o.xz; n.xz=g*n.xz; o=o*vec3(ancho,alto*.5*min(1.25,k),ancho)+vec3(sitio.x,alto*.30*k,sitio.y); n=normalize(n/vec3(1.,max(.2,alto/ancho*.5),1.));',
  'float q=capas(vP*3.1+vS*3.), l=luz(N)+(q-.5)*.16+.10*smoothstep(0.,.9,N.y); c=plano(l); vec2 j=placas(vP*1.45+vS*2.3); if(j.x<.030&&q>.44) c=mix(tinta,hondo,.35);'] as const;
/** La misma piedra, llevada por el viento alrededor del eje. */
export const SUELTA = [`float g=z*6.28+i*2.4+t*(1.5+.7*z), ra=length(sitio.xy); vec2 d=vec2(cos(g),sin(g)); float b=t*2.+i; mat2 q=mat2(cos(b),sin(b),-sin(b),cos(b)); o.xy=q*o.xy; n.xy=q*n.xy; o=o*ancho*min(1.,k)+vec3(eje.x+d.x*ra,(.16+alto*(.5+.5*sin(t*1.6+i*1.9)))*k*frente(d),eje.y+d.y*ra);`, PIEDRA[1]] as const;
const CINTA = new T.PlaneGeometry(1, 1, 54, 4);
/** Una ráfaga que da la vuelta, sube y termina en voluta, como el viento de los grabados. */
const RIZO = [/* glsl */ `const float P=.62; float x=uv.x, y=uv.y-.5, m=min(1.,x/P), b=max(0.,x-P)/(1.-P), g=i*2.0944+.5*z+m*2.7-t*(1.55+.2*z), R=length(sitio.xy), ra=R*(.60+.52*m); vec2 d=vec2(cos(g),sin(g)); float fr=mix(1.,frente(d),.95), h=.09+alto*smoothstep(0.,1.,m)*(.62+.20*i)*fr*k;
    vec3 tg=vec3(-d.y,0.,d.x), fu=vec3(d.x,0.,d.y), up=vec3(0.,1.,0.); float ro=.40*R*fr*min(1.,k), f=b*5.6, rr=ro*(1.-.80*b); vec3 q=vec3(eje.x+d.x*ra,h,eje.y+d.y*ra), nc=sin(f)*tg-cos(f)*up;
    if(b>0.) q+=up*ro+nc*rr; float an=ancho*min(1.,k)*smoothstep(0.,.34,m)*(1.-.72*b); vec3 al=normalize(fu*mix(.75,1.,min(1.,b*3.))+up*mix(1.,.35,min(1.,b*3.))); o=q+al*y*an; n=normalize(mix(vec3(d.x,-.55,d.y),nc,min(1.,b*3.))+al*y*1.2);`,
  'float x=vU.x, w=vU.y+.04*sin(x*17.+t*3.); c=w>.40?claro:w>.18?vivo*1.5:hondo*1.8; if(!gl_FrontFacing) c=w>.58?claro*.72:vivo; float ra=abs(fract(w*3.+vS)-.5); if(ra<.055&&w>.30&&x<.80) c=vivo; if(vU.y<.07||vU.y>.94||x>.990) c=tinta; if(x<.05) discard;'] as const;
const OLA = new T.PlaneGeometry(1, 1, 22, 40);
/** Una ola chica que corre junto a la orilla y se enrosca hacia el centro. Sola en la casilla da la vuelta; en un gajo, va y viene. */
const OLITA = [/* glsl */ `float suelta=step(3.2,eje.y), g=suelta>.5?i*2.0944+t*.55:eje.x+.20*min(1.,eje.y)*sin(t*1.1), x=uv.x*2.-1., v=uv.y, ra=length(sitio.xy), g2=g-x*ancho/ra; vec2 R0=vec2(cos(g2),sin(g2)); float lomo=pow(max(0.,1.-x*x),.60), h=alto*lomo*frente(R0)*k*(1.+.07*sin(t*2.3+i*2.)), hondoO=.27*mix(.35,1.,lomo);
    vec2 r2[2]; for(int j=0;j<2;j++){ float q=min(.97,v)+.03*float(j), b=(q-.42)/.58; r2[j]=q<.42?vec2(-.92+q/.42*.80,pow(q/.42,1.6)*.72):vec2(-.12+.46*sin(b*3.4)*(1.-.45*b)+.12*b,.72+.28*sin(b*3.3)-.52*b*b); }
    vec2 p=r2[0]*vec2(hondoO,h), e=(r2[1]-r2[0])*vec2(hondoO,h+.001); o=vec3(R0.x*(ra-p.x),.02+max(0.,p.y),R0.y*(ra-p.x)); n=normalize(vec3(R0.x*e.y,e.x,R0.y*e.y)+vec3(0.,.0001,0.));`,
  'float x=vU.x*2.-1., v=vU.y, l=luz(N)*.86-.02, m=bruma(vec3(x*4.+vS,v*7.-t*1.6,2.)); c=plano(l+(m-.5)*.26); float hebra=abs(fract(x*2.2+.5*m)-.5); if(hebra<.055&&v<.46&&v>.10) c=claro; float es=v-.47-.13*(m-.5)*2.-.04*sin(x*13.+vS); if(es>0.) c=es<.022?tinta:es<.10?vec3(.24,.45,.62):vec3(.74,.87,.93); if(abs(x)>.97) c=tinta;'] as const;
const seis = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(x * .5 + z * .8660254), Math.abs(x * .5 - z * .8660254));
/** La luz que sube por las grietas: una cortina a lo largo de cada junta, que se abre un poco hacia arriba. */
export function cortina(tonos: Tonos, c: Campo, pie: T.Vector3, dura: number, vida: Vida | undefined, parte: number, gajo?: Gajo): void {
  losas(parte, gajo); const pos: number[] = [], uv: number[] = [], solo = !gajo || gajo.medio > 3.1;
  for (const g of CONTORNOS.get(claveDe(parte, gajo)) ?? []) {
    const cx = g.reduce((s, p) => s + p[0], 0) / g.length, cz = g.reduce((s, p) => s + p[1], 0) / g.length, media = Math.hypot(cx, cz) < .2; let u = 0;
    g.forEach((a, i) => {
      const b = g[(i + 1) % g.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, u0 = u; u += l;
      // De cada junta basta un lado. La orilla solo se enciende detrás: es el contraluz de quien está parado ahí.
      if (seis(x, z) > .84 ? !solo : (solo && !media && ((x - cx) * -cz + (z - cz) * cx < .02 || Math.hypot(x, z) < .46))) return;
      for (const [p, y, w] of [[a, 0, u0], [b, 0, u], [b, 1, u], [a, 0, u0], [b, 1, u], [a, 1, u0]] as const) { pos.push(p[0], y, p[1]); uv.push(w + cx * 3, y); }
    });
  }
  if (!pos.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const mat = velo(/* glsl */ `${VIVO} uniform float solo; varying vec2 vU, vP; varying float vK, vD;
    void main(){ vec2 p=position.xz; vU=uv; vP=p; vK=brota(.04); float cerca=smoothstep(-.30,.35,dot(normalize(p),normalize(cameraPosition.xz-modelMatrix[3].xz+.0001))), y=position.y*(hexa(p)>.84?1.08:1.40)*vK*(1.-cerca*(solo>.5?mix(1.,hexa(p)>.84?1.:.72,smoothstep(.40,.52,length(p))):.42)); vD=cerca*solo; gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*(1.+.13*y),.03+y,p.y*(1.+.13*y),1.); }`, /* glsl */ `
    uniform float t, mengua, late; uniform vec3 vivo, claro; varying vec2 vU, vP; varying float vK, vD;
    void main(){
      // Cada tramo sube a su propia altura, y un brillo recorre la casilla.
      float n=bruma(vec3(vU.x*3.1,t*.32,2.)), brillo=pow(max(0.,sin(atan(vP.y,vP.x)-t*1.1)),6.), alto=mix(.42,.16,vD)+.80*smoothstep(.28,.74,n)+.22*brillo+.2*late, y=vU.y/alto; if(y>1.||vK<.02||(vD>.95&&(length(vP)<.44||hexa(vP)>.84))) discard;
      float raya=bruma(vec3(vU.x*15.,t*.22,7.)), A=y<.16?.62:y<.42?.40:y<.72?.24:.11; vec3 c=y<.16?claro:y<.42?claro*.92:mix(vivo,claro,.45);
      if(raya>.58){ A*=1.75; c=claro*1.12; } else if(raya<.47) A*=.16; A*=(hexa(vP)>.84?.58:.72)*(1.+.40*brillo)*(1.-.45*mengua); A=min(A,.85); gl_FragColor=vec4(c*A,A);
    }`, { ...colores(tonos), ...vital(dura), solo: { value: Number(solo) } });
  const m = new T.Mesh(g, mat); m.position.copy(pie); m.renderOrder = 4; vive(c.efectos, m, mat.uniforms, dura, vida);
}
/** Una estrella de cuatro puntas con cuerpo. */
export const ESTRELLA = (() => { const g = new T.OctahedronGeometry(1, 3), P = g.getAttribute('position'), q = new T.Vector3(); for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).normalize(); const f = 1 / (Math.abs(q.x) ** .62 + Math.abs(q.y) ** .62 + Math.abs(q.z) ** .62) ** (1 / .62); P.setXYZ(i, q.x * f * .62, q.y * f, q.z * f * .62); } g.computeVertexNormals(); return g; })();
export const ASTRO = ['float b=t*(.5+.5*z)+i; mat2 g=mat2(cos(b),sin(b),-sin(b),cos(b)); o.xz=g*o.xz; n.xz=g*n.xz; o=o*ancho*min(1.2,k)*(1.+.12*sin(t*3.+i*2.))+vec3(sitio.x,(alto+.07*sin(t*1.3+i*2.3))*k,sitio.y);', 'float l=luz(N); c=l>.52?claro:vivo; if(l<.34) c=hondo*1.6;'] as const;

/** Reparte figuras por la orilla, o dentro del gajo. */
export const reparte = (n: number, r: number, alto: number, ancho: number, semilla: number, parte: number, gajo?: Gajo): Sitio[] => {
  const azar = sembrar(semilla), solo = !gajo || gajo.medio > 3.1, m = solo ? 0 : Math.min(1.4, gajo.medio), van = solo ? n : m > 1.2 ? 3 : m > .8 ? 2 : 1, chico = solo ? 1 : m > 1.2 ? .92 : m > .8 ? .84 : .74;
  return Array.from({ length: van }, (_, i) => { const a = solo ? (n === 7 ? JUNTAS[i] : (i + .45 * azar()) / n * TAU) : gajo!.centro + (van > 1 ? (i / (van - 1) - .5) * m * 1.15 : 0), q = r * (solo ? .92 + .16 * azar() : .96), h = .68 + .5 * azar(); return { x: Math.cos(a) * q, z: Math.sin(a) * q, alto: alto * h * chico, ancho: ancho * (.78 + .36 * azar()) * Math.sqrt(chico) }; }).filter((l) => !parte || l.x * parte > 0);
};
const CUERPOS: Record<Simple, Cuerpos> = {
  fuego(c, pie, dura, vida, parte, g) { cuerpos(c, pie, TUBO, [...reparte(7, .70, .96, .165, 4, parte, g), ...(g && g.medio < 3.1 ? [] : reparte(7, .50, .40, .085, 9, parte, g).filter((_, i) => i % 2 === 0))], TONOS.lava, dura, vida, ...LLAMA); },
  agua(c, pie, dura, vida, parte, g) {
    if (parte > 0) return; const solo = !g || g.medio > 3.1, m = solo ? 0 : g.medio;
    cuerpos(c, pie, OLA, Array.from({ length: solo ? 3 : 1 }, () => ({ x: solo ? .66 : .62, z: 0, alto: solo ? .58 : .50, ancho: solo ? .46 : Math.min(.44, .52 * m) })), TONOS.agua, dura, vida, ...OLITA, { lado: T.DoubleSide, centro: solo ? [0, 9] : [g!.centro, m] });
  },
  tierra(c, pie, dura, vida, parte, g) { cuerpos(c, pie, pena(12, .20), [...reparte(6, .74, .62, .24, 5, parte, g), ...(g && g.medio < 3.1 ? [] : reparte(7, .84, .26, .12, 8, parte, g))], TONOS.tierra, dura, vida, ...PIEDRA); },
  aire(c, pie, dura, vida, parte, g) {
    // El viento da la vuelta completa: va entero de un lado y no se parte en mitades.
    if (parte > 0) return; const solo = !g || g.medio > 3.1, r = solo ? .74 : g.medio > 1.2 ? .34 : .25, q: P2 = solo ? [0, 0] : [Math.cos(g.centro) * .60, Math.sin(g.centro) * .60], van = (n: number, alto: number, ancho: number, k = 1) => Array.from({ length: n }, () => ({ x: r * k, z: 0, alto, ancho }));
    cuerpos(c, pie, CINTA, van(3, solo ? .95 : .74, solo ? .30 : .18), BRISA, dura, vida, ...RIZO, { lado: T.DoubleSide, centro: q }); cuerpos(c, pie, pena(7, .16), van(solo ? 6 : 2, solo ? .50 : .40, solo ? .075 : .055, 1.08), TONOS.polvo, dura, vida, ...SUELTA, { saltos: false, centro: q });
  },
  luz(c, pie, dura, vida, parte, g) { cortina(SUELOS.luz.tonos, c, pie, dura, vida, parte, g); cuerpos(c, pie, ESTRELLA, reparte(4, .78, 1.05, .27, 6, parte, g), SUELOS.luz.tonos, dura, vida, ...ASTRO, { saltos: false }); },
  oscuridad(c, pie, dura, vida, parte, g) { cuerpos(c, pie, TUBO, reparte(7, .76, .98, .150, 2, parte, g), SUELOS.oscuridad.tonos, dura, vida, ...JIRON); },
};

const MARCOS: Partial<Record<Simple, string>> = { agua: '', tierra: MARCO_FINO };
export const ELEMENTOS = Object.fromEntries((Object.keys(SUELOS) as Simple[]).map((t) => [t, { ...SUELOS[t], alza: ALTURAS[t], pinta: PINTAS[t], marco: MARCOS[t], cuerpos: CUERPOS[t] }])) as Record<Simple, Casilla>;

let capa = 0;
/** Arma los suelos de una lista de casillas. A lo que no está en la lista le toca el dibujo plano. */
export const armar = (lista: Partial<Record<string, Casilla>>): Suelos => ({
  loseta(e, pie, tinte, dura, { vida, mitad, gajo, alto = 0 }: Mas) {
    const s = lista[tinte]; if (!s) return false; const u: U = { ...colores(s.tonos), foco: { value: new T.Vector3() }, lumbre: { value: 0 }, ...vital(dura), abre: { value: 0 }, corta: { value: 0 }, gajo: { value: new T.Vector2(0, 9) } };
    const m = new T.Mesh(HUECO.clone(), macizo(...huecos(s), u, T.DoubleSide)), mu = m.material.uniforms; m.position.copy(pie); m.position.y += .030 + alto + .0004 * (capa = (capa + 1) % 4);
    vive(e, m, mu, dura, vida, (q) => { mu.abre.value = Math.min(1, q / .26) * Math.min(1, Math.max(0, dura - q) / .3); if (mitad) mu.corta.value = mitad(); if (gajo) { const g = gajo(); mu.gajo.value.set(g.centro, g.medio); } }); return true;
  },
  figuras(c, pie, elemento, dura, vida, parte = 0, gajo) {
    const s = lista[elemento]; if (!s) return false; ponLosas(c, pie, s, dura, vida, parte, gajo); s.cuerpos(c, pie, dura, vida, parte, gajo); return true;
  },
});
