import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { amplia, aparte, arco, CUPULA, HEBRA, holgura, LARGO, POMPA, solo } from './compuestos.ts';
import { sembrar } from '../../ruido.ts';
import { pena, type Tonos } from '../cuerpo.ts';
import { ASTRO, cortina, cuerpos, ESTRELLA, HONDO, k, MARCO, PIEDRA, reparte, TUBO, tubo, type Casilla, type P2, type Sitio } from './suelo.ts';

/** Los nueve compuestos con Luz u Oscuridad. Cada uno conserva la idea de su dibujo plano: la aureola, las campanas, los tres carbones. */
export type Penumbra = 'fulgor' | 'eclipse' | 'cristal' | 'claridad' | 'manantial' | 'silencio' | 'fosa' | 'brasa' | 'ponzona';

const ORO: Tonos = [k(.62, .115, .006), k(1.20, .56, .045), k(1.50, 1.26, .58)];
const LUNA: Tonos = [k(.012, .004, .020), k(.34, .016, .055), k(1.35, .74, .075)];
const DURAZNO: Tonos = [k(.56, .175, .075), k(.98, .50, .25), k(1.16, .98, .76)];
const GEMA: Tonos = [k(.19, .020, .165), k(.78, .20, .54), k(1.15, .88, 1.03)];
const FUENTE: Tonos = [k(.003, .165, .165), k(.040, .60, .52), k(.86, 1.16, .90)];
const CLARO_DE_AGUA: Tonos = [k(.05, .30, .24), k(.16, .52, .38), k(.62, .74, .42)];
const MUDO: Tonos = [k(.008, .014, .038), k(.050, .082, .215), k(.38, .48, .74)];
const ABISMO: Tonos = [k(.012, .007, .018), k(.105, .062, .118), k(.36, .255, .35)];
const RESCOLDO: Tonos = [k(.003, .003, .004), k(.0105, .010, .013), k(.036, .035, .042)];
const VENENO: Tonos = [k(.005, .030, .003), k(.040, .165, .007), k(.40, .74, .06)];
const VAHO_VERDE: Tonos = [k(.012, .070, .010), k(.120, .330, .030), k(.52, .82, .18)];
const HUMO: Tonos = [k(.012, .008, .014), k(.090, .078, .098), k(.24, .21, .26)];

const ATRAS = 'vec2 ve=normalize(cameraPosition.xz-modelMatrix[3].xz);';
const una = (alto: number, ancho: number, n = 1): Sitio[] => Array.from({ length: n }, () => ({ x: .4, z: 0, alto, ancho }));

// ---------- fulgor ----------
/** Una aureola con cuerpo, en llamas, que flota por encima de quien esté ahí. */
const AUREOLA = [/* glsl */ `k=brota(.10); float g=uv.y*TAU, a=uv.x*TAU, f=pow(.5+.5*sin(g*6.+sin(t*2.3+g*2.)*.8),1.6)*(.65+.35*sin(t*5.+g*3.)), su=max(0.,sin(a)), r=ancho*.20, R=ancho*min(1.,k)*(1.-.10*f*su); vec2 d=vec2(cos(g),sin(g));
    o=vec3(eje.x+d.x*(R+cos(a)*r*(1.-.55*su*f)),alto*(.82+.18*k)+.03*sin(t*1.4)+sin(a)*r*.8+su*f*ancho*.72*k,eje.y+d.y*(R+cos(a)*r*(1.-.55*su*f))); n=normalize(vec3(d.x*cos(a),sin(a)*.8,d.y*cos(a))); vP=vec3(su*f,0.,0.);`,
  'float l=luz(N); c=vP.x>.52?hondo:vP.x>.20?vivo:l>.66?claro:l>.34?vivo:hondo;'] as const;
const CHISPA = ['float e=fract(t*.22+i*.271); o=o*ancho*sin(3.1416*e)*min(1.,k)*vec3(1.,1.8,1.)+vec3(sitio.x+.05*sin(t*1.5+i),(.10+alto*e)*k,sitio.y);', 'c=luz(N)>.45?claro:vivo;'] as const;

