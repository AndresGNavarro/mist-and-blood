import { beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirPartida, avanzarA, borrarPartida, cerrarPartida, crearPartida, cuando, guardarBorrador, guardarDeSala, leerBorrador, leerPartidas, partidaAbierta } from '../src/partidas.ts';

const almacen = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
beforeEach(() => { vi.stubGlobal('localStorage', almacen()); vi.stubGlobal('sessionStorage', almacen()); });
const nueva = (nombre = 'Los viernes', ahora = 1000) => crearPartida({ nombre, heroes: ['velada', 'baluarte'] }, ahora);

describe('partidas guardadas', () => {
  it('guarda el nombre y el grupo, en nivel 1 y al inicio de la historia', () => {
    nueva('  Los viernes ');
    expect(leerPartidas()).toMatchObject([{ nombre: 'Los viernes', punto: 'inicio', jugada: 1000, heroes: [{ heroe: 'baluarte', nivel: 1 }, { heroe: 'velada', nivel: 1 }] }]);
  });
  it('pide al menos dos héroes', () => { expect(() => crearPartida({ nombre: 'Sola', heroes: ['velada', 'velada'] })).toThrow(RangeError); expect(leerPartidas()).toEqual([]); });
  it('la más reciente va primero', () => {
    const a = nueva('A', 1); nueva('B', 2); abrirPartida(a.id); avanzarA('taberna', 3);
    expect(leerPartidas().map((p) => p.nombre)).toEqual(['A', 'B']);
  });
  it('avanza solo la partida abierta y nunca retrocede', () => {
    const a = nueva('A'), b = nueva('B'); avanzarA('niebla'); expect(leerPartidas().map((p) => p.punto)).toEqual(['inicio', 'inicio']);
    abrirPartida(b.id); avanzarA('niebla', 5); avanzarA('taberna', 6);
    expect(partidaAbierta()).toMatchObject({ id: b.id, punto: 'niebla', jugada: 6 }); expect(leerPartidas().find((p) => p.id === a.id)?.punto).toBe('inicio');
    cerrarPartida(); expect(partidaAbierta()).toBeUndefined();
  });
  it('borra solo esa, y deja de estar abierta', () => { const a = nueva('A'), b = nueva('B'); abrirPartida(a.id); borrarPartida(a.id); expect(leerPartidas().map((p) => p.id)).toEqual([b.id]); expect(partidaAbierta()).toBeUndefined(); });
  it('ignora lo dañado y no lo borra al guardar otra', () => {
    const rara = { id: 'x', nombre: 'De otra versión', punto: 'altar', heroes: [], jugada: 1 };
    localStorage.setItem('lengua-arcana:partidas', JSON.stringify([null, 7, rara])); expect(leerPartidas()).toEqual([]);
    nueva(); expect(leerPartidas()).toHaveLength(1); expect(JSON.parse(localStorage.getItem('lengua-arcana:partidas')!)).toContainEqual(rara);
    localStorage.setItem('lengua-arcana:partidas', '{roto'); expect(leerPartidas()).toEqual([]);
  });
  it('si el navegador no deja guardar, crear avisa y avanzar no detiene el juego', () => {
    const a = nueva(); abrirPartida(a.id); localStorage.setItem = () => { throw new Error('sin espacio'); }; vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => nueva()).toThrow('sin espacio'); expect(() => avanzarA('taberna')).not.toThrow();
  });
  it('una partida en línea se apunta una sola vez y su avance lo dice la sala', () => {
    const v = { codigo: 'ABCDEF', nombre: 'Jueves', empezada: true, punto: 'taberna' as const, yo: 'j1', manda: 'j1', jugadores: [{ id: 'j1', nombre: 'Ana', heroe: 'velada' as const, punto: 'taberna' as const, esta: true }, { id: 'j2', nombre: 'Beto', heroe: 'cronista' as const, punto: 'taberna' as const, esta: false }] };
    guardarDeSala(v, 'k1', 5); guardarDeSala({ ...v, punto: 'niebla' }, 'k1', 9);
    expect(leerPartidas()).toMatchObject([{ id: 'ABCDEF-j1', punto: 'niebla', jugada: 9, heroes: [{ heroe: 'cronista' }, { heroe: 'velada' }], sala: { codigo: 'ABCDEF', clave: 'k1', nombre: 'Ana', heroe: 'velada' } }]);
    abrirPartida('ABCDEF-j1'); avanzarA('bandidos'); expect(partidaAbierta()?.punto).toBe('niebla');
  });
  it('conserva el grupo a medio armar', () => { guardarBorrador({ nombre: 'B', heroes: ['velada'] }); expect(leerBorrador()).toEqual({ nombre: 'B', heroes: ['velada'] }); guardarBorrador(null); expect(leerBorrador()).toBeNull(); });
});
it('dice cuándo se jugó', () => {
  const t = (...f: [number, number, number, number?]) => new Date(...f).getTime(), hoy = t(2026, 11, 30, 1);
  expect([t(2026, 11, 30, 0), t(2026, 11, 29, 23), t(2026, 11, 20), t(2025, 11, 30)].map((x) => cuando(x, hoy))).toEqual(['Hoy', 'Ayer', '20 de diciembre', '30 de diciembre de 2025']);
});
