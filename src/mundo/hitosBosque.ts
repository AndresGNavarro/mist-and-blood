import * as THREE from 'three';
import { ruido, sembrar, suave } from './ruido.ts';
import { Taller, type Material, type Trio } from './taller.ts';
import { alArroyo, alCamino, altura, datos, enPlaza, margenClaro, tablero } from './terrenoBosque.ts';

const V = THREE.Vector3,
  pi = Math.PI,
  lados = [-1, 1],
  oro = '#ffc468';

function farol(t: Taller, luces: THREE.Vector3[], x: number, y: number, z: number, lado: number): void {
  t.en(x, y, z, lado < 0 ? 0 : pi, () => {
    t.viga([0, -0.6, 0], [-0.14, 3.54, 0], 0.23);
    t.viga([-0.49, 3.15, 0], [1.02, 3.38, 0], 0.17);
    t.viga([-0.1, 2.44, 0], [0.59, 3.29, 0], 0.125);
    for (let k = 0; k < 5; k++) t.caja('junco', 0.266, 0.058, 0.266, [-0.11, 2.86 + k * 0.081, 0], [0.02, 0.05 * k, 0.07]);
    for (const h of [0.5, 0.83, 3.5]) t.caja('hierro', 0.27, 0.1, 0.27, [-0.04 * h, h, 0]);
    const azul = '#25202e',
      canto = '#4e5362',
      cobre = '#b76236',
      luz = '#ffbe67',
      oscuro = '#191622';
    const pieza = (g: THREE.BufferGeometry, p: Trio, tono: string, r: Trio = [0, 0, 0]) => t.poner('forja', g, { p, tono, r });
    const banda = (w: number, h: number, y: number, color: string, d = w) => t.caja('forja', w, h, d, [0, y, 0], undefined, color);
    const boton = (x: number, y: number, z: number, r: number, tono: string) => pieza(new THREE.IcosahedronGeometry(r, 0), [x, y, z], tono);
    // El anclaje usa las dos cintas remachadas del puente.
    for (const dx of [0.64, 0.91]) {
      t.en(dx, 3.15 + 0.152 * (dx + 0.49), 0, 0, () => {
        banda(0.061, 0.196, 0, azul, 0.189);
        for (const k of lados) boton(0, 0, 0.098 * k, 0.02, luz);
      });
    }
    t.caja('forja', 0.075, 0.205, 0.196, [1.006, 3.375, 0], [0, 0, 0.148], cobre);
    t.en(0.82, 2.52, 0, 0.24, () => {
      pieza(new THREE.TorusGeometry(0.104, 0.022, 6, 18), [0, 0.655, 0], azul);
      pieza(new THREE.TorusGeometry(0.095, 0.0075, 4, 18), [0, 0.655, 0.016], luz);
      pieza(new THREE.CylinderGeometry(0.052, 0.107, 0.086, 8), [0, 0.508, 0], cobre);
      pieza(new THREE.CylinderGeometry(0.077, 0.406, 0.222, 4), [0, 0.378, 0], azul, [0, pi / 4, 0]);
      for (const s of lados)
        for (const q of lados) {
          t.viga([s * 0.052, 0.493, q * 0.052], [s * 0.283, 0.267, q * 0.283], 0.019, 'forja', cobre);
          t.viga([s * 0.203, -0.228, q * 0.203], [s * 0.203, 0.249, q * 0.203], 0.04, 'forja', azul);
        }
      banda(0.586, 0.019, 0.27, luz);
      banda(0.567, 0.059, 0.238, oscuro);
      banda(0.511, 0.01, 0.21, cobre);
      banda(0.456, 0.046, -0.238, oscuro);
      banda(0.459, 0.012, -0.219, luz);
      banda(0.501, 0.032, -0.268, azul);
      pieza(new THREE.CylinderGeometry(0.305, 0.08, 0.156, 4), [0, -0.357, 0], azul, [0, pi / 4, 0]);
      pieza(new THREE.CylinderGeometry(0.086, 0.071, 0.021, 8), [0, -0.437, 0], cobre);
      pieza(new THREE.OctahedronGeometry(0.086).scale(0.76, 1.37, 0.76), [0, -0.541, 0], luz);

      t.caja('brasa', 0.396, 0.441, 0.396, [0, 0, 0]);
      for (let i = 0; i < 4; i++)
        t.en(0, 0, 0, (i * pi) / 2, () => {
          for (const s of lados) {
            t.caja('forja', 0.007, 0.433, 0.008, [s * 0.187, 0, 0.224], undefined, cobre);
            for (const y of [-0.24, 0.24]) boton(s * 0.174, y, y > 0 ? 0.286 : 0.234, 0.016, luz);
            t.caja('forja', 0.422, 0.012, 0.012, [0, 0.171 * s, 0.207], undefined, oscuro);
            for (const q of lados) t.viga([s * 0.18, q * 0.068, 0.207], [s * 0.085, q * 0.171, 0.207], 0.012, 'forja', azul);
          }
          // El motivo de ocho rayos de la clave del santuario se repite en el vidrio.
          pieza(new THREE.RingGeometry(0.082, 0.106, 20), [0, 0, 0.213], oscuro);
          pieza(new THREE.RingGeometry(0.081, 0.086, 20), [0, 0, 0.215], cobre);
          for (let j = 0; j < 8; j++) {
            const a = (j * pi) / 4,
              d = j % 2 ? 0.123 : 0.178;
            t.viga(
              [0.046 * Math.cos(a), 0.046 * Math.sin(a), 0.211],
              [d * Math.cos(a), d * Math.sin(a), 0.211],
              j % 2 ? 0.009 : 0.014,
              'forja',
              oscuro
            );
          }
          t.caja('forja', 0.071, 0.071, 0.018, [0, 0, 0.212], [0, 0, pi / 4], oscuro);
          t.caja('forja', 0.045, 0.045, 0.016, [0, 0, 0.224], [0, 0, pi / 4], luz);
          for (const s of lados) {
            t.caja('forja', 0.095, 0.017, 0.018, [s * 0.099, 0.32, 0.214], undefined, canto);
            for (let k = 0; k < 3; k++) t.caja('forja', 0.01, 0.014, 0.018, [s * (0.055 + k * 0.04), 0.235, 0.281], undefined, cobre);
          }
        });
      luces.push(t.punto(0, 0, 0));
    });
  });
}