// ---------- eclipse ----------
/** La luna tapa al sol: una esfera negra delante de otra de oro y de una orla roja que ondula. */
const ASTROS = [/* glsl */ `${ATRAS} vec2 la=vec2(-ve.y,ve.x); k=brota(.08); float cabe=step(.01,length(eje)), lat=1.+.02*sin(t*1.6); vec3 q=normalize(position), ce=vec3(eje.x,alto*(.75+.25*k)+.03*sin(t*.9),eje.y)-(1.-cabe)*vec3(ve.x,0.,ve.y)*(ancho+.24), at=normalize(cameraPosition-(modelMatrix*vec4(ce,1.)).xyz); float R=ancho*k*(i<.5?1.:i<1.5?1.10:1.14+.17*bruma(q*2.1+vec3(0.,-t*.6,0.))+.02*sin(t*2.));
    if(i>.5) ce+=(vec3(la.x,0.,la.y)*.95+vec3(0.,.75,0.))*ancho*(i<1.5?.125:.085)*lat-at*ancho*(i<1.5?.42:.80); o=ce+q*R; n=q; vP=q; vU=vec2(i,0.);`,
  /* glsl */ `if(vU.x<.5){ float n=capas(vP*2.6+vec3(t*.06,0.,0.)); c=n>.60?vec3(.030,.010,.038):vec3(.006,.003,.010); float bo=dot(N,V); if(bo<.24&&N.y>-.2) c=vivo*.55; } else if(vU.x<1.5) c=luz(N)>.30?claro:vivo*2.4; else c=bruma(vP*5.+vec3(0.,-t*1.1,0.))>.55?vivo*1.5:vivo;`] as const;
/** El último destello del sol, en la orilla de la luna. */
const DESTELLO = [`${ATRAS} vec2 la=vec2(-ve.y,ve.x); float sale=brota(.30); k=brota(.08); float cabe=step(.01,length(eje)); o=o*ancho*sale*(1.+.14*sin(t*2.4)); o=vec3(la.x*o.x-ve.x*o.z,o.y,la.y*o.x-ve.y*o.z)+vec3(eje.x,alto*(.75+.25*brota(.08))+.03*sin(t*.9),eje.y)+(vec3(la.x*.66,.70,la.y*.66)*k+vec3(ve.x,0.,ve.y)*(k*.5-(1.-cabe)))*ancho/.36-(1.-cabe)*vec3(ve.x,0.,ve.y)*.24;`, 'c=luz(N)>.46?vec3(1.5,1.25,.62):claro;'] as const;

// ---------- claridad y silencio ----------
const CAMPANA = (() => {
  const pts = [[.001, 1], [.15, .985], [.27, .90], [.335, .72], [.37, .46], [.45, .24], [.60, .07], [.62, .01], [.56, 0], [.49, .08], [.36, .22], [.28, .55], [.001, .72]].reverse().map(([x, y]) => new T.Vector2(x, y));
  return mergeGeometries([new T.LatheGeometry(pts, 26), new T.TorusGeometry(.10, .038, 8, 16).translate(0, 1.07, 0), new T.SphereGeometry(.13, 12, 8).translate(0, -.04, 0)])!;
})();
/** Cuelga del aire y se mece. */
const REPICA = ['float g=.34*sin(t*2.01+i*1.3), q0=atan(sitio.y,sitio.x), sz=ancho*min(1.15,k)*(.62+.38*k); vP=o; mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.y-=1.1; o.xy=q*o.xy; n.xy=q*n.xy; o.y+=1.1; q=mat2(cos(q0),sin(q0),-sin(q0),cos(q0)); o.xz=q*o.xz; n.xz=q*n.xz; o=o*sz+vec3(sitio.x,(.06+alto*.62+.03*sin(t*1.1+i))*k,sitio.y);',
  'float l=luz(N)*.95-.05; c=gl_FrontFacing?plano(l):hondo; if(gl_FrontFacing&&(abs(vP.y-.20)<.022||abs(vP.y-.80)<.018)) c=hondo; if(vP.y<-.02) c=hondo;'] as const;
