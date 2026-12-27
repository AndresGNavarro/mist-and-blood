import * as THREE from 'three';
import datos from '../datos/escenarios/junquera.json';
import { ocupa, piezas, SOBRE_AGUA, type Pieza } from '../reglas/escenario.ts';
import { indicePaisaje, UV_PAISAJE } from './paisaje.ts';
import { capas, sembrar, suave } from './ruido.ts';
import { armar } from './taller.ts';
import { alArroyo, alCamino, altura, enMuelle, enPlaza, enPuente, lago, NIVEL_AGUA } from './terreno.ts';
import { ondas } from './texturas.ts';

export const tiempo = { value: 0 };
type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };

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

export function agua(rueda: THREE.Vector3, cielo: THREE.Texture, fotos: Map<string, THREE.Texture>): THREE.Mesh {
  const g = malla(420, 1.1, [-50, 36], [-54, 33]).geo(() => NIVEL_AGUA), p = g.getAttribute('position'), extra = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), l = lago(x, z), rapido = (1 - suave(-3, 2, l)) * (1 - suave(3, 6, alArroyo(x, z)));
    extra.set([NIVEL_AGUA - altura(x, z), rapido * (0.5 + 0.5 * (1 - suave(1, 7, Math.hypot(x - rueda.x - 1.5, z - rueda.z))))], i * 2);
  }
  g.setAttribute('extra', new THREE.BufferAttribute(extra, 2));
  const material = new THREE.MeshStandardMaterial({ color: '#1f5a68', roughness: 0.13, metalness: 0.45, transparent: true, envMap: cielo, envMapIntensity: 0.55 });
  if (fotos.has('clima')) material.defines = { ...material.defines, PAISAJE: 1 };
  material.onBeforeCompile = (s: Shader) => {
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
      .replace('#include <opaque_fragment>', 'outgoingLight /= 1. + 1.5 * outgoingLight; // brillo contenido: el cielo está cubierto\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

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

/** Juncos en las orillas y hierba seca en el resto. */
export function vegetacion(clima?: THREE.Texture): THREE.InstancedMesh[] {
  const valores = clima instanceof THREE.DataTexture ? clima.image.data : undefined;
  const a = sembrar(70), juncos: [number, number, number][] = [], hierbas: [number, number, number][] = [], arena = (x: number, z: number) => alCamino(x, z) > 1.7 && enPlaza(x, z) > 1.04 && !enPuente(x, z) && !enMuelle(x, z) && !piezas.some((p) => ocupa(p, x, z, ['casa', 'casona', 'molino', 'cordeleria'].includes(p.tipo) ? 0.5 : 0.1));
  const [mx, mz] = datos.limites.x;
  for (let i = 0; i < 46000 && juncos.length < 3500; i++) {
    const x = mx - 22 + a() * (mz - mx + 52), z = -64 + a() * 100, l = lago(x, z), arroyo = alArroyo(x, z), grupo = capas(x * 0.13 + 5, z * 0.13);
    const enBorde = l > -2.4 && l < 1.3 && grupo > 0.36, isla = l > 4 && l < 26 && capas(x * 0.075 + 60, z * 0.16) > 0.64, ribera = arroyo > 1.7 && arroyo < 3.6 && l < 0 && grupo > 0.5, loma = z > 17 && l < 0 && grupo > 0.56 && a() > 0.55;
    if ((enBorde || isla || ribera || loma) && (l > 0 || arena(x, z)) && !(enMuelle(x, z) || (Math.hypot(x - 21, z - 9.4) < 2.4))) juncos.push([x, z, enBorde || isla ? 1 : 0.72]);
  }
  for (let i = 0; i < 80000 && hierbas.length < 3500; i++) { // más baja y rala junto a los caminos
    const x = mx - 12 + a() * (mz - mx + 20), z = -46 + a() * 82, c = alCamino(x, z);
    if (lago(x, z) < -1.2 && alArroyo(x, z) > 2.3 && c > 1.45 + a() * 1.3 && capas(x * 0.55, z * 0.55) > 0.33 && arena(x, z)) hierbas.push([x, z, 0.5 + 0.5 * suave(1.5, 4.5, c) + 0.35 * suave(0.5, 0.75, capas(x * 0.2 + 30, z * 0.2))]);
  }
  const flotan = piezas.filter((p) => SOBRE_AGUA.includes(p.tipo)), enAgua = juncos.filter(([x, z]) => !flotan.some((p) => ocupa(p, x, z, 0.5))); // que no atraviesen la cubierta
  const q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0);
  const sembrarMatas = (lugares: typeof juncos, cerca: THREE.BufferGeometry, lejos: THREE.BufferGeometry, tonos: string[], flor = false) => {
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
  const rodales: typeof hierbas = [];
  if (valores) {
    // Se reservan las rutas, los pasos de madera y las siluetas de la portada.
    const azar = sembrar(513);
    for (let i = 0; i < 3200; i++) {
      const cima = i < 440, x = cima ? -13 + azar() * 20 : -42 + azar() * 64, z = cima ? 38 + azar() * 16 : -42 + azar() * 72;
      const k = indicePaisaje(x, z), grupo = valores[k + 3] / 255;
      if (grupo < .53 || azar() > grupo || valores[k + 2] > 150) continue;
      if (cima && datos.portada.heroes.some(h => Math.hypot(x - h.x, z - h.z) < 1.2)) continue;
      if (!cima && (lago(x, z) > -1 || alArroyo(x, z) < 2.55 || !arena(x, z))) continue;
      if (cima) hierbas.push([x, z, .65 + azar() * .54]);
      if (cima && azar() < .48) continue;
      rodales.push([x, z, .58 + .4 * grupo]);
      if (!cima && grupo > .93) {
        const u = x + azar() * 1.1 - .55, v = z + azar() * 1.1 - .55;
        if (lago(u, v) < -1 && alArroyo(u, v) > 2.55 && arena(u, v)) rodales.push([u, v, .61 + .23 * azar()]);
      }
    }
  }
  const matas = [
    ...sembrarMatas(enAgua, mata(8, 1.75, 0.42, 0.04, 71, [[0, 1], [0.55, 0.8], [1, 0.12]], !!valores),
      mata(7, 1.75, 0.42, 0.045, 71, [[0, 1], [1, 0.12]], !!valores), ['#8a7a5c', '#6f6a62', '#a5906a', '#5c5f6e', '#7f7a6c']),
    ...sembrarMatas(hierbas, mata(7, 0.6, 0.34, 0.05, 72, [[0, 1], [0.6, 0.75], [1, 0.1]]),
      mata(6, 0.6, 0.34, 0.055, 72, [[0, 1], [1, 0.1]]), ['#3f9c86', '#2f7f78', '#58b58c', '#6a5a9c', '#3c8a94']),
  ];
  if (rodales.length) matas.push(...sembrarMatas(rodales, flores(true), flores(false), ['#ffe8a1', '#9985de', '#fff7c9'], true));
  return matas;
}

/** Humo de chimeneas, niebla baja y salpicaduras del molino en un solo dibujo. */
export function vapores(humo: THREE.Vector3[], caida: THREE.Vector3, caldero: THREE.Vector3[] = []): THREE.Points {
  const a = sembrar(80), pos: number[] = [], dato: number[] = [];
  const poner = (p: THREE.Vector3, tipo: number, n: number) => { for (let i = 0; i < n; i++) { pos.push(p.x, p.y, p.z); dato.push(tipo, i / n + a() * 0.05, a()); } };
  humo.forEach((p) => poner(p, 0, 9)); caldero.forEach((p) => poner(p, 3, 7));
  for (let i = 0; i < 40; i++) { const x = -30 + a() * 75, z = -62 + a() * 66; if (lago(x, z) > -6 || z < -34) poner(new THREE.Vector3(x, 0.5 + a() * 1.1, z), 1, 1); }
  poner(new THREE.Vector3(caida.x + 1.4, NIVEL_AGUA + 0.1, caida.z), 2, 26);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('dato', new THREE.Float32BufferAttribute(dato, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTiempo: tiempo, uAlto: { value: 900 }, uBruma: { value: new THREE.Color('#3d7480') } },
    vertexShader: /* glsl */ `attribute vec3 dato; uniform float uTiempo, uAlto; varying float vAlfa, vGiro; varying vec2 vNivel;
      void main(){ vec3 p = position; float t, talla; vNivel = vec2(9., 0.); vGiro = dato.z * 6.28;
        if (dato.x < .5) { t = fract(dato.y + uTiempo * .06); p += vec3(t*t*2.6 + sin(t*7. + dato.z*6.)*.22, t*4.4, -t*.9); talla = .55 + t*2.5; vAlfa = .34 * smoothstep(0., .12, t) * (1.-t); }
        else if (dato.x < 1.5) { t = uTiempo * .02 + dato.z * 9.; p += vec3(sin(t)*5., 0., cos(t*.7)*2.); talla = 15. + dato.z * 11.; vAlfa = .25; vNivel = vec2(p.y + .45, talla * viewMatrix[1][1]); }
        else if (dato.x > 2.5) { t = fract(dato.y + uTiempo * .16); p += vec3(t*.5 + sin(t*6. + dato.z*6.)*.08, t*1.5, -t*.15); talla = .28 + t*.9; vAlfa = .26 * smoothstep(0., .15, t) * (1.-t); }
        else { t = fract(dato.y + uTiempo * .9); float g = dato.z * 6.28; p += vec3(cos(g)*t*.95, sin(t*3.14)*.55*dato.z, sin(g)*t*.7); talla = .25 + t*.7; vAlfa = .42*(1.-t); }
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(talla * uAlto / -v.z, 700.); vAlfa *= smoothstep(1.5, 6., -v.z); }`,
    fragmentShader: /* glsl */ `varying float vAlfa, vGiro; varying vec2 vNivel; uniform vec3 uBruma;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
      void main(){ vec2 u = gl_PointCoord - .5; float c = cos(vGiro), s = sin(vGiro); vec2 q = mat2(c,-s,s,c) * u; bool banco = vNivel.y > 0.; // los bancos del lago son jirones tendidos, no bolas
        vec2 e = banco ? vec2(u.x, u.y * 3.6 + .30 * (r(vec2(u.x * 7. + vGiro * 5., vGiro)) - .5)) : u * 1.7 + .5 * (vec2(r(q * 5. + vGiro), r(q * 5. + 7.3)) - .5); // el humo se deshilacha
        float n = banco ? r(vec2(u.x * 8., u.y * 26.) + vGiro * 3.) * .65 + r(vec2(u.x * 19., u.y * 60.) + vGiro) * .35 : r(q*4.5 + vGiro*3.);
        float a = smoothstep(.30, .36, smoothstep(.5, .08, length(e)) * (banco ? .12 + 1.15 * n : .35 + .9 * n)) * .8; a *= smoothstep(0., 2.6, vNivel.x - u.y * vNivel.y); // la niebla se apoya en el agua sin cortarse
        gl_FragColor = vec4(uBruma, a * vAlfa); }`,
  });
  const puntos = new THREE.Points(g, m); puntos.frustumCulled = false; puntos.renderOrder = 3;
  return puntos;
}

/** Agua que cae del canal sobre la rueda. */
export function cascada(p: THREE.Vector3): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], ind: number[] = [], n = 20;
  for (let i = 0; i <= n; i++) { const t = i / n, a = 0.15 + t * 1.75, r = 2.72 + t * 0.2, x = Math.sin(a) * r - 0.5, y = Math.cos(a) * r - 2.75 - t * t * 1.35; for (let k = 0; k <= 6; k++) { pos.push(x, y, (k / 6 - 0.5) * (0.8 + t * 0.3)); uv.push(k / 6, t); } if (i) for (let k = 0; k < 6; k++) { const b = (i - 1) * 7 + k; ind.push(b, b + 7, b + 1, b + 1, b + 7, b + 8); } }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTiempo: tiempo }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTiempo; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
      void main(){ float v = r(vec2(vUv.x*16., vUv.y*4. - uTiempo*3.4))*.6 + r(vec2(vUv.x*34., vUv.y*9. - uTiempo*5.2))*.4; float a = smoothstep(.36 , .8, v) * smoothstep(0.,.12,vUv.x) * smoothstep(1.,.88,vUv.x); gl_FragColor = vec4(mix(vec3(.3,.35,.39), vec3(.66,.71,.74), v), a * .6); }` });
  const malla = new THREE.Mesh(armar(pos, uv, ind), m); malla.position.copy(p); malla.renderOrder = 2;
  return malla;
}

/** Luz de ventanas en el agua. `puntos` trae, por cada una, su lugar y otro punto un metro hacia afuera. La mancha queda donde el agua la reflejaría para quien mira. */
export function reflejos(puntos: THREE.Vector3[]): THREE.Mesh {
  const luz: number[] = [], fuera: number[] = [], esquina: number[] = [], ind: number[] = [];
  for (let i = 0; i < puntos.length; i += 2) {
    const p = puntos[i], n = puntos[i + 1].clone().sub(p), b = i * 2;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { luz.push(p.x, p.y, p.z); fuera.push(n.x, n.y, n.z); esquina.push(u, v, i); }
    ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(luz, 3)); g.setAttribute('fuera', new THREE.Float32BufferAttribute(fuera, 3)); g.setAttribute('esquina', new THREE.Float32BufferAttribute(esquina, 3)); g.setIndex(ind);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTiempo: tiempo, uNivel: { value: NIVEL_AGUA } },
    vertexShader: /* glsl */ `attribute vec3 fuera, esquina; uniform float uNivel; varying vec3 vMancha; varying float vFuerza;
      void main(){ vec2 a = cameraPosition.xz - position.xz; float lejos = length(a), alto = position.y - uNivel, ojo = max(cameraPosition.y - uNivel, .3); vec2 d = a / lejos;
        float sitio = lejos * alto / (alto + ojo), largo = clamp(sitio * .9, .8, 3.6), s = sitio + (esquina.y - .42) * largo;
        vec2 p = position.xz + d * s + vec2(-d.y, d.x) * esquina.x * .85;
        vMancha = vec3(esquina.x, esquina.y * largo, esquina.y); float rasante = 1. - ojo / length(vec2(lejos, ojo));
        vFuerza = smoothstep(.05, .45, dot(normalize(fuera.xz), d)) * mix(.12, .75, rasante * rasante) * (.85 + .15 * sin(esquina.z * 7.));
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x, uNivel + .03, p.y, 1.); }`,
    fragmentShader: /* glsl */ `varying vec3 vMancha; varying float vFuerza; uniform float uTiempo;
      void main(){ float o = .6 * sin(vMancha.y * 8.3 + uTiempo * 1.2) + .4 * sin(vMancha.y * 14.7 - uTiempo * 1.9 + vMancha.x * 2.); float x = abs(vMancha.x + o * .26);
        float a = smoothstep(.95, .1, x) * smoothstep(0., .22, vMancha.z) * smoothstep(1., .4, vMancha.z) * (.62 + .38 * o) * vFuerza; gl_FragColor = vec4(vec3(1., .43, .11) * a, a); }`,
  });
  const r = new THREE.Mesh(g, m); r.frustumCulled = false; r.renderOrder = 2;
  return r;
}

/** El casco oscuro que se refleja alrededor de lo que flota, para que se vea metido en el agua. */
export function calado({ x, z, giro = 0, largo = 1, ancho = 1 }: Pieza): THREE.Mesh {
  const borde = 3, m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTiempo: tiempo, uMedio: { value: new THREE.Vector2(largo / 2 - 0.7, ancho / 2 - 0.5) } },
    vertexShader: 'varying vec2 vPlano; void main(){ vPlano = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vPlano; uniform vec2 uMedio; uniform float uTiempo;
      void main(){ vec2 q = abs(vPlano) - uMedio; float d = length(max(q, 0.)) + .1 * sin(vPlano.x * 1.3 + vPlano.y * .8 + uTiempo * 1.1) + .07 * sin(vPlano.y * 2.1 - vPlano.x * .9 - uTiempo * 1.6);
        gl_FragColor = vec4(.008, .011, .014, .78 * smoothstep(2.4, .1, d)); }`,
  });
  const r = new THREE.Mesh(new THREE.PlaneGeometry(largo + borde * 2, ancho + borde * 2).rotateX(-Math.PI / 2), m);
  r.position.set(x, NIVEL_AGUA + 0.02, z); r.rotation.y = (giro * Math.PI) / 180; r.renderOrder = 1;
  return r;
}

export function lluvia(): THREE.LineSegments {
  const n = 850, a = sembrar(85), pos = new Float32Array(n * 6), punta = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [a() * 44, a() * 20, a() * 44]; pos.set([...p, ...p], i * 6); punta[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('punta', new THREE.BufferAttribute(punta, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTiempo: tiempo, uCentro: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */ `attribute float punta; uniform float uTiempo; uniform vec3 uCentro; varying float vA; void main(){ vec3 p = position; p.y -= uTiempo * 15.; p = mod(p - uCentro + vec3(22.,10.,22.), vec3(44.,20.,44.)) - vec3(22.,10.,22.) + uCentro; p += punta * vec3(.03, .42, .0); vec4 v = modelViewMatrix * vec4(p, 1.); vA = .2 * smoothstep(1.5, 5., -v.z) * smoothstep(34., 12., -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(.6,.65,.7, vA); }' });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 4;
  return l;
}
