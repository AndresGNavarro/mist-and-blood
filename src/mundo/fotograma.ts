import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const fragmentShader = `
  uniform sampler2D tDiffuse;
  uniform vec3 acento;
  uniform vec2 origen,blancos[3];
  uniform float cantidad,t,tiempo,aspecto,sol,agua,pausa,prepara,pico,eco,movimiento;
  varying vec2 vUv;
  float azar(float x){return fract(sin(x*12.773+1.7)*4314.138);}
  vec2 delta(vec2 uv,vec2 centro){return (uv-centro)*vec2(aspecto,1.);}
  float raya(float d,float w){return 1.-smoothstep(w,w+max(.001,fwidth(d)),abs(d));}
  float velocidad(vec2 p,float num,float semilla){
    float r=length(p);
    float a=(atan(p.y,p.x)/6.2831853+.5)*num;
    float i=floor(a);
    float ruido=azar(i+semilla*11.);
    float borde=.19+.45*ruido;
    float k=clamp((r-borde)*4.,0.,1.);
    float ancho=.009+.29*k*azar(i+7.9);
    float aa=min(.062,fwidth(a)*.47);
    return smoothstep(.0,.09,r-borde)*(1.-smoothstep(ancho,ancho+aa,abs(fract(a)-.5)));
  }
  float corte(vec2 p,float pendiente,float largo,float grosor){
    vec2 q=mat2(1.,-pendiente,pendiente,1.)*p;
    float x=abs(q.x)/largo;
    return (1.-smoothstep(.88,1.,x))*raya(q.y,max(0.,1.-x)*grosor);
  }
  float erupcion(vec2 p,float semilla){
    float a=atan(p.y,p.x)*4.77465;
    float filo=pow(1.-abs(fract(a)-.5)*2.,2.);
    float largo=.044+filo*(.036+.17*azar(floor(a)+semilla));
    return 1.-smoothstep(largo,largo+.004,length(p));
  }
  void main(){
    vec2 uv=vUv,p=delta(uv,origen);
    vec3 rojo=acento;
    vec3 blanco=vec3(1.,.952,.81), tinta=vec3(.032,.018,.041);
    float borde=length((uv-.5)*vec2(1.13,1.));
    float grano=azar(floor(uv.x*1700.)+floor(uv.y*990.)*19.2)-.5;
    float tick=floor(t*19.);
    if(pausa>.5){
      // Siluetas de los modelos actuales sobre un único fotograma de tinta.
      float papel=texture2D(tDiffuse,uv).r;
      float linea=velocidad(p,127.,17.);
      float seco=velocidad(p,207.,13.);
      float trama=step(.65,sin(uv.x*900.+uv.y*630.));
      vec3 c=mix(rojo,tinta,.27+.22*trama*smoothstep(.18,.7,borde));
      c=mix(c,tinta,linea);
      c=mix(c,blanco,seco*.85);
      for(int i=0;i<3;i++){
        if(float(i)>=cantidad)continue;
        vec2 q=delta(uv,blancos[i]);
        float r=length(q);
        float halo=erupcion(q,float(i)*43.);
        c=mix(c,blanco,halo);
        c=mix(c,tinta,corte(q,.48,.38,.046));
        c=mix(c,blanco,corte(q-vec2(0.,.009),.48,.49,.022));
        c=mix(c,blanco,corte(q,-1.35,.39,.012));
        c=mix(c,tinta,raya(r-.118,.002)*.86);
      }
      c=mix(tinta,c,smoothstep(.08,.86,papel));
      for(int i=0;i<3;i++){
        if(float(i)>=cantidad)continue;
        vec2 q=delta(uv,blancos[i]);
        c=mix(c,blanco,corte(q,.48,.41,.004));
      }
      gl_FragColor=vec4(c+grano*.065,1.);return;
    }
    vec2 muestra=uv;
    if(sol>.5&&eco>.0){
      for(int i=0;i<3;i++){
        if(float(i)>=cantidad)continue;
        vec2 q=delta(uv,blancos[i]);
        float r=length(q), anillo=r-(.016+tiempo*.39);
        muestra+=eco*.021*exp(-abs(anillo)*62.)*q/(.001+r);
      }
    }
    vec3 c=texture2D(tDiffuse,muestra).rgb;
    if(movimiento>.01){
      vec2 v=(uv-origen)*smoothstep(.14,.58,length(p))*.11*movimiento;
      vec3 arrastre=vec3(0.);
      for(int i=1;i<7;i++)arrastre+=texture2D(tDiffuse,uv-v*float(i)/6.).rgb;
      c=mix(c,arrastre/6.,.54*movimiento);
    }
    if(sol<.5){
      float carga=prepara*.77+pico*.88+eco*.36;
      float pluma=velocidad(p,103.,tick);
      float fina=velocidad(p,162.,tick+11.);
      c=mix(c,(c-.24)*1.23+.2,carga);
      c=mix(c,tinta,clamp(carga*pluma,0.,1.));
      c=mix(c,blanco,clamp(carga*fina*.88,0.,1.));
      for(int i=0;i<3;i++){
        if(float(i)>=cantidad)continue;
        vec2 q=delta(uv,blancos[i]);
        float diagonal=corte(q,.48,.46,.005)+corte(q,-1.35,.26,.003);
        float marca=exp(-length(q)*34.)*prepara;
        c+=rojo*(diagonal*prepara+marca*.91)*smoothstep(-.32,-.16,tiempo);
        c+=blanco*(diagonal*pico+.55*pico*erupcion(q,float(i)*12.));
      }
    }else{
      vec3 oro=mix(vec3(1.,.55,.19),vec3(.21,.88,1.),agua);
      c*=mix(vec3(1.),vec3(.81,.89,1.04),prepara);
      c+=vec3(.009,.011,.034)*prepara;
      for(int i=0;i<3;i++){
        if(float(i)>=cantidad)continue;
        vec2 q=delta(uv,blancos[i]);
        float r=length(q);
        float luz=exp(-abs(q.y)*450.-abs(q.x)*5.)+.28*exp(-abs(q.y)*79.-abs(q.x)*4.);
        float nucleo=exp(-r*38.)*1.42;
        float ondas=raya(r-(.016+tiempo*.39),.001)*.32*eco;
        c+=oro*((luz+nucleo)*pico+ondas+.083*eco*exp(-r*7.));
      }
      c+=oro*exp(-abs(p.y)*275.-abs(p.x)*4.)*prepara*.46;
      c+=.025*grano*(prepara+eco);
    }
    c*=1.-smoothstep(.32,.8,borde)*(.3+.32*prepara)*(1.-smoothstep(.93,1.7,tiempo));
    gl_FragColor=vec4(c,1.);
  }`;

