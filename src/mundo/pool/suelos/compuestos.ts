import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Gajo } from '../grabado.ts';
import { pena, TONOS, type Tonos } from '../cuerpo.ts';
import { cuerpos, HONDO, k, MARCO, MARCO_FINO, PIEDRA, reparte, SUELTA, TUBO, tubo, type Casilla, type P2, type Sitio } from './suelo.ts';

/** Los seis compuestos básicos. Un elemento solo se asoma por las juntas; un compuesto ya se quedó con la casilla. */
export type Basico = 'vapor' | 'remolino' | 'incendio' | 'lava' | 'lodo' | 'escarcha';

const VAHO: Tonos = [k(.105, .175, .31), k(.37, .51, .72), k(.88, .95, 1.05)];
const ARENA: Tonos = [k(.135, .058, .018), k(.52, .285, .105), k(1.02, .77, .44)];
const LLAMARADA: Tonos = [k(.92, .150, .004), k(1.18, .540, .018), k(1.34, 1.04, .17)];
const BARRO: Tonos = [k(.022, .009, .005), k(.074, .033, .015), k(.215, .112, .052)];
const HIELO: Tonos = [k(.020, .135, .39), k(.20, .55, .85), k(.86, 1.03, 1.12)];

export const solo = (g?: Gajo) => !g || g.medio > 3.1;
/** Le queda casi toda la casilla: puede rodear a quien esté en medio. */
export const amplia = (g?: Gajo) => !g || g.medio > 1.7;
/** Cuánto se achica una figura sola para caber en su gajo. */
export const holgura = (g?: Gajo) => (amplia(g) ? 1 : g!.medio > 1.3 ? .92 : g!.medio > .9 ? .80 : .66);
/** Dónde se para lo que va solo cuando la casilla se comparte. */
export const aparte = (g: Gajo): P2 => [Math.cos(g.centro) * .58, Math.sin(g.centro) * .58];

// ---------- nubes de vapor y de polvo ----------
const BOLA = new T.IcosahedronGeometry(1, 7);
const NUBOSA = /* glsl */ ` float brote; vec3 nubeDe(vec3 q){ return q*(.74+.42*bulbos(q*1.25+brote+vec3(0.,-t*.45,0.))); }`;
/** `sube` las hace nacer en la junta, crecer y deshacerse arriba. Si no, son el cuello de nubes de la orilla. */
const nube = (sube: boolean) => [/* glsl */ `vec3 q=normalize(position); brote=z*9.+i*3.1; vec3 T0=normalize(cross(q,abs(q.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), B0=cross(q,T0), p0=nubeDe(q), pa=nubeDe(normalize(q+T0*.08)), pb=nubeDe(normalize(q+B0*.08)); n=normalize(cross(pa-p0,pb-p0)); if(dot(n,q)<0.) n=-n; n=normalize(n+q*1.1);
    ${sube ? 'float e=fract(t*.26+i*.381+z*.2), r=ancho*(.50+.85*sqrt(e))*smoothstep(0.,.10,e)*(1.-smoothstep(.62,1.,e)), h=.08+alto*pow(e,.85), g=.5*e*sin(z*20.); vU=vec2(0.,1.);' : 'float e=0., r=ancho*(1.+.10*sin(t*1.3+i*2.)), h=alto*.55, g=.06*sin(t*.7+i); vU=vec2(0.);'}
    vec2 d=vec2(cos(g)*sitio.x-sin(g)*sitio.y,sin(g)*sitio.x+cos(g)*sitio.y)*(1.-.16*e); vP=q; o=p0*vec3(1.,.92,1.)*r*min(1.1,k)+vec3(d.x,h*k,d.y);`,
  'float n=capas(vP*2.+vS*3.+vec3(0.,-t*.35,0.)); c=plano(luz(N)*.92+(n-.5)*.16);'] as const;
