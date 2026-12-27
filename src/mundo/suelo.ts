import * as THREE from 'three';
import { ocupa, piezas } from '../reglas/escenario.ts';
import { malla, tiempo } from './ambiente.ts';
import type { Obra } from './edificios.ts';
import { UV_PAISAJE } from './paisaje.ts';
import { capas, limitar, mezcla, ruido, sembrar, suave } from './ruido.ts';
import type { Taller } from './taller.ts';
import { alArroyo, alCamino, altura, enMuelle, enPlaza, enPuente, lago, NIVEL_AGUA } from './terreno.ts';

const X0 = -52, Z0 = -52, LX = 84, LZ = 84, NX = 672, NZ = 672; // el mapa de control cubre 84 × 84 m, a 12.5 cm por punto
const casas = piezas.filter((p) => ['casa', 'casona', 'molino', 'capilla', 'cordeleria', 'ahumadero', 'atalaya'].includes(p.tipo)).map((p) => { const r = ((p.giro ?? 0) * Math.PI) / 180; return { x: p.x, z: p.z, c: Math.cos(r), s: Math.sin(r), l: p.largo! / 2, a: p.ancho! / 2 }; });

/** Metros hasta el muro más cercano; negativo adentro. */
function aCasa(x: number, z: number): number {
  let mejor = 9;
  for (const { x: cx, z: cz, c, s, l, a } of casas) {
    const dx = x - cx, dz = z - cz; if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
    const u = Math.abs(dx * c - dz * s) - l, v = Math.abs(dx * s + dz * c) - a;
    mejor = Math.min(mejor, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)));
  }
  return mejor;
}

/** Guarda una función del mapa cada tantos metros y la lee entre esos puntos: mucho más rápido que volver a calcularla. */
function rejilla(paso: number, f: (x: number, z: number) => number): (x: number, z: number) => number {
  const n = LX / paso + 1, filas = LZ / paso + 1, v = new Float32Array(n * filas);
  for (let j = 0; j < filas; j++) for (let i = 0; i < n; i++) v[j * n + i] = f(X0 + i * paso, Z0 + j * paso);
  return (x, z) => {
    const u = limitar((x - X0) / paso, 0, n - 1.001), w = limitar((z - Z0) / paso, 0, filas - 1.001), i = Math.floor(u), j = Math.floor(w), k = j * n + i;
    return mezcla(mezcla(v[k], v[k + 1], u - i), mezcla(v[k + n], v[k + n + 1], u - i), w - j);
  };
}

