import * as THREE from 'three';
import simbolos from '../datos/simbolos.json';
import type { Marca } from '../simbolo.ts';
import type { Efectos } from './efectos.ts';
import { mezcla, suave } from './ruido.ts';

type Forma = 'tir' | 'oma' | 'vanu';
const TAU = Math.PI * 2;
const tintas = new Map<Forma | Marca, THREE.CanvasTexture>();

// Alfabeto de trazos cortos para la cenefa. Se graba una vez, no se redibuja por cuadro.
const runas = [
  'M-7 13L0-14L7 13M-7 4L7 4', 'M-6-12Q13-7 0 0Q-12 6 6 12M0-13V13',
  'M0-14V14M-8-4L0 4L8-4', 'M-8-10Q-9 11 6 7L0 14M5-13L5 1',
  'M-7 12L6-12V10M-8-6L7 4', 'M0-13L8-2L0 7L-8-2ZM0 7V14',
  'M-7-10L0-2L7-10M-7 10L0 2L7 10', 'M-8 5Q0-14 8 5M0-13V13',
];
export function grabar(clave: Forma | Marca): THREE.CanvasTexture {
  const previa = tintas.get(clave);
  if (previa) return previa;
  const lienzo = document.createElement('canvas'), marca = clave in simbolos;
  lienzo.width = lienzo.height = marca ? 256 : 1024;
  const p = lienzo.getContext('2d')!;
  if (marca) {
    p.scale(2.56, 2.56); p.fillStyle = '#fff'; p.fill(new Path2D(simbolos[clave as Marca]), 'evenodd');
  } else {
    p.translate(512, 512); p.globalCompositeOperation = 'lighter'; p.lineCap = p.lineJoin = 'round';
    const trazo = (d: string, ancho = 4) => { p.lineWidth = ancho; p.stroke(new Path2D(d)); };
    const macizo = (d: string) => p.fill(new Path2D(d));
    const arco = (r: number, ancho: number, a = 0, b = TAU) => { p.beginPath(); p.arc(0, 0, r, a, b); p.lineWidth = ancho; p.stroke(); };
    const repetir = (n: number, fn: (i: number) => void) => {
      for (let i = 0; i < n; i++) { p.save(); p.rotate(i * TAU / n); fn(i); p.restore(); }
    };
    // Cada canal es una capa con su propio sentido de giro y momento de aparición.
    p.strokeStyle = p.fillStyle = '#f00';
    arco(145, 5); arco(155, 1.8); arco(312, 3);
    if (clave === 'tir') {
      repetir(4, () => {
        trazo('M-132-132L0-323L132-132L0-155Z', 3);
        macizo('M0-310L-26-206L0-236L26-206Z'); trazo('M0-217V-166', 6);
        trazo('M-218-218L-161-161L-169-202Z', 3);
      });
    } else if (clave === 'oma') {
      repetir(6, () => {
        trazo('M-77-135Q-96-236 0-310Q96-236 77-135M-44-151Q-64-231 0-286Q64-231 44-151');
        macizo('M-24-192Q0-196 0-248Q0-196 24-192L0-168Z');
        p.rotate(Math.PI / 6); trazo('M0-213V-293M-14-263L0-296L14-263L0-246Z', 3);
      });
    } else {
      repetir(3, () => {
        trazo('M-268 155L0-310L268 155', 3);
        macizo('M-284 41C-225-31-241-243 0-303C-189-219-134-64-284 41');
        trazo('M-289 53Q-205 20-153-119Q-136-156-102-142Q-76-130-98-113', 5);
        trazo('M-94-293Q-238-236-288-83', 3);
      });
    }
    p.strokeStyle = p.fillStyle = '#0f0';
    arco(329, 6); arco(389, 3); arco(397, 1.8);
    repetir(60, (i) => {
      p.translate(0, -359);
      if (i % 5 === 0) macizo('M0-23L6-5L15 0L6 5L0 23L-6 5L-15 0L-6-5Z');
      else { p.scale(1.16, 1.25); trazo(runas[(i * 5 + Math.floor(i / 5)) % runas.length], 3.2); }
    });
    p.strokeStyle = p.fillStyle = '#00f';
    const n = clave === 'tir' ? 4 : 6;
    repetir(n, () => {
      arco(421, 4, -Math.PI / 2 + 0.09, -Math.PI / 2 + TAU / n - 0.09);
      macizo('M0-500L-12-446L-37-419L0-392L37-419L12-446ZM0-458L13-422L0-408L-13-422Z');
      trazo('M-67-394L0-477L67-394', 3);
      p.rotate(Math.PI / n);
      macizo('M0-452L-9-424L-21-419L-9-415L0-404L9-415L21-419L9-424Z');
      arco(440, 2.8, -1.82, -1.32);
      for (const lado of [-1, 1]) { p.save(); p.scale(lado, 1); macizo('M22-430Q120-435 184-362Q121-424 22-430'); p.restore(); }
    });
  }
  const mapa = new THREE.CanvasTexture(lienzo);
  mapa.anisotropy = 4; tintas.set(clave, mapa);
  return mapa;
}