/** El mismo cuello, rodando alrededor de la casilla. */
const POLVAREDA = nube(false)[0].replace('g=.06*sin(t*.7+i);', 'g=t*.95*(1.-step(.01,length(eje))); { vec2 u=vec2(cos(g)*sitio.x-sin(g)*sitio.y,sin(g)*sitio.x+cos(g)*sitio.y); float al=step(.3,alto); k=brota(.05)*frente(u); r*=(.62+.55*k)*(1.-al*smoothstep(-.15,.45,dot(normalize(u),normalize(cameraPosition.xz-modelMatrix[3].xz)))); h=alto*mix(.4+.9*k,1.,al); }');
const nubes = (sube: boolean, tonos: Tonos) => [tonos, nube(sube), { antes: NUBOSA }] as const;

/** Una hebra de vaho que sube ondulando y se enrosca hacia afuera, siempre de cara a la cámara. */
export const HEBRA = [`vec2 ve=normalize(cameraPosition.xz-modelMatrix[3].xz); vec3 dl=vec3(-ve.y,0.,ve.x); dl*=dot(sitio.xy,dl.xz)<0.?-1.:1.; ${tubo('(vec3(sitio.x,.02,sitio.y)+dl*(.10*sin(min(y,.62)*9.-t*1.7+s)*min(1.,y*3.)+(y>.62?.20*k*(1.-1.35*(y-.62))*(1.-cos((y-.62)*13.)):0.))+vec3(0.,min(y,.62)/.62*alto*k+(y>.62?.20*k*(1.-1.35*(y-.62))*sin((y-.62)*13.):0.),0.))', 'ancho*min(1.,k)*smoothstep(.68,.90,frente(sitio.xy))*(.30+.95*smoothstep(0.,.45,y))*(1.-.62*smoothstep(.60,1.,y))*sqrt(max(0.,1.-pow(y,14.)))*(1.+.08*sin(a*2.+y*12.-t*3.))')}`,
  'float y=vU.y, l=luz(N); c=plano(l*.92+.05); float g=abs(fract(vU.x*2.+y*1.1-t*.22+vS)-.5); if(g<.05&&y>.12) c=l>.6?vivo:hondo;'] as const;

// ---------- el remolino ----------
/** Un cuerpo largo que da vueltas alrededor del eje: `g` es su ángulo, `R` su distancia, `h` su altura y `r` su grueso, todo a lo largo de `y`. */
export const arco = (g: string, R: string, h: string, r: string, chato = .5) => { const en = `vec3(eje.x+cos(${g})*(${R}),${h},eje.y+sin(${g})*(${R}))`; return /* glsl */ `float a=uv.x*TAU, y=uv.y, r0; vec3 q0, q1; { float y=y; q0=${en}; r0=${r}; } { float y=y+.01; q1=${en}; } vec3 tg=normalize(q1-q0+vec3(0.,.00001,0.)), fu=normalize(vec3(q0.x-eje.x,0.,q0.z-eje.y)+.00001), al=normalize(cross(tg,fu)); fu=cross(al,tg); o=q0+(fu*cos(a)*${chato.toFixed(2)}+al*sin(a))*r0; n=normalize(fu*cos(a)+al*sin(a)*${chato.toFixed(2)});`; };
export const LARGO = new T.PlaneGeometry(1, 1, 10, 46);
/** Una racha del remolino: gruesa en medio y afilada en las puntas. Todas juntas dibujan el embudo. Arriba se adelgazan al pasar por delante; `sitio.x` es qué tan arriba va. */
const RACHA = [/* glsl */ `float H=sitio.x, sola=step(length(eje),.01), g0=i*2.399+t*(2.5-.9*H), L=2.5+1.7*z, la=(z-.5)*.30; k=brota(.03*i); vU=uv; vP=vec3(fract(i*.618),H,0.); { ${arco('g0-(1.-y)*' + 'L', '(sitio.y*(.40+.60*pow(H,1.3))+.10*sitio.y*sin(y*3.+i))*min(1.,k)', '.05+(H+.10*(y-.5))*alto*k+(.03*sin(t*3.+i*2.)+la*sin(g0-(1.-y)*L+i))*(.3+H)', 'ancho*min(1.,k)*(.55+.60*sqrt(H))*pow(max(0.,sin(3.1416*pow(y,.75))),.8)*(1.-sola*mix(.72,1.,smoothstep(.10,.24,H))*smoothstep(.05,.55,dot(vec2(cos(g0-(1.-y)*L),sin(g0-(1.-y)*L)),normalize(cameraPosition.xz-modelMatrix[3].xz))))', .42)} vU=vec2(a,y); vP.z=r0; }`,
  'if(vP.z<.016) discard; float y=vU.y, l=luz(N)*.92-.05+(vP.x-.5)*.36; c=plano(l); float ra=abs(fract(vU.x/TAU*3.+y*.8+vS)-.5); if(ra<.055&&y>.12&&y<.92) c=l>.66?vivo:hondo; if(y>.95||y<.05) c=vivo;'] as const;

