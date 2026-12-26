import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Estandarte rojo rasgado, clavado en la loma de la portada. Ondea con el viento y no lleva escudo. */
export function estandarte(tiempo: { value: number }): THREE.Group {
  const g = new THREE.Group(), W = 0.88, H = 1.8, ALTO = 4.3;
  const asta = mergeGeometries([new THREE.CylinderGeometry(0.035, 0.05, ALTO, 7).translate(0, ALTO / 2, 0), new THREE.CylinderGeometry(0.028, 0.028, W + 0.35, 6).rotateZ(Math.PI / 2).translate(W / 2 - 0.02, ALTO - 0.35, 0), new THREE.ConeGeometry(0.075, 0.42, 4).translate(0, ALTO + 0.2, 0), new THREE.SphereGeometry(0.06, 8, 6).translate(W + 0.16, ALTO - 0.35, 0)]);
  const palo = new THREE.Mesh(asta, new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.9 }));
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 14, 30).translate(W / 2 + 0.06, -H / 2, 0), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTiempo: tiempo },
    vertexShader: /* glsl */ `varying vec2 vUv; varying float vOnda; uniform float uTiempo;
      void main(){ vUv = uv; float baja = 1. - uv.y, f = baja * 5. - uTiempo * 2.6 + uv.x * 1.6; vec3 p = position; vOnda = cos(f) * baja; p.z += sin(f) * .20 * baja + .28 * baja * baja; p.x += .20 * baja * baja + sin(uTiempo * 1.3 + uv.y * 3.) * .05 * baja; p.y += .10 * baja * baja; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying float vOnda;
      float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float baja = 1. - vUv.y, tira = ruido(vec2(vUv.x * 7., 3.)) * .30 + ruido(vec2(vUv.x * 19., 1.)) * .16 + ruido(vUv * vec2(30., 9.)) * .05, fin = baja - (.98 - tira), lado = min(vUv.x, 1. - vUv.x) - .035 * ruido(vec2(vUv.y * 17., 5.)) * baja;
        vec2 t = vUv - vec2(.64, .50); t.x += t.y * .35 + (ruido(vec2(vUv.y * 24., 2.)) - .5) * .05; vec2 w = vUv - vec2(.30, .33); w.x -= w.y * .25 + (ruido(vec2(vUv.y * 21., 8.)) - .5) * .06; float roto = min(abs(t.x) - .040 * (1. - pow(abs(t.y) / .13, 1.5)), abs(w.x) - .030 * (1. - pow(abs(w.y) / .10, 1.5))); // dos tajos
        if (fin > 0. || lado < 0. || roto < 0.) discard;
        float luz = vOnda + (ruido(vUv * vec2(9., 5.)) - .5) * .7; vec3 c = mix(vec3(.030, .004, .008), vec3(.105, .009, .012), smoothstep(-.25, -.18, luz)); c = mix(c, vec3(.27, .022, .020), smoothstep(.34, .42, luz)); c = mix(c, vec3(.44, .060, .035), smoothstep(.82, .88, luz));
        c = mix(c, vec3(.17, .095, .03), step(abs(vUv.x - .5), .455) * step(.425, abs(vUv.x - .5))); // un galón gastado
        gl_FragColor = vec4(mix(c, vec3(.002, .003, .006), max(smoothstep(-.022, -.010, fin), max(smoothstep(.026, .010, lado), smoothstep(.022, .010, roto)))), 1.);
      }`,
  }));
  tela.position.y = ALTO - 0.38; g.add(palo, tela); g.visible = false; g.rotation.z = -0.07;
  return g;
}
