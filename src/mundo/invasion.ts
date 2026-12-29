import * as THREE from 'three';
import type { Geografia } from './geografia.ts';
import { sembrar } from './ruido.ts';
import type { Material } from './taller.ts';

export type Superficies = {
  suelo: THREE.Mesh; agua: THREE.Mesh; matas: THREE.InstancedMesh[];
  obra: Record<Material, THREE.MeshStandardMaterial>;
};

// El mapa fija el origen del frente. La mancha de cada material adelanta o retrasa su llegada.
export const DURACION = 5.4;
export const alcance = (segundos: number) => -7 + 96 * Math.min(1, Math.max(0, segundos / DURACION)) ** 1.55;
export const FRENTE = /* glsl */ `
  uniform float uAlcance; uniform vec2 uOrigen;
  float llegada(vec2 p, float n) {
    float d = length(p - uOrigen);
    return smoothstep(-3., 3., uAlcance - d + (n - .5) * 7.);
  }`;

const MANCHA = /* glsl */ `
  uniform sampler2D uRaices;
  uniform float uPulso;
  // El canal verde es el surco negro y el azul, el hilo de luz de su interior.
  vec3 invadir(vec3 luz, vec2 p, vec2 uv, float fuerza, float venas) {
    vec3 tinta = texture2D(uRaices, uv / 23. + vec2(.12, .18)).rgb;
    float paso = llegada(p, tinta.r);
    float k = paso * fuerza * (1. - proteccion(p, tinta.r));
    float ceniza = dot(luz, vec3(.26,.62,.12));
    vec3 frio = mix(luz * vec3(.44,.62,.93), ceniza * vec3(.66,.83,1.06), .59);
    float pozo = smoothstep(.43,.66, tinta.r + .35*tinta.g);
    vec3 mancha = mix(frio, vec3(.009,.004,.024) + frio * vec3(.33,.17,.46), pozo * .82);
    mancha *= 1. - .84 * smoothstep(.13,.72,tinta.g) * venas;
    float latido = .5 + .5*cos(uPulso * 1.48 - length(p)*.92 + tinta.r*4.);
    vec3 fosforo = mix(vec3(.034,.062,.17), vec3(.044,.48,.65), smoothstep(.55,.94,latido));
    float brillo = (tinta.b * (1. + .9*latido) + tinta.g*tinta.g*.17) * venas;
    mancha += fosforo * brillo * (.38 + .47 * tinta.r);
    // Un borde frío breve precede a la mancha. Se extingue al pasar el frente.
    mancha += vec3(.06,.24,.34) * (1. - paso) * (1. + tinta.g);
    return mix(luz, mancha, k);
  }`;

const PINTAR = {
  suelo: 'outgoingLight = invadir(outgoingLight, vSuelo.xz, vSuelo.xz, .97, 1. - .38 * losa);',
  agua: /* glsl */ `
    vec2 corrienteFria = vPlano + (o1.xy + o2.xy - 1.) * .33 + vec2(.036,-.022) * uPulso;
    float invade = llegada(vPlano, o1.z) * (1. - proteccion(vPlano, o2.z));
    vec3 abismo = outgoingLight * vec3(.24,.19,.48) + vec3(.002,.003,.013);
    outgoingLight = invadir(mix(outgoingLight,abismo,invade), vPlano, corrienteFria * vec2(.68,1.4), .84, .46);
    outgoingLight += vec3(.026,.21,.28) * invade * smoothstep(.64,.76,mix(o1.z,o2.z,.48));`,
  obra: /* glsl */ `
    float baseFria = 1. - smoothstep(.32,3.15, vLugar.y);
    vec2 pared = vLugar.xz + vec2(.67,-.58) * vLugar.y;
    outgoingLight = invadir(outgoingLight, vLugar.xz, pared, .46 + .53*baseFria, .41*baseFria);`,
  copa: /* glsl */ `
    float marchita = llegada(vSavia.xz,.5);
    outgoingLight = mix(outgoingLight, vec3(.56,.50,.87)*dot(outgoingLight,vec3(.3,.6,.1)), .89*marchita);`,
  mata: /* glsl */ `
    float seca = vMarchita;
    vec3 gris = dot(outgoingLight, vec3(.26,.62,.12)) * vec3(.69,.58,.93);
    outgoingLight = mix(outgoingLight, gris * .68 + vec3(.032,.028,.069) * smoothstep(.62,1.,vPunta.y), seca);`,
};

type Zona = keyof typeof PINTAR;
type Uniformes = { uOrigen: THREE.IUniform<THREE.Vector2>; uAlcance: THREE.IUniform<number>; uPulso: THREE.IUniform<number>; uAceros: THREE.IUniform<THREE.Vector4[]> };

/** La distancia se mide en el suelo, incluso si el acero está levantado. */
function defensa(cuantos: number): string {
  return /* glsl */ `uniform vec4 uAceros[${cuantos}];
    float proteccion(vec2 p, float n) {
      float libre = 0.;
      for (int i = 0; i < ${cuantos}; i++) {
        float d = distance(p, uAceros[i].xz) + (n - .5) * 1.5;
        libre = max(libre, uAceros[i].w * (1. - smoothstep(1.55,3.95,d)));
      }
      return libre;
    }`;
}

/** Extiende los programas del escenario una vez. Los personajes, las marcas de
 * movimiento y el interior de la taberna conservan sus materiales. */