// ---------- el incendio ----------
/** Las llamas se inclinan con el viento y dan la vuelta juntas. `eje.y` dice si la casilla es toda suya. */
const ANTORCHA = [`float g0=atan(sitio.y,sitio.x)+eje.y*t*.62, R0=length(sitio.xy); k=brota(.05+.13*z)*frente(vec2(cos(g0),sin(g0))); alto*=.90+.16*sin(t*2.1+i*2.4); ${tubo('vec3(cos(g0+y*(.35+.75*y)*mix(.7,1.,eje.y))*R0*(1.-.12*y),.02+y*alto*k,sin(g0+y*(.35+.75*y)*mix(.7,1.,eje.y))*R0*(1.-.12*y))+vec3(sin(y*6.-t*7.+s),0.,cos(y*5.-t*6.+s))*.055*y', 'ancho*min(1.,k)*(.34+1.05*pow(max(0.,sin(3.1416*pow(y,.48))),1.1))*(1.-.46*y)*(1.-smoothstep(.82,1.,y))*(1.+.17*sin(a*3.+y*8.-t*6.+s))')}`,
  'float y=vU.y, q=mira+.20*sin(vU.y*8.+vU.x*TAU*2.-t*7.+vS)-.46*y; c=q>.56?claro:q>.16?vivo:hondo; if(y>.86) c=vivo;'] as const;
const PAVESA = ['float e=fract(t*.34+i*.271), g=atan(sitio.y,sitio.x)+e*2.6+eje.y*t*.62; vec2 d=vec2(cos(g),sin(g)); o=o*ancho*(1.-e)*min(1.,k)*vec3(1.,1.7,1.)+vec3(d.x*length(sitio.xy),(.15+alto*e)*k,d.y*length(sitio.xy));', 'c=luz(N)>.5?claro:vivo;'] as const;

// ---------- la lava ----------
const FASE = 'float e=fract(t*.30+i*.391), va=pow(max(0.,sin(3.1416*min(1.,e/.72))),.75);';
/** Un borbotón: sube gordo, cabecea y se vuelve a hundir. */
const BORBOTON = [`${FASE} ${tubo('vec3(sitio.x,-.02+y*alto*k*va,sitio.y)+vec3(sin(t*2.+s),0.,cos(t*1.7+s))*.05*y*va', 'ancho*min(1.,k)*(.25+.75*va)*(.62+.85*exp(-y*6.)+.42*smoothstep(.40,.80,y))*sqrt(max(0.,1.-pow(max(0.,(y-.72)/.28),2.)))*(1.+.10*sin(a*3.+y*6.-t*5.+s))')} vP.x=va;`,
  'float y=vU.y, n=capas(vec3(cos(vU.x*TAU)*1.4+vS,y*3.-t*1.5,sin(vU.x*TAU)*1.4)), x=n*.55+luz(N)*.52; c=x>.66?claro:x>.46?vivo:hondo; if(x<.33) c=vec3(.05,.010,.006); if(vP.x<.04) discard;'] as const;