/** Los remates se apoyan en cada poste y el rombo marca las dos entradas y la mitad del puente. */
function remate(t: Taller, x: number, h: number, d: number, rombo: boolean): void {
  t.caja('forja', 0.306, 0.022, 0.306, [x, h + 1.164, d], undefined, '#d8924b');
  t.caja('forja', 0.308, 0.037, 0.308, [x, h + 1.237, d], undefined, '#2b2935');
  t.caja('forja', 0.245, 0.014, 0.245, [x, h + 1.261, d], undefined, '#af6443');
  for (const q of lados)
    t.poner('forja', new THREE.IcosahedronGeometry(0.032, 0), { p: [x + 0.084 * q, h + 1.271, d + 0.076], tono: '#ffcc71' });
  if (!rombo) return;
  t.caja('forja', 0.255, 0.37, 0.246, [x, h + 0.56, d], undefined, '#922e28');
  for (const s of lados) {
    t.caja('forja', 0.259, 0.022, 0.258, [x, h + 0.56 + s * 0.17, d], undefined, '#f6a344');
    t.caja('forja', 0.121, 0.121, 0.028, [x, h + 0.56, d + s * 0.125], [0, 0, pi / 4], '#eeb361');
    t.caja('forja', 0.063, 0.063, 0.035, [x, h + 0.56, d + s * 0.133], [0, 0, pi / 4], '#592228');
  }
}

