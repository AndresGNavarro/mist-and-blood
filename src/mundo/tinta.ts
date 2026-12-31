import * as THREE from 'three';

/** El color de la línea. También es lo más oscuro que llega a verse. */
export const TINTA = new THREE.Color('#05070d');
const MAX = 4; // personajes que abren hueco en lo que los tapa
const vistos = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, arriba = { value: new THREE.Vector3(0, 1, 0) }, marco = { value: new THREE.Vector4(1, 1, 1, 1) };
/** Dónde hay una criatura a medio salir de la niebla, y en `w`, cuánto le falta para verse: ahí no se dibuja la línea. En `y`, cuánta niebla hay delante de lo que tiene detrás. */
export const velados = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) };
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Cambia la luz de todos los materiales de la página: tres escalones, sombra azul y brillos duros. Se llama antes de crear la escena. */
export function dibujarConTinta(): void {
  const C = THREE.ShaderChunk as Record<string, string>;
  if (C.escalones) return;
  C.metalnessmap_fragment += '\nmetalnessFactor *= .2; // el metal también se pinta por escalones';
  C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )', `texture2D( map, vMapUv
  #if defined(PERSONAJE) && !defined(PINTADO)
    , 1.3 // sin el grano fino, que por escalones se vuelve ruido
  #endif
  )`);
  C.escalones = /* glsl */ `{
    vec3 propio = max(diffuseColor.rgb, vec3(.006)), llega = totalDiffuse / propio; const vec3 GRIS = vec3(.3, .55, .15);
    float cuanta = dot(llega, GRIS);
    #ifdef TIEMBLA
      cuanta *= 1. + tiembla; // la orilla de la luz sigue la forma del suelo
    #endif
    #ifdef PERSONAJE
      #ifdef PINTADO
        propio *= .68;
      #else
        float gris = pow(dot(propio, GRIS), 1. / 2.2), n = gris * 9.; // a quien trae textura realista se le junta el color en manchas
        propio *= mix(1., pow(max((floor(n) + smoothstep(.4, .6, fract(n))) / 9., .06) / max(gris, .02), 2.2), .85);
        propio = max(mix(vec3(dot(propio, GRIS)), propio, 1.45), 0.) * 2.1;
      #endif
      cuanta = max(cuanta, .26); // nadie del grupo se pierde en la sombra
    #endif
    float media = smoothstep(.085, .105, cuanta), clara = smoothstep(.24, .27, cuanta), viva = smoothstep(.62, .68, cuanta);
    vec3 tono = mix(vec3(.34, .66, 1.05), llega / max(dot(llega, GRIS), .001), smoothstep(.05, .30, cuanta) * .85);
    vec3 pintado = propio * tono * (.22 + .28 * media + .55 * clara + .70 * viva);
    pintado += tono * smoothstep(.12, .15, dot(totalSpecular, GRIS)) * .10;
    #ifdef PERSONAJE
      vec3 contraluz = normalize((viewMatrix * vec4(-.55, .55, -.62, 0.)).xyz);
      float canto = 1. - saturate(dot(normal, normalize(vViewPosition)));
      float orientacion = dot(normal, contraluz);
      #if defined(TELA_BALUARTE) || defined(TELA_CRONISTA) || defined(TELA_BALLESTERA) || defined(TELA_VELADA)
        // El paño comparte el atlas con los metales. Solo recibe luz difusa en los pliegues.
        float tela = smoothstep(.75, .86, roughnessFactor) * (1. - smoothstep(.01, .05, metalnessFactor));
        vec3 mate = pintado + propio * (.15 + .70 * smoothstep(.46, .96, canto));
        #if defined(TELA_CRONISTA) || defined(TELA_BALLESTERA) || defined(TELA_VELADA)
          // Luz rasante para leer los pliegues de las telas desde el tablero.
          float pliegue = dot(normal, normalize((viewMatrix * vec4(-.9, .32, .24, 0.)).xyz));
          mate *= .67 + .68 * smoothstep(-.58, .82, pliegue);
        #endif
      #endif
      #ifdef HEROE
        // Luz de recorte en dos tintas. La cara frontal conserva el color propio de cada héroe.
        float filo = smoothstep(.56, .65, canto);
        float calido = smoothstep(.05, .32, orientacion);
        vec3 reflejo = mix(vec3(.075, .335, .43), vec3(.76, .375, .108), calido);
        pintado += reflejo * filo * smoothstep(.10, .32, abs(orientacion)) * .58;
        pintado += propio * vec3(.09, .145, .18) * (1. - clara * viva);
      #else
        pintado += vec3(.22, .70, .78) * smoothstep(.54, .60, canto) * smoothstep(.15, .30, orientacion) * .5;
      #endif
      #if defined(TELA_BALUARTE) || defined(TELA_CRONISTA) || defined(TELA_BALLESTERA) || defined(TELA_VELADA)
        pintado = mix(pintado, mate, tela);
      #endif
    #endif
    outgoingLight = pintado + totalEmissiveRadiance;
  }`;
  // Va antes de lo que cada material ajusta por su cuenta, para no borrárselo.
  for (const m of [THREE.ShaderLib.standard, THREE.ShaderLib.physical]) m.fragmentShader = m.fragmentShader.replace('#include <opaque_fragment>', '#include <escalones>\n#include <opaque_fragment>');
}

/** Abre un hueco en lo que se interponga entre la cámara y el grupo: techos, ramas y muros altos. */
export function conHueco<M extends THREE.Material>(m: M): M {
  const antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s: Shader, r) => {
    antes(s, r); Object.assign(s.uniforms, { uVistos: vistos, uArriba: arriba, uMarco: marco });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uVistos[${MAX}]; uniform vec3 uArriba; uniform vec4 uMarco;`).replace('#include <clipping_planes_fragment>', /* glsl */ `#include <clipping_planes_fragment>
      float fondo = 1. / gl_FragCoord.w; vec3 aqui = vec3((gl_FragCoord.xy * uMarco.xy - 1.) * uMarco.zw * fondo, -fondo); // del propio píxel: en las orillas, vViewPosition se sale del triángulo
      for (int i = 0; i < ${MAX}; i++) {
        vec3 pies = uVistos[i].xyz, medio = pies + uArriba;
        if (uVistos[i].w < .01 || aqui.z < pies.z + .4 || dot(aqui - pies, uArriba) < 1.6) continue;
        vec2 d = (aqui.xy / aqui.z - medio.xy / medio.z) * medio.z; float g = atan(d.y, d.x);
        if (length(d) < uVistos[i].w * (1.55 + .10 * sin(g * 5.) + .06 * sin(g * 11. + 2.))) discard;
      }`);
  };
  m.customProgramCacheKey = () => `${clave()}|hueco`;
  return m;
}
/** Dónde está cada quien en este cuadro. `cuanto` va de 0, sin huecos, a 1. */
export function abrirHuecos(camara: THREE.PerspectiveCamera, pies: THREE.Vector3[], cuanto: number, ancho: number, alto: number): void {
  const p = camara.projectionMatrix.elements; marco.value.set(2 / ancho, 2 / alto, 1 / p[0], 1 / p[5]);
  const v = new THREE.Vector3(); arriba.value.set(0, 1, 0).transformDirection(camara.matrixWorldInverse);
  vistos.value.forEach((w, i) => { if (pies[i]) { v.copy(pies[i]).applyMatrix4(camara.matrixWorldInverse); w.set(v.x, v.y, v.z, cuanto); } else w.w = 0; });
}

