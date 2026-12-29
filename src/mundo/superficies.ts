import * as THREE from 'three';
import { cargarPaisaje, UV_PAISAJE } from './paisaje.ts';
import { sembrar } from './ruido.ts';
import type { Material } from './taller.ts';
import { red, superficie } from './texturas.ts';
import { conHueco } from './tinta.ts';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

const CARPETA = `${import.meta.env.BASE_URL}pueblo/`;
const FOTOS = ['paja', 'piedra', 'yeso', 'madera', 'roca', 'corteza', 'lona'] as const, SUELOS = ['lodo', 'pasto', 'empedrado'];

/** Biblioteca de texturas compartida. El clima y la oclusión corresponden a cada escenario. */
export async function cargarSuperficies(carpeta: string, conSombras = true): Promise<Map<string, THREE.Texture>> {
  const imagenes = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), fotos = new Map<string, THREE.Texture>();
  const foto = async (nombre: string, color = false, de = CARPETA) => {
    const t = new THREE.Texture(await imagenes.loadAsync(`${de}${nombre}.webp`)); // se descomprime fuera del hilo principal
    t.flipY = false; t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    fotos.set(nombre, t);
  };
  await Promise.all([cargarPaisaje(fotos, false, carpeta),
    ...[...FOTOS, ...SUELOS].flatMap((n) => [foto(n, true, `${CARPETA}tinta/`), foto(`${n}_relieve`, false, `${CARPETA}tinta/`)]), ...FOTOS.map((n) => foto(`${n}_brillo`)), ...SUELOS.map((n) => foto(`${n}_altura`)), foto('fleco', true), foto('ventana', true), conSombras ? foto('sombras') : null,
  ]);
  if (conSombras) {
    const s = fotos.get('sombras')!;
    s.format = THREE.RedFormat; s.wrapS = s.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    const blanco = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat);
    blanco.needsUpdate = true; fotos.set('sombras', blanco);
  }
  return fotos;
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
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLugar, vCielo;').replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 localAlMundo = modelMatrix;
        #ifdef USE_INSTANCING
          localAlMundo *= instanceMatrix;
        #endif
        vLugar = (localAlMundo * vec4(position, 1.)).xyz; vCielo = mat3(localAlMundo) * normal;`);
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
export function materiales({ fotos }: { fotos: Map<string, THREE.Texture> }, tiempo: { value: number }, techado = false): Record<Material, THREE.MeshStandardMaterial> {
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
      if (n === 'madera' || n === 'corteza') {
        // Reducir la veta a tres valores grandes mantiene legibles la silueta y los herrajes.
        const tronco = n === 'corteza';
        const fondo = tronco ? 'vec3(.086, .068, .071)' : 'vec3(.24, .135, .082)';
        const mezcla = tronco ? '.80' : techado ? '.30' : '.61';
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', /* glsl */ `
          float vetaLuz = dot(diffuseColor.rgb, vec3(.3, .6, .1));
          vec3 tinte = ${fondo} * (.55 + .45 * smoothstep(.036, .068, vetaLuz) + .38 * smoothstep(.16, .21, vetaLuz));
          diffuseColor.rgb = mix(diffuseColor.rgb, tinte, ${mezcla});
          #include <normal_fragment_begin>`);
      }
      if (n === 'paja' || n === 'piedra') {
        // Unificar tejados y sillares sin tapar el dibujo de las juntas.
        const paja = n === 'paja';
        const fondo = paja ? 'vec3(.16, .125, .09)' : 'vec3(.185, .175, .17)';
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', /* glsl */ `
          float valor = dot(diffuseColor.rgb, vec3(.3, .6, .1));
          vec3 plano = ${fondo} * (.36 + .47 * smoothstep(.018, .072, valor) + .45 * smoothstep(.16, .26, valor));
          diffuseColor.rgb = mix(diffuseColor.rgb, plano, ${paja ? '.70' : '.38'});
          #include <normal_fragment_begin>`);
      }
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
    m.customProgramCacheKey = () => `intemperie${n}_${techado}_${musgo}_${trepa}${roble ? (clima ? '|muelle' : '|roble') : ''}`;
    return m;
  };
  const junco = superficie('junco'), ramitas = std({ map: junco.map });
  ramitas.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = tiempo;
    s.vertexShader = `uniform float uTiempo;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += vec2(sin(uTiempo * 1.1 + position.x * .8 + position.z), cos(uTiempo * .8 + position.z)) * vec2(.16, .07) * uv.y * uv.y;')}`;
  };
  const liso = (o: THREE.MeshStandardMaterialParameters) => std({ aoMap: sombras, ...o });
  const todos: Record<Material, THREE.MeshStandardMaterial> = {
    yeso: de('yeso', 1, 0), madera: de('madera', 0.22, 0.35), paja: de('paja', 0.24, 0.46, { side: THREE.DoubleSide }),
    piedra: de('piedra', 0.46, 0.9), roca: de('roca', 1, 0.8), corteza: de('corteza', 0.32, 0.9, { aoMap: null }, 0.6),
    forja: std({}),
    fleco: std({ map: fotos.get('fleco') ?? null, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }), ventana: std({ color: '#000000', emissive: '#ffffff', emissiveMap: fotos.get('ventana'), emissiveIntensity: 1.5, roughness: 0.4 }),
    lona: de('lona', 1, 0, { side: THREE.DoubleSide }), barro: liso({ roughness: 0.62, side: THREE.DoubleSide }), brasa: std({ color: '#160703', emissive: '#ff5a18', emissiveIntensity: 1.7 }),
    hierro: liso({ color: '#2b2d30', metalness: 0.6, roughness: 0.55 }), junco: liso({ ...junco, bumpScale: 2 }), oscuro: std({ color: '#0a0908' }), hoja: std({ side: THREE.DoubleSide, roughness: 0.7 }), cera: liso({ color: '#cdbb93', emissive: '#ff9a3c', emissiveIntensity: 0.12, roughness: 0.6 }),
    rojo: std({ color: '#b3201f' }), red: std({ map: red(), alphaToCoverage: true, side: THREE.DoubleSide }), ramitas,
  };
  // Metal pintado por caras. Los remaches y cintas comparten una sola malla en el bosque.
  todos.forja.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vForja;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvForja = normal;');
    s.fragmentShader = 'varying vec3 vForja;\n' + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      float cara = dot(normalize(vForja), normalize(vec3(-.74, .76, .36)));
      outgoingLight = diffuseColor.rgb * (.45 + .40 * smoothstep(-.31, -.25, cara) + .45 * smoothstep(.32, .38, cara));
      outgoingLight += vec3(.07, .11, .15) * smoothstep(.77, .82, cara);
      #include <opaque_fragment>`);
  };
  todos.forja.customProgramCacheKey = () => 'forja';
  todos.brasa.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      #ifdef VIDRIO
        float radio = length((vUv - vec2(.5, .43)) * vec2(.68, 1.));
        totalEmissiveRadiance *= mix(vec3(.55, .28, .16), vec3(1.1, 1.47, 2.), 1. - smoothstep(.10, .65, radio));
      #endif`);
  };
  Object.values(todos).forEach(conHueco); // cualquiera puede quedar entre la cámara y el grupo
  return todos;
}