function pasarela(t: Taller, luces: THREE.Vector3[]): void {
  const { x, z, ancho, largo } = datos.puente,
    borde = ancho / 2 - 0.16,
    n = Math.ceil(largo / 0.36);
  t.en(x, 0, z, 0, () => {
    for (let i = 0; i < n; i++) {
      const d = largo * ((i + 0.5) / n - 0.5),
        h = tablero(d + z);
      t.caja(
        'madera',
        ancho + t.azar() * 0.18,
        0.17,
        largo / n - 0.015,
        [t.azar() * 0.1 - 0.05, h - 0.083, d],
        [(2.88 * d) / (largo * largo), t.azar() * 0.022, 0],
        i % 4 ? '#eee3ca' : '#b6b29b',
        [9, 1, 1]
      );
      for (const s of lados) t.caja('hierro', 0.071, 0.022, 0.07, [s * 1.6, h + 0.007, d]);
    }
    for (const s of lados)
      for (let i = 0; i <= 6; i++) {
        const d = ((i - 3) * (largo - 0.45)) / 6,
          h = tablero(d + z),
          px = borde * s;
        t.viga([px * 0.93, -1.8, d], [px, h + 1.17, d], 0.23);
        t.caja('hierro', 0.281, 0.081, 0.281, [px, h + 1.12, d]);
        t.caja('madera', 0.305, 0.075, 0.305, [px, h + 1.2, d]);
        for (let k = 0; k < 3; k++) t.caja('junco', 0.27, 0.05, 0.27, [px, h + 0.8 + k * 0.064, d], [0.024, 0.03 * k, 0.03]);
        remate(t, px, h, d, i % 3 === 0);
        if (!i) continue;
        const prev = d - (largo - 0.45) / 6,
          antes = tablero(prev + z);
        t.viga([px * 0.77, antes - 0.28, prev], [px * 0.77, h - 0.28, d], 0.31);
        t.viga([px, -0.7, prev], [px, h - 0.12, d], 0.2);
        for (const m of [0.46, 0.93])
          t.rama(
            'junco',
            Array.from({ length: 9 }, (_, j) => {
              const w = j / 8;
              return new V(px, antes + (h - antes) * w + m - 0.18 * Math.sin(w * pi), prev + w * (d - prev));
            }),
            0.048,
            0.048,
            6
          );
      }
  });
  for (const s of lados) farol(t, luces, x + s * (borde + 0.56), 0, z - s * (largo / 2 - 0.15), s);
}

function carreta(t: Taller): void {
  const { x, z, giro } = datos.carreta;
  const rueda = () => {
    for (let i = 0; i < 12; i++) {
      const j = (i * pi) / 6;
      t.viga([0, 0, 0], [0, 0.81 * Math.sin(j), 0.81 * Math.cos(j)], 0.078);
    }
    for (const [r, k] of [
      [0.79, 0.105],
      [0.89, 0.038],
    ])
      t.poner(k > 0.1 ? 'madera' : 'hierro', new THREE.TorusGeometry(r, k, 7, 22), { r: [0, pi / 2, 0] });
    t.poner('madera', new THREE.CylinderGeometry(0.188, 0.18, 0.42, 10), { r: [0, 0, pi / 2] });
    t.poner('hierro', new THREE.CylinderGeometry(0.084, 0.084, 0.45, 10), { r: [0, 0, pi / 2] });
  };
  t.en(
    x,
    altura(x, z) + 0.83,
    z,
    giro,
    () => {
      for (let i = 0; i < 8; i++) t.caja('madera', 0.238, 0.145, 3.13, [i * 0.247 - 0.84, 0.17, 0]);
      for (const s of lados) {
        t.viga([0.74 * s, 0.02, -1.47], [0.56 * s, -0.21, 3.5], 0.136);
        for (let i = 0; i < 4; i++) {
          const w = i * 0.22;
          if (s < 0 || i !== 3) t.caja('madera', 3.19, 0.19, 0.087, [s * (0.96 + w * 0.3), 0.39 + w, 0], [0, pi / 2, 0.035 * t.azar()]);
          t.caja('madera', 1.98 + w * 0.54, 0.19, 0.09, [0, 0.39 + w, s * 1.52]);
        }
        for (const d of [-1.48, 0.34, 1.48]) t.viga([s * 0.98, 0.08, d], [s * 1.32, 1.27, d], 0.13);
        t.en(1.19 * s, 0, -0.38, 0, rueda);
      }
      t.en(-0.04, 0.96, -0.52, 0.32, () => {
        t.poner(
          'madera',
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.41, 0],
              [0.51, 0.68],
              [0.42, 1.3],
              [0, 1.3],
            ].map((p) => new THREE.Vector2(...p)),
            14
          ),
          { p: [0, -0.66, 0] }
        );
        for (const d of [-0.52, -0.26, 0.28, 0.54])
          t.poner('hierro', new THREE.CylinderGeometry(0.52 - Math.abs(d) * 0.12, 0.52 - Math.abs(d) * 0.12, 0.078, 14), { p: [0, d, 0] });
      });
      t.caja('lona', 1.42, 0.71, 1.2, [0, 0.69, 0.75], [0, 0.11, 0], '#bcc3a7');
      t.caja('lona', 0.55, 0.88, 0.95, [1.16, 0.99, 0.96], [0, 0, -0.2], '#b54633');
    },
    0.18
  );
  t.en(x + 1.57, altura(x + 1.57, z + 1.35) + 0.22, z + 1.35, -0.16, () => {
    t.poner('madera', new THREE.TorusGeometry(0.76, 0.084, 6, 21), { r: [pi * 0.5, 0, -0.11] });
    for (let i = 0; i < 5; i++) t.viga([0, 0, 0], [0.73 * Math.cos(i * 1.2), 0, 0.73 * Math.sin(i * 1.2)], 0.08);
  });
}

