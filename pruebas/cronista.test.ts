import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import type { Campo } from '../src/mundo/campo.ts';
import { Efectos } from '../src/mundo/efectos.ts';
import { ensayarCronista, ESCENAS, repertorioCronista, type Eleccion } from '../src/mundo/pool/cronista.ts';
import { conSonidoDelGrimorio } from '../src/mundo/pool/cronistaSonido.ts';
import { grimorio, type Grimorio } from '../src/mundo/pool/momentosCronista.ts';
import type { NombreCapa } from '../src/mundo/pool/sonido.ts';
import { accionDe, alcanceRosa, atraer, bonoPagina, cartaDe, conjuroDe, empujar, idsCronista, mazoCronista, mediaDe, penaRosa, recorridoCronista, resolverCamino, resolverCerco, resolverOla, resolverPagina, resolverQuemada, resolverResaca, resolverRosa, resolverVendaval } from '../src/reglas/cronista.ts';
import { caer, SIMPLES } from '../src/reglas/losetas.ts';
import { clave, distancia } from '../src/reglas/hexagonos.ts';

const YO = { x: 0, y: 0 }, TRIO = [{ x: 2, y: 0 }, { x: 2, y: -1 }, { x: 3, y: 0 }], niveles = [1, 2, 3] as const, mitades = ['superior', 'inferior'] as const;

test('las diez cartas del mazo tienen escena en sus dos mitades', () => {
  expect(idsCronista.map((id) => cartaDe(id).nombre).sort()).toEqual(mazoCronista.map((c) => c.nombre).sort());
  for (const id of idsCronista) for (const m of mitades) expect(ESCENAS[id][m], `${id} ${m}`).toBeTypeOf('function');
});
test('Cerco de llamas solo alcanza a los que están justo a dos casillas', () => {
  const r = resolverCerco(YO, [{ x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 0 }, { x: -1, y: 1 }, { x: 3, y: 0 }]);
  expect(r.area).toHaveLength(12);
  expect(r.alcanzados.map(clave)).toEqual([{ x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 0 }].map(clave));
  expect([r.dano, r.elemento, r.olvida]).toEqual([4, 'incendio', true]);
});
test('Tierra quemada llega a cuatro casillas y deja lava', () => {
  const r = resolverQuemada(YO, [{ x: 4, y: 0 }, { x: 5, y: 0 }]);
  expect([r.alcanzados.length, r.dano, r.elemento]).toEqual([1, 1, 'lava']);
});
test('el viento empuja, la corriente trae y nadie termina encima de otro', () => {
  const r = resolverVendaval(2, YO, TRIO), jala = resolverResaca(YO, [{ x: 3, y: 0 }, { x: 3, y: -1 }, { x: 4, y: 0 }]);
  r.quedan.forEach((q, i) => expect(distancia(YO, q)).toBe(distancia(YO, TRIO[i]) + 1));
  expect(jala.rutas.every((x) => x.length === 2)).toBe(true);
  for (const quedan of [r.quedan, jala.quedan]) expect(new Set([YO, ...quedan].map(clave)).size).toBe(4);
  expect(r.siembra).toEqual(r.quedan); expect(jala.elemento).toBe('escarcha');
  expect(resolverVendaval(1, YO, TRIO).siembra).toEqual([]);
  expect(empujar(YO, [{ x: 1, y: 0 }], 3)[0]).toHaveLength(3); expect(atraer(YO, [{ x: 1, y: 0 }], 2)[0]).toHaveLength(0);
});
test('Crecida: el segundo verso pega a dos e ignora el escudo', () => {
  const enemigos = [{ x: 1, y: 0, escudo: 2 }, { x: 0, y: -1, escudo: 0 }];
  expect(resolverOla(1, enemigos).golpes.map((g) => g.dano)).toEqual([1]);
  expect(resolverOla(2, enemigos).golpes.map((g) => g.dano)).toEqual([3, 3]);
});
test('Página en blanco crece en daño y alcance, y ata dos elementos en un compuesto', () => {
  expect(niveles.map((n) => { const r = resolverPagina(n, 'fuego', 'aire'); return [r.dano, r.alcance, r.elemento]; })).toEqual([[2, 2, null], [3, 3, 'fuego'], [4, 4, 'incendio']]);
  expect(bonoPagina).toBe(1);
});
test('Rosa de los vientos suma lo de cada viento elegido', () => {
  const enemigos = [{ x: 3, y: 0 }, { x: 2, y: -1 }], r = (n: 1 | 2 | 3, ...v: Parameters<typeof resolverRosa>[1]) => resolverRosa(n, v, YO, enemigos);
  expect([r(1, 'fuego').dano, r(2, 'fuego').dano]).toEqual([1, 3]);
  expect([r(2, 'aire', 'agua').empuja, r(2, 'aire', 'agua').aturde]).toEqual([3, false]);
  expect([r(3, 'tierra', 'agua').blancos.length, r(3, 'tierra', 'agua').aturde, r(3, 'tierra', 'agua').elemento]).toEqual([2, true, 'lodo']);
  expect([alcanceRosa, penaRosa]).toEqual([6, 1]);
});
test('los caminos recitados dejan su elemento donde dice la carta', () => {
  const ruta = Array.from({ length: 9 }, (_, x) => ({ x, y: 0 })), n = (id: 'tablilla' | 'lengua') => niveles.map((q) => { const r = resolverCamino(id, q, ruta); return [r.ruta.length, r.siembra.length, r.elemento]; });
  expect(n('tablilla')).toEqual([[3, 0, null], [5, 4, 'aire'], [7, 6, 'incendio']]);
  expect(n('lengua')).toEqual([[3, 0, null], [5, 5, 'agua'], [7, 7, 'lodo']]);
});

