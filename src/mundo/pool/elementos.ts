import type { Terreno } from '../../reglas/losetas.ts';

/** Cómo se ve cada elemento y cada compuesto en su casilla: tres colores, el dibujo del suelo y la figura que se levanta. */

export type Figura = keyof typeof FIGURAS;
export type Aspecto = { tinte: [hondo: string, vivo: string, papel: string]; motivo: string; figura?: Figura; /** cuántas, radio, alto, ancho y semilla */ ronda?: [number, number, number, number, number]; luz?: number };

// Cada figura se dibuja en un recorte: `v.x` va de -1 a 1, `v.y` de 0 a 1 y `vS` es su número. Dejan la silueta en `d`, la sombra en `tono` y `linea`, y un color liso en `k`.
export const FIGURAS = {
  llama: `float s=vS*2.7; d=max(lengua(v,.42,.96,s),max(lengua(v+vec2(.42,0.),.25,.60,s+2.),lengua(v-vec2(.44,0.),.24,.52,s+4.)));
    tono=d*2.7-v.y*.34+.10; linea=v.x*9.+v.y*5.+sin(v.y*7.-t*6.)*.8;`,
  // Tres cantos rodados: uno grande y dos chicos por delante. La orilla es redonda; la luz les cae de la izquierda y arriba.
  pena: `float lado=mod(vS,2.)>.5?-1.:1., delante=9.; tono=.5; for(int i=0;i<3;i++){ vec2 o=i<1?vec2(-.06,0.):i<2?vec2(.52,0.):vec2(-.56,0.), m=i<1?vec2(.50,.90-.10*fract(vS*.37)):i<2?vec2(.38,.50):vec2(.32,.34); vec2 q=(v-vec2(o.x*lado,0.))/m; q.x-=.16*lado*q.y; vec2 w=pow(abs(q)+.0001,vec2(2.5)); float e=(1.-pow(w.x+w.y,.4))*m.x;
      if(e<-.02) continue; if(d>.0&&i>0) delante=min(delante,abs(e)); if(e>0.){ delante=i>0?e:9.; d=max(e,.0); tono=.50-.36*q.x+.40*(q.y-.45)-.16*pow(abs(q.x),3.); float veta=abs(q.y-.62-.16*q.x+.05*sin(q.x*6.+vS*2.)); if(i<1&&veta<.022&&q.x>-.35) tono=.0; linea=v.y*12.+q.x*q.x*4.; } else if(d<0.) d=e; }
    if(delante<.030&&d>.0) k=tinta;`,
  // Un salpicón: loma, tres lenguas y la gota que se les desprende.
  colada: `float pulso=.5+.5*sin(t*5.+vS*2.1), loma=.36*sqrt(max(0.,1.-v.x*v.x*1.25))-v.y; d=loma;
    for(int i=0;i<3;i++){ float f=float(i)-1., h=(.62-.20*abs(f))*(.72+.28*sin(t*5.+vS*2.1+f*1.7)), y=v.y/h, x=v.x-f*(.26+.30*y*y)-.07*sin(y*4.+vS+f*2.)*y; d=max(d,y<1.?.25*pow(1.-y,.75)-abs(x):-1.);
      float cae=fract(t*.9+vS*.37+f*.31); vec2 o=vec2(f*(.52+.2*cae),h+.10+.42*cae-.55*cae*cae); d=max(d,.12*(1.-cae*.5)-length((v-o)*vec2(1.,2.1))); }
    tono=.18+d*3.2+.20*step(.0,.045-abs(length(v-vec2(-.35,.12))-.10)); linea=v.y*13.+v.x*4.;`,
  // Nube de cinco bultos con base recta. Cada bulto lleva su espiral.
  nube: `float m=-1., bajo=0.; vec2 cen=vec2(0.); for(int i=0;i<5;i++){ float f=float(i), a=dado(vec3(f,vS,1.)), r=.25+.13*a; vec2 q=vec2(-.60+f*.30,.15+.36*sin(3.1416*(f+.5+.5*(vS-floor(vS*.5)*2.)-.25)/5.)); float k=r-length((v-q)*vec2(1.,1.15)); if(k>m){ m=k; cen=q; bajo=r; } }
    d=min(max(m,min(.66-abs(v.x),.24-v.y)),v.y*1.3);
    vec2 w=v-cen; float g=length(w*vec2(1.,1.15)), a=atan(w.y,w.x), vira=abs(fract(g*6.2-a/TAU-.2*t)-.5); rizo=(1.-filo(.115,vira))*(1.-filo(bajo*.74,g))*step(.0,m);
    tono=.80-.45*smoothstep(.15,.03,v.y); linea=v.y*13.;`,
  // Una ola que rompe, con la espuma en la cresta.
  ola: `vec2 p=v; p.x*=mod(vS,2.)>.5?-1.:1.; p.x-=.05*sin(t*3.+vS*2.); float cu=length(p-vec2(.34,.50)), cuerpo=min(.66-length((p-vec2(-.06,.26))*vec2(1.,.92)),cu-.31), falda=min(.24-p.y-.10*abs(p.x),(.92-abs(p.x))*.6); d=max(cuerpo,falda);
    float f=fract(cu*4.6-t*.9); k=cu>.80?hondo:f<.36?papel:vivo; if(cu<.80) k=mix(tinta,k,filo(.05,min(abs(f-.36),min(f,1.-f))));
    float es=-1.; for(int i=0;i<4;i++){ float h=1.75-float(i)*.52, R=.125-.018*float(i); es=max(es,R-length(p-vec2(.34,.50)-vec2(cos(h),sin(h))*(.36-.02*float(i)))); } if(es>0.){ k=mix(tinta,papel,filo(.022,es)); } d=max(d,es);`,
  // Una ráfaga: dos cintas que se enroscan en la punta.
  voluta: `vec2 q=v*vec2(.52,.92); q.x*=mod(vS,2.)>.5?-1.:1.; q.x-=.03*sin(t*4.+vS*2.);
    for(int i=0;i<2;i++){ float f=float(i), R=.19-.05*f, sale=-.50+.14*f, al=.40-.10*f+.018*sin(q.x*11.+t*5.+f*2.); vec2 w=q-vec2(.20-.10*f,.40+R-f*(.10+2.*R)); if(i>0) w.y=-w.y; float g=length(w), th=atan(w.x,-w.y); if(th<0.) th+=TAU;
      for(int j=0;j<2;j++){ float z=(th+float(j)*TAU)/TAU, n=z<1.45?.050*(1.-.35*z)-abs(g-R*(1.-.44*z)):-1.; if(n>d){ d=n; k=g>R*(1.-.44*z)-.008?papel:vivo; } }
      float tira=q.x<.20-.10*f&&q.x>sale?.050*smoothstep(sale,sale+.34,q.x)-abs(q.y-al):-1.; if(tira>d){ d=tira; k=(q.y-al)*(1.-2.*f)<.008?papel:vivo; } }
    d*=2.1;`,
  // Destello de cuatro puntas que parpadea.
  destello: `float s=.74+.26*sin(t*5.+vS*2.4); vec2 p=(v-vec2(0.,.52))/s; d=(1.-pow(abs(p.x)/.62,.62)-pow(abs(p.y)/.48,.62))*.20; vec2 q=v-vec2(mod(vS,2.)>.5?.52:-.52,.24+.06*sin(t*3.+vS)); d=max(d,(1.-pow(abs(q.x)/.24,.62)-pow(abs(q.y)/.18,.62))*.12); float g=max(abs(p.x)*1.1,abs(p.y)); k=d>.085?papel:vivo; if(d<.05) k=hondo;`,
  // Jirones negros que se alzan y se curvan.
  jiron: `for(int i=0;i<3;i++){ float f=float(i)-1., h=.94-.30*abs(f), y=v.y/h, x=v.x-f*.44-.20*sin(y*3.6-t*2.4+vS*1.9+f)*y; d=max(d,y<1.?.27*pow(1.-y,.62)*(1.+.35*sin(y*9.+vS+f*2.-t*2.))-abs(x):-1.); } k=d<.055?papel:d<.10?vivo:tinta;`,
  // Bocanadas que suben una tras otra y se enroscan.
  vaho: `float m=-1., bajo=1.; vec2 cen=vec2(0.); for(int i=0;i<5;i++){ float f=fract((float(i)+t*.55)/5.+fract(vS*.39)*.2), lado=mod(float(i),2.)>.5?1.:-1.; float r=.10+.30*sin(3.1416*pow(f,.55))*(1.-.35*f); vec2 q=vec2(lado*(.12+.24*f),.08+.80*f); float n=r-length((v-q)*vec2(1.,1.35)); if(n>m){ m=n; cen=q; bajo=r; } }
    d=max(m,min(.55-abs(v.x)-v.y*1.5,.22-v.y)); vec2 w=v-cen; float g=length(w*vec2(1.,1.35)), a=atan(w.y,w.x); rizo=(1.-filo(.10,abs(fract(g*4.6-a/TAU)-.5)))*(1.-filo(bajo*.66,g))*step(0.,m); k=w.y<-bajo*.30?vivo:papel;`,
  // Pompas de barro que se hinchan y revientan.
  pompa: `float f=fract(t*.55+vS*.37), r=.52*pow(min(1.,f*1.35),.6), roto=step(.86,f); vec2 p=v; float borde=min(.20-p.y+.05*sin(p.x*9.+vS),(.96-abs(p.x))*.5), bola=r-length((p-vec2(0.,.10))*vec2(1.,.92)); if(roto>.5) bola=min(bola,.30+.16*abs(sin(p.x*13.))-p.y); d=max(borde,bola);
    tono=.34+.0*d; k=vivo; if(bola>0.&&bola>borde){ float luz=length((p-vec2(-.16,.34)*r*1.7)*vec2(1.,1.2)); k=luz<r*.24?papel:p.x>.42*r?hondo:vivo; } else k=hondo;`,
  // Agujas de hielo con una cara clara y otra en sombra.
  carambano: `for(int i=0;i<3;i++){ float f=float(i)-1., h=f==0.?.98:.58+.10*sin(vS*3.+f), y=v.y/h, x=v.x-f*.46-(f*.22+.10*sin(vS*2.3))*y, an=(f==0.?.27:.19)*(1.-pow(y,1.5))*(1.-.22*step(y,.12)), n=y<1.?an-abs(x):-1.; if(n>d){ d=n; k=x>an*.18?vivo:papel; if(x>an*.18&&y<.34) k=hondo; k=mix(tinta,k,filo(.016,abs(x-an*.18))); } }`,
  // Polvareda baja, de bultos lisos.
  polvo: `float m=-1.; vec2 cen=vec2(0.); for(int i=0;i<4;i++){ float f=float(i); vec2 q=vec2(-.54+.36*f,.20+.16*sin(f*2.3+vS)+.05*sin(t*6.+f*2.+vS)); float n=.30+.07*sin(f*3.+vS*2.)-length((v-q)*vec2(1.,.85)); if(n>m){ m=n; cen=q; } } d=min(m,v.y*1.4+.02); k=v.y<cen.y-.10?vivo:papel;`,
  // Un chorro que se abre en dos y gotea.
  surtidor: `float al=.90+.05*sin(t*6.+vS), an=.10+.05*sin(v.y*9.-t*9.); d=v.y<al?an-abs(v.x):-1.; float x=abs(v.x), arco=al-.98*(x-.30)*(x-.30)*3.3-.02, g=(.115-.05*x)-abs(v.y-arco+.10); if(x<.80&&v.y>.10) d=max(d,g*.9); for(int i=0;i<2;i++){ float f=fract(t*.9+vS*.3+float(i)*.5); d=max(d,.085-length((vec2(x,v.y)-vec2(.66+.14*f,.62-.60*f*f))*vec2(1.2,.8))); } d=max(d,min(.13-v.y,(.80-x)*.4)); k=d>.055?papel:vivo; if(v.y<.10) k=hondo;`,
  // Prismas tallados con la punta cortada.
  prisma: `for(int i=0;i<3;i++){ float f=float(i)-1., h=f==0.?.97:.60-.08*f, x=v.x-f*.50-f*.20*v.y, an=f==0.?.27:.20, techo=h-abs(x+an*.2)*.95, n=min(an-abs(x),(techo-v.y)*.8); if(n>d){ d=n; float cara=x<-an*.30?0.:x<an*.38?1.:2., hombro=h-.30-abs(x)*.2; k=cara<.5?vivo:cara<1.5?papel:hondo; if(v.y>hombro) k=cara<1.5?papel:vivo; k=mix(tinta,k,filo(.013,min(abs(x+an*.30),abs(x-an*.38)))); k=mix(tinta,k,filo(.013,abs(v.y-hombro))); } } float br=abs(fract((v.x+v.y)*.55-t*.35+vS*.3)-.5); if(d>.03&&br<.05) k=papel;`,
  // Una campana que suena, con sus ondas.
  campana: `vec2 q=v*vec2(.50,.90); float gira=.26*sin(t*6.+vS*2.); vec2 p=q-vec2(0.,.76); p=vec2(p.x*cos(gira)-p.y*sin(gira),p.x*sin(gira)+p.y*cos(gira)); float u=-p.y/.50, an=u<.86?.085+.10*sqrt(max(0.,u))+.055*pow(max(0.,u),4.):.245;
    d=u>0.&&u<1.?min(an-abs(p.x),min(u,1.-u)*.5):-1.; k=p.x>an*.42?hondo:p.x<-an*.30?papel:vivo; k=mix(tinta,k,filo(.012,min(abs(u-.84)*.5,abs(u-.22)*.5))); float asa=.026-abs(length(p-vec2(0.,.035))-.045); if(asa>d&&d<0.){ d=asa; k=vivo; }
    float bad=.055-length(p-vec2(.05*sin(t*6.+vS*2.+1.),-.545)); if(bad>0.&&d<0.){ d=bad; k=hondo; }
    vec2 w=q-vec2(0.,.48); float r=length(w), lado=abs(atan(w.y,abs(w.x))); for(int i=0;i<2;i++){ float n=min(.026-abs(r-.33-.10*float(i)),(.52-lado)*r); if(n>0.&&fract(t*.9+vS*.27)>.25*float(i)+.15){ d=n; k=papel; } } d*=1.9;`,
  // La misma campana, rajada, sin badajo y vendada. No se mueve: es silencio.
  mordaza: `vec2 q=v*vec2(.50,.90); float gira=(mod(vS,2.)-.5)*.34; vec2 p=q-vec2(0.,.76); p=vec2(p.x*cos(gira)-p.y*sin(gira),p.x*sin(gira)+p.y*cos(gira)); float u=-p.y/.50, an=u<.86?.085+.10*sqrt(max(0.,u))+.055*pow(max(0.,u),4.):.245;
    d=u>0.&&u<1.?min(an-abs(p.x),min(u,1.-u)*.5):-1.; k=p.x>an*.42?hondo:p.x<-an*.30?papel:vivo; k=mix(tinta,k,filo(.012,min(abs(u-.84)*.5,abs(u-.22)*.5))); float asa=.026-abs(length(p-vec2(0.,.035))-.045); if(asa>d&&d<0.){ d=asa; k=vivo; }
    float raja=abs(p.x-.03-.035*sign(sin(u*22.)))+step(u,.45); if(raja<.012) k=tinta; float ve=.060-abs(p.y+.29+p.x*.42); if(ve>0.&&d>-.02){ d=max(d,min(ve,an+.05-abs(p.x))); k=mix(tinta,papel,filo(.014,ve)); if(abs(fract(p.x*13.)-.5)<.13&&ve>.026) k=hondo; } d*=1.9;`,
  // Carbones apagados que esconden una chispa.
  ascua: `float x=v.x+.06*sin(v.y*8.+vS*2.), an=.74*sqrt(max(0.,1.-pow(v.y/.62,2.))); d=v.y<.62?min(an-abs(x),(.60-.22*abs(x)-v.y)):-1.; vec2 j=placas(vec3(v*2.3+vS*3.1,vS)); float late=.5+.5*sin(t*3.+vS*2.1); k=j.y>.55?vivo:hondo; k=mix(tinta,k,filo(.05,j.x)); k+=papel*.3*exp(-10.*j.x); if(j.x<.068+.062*late&&length(v-vec2(0.,.24))<.47+.13*late) k=papel*(.88+.75*late); float f=fract(t*.8+vS*.33), ch=.075*(1.-f)-length(v-vec2(.32*sin(f*5.+vS*2.),.56+.42*f)); if(ch>0.){ d=ch+.02; k=papel; }`,
  // Burbujas que suben de un charco y dejan su vaho.
  burbuja: `d=min(.13-v.y+.03*sin(v.x*8.+t*3.),(.86-abs(v.x))*.5); k=hondo; for(int i=0;i<4;i++){ float h=dado(vec3(float(i),vS,4.)), f=fract(t*(.34+.16*h)+h*3.+float(i)*.2), R=(.15+.17*h)*min(1.,f*5.+.3); vec2 q=vec2(-.54+.36*float(i)+.09*sin(f*8.+h*6.),.12+.74*f); float n=R-length((v-q)*vec2(1.,1.95)); if(f>.90) n=min(n,length((v-q)*vec2(1.,1.95))-R*.55); if(n>0.&&n>d){ d=n; vec2 w=(v-q)*vec2(1.,1.95)/R; k=length(w-vec2(-.34,.36))<.30?papel:w.y<-.42?hondo:vivo; } }`,
  // La luna tapa al sol: queda un filo de luz, un resplandor sin rayos y el último destello.
  corona: `vec2 p=vec2(v.x,v.y*2.-1.)*1.02-vec2(0.,.04*sin(t*2.)); float r=length(p), a=atan(p.y,p.x); d=.74+.085*sin(a*2.-.9)+.045*sin(a*3.+t*1.7)+.022*sin(a*7.-t*2.6)-r; k=vivo; if(d>.085) k=hondo;
    float sol=.63-r, luna=.565-length(p-vec2(-.045,-.040)); if(sol>-.022) k=tinta; if(sol>0.) k=papel; if(luna>-.018) k=tinta;
    vec2 q=abs(p-vec2(.43,.43))/(.34+.05*sin(t*7.)); float br=1.-pow(q.x,.55)-pow(q.y,.55); if(br>-.10){ d=max(d,(br+.10)*.3); k=br>0.?papel:tinta; }`,
};

