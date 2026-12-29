import { describe, expect, test } from 'vitest';
import enemigos from '../src/datos/enemigos.json';
import { accionEnNivel, enemigoEnNivel, prepararMision, puestosDe, type TipoEnemigo } from '../src/reglas/misiones.ts';
import type { AccionEnemiga } from '../src/reglas/enemigos.ts';

const tipos = Object.keys(enemigos) as TipoEnemigo[], NIVELES = [0, 1, 2, 3, 4, 5, 6, 7];

describe('enemigos por nivel', () => {
  test('cada tabla tiene los ocho niveles y ningún valor baja al subir', () => {
    for (const t of tipos) for (const tabla of Object.values(enemigos[t].niveles)) for (const columna of Object.values(tabla)) if (Array.isArray(columna)) {
      expect(columna, t).toHaveLength(8);
      expect([...columna].sort((a, b) => a - b), t).toEqual(columna);
    }
  });
  test('la vida suelta de cada ficha es la de nivel 1', () => {
    const vida = (t: TipoEnemigo, rango: 'normal' | 'elite') => enemigoEnNivel(t, 1, rango, 1).vida;
    expect([enemigos.eco.vida, enemigos.bandido.vida, enemigos.guardian.vida, enemigos.guardian.vidaElite, enemigos.jefe.vidaPorHeroe])
      .toEqual([vida('eco', 'normal'), vida('bandido', 'normal'), vida('guardian', 'normal'), vida('guardian', 'elite'), vida('jefe', 'normal')]);
  });
  test('en nivel 1, un enemigo normal hace exactamente lo que dicen sus acciones', () => {
    for (const t of tipos) for (const a of enemigos[t].acciones as AccionEnemiga[]) expect(accionEnNivel(t, a, 1, 'normal')).toEqual(a);
  });
  test('las acciones suben lo mismo que la tabla, y quien no se mueve sigue sin moverse', () => {
    const accion = (t: TipoEnemigo, nombre: string) => (enemigos[t].acciones as AccionEnemiga[]).find((a) => a.nombre === nombre)!;
    expect(accionEnNivel('bandido', accion('bandido', 'Tajo'), 4, 'normal')).toMatchObject({ mover: 4, golpe: 3 });
    expect(accionEnNivel('guardian', accion('guardian', 'Vigilia'), 7, 'elite')).toMatchObject({ mover: 0, golpe: 7 });
    expect(accionEnNivel('jefe', accion('jefe', 'Llamar a la banda'), 5, 'normal')).toMatchObject({ mover: 0, golpe: 0, llama: { mover: 3, golpe: 3 } });
    for (const t of tipos) for (const a of enemigos[t].acciones as AccionEnemiga[]) for (const n of NIVELES) expect(accionEnNivel(t, a, n, 'normal').golpe).toBeGreaterThanOrEqual(a.golpe ? 1 : 0);
  });
  test('solo la vida del jefe crece con el grupo, y no tiene versión élite', () => {
    expect([2, 3, 4].map((n) => enemigoEnNivel('jefe', 1, 'normal', n).vida)).toEqual([20, 30, 40]);
    expect(enemigoEnNivel('eco', 1, 'normal', 4).vida).toBe(3);
    expect(() => enemigoEnNivel('jefe', 1, 'elite', 2)).toThrow('Jefe');
    expect(() => enemigoEnNivel('eco', 8, 'normal', 2)).toThrow(RangeError);
  });
  test('el bandido élite deja con desventaja desde el nivel 4', () => {
    expect(NIVELES.filter((n) => enemigoEnNivel('bandido', n, 'elite', 2).daDesventaja)).toEqual([4, 5, 6, 7]);
    expect(enemigoEnNivel('bandido', 7, 'normal', 2).daDesventaja).toBe(false);
  });
});

describe('preparar una misión', () => {
  test('junta el nivel, el pago y los enemigos de ese grupo', () => {
    const m = prepararMision('bandidos', [3, 4, 4], 'dificil');
    expect(m).toMatchObject({ nivel: 3, oro: 3, trampa: 5, experiencia: 10, refuerzos: null });
    expect(m.enemigos).toHaveLength(5);
    expect(m.enemigos[0]).toMatchObject({ tipo: 'jefe', vida: 39 });
    expect(m.enemigos[1]).toMatchObject({ tipo: 'bandido', vida: 9, mover: 3, golpe: 3 });
  });
  test('solo admite 2, 3 o 4 héroes', () => {
    for (const n of [0, 1, 5]) expect(() => puestosDe('altar', n)).toThrow(RangeError);
  });
});