const GOTA = [`float j=mod(i,3.), e=clamp((fract(t*.30+j*.391)-.20)/.42,0.,1.), g=i*2.4; vec2 d=vec2(cos(g),sin(g)); o=o*ancho*step(.001,e)*step(e,.999)*min(1.,k)*vec3(.85,1.25,.85)+vec3(sitio.x+d.x*.26*e,(.12+alto*(.55+3.2*e*(1.-e)))*k*(1.-.80*e*e),sitio.y+d.y*.26*e);`, 'float l=luz(N); c=l>.62?claro:l>.36?vivo:hondo;'] as const;
const COSTRA = [PIEDRA[0], `${PIEDRA[1]} if(vP.y<-.18+.12*q) c=vP.y<-.26+.12*q?claro:vivo;`] as const;

// ---------- el lodo ----------
export const CUPULA = new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
/** Una pompa gruesa: se hincha despacio, brilla y revienta por arriba. */
export const POMPA = ['float e=fract(t*.17+i*.293), b=smoothstep(.86,.995,e), r=ancho*(.18+.82*smoothstep(0.,.70,e))*(1.+.03*sin(t*5.+i))*min(1.,k)*(1.+.22*b); vP.y=b; vU=vec2(position.y,atan(position.z,position.x)); o=o*vec3(r,r*(alto/ancho)*(1.-.55*b)*(1.-step(.990,e)),r)+vec3(sitio.x,.045,sitio.y); n=normalize(n/vec3(1.,alto/ancho,1.));',
  'float y=vU.x, b=vP.y; if(b>0.&&y>1.02-.86*b+.07*sin(vU.y*5.+vS)) discard; float l=luz(N); c=gl_FrontFacing?plano(l*.92-.02):hondo; vec3 H=normalize(normalize(vec3(-.50,.74,.46))+V); float es=dot(N,H); if(gl_FrontFacing&&es>.955) c=vec3(.86,.62,.38); else if(gl_FrontFacing&&es>.93) c=claro; if(b>0.&&y>.97-.86*b+.07*sin(vU.y*5.+vS)) c=claro; if(y<.05) c=tinta;'] as const;

