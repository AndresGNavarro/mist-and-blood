import * as THREE from 'three';

// El texel (0,0) queda en la esquina noroeste. Cada muestra cubre medio metro.
export const LADO = 256, METROS = 128;
export const UV_PAISAJE = /* glsl */ `vec2 uvPaisaje(vec2 p){ return p / ${METROS.toFixed(1)} + .5; }`;

export function indicePaisaje(x: number, z: number): number {
  const pixel = (v: number) => Math.min(LADO - 1, Math.max(0, Math.floor((v / METROS + 0.5) * LADO)));
  return (pixel(z) * LADO + pixel(x)) * 4;
}

const ruta = (archivo: string) => `${import.meta.env.BASE_URL}pueblo/${archivo}`;
export const paisajeOriginal = () => new URLSearchParams(globalThis.location?.search).get('paisaje') === 'original';

/** Los canales son datos lineales. ImageBitmap hace el volteo al decodificar. */
export async function mascara(nombre: string): Promise<THREE.Texture> {
  const imagenes = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(await imagenes.loadAsync(ruta(nombre + '.webp')));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.flipY = false; t.needsUpdate = true;
  return t;
}

/** El interior solo comparte la madera. Las raíces se piden al entrar en la niebla. */
export async function cargarPaisaje(fotos: Map<string, THREE.Texture>, interior = false, carpeta = 'pueblo'): Promise<void> {
  if (paisajeOriginal()) return;
  const clima = async () => {
    const respuesta = await fetch(`${import.meta.env.BASE_URL}${carpeta}/clima.bin`);
    if (!respuesta.ok) throw new Error(`clima.bin (${respuesta.status})`);
    const datos = new Uint8Array(await respuesta.arrayBuffer());
    if (datos.length !== LADO * LADO * 4) throw new Error('Tamaño inesperado de clima.bin');
    const t = new THREE.DataTexture(datos, LADO, LADO, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };
  try {
    if (interior) {
      const [roble, desgaste] = await Promise.all([mascara('roble'), mascara('desgaste')]);
      desgaste.wrapS = desgaste.wrapT = THREE.ClampToEdgeWrapping;
      fotos.set('roble', roble); fotos.set('desgaste', desgaste);
      return;
    }
    const [roble, ribera, mapa] = await Promise.all([mascara('roble'), mascara('ribera'), clima()]);
    fotos.set('roble', roble); fotos.set('ribera', ribera); fotos.set('clima', mapa);
  } catch (error) {
    console.warn('Se usarán los materiales originales del escenario.', error);
  }
}
