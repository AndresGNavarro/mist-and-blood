import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { base, MODELADAS, nombreDe, SOBRE_AGUA, type Pieza } from '../reglas/escenario.ts';
import { cargarPaisaje, UV_PAISAJE } from './paisaje.ts';
import { mezcla, sembrar, suave } from './ruido.ts';
import type { Material } from './taller.ts';
import { altura } from './terreno.ts';
import { red, superficie } from './texturas.ts';
import { conHueco } from './tinta.ts';

/** Datos que el pueblo necesita después de construir: humo, luces, la campana y el agua. */
export type Salidas = { humo: THREE.Vector3[]; velas: THREE.Vector3[]; campana: THREE.Vector3; giroCampana: number; rueda: THREE.Vector3; caida: THREE.Vector3; fuego: THREE.Vector3[]; vapor: THREE.Vector3[]; puertas: THREE.Vector3[]; faroles: THREE.Vector3[]; reflejos: THREE.Vector3[] };
type Puntos = Partial<Record<'humo' | 'vela' | 'altar' | 'campana' | 'rueda' | 'caida' | 'fuego' | 'vapor' | 'farol' | 'puerta' | 'reflejo', [number, number, number][]>>;
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

const CARPETA = `${import.meta.env.BASE_URL}pueblo/`;
const FOTOS = ['paja', 'piedra', 'yeso', 'madera', 'roca', 'corteza', 'lona'] as const, SUELOS = ['lodo', 'pasto', 'empedrado'];

/** Lo que hacen `npm run edificios`, `npm run arboles` y `npm run pintar`: el modelo de cada cosa y las texturas de sus materiales. */
export type Obra = { modelo: THREE.Group; fotos: Map<string, THREE.Texture> };

export async function cargarObra(): Promise<Obra> {
  const imagenes = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), draco = new DRACOLoader(), fotos = new Map<string, THREE.Texture>();
  const foto = async (nombre: string, color = false, de = CARPETA) => {
    const t = new THREE.Texture(await imagenes.loadAsync(`${de}${nombre}.webp`)); // se descomprime fuera del hilo principal
    t.flipY = false; t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    fotos.set(nombre, t);
  };
  const modelo = (n: string) => new GLTFLoader().setDRACOLoader(draco).loadAsync(`${CARPETA}${n}.glb`);
  const [gltf, arboles] = await Promise.all([
    modelo('edificios'), modelo('arboles'), cargarPaisaje(fotos),
    ...[...FOTOS, ...SUELOS].flatMap((n) => [foto(n, true, `${CARPETA}tinta/`), foto(`${n}_relieve`, false, `${CARPETA}tinta/`)]), ...FOTOS.map((n) => foto(`${n}_brillo`)), ...SUELOS.map((n) => foto(`${n}_altura`)), foto('fleco', true), foto('ventana', true), foto('sombras'),
  ]);
  const s = fotos.get('sombras')!; s.format = THREE.RedFormat; s.wrapS = s.wrapT = THREE.ClampToEdgeWrapping; // un solo canal: ocupa la cuarta parte
  draco.dispose(); gltf.scene.add(arboles.scene);
  return { modelo: gltf.scene, fotos };
}

/** Ruido suave en 3D ya calculado: leerlo cuesta mucho menos que hacerlo en cada píxel. */
function nubes(): THREE.Data3DTexture {
  const n = 32, a = sembrar(21), t = new THREE.Data3DTexture(Uint8Array.from({ length: n ** 3 }, () => a() * 255), n, n, n);
  t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Musgo donde pega la lluvia, manchas grandes que esconden la repetición y rincones oscuros. Se calcula por píxel. */
function intemperie(musgo: number, ruido3: THREE.Data3DTexture, trepa = 0) {
  return (s: Shader) => {
    s.uniforms.uNubes = { value: ruido3 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLugar, vCielo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLugar = (modelMatrix * vec4(position, 1.)).xyz; vCielo = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vLugar, vCielo; uniform sampler3D uNubes;
      float nube(vec3 p){ return texture(uNubes, p / 32.).r; }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float grande = nube(vLugar * .75 + 7.), claro = dot(diffuseColor.rgb, vec3(.3, .6, .1));
        diffuseColor.rgb *= mix(vec3(.74, .80, .96), vec3(1.10, 1.07, 1.), smoothstep(.46, .54, grande));
        float verde = ${musgo.toFixed(2)} * smoothstep(${(0.12 - trepa).toFixed(2)}, ${(0.8 - trepa).toFixed(2)}, normalize(vCielo).y) * smoothstep(.56, .60, nube(vLugar * 1.1) * .55 + nube(vLugar * 4.7) * .28 + nube(vLugar * 17.) * .17);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.016, .070, .066), vec3(.070, .200, .150), smoothstep(.10, .16, claro)), verde);`)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        #ifdef USE_AOMAP
          reflectedLight.directDiffuse *= mix(1., ambientOcclusion, .55); reflectedLight.directSpecular *= ambientOcclusion;
        #endif`);
  };
}