/** La onda de la campana: un aro que se abre y sube. Por delante se adelgaza para no cruzar a nadie. */
const ONDA = [`float e=fract(t*.32+i*.5); k=brota(.1); ${arco('y*TAU', '.40+.56*e', '(.10+alto*e)*k', 'ancho*k*sin(3.1416*e)*(1.-.94*smoothstep(-.10,.55,dot(vec2(cos(y*TAU),sin(y*TAU)),normalize(cameraPosition.xz-modelMatrix[3].xz)))*smoothstep(.04,.20,e))', .7)} vP=vec3(r0,0.,0.);`, 'if(vP.x<.012) discard; c=luz(N)>.42?claro:vivo;'] as const;
/** La misma campana, vendada. Se mece lenta y pesada, sin llegar a sonar. */
const CALLA = ['float va=sin(t*.85+i*1.9), g=.30+.24*z+.24*va, q0=z*6.28+.14*sin(t*.5+i), sz=ancho*min(1.15,k)*(.58+.42*k); vP=o; mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xy=q*o.xy; n.xy=q*n.xy; q=mat2(cos(q0),sin(q0),-sin(q0),cos(q0)); o.xz=q*o.xz; n.xz=q*n.xz; o=o*sz*vec3(1.,.9+.3*alto,1.)+vec3(sitio.x,(.17+.22*(.5+.5*sin(t*.6+i*2.3)))*sz,sitio.y);',
  /* glsl */ `float l=luz(N)*.92; c=gl_FrontFacing?plano(l-.10):hondo; float an=atan(vP.z,vP.x); if(gl_FrontFacing) for(int j=0;j<2;j++){ float s=j<1?1.:-1., b=vP.y-.44-s*.20*sin(an+float(j)*2.1+.6), m=abs(b); if(m<.115) c=fract(an*2.4+b*5.*s)<.13?vivo:l>.42?claro*1.35:claro*.72; if(abs(m-.115)<.016) c=tinta; }`] as const;

/** La punta suelta de una venda, que flota despacio. */
const VENDA = [`vec2 ve=normalize(cameraPosition.xz-modelMatrix[3].xz); vec3 dl=vec3(-ve.y,0.,ve.x); dl*=dot(sitio.xy,dl.xz)<0.?-1.:1.; ` + tubo('vec3(sitio.x,.12*k,sitio.y)+dl*(.52*y+.03*sin(t*.8+s))*min(1.,k)+vec3(0.,(.75*y-.45*y*y+.17*sin(y*6.5-t*1.3+s)*y)*alto*k,0.)', 'ancho*min(1.,k)*(1.-.35*y)*(.55+.45*abs(cos(a)))'),
  'float y=vU.y, l=luz(N), x=fract(y*7.+vU.x); c=l>.40?claro*1.25:claro*.62; if(x<.10) c=vivo; if(y>.955+.03*sin(vU.x*25.)) c=tinta;'] as const;

