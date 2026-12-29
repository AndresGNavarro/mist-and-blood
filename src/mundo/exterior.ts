import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Figura, Modelado } from './grupo.ts';
import { Heroe } from './heroe.ts';
import { acabadoTinta } from './pintura.ts';
import { dibujarConTinta, entintar } from './tinta.ts';

dibujarConTinta();
// Un solo píxel roto o altísimo se vuelve una mancha blanca al pasar por el resplandor: se limita al salir de cada material.
THREE.ShaderChunk.opaque_fragment = `outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));\n${THREE.ShaderChunk.opaque_fragment}`;

export function renderExterior(lienzo: HTMLCanvasElement): THREE.WebGLRenderer {
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  render.toneMapping = THREE.NeutralToneMapping; // respeta los colores planos
  render.toneMappingExposure = 1.35;
  render.info.autoReset = false; // para medir el cuadro completo, no solo la última pasada
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFShadowMap;
  render.shadowMap.autoUpdate = false; // las casas no se mueven; se actualiza cuando camina el grupo

  return render;
}

export function componerExterior(
  render: THREE.WebGLRenderer,
  escena: THREE.Scene,
  camara: THREE.PerspectiveCamera,
  acabado = acabadoTinta(camara)
): EffectComposer {
  const compositor = new EffectComposer(
    render,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
  );
  compositor.addPass(new RenderPass(escena, camara));
  compositor.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.19, 0.44, 1.1));
  compositor.addPass(new OutputPass());
  compositor.addPass(acabado);

  return compositor;
}

export function modeloDelGrupo(figura: Figura): Promise<Heroe> {
  return cargarFigura(figura, true);
}

async function cargarFigura({ modelo: archivo = '', pintura, proporcion }: Pick<Figura, 'modelo' | 'pintura' | 'proporcion'>, heroe: boolean): Promise<Heroe> {
  const [h, textura] = await Promise.all([Heroe.cargar(archivo, proporcion), pintura ? new THREE.TextureLoader().loadAsync(pintura) : undefined]);
  if (textura) {
    textura.flipY = false;
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
  }
  entintar(h.modelo, textura, heroe);
  return h;
}

export function ajustarExterior(
  render: THREE.WebGLRenderer,
  compositor: EffectComposer,
  camara: THREE.PerspectiveCamera,
  acabado: ReturnType<typeof acabadoTinta>,
  densidad: number
): void {
  const { clientWidth: w, clientHeight: h } = render.domElement;
  if (!w || !h) return;
  render.setPixelRatio(densidad);
  render.setSize(w, h, false);
  compositor.setPixelRatio(densidad);
  compositor.setSize(w, h);
  acabado.uniforms.uPaso.value.set(1 / (w * densidad), 1 / (h * densidad));
  acabado.uniforms.uGrueso.value = Math.max(1, (h * densidad) / 1000); // la línea se ve igual de gruesa en cualquier pantalla
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
}

/** Los puestos del bosque y el encuentro del pueblo comparten los modelos y su escala. */
export async function modeloRival(ficha: Modelado): Promise<Heroe> {
  const h = await cargarFigura(ficha, false);
  h.modelo.scale.setScalar(ficha.tam ?? 1);
  return h;
}
