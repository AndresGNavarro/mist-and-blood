import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const BRUMA = new THREE.Color('#7f8993');
/** La misma bruma, de noche. */
export const NOCHE = new THREE.Color('#143640');
/** Dirección del claro entre las nubes: de ahí viene la luz. */
export const CLARO = new THREE.Vector3(0.05, 0.36, -0.93).normalize();

const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
float capas(vec2 p){ float v = 0., a = .5; for(int i=0;i<6;i++){ v += a*ruido(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return v; }`;

/** Pinta una sola vez el cielo y las montañas en una imagen esférica; sirve de fondo y de reflejo. De noche, el fondo se pinta en pocos tonos y el reflejo se queda igual. */
export function pintarCielo(render: THREE.WebGLRenderer, noche = false): { fondo: THREE.Texture; ambiente: THREE.Texture } {
  const material = new THREE.ShaderMaterial({
    uniforms: { uBruma: { value: BRUMA }, uClaro: { value: CLARO }, uNoche: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec3 uBruma, uClaro; uniform float uNoche; ${RUIDO}
    void main(){
      float fi = (vUv.x - .5) * 6.2831853, te = (vUv.y - .5) * 3.14159265;
      vec3 d = vec3(cos(te)*cos(fi), sin(te), cos(te)*sin(fi));
      vec2 p = d.xz / (max(d.y, 0.) + .2) * 1.15;
      vec2 w = vec2(capas(p + 3.1), capas(p*1.1 + 9.7));
      float grande = capas(p*1.2 + w*1.9), fino = capas(p*3.6 + w*2.6);
      float nube = smoothstep(.3, .66, grande*.7 + fino*.3);
      vec3 c = mix(vec3(.105,.122,.145), vec3(.40,.43,.465), nube);
      c = mix(c, vec3(.6,.62,.64), smoothstep(.55,.78, fino) * nube * .55);
      float luz = pow(max(dot(d, uClaro), 0.), 16.), halo = pow(max(dot(d, uClaro), 0.), 3.);
      c += vec3(1.5,1.42,1.28) * luz * smoothstep(.3, .75, grande*.5 + fino*.5) + vec3(.13,.13,.125) * halo;
      c = mix(uBruma * 1.05, c, smoothstep(-.01, .24, d.y));
      vec2 o = vec2(cos(fi), sin(fi));
      for (int i = 0; i < 3; i++) {
        float k = float(i), cresta = 0., a = .55; vec2 q = o * (2.6 + k*1.5) + k*11.3;
        for (int j = 0; j < 6; j++) { cresta += a * (1. - abs(ruido(q)*2. - 1.)); q = q*2.05 + 5.7; a *= .5; }
        float alto = (.012 + (.21 - .055*k) * pow(cresta * .92, 2.2)) * (.65 + .35*smoothstep(.5, -.6, o.y));
        float t = smoothstep(alto + .0025, alto - .0025, d.y), sube = clamp(d.y / alto, 0., 1.);
        float ladera = capas(vec2(fi*26., d.y*70. + cresta*9.) + k*4.);
        vec3 roca = mix(vec3(.085,.1,.12), vec3(.2,.22,.245), ladera);
        roca = mix(roca, vec3(.52,.55,.59), (1.-k*.5) * smoothstep(.5,.85, sube + (ladera-.5)*.7) * step(k, 1.5) * .75);
        c = mix(c, mix(uBruma, roca, (.56 + .17*k) * smoothstep(-.1, .55, sube)), t);
      }
      c = mix(c, uBruma * .42, smoothstep(0., -.35, d.y));
      if (uNoche > .5) {
        float l = pow(dot(c, vec3(.3, .55, .15)), .6) * 7., n = (floor(l) + smoothstep(.40, .60, fract(l))) / 7.;
        c = mix(vec3(.004, .012, .024), vec3(.030, .125, .150), smoothstep(.10, .75, n)); c = mix(c, vec3(.30, .62, .62), smoothstep(.78, 1.15, n));
      }
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const lienzo = new THREE.WebGLRenderTarget(3072, 1536, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  lienzo.texture.mapping = THREE.EquirectangularReflectionMapping;
  lienzo.texture.wrapS = THREE.RepeatWrapping;
  const cuadro = new FullScreenQuad(material);
  render.setRenderTarget(lienzo); cuadro.render(render); render.setRenderTarget(null);
  const pmrem = new THREE.PMREMGenerator(render), ambiente = pmrem.fromEquirectangular(lienzo.texture).texture;
  if (noche) { material.uniforms.uNoche.value = 1; render.setRenderTarget(lienzo); cuadro.render(render); render.setRenderTarget(null); }
  pmrem.dispose(); cuadro.dispose(); material.dispose();
  return { fondo: lienzo.texture, ambiente };
}