/** Materiales de todo el pueblo. Los edificios y los objetos sueltos usan los mismos. Lo `techado` no cría musgo. */
export function materiales({ fotos }: Obra, tiempo: { value: number }, techado = false): Record<Material, THREE.MeshStandardMaterial> {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
  const sombras = fotos.get('sombras')!, ruido3 = nubes(); sombras.channel = 1;
  const de = (n: (typeof FOTOS)[number], relieve: number, musgo: number, o: THREE.MeshStandardMaterialParameters = {}, trepa = 0) => {
    if (techado) musgo = 0;
    const foto = (c: string) => fotos.get(c) ?? null; // cada escenario carga solo lo que usa
    const m = std({ map: foto(n), normalMap: foto(`${n}_relieve`), normalScale: new THREE.Vector2(relieve, relieve), roughnessMap: foto(`${n}_brillo`), roughness: 1, aoMap: sombras, ...o });
    const clima = foto('clima'), roble = n === 'madera' ? foto('roble') : null;
    const envejecer = intemperie(musgo, ruido3, trepa);
    m.onBeforeCompile = (s) => {
      envejecer(s);
      if (!roble) return;
      s.uniforms.uRoble = { value: roble };
      if (clima) s.uniforms.uClima = { value: clima };
      // En las vigas el primer eje UV ya sigue la fibra. El agua oscurece el pie
      // de los pilotes y pule las tablas del muelle, lejos de la madera bajo techo.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
          uniform sampler2D uRoble;
          ${clima ? `uniform sampler2D uClima; ${UV_PAISAJE}` : ''}`)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          vec3 fibra = texture2D(uRoble, vMapUv).rgb;
          float veta = smoothstep(.32, .71, fibra.r * .64 + fibra.g * .36);
          float poro = 1. - smoothstep(.2, .55, fibra.b);
          float remojo = ${clima ? 'texture2D(uClima, uvPaisaje(vLugar.xz)).r * (1. - smoothstep(.15, 1.18, vLugar.y + .34 * (fibra.g - .5)))' : '0.'};
          vec3 detalle = mix(vec3(.63,.58,.59), vec3(1.47,1.28,1.10), veta) * (1. - .25 * poro);
          diffuseColor.rgb *= ${techado ? 'mix(vec3(1.), detalle, .43 + .57 * smoothstep(.03,.22,abs(vLugar.y)))' : 'detalle'};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.48,.79,.85) + vec3(.005,.021,.023), remojo);`)
        .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, .52 - .15 * veta + .12 * poro, .22 + .64 * remojo);`);
    };
    m.customProgramCacheKey = () => `intemperie${musgo}_${trepa}${roble ? (clima ? '|muelle' : '|roble') : ''}`;
    return m;
  };
  const junco = superficie('junco'), ramitas = std({ map: junco.map });
  ramitas.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = tiempo;
    s.vertexShader = `uniform float uTiempo;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += vec2(sin(uTiempo * 1.1 + position.x * .8 + position.z), cos(uTiempo * .8 + position.z)) * vec2(.16, .07) * uv.y * uv.y;')}`;
  };
  const liso = (o: THREE.MeshStandardMaterialParameters) => std({ aoMap: sombras, ...o });
  const todos: Record<Material, THREE.MeshStandardMaterial> = {
    yeso: de('yeso', 1, 0), madera: de('madera', 1, 0.35), paja: de('paja', 1.1, 0.8, { side: THREE.DoubleSide }), piedra: de('piedra', 1.1, 0.9), roca: de('roca', 1, 0.8), corteza: de('corteza', 1.6, 0.9, { aoMap: null }, 0.6),
    fleco: std({ map: fotos.get('fleco') ?? null, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }), ventana: std({ color: '#000000', emissive: '#ffffff', emissiveMap: fotos.get('ventana'), emissiveIntensity: 1.5, roughness: 0.4 }),
    lona: de('lona', 1, 0, { side: THREE.DoubleSide }), barro: liso({ roughness: 0.62, side: THREE.DoubleSide }), brasa: std({ color: '#160703', emissive: '#ff5a18', emissiveIntensity: 1.7 }),
    hierro: liso({ color: '#2b2d30', metalness: 0.6, roughness: 0.55 }), junco: liso({ ...junco, bumpScale: 2 }), oscuro: std({ color: '#0a0908' }), hoja: std({ side: THREE.DoubleSide, roughness: 0.7 }), cera: liso({ color: '#cdbb93', emissive: '#ff9a3c', emissiveIntensity: 0.12, roughness: 0.6 }),
    rojo: std({ color: '#b3201f' }), red: std({ map: red(), alphaToCoverage: true, side: THREE.DoubleSide }), ramitas,
  };
  Object.values(todos).forEach(conHueco); // cualquiera puede quedar entre la cámara y el grupo
  return todos;
}