/** El mismo sol de ocho puntas en las ofrendas y en la clave de la bóveda. */
function emblema(t: Taller, r: number): void {
  t.poner('barro', new THREE.TorusGeometry(r, 0.047, 7, 30), { tono: oro });
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      d = r * (i % 2 ? 1.22 : 1.52);
    t.viga([r * 0.35 * Math.cos(a), r * 0.35 * Math.sin(a), 0], [d * Math.cos(a), d * Math.sin(a), 0], 0.058, 'barro', oro);
  }
  t.poner('brasa', new THREE.OctahedronGeometry(r * 0.34));
}

function santuario(t: Taller, luces: THREE.Vector3[]): void {
  const { x, z } = datos.santuario;
  t.en(x, 0.05, z, 0, () => {
    for (const s of lados) {
      const u = s * 2.8;
      for (let i = 0; i < 6; i++) {
        const ancho = i === 0 ? 1.61 : i === 5 ? 1.44 : 1.18;
        t.caja('piedra', ancho, 0.52, ancho, [u, i * 0.51 + 0.23, 0], [0, 0.08 * t.azar(), 0], undefined, [3, 2, 3]);
      }
      for (const k of lados) t.poner('piedra', new THREE.CylinderGeometry(0.13, 0.19, 2.15, 8), { p: [u + k * 0.38, 1.5, 0.61] });
      t.caja('lona', 0.59, 2.34, 0.048, [u, 1.81, 0.69], [0, 0, 0.025 * s], '#942f22');
      t.en(u, 2.33, 0.746, 0, () => emblema(t, 0.19));
      for (let i = 0; i < 4; i++) {
        const d = 3.85 + i * 0.74;
        for (let j = 0; j < 5 - i; j++)
          t.caja('piedra', 0.76, 0.48, 0.99, [s * d, j * 0.47 + 0.17, -0.12 * i], [0, 0.16 * t.azar(), 0.04 * t.azar()]);
      }
      farol(t, luces, s * 4.36, 0, 1.88, s);
    }
    for (let i = 0; i < 17; i++) {
      const a = ((i + 0.5) * pi) / 17,
        cima = i === 8;
      t.caja(
        'piedra',
        0.574,
        cima ? 1.76 : 1.16,
        cima ? 1.47 : 1.18,
        [Math.cos(a) * 2.8, 3 + Math.sin(a) * 2.8, 0],
        [0, 0, a - pi / 2],
        cima ? '#ffecd1' : undefined,
        [2, 4, 3]
      );
      t.caja('piedra', 0.64, 0.19, 1.43, [Math.cos(a) * 3.36, 3 + Math.sin(a) * 3.36, 0], [0, 0, a - pi / 2], '#b9c6a3');
    }
    t.en(0, 5.79, 0.81, 0, () => emblema(t, 0.55));
    for (let i = 0; i < 4; i++) t.caja('piedra', 3.6 - 0.48 * i, 0.32, 1.53 - 0.18 * i, [0, 0.14 + i * 0.31, -4.6]);
    t.en(0, 2.31, -4.6, 0, () => emblema(t, 0.81));
    for (let i = 0; i < 15; i++) {
      const a = t.azar() * 2.22 - 1.11,
        h = 0.21 + 0.25 * t.azar(),
        d = -4.26 + t.azar() * 0.37;
      t.poner('cera', new THREE.CylinderGeometry(0.051, 0.073, h, 7), { p: [a, 1.22 + h / 2, d] });
      t.poner('brasa', new THREE.OctahedronGeometry(0.058).scale(0.68, 1.6, 0.68), { p: [a, 1.25 + h, d] });
    }
    luces.push(t.punto(0, 2.31, -4.52));
  });
}