const fragmento = /* glsl */ `
  uniform sampler2D trazos, firma;
  uniform vec3 color;
  uniform float edad, carga, salida, fuerza, suelo;
  varying vec2 v;
  mat2 giro(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
  void main(){
    float r = length(v);
    if(r > 1.) discard;
    float a = atan(v.y, v.x + .00001);
    float prende = smoothstep(.0,.32,carga);
    float pulso = exp(-abs(carga-1.)*11.);
    float fin = smoothstep(.12,1.,salida);
    float paso = edad*.31 + .52*fin;
    vec3 t = vec3(texture2D(trazos, giro(paso)*v*.5+.5).r,
                  texture2D(trazos, giro(-paso*1.4)*v*.5+.5).g,
                  texture2D(trazos, giro(paso*.54)*v*.5+.5).b);
    float barrido = abs(fract(a*.477465+.5)-.5)*2.;
    float aparece = smoothstep(barrido*.43,barrido*.43+.16,carga);
    float borra = smoothstep(.1,.96,salida + .15*sin(a*6.+r*20.) - .22*r);
    t *= vec3(1., aparece, smoothstep(.18,.64,carga)) * (1.-borra);
    vec2 uv = v*2.55+.5;
    float marca = texture2D(firma,clamp(uv,0.,1.)).a * (1.-smoothstep(.22,.26,r));
    float tinta = max(marca, max(max(t.x,t.y), t.z));
    float brillo = pow(max(.0,cos(3.*a-edad*5.+r*6.)),12.);
    float aura = exp(-20.*abs(r-.70))*.25 + exp(-21.*abs(r-.28))*.2 + .16*(1.-r);
    float campo = (1.-smoothstep(.61,.99,r))*(.51+.11*cos(12.*r+edad*3.))*suelo;
    float k = prende*(1.-fin);
    vec3 iluminado = mix(color,vec3(1.),.11 + .36*brillo + .2*pulso);
    vec3 luz = iluminado*tinta*(1.+.75*brillo+1.85*pulso) + color*(aura+pulso*(1.-r)*.42);
    gl_FragColor = vec4((vec3(.008,.012,.026)*campo + luz*fuerza)*k, k*max(campo,.68*tinta));
  }`;

/** Las tres planchas y las firmas se comparten incluso al repetir o interrumpir una carta. */
export function prepararSellos(render: THREE.WebGLRenderer, marcas: Marca[], efectos: Efectos): void {
  for (const clave of ['tir', 'oma', 'vanu', ...marcas] as const) render.initTexture(grabar(clave));
  sello(efectos, new THREE.Vector3(0, -60, 0), 'tir', marcas[0], new THREE.Color(), .1, .001, { normal: new THREE.Vector3(1, 0, 0), dura: .001 });
  const fondo = new THREE.Vector3(0, -60, 0);
  invocar(efectos, fondo, () => fondo, 'tir', new THREE.Color(), 1, .001, 2);
}

/** Los signos desprendidos usan la misma cenefa que gira a ras del suelo.
 * Todo el alfabeto se dibuja en un solo lote. El punto de reunión sigue al hueso del arma. */