/** Pone cada edificio en su lugar del mapa y junta todo por material: pocas llamadas, y lo que queda fuera de la vista no se dibuja. */
export function levantar({ modelo }: Obra, piezas: Pieza[], mats: Record<Material, THREE.MeshStandardMaterial>): { fijos: THREE.Mesh[]; rueda: THREE.Mesh[]; salidas: Salidas } {
  const s: Salidas = { humo: [], velas: [], campana: new THREE.Vector3(), giroCampana: 0, rueda: new THREE.Vector3(), caida: new THREE.Vector3(), fuego: [], vapor: [], puertas: [], faroles: [], reflejos: [] };
  const lotes = new Map<Material, THREE.BufferGeometry[]>(), deRueda = new Map<Material, THREE.BufferGeometry[]>();
  const reunir = (nombre: string, m: THREE.Matrix4, suelo: number | null, en: Map<Material, THREE.BufferGeometry[]>): Puntos => {
    const raiz = modelo.getObjectByName(nombre);
    if (!raiz) throw new Error(`Falta el modelo ${nombre}: corre «npm run edificios» o «npm run arboles»`);
    for (const o of [raiz, modelo.getObjectByName(`${nombre}_ligero`)]) o?.traverse((malla) => {
      if (!(malla instanceof THREE.Mesh)) return;
      const material = (malla.material as THREE.Material).name.split('.')[0] as Material;
      if (!en.has(material)) en.set(material, []);
      en.get(material)!.push(preparar(malla.geometry, m, suelo));
    });
    return JSON.parse(raiz.userData.puntos ?? '{}') as Puntos;
  };
  for (const p of piezas) if (MODELADAS.includes(p.tipo)) {
    const y = base(p), giro = ((p.giro ?? 0) * Math.PI) / 180, m = new THREE.Matrix4().makeRotationY(giro).setPosition(p.x, y, p.z);
    const puntos = reunir(nombreDe(p), m, SOBRE_AGUA.includes(p.tipo) ? null : y, lotes), // al agua no le salpica lodo
       en = (n: keyof Puntos) => (puntos[n] ?? []).map((v) => new THREE.Vector3(...v).applyMatrix4(m));
    s.humo.push(...en('humo')); s.velas.push(...en('vela')); s.velas.unshift(...en('altar')); s.fuego.push(...en('fuego')); s.vapor.push(...en('vapor')); s.puertas.push(...en('puerta')); s.faroles.push(...en('farol')); s.reflejos.push(...en('reflejo'));
    if (puntos.campana) { s.campana = en('campana')[0]; s.giroCampana = giro; }
    if (puntos.rueda) { s.rueda = en('rueda')[0]; s.caida = en('caida')[0]; }
  }
  for (const p of piezas) if (p.tipo === 'sauce' || p.tipo === 'arbol') {
    const y = altura(p.x, p.z), e = p.escala ?? 1;
    reunir(`${p.tipo}_${p.semilla}`, new THREE.Matrix4().makeScale(e, e, e).setPosition(p.x, y, p.z), y, lotes);
  }
  reunir('rueda', new THREE.Matrix4(), null, deRueda);
  const mallas = (l: Map<Material, THREE.BufferGeometry[]>) => [...l].map(([nombre, partes]) => {
    const suma = (f: (g: THREE.BufferGeometry) => number) => partes.reduce((n, g) => n + f(g), 0);
    const malla = new THREE.BatchedMesh(partes.length, suma((g) => g.getAttribute('position').count), suma((g) => g.index!.count), mats[nombre]);
    for (const g of partes) { malla.addInstance(malla.addGeometry(g)); g.dispose(); }
    malla.name = nombre; malla.castShadow = nombre !== 'ventana'; malla.receiveShadow = true;
    return malla;
  });
  return { fijos: mallas(lotes), rueda: mallas(deRueda), salidas: s };
}

/** Lleva la geometría a su lugar, regresa las coordenadas al sentido de Three.js y oscurece lo que salpica el lodo. */
export function preparar(origen: THREE.BufferGeometry, m: THREE.Matrix4, suelo: number | null): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p = origen.getAttribute('position'), n = p.count, c = origen.getAttribute('color'), color = new Float32Array(n * 3);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal') as THREE.BufferAttribute, no = origen.getAttribute('normal');
  for (let i = 0; i < n; i++) { pos.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); nor.setXYZ(i, no.getX(i), no.getY(i), no.getZ(i)); }
  g.applyMatrix4(m);
  for (let i = 0; i < n; i++) {
    const k = suelo === null ? 1 : mezcla(0.6, 1, suave(-0.15, 1.2, pos.getY(i) - Math.min(suelo + 0.3, altura(pos.getX(i), pos.getZ(i)))));
    color.set([c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  for (const nombre of ['uv', 'uv1']) {
    const u = origen.getAttribute(nombre), v = new Float32Array(n * 2);
    if (!u) continue; // los árboles no usan el mapa de sombras: la llevan en el color
    for (let i = 0; i < n; i++) v.set([u.getX(i), 1 - u.getY(i)], i * 2);
    g.setAttribute(nombre, new THREE.BufferAttribute(v, 2));
  }
  g.setIndex(origen.index);
  return g;
}