// ---------- cristal ----------
/** Una gema tallada, ancha y con la punta cortada. Nada que ver con las agujas de la Escarcha. */
const TALLA = (() => {
  const pos: number[] = [], n = 6, aro = (r: number, y: number, g = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = (i + g) / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), cara = (...p: number[][]) => pos.push(...p.flat()), a = aro(.56, 0), b = aro(1, .52), d = aro(.90, .74), e = aro(.42, 1, .5);
  for (let i = 0; i < n; i++) { cara(a[i], b[i], b[i + 1]); cara(a[i], b[i + 1], a[i + 1]); cara(b[i], d[i], d[i + 1]); cara(b[i], d[i + 1], b[i + 1]); cara(d[i], e[i], d[i + 1]); cara(d[i + 1], e[i], e[i + 1]); cara([0, 1, 0], e[i + 1], e[i]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
})();
const JOYA = ['vec2 d=normalize(sitio.xy+.0001); float g=z*6.+i, inc=.16+.22*fract(z*7.3), h=alto*k; mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); vP=o; o.xz=q*o.xz; n.xz=q*n.xz; o=vec3(o.x*ancho*min(1.,k),o.y*h-.03,o.z*ancho*min(1.,k)); n=normalize(vec3(n.x/ancho,n.y/max(.1,h),n.z/ancho)); o.xz+=d*inc*o.y+sitio.xy; n.y-=dot(n.xz,d)*inc;',
  'if(dot(N,V)<0.) N=-N; float l=luz(N)+.10*(fract(dot(floor(N*3.1),vec3(3.7,5.3,7.1))*.37+vS)-.5); c=l>.76?claro:l>.50?vivo:hondo; float s=fract(vP.x*.8+vP.y*.9+vS*.3); if(s<.09&&l<.80) c=claro; float br=fract(t*.14+vS*.37)*5.-1.5; if(abs(vP.y+vP.x*.6-br)<.09) c=vec3(1.4,1.25,1.4);'] as const;

// ---------- manantial ----------
/** Un chorro que salta de una losa a otra siguiendo la orilla. `eje.y` es cuánto abarca, en radianes. */
const CHORRO = [`float R0=length(sitio.xy), gA=atan(sitio.y,sitio.x), W=eje.y*(.85+.30*z), H=alto*k*(1.+.06*sin(t*2.3+i*2.)); vec2 eje=vec2(0.); vP.z=0.; { ${arco('gA+(y-.5)*W', 'R0', '.0+H*4.*y*(1.-y)', 'ancho*min(1.,k)*(1.30-.45*y+.55*pow(abs(y-.5)*2.,8.))*(1.+.16*sin(y*26.-t*12.+i))', .9)} }`,
  'float l=luz(N)*.95, m=bruma(vec3(vU.x*7.,vU.y*5.-t*3.2,vS)); c=plano(l+(m-.5)*.30); if(fract(vU.x*3.+vS)<.13) c=claro; if(vU.y<.07||vU.y>.90+.05*sin(vU.x*25.)) c=vec3(1.0,1.08,.80);'] as const;

// ---------- fosa ----------
/** Dedos romos de piedra que se cierran hacia el hoyo. */
const DEDO = [tubo('vec3(sitio.x,-.10,sitio.y)*vec3(1.+.12*sin(y*2.6)-.50*y*y,1.,1.+.12*sin(y*2.6)-.50*y*y)+vec3(0.,(y-.26*y*y*y)*alto*k*1.25*(1.+.03*sin(t*.9+s)),0.)', 'ancho*min(1.,k)*(1.18-.42*y+.07*sin(y*19.+s))*sqrt(max(0.,1.-pow(max(0.,(y-.70)/.30),2.4)))*(1.+.07*sin(a*3.+s))'),
  'float y=vU.y, q=capas(vec3(cos(vU.x*TAU)*1.6+vS,y*5.,sin(vU.x*TAU)*1.6)), l=luz(N)+(q-.5)*.24; c=plano(l); float es=fract(y*5.+.35*q); if(es<.07) c=tinta; else if(es<.13&&l>.45) c=claro; if(y<.16) c=mix(c,hondo,step(q,.55));'] as const;
/** Piedritas que ruedan al fondo. */
const CAIDA = ['float e=fract(t*.24+i*.31), g=t*2.+i; mat2 q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xy=q*o.xy; n.xy=q*n.xy; o=o*ancho*min(1.,k)*smoothstep(0.,.08,e)*(1.-smoothstep(.80,1.,e))+vec3(sitio.x*(1.-.50*e),.24+.24*e-1.05*e*e,sitio.y*(1.-.50*e));', PIEDRA[1]] as const;

// ---------- brasa oculta ----------
/** Un trozo de carbón de leña: un bloque partido, de caras planas y cantos vivos. `uv.x` va de 0 en el canto a 1 en medio de la cara. */
const trozo = (semilla: number): T.BufferGeometry => {
  const azar = sembrar(semilla), v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), d = (a: number) => (azar() - .5) * a, planos: { n: T.Vector3; w: number }[] = [];
  for (const s of [-1, 1]) planos.push({ n: v(s, d(.5), d(.6)), w: 1.25 + d(.3) }, { n: v(d(.25), s, d(.35)), w: .62 + d(.12) }, { n: v(d(.3), d(.35), s), w: .70 + d(.16) });
  for (let i = 0; i < 5; i++) planos.push({ n: v((i % 2 ? 1 : -1) * (.5 + .4 * azar()), i < 3 ? .8 : -.7, (azar() < .5 ? -1 : 1) * (.4 + .6 * azar())), w: .92 + .16 * azar() });
  for (const p of planos) p.n.normalize();
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  planos.forEach(({ n, w }, i) => {
    const a = v(.31, .9, .23).cross(n).normalize(), b = n.clone().cross(a); let cara = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y]) => n.clone().multiplyScalar(w).addScaledVector(a, x).addScaledVector(b, y));
    planos.forEach((o, j) => { if (i === j) return; const sale: T.Vector3[] = []; cara.forEach((p, q) => { const s = cara[(q + 1) % cara.length], dp = o.n.dot(p) - o.w, ds = o.n.dot(s) - o.w; if (dp <= 0) sale.push(p); if (dp * ds < 0) sale.push(p.clone().lerp(s, dp / (dp - ds))); }); cara = sale; });
    if (cara.length < 3) return; const m = cara.reduce((s, p) => s.add(p), v(0, 0, 0)).divideScalar(cara.length);
    cara.forEach((p, q) => { for (const [x, u] of [[m, 1], [p, 0], [cara[(q + 1) % cara.length], 0]] as const) { pos.push(x.x, x.y, x.z); nor.push(n.x, n.y, n.z); uv.push(u, i); } });
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
};
const TROZOS = [trozo(3), trozo(11)];
/** Carbones negros con ceniza en los cantos. El fuego les queda por debajo y en las rajas, y respira. */
const CARBON = [/* glsl */ `float g=z*6.28+i*2.4, inc=(z-.5)*.8, lar=.92+.30*fract(z*5.7); vP=o; mat2 q=mat2(cos(inc),sin(inc),-sin(inc),cos(inc)); o.x*=lar; o.xy=q*o.xy; n.xy=q*n.xy; q=mat2(cos(g),sin(g),-sin(g),cos(g)); o.xz=q*o.xz; n.xz=q*n.xz; vP.z=o.y; o=o*ancho*min(1.15,k)*vec3(1.,.62+.38*k,1.)+vec3(sitio.x,alto*min(1.,k),sitio.y);`,
  /* glsl */ `float l=luz(N), va=pow(.5+.5*sin(t*1.3+vS*2.),2.), gr=bruma(vec3(vP.xy*2.3,vU.y*3.7+vS)), fi=bruma(vec3(vP.x*1.6,vP.yz*6.+vS)); c=plano(l*.95+(fi-.5)*.16-.04);
    // Rajas a lo ancho, como las de la leña quemada.
    float x=vP.x*1.5+1.3*gr+vU.y*.37+vS, raja=abs(fract(x)-.5), larga=step(.40,bruma(vec3(floor(x)*2.7,vU.y*5.1,vS)));
    float calor=.72+.34*(1.-smoothstep(0.,.40,vU.x))-.95*vP.z-.55*N.y+.55*(gr-.5)+.30*va, ceniza=(1.-vU.x)*.50+.30*max(0.,N.y)+1.10*(gr-.5)+.30*(fi-.5);
    if(ceniza>.76) c=ceniza>.90?vec3(.200,.185,.190):vec3(.080,.074,.080); if(vU.x<.045&&l>.55) c=vec3(.120,.112,.120);
    if(raja<.042*larga) c=calor>.22?mix(vec3(.75,.060,.004),vec3(1.35,.36,.030),va):tinta;
    if(calor>.98) c=calor>1.34?vec3(1.45,.55,.060):calor>1.14?vec3(1.10,.200,.010):vec3(.42,.030,.004);`] as const;

