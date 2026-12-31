import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

/** Trae un personaje. En desarrollo llega tal como sale de Blender; en la versión compilada, comprimido por `arte3d/comprimir.ts`. */
export const cargarModelo = (archivo: string): Promise<GLTF> => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(archivo);