export function invocar(e: Efectos, pie: THREE.Vector3, mano: () => THREE.Vector3, forma: Forma, color: THREE.Color,
  radio: number, carga: number, nivel: number): void {
  const n = nivel * 4 + (forma === 'vanu' ? 3 : 0);
  const u = {
    trazos: { value: grabar(forma) }, color: { value: color }, tiempo: { value: 0 },
    avance: { value: 0 }, cantidad: { value: n }, altura: { value: .47 + .24 * nivel },
    radio: { value: radio }, centro: { value: new THREE.Vector3() },
  };
  // La última instancia es el foco de luz en la mano. Las demás nacen en el suelo.
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float tiempo,avance,cantidad,altura,radio;
      uniform vec3 centro;
      varying vec2 v,letra;
      varying float opacidad,indice;
      void main(){
        float i=float(gl_InstanceID); indice=i;
        v=position.xy;
        float k=avance;
        vec3 p; vec2 tam;
        letra=vec2(.5);
        if(i>=cantidad){
          p=centro;
          float crece=smoothstep(.08,.95,k);
          opacidad=smoothstep(.04,.58,k)*(1.-smoothstep(.94,1.,k));
          tam=vec2(altura*(.14+.47*crece)*(1.+.073*sin(tiempo*14.)));
        }else{
          float semilla=fract(i*.618);
          float sube=smoothstep(.11+.23*semilla,.8,k);
          float cierre=smoothstep(.77,1.,k);
          float a=6.2831853*i/cantidad+tiempo*.54;
          float h=sube*altura*(.54+.48*semilla+.09*sin(i+4.*tiempo));
          p=vec3(cos(a)*radio*.72,.09+h,sin(a)*radio*.72);
          p=mix(p,centro,cierre*cierre);
          float g=6.2831853*(mod(i*7.,60.))/60.;
          vec2 eje=vec2(sin(g),cos(g));
          letra=.5+eje*(359.+v.y*21.)/1024.+vec2(eje.y,-eje.x)*v.x*15./1024.;
          opacidad=sube*(1.-smoothstep(.78,.975,k))*(.58+.42*semilla);
          tam=vec2(.106,.149)*altura*(.85+.34*semilla);
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=v*tam;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 v,letra;
      varying float opacidad,indice;
      uniform sampler2D trazos;
      uniform vec3 color;
      uniform float tiempo,cantidad;
      void main(){
        float r=length(v);
        vec3 luz;
        if(indice>=cantidad) {
          float a=atan(v.y,v.x+.0001);
          float filo=.26+.044*sin(a*5.+tiempo*6.)+.026*sin(a*8.-tiempo*11.);
          float rayos=pow(abs(cos(a*2.+tiempo*.83)),16.)*max(0.,1.-r);
          float brilla=1.-smoothstep(.0,.034,abs(r-filo));
          luz=color*(1.66*exp(-r*4.)+.98*rayos+brilla)+vec3(1.6,1.45,1.18)*exp(-r*12.);
        }else{
          float glifo=texture2D(trazos,letra).g;
          luz=color*max(0.,1.-r)*.32+(1.8*color+vec3(.65))*glifo;
        }
        gl_FragColor=vec4(luz,opacidad*(1.-smoothstep(.82,1.,r)));
      }`,
  }), n + 1);
  m.frustumCulled = false; m.position.copy(pie); m.renderOrder = 5;
  e.agregar(m, carga, (k, t) => {
    u.avance.value = k; u.tiempo.value = t; u.centro.value.copy(mano()).sub(m.position);
  });
}

/** La filigrana se cierra justo al liberar la palabra. En el aire se ve a través del centro. */
export function sello(e: Efectos, en: THREE.Vector3, forma: Forma, marca: Marca, color: THREE.Color,
  radio: number, carga: number, { dura = 0.68, normal, fuerza = 1 }: { dura?: number; normal?: THREE.Vector3; fuerza?: number } = {}): void {
  const u = {
    trazos: { value: grabar(forma) }, firma: { value: grabar(marca) }, color: { value: color },
    edad: { value: 0 }, carga: { value: 0 }, salida: { value: 0 }, fuerza: { value: fuerza }, suelo: { value: normal ? 0 : 1 },
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, fragmentShader: fragmento,
    vertexShader: 'varying vec2 v; void main(){v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  m.position.copy(en); m.renderOrder = normal ? 3 : 1;
  if (normal) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
  else { m.rotation.x = -Math.PI / 2; m.position.y = 0.051; }
  e.agregar(m, carga + dura, (_, t) => {
    const sale = Math.max(0, (t - carga) / dura);
    u.edad.value = t; u.carga.value = t / carga; u.salida.value = sale;
    const abre = suave(0, 0.52, t / carga);
    m.scale.setScalar(radio * (mezcla(0.28, 1, abre) + 0.13 * suave(0, 0.4, sale) - 0.08 * sale));
  });
}