// ---------- ponzoña ----------
/** Lo que salpica una burbuja al reventar. */
const SALPICA = ['float e=fract(t*.37+z*3.+i*.213), g=z*40.+i*2.4, r=ancho*min(1.,k)*smoothstep(0.,.08,e)*(1.-.5*e); vec2 d=vec2(cos(g),sin(g)); o=o*r*vec3(1.,1.+1.1*abs(1.-2.*e),1.)+vec3(sitio.x+d.x*.20*e,.02+alto*4.*e*(1.-e)*k,sitio.y+d.y*.20*e);', 'float l=luz(N); c=l>.62?vec3(.92,1.15,.42):l>.36?claro:vivo;'] as const;
/** Burbujas que se sueltan del charco, suben bamboleándose y revientan. */
const BURBUJA = ['float e=fract(t*.19+i*.381+z*.2), b=smoothstep(.88,.985,e), r=ancho*(.35+.65*smoothstep(0.,.35,e))*min(1.,k)*(1.+.35*b)*step(e,.985); vP=vec3(b,0.,0.); o*=1.+.07*sin(t*4.+i*2.)*vec3(1.,-1.,1.); o=o*r+vec3(sitio.x+.07*sin(t*1.7+i*2.)*e,.02+(alto*pow(max(0.,e-.12)/.88,1.15))*k,sitio.y+.07*cos(t*1.4+i)*e);',
  /* glsl */ `float b=vP.x; if(b>.0&&bruma(N*4.+vS)<b*1.05) discard; float l=luz(N), q=capas(N*1.7+vec3(vS,-t*.35,t*.2)); c=mira>.80?mix(vivo,hondo,.35):mira>.50?hondo:vivo; if(mira>.42&&abs(q-.52)<.035) c=claro*.55; if(mira<.36) c=l>.45?claro:claro*.45;
    vec3 L=normalize(vec3(-.50,.74,.46)), H=normalize(L+V), H2=normalize(normalize(vec3(.55,-.45,.30))+V); float es=dot(N,H); if(es>.952) c=vec3(1.10,1.28,.62); else if(es>.925) c=claro; if(dot(N,H2)>.970) c=claro*.9; if(b>0.&&mira<.55) c=vec3(.75,1.05,.25);`] as const;