export function impregnar(superficies: Superficies, raices: THREE.Texture, uniformes: Uniformes): void {
  const proteger = defensa(uniformes.uAceros.value.length);
  const aplicar = (m: THREE.Material, zona: Zona) => {
    // Al apagarse las ventanas, las raíces pueden ocupar su unidad de textura.
    // El suelo se mantiene dentro de las 16 unidades que ofrece WebGL 2.
    if (zona === 'suelo') m.defines = { ...m.defines, SIN_LUMBRE: 1 };
    const antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey.bind(m);
    m.customProgramCacheKey = () => `${clave()}|invadido-${zona}-${uniformes.uAceros.value.length}`;
    m.onBeforeCompile = (s, r) => {
      antes(s, r);
      Object.assign(s.uniforms, uniformes, { uRaices: { value: raices } });
      if (zona === 'mata') {
        // Se dobla desde la base. Al pasar el acero las hojas se vuelven a levantar.
        s.vertexShader = `${FRENTE} ${proteger} varying float vMarchita;\n${s.vertexShader}`
          .replace('#include <project_vertex>', /* glsl */ `
            vec2 raiz = instanceMatrix[3].xz;
            float orden = fract(dot(raiz,vec2(.726,.511)));
            vMarchita = llegada(raiz,orden) * (1. - proteccion(raiz,orden));
            transformed.x += transformed.y * transformed.y * (.11 + .18 * orden) * vMarchita;
            transformed.y *= 1. - vMarchita * (.29 + .31 * orden);
            #include <project_vertex>`);
        s.fragmentShader = 'varying float vMarchita;\n' + s.fragmentShader;
      } else if (zona === 'copa') {
        s.vertexShader = 'varying vec3 vSavia;\n' + s.vertexShader.replace('#include <project_vertex>', `
          vec4 brote = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            brote = instanceMatrix * brote;
          #endif
          vSavia = (modelMatrix * brote).xyz;
          #include <project_vertex>`);
        s.fragmentShader = `${FRENTE} varying vec3 vSavia;\n${s.fragmentShader}`;
      } else {
        s.fragmentShader = `${FRENTE} ${proteger} ${MANCHA}\n${s.fragmentShader}`;
      }
      // Tras la iluminación de tinta y antes de la niebla de distancia.
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ ${PINTAR[zona]} }\n#include <opaque_fragment>`);
    };
    m.needsUpdate = true;
  };
  const { suelo, agua, obra, matas } = superficies;
  aplicar(suelo.material as THREE.Material, 'suelo');
  aplicar(agua.material as THREE.Material, 'agua');
  for (const m of [obra.piedra, obra.roca, obra.madera, obra.paja, obra.yeso, obra.corteza]) aplicar(m, 'obra');
  for (const m of [obra.ramitas, obra.hoja, obra.junco]) aplicar(m, 'copa');
  for (const m of new Set(matas.map(o => o.material as THREE.Material))) aplicar(m, 'mata');
}

/** Polvo que sube a contracorriente de la lluvia, solo sobre las zonas invadidas.
 * Una única nube de puntos, con profundidad para ocultarse detrás de la gente. */
export function cenizas(raices: THREE.Texture, uniformes: Uniformes, { piso, NIVEL_AGUA }: Geografia, zona: { x: number[]; z: number[] }): THREE.Points {
  const azar = sembrar(1433), pos: number[] = [], fases: number[] = [];
  for (let i = 0; i < 3700; i++) {
    const x = zona.x[0] + azar() * (zona.x[1] - zona.x[0]), z = zona.z[0] + azar() * (zona.z[1] - zona.z[0]);
    pos.push(x, Math.max(NIVEL_AGUA, piso(x, z)) + .05, z);
    fases.push(azar(), azar(), azar());
  }
  const geo = new THREE.BufferGeometry(), pantalla = new THREE.Vector2();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('fases', new THREE.Float32BufferAttribute(fases, 3));
  const tela = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...uniformes, uRaices: { value: raices }, uPantalla: { value: pantalla } },
    vertexShader: /* glsl */ `attribute vec3 fases; uniform float uPulso; uniform vec2 uPantalla;
      uniform sampler2D uRaices; varying float vAlfa, vColor;
      ${FRENTE} ${defensa(uniformes.uAceros.value.length)}
      void main(){
        vec3 p = position;
        vec2 tinta = texture2D(uRaices, p.xz / 23. + vec2(.12,.18)).rg;
        float t = fract(fases.x + uPulso * (.107 + .123 * fases.y));
        float giro = t * 5. + fases.z * 6.28;
        p.xz += vec2(cos(giro), sin(giro)) * (.12 + t * .54);
        p.y += t * (1.2 + 2.1 * fases.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        float d = max(1.,gl_Position.w);
        gl_PointSize = clamp(.13 * uPantalla.y * projectionMatrix[1][1] / d, 2., 28.);
        float vive = llegada(position.xz,tinta.r) * (1. - proteccion(p.xz,tinta.r));
        vAlfa = vive * smoothstep(.48,.83,tinta.r + tinta.g) * smoothstep(.0,.27,t) * (1.-smoothstep(.43,1.,t));
        vAlfa *= smoothstep(1.6,4.,d) * (1.-smoothstep(15.,37.,d));
        vColor = fases.y;
      }`,
    fragmentShader: /* glsl */ `varying float vAlfa, vColor;
      void main(){
        vec2 p = gl_PointCoord - .5;
        float polvo = 1. - smoothstep(.015,.14,length(p*vec2(1.35,.83)));
        float halo = max(0.,1. - 2. * length(p));
        gl_FragColor = vec4(mix(vec3(.42,.29,1.),vec3(.28,.91,1.),vColor), vAlfa * (.85*polvo + .19*halo*halo));
      }`,
  });
  const nube = new THREE.Points(geo, tela);
  nube.onBeforeRender = render => { render.getDrawingBufferSize(pantalla); };
  nube.renderOrder = 3;
  return nube;
}
