import * as THREE from 'three';
import { plantar, type Mata } from './flora.ts';
import { aLinea } from './geografia.ts';
import { ruido, sembrar } from './ruido.ts';
import { armar, Taller, type Material } from './taller.ts';
import { alArroyo, alCamino, altura, datos, enPlaza, geografia, margenClaro } from './terrenoBosque.ts';

const V = THREE.Vector3,
  vuelta = 2 * Math.PI;
type Paleta = Record<Material, THREE.MeshStandardMaterial>;

/** En planta, las copas forman un borde irregular. Las hojas del centro reciben más luz. */
export function doselDelMapa() {
  const a = sembrar(datos.semilla + 7),
    pos: number[] = [],
    uv: number[] = [],
    ind: number[] = [],
    color: number[] = [];
  const vertice = (angulo: number, r: number, y: number, tono: string) => {
    pos.push(r * Math.cos(angulo), y, r * Math.sin(angulo));
    uv.push(0, 0);
    color.push(...new THREE.Color(tono).toArray());
  };
  for (let i = 0; i < 34; i++) {
    const ang = i * 2.4,
      k = i / 34,
      y = 0.18 + k * 0.82,
      r = (1.15 - 0.75 * k) * (0.82 + a() * 0.34);
    const punta = k > 0.75 ? '#639e4e' : k > 0.35 ? '#297254' : '#10473e';
    const j = pos.length / 3;
    vertice(ang, 0.02, y, '#0a3b34');
    vertice(ang - 0.38, r * 0.73, y - 0.12, '#114c3b');
    vertice(ang, r * 0.59, y + 0.11, punta);
    vertice(ang + 0.38, r * 0.73, y - 0.09, '#0d382e');
    vertice(ang + 0.04, r * 1.12, y - 0.23, k < 0.3 ? '#082c2d' : '#1b5d3d');
    ind.push(j, j + 1, j + 2, j, j + 2, j + 3, j + 2, j + 1, j + 4, j + 3, j + 2, j + 4);
  }
  const g = armar(pos, uv, ind);
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const lugares: Mata[] = [];
  for (let z = -42; z < 42; z += 1.87)
    for (let x = -50; x < 50; x += 1.87) {
      const u = x + a() * 1.75,
        v = z + a() * 1.75;
      const margen = Math.min(margenClaro(u, v), alCamino(u, v) - 2.22, alArroyo(u, v) * 1.6 - 3.8, (enPlaza(u, v) - 1) * datos.santuario.radio);
      if (margen < 0.96) continue;
      const r = Math.min(margen + 0.28, 1.68 + a() ** 2 * 1.84);
      lugares.push([u, v, r]);
    }
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), lugares.length);
  const arriba = new V(0, 1, 0),
    tonos = ['#a7c8cf', '#eefdc6', '#98ccae', '#8aa1af', '#debfa3'];
  lugares.forEach(([x, z, r], i) => {
    const p = new V(x, altura(x, z) + 0.21, z),
      q = new THREE.Quaternion().setFromAxisAngle(arriba, vuelta * a());
    m.setMatrixAt(i, new THREE.Matrix4().compose(p, q, new V(r, r, r)));
    m.setColorAt(i, new THREE.Color(tonos[Math.floor(a() * tonos.length)]).multiplyScalar(0.55 + 0.79 * a()));
  });
  return m;
}

/** Racimos de hojas plegadas. Las dos mitades de cada hoja reciben distinta luz. */
function fronda(t: Taller, centro: THREE.Vector3, radio: number, tono: string, a: () => number): void {
  const pos: number[] = [],
    uv: number[] = [],
    ind: number[] = [];
  for (let i = 0; i < 34; i++) {
    const ang = i * 2.4,
      d = Math.sqrt(a()),
      h = (1 - d * d) * 0.38 + a() * 0.28,
      r = 0.12 + a() * 0.23;
    const eje = new V(Math.cos(ang), 0, Math.sin(ang)),
      lado = new V(eje.z, 0, -eje.x);
    const origen = centro
      .clone()
      .addScaledVector(eje, d * radio)
      .addScaledVector(new V(0, 1, 0), (h - 0.4) * radio);
    for (const [x, y, z] of [
      [-1, 0.6, 0],
      [0, 0, -0.58],
      [0, 0.36, 0],
      [0, 0, 0.58],
      [1.65, -0.72, 0],
    ]) {
      const p = origen
        .clone()
        .addScaledVector(eje, x * radio * r)
        .addScaledVector(lado, z * radio * r);
      pos.push(p.x, p.y + y * r * radio, p.z);
      uv.push(z, x);
    }
    const j = i * 5;
    ind.push(j, j + 2, j + 1, j, j + 3, j + 2, j + 1, j + 2, j + 4, j + 2, j + 3, j + 4);
  }
  t.poner('hoja', armar(pos, uv, ind), { tono });
}