const VUELTA = [[0.42, 0], [-0.42, 0], [0, 0.42], [0, -0.42]];
/** Mapa de control: distancia al centro del camino, cuánta hierba (en negativo, cuánto empedrado), hasta qué altura llega el agua y sombra bajo las cosas. */
function control(): THREE.DataTexture {
  const dato = new Uint16Array(NX * NZ * 4), media = THREE.DataUtils.toHalfFloat, via = rejilla(0.2, alCamino), alto = rejilla(0.5, altura);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + ((i + 0.5) / NX) * LX, z = Z0 + ((j + 0.5) / NZ) * LZ, n = capas(x * 0.55, z * 0.55), c = via(x, z), casa = aCasa(x, z);
    const pisado = Math.max(1 - suave(0.9, 2.5, c + (n - 0.5) * 2), 1 - suave(0.5, 2.6, casa + (n - 0.5) * 2.4));
    const orilla = Math.max(suave(-2.2, -0.2, lago(x, z)), 1 - suave(1.8, 3.4, alArroyo(x, z)));
    const plaza = enPlaza(x, z) + (n - 0.5) * 0.3, losas = 1 - suave(0.8, 1.02, plaza); // el empedrado se deshace en la orilla
    const hierba = losas > 0.02 ? -losas : limitar((1 - pisado) * suave(0.2, 0.46, n + 0.12) - orilla * 0.6) * suave(1, 1.35, plaza);
    let nivel = Math.max(pisado * suave(0.5, 0.74, capas(x * 0.42 + 40, z * 0.42)), (1 - suave(0.7, 1.3, c)) * suave(0.34, 0.6, ruido(x * 0.4 + 9, z * 0.4)) * 0.9) * (1 - orilla) * suave(0.25, 0.9, casa);
    if (nivel > 0.02) nivel *= 1 - suave(0.05, 0.14, Math.hypot(alto(x + 0.5, z) - alto(x - 0.5, z), alto(x, z + 0.5) - alto(x, z - 0.5))); // el agua no se queda en las cuestas
    let eje = c;
    if (c < 2.4) { const u = x + (ruido(x * 0.45, z * 0.45 + 60) - 0.5) * 0.7, w = z + (ruido(x * 0.45 + 60, z * 0.45) - 0.5) * 0.7; eje = 0; for (const [a, b] of VUELTA) eje += via(u + a, w + b) / 4; } // las rodadas doblan sin esquinas
    const v = [Math.min(4, eje + (ruido(x * 0.55, z * 0.55) - 0.5) * 0.3), hierba, mezcla(-0.17, 0.012, nivel), (0.42 + 0.58 * suave(-0.1, 1.15, casa)) * (1 - 0.3 * orilla)];
    for (let k = 0; k < 4; k++) dato[(j * NX + i) * 4 + k] = media(v[k]);
  }
  const t = new THREE.DataTexture(dato, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Cuánto alumbran el suelo las ventanas y los faroles: 1 en una noche normal y 0 cuando se apagan. */
export const lumbre = { value: 1 };
/** La luz de cada ventana, farol y fuego sobre el suelo, ya pintada: así se ve también de lejos, donde no alcanzan las luces de verdad. */
function resplandor(focos: THREE.Vector3[]): THREE.DataTexture {
  const n = 336, dato = new Uint8Array(n * n), paso = LX / n, R = 4.6;
  for (const f of focos) {
    const i0 = Math.floor((f.x - R - X0) / paso), j0 = Math.floor((f.z - R - Z0) / paso), k = Math.ceil((2 * R) / paso);
    for (let j = Math.max(0, j0); j < Math.min(n, j0 + k); j++) for (let i = Math.max(0, i0); i < Math.min(n, i0 + k); i++) {
      const d = Math.hypot(X0 + (i + 0.5) * paso - f.x, Z0 + (j + 0.5) * paso - f.z), v = 1 - suave(0.2, R, d), q = j * n + i;
      dato[q] = Math.max(dato[q], v * 235) + Math.min(dato[q], v * 235) * 0.08;
    }
  }
  const t = new THREE.DataTexture(dato, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const FUNCIONES = /* glsl */ `#include <common>
  varying vec3 vSuelo, vArriba; uniform float uTiempo;
  uniform float uLumbre; uniform sampler2D uResplandor, uControl, uLodo, uLodoRelieve, uLodoAltura, uPasto, uPastoRelieve, uPastoAltura, uEmpedrado, uEmpedradoRelieve, uEmpedradoAltura;
  vec4 ctl; vec3 calor; vec2 pend; float charco, mojado, verde, hl, losa;
  #ifdef PAISAJE
    uniform sampler2D uClima, uRibera;
    ${UV_PAISAJE}
  #endif
  const vec2 ORIGEN = vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)}), TALLA = vec2(${LX.toFixed(1)}, ${LZ.toFixed(1)});
  vec2 girar(vec2 p){ return vec2(.829 * p.x - .559 * p.y, .559 * p.x + .829 * p.y); }
  vec2 cuesta(sampler2D t, vec2 uv){ vec3 n = texture2D(t, uv).xyz * 2. - 1.; return n.xy / max(n.z, .25); }
  // Rodada de carreta: un canal con el lodo levantado a los lados.
  float rodada(float d){ float a = abs(d - .62); return .35 * exp(-pow((a - .2) / .06, 2.)) - smoothstep(.17, .06, a); }
  // Anillos que deja cada gota de lluvia.
  vec2 gota(vec2 p, float t){
    vec2 c = floor(p), f = fract(p) - .5; float a = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), k = fract(t + a), n = floor(t + a);
    vec2 d = f - (vec2(fract(a * 17.3 + n * .37), fract(a * 31.7 + n * .61)) - .5) * .5; float r = length(d), o = r - k * .42;
    return d / max(r, .001) * sin(o * 70.) * smoothstep(.055, 0., abs(o)) * (1. - k) * (1. - k);
  }`;

const COLOR = /* glsl */ `
  vec2 s = vSuelo.xz; float lejos = length(vViewPosition);
  ctl = mix(vec4(4., .8, -.3, .95), texture2D(uControl, (s - ORIGEN) / TALLA), smoothstep(0., 3., min(min(s.x - ORIGEN.x, ORIGEN.x + TALLA.x - s.x), min(s.y - ORIGEN.y, ORIGEN.y + TALLA.y - s.y))));
  float piedras = max(-ctl.g, 0.); ctl.g = max(ctl.g, 0.);
  hl = texture2D(uLodoAltura, s / 3.2).r;
  float hp = texture2D(uPastoAltura, s / 2.6).r, hm = texture2D(uLodoAltura, girar(s) / 10.7).r, hg = texture2D(uLodoAltura, girar(s) / 37., 2.).r;
  float he = texture2D(uEmpedradoAltura, s / 3.4).r;
  // Las piedras asoman del lodo: enteras al centro de la plazoleta, sueltas en la orilla.
  losa = smoothstep(-.06, .06, he - mix(1.05, .20 + .34 * smoothstep(.62, .30, hm), smoothstep(.0, .85, piedras))) * step(.001, piedras);
  float marca = smoothstep(.36, .56, hg) * (1. - ctl.g) * (1. - piedras), rueda = rodada(ctl.r) * marca;
  // La hierba entra al lodo mata por mata, según qué tan alto esté cada uno.
  verde = smoothstep(-.10, .10, ctl.g - .5 + (hp - .5) * .55 - (hl - .5) * .35 + (hm - .5) * .5);
  float alto = .045 * (hl - .5) + .075 * (hm - .5) * (1. - piedras * .7) + .03 * rueda + verde * .07 + losa * (.012 + .03 * he);
  float hondo = ctl.b - alto;
  #ifdef PAISAJE
    vec4 clima = texture2D(uClima, uvPaisaje(s));
    vec3 laja = texture2D(uRibera, girar(s) / 2.85).rgb;
    // Las variaciones de humedad solo amplían charcos donde el relieve ya retiene agua.
    hondo += .019 * clima.r * smoothstep(-.10, -.025, ctl.b);
  #endif
  charco = smoothstep(0., .005, hondo); mojado = max(smoothstep(-.045, 0., hondo), smoothstep(.42, .04, vSuelo.y - ${NIVEL_AGUA.toFixed(2)}));
  // Pendiente del relieve, en metros de subida por metro.
  const float e = .04; vec2 q = (s - ORIGEN) / TALLA;
  vec2 canal = (vec2(rodada(texture2D(uControl, q + vec2(e / TALLA.x, 0.)).r), rodada(texture2D(uControl, q + vec2(0., e / TALLA.y)).r)) - rodada(ctl.r)) * marca * .075 / e;
  vec2 medio = cuesta(uLodoRelieve, girar(s) / 10.7); medio = vec2(.829 * medio.x + .559 * medio.y, -.559 * medio.x + .829 * medio.y);
  pend = mix(cuesta(uLodoRelieve, s / 3.2) * mix(1., .6, mojado) - canal * 1.3, cuesta(uPastoRelieve, s / 2.6), verde) + medio * .45 * (1. - piedras * .6);
  pend = mix(pend * .3, cuesta(uEmpedradoRelieve, s / 3.4) * .6, losa);
  vec3 lodo = mix(vec3(.205, .185, .212), texture2D(uLodo, s / 7.6).rgb, .52), pasto = mix(vec3(.120, .172, .138), texture2D(uPasto, s / 7.2).rgb, .50); // manchas grandes y parejas: que se lea el camino, no el grano
  float mancha = texture2D(uPastoAltura, girar(s) / 31., 3.).r, senda = smoothstep(1.75, .85, ctl.r + (hm - .5) * 1.1);
  lodo *= mix(vec3(.66, .74, .88), vec3(.84, .86, .90), smoothstep(.45, .52, hg * .55 + hm * .45)) * mix(vec3(.92), vec3(1.34, 1.24, 1.12), senda) * (1. + .30 * min(rueda, 0.) + .12 * max(rueda, 0.));
  pasto = mix(pasto * vec3(.50, .82, .84), dot(pasto, vec3(.33)) * vec3(.62, .66, .98), smoothstep(.52, .56, mancha + (hm - .5) * .22)); // hierba verdeazulada y, a manchas, violeta
  lodo *= 1. - .45 * smoothstep(.10, .20, verde); // sombra al pie de la hierba
  vec3 roca = texture2D(uEmpedrado, s / 3.4).rgb * mix(.66, 1.0, hg) * mix(.80, 1.08, hm);
  roca = mix(roca, vec3(dot(roca, vec3(.33))), .35) * mix(vec3(.40, .52, .66), vec3(.62, .55, .60), smoothstep(.46, .54, hm)) * mix(1., .62, smoothstep(.52, .58, mancha)); // más oscuro que la gente que lo pisa
  #ifdef PAISAJE
    float liquen = smoothstep(.44, .69, laja.g + .28 * clima.r - .14 * senda);
    float dorado = smoothstep(.27, .82, clima.g + .32 * (laja.g - .5) - .48 * clima.r);
    vec3 musgo = mix(vec3(.038,.20,.166), vec3(.265,.206,.082), dorado);
    pasto = mix(pasto, musgo * (.58 + .92 * hp), .55 + liquen * .26);
    roca = mix(roca, musgo, .32 * liquen * smoothstep(.55,.95, piedras) * (1. - senda));
    // Lajas que asoman del barro en el arcén y la orilla. El centro queda transitable a la vista.
    float aflora = smoothstep(.27, .67, clima.b + .66 * (laja.b - .5) + .18 * (laja.g - .5)) * (1. - charco) * (1. - losa);
    float piedra = smoothstep(.27, .70, laja.r);
    vec3 pizarra = mix(vec3(.064,.092,.118), vec3(.30,.342,.365), laja.b);
    lodo = mix(lodo, mix(lodo * .58, mix(pizarra, musgo, .44 * liquen), piedra), aflora);
    verde *= 1. - .84 * aflora * piedra;
    mojado = max(mojado, .64 * clima.r);
  #endif
  diffuseColor.rgb = mix(mix(lodo, pasto, verde), roca, losa) * mix(1., .52, mojado * (1. - .5 * verde) * (1. - .45 * losa)) * ctl.a;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.012, .028, .042), vec3(.030, .075, .095), smoothstep(.020, .028, hondo)) * mix(.55, 1., ctl.a), charco * .7);
  #ifdef SIN_LUMBRE
    calor = vec3(0.);
  #else
    float luz = texture2D(uResplandor, q).r + (hl - .5) * .10 + (hm - .5) * .08;
    calor = diffuseColor.rgb * vec3(1., .47, .20) * (.30 * smoothstep(.20, .23, luz) + .34 * smoothstep(.45, .49, luz) + .36 * smoothstep(.70, .75, luz)) * uLumbre * 1.15 * step(.001, texture2D(uResplandor, q).r);
  #endif
  if (charco > .01) { vec2 anillos = (gota(s * 2.3, uTiempo * .9) + gota(girar(s) * 3.1 + 7., uTiempo * 1.15)) * smoothstep(26., 8., lejos); pend = mix(pend, anillos * .16, charco); }
`;

/** Lodo, hierba seca, rodadas y charcos. Todo sale del mismo relieve, así que el agua llena lo que de verdad está hundido. */
export function suelo({ fotos }: Obra, focos: THREE.Vector3[]): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 }), f = (n: string) => ({ value: fotos.get(n)! }), mapa = control(), luces = resplandor(focos);
  if (fotos.has('clima')) material.defines = { ...material.defines, PAISAJE: 1 };
  material.onBeforeCompile = (s) => {
    if (fotos.has('clima')) Object.assign(s.uniforms, { uClima: f('clima'), uRibera: f('ribera') });
    Object.assign(s.uniforms, { uTiempo: tiempo, uLumbre: lumbre, uResplandor: { value: luces }, uControl: { value: mapa }, uLodo: f('lodo'), uLodoRelieve: f('lodo_relieve'), uLodoAltura: f('lodo_altura'), uPasto: f('pasto'), uPastoRelieve: f('pasto_relieve'), uPastoAltura: f('pasto_altura'), uEmpedrado: f('empedrado'), uEmpedradoRelieve: f('empedrado_relieve'), uEmpedradoAltura: f('empedrado_altura') });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSuelo, vArriba;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuelo = position; vArriba = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FUNCIONES).replace('#include <map_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(mix(mix(.72, .95, hl), .62, losa), .34, mojado * (1. - verde)), .045, charco);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = charco * .55;')
      .replace('#include <normal_fragment_maps>', 'vec3 arriba = normalize(vArriba); normal = normalize((viewMatrix * vec4(normalize(vec3(arriba.xz / arriba.y * (1. - charco) + pend, 1.).xzy), 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += calor;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(.35, .06, charco);')
      .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(.78)); // sin destellos de sol: el cielo está cubierto\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(malla(150, 0.6).geo(altura), material);
  m.receiveShadow = true;
  return m;
}

