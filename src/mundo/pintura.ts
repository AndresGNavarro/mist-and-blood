import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { contraluz, type Escenario } from './contraluz.ts';
import { TINTA, velados } from './tinta.ts';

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

/** Acabado de tinta: dibuja la línea donde la escena se corta, según la profundidad, y oscurece las orillas en azul. */
export function acabadoTinta(camara: THREE.PerspectiveCamera, escenario?: Escenario): ShaderPass {
  const { near, far } = camara, altura = new THREE.Vector4(); // la altura de cada punto es x + distancia * (y + z * u + w * v)
  const pase = new ShaderPass({
    uniforms: { uAltura: { value: new THREE.Vector4() }, tDiffuse: { value: null }, tFondo: { value: null }, uPaso: { value: new THREE.Vector2(1, 1) }, uGrueso: { value: 1 }, uTinta: { value: TINTA }, uTrazo: { value: new THREE.Vector3(1, 700, 850) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse, tFondo; uniform vec2 uPaso; uniform float uGrueso; uniform vec3 uTinta; uniform vec4 uAltura;
      uniform vec3 uTrazo; // intensidad, principio y final del desvanecimiento en la bruma
      uniform float uMapa, uPeligro, uAlta;
      uniform mat4 uCamara;
      uniform vec2 uCampo;
      uniform vec3 uClaro;
      uniform vec4 uVelados[4];
      const float N = ${near.toFixed(4)}, F = ${far.toFixed(1)};
      // 1/distancia es recta sobre cualquier plano: lo que se dobla es una orilla de verdad, aunque el suelo se vea de lado.
      float cerca(vec2 u){ return (F - texture2D(tFondo, u).r * (F - N)) / (N * F); }
      float corte(float c, float r){
        vec2 e = uPaso * r * uGrueso;
        return max(abs(cerca(vUv + vec2(e.x, 0.)) + cerca(vUv - vec2(e.x, 0.)) - 2. * c), abs(cerca(vUv + vec2(0., e.y)) + cerca(vUv - vec2(0., e.y)) - 2. * c)) / (c * c);
      }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb; float k = cerca(vUv), z = 1. / k, ciudad = smoothstep(250., 300., z) * (1. - smoothstep(570., 620., z)) * smoothstep(14., 40., uAltura.x + z * dot(uAltura.yzw, vec3(1., vUv))), pide = (1. + max(0., z - 30.) * .06) * mix(1., .55, ciudad); // la capital, al fondo, también lleva línea, salvo donde la tapa la niebla
        float lejos = smoothstep(26., 55., z), fina = smoothstep(.10, .22, corte(k, 1.) / pide) * mix(mix(.70, .25, lejos), .50, ciudad), r = mix(2., 1., lejos), gruesa = smoothstep(.55, .95, min(corte(k, r), corte(k, r + .9)) / pide) * mix(.96, .72, lejos); // a lo lejos, trazo más fino para no tapar juncos y ramas; con dos medidas, un píxel suelto no deja una cruz
        float tinta = uTrazo.x * (1. - smoothstep(uTrazo.y, uTrazo.z, z));
        vec3 rayo = mat3(uCamara) * vec3((vUv * 2. - 1.) * uCampo, -1.), aqui = uCamara[3].xyz + rayo * z;
        for (int i = 0; i < 4; i++) {
          vec4 v = uVelados[i]; if (v.w + v.y < .004) continue;
          vec3 va = vec3(v.x, 1.55, v.z) - uCamara[3].xyz; float zv = -dot(va, uCamara[2].xyz); if (zv < .5) continue;
          vec3 d = rayo * zv - va; float cubre = 1. - smoothstep(.40, .95, length(vec2(length(d.xz) / 3.3, d.y / 2.2)));
          tinta *= (1. - v.w * (1. - smoothstep(1.5, 2., distance(aqui.xz, v.xz)))) * (1. - v.y * cubre * smoothstep(zv + .9, zv + 1.3, z));
        }
        c = mix(c, uTinta, tinta * max(fina, gruesa) * max(1. - smoothstep(60., 170., z), ciudad));
        ${escenario ? contraluz(escenario) : /* glsl */ `
        float l = dot(c, vec3(.3, .55, .15)); c = max(mix(vec3(l), c, 1.04), 0.);
        c = mix(c, c * c * (3. - 2. * c), .45);
        vec2 u = (vUv - vec2(.5, .52)) * vec2(1.1, 1.25); c = mix(c, c * vec3(.14, .20, .30), smoothstep(.34, .98, length(u) * 1.25) * .82);`}
        vec2 borde = abs(vUv-.5)*vec2(uPaso.y,uPaso.x)/min(uPaso.y,uPaso.x);
        c = mix(c,vec3(.023,.062,.077),smoothstep(.36,.64,max(borde.x,borde.y))*uMapa);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const dibujar = pase.render.bind(pase);
  pase.uniforms.uMapa = { value: 0 };
  pase.uniforms.uAlta = { value: 0 };
  pase.uniforms.uPeligro = { value: 0 };
  pase.uniforms.uCamara = { value: camara.matrixWorld };
  pase.uniforms.uCampo = { value: new THREE.Vector2() };
  pase.uniforms.uClaro = { value: new THREE.Vector3() };
  pase.uniforms.uVelados = velados;
  pase.render = (...a: Parameters<typeof dibujar>) => {
    const m = camara.matrixWorld.elements, p = camara.projectionMatrix.elements, x = m[1] / p[0], y = m[5] / p[5];
    pase.uniforms.uCampo.value.set(1 / p[0], 1 / p[5]);
    pase.uniforms.uAltura.value = altura.set(m[13], -m[9] - x - y, 2 * x, 2 * y); dibujar(...a);
  };
  return pase;
}
