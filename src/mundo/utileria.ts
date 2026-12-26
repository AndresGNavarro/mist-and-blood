import * as THREE from 'three';
import type { Efectos } from './efectos.ts';
import { arco } from './estelas.ts';
import { limitar, suave } from './ruido.ts';

type Ancla = () => THREE.Vector3;
const TAU = Math.PI * 2;

/** El extremo libre sale, se tensa al jalar y vuelve; con `amarre` o `soga`, además le da vueltas al blanco. Cada eslabón se orienta con el siguiente. */
export function lazo(e: Efectos, de: Ancla, a: Ancla, vuelo: number, dura: number, tipo: 'cuerda' | 'cadena' | 'amarre' | 'soga'): void {
  const cuerda = tipo === 'cuerda' || tipo === 'soga', atar = tipo === 'amarre' || tipo === 'soga', gira = cuerda ? .4 : .34, sube = cuerda ? .36 : .64, max = 96;
  const forma = cuerda ? new THREE.CylinderGeometry(.021, .021, 1, 6) : new THREE.TorusGeometry(.06, .016, 6, 12).scale(.78, 1.38, 1);
  const lote = new THREE.InstancedMesh(forma, new THREE.MeshStandardMaterial({
    color: cuerda ? '#e4b179' : '#ffd189', metalness: cuerda ? .05 : .68, roughness: .43,
    emissive: cuerda ? '#543017' : '#a8350d',
  }), max);
  lote.frustumCulled = false;
  const o = new THREE.Object3D(), eje = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  e.agregar(lote, dura, (_, t) => {
    const inicio = de(), fin = a(), sale = limitar(t / vuelo), vuelve = suave(dura - .31, dura, t);
    const largo = inicio.distanceTo(fin), aprieta = suave(vuelo, vuelo + (cuerda ? .46 : .2), t);
    const floja = (.28 + .085 * largo) * (1 - .93 * aprieta) * suave(.68, 1, sale);
    const tramo = Math.max(2, Math.ceil(largo / .131)), rodea = atar ? Math.floor(suave(vuelo, vuelo + .24, t) * 26) : 0;
    lote.count = Math.min(max, Math.ceil((tramo * sale + rodea) * (1 - vuelve)));
    const donde = (i: number) => {
      if (i <= tramo) {
        const k = i / tramo, seno = Math.sin(k * Math.PI), p = inicio.clone().lerp(fin, k);
        p.y = Math.max(.07, p.y + seno * ((cuerda ? .08 : .71) * (1 - sale) - floja));
        p.z += seno * (cuerda ? .12 : .87) * Math.sin(8 * k - 17 * t) * (1 - aprieta); return p;
      }
      const k = (i - tramo) / 26, g = k * 1.65 * TAU;
      return fin.clone().add(new THREE.Vector3(gira - gira * Math.cos(g), k * sube, Math.sin(g) * gira));
    };
    let ant = inicio;
    for (let i = 0; i < lote.count; i++) {
      const sig = donde(i + 1); dir.subVectors(sig, ant);
      o.position.lerpVectors(ant, sig, .5); o.scale.y = dir.length() * (cuerda ? 1.1 : 7.55);
      o.quaternion.setFromUnitVectors(eje, dir.normalize()); o.rotateY(cuerda ? i * .3 : i % 2 * 1.57 + .46);
      o.updateMatrix(); lote.setMatrixAt(i, o.matrix); ant = sig;
    }
    lote.instanceMatrix.needsUpdate = true;
  });
}

