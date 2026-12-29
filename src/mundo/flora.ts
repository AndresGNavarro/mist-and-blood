import * as THREE from 'three';
import type { Geografia } from './geografia.ts';
import { indicePaisaje } from './paisaje.ts';
import { sembrar, suave } from './ruido.ts';
import { armar } from './taller.ts';

type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

const VIENTO = /* glsl */ `#include <begin_vertex>
  { vec3 b = instanceMatrix[3].xyz; float s = sin(uTiempo * 1.5 + b.x * .35 + b.z * .22) + .5 * sin(uTiempo * 3.1 + b.x * 1.7); transformed.x += s * .035 * position.y * position.y; transformed.z += s * .02 * position.y * position.y; }
  // Las matas pegadas a la cámara se agachan para no tapar la vista.
  transformed *= smoothstep(1.2, 3.4, distance((modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz, cameraPosition.xz));
`;

function mata(hojas: number, alto: number, abre: number, grueso: number, semilla: number, tramos: [number, number][], espiga = false): THREE.BufferGeometry {
  const a = sembrar(semilla), pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i < hojas; i++) {
    const tono = a(), g = a() * 6.28, r = a() * 0.22, h = alto * (0.55 + a() * 0.55), dx = Math.cos(g), dz = Math.sin(g), dobla = abre * (0.3 + a()), x = dx * r, z = dz * r, f = a() * 3.14, lx = Math.cos(f) * grueso, lz = Math.sin(f) * grueso, o = pos.length / 3;
    for (const [t, w] of tramos) { const c = dobla * t * t; pos.push(x + dx * c - lx * w, h * t, z + dz * c - lz * w, x + dx * c + lx * w, h * t, z + dz * c + lz * w); uv.push(tono, t, tono, t); }
    for (let k = 0; k < tramos.length - 1; k++) ind.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3);
  }
  // La espiga de la enea se dobla con el resto del junco. Dos caras cruzadas
  // mantienen la silueta también al girar la cámara, sin añadir otra malla.
  if (espiga) for (const giro of [0, Math.PI / 2]) {
    const o = pos.length / 3;
    for (const [t, w] of [[0,.021], [.82,.017], [.84,.063], [.97,.058], [1,.009]]) {
      for (const signo of [-1, 1]) {
        pos.push(.24 * t * t + Math.cos(giro) * signo * w, alto * 1.12 * t, -.16 * t + Math.sin(giro) * signo * w);
        uv.push(2, t);
      }
    }
    for (let k = o; k < o + 8; k += 2) ind.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const g = armar(pos, uv, ind), n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); // se iluminan como el suelo, sin parpadear al girar
  return g;
}

/** Tres tallos curvos por mata. La segunda coordenada recorre la flor desde el centro
 * hasta la punta del pétalo. En la distancia basta una corola de cinco triángulos. */
function flores(detalle: boolean): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  const punto = (x: number, y: number, z: number, parte: number, t: number) => {
    pos.push(x, y, z); uv.push(parte, t); return pos.length / 3 - 1;
  };
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4, x = Math.cos(a) * .14, z = Math.sin(a) * .14, y = .55 - .085 * i;
    const base = pos.length / 3, pasos = detalle ? 2 : 1;
    for (let j = 0; j <= pasos; j++) {
      const t = j / pasos, k = base + 2 * j;
      for (const s of [-.012, .012]) punto(x * t * t - Math.sin(a) * s, y * t, z * t * t + Math.cos(a) * s, 0, t);
      if (j) ind.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    const centro = punto(x, y, z, 1, 0);
    const petalo = (b: number, r: number, t: number) => punto(x + Math.cos(b) * r, y + r * (.56 + .53 * Math.cos(b - a)), z + Math.sin(b) * r, 1, t);
    for (let j = 0; j < 5; j++) {
      const b = a + j * Math.PI * .4;
      const izq = petalo(b - .57, detalle ? .059 : .084, .65), der = petalo(b + .57, detalle ? .059 : .084, .65);
      ind.push(centro, der, izq);
      if (detalle) ind.push(izq, der, petalo(b, .096, 1));
    }
  }
  const g = armar(pos, uv, ind), n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

const SECTOR = 12;
/** Las matas cercanas llevan todas sus hojas; las lejanas, menos y más anchas. A esa distancia se ven igual. */
export function detallar(matas: THREE.InstancedMesh[], { x, y, z }: THREE.Vector3): void {
  for (const m of matas) {
    const { cerca, lejos, centro } = m.userData as { cerca: THREE.BufferGeometry; lejos: THREE.BufferGeometry; centro: THREE.Vector2 }, d = Math.hypot(centro.x - x, y, centro.y - z);
    if (d < 17) m.geometry = cerca; else if (d > 19) m.geometry = lejos;
    const total = m.instanceMatrix.count; m.count = d > 36 ? Math.ceil(total * 0.6) : total;
  }
}