// Cada motivo pinta `c` a partir de la posición `v`, el radio `r`, el ángulo `a` y la distancia al borde del hexágono `h`.
const ESCAMAS = (escala: string, corre: string) => `vec2 q=v*${escala}; q.y+=t*${corre}; float m=9.; vec2 cc=vec2(0.); for(int i=2;i>=-1;i--){ float f=floor(q.y*2.)+float(i); vec2 o=vec2((floor(q.x-mod(f,2.)*.5+.5)+mod(f,2.)*.5),f*.5); float k=length(q-o); if(k<.56){ m=k; cc=o; } } float an=m/.56;`;
const CORONAS = (giro: string, orden: string, bajo: string, n = 4) => `float g=r, orden=0.; for(int i=0;i<${n};i++){ float f=float(i), n=6.+f*2., q=.88-f*.23, giro=${giro}, pico=abs(fract(giro/TAU*n)-.5)*2., b=q-.17*pow(pico,.65)-.03*sin(giro*n+t*5.); if(r<b){ orden=f+1.; g=b-r; } }
  c=orden<.5?${bajo}:${orden}; c=mix(tinta,c,smoothstep(.018,.03,orden<.5?1.:g)); if(orden<1.5) c=mix(tinta,c,trama(a*13.+r*6.,.34));`;

