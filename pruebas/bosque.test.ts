import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { camino, centro, clave, distancia, vecinas, type Celda } from '../src/reglas/hexagonos.ts';
import { aLinea } from '../src/mundo/geografia.ts';
import { Marcha } from '../src/mundo/marcha.ts';
import { indicePaisaje, LADO } from '../src/mundo/paisaje.ts';
import { alArroyo, altura, casillas, datos, enPuente, geografia, libre, paseo, piso } from '../src/mundo/terrenoBosque.ts';

const { inicio, destino, enemigos } = datos,
  celdas = casillas(enemigos);
const disponible = (c: Celda) => celdas.has(clave(c));
const ruta = paseo(inicio[0], destino, disponible)!;

function alcanzar(origen: Celda, permite: (c: Celda) => boolean) {
  const cola = [origen],
    visitadas = new Set([clave(origen)]);
  for (const c of cola)
    for (const v of vecinas(c)) {
      if (!permite(v) || visitadas.has(clave(v))) continue;
      cola.push(v);
      visitadas.add(clave(v));
    }
  return visitadas;
}

describe('Camino del bosque', () => {
  it('mantiene conectadas las casillas, la fila de salida y el santuario', () => {
    expect(inicio).toHaveLength(4);
    expect(inicio.every(disponible)).toBe(true);
    expect(celdas.has(clave(destino))).toBe(true);
    expect(alcanzar(inicio[0], disponible).size).toBe(celdas.size);
    for (let i = 1; i < inicio.length; i++) expect(distancia(inicio[i - 1], inicio[i])).toBe(1);
    expect(ruta).toHaveLength(23);
    expect(paseo(destino, inicio[0], disponible)?.at(-1)).toEqual(inicio[0]);
  });

  it('separa las dos orillas al cerrar una sola casilla en el centro del puente', () => {
    const puerta = { x: 0, y: 0 },
      abierto = (c: Celda) => disponible(c) && clave(c) !== clave(puerta);
    expect(ruta.map(clave)).toContain(clave(puerta));
    expect(camino(inicio[0], destino, abierto)).toBeNull();
    const sur = alcanzar(inicio[0], abierto),
      norte = alcanzar(destino, abierto);
    expect(sur.size + norte.size + 1).toBe(celdas.size);
    for (const c of celdas.values()) {
      if (c.y > 0) expect(sur.has(clave(c))).toBe(true);
      if (c.y < 0) expect(norte.has(clave(c))).toBe(true);
    }
  });

  it('deja espacio a ambos lados de cada orilla y reserva los puestos y los obstáculos', () => {
    const centros = Array.from(celdas.values(), centro);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        expect(centros.filter(([x, z]) => sx * x > 8 && sz * z > 5).length).toBeGreaterThan(40);
      }
    expect(new Set(enemigos.map(clave)).size).toBe(enemigos.length);
    for (const enemigo of enemigos) {
      expect(libre(enemigo)).toBe(true);
      expect(disponible(enemigo)).toBe(false);
      expect(vecinas(enemigo).filter(disponible).length).toBeGreaterThanOrEqual(4);
    }
    for (const p of datos.obstaculos) expect(centros.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < p.radio)).toBe(false);
  });

  it('solo permite cruzar por el puente y deja sus pasos por encima del agua', () => {
    expect(camino(inicio[0], destino, (c) => libre(c) && !enPuente(...centro(c)))).toBeNull();
    for (const c of casillas().values()) {
      const [x, z] = centro(c);
      if (alArroyo(x, z) < 3) expect(enPuente(x, z)).toBe(true);
      expect(piso(x, z)).toBeGreaterThan(geografia.NIVEL_AGUA);
    }
    const { x, z } = datos.puente;
    expect(altura(x, z)).toBeLessThan(geografia.NIVEL_AGUA);
    expect(piso(x, z)).toBeGreaterThan(0);
    expect(
      aLinea(4, 3, [
        [0, 0],
        [0, 0],
      ])
    ).toBe(5);
  });

  it.each([false, true])('la marcha conserva los cuatro lugares y todos los avisos con movimiento reducido %s', (quieto) => {
    const figuras = inicio.map(() => new THREE.Group()),
      pasos: string[] = [];
    const marcha = new Marcha(figuras, new Map(), piso, 0.65);
    marcha.alPisar = (c) => pasos.push(clave(c));
    marcha.situar(inicio);
    marcha.caminar(ruta);
    expect(marcha.marcas.count).toBe(ruta.length);
    for (let i = 0; i < (quieto ? 1 : 200); i++) marcha.actualizar(0.1, quieto);
    expect(marcha.actual).toEqual(destino);
    expect(marcha.andando).toBe(false);
    expect(marcha.marcas.count).toBe(0);
    expect(pasos).toEqual(ruta.map(clave));
    figuras.forEach(({ position }, i) => {
      const [x, z] = centro(ruta[ruta.length - 1 - i]);
      expect(position.distanceTo(new THREE.Vector3(x, piso(x, z), z))).toBeLessThan(0.001);
    });
  });

  it('carga un clima propio con orillas más húmedas que las laderas', () => {
    const mapa = readFileSync('public/bosque/clima.bin');
    expect(mapa.length).toBe(LADO * LADO * 4);
    expect(mapa.equals(readFileSync('public/pueblo/clima.bin'))).toBe(false);
    let orilla = 0,
      ladera = 0;
    for (let x = -12; x <= 12; x++) {
      orilla += mapa[indicePaisaje(x, 0)];
      ladera += mapa[indicePaisaje(x, -12)];
    }
    expect((orilla - ladera) / 25).toBeGreaterThan(95);
  });
});
