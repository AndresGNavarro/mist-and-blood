import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sembrar } from './ruido.ts';

export const BRUMA = new THREE.Color('#7f8993');
/** Dirección del claro entre las nubes: de ahí viene la luz. */
export const CLARO = new THREE.Vector3(0.05, 0.36, -0.93).normalize();

const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
float capas(vec2 p){ float v = 0., a = .5; for(int i=0;i<6;i++){ v += a*ruido(p); p = p*2.03 + vec2(17.1, 9.2); a *= .5; } return v; }`;

/** Pinta una sola vez el cielo y las montañas en una imagen esférica; sirve de fondo y de reflejo. */
export function pintarCielo(render: THREE.WebGLRenderer): { fondo: THREE.Texture; ambiente: THREE.Texture } {
  const material = new THREE.ShaderMaterial({
    uniforms: { uBruma: { value: BRUMA }, uClaro: { value: CLARO } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec3 uBruma, uClaro; ${RUIDO}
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
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const lienzo = new THREE.WebGLRenderTarget(3072, 1536, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  lienzo.texture.mapping = THREE.EquirectangularReflectionMapping;
  lienzo.texture.wrapS = THREE.RepeatWrapping;
  const cuadro = new FullScreenQuad(material);
  render.setRenderTarget(lienzo); cuadro.render(render); render.setRenderTarget(null);
  const pmrem = new THREE.PMREMGenerator(render), ambiente = pmrem.fromEquirectangular(lienzo.texture).texture;
  pmrem.dispose(); cuadro.dispose(); material.dispose();
  return { fondo: lienzo.texture, ambiente };
}

/** Belforte, la ciudad de la gran campana, al otro lado del lago. */
export function capital(): THREE.Group {
  const g = new THREE.Group(), a = sembrar(90), piedra: THREE.BufferGeometry[] = [], pon = (m: THREE.BufferGeometry, x: number, y: number, z: number) => piedra.push(m.toNonIndexed().translate(x, y, z));
  const perfil: [number, number][] = [[14.6, 0], [14.2, 0.9], [12.4, 2.6], [11.2, 5], [10.6, 8], [9.9, 11.4], [8.6, 14.2], [6.2, 16.4], [3, 17.5], [0.01, 17.8]];
  const bruma = (cuanta: number, base: number) => (s: { fragmentShader: string; vertexShader: string }) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;')
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, vec3(${BRUMA.r}, ${BRUMA.g}, ${BRUMA.b}), clamp(${cuanta.toFixed(2)} + .5 * smoothstep(${base.toFixed(1)}, -1., vAlto), 0., 1.));\n#include <opaque_fragment>`);
  };
  const bronce = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, fog: false }); bronce.onBeforeCompile = bruma(0.3, 7);
  const muros = new THREE.MeshStandardMaterial({ color: '#474c54', roughness: 1, fog: false }); muros.onBeforeCompile = bruma(0.42, 9);

  const campana = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 72), p = campana.getAttribute('position'), color = new Float32Array(p.count * 3), c = new THREE.Color(), oxido = new THREE.Color('#6f9a8c'), metal = new THREE.Color('#8d6f42');
  for (let i = 0; i < p.count; i++) { c.copy(metal).lerp(oxido, a() * 0.75).multiplyScalar(0.7 + a() * 0.5); color.set([c.r, c.g, c.b], i * 3); }
  campana.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.add(new THREE.Mesh(campana, bronce));
  for (const y of [3.4, 9.6, 12.2]) { const r = perfil.reduce((m, [q, h]) => (h <= y ? q : m), 14); const aro = new THREE.TorusGeometry(r - 0.1, 0.22, 6, 60).rotateX(Math.PI / 2).translate(0, y, 0); aro.setAttribute('color', new THREE.BufferAttribute(new Float32Array(aro.getAttribute('position').count * 3).fill(0.28), 3)); g.add(new THREE.Mesh(aro, bronce)); }
  for (const x of [-2.9, 0, 2.9]) pon(new THREE.TorusGeometry(x ? 1.9 : 2.3, 0.75, 8, 20, Math.PI), x, 17, 0);

  for (let k = 0; k < 10; k++) { // contrafuertes que sostienen la campana
    const f = (k / 10) * Math.PI * 2 + 0.2, x = Math.cos(f), z = Math.sin(f);
    for (const [r, h] of [[17.5, 11], [22, 7.5]]) { pon(new THREE.BoxGeometry(1.3, h, 1.3), x * r, h / 2, z * r); pon(new THREE.ConeGeometry(0.85, 3.8, 5), x * r, h + 1.9, z * r); }
    piedra.push(new THREE.TorusGeometry(6.4, 0.42, 5, 14, Math.PI * 0.55).toNonIndexed().rotateY(-f).translate(x * 11.6, 5.4, z * 11.6));
  }
  for (let i = 0; i < 260; i++) {
    const f = a() * Math.PI * 2, r = 14 + a() ** 0.8 * 17, h = (1.3 + a() * 3.4) * (1.25 - r / 42), w = 1 + a() * 1.5;
    pon(new THREE.BoxGeometry(w, h, w), Math.cos(f) * r, h / 2, Math.sin(f) * r);
    if (a() > 0.72) pon(new THREE.ConeGeometry(w * 0.36, 3 + a() * 4, 5), Math.cos(f) * r, h + 1.6, Math.sin(f) * r); else pon(new THREE.ConeGeometry(w * 0.78, 1.1, 4), Math.cos(f) * r, h + 0.5, Math.sin(f) * r);
  }
  pon(new THREE.CylinderGeometry(31.5, 33, 1.8, 40), 0, 0, 0);
  g.add(new THREE.Mesh(mergeGeometries(piedra), muros));

  // La grieta: lo único de oro vivo en el paisaje.
  const pos: number[] = [], ind: number[] = [], n = 26;
  for (let i = 0; i <= n; i++) {
    const y = 0.4 + (i / n) * 14.6, k = perfil.findIndex(([, h]) => h > y), [r0, y0] = perfil[k - 1], [r1, y1] = perfil[k], r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + 0.14;
    const f = 0.32 - i * 0.016 + (a() - 0.5) * 0.1, ancho = (0.085 - 0.066 * (i / n)) * (0.7 + a() * 0.7);
    for (const s of [-1, 1]) pos.push(Math.sin(f + s * ancho) * r, y, Math.cos(f + s * ancho) * r);
    if (i) { const b = i * 2; ind.push(b - 2, b - 1, b, b, b - 1, b + 1); }
  }
  const grieta = new THREE.BufferGeometry(); grieta.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); grieta.setIndex(ind);
  g.add(new THREE.Mesh(grieta, new THREE.MeshBasicMaterial({ color: new THREE.Color('#f0a83c').multiplyScalar(1.9), side: THREE.DoubleSide, fog: false })));
  return g;
}