/** Piedras sueltas a la orilla de los caminos, junto a los muros y en la ribera. */
export function guijarros(t: Taller): void {
  const a = sembrar(90), tonos = ['#ffffff', '#f4ead8', '#e6e4df', '#d8cfc0']; // claras: al pie del suelo todo se oscurece a la mitad
  for (let i = 0, n = 0; i < 19000 && n < 820; i++) {
    const x = -48 + a() * 74, z = -46 + a() * 72, c = alCamino(x, z), l = lago(x, z), arroyo = alArroyo(x, z);
    const vereda = c > 0.95 && c < 2.7, ribera = (l > -1.6 && l < 0.4) || (arroyo > 1.5 && arroyo < 2.9), muro = Math.abs(aCasa(x, z) - 0.45) < 0.3;
    if (!(vereda || ribera || muro) || a() > (ribera ? 1 : 0.6) || enPlaza(x, z) < 1.02 || enPuente(x, z) || enMuelle(x, z) || aCasa(x, z) < 0.12 || piezas.some((p) => ocupa(p, x, z, 0.05))) continue;
    const r = (ribera ? 0.07 : 0.045) + a() ** 3 * (ribera ? 0.24 : 0.13); n++;
    t.piedra(r, [x, altura(x, z) + r * 0.12, z], Math.floor(a() * 900), 0.55 + a() * 0.3, 1, tonos[Math.floor(a() * 4)]);
  }
}
