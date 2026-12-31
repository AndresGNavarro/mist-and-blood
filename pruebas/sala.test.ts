import { describe, expect, it } from 'vitest';
import { CUPO, crearSala, elegir, empezar, entrar, esperan, falta, GRACIA, limpiarNombre, llegar, manda, revisar, salir, soltar, ver, type Jugador, type Sala } from '../src/reglas/sala.ts';

let n = 0;
const T = 1e12, meter = (s: Sala, nombre: string, ahora = T, clave?: string) => entrar(s, { nombre, clave }, { id: `j${++n}`, clave: `k${n}` }, ahora), pasa = (s: Sala, nombre: string, ahora = T) => { const j = meter(s, nombre, ahora); if (typeof j === 'string') throw new Error(j); return j; };
const jugando = (...nombres: string[]): [Sala, ...Jugador[]] => { const s = crearSala('ABCDEF', 'Jueves', T), js = nombres.map((x) => pasa(s, x)); (['cronista', 'velada', 'baluarte', 'ballestera'] as const).slice(0, js.length).forEach((h, i) => elegir(s, js[i].id, h, T)); empezar(s, js[0].id, T); return [s, ...js]; };

describe('la sala en línea', () => {
  it(`caben ${CUPO}, sin nombres repetidos ni vacíos, y nadie recibe la clave de otro`, () => {
    const s = crearSala('ABCDEF', 'Jueves', T); for (const x of ['Ana', 'Beto', 'Caro', 'Dani']) pasa(s, x);
    expect([meter(s, 'Eva'), meter(s, 'ANA'), meter(s, '')]).toEqual(['llena', 'nombre', 'nombre']); expect(JSON.stringify(ver(s, s.jugadores[0].id, T))).not.toMatch(/clave|"k\d/);
    expect(limpiarNombre('  Ana\u0000\n  Peña ')).toBe('Ana Peña'); expect(limpiarNombre(7)).toBe('');
  });
  it('un héroe por jugador: no se quita el de alguien que está, y sí el de un ausente', () => {
    const s = crearSala('ABCDEF', 'Jueves', T), a = pasa(s, 'Ana'), b = pasa(s, 'Beto');
    elegir(s, a.id, 'cronista', T); elegir(s, b.id, 'cronista', T); expect([a.heroe, b.heroe]).toEqual(['cronista', null]);
    elegir(s, a.id, 'velada', T); expect(a.heroe).toBe('velada'); elegir(s, b.id, 'dragon' as never, T); expect(b.heroe).toBeNull();
    soltar(s, a.id, T); elegir(s, b.id, 'velada', T + GRACIA - 1); expect(b.heroe).toBeNull(); elegir(s, b.id, 'velada', T + GRACIA); expect([a.heroe, b.heroe]).toEqual([null, 'velada']);
  });
  it('empieza solo quien manda, con dos o más y todos con héroe; quien se fue no va', () => {
    const s = crearSala('ABCDEF', 'Jueves', T), a = pasa(s, 'Ana'), de = () => falta(ver(s, a.id, T).jugadores); elegir(s, a.id, 'cronista', T); expect(de()).toBe('gente'); empezar(s, a.id, T); expect(s.empezada).toBe(false);
    const b = pasa(s, 'Beto'), c = pasa(s, 'Caro'); elegir(s, b.id, 'velada', T); expect(de()).toBe('heroes'); empezar(s, a.id, T); expect(s.empezada).toBe(false);
    soltar(s, c.id, T); empezar(s, b.id, T + GRACIA); expect(s.empezada).toBe(false); empezar(s, a.id, T + GRACIA); expect([s.empezada, s.jugadores.map((j) => j.nombre)]).toEqual([true, ['Ana', 'Beto']]);
  });
  it('si quien manda se va, manda el siguiente', () => { const s = crearSala('ABCDEF', 'Jueves', T), a = pasa(s, 'Ana'), b = pasa(s, 'Beto'); expect(manda(s, T)).toBe(a); soltar(s, a.id, T); expect(manda(s, T + 1)).toBe(a); expect(manda(s, T + GRACIA)).toBe(b); salir(s, a.id, T); expect(manda(s, T)).toBe(b); });
  it('el grupo pasa cuando llegan todos, y un corte breve no lo adelanta', () => {
    const [s, a, b] = jugando('Ana', 'Beto'); llegar(s, a.id, 'taberna', T); expect([s.punto, esperan(s, T)]).toEqual(['inicio', true]);
    soltar(s, b.id, T); revisar(s, T + GRACIA - 1); expect(s.punto).toBe('inicio');
    expect(meter(s, 'Beto', T + 100, b.clave)).toBe(b); llegar(s, b.id, 'taberna', T + 200); expect([s.punto, esperan(s, T + 200)]).toEqual(['taberna', false]);
  });
  it('no se espera a quien se quedó sin conexión, y al volver alcanza al grupo', () => {
    const [s, a, b] = jugando('Ana', 'Beto'); soltar(s, b.id, T); llegar(s, a.id, 'taberna', T); revisar(s, T + GRACIA); expect(s.punto).toBe('taberna');
    meter(s, 'Beto', T + 1e6, b.clave); expect([b.punto, b.heroe, b.ausente]).toEqual(['taberna', 'velada', null]);
  });
  it('nadie se salta un lugar ni retrocede', () => { const [s, a, b] = jugando('Ana', 'Beto'); llegar(s, a.id, 'bandidos', T); expect(a.punto).toBe('inicio'); for (const j of [a, b]) llegar(s, j.id, 'taberna', T); llegar(s, a.id, 'inicio', T); expect(a.punto).toBe('taberna'); });
  it('ya empezada, desde otro equipo se vuelve con el mismo nombre; nadie nuevo entra', () => {
    const [s, , b] = jugando('Ana', 'Beto'), vieja = b.clave; expect([meter(s, 'Eva'), meter(s, 'beto')]).toEqual(['empezada', 'nombre']);
    soltar(s, b.id, T); expect(meter(s, 'beto', T + 5)).toBe(b); expect(b.clave).not.toBe(vieja); expect(b.heroe).toBe('velada');
  });
  it('salir a propósito libera el lugar antes de empezar, y después lo guarda sin hacer esperar', () => {
    const s = crearSala('ABCDEF', 'Jueves', T), x = pasa(s, 'Ana'); salir(s, x.id, T); expect(s.jugadores).toEqual([]);
    const [q, a, b] = jugando('Ana', 'Beto'); llegar(q, a.id, 'taberna', T); salir(q, b.id, T); expect([q.punto, q.jugadores.length]).toEqual(['taberna', 2]);
  });
});
