import * as THREE from 'three';

/** Las caras que siguen solo a ese hueso, menos las del cuerpo mismo, que es la pieza con más caras: en una mano, lo que sostiene. */
export function sostenido(g: THREE.BufferGeometry, hueso: number): { suyas: number[]; resto: number[] } {
  const p = g.getAttribute('position'), j = g.getAttribute('skinIndex'), w = g.getAttribute('skinWeight'), indice = g.getIndex()!;
  const nombres = new Map<string, number>(), junta: number[] = [], de: number[] = [];
  // Un mismo punto viene repetido por cada orilla de la imagen: se juntan para saber qué está pegado con qué.
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(5)).join(); let n = nombres.get(k); if (n === undefined) { nombres.set(k, n = junta.length); junta.push(n); } de.push(n); }
  const raiz = (i: number) => { while (junta[i] !== i) i = junta[i] = junta[junta[i]]; return i; };
  const solo = (i: number) => [0, 1, 2, 3].some((k) => j.getComponent(i, k) === hueso && w.getComponent(i, k) > 0.98);
  const caras: number[][] = [], resto: number[] = [];
  for (let t = 0; t < indice.count; t += 3) {
    const v = [indice.getX(t), indice.getX(t + 1), indice.getX(t + 2)];
    if (!v.every(solo)) { resto.push(...v); continue; }
    caras.push(v); junta[raiz(de[v[0]])] = raiz(de[v[1]]); junta[raiz(de[v[1]])] = raiz(de[v[2]]);
  }
  const cuenta = new Map<number, number>(); for (const [v] of caras) { const r = raiz(de[v]); cuenta.set(r, (cuenta.get(r) ?? 0) + 1); }
  const mano = [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0], suyas: number[] = [];
  for (const v of caras) (raiz(de[v[0]]) === mano ? resto : suyas).push(...v);
  return { suyas, resto };
}

/** Le quita al personaje lo que lleva en esa mano y lo devuelve aparte, con su misma pintura y en las medidas en que se modeló. Solo cambia a este personaje, no a sus copias. */
export function desarmar(modelo: THREE.Object3D, hueso: string): { suelto: THREE.Group; poner: (enMano: boolean) => void; agarre: () => THREE.Matrix4 } {
  const mallas: THREE.SkinnedMesh[] = []; modelo.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mallas.push(o); });
  const suelto = new THREE.Group(), cambios: { m: THREE.SkinnedMesh; con: THREE.BufferGeometry; sin: THREE.BufferGeometry }[] = [], hechas = new Map<THREE.BufferGeometry, [THREE.BufferGeometry, THREE.BufferGeometry]>();
  let ancla: { b: THREE.Bone; inversa: THREE.Matrix4 } | null = null;
  const parte = (g: THREE.BufferGeometry, i: number[]) => { const n = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) n.setAttribute(k, a); n.setIndex(i); return n; };
  for (const m of mallas) {
    const i = m.skeleton.bones.findIndex((b) => b.name === hueso); if (i < 0) continue;
    ancla ??= { b: m.skeleton.bones[i], inversa: m.skeleton.boneInverses[i] };
    let par = hechas.get(m.geometry); if (!par) { const { suyas, resto } = sostenido(m.geometry, i); par = [parte(m.geometry, suyas), parte(m.geometry, resto)]; hechas.set(m.geometry, par); }
    const o = new THREE.Mesh(par[0], m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.frustumCulled = false; suelto.add(o); cambios.push({ m, con: m.geometry, sin: par[1] });
  }
  if (!ancla) throw new Error(`Al modelo le falta el hueso «${hueso}»`);
  const { b, inversa } = ancla;
  return { suelto, poner: (enMano) => { suelto.visible = !enMano; for (const { m, con, sin } of cambios) m.geometry = enMano ? con : sin; }, agarre: () => { b.updateWorldMatrix(true, false); return b.matrixWorld.clone().multiply(inversa); } };
}