const contornos: Partial<Record<'lisa' | 'niebla', THREE.MeshBasicMaterial>> = {};
/** El contorno: el mismo cuerpo visto por dentro y un poco más ancho. Mide lo mismo en pantalla a cualquier distancia. */
function linea(niebla: boolean): THREE.MeshBasicMaterial {
  const cual = niebla ? 'niebla' : 'lisa', hecha = contornos[cual]; if (hecha) return hecha;
  const contorno = contornos[cual] = new THREE.MeshBasicMaterial({ color: TINTA, side: THREE.BackSide, fog: niebla });
  contorno.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec2 fuera = normalize(normalize(normalMatrix * objectNormal).xy + 1e-5); gl_Position.xy += fuera * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.) * .0032 * gl_Position.w;');
  };
  return contorno;
}

/** Viste a un personaje para este estilo: luz propia de personaje y una línea de tinta alrededor. Con `pintura`, cambia su textura por la ilustrada. Con `niebla`, la línea también se pierde a lo lejos. */
export function entintar(modelo: THREE.Object3D, pintura?: THREE.Texture, heroe = false, niebla = false): void {
  const mallas: THREE.Mesh[] = []; modelo.traverse((o) => { if (o instanceof THREE.Mesh) mallas.push(o); });
  for (const o of mallas) {
    const m = o.material as THREE.MeshStandardMaterial; m.defines = { ...m.defines, PERSONAJE: '', ...(heroe ? { HEROE: '' } : {}), ...(pintura && m.map ? { PINTADO: '' } : {}) };
    if (m.name === 'baluarte' && m.roughnessMap) m.defines.TELA_BALUARTE = '';
    if (m.name === 'ballestera' && m.roughnessMap) m.defines.TELA_BALLESTERA = '';
    if (m.name === 'cronista' && m.roughnessMap) m.defines.TELA_CRONISTA = '';
    if (m.name === 'velada' && m.roughnessMap) m.defines.TELA_VELADA = '';
    if (pintura && m.map) { pintura.channel = m.map.channel; m.map = pintura; m.normalScale.setScalar(0.45); }
    m.needsUpdate = true;
    if (m.name === 'luz') { m.transparent = true; m.depthWrite = false; m.emissiveIntensity = 1.6; continue; } // lo que es pura luz no lleva línea
    const c = o instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(o.geometry, linea(niebla)) : new THREE.Mesh(o.geometry, linea(niebla));
    if (c instanceof THREE.SkinnedMesh && o instanceof THREE.SkinnedMesh) c.bind(o.skeleton, o.bindMatrix);
    c.frustumCulled = o.frustumCulled; if (o instanceof THREE.SkinnedMesh && c instanceof THREE.SkinnedMesh) c.boundingSphere = o.boundingSphere;
    c.name = o.name; c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); o.parent!.add(c);
  }
}