export type Mata = [number, number, number];
/** Cada escenario distribuye las matas. El dibujo, viento, sectores y detalle son comunes. */
export function plantar({ altura, NIVEL_AGUA }: Geografia, tiempo: THREE.IUniform<number>, clima: THREE.Texture | undefined,
  enAgua: Mata[], hierbas: Mata[], rodales: Mata[], a: () => number): THREE.InstancedMesh[] {
  const valores = clima instanceof THREE.DataTexture ? clima.image.data : undefined;
  const q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0);
  const sembrarMatas = (lugares: Mata[], cerca: THREE.BufferGeometry, lejos: THREE.BufferGeometry, tonos: string[], flor = false) => {
    const enea = !!valores && lugares === enAgua;
    // Las flores se pintan al final sobre la profundidad de la hierba. Si cada
    // pétalo escribiera profundidad, el trazo de tinta taparía la corola.
    const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, depthWrite: !flor });
    material.customProgramCacheKey = () => flor ? 'flor' : enea ? 'enea' : 'hoja';
    material.onBeforeCompile = (s: Shader) => {
      s.uniforms.uTiempo = tiempo; s.vertexShader = `uniform float uTiempo; varying vec2 vPunta;\n${s.vertexShader.replace('#include <begin_vertex>', `${VIENTO}\nvPunta = uv;`)}`;
      s.fragmentShader = `varying vec2 vPunta;\n${s.fragmentShader}`;
      if (flor) {
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          diffuseColor.rgb = vPunta.x < .5 ? vec3(.042,.14,.075) : mix(vec3(.95,.43,.065), diffuseColor.rgb, smoothstep(.09,.38,vPunta.y));
          totalEmissiveRadiance += diffuseColor.rgb * (.16 * vPunta.x);`);
      } else {
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(.36, 1.16, vPunta.y) * mix(vec3(.74, .82, .66), vec3(1.2, 1.12, 1.), vPunta.x);');
        if (enea) {
          s.vertexShader = s.vertexShader.replace('vPunta = uv;', `vPunta = uv;
            if (uv.x > 1.5 && sin(dot(instanceMatrix[3].xz,vec2(1.9,2.7))) < .42) transformed *= 0.;`);
          s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
            if (vPunta.x > 1.5 && vPunta.y > .82) {
              diffuseColor.rgb = mix(vec3(.29,.084,.025), vec3(.88,.52,.175), smoothstep(.89,.98,vPunta.y));
              totalEmissiveRadiance += diffuseColor.rgb * .12;
            }`);
        }
      }
    };
    // Por sectores, para no dibujar los que quedan fuera de la vista y simplificar los lejanos.
    const sectores = new Map<string, [THREE.Matrix4, THREE.Color][]>(), lado = flor ? SECTOR * 2 : SECTOR;
    const frio = new THREE.Color(flor ? '#bbcaff' : enea ? '#50948e' : '#398c78');
    const seco = new THREE.Color(flor ? '#ffb339' : enea ? '#c59559' : '#ac994e');
    for (const [x, z, e] of lugares) {
      const k = e * (0.75 + a() * 0.5), donde = `${Math.floor(x / lado)},${Math.floor(z / lado)}`, giro = q.setFromAxisAngle(eje, a() * 6.28);
      if (!sectores.has(donde)) sectores.set(donde, []);
      const color = new THREE.Color(tonos[Math.floor(a() * tonos.length)]).multiplyScalar(0.8 + a() * 0.4);
      if (valores) {
        const i = indicePaisaje(x, z), ocre = suave(.15, .86, (valores[i + 1] - .45 * valores[i]) / 255);
        if (flor) color.lerp(ocre > .5 ? seco : frio, .72);
        else color.lerp(frio, .42).lerp(seco, ocre * .68);
      }
      sectores.get(donde)!.push([new THREE.Matrix4().compose(new THREE.Vector3(x, Math.max(altura(x, z), NIVEL_AGUA - 0.5) - 0.05, z), giro, new THREE.Vector3(k, k, k)), color]);
    }
    return [...sectores].map(([donde, matas]) => {
      const r = new THREE.InstancedMesh(lejos, material, matas.length), [i, j] = donde.split(',').map(Number);
      r.name = flor ? 'Flores' : lugares === enAgua ? 'Juncos' : 'Hierba';
      if (flor) r.renderOrder = 1;
      r.userData = { cerca, lejos, centro: new THREE.Vector2((i + 0.5) * lado, (j + 0.5) * lado) };
      matas.forEach(([m, c], i) => { r.setMatrixAt(i, m); r.setColorAt(i, c); });
      r.receiveShadow = true;
      return r;
    });
  };
  const matas = [
    ...sembrarMatas(enAgua, mata(8, 1.75, 0.42, 0.04, 71, [[0, 1], [0.55, 0.8], [1, 0.12]], !!valores),
      mata(7, 1.75, 0.42, 0.045, 71, [[0, 1], [1, 0.12]], !!valores), ['#8a7a5c', '#6f6a62', '#a5906a', '#5c5f6e', '#7f7a6c']),
    ...sembrarMatas(hierbas, mata(7, 0.6, 0.34, 0.05, 72, [[0, 1], [0.6, 0.75], [1, 0.1]]),
      mata(6, 0.6, 0.34, 0.055, 72, [[0, 1], [1, 0.1]]), ['#3f9c86', '#2f7f78', '#58b58c', '#6a5a9c', '#3c8a94']),
  ];
  if (rodales.length) matas.push(...sembrarMatas(rodales, flores(true), flores(false), ['#ffe8a1', '#9985de', '#fff7c9'], true));
  return matas;
}