/** Una silueta por semilla, con raíces visibles, ramas bajas, horquillas y lianas. */
function ejemplar(semilla: number, paleta: Paleta): THREE.Mesh[] {
  const a = sembrar(semilla),
    t = new Taller(),
    dir = a() * vuelta,
    fuerza = 0.55 + a();
  const eje = (h: number) => new V(fuerza * (Math.sin(dir + h * 0.37) - Math.sin(dir)) * 0.64, h, 0.085 * h * Math.cos(h * 0.54));
  t.rama('corteza', [-1.2, 0, 0.9, 2, 3.7, 5.1, 7, 8.7, 10.2, 12.6].map(eje), 0.64, 0.12, 11);
  for (let i = 0; i < 8; i++) {
    const ang = i * 2.4,
      u = new V(Math.cos(ang), 0, Math.sin(ang));
    t.rama(
      'corteza',
      [
        eje(1.5 + a() * 1.8),
        eje(0.6).addScaledVector(u, 0.44),
        eje(0.12).addScaledVector(u, 1.14),
        eje(-0.12).addScaledVector(u, 1.84),
        eje(-0.7).addScaledVector(u, 2.7),
      ],
      0.32,
      0.045,
      6,
      '#bcc4af'
    );
    const h = 3.35 + i * 0.95 + a() * 0.8,
      largo = 2.2 + a() * 1.6,
      nudo = eje(h);
    const rama = (d: number, y: number) =>
      nudo
        .clone()
        .addScaledVector(u, d * largo)
        .add(new V(0, y, 0));
    const codo = rama(0.42, 0.9),
      punta = rama(1, 1.4 + a() * 1.35);
    t.rama('corteza', [nudo, codo, rama(0.76, 1.14), punta], 0.26 - i * 0.012, 0.04, 6);
    const otra = codo.clone().add(new V(u.z * 1.2, 1.1 + a(), -u.x * 1.2));
    t.rama('corteza', [codo, otra.clone().lerp(codo, 0.4).addScaledVector(u, 0.48), otra], 0.135, 0.022);
    fronda(t, punta, 1.5 + a() * 0.9, ['#58894c', '#86a53c', '#487844', '#528f68'][i % 4], a);
    fronda(t, otra, 1.12 + a() * 0.68, i % 2 ? '#3a754c' : '#739635', a);
    if (i < 3)
      for (let k = 0; k < 5; k++) {
        const raiz = punta.clone().lerp(codo, a() * 0.38),
          largo = 0.4 + a() * 2.8;
        raiz.x += a() - 0.5;
        const cola = raiz.clone().sub(new V(0.22, largo, 0.12));
        t.rama('ramitas', [raiz, raiz.clone().lerp(cola, 0.48).addScaledVector(u, 0.18), cola], 0.057, 0.009, 4, '#839762');
      }
  }
  return t.terminar(paleta, (g, m) => {
    if (m !== 'corteza') return;
    const uv = g.getAttribute('uv'),
      p = g.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) * 0.57 + uv.getY(i), uv.getX(i) * 1.6);
  });
}

/** En el tablero el dosel se sustituye por las ramas bajas, para dejar el camino a la vista. */
function doselBajo(paleta: Paleta, semilla: number) {
  const t = new Taller(),
    a = sembrar(semilla);
  t.rama('corteza', [new V(0, -0.84, 0), new V(0, 0.65, 0), new V(0.2, 1.53, 0)], 0.73, 0.39, 8);
  for (let i = 0; i < 6; i++) {
    const eje = new V(Math.cos(i * 2.4), 0, Math.sin(i * 2.4));
    t.rama('corteza', [new V(0, 1.1, 0), eje.clone().multiplyScalar(0.85).setY(0.18), eje.clone().multiplyScalar(1.7).setY(-0.21)], 0.29, 0.06, 5);
    fronda(t, eje.multiplyScalar(0.62 + a() * 0.43).setY(1.16 + a() * 0.52), 0.95, i % 2 ? '#427458' : '#649744', a);
  }
  fronda(t, new V(0, 1.97, 0), 1.12, '#99ac4c', a);
  return t.terminar(paleta);
}

