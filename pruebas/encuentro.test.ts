import { existsSync, readFileSync } from 'node:fs';
import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import guion from '../src/datos/escenas/encuentro.json';
import datos from '../src/datos/escenarios/junquera.json';
import { Marcha } from '../src/mundo/marcha.ts';
import { CERCA, FORMACION, formar, JEFE, puestos, VUELVEN } from '../src/reglas/encuentro.ts';
import { libre } from '../src/reglas/escenario.ts';
import { camino, clave, distancia } from '../src/reglas/hexagonos.ts';

const seis = puestos(4), ruta = (a: { x: number; y: number }, b: { x: number; y: number }) => camino(a, b, libre);

describe('El encuentro con los bandidos', () => {
  it('trae a los rivales de la misión según cuántos héroes hay, con el jefe primero', () => {
    expect([2, 3, 4].map((n) => puestos(n).length)).toEqual([4, 5, 7]);
    for (const n of [2, 3, 4]) expect(puestos(n).map((p) => p.quien)).toEqual(['jefe', ...Array(puestos(n).length - 1).fill('bandido')]);
  });
  it('da los primeros lugares a quienes pelean, sin repetir ninguno', () => {
    expect(formar([0, 1, 2, 3], 4)).toEqual([0, 1, 2, 3]);
    expect(formar([2, 3], 4)).toEqual([2, 3, 0, 1]); // Cronista y Velada al frente
    expect(formar([1, 2, 3], 4)).toEqual([3, 0, 1, 2]);
  });
  it('pone a cada quien en una casilla libre y distinta', () => {
    const casillas = [...FORMACION, ...seis.map((p) => p.va)];
    for (const c of [...casillas, ...VUELVEN, ...seis.map((p) => p.sale)]) expect(libre(c), clave(c)).toBe(true);
    expect(new Set(casillas.map(clave)).size).toBe(casillas.length);
  });
  it('deja aire entre los dos grupos', () => {
    for (const h of FORMACION) for (const { va } of seis) expect(distancia(h, va), `${clave(h)} y ${clave(va)}`).toBeGreaterThanOrEqual(3);
  });
  it('permite caminar del muelle a la plazoleta, y la banda sale antes de que el grupo la toque', () => {
    const paso = ruta(datos.salida[0], FORMACION[0])!;
    expect(paso).toBeTruthy(); expect(paso.some((c) => distancia(c, JEFE) <= CERCA)).toBe(true);
    for (const { sale, va } of seis) expect(ruta(sale, va), clave(sale)).toBeTruthy();
    for (const [i, c] of VUELVEN.entries()) expect(ruta(c, FORMACION[i])).toBeTruthy();
    expect(Math.min(...seis.map((p) => distancia(paso.find((c) => distancia(c, JEFE) <= CERCA)!, p.va)))).toBeGreaterThanOrEqual(2);
  });
  it.each([false, true])('una orden desde el mapa se detiene al entrar en la plaza, movimiento reducido %s', (quieto) => {
    const pasos = ruta(datos.salida[0], JEFE)!;
    const marcha = new Marcha(datos.salida.map(() => new Group()), new Map(), () => 0);
    marcha.situar(datos.salida);
    marcha.alPisar = (c) => { if (distancia(c, JEFE) <= CERCA) marcha.parar(); };
    marcha.caminar(pasos);
    for (let i = 0; i < pasos.length * 12 && marcha.andando; i++) marcha.actualizar(0.1, quieto);
    expect(marcha.actual).toEqual(pasos.find((c) => distancia(c, JEFE) <= CERCA));
    expect(marcha.andando).toBe(false);
    expect(marcha.marcas.count).toBe(0);
  });
  it('usa animaciones y sonidos que existen', () => {
    const clips = (q: string) => { const b = readFileSync(`public/heroes/${q}.glb`), n = b.readUInt32LE(12); return (JSON.parse(b.toString('utf8', 20, 20 + n)).animations as { name: string }[]).map((a) => a.name); };
    expect(clips('jefe')).toEqual(expect.arrayContaining(['reposo', 'caminar', 'llamar']));
    expect(clips('bandido')).toEqual(expect.arrayContaining(['reposo', 'sigilo']));
    for (const s of ['asta', 'silbido', 'acero']) expect(existsSync(`public/sonidos/${s}.mp3`), s).toBe(true);
    expect(Object.keys(guion.tomas)).toEqual(['llega', 'llama', 'banda', 'frente']);
  });
});