export function crearFotograma() {
  const u = {
    acento: { value: new T.Vector3(0.94, 0.096, 0.038) },
    tDiffuse: { value: null },
    origen: { value: new T.Vector2() },
    cantidad: { value: 1 },
    blancos: { value: [new T.Vector2(), new T.Vector2(), new T.Vector2()] },
    t: { value: 0 },
    tiempo: { value: 0 },
    aspecto: { value: 1 },
    sol: { value: 0 },
    agua: { value: 0 },
    pausa: { value: 0 },
    prepara: { value: 0 },
    pico: { value: 0 },
    eco: { value: 0 },
    movimiento: { value: 0 },
  };
  const paso = new ShaderPass(
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const silueta = new T.MeshBasicMaterial({ color: 0x010103 }),
    papel = new T.Color(0xfff8ee);
  paso.enabled = false;

  function proyectar(camara: T.PerspectiveCamera, v: T.Vector3, salida: T.Vector2) {
    const a = v.clone().project(camara);
    salida.set(a.x * 0.5 + 0.5, a.y * 0.5 + 0.5);
  }
  function imprimir(escena: T.Scene, ocultar: T.Object3D[], dibujar: () => void) {
    if (!u.pausa.value) return dibujar();
    const fondo = escena.background,
      original = escena.overrideMaterial,
      visibles = ocultar.map((o) => o.visible);

    escena.overrideMaterial = silueta;
    escena.background = papel;
    ocultar.forEach((o) => (o.visible = false));
    try {
      dibujar();
    } finally {
      escena.background = fondo;
      escena.overrideMaterial = original;
      ocultar.forEach((o, i) => (o.visible = visibles[i]));
    }
  }
  return { paso, u, proyectar, imprimir };
}
