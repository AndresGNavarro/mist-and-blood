import * as THREE from 'three';
import type { Geografia } from './geografia.ts';
import { UV_PAISAJE } from './paisaje.ts';
import { suave } from './ruido.ts';
import { armar } from './taller.ts';
import { ondas } from './texturas.ts';

/** Malla con más detalle al centro, donde se juega. */
export function malla(limite: number, paso: number, [x0, x1] = [-50, 31], [z0, z1] = [-52, 31]): { geo: (h: (x: number, z: number) => number) => THREE.BufferGeometry } {
  const linea = (a: number, b: number): number[] => {
    const medio: number[] = []; for (let v = a; v <= b + 1e-6; v += paso) medio.push(v);
    const hacia = (v: number, s: number) => { const l: number[] = []; for (let d = paso * 1.6; v * s < limite; d *= 1.32) l.push((v = s * Math.min(limite, v * s + d))); return l; };
    return [...hacia(a, -1).reverse(), ...medio, ...hacia(medio.at(-1)!, 1)];
  };
  const xs = linea(x0, x1), zs = linea(z0, z1);
  return { geo: (h) => {
    const n = xs.length, pos: number[] = [], uv: number[] = [], ind: number[] = [];
    for (const z of zs) for (const x of xs) { pos.push(x, h(x, z), z); uv.push(x, z); }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; ind.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    return armar(pos, uv, ind);
  } };
}

export function agua(terreno: Geografia, tiempo: THREE.IUniform<number>, cielo: THREE.Texture, fotos: Map<string, THREE.Texture>, rueda?: THREE.Vector3): THREE.Mesh {
  const { NIVEL_AGUA, altura, lago, alArroyo } = terreno;
  const g = malla(420, 1.1, [-50, 36], [-54, 33]).geo(() => NIVEL_AGUA), p = g.getAttribute('position'), extra = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), l = lago(x, z), rapido = (1 - suave(-3, 2, l)) * (1 - suave(3, 6, alArroyo(x, z)));
    extra.set([NIVEL_AGUA - altura(x, z), rapido * (0.5 + (rueda ? 0.5 * (1 - suave(1, 7, Math.hypot(x - rueda.x - 1.5, z - rueda.z))) : 0.25))], i * 2);
  }
  g.setAttribute('extra', new THREE.BufferAttribute(extra, 2));
  const material = new THREE.MeshStandardMaterial({ color: '#1f5a68', roughness: 0.13, metalness: 0.45, transparent: true, envMap: cielo, envMapIntensity: 0.55 });
  if (fotos.has('clima')) material.defines = { ...material.defines, PAISAJE: 1 };
  if (!rueda) material.defines = { ...material.defines, ARROYO: 1 };
  material.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = tiempo; s.uniforms.uOndas = { value: ondas() };
    if (fotos.has('clima')) {
      s.uniforms.uRibera = { value: fotos.get('ribera') }; s.uniforms.uClima = { value: fotos.get('clima') };
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 extra; varying vec2 vExtra, vPlano;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvExtra = extra; vPlano = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vExtra, vPlano; uniform float uTiempo; uniform sampler2D uOndas; vec3 o1, o2;
      #ifdef PAISAJE
        uniform sampler2D uRibera, uClima;
        ${UV_PAISAJE}
      #endif`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 corre = mix(vec2(.05, .03), vec2(-1.1, -.12), vExtra.y) * uTiempo;
        o1 = texture2D(uOndas, (vPlano * mix(vec2(.05,.13), vec2(.16,.3), vExtra.y) + corre * .22)).xyz; o2 = texture2D(uOndas, (vPlano * .27 + corre * .34 + .37)).xyz;
        float espuma = .85 * smoothstep(.62, 1., vExtra.y) * smoothstep(.6 - .08*vExtra.y, .82, o1.z*.55 + o2.z*.5 + .06*vExtra.y);
        espuma = max(espuma, .55 * smoothstep(.16, .02, vExtra.x) * smoothstep(.45,.7,o2.z));
        #ifdef PAISAJE
          float corriente = texture2D(uRibera, vPlano / vec2(7., 3.) + corre * .13).g;
          float fondo = vExtra.x + .19 * (o2.z - .5) + .10 * (corriente - .5);
          float baja = 1. - smoothstep(.22, 1.65, fondo);
          vec3 verdeAgua = mix(vec3(.012,.186,.208), vec3(.063,.237,.198), texture2D(uClima, uvPaisaje(vPlano)).g);
          diffuseColor.rgb = mix(vec3(.012,.048,.11), verdeAgua, baja);
          // Dos hilos de espuma se rompen con la corriente, siguiendo la profundidad de la orilla.
          float cresta = 1. - smoothstep(.018, .105, min(abs(fondo - .16), abs(fondo - .38) * 1.65));
          espuma = max(espuma, cresta * smoothstep(.31,.68,corriente * .72 + o1.z * .28) * .72);
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(.72, 1.25, smoothstep(.50, .53, o1.z * .5 + o2.z * .5)), vec3(.62, .86, .88), smoothstep(.30, .36, espuma));
        diffuseColor.a = max(smoothstep(.0, .5, vExtra.x) * .94, espuma * .8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .45, vExtra.y), .8, espuma);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - espuma);')
      .replace('#include <normal_fragment_maps>', `vec2 r = (o1.xy - .5) * mix(.10, .5, vExtra.y) + (o2.xy - .5) * mix(.09, .4, vExtra.y);
        r *= mix(1., .25, smoothstep(30., 160., length(vViewPosition)));
        normal = normalize((viewMatrix * vec4(normalize(vec3(-r.x, 1., -r.y)), 0.)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(reflectedLight.directSpecular.b)) * .1; // sin manchas naranjas de velas y faroles: de eso se encarga reflejos()`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        outgoingLight /= 1. + 1.5 * outgoingLight;
        // Trazo corto sobre las crestas. El claro entre los árboles refleja el sol a un lado del puente.
        float faseAgua = .63 * o1.z + .37 * o2.z;
        float trazo = smoothstep(.633, .647, faseAgua) * smoothstep(.04, .24, abs(o2.x - .5));
        float claroAgua = 0.;
        #ifdef ARROYO
          claroAgua = 1. - smoothstep(.18, 3.3, abs(vPlano.x + vPlano.y * .3 - 4.8));
        #endif
        vec3 crestaLuz = mix(vec3(.144, .461, .465), vec3(1.24, .69, .27), claroAgua);
        outgoingLight = mix(outgoingLight * vec3(.68, .89, 1.), crestaLuz, trazo * (.28 + .55 * claroAgua));
        #include <opaque_fragment>`);
  };
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
