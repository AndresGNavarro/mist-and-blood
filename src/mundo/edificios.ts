import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { base, MODELADAS, nombreDe, SOBRE_AGUA, type Pieza } from '../reglas/escenario.ts';
import { cargarSuperficies } from './superficies.ts';
export { materiales } from './superficies.ts';
import { mezcla, suave } from './ruido.ts';
import type { Material } from './taller.ts';
import { altura } from './terreno.ts';

/** Datos que el pueblo necesita después de construir: humo, luces, la campana y el agua. */
export type Salidas = { humo: THREE.Vector3[]; velas: THREE.Vector3[]; campana: THREE.Vector3; giroCampana: number; rueda: THREE.Vector3; caida: THREE.Vector3; fuego: THREE.Vector3[]; vapor: THREE.Vector3[]; puertas: THREE.Vector3[]; faroles: THREE.Vector3[]; reflejos: THREE.Vector3[] };
type Puntos = Partial<Record<'humo' | 'vela' | 'altar' | 'campana' | 'rueda' | 'caida' | 'fuego' | 'vapor' | 'farol' | 'puerta' | 'reflejo', [number, number, number][]>>;

const CARPETA = `${import.meta.env.BASE_URL}pueblo/`;

/** Lo que hacen `npm run edificios`, `npm run arboles` y `npm run pintar`: el modelo de cada cosa y las texturas de sus materiales. */
export type Obra = { modelo: THREE.Group; fotos: Map<string, THREE.Texture> };

export async function cargarObra(): Promise<Obra> {
  const draco = new DRACOLoader();
  const modelo = (n: string) => new GLTFLoader().setDRACOLoader(draco).loadAsync(CARPETA + n + '.glb');
  const [gltf, arboles, fotos] = await Promise.all([modelo('edificios'), modelo('arboles'), cargarSuperficies('pueblo')]);
  draco.dispose(); gltf.scene.add(arboles.scene);
  return { modelo: gltf.scene, fotos };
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
