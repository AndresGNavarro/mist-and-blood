import * as THREE from 'three';
import { sembrar } from './ruido.ts';

/** Las franjas de luz se ensanchan al bajar y se recortan contra la geometría del bosque. */
export function alba(reloj: THREE.IUniform<number>, faroles: THREE.Vector3[], suelo: THREE.Mesh) {
  const grupo = new THREE.Group(),
    a = sembrar(837);
  const base = suelo.material as THREE.Material,
    antes = base.onBeforeCompile.bind(base);
  base.onBeforeCompile = (s, r) => {
    antes(s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      vec2 pLuz = vSuelo.xz + .075*sin(uTiempo*.45+vSuelo.zx);
      float sol = sin(.7*pLuz.x+.39*pLuz.y) + sin(.78*pLuz.y-.33*pLuz.x) + .7*sin(pLuz.x*2.3+pLuz.y*1.5)*sin(pLuz.y*1.99)
                + .48*sin(6.*pLuz.x)*sin(6.3*pLuz.y);
      float hierba = verde * (1. - losa) * (1. - charco);
      float valor = dot(outgoingLight,vec3(.28,.58,.14));
      vec3 pradera = vec3(.20,.57,.47) * (.055+.63*valor);
      outgoingLight = mix(outgoingLight,pradera,hierba*.78);
      outgoingLight *= mix(vec3(1.),mix(vec3(.71,.87,.96),vec3(1.57,1.30,.79),smoothstep(.48,1.43,sol)),uLumbre);
      #include <opaque_fragment>`
    );
  };

  const haces = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { t: reloj },
    vertexShader: /* glsl */ `
      varying vec2 v; varying float bruma;
      void main(){
        v=uv;
        vec4 p = modelViewMatrix * vec4(position,1.);
        p.x += (uv.x-.5)*(1.-uv.y)*1.5;
        bruma = smoothstep(1.,5.,-p.z)*(1.-smoothstep(11.,34.,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 v; varying float bruma; uniform float t;
      void main(){
        float k = v.x + .025*sin(.29*t+v.y);
        float haz = pow(max(0.,1.-abs(k-.5)*2.),1.4) * (.74+.2*sin(k*26.+.34*t)+.06*sin(k*74.));
        gl_FragColor=vec4(1.,.84,.39,.125*bruma*haz*smoothstep(.01,.55,v.y));
      }`,
  });
  haces.forceSinglePass = true;
  for (const [x, z, w] of [
    [-4, 10, 3.3],
    [0, 3.2, 3.3],
    [1.5, 2.5, 0.68],
    [-5, -2, 1.85],
    [5, -8, 2.8],
    [9, -14, 1.53],
    [1, -20, 3.4],
    [-2, -25, 1.8],
  ]) {
    const g = new THREE.PlaneGeometry(w, 12).translate(x, 5, z),
      p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - p.getY(i) * 0.62, p.getY(i), z - p.getY(i) * 0.25);
    grupo.add(new THREE.Mesh(g, haces));
  }

  const pos = new Float32Array(790 * 3);
  for (let i = 0; i < pos.length; i += 3) pos.set([a() * 28 - 14, a() ** 2 * 7 + 0.19, a() * 57 - 32], i);
  const motas = new THREE.BufferGeometry();
  motas.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  grupo.add(
    new THREE.Points(
      motas,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { t: reloj },
        vertexShader: /* glsl */ `
      uniform float t; varying float brillo;
      void main(){
        float fase = position.x*3.3+position.z;
        vec3 p=position+vec3(.47*sin(t*.52+fase),.27*cos(t*.71+fase),.22*sin(t*.68-fase));
        vec4 q=modelViewMatrix*vec4(p,1.);
        brillo=(.46+.44*sin(fase*8.+t*1.58))*smoothstep(.1,2.,-q.z)*(1.-smoothstep(10.,27.,-q.z));
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((28.+80.*brillo)/-q.z,1.,24.);
      }`,
        fragmentShader: /* glsl */ `
      varying float brillo;
      void main(){
        float d=2.*length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.86,.34,brillo*(2.1*(1.-smoothstep(0.,.36,d))+.24*(1.-smoothstep(.12,1.,d))));
      }`,
      })
    )
  );
  const halo = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 v; void main(){ v=uv; vec4 p = modelViewMatrix[3]; p.xy+=position.xy; p.z+=.26; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 v; void main(){float d=2.*length(v-.5);gl_FragColor=vec4(1.,.41,.06,.32*pow(max(0.,1.-d),3.)*smoothstep(.16,.32,d));}`,
  });
  const luz = new THREE.PlaneGeometry(2.85, 2.85);
  for (const p of faroles) {
    const m = new THREE.Mesh(luz, halo);
    m.position.copy(p);
    grupo.add(m);
  }
  return grupo;
}
