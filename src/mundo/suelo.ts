import * as THREE from 'three';
import { ocupa, piezas } from '../reglas/escenario.ts';
import { tiempo } from './ambiente.ts';
import type { Obra } from './edificios.ts';
import { crearSuelo } from './senderos.ts';
import { sembrar } from './ruido.ts';
import type { Taller } from './taller.ts';
import { alArroyo, alCamino, altura, enMuelle, enPlaza, enPuente, geografia, lago } from './terreno.ts';

const casas = piezas.filter((p) => ['casa', 'casona', 'molino', 'capilla', 'cordeleria', 'ahumadero', 'atalaya'].includes(p.tipo)).map((p) => { const r = ((p.giro ?? 0) * Math.PI) / 180; return { x: p.x, z: p.z, c: Math.cos(r), s: Math.sin(r), l: p.largo! / 2, a: p.ancho! / 2 }; });

/** Metros hasta el muro más cercano; negativo adentro. */
function aCasa(x: number, z: number): number {
  let mejor = 9;
  for (const { x: cx, z: cz, c, s, l, a } of casas) {
    const dx = x - cx, dz = z - cz; if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
    const u = Math.abs(dx * c - dz * s) - l, v = Math.abs(dx * s + dz * c) - a;
    mejor = Math.min(mejor, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)));
  }
  return mejor;
}

export const lumbre = { value: 1 };
export function suelo({ fotos }: Obra, focos: THREE.Vector3[]): THREE.Mesh {
  return crearSuelo(geografia, fotos, focos, tiempo, lumbre, aCasa);
}

/** Piedras sueltas a la orilla de los caminos, junto a los muros y en la ribera. */
export function guijarros(t: Taller): void {
  const a = sembrar(90), tonos = ['#ffffff', '#f4ead8', '#e6e4df', '#d8cfc0']; // claras: al pie del suelo todo se oscurece a la mitad
  for (let i = 0, n = 0; i < 19000 && n < 820; i++) {
    const x = -48 + a() * 74, z = -46 + a() * 72, c = alCamino(x, z), l = lago(x, z), arroyo = alArroyo(x, z);
    const vereda = c > 0.95 && c < 2.7, ribera = (l > -1.6 && l < 0.4) || (arroyo > 1.5 && arroyo < 2.9), muro = Math.abs(aCasa(x, z) - 0.45) < 0.3;
    if (!(vereda || ribera || muro) || a() > (ribera ? 1 : 0.6) || enPlaza(x, z) < 1.02 || enPuente(x, z) || enMuelle(x, z) || aCasa(x, z) < 0.12 || piezas.some((p) => ocupa(p, x, z, 0.05))) continue;
    const r = (ribera ? 0.07 : 0.045) + a() ** 3 * (ribera ? 0.24 : 0.13); n++;
    t.piedra(r, [x, altura(x, z) + r * 0.12, z], Math.floor(a() * 900), 0.55 + a() * 0.3, 1, tonos[Math.floor(a() * 4)]);
  }
}
