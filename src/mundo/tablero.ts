import * as THREE from 'three';
import { centro, RADIO, type Celda } from '../reglas/hexagonos.ts';
import { piso } from './terreno.ts';

const ROJO = new THREE.Color('#e8563e'), CLARO = new THREE.Color('#ece7da');
/** El centro de una casilla, a la altura del suelo. */
export const punto = (c: Celda): THREE.Vector3 => { const [x, z] = centro(c); return new THREE.Vector3(x, piso(x, z), z); };
/** Hacia dónde hay que mirar desde un punto para ver otro. */
export const rumbo = (de: THREE.Vector3, a: THREE.Vector3): number => Math.atan2(a.x - de.x, a.z - de.z);

/** Las casillas de la plazoleta y un anillo en cada lugar ocupado: claro para los héroes y rojo para los rivales. */
export function tablero(en: number[], libres: Iterable<Celda>, cuadricula: (celdas: Celda[]) => THREE.LineSegments, nuestras: Celda[], suyas: Celda[]): THREE.Group {
  const [cx, cz] = en, zona = [...libres].filter((c) => { const [x, z] = centro(c); return Math.hypot(x - cx, (z - cz) * 1.25) < 11.5; });
  const anillo = new THREE.RingGeometry(RADIO * 0.70, RADIO * 0.84, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), casillas = [...nuestras, ...suyas];
  const marcas = new THREE.InstancedMesh(anillo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), casillas.length);
  casillas.forEach((c, i) => { marcas.setMatrixAt(i, new THREE.Matrix4().setPosition(punto(c).add(new THREE.Vector3(0, 0.1, 0)))); marcas.setColorAt(i, i < nuestras.length ? CLARO : ROJO); });
  marcas.frustumCulled = false; marcas.renderOrder = 3; const lineas = cuadricula(zona); lineas.visible = true; lineas.renderOrder = 3;
  return new THREE.Group().add(lineas, marcas);
}