export function arboleda(paleta: Paleta) {
  const { carreta, roble, vistas } = datos,
    a = sembrar(datos.semilla),
    altos = new THREE.Group(),
    bajos = new THREE.Group();
  const tomas = vistas.map(({ desde, mira }) => [
    [desde[0], desde[2]],
    [mira[0], mira[2]],
  ]);
  const sitios: Mata[] = datos.arboles.map(([x, z, e]) => [x, z, e]);
  for (let i = 0; i < 1450; i++) {
    const x = a() * 78 - 39,
      z = a() * 84 - 50,
      e = 0.57 + a() ** 2 * 1.14;
    if (alCamino(x, z) < 3.9 + e || enPlaza(x, z) < 1.15 || alArroyo(x, z) < 3.05 || margenClaro(x, z) < 1.2 + 0.7 * e) continue;
    if ([carreta, roble].some((p) => Math.hypot(p.x - x, p.z - z) < 3.8) || tomas.some((linea) => aLinea(x, z, linea) < 2.6 + e)) continue;
    if (sitios.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < (2.2 + (r + e) * 0.95) ** 2)) continue;
    sitios.push([x, z, e]);
  }
  // Cinco modelos reutilizados. Solo los árboles próximos proyectan sombra y llevan hojas individuales.
  const y = new V(0, 1, 0);
  for (let k = 0; k < 5; k++) {
    const grupo = sitios
      .filter((_, i) => i % 5 === k)
      .map(([x, z, e]) => ({
        cerca: Math.abs(x) < 31 && z > -34 && z < 30,
        m: new THREE.Matrix4().compose(
          new V(x, altura(x, z) - 0.07, z),
          new THREE.Quaternion().setFromAxisAngle(y, a() * vuelta),
          new V(e, e * (0.82 + a() * 0.45), e)
        ),
      }));
    for (const alto of [true, false])
      for (const m of alto ? ejemplar(k + 635, paleta) : doselBajo(paleta, k + 829)) {
        const sectores = new Map<string, THREE.Matrix4[]>();
        for (const { cerca, m: matriz } of grupo) {
          if (!cerca && (!alto || m.material !== paleta.corteza)) continue;
          const z = matriz.elements[14];
          const sector = cerca ? String(Math.floor(z / 15)) : 'fondo';
          if (!sectores.has(sector)) sectores.set(sector, []);
          sectores.get(sector)!.push(matriz);
        }
        for (const [sector, lote] of sectores) {
          const arboles = new THREE.InstancedMesh(m.geometry, m.material, lote.length);
          lote.forEach((matriz, i) => arboles.setMatrixAt(i, matriz));
          arboles.castShadow = sector !== 'fondo' && m.material === paleta.corteza;
          arboles.receiveShadow = sector !== 'fondo';
          (alto ? altos : bajos).add(arboles);
        }
      }
  }
  return { altos, bajos };
}

/** Las manchas de flores y helechos dejan pasar las dos rodadas. */
export function sotobosque(tiempo: THREE.IUniform<number>, clima: THREE.Texture | undefined) {
  const a = sembrar(datos.semilla + 1),
    juncos: Mata[] = [],
    hierbas: Mata[] = [],
    flores: Mata[] = [];
  for (let i = 0; i < 12100; i++) {
    const x = a() * 60 - 30,
      z = a() * 64 - 34,
      d = alCamino(x, z),
      agua = alArroyo(x, z);
    if (d < 1.46 + a() * 0.84 || enPlaza(x, z) < 0.85) continue;
    if (agua < 2.97) {
      if (agua > 1.87 && ruido(x * 0.62, z * 0.62) > 0.4 && a() < 0.52) juncos.push([x, z, 0.32 + a() * 0.52]);
      continue;
    }
    const n = ruido(x * 0.78, z * 0.88),
      enClaro = margenClaro(x, z) < 0.5;
    if (n > (enClaro ? 0.49 : 0.25)) hierbas.push([x, z, (0.4 + n * 0.9) * Math.min(enClaro ? 0.45 : 1, d * 0.28)]);
    if (ruido(x * 0.52 + 10, z * 0.55) > 0.68 && (d < 7.3 || enClaro) && a() > 0.42)
      flores.push([x, z, (enClaro ? 0.47 : 0.75) + a() * (enClaro ? 0.5 : 0.95)]);
  }
  return plantar(geografia, tiempo, clima, juncos, hierbas, flores, a);
}