// ---------- escenas ----------
// Los sellos se graban en un lienzo: aquí basta con uno que no pinte.
vi.stubGlobal('Path2D', class {}); vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => undefined, set: () => true }) }) });
const nada = () => undefined, vivo = (): unknown => new Proxy({}, { get: () => nada });
/** Un patio sin dibujo: hace lo programado en orden y anota qué momento pidió la escena y cuándo. */
function corre(id: (typeof idsCronista)[number], mitad: (typeof mitades)[number], o: Partial<Eleccion> = {}) {
  const pide: { que: string; en: number; con: unknown[] }[] = [], suena: { capa: NombreCapa; en: number }[] = [], dice: string[] = [], cola: [number, () => void][] = [];
  let ahora = 0, fin = 0; const muneco = () => ({ raiz: new THREE.Group(), sacudir: nada, freno: 0 }), v = () => new THREE.Vector3(0, 1, 0);
  const efectos = new Efectos(), partes = { ritmo: 1, camara: new THREE.PerspectiveCamera(), munecos: [muneco(), muneco(), muneco(), muneco()], efectos, corte: vivo(), yo: { raiz: new THREE.Group(), heroe: vivo(), get maza() { return v(); }, get mano() { return v(); }, get pecho() { return v(); }, get libro() { return v(); }, get izquierda() { return v(); } },
    en: (t: number, f: () => void) => { cola.push([t, f]); }, despues: (t: number, f: () => void) => { cola.push([ahora + t, f]); }, ensayar: (g: (c: Campo) => number) => { fin = g(c); } };
  const c = new Proxy(partes, { get: (q, k) => (k in q ? q[k as keyof typeof q] : nada) }) as unknown as Campo;
  const apunta = Object.fromEntries(Object.entries(grimorio).map(([n, f]) => [n, (...a: unknown[]) => { pide.push({ que: n, en: ahora, con: a.slice(1) }); return (f as (...x: unknown[]) => unknown)(...a); }])) as unknown as Grimorio;
  ensayarCronista(c, conSonidoDelGrimorio(apunta, { suena: (capa) => { suena.push({ capa, en: ahora }); }, agacha: nada, tensa: nada }), id, mitad, { nivel: 1, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'], ...o }, (t) => dice.push(t));
  const base = efectos.grupo.children.length;
  while (cola.length) { const [t, f] = cola.sort((a, b) => a[0] - b[0]).shift()!; for (; ahora + 0.1 < t; ahora += 0.1) efectos.actualizar(0.1); ahora = t; f(); }
  const ultimo = ahora; for (let i = 0; i < 120; i++) efectos.actualizar(0.1);
  return { pide, suena, dice, fin, ultimo, queda: efectos.grupo.children.length - base, de: (n: string) => pide.filter((p) => p.que === n) };
}
const casos = idsCronista.flatMap((id) => mitades.flatMap((m) => (mediaDe(id, m).tipo === 'conjuro' ? niveles.slice(0, mediaDe(id, m).niveles!.length) : [1 as const]).map((nivel) => [id, m, nivel] as const)));

test.each(casos)('%s %s nivel %i corre completa, se oye y no deja nada en el patio', (id, m, nivel) => {
  const r = corre(id, m, { nivel });
  expect(r.fin).toBeGreaterThan(r.ultimo - 0.01); expect(r.fin).toBeLessThan(10);
  expect(r.queda).toBeLessThanOrEqual(0); expect(r.suena.length).toBeGreaterThan(3); expect(r.dice.length).toBeGreaterThan(0);
  if (mediaDe(id, m).tipo === 'conjuro') expect(r.dice[0]).toBe(conjuroDe(id, m, nivel).verso);
});
test('en base ningún conjuro deja elemento, y con más versos sí', () => {
  for (const id of idsCronista) for (const m of mitades) {
    if (mediaDe(id, m).tipo !== 'conjuro') continue;
    const deja = (nivel: 1 | 2 | 3) => { const r = corre(id, m, { nivel }); return r.de('deja').length + r.de('une').length; };
    expect(deja(1), `${id} ${m}`).toBe(0); expect(deja(2), `${id} ${m}`).toBeGreaterThan(0);
  }
});
test('al caminar, cada casilla pisada recibe su elemento en su momento', () => {
  for (const id of ['cerco', 'quemada', 'vendaval', 'granizo'] as const) {
    const pasos = corre(id, 'inferior').de('pisa'), a = accionDe(id, 'inferior');
    expect(pasos).toHaveLength(a.pasos); expect(pasos.every((p) => p.con[1] === a.elemento)).toBe(true); expect(pasos[1].en).toBeGreaterThan(pasos[0].en);
  }
});
test('Ver todas y la precarga recorren las 36 versiones del mazo', () => {
  expect(recorridoCronista).toEqual(casos);
  expect(repertorioCronista(grimorio)).toHaveLength(36);
});

const parejas = SIMPLES.flatMap((a, i) => SIMPLES.slice(i + 1).map((b) => [a, b] as const));
test.each(parejas)('Página arcana escribe %s y %s y deja su compuesto', (a, b) => {
  const r = corre('pagina', 'superior', { nivel: 3, escribe: [a, b] });
  expect(r.de('escribe')[0].con[0]).toEqual([a, b]);
  expect(r.de('une').map((x) => x.con[1])).toEqual([caer([{ terreno: a, ultima: false }], b).terreno]);
  expect(r.queda).toBeLessThanOrEqual(0);
});
test.each(parejas.filter(([, b]) => b !== 'luz' && b !== 'oscuridad'))('Rosa arcana aplica %s y %s a cada objetivo', (a, b) => {
  const r = corre('rosa', 'superior', { nivel: 3, vientos: [a, b] });
  const cantidad = [a, b].includes('tierra') ? 2 : 1;
  expect(r.de('une').map((x) => x.con[1])).toEqual(Array(cantidad).fill(caer([{ terreno: a, ultima: false }], b).terreno));
  expect(r.de('aturde')).toHaveLength([a, b].includes('agua') ? cantidad : 0);
  expect(r.de('arrastra')).toHaveLength([a, b].includes('aire') ? cantidad : 0);
  expect(r.queda).toBeLessThanOrEqual(0);
});
test('las persistentes respetan los dos elementos de la demostración y admiten repeticiones', () => {
  const pagina = corre('pagina', 'inferior', { turnos: ['luz', 'oscuridad'] });
  expect(pagina.de('remata').map((x) => x.con[1])).toEqual(['luz', 'oscuridad']);
  expect(corre('rosa', 'inferior', { turnos: ['luz', 'oscuridad'] }).dice.at(-1)).toMatch(/eclipse/i);
  expect(corre('rosa', 'inferior', { turnos: ['agua', 'agua'] }).dice.at(-1)).toMatch(/renueva agua/i);
});