export const PENUMBRA: Record<Penumbra, Casilla> = {
  fulgor: {
    modo: 12, tonos: ORO, losa: k(1.35, .98, .60), brillo: k(1.15, .42, .025), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.30')} float n=bruma(vec3(q*2.4,t*.4)), x=1.08-length(q)*.66+.18*(n-.5)+.05*sin(t*2.1)+.14*late; c=x>.80?claro:x>.52?vivo:hondo; if(pared>0.) c=pared<.35?hondo:pared<.7?vivo:claro;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = amplia(gajo), h = holgura(gajo), centro: P2 = uno ? [0, 0] : aparte(gajo!); cortina(ORO, c, pie, dura, vida, parte, gajo);
      cuerpos(c, pie, new T.PlaneGeometry(1, 1, 14, 90), una(uno ? 1.98 : 1.28 * h, uno ? .38 : .25 * h), ORO, dura, vida, ...AUREOLA, { centro });
      cuerpos(c, pie, new T.OctahedronGeometry(1, 0), reparte(uno ? 7 : 1, .74, 1.7, .040, 21, parte, uno ? undefined : gajo), ORO, dura, vida, ...CHISPA, { claro: true });
    },
  },
  eclipse: {
    modo: 13, tonos: LUNA, losa: k(.46, .32, .46), brillo: k(.20, .008, .022), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.95')} float n=capas(vec3(q*1.8,t*.08)), g=t*.25; c=n>.56?vec3(.055,.008,.030):hondo; float R=length(q), lu=min(.74-R,length(q-.13*vec2(cos(g),sin(g)))-.63); if(lu>-.03) c=vivo; if(lu>0.) c=claro; if(pared>0.) c=pared<.10?claro:pared<.22?vivo:hondo;`,
    cuerpos(c, pie, dura, vida, _, gajo) {
      const uno = amplia(gajo), h = holgura(gajo), centro: P2 = uno ? [0, 0] : aparte(gajo!), alto = uno ? 1.16 : .86 * h, R = uno ? .70 : .36 * h;
      cuerpos(c, pie, new T.IcosahedronGeometry(1, 12), una(alto, R, 3), LUNA, dura, vida, ...ASTROS, { centro }); cuerpos(c, pie, ESTRELLA, una(alto, R, 1).map((s) => ({ ...s, ancho: R * .36 })), LUNA, dura, vida, ...DESTELLO, { centro });
    },
  },
  claridad: {
    modo: 14, tonos: DURAZNO, losa: k(1.45, 1.22, 1.05), brillo: k(.70, .34, .16), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `float q=fract(r*2.7-t*.64); c=q<.34?claro:q<.80?vivo:hondo*1.25; if(abs(q-.34)<.035) c=hondo;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      cuerpos(c, pie, CAMPANA, reparte(5, .70, 1.45, .37, 7, parte, gajo), DURAZNO, dura, vida, ...REPICA, { lado: T.DoubleSide });
      if (solo(gajo)) cuerpos(c, pie, LARGO, una(1.25, .060, 2), DURAZNO, dura, vida, ...ONDA);
    },
  },
  cristal: {
    modo: 15, tonos: GEMA, losa: k(1, 1, 1), brillo: k(.30, .030, .22), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.18')} vec2 j=placas(vec3(q*3.1,3.)); c=j.y<.34?hondo:j.y<.74?vivo:claro; if(j.x<.05) c=tinta; float br=abs(fract((q.x+q.y)*.5-t*.16)-.5); if(br<.03) c=claro; if(pared>0.) c=pared<.5?vivo:claro;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const g = reparte(6, .74, .92, .225, 8, parte, gajo), junto = (de: number, a: number, h: number, w: number) => g.map((s) => { const q = Math.atan2(s.z, s.x) + de, r = Math.hypot(s.x, s.z) + a; return { x: Math.cos(q) * r, z: Math.sin(q) * r, alto: s.alto * h, ancho: s.ancho * w }; });
      cuerpos(c, pie, TALLA, [...g, ...junto(.34, .04, .44, .58), ...(solo(gajo) ? junto(-.28, .09, .30, .46) : [])], GEMA, dura, vida, ...JOYA, { saltos: false, lado: T.DoubleSide });
    },
  },
  manantial: {
    modo: 16, tonos: FUENTE, losa: k(.88, 1.34, 1.22), brillo: k(.10, .36, .26), marco: '',
    alza: 'return (.022+.016*sin(r*17.-t*3.4)+.010*sin(p.x*9.+t*2.))*(1.+.4*late);',
    pinta: /* glsl */ `float n=capas(vec3(v*2.4+vec2(t*.08,-t*.06),t*.14)), q=fract(r*2.5-t*.5+.10*n); vec2 j=placas(vec3(v*2.3+.10*sin(t*.7+v.yx*5.),t*.30)); c=n>.46?vivo:mix(hondo,vivo,.35); if(j.x<.075) c=mix(vivo,claro,.55); if(j.x<.040) c=claro; if(q<.07) c=claro; float orla=h-.89+.04*sin(a*11.+t*1.2)*sin(a*5.-t); if(orla>0.) c=orla<.014?tinta:orla<.055?vec3(1.0,1.05,.70):vivo;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo); cortina(CLARO_DE_AGUA, c, pie, dura, vida, parte, gajo); cuerpos(c, pie, LARGO, [...reparte(6, .74, 1.02, .070, 4, parte, gajo), ...(uno ? reparte(6, .58, .56, .048, 10, parte, gajo) : [])], FUENTE, dura, vida, ...CHORRO, { centro: [0, uno ? 1.02 : Math.min(.95, gajo!.medio * .95)] }); cuerpos(c, pie, ESTRELLA, reparte(uno ? 5 : 1, .80, 1.25, .17, 16, parte, gajo), ORO, dura, vida, ...ASTRO, { saltos: false });
    },
  },
  silencio: {
    modo: 17, tonos: MUDO, losa: k(.95, 1.08, 1.40), brillo: k(.016, .030, .085), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.60')} float q2=fract(length(q)*3.4); c=q2<.5?hondo:hondo*2.2; if(abs(q2-.5)<.05||q2<.05) c=tinta; if(pared>0.) c=pared<.14?vivo*1.4:pared<.3?vivo*.6:hondo;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      cuerpos(c, pie, CAMPANA, reparte(5, .66, .8, .46, 7, parte, gajo), MUDO, dura, vida, ...CALLA, { lado: T.DoubleSide }); cuerpos(c, pie, TUBO, reparte(5, .66, .80, .050, 7, parte, gajo).filter((_, i) => i % 2 === 0), MUDO, dura, vida, ...VENDA);
    },
  },
  fosa: {
    modo: 18, tonos: ABISMO, losa: k(.78, .62, .80), brillo: k(.004, .002, .008), marco: MARCO, alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '1.60')} c=tinta; if(pared>0.){ float n=capas(vec3(q*3.,pared*4.)), e2=fract(pared*4.6+.7*n); c=pared<.12?claro:pared<.34?vivo:pared<.62?hondo*1.5:hondo*.7; if(e2<.13) c=tinta; }`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      cuerpos(c, pie, TUBO, reparte(8, .84, 1.12, .185, 6, parte, gajo), ABISMO, dura, vida, ...DEDO); cuerpos(c, pie, pena(7, .16), reparte(solo(gajo) ? 6 : 1, .78, .1, .045, 14, parte, gajo), ABISMO, dura, vida, ...CAIDA, { saltos: false });
    },
  },
  brasa: {
    modo: 19, tonos: RESCOLDO, losa: k(.62, .56, .60), brillo: k(.42, .040, .003), marco: 'if(m<.042) c=mix(vec3(.62,.085,.006),tinta,roto); else if(m<.060) c=tinta;', alza: 'return 0.;',
    pinta: /* glsl */ `${HONDO.replace('HH', '.14')} float va=.5+.5*sin(t*1.3+q.x*3.+q.y*2.), n=capas(vec3(q*3.4,t*.10)), m=bruma(vec3(q*15.,2.)), f=n+.09*va+.16*(m-.5); c=f>.72?vec3(1.05,.210,.012):f>.645?vec3(.48,.042,.004):f>.57?vec3(.105,.008,.004):m>.60?vec3(.085,.077,.080):hondo; if(pared>0.) c=mix(vec3(.30,.022,.004),hondo,step(pared,.55));`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo), tres = uno ? reparte(3, .62, .20, .30, 3, parte) : reparte(3, .62, .15, .235, 3, parte, gajo).slice(0, 2);
      // Tres montones, uno por chispa: un carbón grande arriba y pedazos a su alrededor.
      const al = (n: number, de: number, h: number, w: number) => tres.flatMap((s, j) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + j * 1.9 + de, r = s.ancho * (h < .5 ? 1.05 : .55); return { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, alto: s.alto * h, ancho: s.ancho * w }; })).filter((s) => Math.hypot(s.x, s.z) < .86 && (!uno || Math.hypot(s.x, s.z) > .34));
      cuerpos(c, pie, TROZOS[0], [...tres.map((s) => ({ ...s, alto: s.alto * 1.35 })), ...al(3, .4, .42, .58)], RESCOLDO, dura, vida, ...CARBON); cuerpos(c, pie, TROZOS[1], [...al(3, 1.3, .36, .44), ...reparte(uno ? 13 : 2, .76, .08, .135, 31, parte, gajo), ...(uno ? reparte(9, .52, .07, .105, 37, parte, gajo) : [])], RESCOLDO, dura, vida, ...CARBON);
      cuerpos(c, pie, TUBO, tres.slice(0, 1).map((s) => ({ ...s, alto: 1.05, ancho: .05 })), HUMO, dura, vida, ...HEBRA); cuerpos(c, pie, new T.OctahedronGeometry(1, 0), reparte(uno ? 6 : 1, .66, .9, .026, 23, parte, gajo), [k(.4, .03, .003), k(1, .13, .008), k(1.4, .46, .04)], dura, vida, ...CHISPA, { claro: true });
    },
  },
  ponzona: {
    modo: 20, tonos: VENENO, losa: k(.62, .92, .52), brillo: k(.030, .110, .004), marco: MARCO,
    alza: 'return (.004-.040*smoothstep(.46,.28,r)+.050*bruma(vec3(p*2.8+vec2(0.,t*.10),t*.22))+.07*exp(-pow((r-.74)/.18,2.))*bruma(vec3(p*3.6,t*.25+4.))*frente(p))*(1.-.4*mengua)*(1.+.4*late);',
    pinta: /* glsl */ `vec2 u=v*1.9+.55*vec2(bruma(vec3(v*2.2,t*.10)),bruma(vec3(v*2.2+7.,t*.10+3.))); float n=capas(vec3(u+vec2(.05*t,-.04*t),t*.08)), l=luz(N)*.55+(n-.5)*1.7+.13, ve2=abs(fract(n*9.)-.5); c=l>.86?claro:l>.60?mix(vivo,claro,.35):l>.36?vivo:mix(hondo,vivo,.35); if(ve2<.075) c=l>.52?hondo:vivo*1.5;
      // Espuma en la orilla y burbujas chicas que se abren.
      float es=smoothstep(.70,.95,h)*.40+n*.80; if(es>.66) c=mix(hondo,vivo,.45); if(es>.645&&es<.66) c=claro; if(es>.66){ vec2 g0=v*9., i0=floor(g0), f0=fract(g0)-.5; vec3 z0=dado3(vec3(i0,6.)); float R0=.16+.26*z0.x, d0=length(f0-(z0.yz-.5)*(1.-2.*R0)); if(d0<R0) c=d0>R0-.09?tinta:d0>R0-.18?claro:length(f0-(z0.yz-.5)*(1.-2.*R0)+vec2(R0*.35))<R0*.25?vec3(1.0,1.2,.5):mix(hondo,vivo,.75); }
      vec2 i=floor(v*4.6), f=fract(v*4.6)-.5; vec3 z=dado3(vec3(i,2.)); float e=fract(t*.34+z.x), d=length(f-(z.yz-.5)*.5), R=.34*e; if(z.y>.30&&d<R) c=d>R-.05?tinta:d>R-.12?claro:length(f-(z.yz-.5)*.5-vec2(-.35,-.35)*R)<R*.22?vec3(1.0,1.2,.5):vivo;`,
    cuerpos(c, pie, dura, vida, parte, gajo) {
      const uno = solo(gajo); cuerpos(c, pie, new T.IcosahedronGeometry(1, 4), [...reparte(7, .68, 1.25, .150, 2, parte, gajo), ...reparte(uno ? 8 : 2, .60, .70, .075, 12, parte, gajo)], VENENO, dura, vida, ...BURBUJA); cuerpos(c, pie, new T.IcosahedronGeometry(1, 2), reparte(uno ? 14 : 3, .66, .36, .030, 27, parte, gajo), VENENO, dura, vida, ...SALPICA);
      cuerpos(c, pie, CUPULA, [...reparte(uno ? 6 : 2, .74, .24, .22, 9, parte, gajo), ...reparte(uno ? 11 : 3, .83, .075, .085, 19, parte, gajo)], VENENO, dura, vida, POMPA[0], POMPA[1].replace('vec3(.86,.62,.38)', 'vec3(.92,1.15,.42)'), { lado: T.DoubleSide }); cuerpos(c, pie, TUBO, reparte(4, .70, 1.25, .056, 4, parte, gajo).slice(0, uno ? 4 : 1), VAHO_VERDE, dura, vida, ...HEBRA);
    },
  },
};
