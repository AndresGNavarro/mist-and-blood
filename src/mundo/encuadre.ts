import * as THREE from 'three';

/** Una toma de una escena: hacia dónde se mira, desde qué ángulos y a cuántos metros. `entra` es lo que la cámara avanza mientras dura. */
export type Encuadre = { mira: number[]; giro: number; alza: number; lejos: number; entra?: number };
const LENTE = 24, ENTRA = 7; // la lente de las tomas, y segundos que tarda la cámara en acercarse
const FRANJA = 75; // milésimos de pantalla que sube la imagen, porque la franja de abajo es más ancha

/** Coloca la cámara en una toma que lleva `t` segundos. `tiembla` son los metros que la mueve un golpe a 12 de distancia, y `tope`, cuántas veces puede alejarse en una pantalla angosta. */
export function encuadrar(camara: THREE.PerspectiveCamera, toma: Encuadre, t: number, quieta: boolean, tiembla = 0, tope = Infinity): void {
  const { mira: [x, y, z], giro, alza, lejos, entra = 0 } = toma, k = quieta ? 1 : 1 - (1 - Math.min(1, t / ENTRA)) ** 2;
  const d = (lejos + entra * k) * Math.min(tope, Math.max(1, 1.45 / camara.aspect)), g = THREE.MathUtils.degToRad(giro), a = THREE.MathUtils.degToRad(alza), mira = new THREE.Vector3(x, y, z), s = quieta ? 0 : tiembla * (d / 12);
  camara.position.set(Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)).multiplyScalar(d).add(mira).add(new THREE.Vector3(Math.sin(t * 61), Math.sin(t * 73 + 1), 0).multiplyScalar(s));
  if (camara.fov !== LENTE) { camara.fov = LENTE; camara.updateProjectionMatrix(); }
  camara.lookAt(mira); camara.setViewOffset(camara.aspect * 1000, 1000, 0, FRANJA, camara.aspect * 1000, 1000);
}