export const ASPECTOS: Record<Terreno, Aspecto> = {
  fuego: { tinte: ['#8d0f0b', '#ee5a12', '#ffd27a'], luz: 7, figura: 'llama', ronda: [6, .70, 1.05, .40, 4], motivo: CORONAS('a+(mod(f,2.)*2.-1.)*t*.22', 'orden<1.5?vivo:orden<2.5?papel:orden<3.5?vivo:hondo', 'hondo') },
  agua: { tinte: ['#0b3174', '#2f86de', '#def4fc'], figura: 'ola', ronda: [6, .70, .84, .46, 5],
    motivo: `float y=v.y*3.1+.26*sin(v.x*3.6+t*1.5)+.10*sin(v.x*8.-t*1.1), i=floor(y), f=y-i; c=mod(i,2.)>.5?vivo:hondo; c=mix(papel,c,filo(.24,f)); c=mix(tinta,c,filo(.035,abs(f-.24))); c=mix(tinta,c,filo(.04,min(f,1.-f)));` },
  tierra: { tinte: ['#26180f', '#7a5230', '#c9a873'], luz: 3, figura: 'pena', ronda: [6, .70, .60, .40, 5],
    motivo: `vec2 j=placas(vec3(v*2.4,2.)); float n=hexa(v)*5.; float tono=.25+.75*j.y; c=graba(tono,dot(v,vec2(cos(j.y*6.),sin(j.y*6.)))*11.); c=mix(tinta,c,filo(.05,j.x)); float marco=abs(fract(n)-.5); if(n>4.) c=mix(papel,vivo,step(.25,marco));` },
  aire: { tinte: ['#4f8f86', '#bfe8d8', '#ffffff'], figura: 'voluta', ronda: [6, .68, .98, .55, 8],
    motivo: `float m=9., n=9.; vec2 w=v; for(int i=0;i<4;i++){ float b=float(i)*TAU/3.+.5; vec2 o=i<3?.60*vec2(cos(b),sin(b)):vec2(0.); float k=length(v-o); if(k<m){ n=m; m=k; w=v-o; } else n=min(n,k); } float k=fract(m*3.6-atan(w.y,w.x)/TAU-t*.4); c=k<.5?papel:vivo; c=mix(hondo,c,filo(.07,min(abs(k-.5),min(k,1.-k)))); c=mix(hondo,c,filo(.05,n-m));` },
  luz: { tinte: ['#d79a12', '#ffe25e', '#fffef2'], luz: 6, figura: 'destello', ronda: [6, .70, 1.02, .40, 3],
    motivo: `float q=a/TAU*10.+t*.10, f=fract(q); c=f<.5?papel:vivo; c=mix(hondo,c,filo(.012,min(abs(f-.5),min(f,1.-f))*TAU/10.*r)); vec2 p=abs(v)/(.62+.04*sin(t*4.)); float s=1.-pow(p.x,.6)-pow(p.y,.6); if(s>-.10) c=s>0.?papel:hondo;` },
  oscuridad: { tinte: ['#120b26', '#33226b', '#9d89e6'], figura: 'jiron', ronda: [6, .70, 1.02, .42, 2],
    motivo: `float b=fract(r*2.6+.10*sin(a*5.+t)); c=mix(hondo,tinta,filo(.5,b)); float luna=min(.43-r,length(v-vec2(.17,-.10))-.33); if(luna>0.) c=mix(papel,vivo,filo(.07,luna)); for(int i=0;i<5;i++){ float g=float(i)*TAU/5.+.35; vec2 p=abs(v-.68*vec2(cos(g),sin(g)))/(.13+.03*sin(t*4.+float(i)*2.)); if(pow(p.x,.6)+pow(p.y,.6)<1.) c=papel; }` },
  vapor: { tinte: ['#4c6486', '#a6bad2', '#f4f8ff'], figura: 'vaho', ronda: [6, .68, 1.16, .46, 6],
    motivo: `${ESCAMAS('1.7', '-.16')} vec2 w=q-cc; c=mix(papel,vivo,filo(.66,an)); c=mix(hondo,c,filo(.09,abs(fract(an*1.9-atan(w.y,w.x)/TAU)-.5)+step(.62,an))); c=mix(c,hondo,filo(.90,an));` },
  lodo: { tinte: ['#2a130a', '#5d3219', '#c08a5c'], figura: 'pompa', ronda: [5, .66, .92, .50, 7],
    motivo: `float n=bruma(vec3(v*1.7,t*.12))*3.4+r*.5, i=mod(floor(n),3.), f=fract(n); c=i<.5?hondo:i<1.5?vivo:hondo; if(i>1.5) c=mix(vivo,papel,step(.42,f)*step(f,.62)); c=mix(tinta,c,filo(.06,min(f,1.-f)));` },
  incendio: { tinte: ['#c22a08', '#ff9320', '#fff3a8'], luz: 9, figura: 'llama', ronda: [7, .74, 1.24, .42, 12], motivo: CORONAS('a+r*2.4-t*1.1', 'orden<1.5?hondo:orden<2.5?papel:vivo', 'vivo', 3) },
  lava: { tinte: ['#5b0610', '#e02a0c', '#ffab2e'], luz: 7, figura: 'colada', ronda: [5, .68, .86, .34, 7],
    motivo: `${ESCAMAS('2.5', '.28')} float s=dado(vec3(cc,3.)); vec3 c1=papel, c2=vivo, c3=hondo; if(s>.30){ c1=vivo; c2=hondo; c3=vivo; } c=mix(c3,tinta,filo(.24,an)); c=mix(c,c2,filo(.29,an)); c=mix(c,tinta,filo(.55,an)); c=mix(c,c1,filo(.60,an)); c=mix(c,tinta,filo(.89,an));` },
  escarcha: { tinte: ['#2468ad', '#8fd2f4', '#f8feff'], figura: 'carambano', ronda: [6, .72, .90, .36, 9],
    motivo: `float g=mod(a+TAU/12.,TAU/6.)-TAU/12.; vec2 p=r*vec2(cos(g),abs(sin(g))); float n=fract(hexa(v)*2.6); c=mix(vivo,hondo,filo(.5,n)); float d=min(.060-p.y,(.84-p.x)*.8); for(int i=0;i<2;i++){ float b=.26+.27*float(i); vec2 w=p-vec2(b,0.); float s=dot(w,vec2(.5,.866)); d=max(d,min(.045-abs(dot(w,vec2(.866,-.5))),min(s+.05,.25-.05*float(i)-s))); } c=mix(c,tinta,filo(-.030,d)); c=mix(c,papel,filo(0.,d));` },
  remolino: { tinte: ['#7a4c20', '#d9a75c', '#fbecc6'], figura: 'polvo', ronda: [5, .66, .34, .36, 5],
    motivo: `float k=fract(a/TAU*2.+log(r+.06)*1.15+t*.7); c=k<.34?papel:k<.72?vivo:hondo; c=mix(tinta,c,filo(.045,min(min(abs(k-.34),abs(k-.72)),min(k,1.-k)))); c=mix(tinta,c,filo(.11,r));` },
  fulgor: { tinte: ['#d2480e', '#ffb833', '#fff6cc'], luz: 8, ronda: [1, .50, 2.75, 0, 0],
    motivo: `float f=fract(a/TAU*16.+t*.12); c=f<.5?vivo:hondo; c=mix(tinta,c,filo(.010,min(abs(f-.5),min(f,1.-f))*TAU/16.*r)); if(r<.72) c=papel; if(r<.66) c=vivo; if(r<.50+.012*sin(t*6.)) c=papel; c=mix(tinta,c,filo(.011,min(abs(r-.72),abs(r-.50-.012*sin(t*6.)))));` },
  manantial: { tinte: ['#0a7d78', '#3fd3bd', '#ffeea0'], luz: 3, figura: 'surtidor', ronda: [5, .70, 1.02, .40, 4],
    motivo: `float k=fract((r+.03*sin(a*6.+t*2.)*smoothstep(.35,.7,r))*2.5-t*.5); c=k<.42?vivo:k<.62?papel:hondo; c=mix(tinta,c,filo(.04,min(min(abs(k-.42),abs(k-.62)),min(k,1.-k))));` },
  cristal: { tinte: ['#8d2f82', '#f08fcb', '#fff2fb'], luz: 3, figura: 'prisma', ronda: [6, .70, 1.0, .38, 8],
    motivo: `float n=hexa(v)*2.7, j=floor(n), s=a/TAU*12., i=floor(s), z=dado(vec3(i,j,5.)); c=z<.34?hondo:z<.70?vivo:papel; if(j<.5) c=mod(i,2.)>.5?papel:vivo; float br=abs(fract((v.x+v.y)*.5-t*.22)-.5); if(br<.035) c=papel; c=mix(tinta,c,filo(.05,min(fract(n),1.-fract(n)))); c=mix(tinta,c,filo(.014,min(fract(s),1.-fract(s))*r*.52));` },
  claridad: { tinte: ['#e2814e', '#ffd2a6', '#ffffff'], luz: 5, figura: 'campana', ronda: [5, .70, .96, .53, 7],
    motivo: `float f=abs(fract(a/TAU*3.+.25)-.5)*2., k=fract(r*3.1-t*.6); c=vivo; if(f<.66&&r>.16) c=k<.46?papel:vivo; if(f<.66&&r>.16) c=mix(hondo,c,filo(.06,min(abs(k-.46),min(k,1.-k)))); c=mix(hondo,c,filo(.020,abs(f-.66)*r)); c=mix(papel,c,filo(.16,r)); c=mix(hondo,c,filo(.018,abs(r-.16)));` },
  brasa: { tinte: ['#291722', '#804032', '#ff8728'], luz: 4, figura: 'ascua', ronda: [3, .62, .74, .44, 3],
    motivo: `vec2 j=placas(vec3(v*2.3,2.3)); float calor=.5+.5*sin(3.1*t+j.y*12.+v.x*1.4);
      c=mix(hondo,vivo,.17+.72*j.y); c+=papel*exp(-8.*j.x)*(.48+.51*calor);
      c=mix(c,papel*(.85+.95*calor),1.-smoothstep(.027,.074+.05*calor,j.x));` },
  ponzona: { tinte: ['#18350f', '#62ab1c', '#e3f86c'], figura: 'burbuja', ronda: [6, .66, 1.0, .46, 2],
    motivo: `float n=fract(bruma(vec3(v*1.8,t*.14))*3.4); c=mix(hondo,tinta,filo(.5,n)); vec2 q=v*2.1; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 o=floor(q)+vec2(float(x),float(y)); vec3 z=dado3(vec3(o,7.)); float R=.17+.30*z.z+.03*sin(t*3.+z.x*9.); vec2 w=(q-o-.25-.5*z.xy)/R; float k=1.-length(w); if(k>0.){ c=length(w-vec2(-.34,-.36))<.30?papel:vivo; c=mix(tinta,c,filo(.17,k)); } }` },
  fosa: { tinte: ['#1a1220', '#5a4562', '#b8a0b4'], ronda: [8, .80, .74, 0, 0],
    motivo: `float n=hexa(v)*4.4, k=floor(n), f=n-k, s=fract(a/TAU*(k*3.+3.)+k*.37); c=k<.5?tinta:k<1.5?tinta:k<2.5?hondo:k<3.5?vivo:papel; if(k>1.5){ c=mix(tinta,c,filo(.07,min(f,1.-f))); c=mix(tinta,c,filo(.020,min(s,1.-s)*r*TAU/(k*3.+3.))); } else if(k>.5) c=mix(c,hondo,step(.86,f));` },
  silencio: { tinte: ['#161d31', '#4d5f8e', '#c3d0ea'], figura: 'mordaza', ronda: [5, .70, .92, .51, 7],
    motivo: `float k=fract(r*3.1+.25); c=mix(vivo,hondo,filo(.5,k)); c=mix(tinta,c,filo(.05,min(abs(k-.5),min(k,1.-k)))); float y=abs(v.y); if(y<.25&&abs(v.x)<.80){ c=hondo; c=mix(tinta,c,filo(.035,y)); float s=abs(fract(v.x*3.75+.5)-.5)/3.75; if(abs(v.x)<.70){ c=mix(tinta,c,filo(.062,max(s,y-.15))); c=mix(papel,c,filo(.036,max(s,y-.125))); } } c=mix(tinta,c,filo(.012,max(abs(max(y-.25,abs(v.x)-.80)),0.)));` },
  eclipse: { tinte: ['#1c0a1e', '#8c1f3f', '#ffd24a'], luz: 4, figura: 'corona', ronda: [1, .42, 1.8, .9, 0],
    motivo: `float k=fract(r*3.4-t*.25+.05*sin(a*3.+t)); c=k<.5?hondo:vivo; if(r<.70) c=papel; float luna=.62-length(v-vec2(-.050,.040)); if(luna>0.) c=tinta; c=mix(tinta,c,filo(.016,abs(r-.70))); vec2 p=abs(v-vec2(.46,-.46))/(.24+.03*sin(t*5.)); float s=1.-pow(p.x,.6)-pow(p.y,.6); if(s>-.12) c=s>0.?papel:tinta;` },
};
