import * as THREE from 'three';
import type { Efectos } from '../efectos.ts';
import { suave } from '../ruido.ts';
import { TINTA } from '../tinta.ts';

export const TAU = Math.PI * 2;
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Ruido, placas, la escala de calor de la lava y el hexágono de la casilla. */
export const GLSL = /* glsl */ `
  #define TAU 6.2831853
  float dado(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  vec3 dado3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float bruma(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    vec2 o=vec2(0.,1.);
    return mix(mix(mix(dado(i),dado(i+o.yxx),f.x),mix(dado(i+o.xyx),dado(i+o.yyx),f.x),f.y),
               mix(mix(dado(i+o.xxy),dado(i+o.yxy),f.x),mix(dado(i+o.xyy),dado(i+1.),f.x),f.y),f.z);
  }
  float capas(vec3 p){ return bruma(p)*.57+bruma(p*2.07+7.1)*.29+bruma(p*4.31+3.3)*.14; }
  // Distancia a la junta más cercana entre placas, y el número de la placa.
  vec2 placas(vec3 p){
    vec3 i=floor(p), f=fract(p); float a=9., b=9., id=0.;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
      vec3 o=vec3(float(x),float(y),float(z)), h=dado3(i+o), d=o+h*.86-f; float q=dot(d,d);
      if(q<a){ b=a; a=q; id=h.x; } else if(q<b) b=q;
    }
    return vec2(sqrt(b)-sqrt(a),id);
  }
  // De costra fría (0) a núcleo blanco (1), por escalones.
  vec3 lava(float c){
    vec3 k=vec3(.013,.007,.011);
    k=mix(k,vec3(.24,.008,.004),smoothstep(.16,.21,c));
    k=mix(k,vec3(.72,.075,.004),smoothstep(.35,.40,c));
    k=mix(k,vec3(.98,.27,.012),smoothstep(.56,.61,c));
    k=mix(k,vec3(1.22,.70,.12),smoothstep(.76,.81,c));
    return mix(k,vec3(1.6,1.32,.72),smoothstep(.93,.97,c));
  }
  // 1 en la orilla del hexágono de la casilla. Las puntas miran a ±z.
  float hexa(vec2 p){ p=abs(p); return max(p.x,p.x*.5+p.y*.8660254); }
`;
type Valores = Record<string, THREE.IUniform>;
export type Pintura = THREE.ShaderMaterial;

/** Material opaco: escribe profundidad, así que el acabado le dibuja su línea de tinta como a los personajes. */
export function macizo(vertice: string, fragmento: string, u: Valores = {}, lado: THREE.Side = THREE.DoubleSide): Pintura {
  return new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, tinta: { value: TINTA }, ...u }, side: lado, vertexShader: GLSL + vertice, fragmentShader: GLSL + 'uniform vec3 tinta;\n' + fragmento });
}
/** Material que se pinta encima, sin tapar la profundidad. El color ya viene multiplicado por su opacidad. */
export function velo(vertice: string, fragmento: string, u: Valores = {}): Pintura {
  const m = macizo(vertice, fragmento, u);
  Object.assign(m, { transparent: true, depthWrite: false, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return m;
}

/** Líneas de fuerza de historieta alrededor de un golpe. Dejan libre el centro. */
export function rafaga(e: Efectos, en: THREE.Vector3, color: THREE.Color, radio: number, dura = .26, hueco = .34): void {
  const mat = velo(/* glsl */ `varying vec2 v; void main(){ v=position.xy; vec4 p=viewMatrix*vec4(modelMatrix[3].xyz,1.); p.xy+=position.xy*modelMatrix[0][0]; gl_Position=projectionMatrix*p; }`, /* glsl */ `
    uniform float k, hueco, semilla; uniform vec3 color; varying vec2 v;
    void main(){
      float r=length(v), a=(atan(v.y,v.x)/TAU+.5)*52.;
      float i=floor(a), h=dado(vec3(i,semilla,3.)), f=abs(fract(a)-.5)*2., abre=mix(hueco+.14*h,.95,k*k), y=(r-abre)/(.97-abre); if(h<.45||y<0.||y>1.) discard;
      // Una aguja de color plano por línea, afilada en las dos puntas.
      if(f>(.10+.34*h)*pow(sin(3.1416*pow(y,1.6)),.8)*(1.-.6*k)) discard; gl_FragColor=vec4(h>.62?color:tinta,1.);
    }`, { k: { value: 0 }, hueco: { value: hueco }, semilla: { value: Math.random() * 50 }, color: { value: color } });
  mat.depthTest = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.position.copy(en); m.scale.setScalar(radio); m.renderOrder = 8; m.frustumCulled = false;
  e.agregar(m, dura, (k) => { mat.uniforms.k.value = k; });
}

/** Cinta que sigue a un punto en movimiento: guarda por dónde pasó y se afina hacia atrás. */
export function estela(e: Efectos, sigue: () => THREE.Vector3, dura: number, ancho: number, cola: number, fragmento: string, u: Valores = {}): void {
  const PASOS = 40, g = new THREE.PlaneGeometry(1, 1, PASOS, 1), pos = g.getAttribute('position') as THREE.BufferAttribute, rumbo = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  g.setAttribute('rumbo', rumbo);
  const mat = macizo(/* glsl */ `attribute vec3 rumbo; uniform float ancho; varying vec2 v; varying vec3 vP;
    void main(){ v=uv; vec4 p=viewMatrix*vec4(position,1.); vec3 l=cross(mat3(viewMatrix)*rumbo,normalize(p.xyz)); p.xyz+=l/max(length(l),.001)*(uv.y-.5)*ancho*(1.-.75*uv.x*uv.x); vP=position; gl_Position=projectionMatrix*p; }`, fragmento, { ancho: { value: ancho }, sale: { value: 0 }, ...u });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  const huella: { p: THREE.Vector3; s: number }[] = [];
  e.agregar(m, dura + cola, (_, s) => {
    if (s <= dura || !huella.length) huella.unshift({ p: sigue().clone(), s });
    while (huella.length > 2 && huella[huella.length - 1].s < s - cola) huella.pop();
    const fin = huella[0].s, largo = Math.min(cola, fin - huella[huella.length - 1].s) || 1;
    let j = 0; const q = v3(), w = v3();
    const en = (t: number, o: THREE.Vector3) => { while (j < huella.length - 2 && huella[j + 1].s > t) j++; const a = huella[j], b = huella[Math.min(j + 1, huella.length - 1)]; return o.lerpVectors(a.p, b.p, a.s === b.s ? 0 : Math.min(1, Math.max(0, (a.s - t) / (a.s - b.s)))); };
    const puntos = Array.from({ length: PASOS + 1 }, (_, i) => en(fin - (i / PASOS) * largo, q).clone());
    for (let i = 0; i <= PASOS; i++) { w.subVectors(puntos[Math.max(0, i - 1)], puntos[Math.min(PASOS, i + 1)]); if (w.lengthSq() < 1e-9) w.set(0, 1, 0); w.normalize(); for (const k of [i, i + PASOS + 1]) { pos.setXYZ(k, puntos[i].x, puntos[i].y, puntos[i].z); rumbo.setXYZ(k, w.x, w.y, w.z); } }
    pos.needsUpdate = rumbo.needsUpdate = true; mat.uniforms.t.value = s; mat.uniforms.sale.value = suave(dura, dura + cola, s);
  });
}