function roble(t: Taller, luces: THREE.Vector3[]): void {
  const { x, z } = datos.roble;
  t.en(x, altura(x, z) - 0.23, z, -0.6, () => {
    for (const s of lados) {
      t.rama(
        'corteza',
        [
          new V(0, -0.9, 0),
          new V(s * 0.49, 1.8, 0),
          new V(s * 0.64, 3.33, 0.14),
          new V(s * 1.47, 4.93, 0.27),
          new V(s * 2.38, 5.7 + s * 0.68, 0.11),
        ],
        1.15,
        0.52,
        12
      );
      for (let i = 0; i < 6; i++) {
        const a = i * 1.04;
        t.rama(
          'corteza',
          [
            new V(s * 2.04 + 0.41 * Math.cos(a), 5.29 + s * 0.68, 0.16 + 0.38 * Math.sin(a)),
            new V(s * 2.69 + 0.46 * Math.cos(a), 5.81 + s * 0.68 + t.azar() * 1.17, 0.17 + 0.45 * Math.sin(a)),
          ],
          0.27,
          0.018,
          5,
          '#ffca8b'
        );
        t.rama(
          'corteza',
          [
            new V(0.36 * s, 2.8, 0),
            new V(1.26 * s, 0.85, Math.sin(a)),
            new V(s * (1.31 + Math.cos(a)), 0.21, 2 * Math.sin(a)),
            new V(s * (2 + Math.cos(a)), -0.9, 3.11 * Math.sin(a)),
          ],
          0.43,
          0.08,
          7
        );
      }
    }
    const cuerda = Array.from({ length: 21 }, (_, i) => new V((i - 10) * 0.23, 4.16 + 0.012 * (i - 10) ** 2 + 0.05 * (i - 10), 1.28));
    t.rama('junco', cuerda, 0.043, 0.043, 6);
    for (let i = 2; i < 20; i += 2) {
      const p = cuerda[i],
        h = 0.5 + t.azar() * 0.81;
      t.caja('lona', 0.21, h, 0.034, [p.x, p.y - h / 2, p.z], [0.05, 0.27 * t.azar(), 0.13 * t.azar()], i % 4 ? '#c64328' : '#ffdd84');
    }
    t.en(0, 2.58, 1.29, 0, () => emblema(t, 0.48));
    luces.push(t.punto(0, 2.59, 1.78));
  });
}