// ---------- la escarcha ----------
/** Un prisma de hielo de caras planas con la punta a un lado. */
const PRISMA = (() => {
  const pos: number[] = [], n = 6, en = (i: number, r: number, y: number) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, punta = [.16, 1, .06], cara = (...p: number[][]) => pos.push(...p.flat());
  for (let i = 0; i < n; i++) { const h = (j: number) => .70 + .07 * Math.cos(j / n * Math.PI * 2 + 2), a = en(i, .80, 0), b = en(i + 1, .80, 0), d = en(i + 1, 1, h(i + 1)), e = en(i, 1, h(i)); cara(a, e, d); cara(a, d, b); cara(e, punta, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
})();
const CRISTAL = ['vec2 d=normalize(sitio.xy+.0001); float g=z*6.+i, inc=.10+.34*fract(z*7.3); mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xz=q*o.xz; n.xz=q*n.xz; float h=alto*k; o=vec3(o.x*ancho*min(1.,k),o.y*h-.02,o.z*ancho*min(1.,k)); o.xz+=d*inc*o.y+vec2(-d.y,d.x)*(z-.5)*.5*o.y; n=normalize(vec3(n.x/ancho,n.y/max(.1,h),n.z/ancho)); n.y-=dot(n.xz,d)*inc; o.xz+=sitio.xy;',
  'float l=luz(N); c=l>.74?claro:l>.44?vivo:hondo; float s=fract(vP.y*1.5+vP.x*.55+vP.z*.4+vS*.3); if(s<.10&&l<.80) c=claro; else if(s>.16&&s<.20) c=claro; if(vP.y<.10) c=claro; float br=fract(t*.16+vS*.37)*5.-1.; if(abs(vP.y+vP.x*.4-br)<.07) c=vec3(1.3,1.4,1.45);'] as const;
/** Un copo con cuerpo: tres varas cruzadas y sus ramas. */
const COPO = mergeGeometries([0, 1, 2, 3, 4, 5].flatMap((i) => { const vara = (l: number, x: number, g: number) => new T.BoxGeometry(l, .15, .12).translate(l / 2, 0, 0).rotateZ(g).translate(x, 0, 0).rotateZ(i * Math.PI / 3); return [vara(1, 0, 0), vara(.36, .52, .95), vara(.36, .52, -.95)]; }))!;
const CAE = ['float e=fract(t*.10+i*.23+z*.3), g=t*.5+i*2.; mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xy=q*o.xy; g=.6*sin(t*.7+i*1.7); q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xz=q*o.xz; n.xz=q*n.xz; o=o*ancho*min(1.,k)*smoothstep(0.,.12,e)*(1.-smoothstep(.86,1.,e))+vec3(sitio.x+.10*sin(t*.8+i),.12+alto*(1.-e)*k,sitio.y+.08*cos(t*.9+i));', 'c=luz(N)>.42?claro:vivo;'] as const;

const van = (n: number, x: number, alto: number, ancho: number): Sitio[] => Array.from({ length: n }, () => ({ x, z: 0, alto, ancho }));
export const COMPUESTOS: Record<Basico, Casilla> = {
  vapor: {
    modo: 6, tonos: VAHO, losa: k(.74, .92, 1.10), brillo: k(.05, .10, .17), marco: MARCO,
    alza: 'return .018+.020*sin(p.x*13.+t*5.)*sin(p.y*12.-t*6.);',
    pinta: /* glsl */ `float n=capas(vec3(v*2.6+vec2(t*.12,-t*.10),t*.3)); c=n>.56?claro*.72:n>.40?vivo*.62:hondo; vec2 i=floor(v*5.5), f=fract(v*5.5)-.5; vec3 z=dado3(vec3(i,2.)); float e=fract(t*.7+z.x), d=length(f-(z.yz-.5)*.4), R=.34*e; if(d<R) c=d>R-.07?tinta:claro;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const [t, [mv, pi], mas] = nubes(true, VAHO), uno = solo(gajo); cuerpos(c, pie, BOLA, [...reparte(7, .72, 1.05, .30, 11, parte, gajo), ...(uno ? reparte(7, .66, .72, .27, 19, parte, gajo) : [])], t, dura, vida, mv, pi, mas);
      cuerpos(c, pie, TUBO, reparte(5, .62, 1.32, .075, 4, parte, gajo), VAHO, dura, vida, ...HEBRA);
      const [q, [mv2, pi2]] = nubes(false, VAHO); cuerpos(c, pie, BOLA, reparte(8, .78, .16, .25, 7, parte, gajo), q, dura, vida, mv2, pi2, mas);
    },
  },
  remolino: {
    modo: 7, tonos: ARENA, losa: k(1.12, .92, .70), brillo: k(.030, .014, .004), marco: MARCO,
    alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.34')} float R=length(q), g=atan(q.y,q.x)/TAU*2.+R*1.5+t*.8, s=fract(g), n=capas(vec3(q*3.,t*.2)), an=.44+.20*n; c=hondo; if(s<an) c=s<an*.40?claro*.85:vivo; if(abs(s-an)<.03||s<.02) c=tinta; if(R<.20) c=tinta; if(pared>0.) c=pared<.4?hondo:hondo*.45;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      if (parte > 0) return; const uno = amplia(gajo), centro: P2 = uno ? [0, 0] : aparte(gajo!), cabe = holgura(gajo);
      const n = uno ? 17 : 14; cuerpos(c, pie, LARGO, Array.from({ length: n }, (_, i) => ({ x: (i + .3) / n, z: uno ? .96 : .44 * cabe, alto: uno ? 2.0 : 1.35 * cabe, ancho: (uno ? .165 : .125 * cabe) * (i % 3 === 1 ? .55 : 1) })), ARENA, dura, vida, ...RACHA, { centro });
      cuerpos(c, pie, BOLA, uno ? [...reparte(9, .74, .14, .21, 3, 0), ...[.55, .95, 1.30].flatMap((h, j) => [0, 2.1, 4.2].map((a) => ({ x: Math.cos(a + j) * (.56 + .10 * j), z: Math.sin(a + j) * (.56 + .10 * j), alto: h, ancho: .19 + .02 * j })))] : reparte(3, .58, .08, .15, 3, 0, gajo), ARENA, dura, vida, POLVAREDA, nube(false)[1], { antes: NUBOSA, centro });
      cuerpos(c, pie, pena(7, .16), van(uno ? 7 : 3, uno ? .92 : .40 * cabe, uno ? 1.25 : .8, uno ? .085 : .055), TONOS.tierra, dura, vida, SUELTA[0], SUELTA[1], { saltos: false, centro });
    },
  },
  incendio: {
    modo: 8, tonos: LLAMARADA, losa: k(.20, .15, .15), brillo: k(1.20, .55, .020), marco: MARCO,
    alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.24')} float R=length(q), n=capas(vec3(q*2.6,t*.4)), s=fract(atan(q.y,q.x)/TAU*3.-R*1.1-t*.45+.35*n), x=abs(s-.5)*2.; c=x>.80?claro:x>.42?vivo:hondo; if(abs(x-.80)<.03) c=vivo*.8; if(pared>0.) c=mix(vivo*.6,vec3(.05,.006,.002),step(pared,.42));`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo), centro: P2 = [0, Number(uno)]; cuerpos(c, pie, TUBO, [...reparte(5, .72, 1.62, .225, 4, parte, gajo), ...(uno ? reparte(5, .60, .72, .125, 13, parte, gajo).map(({ x, z, ...l }) => ({ ...l, x: x * .809 - z * .588, z: x * .588 + z * .809 })) : [])], LLAMARADA, dura, vida, ...ANTORCHA, { centro });
      cuerpos(c, pie, new T.OctahedronGeometry(1, 0), reparte(uno ? 9 : 2, .70, 1.75, .034, 21, parte, gajo), LLAMARADA, dura, vida, ...PAVESA, { centro, claro: true });
    },
  },
  lava: {
    modo: 9, tonos: TONOS.lava, losa: k(.24, .19, .21), brillo: k(1.15, .13, .006), marco: MARCO_FINO,
    alza: 'return (.006-.040*smoothstep(.46,.28,r)+.040*bruma(vec3(p*2.6,t*.35))+.10*exp(-pow((r-.72)/.20,2.))*bruma(vec3(p*3.4,t*.45+4.))*frente(p))*(1.-.4*mengua)*(1.+.4*late);',
    pinta: /* glsl */ `vec2 u=v+.06*vec2(sin(v.y*5.+t*.7),cos(v.x*5.-t*.6)); float n=capas(vec3(u*2.1+vec2(.10*t,-.07*t),t*.12)), m=bruma(vec3(u*5.-vec2(.15*t,0.),t*.3)), x=n+.18*(m-.5)+.10*late; c=x>.68?vec3(1.5,.80,.13):x>.585?claro:x>.43?vivo:hondo; vec2 j=placas(vec3(u*2.5+vec2(.05*t,.03*t),3.)); if(j.y>.58&&j.x>.10&&r>.34) c=j.x>.17?vec3(.045,.018,.018):tinta;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo); cuerpos(c, pie, pena(12, .20), [...reparte(6, .83, .36, .20, 5, parte, gajo), ...(uno ? reparte(7, .88, .20, .115, 8, parte, gajo) : [])], TONOS.basalto, dura, vida, ...COSTRA);
      const bocas = uno ? reparte(3, .62, .74, .135, 12, parte, gajo) : reparte(3, .56, .66, .12, 12, parte, gajo).slice(0, 2); cuerpos(c, pie, TUBO, bocas, TONOS.lava, dura, vida, ...BORBOTON);
      if (uno && !parte) cuerpos(c, pie, new T.IcosahedronGeometry(1, 2), Array.from({ length: 9 }, (_, i) => ({ ...bocas[i % 3], ancho: .032 + .014 * (i % 2) })), TONOS.lava, dura, vida, ...GOTA);
    },
  },
  lodo: {
    modo: 10, tonos: BARRO, losa: k(1.0, .82, .66), brillo: k(.004, .002, .001), marco: MARCO_FINO,
    alza: 'return (-.018-.060*smoothstep(.46,.28,r)+.060*bruma(vec3(p*2.3+vec2(.05*t,0.),t*.10))+.10*exp(-pow((r-.76)/.18,2.))*(.3+.9*bruma(vec3(p*2.9,t*.08+3.)))*frente(p))*(1.-.3*mengua)*(1.+.4*late);',
    pinta: /* glsl */ `float n=capas(vec3(v*2.2+vec2(.05*t,-.04*t),t*.08)), l=luz(N)*1.05+(n-.5)*.62-.33; c=plano(l); float g=n*6.+v.x*.8, ra=abs(fract(g)-.5); if(ra<.055&&l<.72) c=l<.40?vivo:hondo; vec3 H=normalize(normalize(vec3(-.50,.74,.46))+normalize(cameraPosition-vW)); if(dot(N,H)>.970&&h<.78) c=vec3(.62,.42,.25);`,
    cuerpos(c, pie, dura, vida, parte, gajo) { cuerpos(c, pie, CUPULA, [...reparte(6, .68, .30, .30, 9, parte, gajo), ...(solo(gajo) ? reparte(7, .82, .13, .125, 15, parte, gajo) : [])], BARRO, dura, vida, ...POMPA, { lado: T.DoubleSide }); },
  },
  escarcha: {
    modo: 11, tonos: HIELO, losa: k(.62, .92, 1.25), brillo: k(.02, .12, .26), marco: MARCO,
    alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.20')} vec2 j=placas(vec3(q*2.6,3.)), j2=placas(vec3(q*6.5,7.)); float n=capas(vec3(q*2.,1.)); c=j.y>.55?vivo:hondo*1.25; if(j2.y>.80) c=vivo*1.3; if(j.x<.05) c=claro; else if(j.x<.08) c=hondo; if(n>.62) c=claro*.9; if(pared>0.) c=pared<.5?vivo:claro;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo), junto = (l: Sitio[], de: number, a: number, h: number, w: number) => l.map((s) => { const g = Math.atan2(s.z, s.x) + de, r = Math.hypot(s.x, s.z) + a; return { x: Math.cos(g) * r, z: Math.sin(g) * r, alto: s.alto * h, ancho: s.ancho * w }; }), g = reparte(6, .72, 1.06, .130, 4, parte, gajo);
      cuerpos(c, pie, PRISMA, [...g, ...junto(g, .19, .07, .52, .72), ...junto(g, -.17, .05, .66, .78), ...(uno ? junto(g, .42, .04, .30, .62) : [])], HIELO, dura, vida, ...CRISTAL, { saltos: false });
      cuerpos(c, pie, COPO, reparte(uno ? 5 : 1, .74, 1.45, .10, 17, parte, gajo), HIELO, dura, vida, ...CAE, { saltos: false, claro: true });
    },
  },
};