/** Cuatro pinchos por abrojo, lanzados en abanico y con un pequeño rebote antes de asentarse. */
export function abrojos(e: Efectos, mano: THREE.Vector3, destino: THREE.Vector3): void {
  const n = 9, puntas = new THREE.InstancedMesh(new THREE.ConeGeometry(.066, .28, 4).translate(0, .105, 0),
    new THREE.MeshStandardMaterial({ color: '#c8c6bb', emissive: '#493530', metalness: .58, roughness: .42 }), n * 4);
  puntas.frustumCulled = false;
  const viajes = Array.from({ length: n }, (_, i) => {
    const r = Math.sqrt(i) * .26;
    const p = destino.clone().add(new THREE.Vector3(Math.cos(i * 2.4) * r, .124, Math.sin(i * 2.4) * r));
    return arco(mano, p, .36 + .17 * (i % 4), .15 * Math.sin(i));
  });
  const o = new THREE.Object3D();
  e.agregar(puntas, 1.75, (k, t) => {
    viajes.forEach((va, i) => {
      const f = limitar((t - i * .016) / .4);
      o.position.copy(va(f)); o.position.y += Math.abs(Math.sin(t * 24)) * .11 * (1 - suave(.45, .8, t));
      o.scale.setScalar(suave(0, .13, f) * (1 - suave(.83, 1, k)));
      for (let j = 0; j < 4; j++) {
        o.rotation.set(0, i * 2.4 + TAU * j / 3, (j === 3 ? 0 : 1.91) + TAU * f, 'YXZ');
        o.updateMatrix(); puntas.setMatrixAt(i * 4 + j, o.matrix);
      }
    });
    puntas.instanceMatrix.needsUpdate = true;
  });
}

/** Cuatro puntas se cierran sobre el blanco sin cubrirlo. */
export function mira(e: Efectos, en: Ancla, camara: THREE.Camera, color: THREE.Color, dura: number): void {
  const g = new THREE.Group(), forma = new THREE.Shape();
  forma.moveTo(0, .37); forma.lineTo(.115, .63); forma.lineTo(0, .56); forma.lineTo(-.115, .63); forma.closePath();
  const punta = new THREE.ShapeGeometry(forma), arco = new THREE.RingGeometry(.466, .483, 16, 1, .18, 1.21);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
  for (let i = 0; i < 4; i++) for (const geo of [punta, arco]) { const o = new THREE.Mesh(geo, m); o.rotation.z = i * TAU / 4; g.add(o); }
  e.agregar(g, dura, (k) => {
    const cierra = suave(0, .58, k);
    g.quaternion.copy(camara.quaternion); g.rotateZ((1 - cierra) * 1.33);
    g.position.copy(en()).addScaledVector(camara.getWorldDirection(new THREE.Vector3()), -.48);
    g.scale.setScalar(1.92 - 1.1 * cierra); m.opacity = suave(0, .14, k) * (1 - suave(.77, 1, k));
  });
}

/** Cartas con canto de latón. Giran al aparecer y regresan a la mano. */
export function naipes(e: Efectos, en: THREE.Vector3, camara: THREE.Camera, cantidad: number, color: THREE.Color): void {
  const g = new THREE.Group(), borde = new THREE.MeshBasicMaterial({ color }), fondo = new THREE.MeshBasicMaterial({ color: '#29213e' });
  const carta = new THREE.Mesh(new THREE.BoxGeometry(.42, .63, .024), borde);
  carta.add(new THREE.Mesh(new THREE.BoxGeometry(.372, .58, .031), fondo));
  const rombo = new THREE.Mesh(new THREE.BoxGeometry(.146, .146, .037), borde); rombo.rotation.z = Math.PI / 4; carta.add(rombo);
  for (const y of [-.22, .22]) {
    const raya = new THREE.Mesh(new THREE.BoxGeometry(.2, .017, .037), borde); raya.position.y = y; carta.add(raya);
  }
  for (let i = 0; i < cantidad; i++) g.add(carta.clone());
  e.agregar(g, 1.47, (k) => {
    const sube = suave(0, .38, k), vuelve = suave(.66, 1, k), f = sube * (1 - vuelve);
    g.position.copy(en); g.quaternion.copy(camara.quaternion); g.scale.setScalar(f);
    g.children.forEach((o, i) => {
      const lado = i - (cantidad - 1) / 2;
      o.position.set(lado * .53, .75 * f, .44); o.rotation.set(0, (1 - sube) * TAU + vuelve * 2, -.28 * lado);
    });
  });
}