/** La huella de cada pieza se reserva en el mismo plano que usan las rutas. */
function cubrirFlancos(t: Taller, luces: THREE.Vector3[]) {
  for (const { x, z, tipo } of datos.obstaculos)
    t.en(x, altura(x, z), z, x * 0.37, () => {
      if (tipo === 'ruina') {
        for (let j = -1; j <= 1; j++) {
          const h = 1 + Math.abs(j) * 1.15 + j * 0.7;
          t.caja('piedra', 1.17, 0.46, 1.22, [1.16 * j, 0.13, 0]);
          t.poner('piedra', new THREE.CylinderGeometry(0.39, 0.48, h, 9), { p: [1.16 * j, h / 2 + 0.25, 0], r: [0.13, 0.24, j * 0.14] });
          t.caja('piedra', 1.05, 0.24, 1.08, [1.16 * j - j * h * 0.12, h + 0.29, 0.19], [0.11, 0.17, 0.12 * j]);
        }
        t.en(-0.89, 1.97, 0.62, 0, () => emblema(t, 0.28));
      } else if (tipo === 'carga') {
        for (const s of lados) {
          t.caja('madera', 0.97, 0.94, 0.94, [s * 0.5, 0.47, 0]);
          for (const q of lados) {
            t.viga([s * 0.5 - 0.45, 0.05, 0.49 * q], [s * 0.5 + 0.45, 0.9, 0.49 * q], 0.088, 'madera', '#c5a683');
            t.caja('hierro', 0.075, 0.98, 1, [s * 0.5 + q * 0.39, 0.5, 0]);
          }
        }
        t.poner('madera', new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12), { p: [0.31, 1.42, 0] });
        for (const y of [1.11, 1.73]) t.poner('hierro', new THREE.CylinderGeometry(0.38, 0.38, 0.081, 12), { p: [0.31, y, 0] });
        t.caja('lona', 0.77, 0.43, 0.93, [-0.5, 1.12, 0], [0, 0.07, 0.08], '#be4d2b');
      } else if (tipo === 'fogata') {
        for (let i = 0; i < 10; i++) t.piedra(0.28, [Math.cos(i * 0.628) * 0.88, 0.09, Math.sin(i * 0.628) * 0.88], i, 0.79, 1);
        for (let i = 0; i < 6; i++) t.viga([0, 0.89, 0], [0.7 * Math.cos(i * 1.05), 0, 0.7 * Math.sin(i * 1.05)], 0.17, 'corteza');
        for (let i = 0; i < 7; i++)
          t.poner('brasa', new THREE.OctahedronGeometry(0.25).scale(1, t.azar() * 2.4 + 1.2, 1), {
            p: [0.33 * Math.cos(i), 0.42, 0.33 * Math.sin(i)],
          });
        luces.push(t.punto(0, 0.95, 0));
      } else {
        t.poner('corteza', new THREE.CylinderGeometry(0.64, 0.86, 1.37, 11), { p: [0, 0.47, 0] });
        t.poner('madera', new THREE.CylinderGeometry(0.59, 0.59, 0.039, 11), { p: [0, 1.16, 0], tono: '#fcda9d' });
        t.rama('corteza', [new V(0, 0.45, 0), new V(0.89, 0.89, 0), new V(1.16, 1.38, -0.13)], 0.28, 0.09, 7);
      }
    });
}

export function hitos(paleta: Record<Material, THREE.MeshStandardMaterial>) {
  const t = new Taller(),
    luces: THREE.Vector3[] = [],
    a = sembrar(datos.semilla + 3);
  pasarela(t, luces);
  santuario(t, luces);
  carreta(t);
  roble(t, luces);
  cubrirFlancos(t, luces);
  const { x: fx, z: fz } = datos.farolCarreta;
  farol(t, luces, fx, altura(fx, fz), fz, -1);
  for (let i = 0; i < 1550; i++) {
    const x = (a() - 0.5) * 57,
      z = i < 380 ? (a() - 0.5) * 11 : a() * 59 - 32;
    if (Math.abs(x) < 2.56 && Math.abs(z) < datos.puente.largo / 2) continue;
    const d = alCamino(x, z),
      y = altura(x, z),
      rio = alArroyo(x, z);
    const r = d < 3.5 || enPlaza(x, z) < 1.08 || margenClaro(x, z) < 1.4 ? 0.035 + a() * 0.105 : 0.1 + a() ** 3 * (rio < 3 ? 0.48 : 1.33);
    t.piedra(r, [x, y, z], a() * 67, 0.33 + a() * 0.68, r > 0.26 ? 1 : 0, a() > 0.4 ? '#a7ac91' : '#818b84');
    if (i % 13 === 0 && d > 2.4 && d < 6 && rio > 3)
      for (let k = 0; k < 5; k++) {
        const u = x + a(),
          v = z + a(),
          s = 0.062 + a() * 0.091,
          h = altura(u, v);
        t.poner('cera', new THREE.CylinderGeometry(s * 0.28, s * 0.45, s * 1.95, 6), { p: [u, h + s * 0.86, v] });
        t.poner('barro', new THREE.SphereGeometry(s * 1.17, 9, 4, 0, 2 * pi, 0, 1.65), { p: [u, h + s * 1.65, v], tono: '#e04d21' });
      }
  }
  const obra = t.terminar(paleta, (g, m) => {
    if (m !== 'piedra' && m !== 'madera' && m !== 'roca') return;
    const p = g.getAttribute('position'),
      c = g.getAttribute('color');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const k = 0.52 + 0.48 * suave(-0.18, 0.53, y - altura(x, z));
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
      if (m === 'piedra')
        p.setXYZ(i, x + 0.12 * (ruido(x, y, z) - 0.5), y + 0.13 * (ruido(y, z, x) - 0.5), z + 0.09 * (ruido(z, x, y) - 0.5));
    }
  });
  return { obra, luces };
}
