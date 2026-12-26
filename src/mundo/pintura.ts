import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** Acabado final: marca los contornos y ajusta el tono. Lo pintado va en las texturas, no en un filtro que borre el detalle. */
export function acabado(): ShaderPass {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uPaso: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPaso;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        vec3 vecinos = (texture2D(tDiffuse, vUv + vec2(uPaso.x, 0.)).rgb + texture2D(tDiffuse, vUv - vec2(uPaso.x, 0.)).rgb + texture2D(tDiffuse, vUv + vec2(0., uPaso.y)).rgb + texture2D(tDiffuse, vUv - vec2(0., uPaso.y)).rgb) * .25;
        c = max(c + clamp((c - vecinos) * .35, -.05, .05), 0.);
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, .96);
        c += mix(vec3(-.008, .0, .014), vec3(.016, .007, -.012), smoothstep(.12, .7, l));
        c = mix(c, c * c * (3. - 2. * c), .5);
        vec2 u = vUv - .5; c *= 1. - dot(u, u) * .5;
        c += (h(gl_FragCoord.xy) - .5) * .012;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}
