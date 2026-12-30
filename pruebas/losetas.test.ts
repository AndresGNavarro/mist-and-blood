import { expect, test } from 'vitest';
import { combinaciones, pila } from '../src/datos/vigente/combinaciones.json';
import { ASPECTOS, FIGURAS } from '../src/mundo/pool/elementos.ts';
import { TINTES } from '../src/mundo/pool/grabado.ts';
import { GRUPOS, inventario, repartir } from '../src/mundo/pool/losetas.ts';
import { caer, compuestos, costoDe, dentro, estaLlena, gastables, nombre, padres, pasaRonda, quitar, resuelve, seRodea, SIMPLES, sirveDe, suelto, terrenos, TOPE, trasEntrar, type Loseta, type Terreno } from '../src/reglas/losetas.ts';

const nueva = (...t: Terreno[]): Loseta => t.map((terreno) => ({ terreno, ultima: false })), vieja = (...t: Terreno[]): Loseta => t.map((terreno) => ({ terreno, ultima: true }));
const TODOS = combinaciones.map((c) => c.id) as Terreno[], caen = (...van: Terreno[]): Loseta => van.reduce<Loseta>((l, t) => caer(l, t).loseta, []);

test('dos elementos distintos forman su compuesto, en cualquier orden, y el mismo se renueva', () => {
  for (const { id, de: [a, b] } of combinaciones as { id: Terreno; de: Terreno[] }[]) for (const [x, y] of [[a, b], [b, a]]) expect(caer(vieja(x), y)).toEqual({ loseta: nueva(id), suceso: 'forma', terreno: id });
  for (const s of SIMPLES) { expect(caer([], s)).toEqual({ loseta: nueva(s), suceso: 'nace', terreno: s }); expect(caer(vieja(s), s)).toEqual({ loseta: nueva(s), suceso: 'renueva', terreno: s }); }
});
test('sobre un compuesto, un elemento espera, y con el siguiente forma otro', () => {
  for (const t of TODOS) for (const s of SIMPLES) expect(caer(vieja(t), s)).toEqual({ loseta: [...vieja(t), ...nueva(s)], suceso: 'espera', terreno: s });
  expect(caer([...vieja('lava'), ...vieja('aire')], 'agua')).toEqual({ loseta: [...vieja('lava'), ...nueva('escarcha')], suceso: 'forma', terreno: 'escarcha' });
  expect(terrenos(caen('fuego', 'tierra', 'agua', 'aire', 'fuego', 'agua', 'luz'))).toEqual(['lava', 'escarcha', 'vapor', 'luz']);
});
test('un compuesto repetido solo se renueva, y uno ya hecho no toca al que espera', () => {
  expect(caer([...vieja('lava', 'escarcha'), ...vieja('fuego')], 'tierra')).toEqual({ loseta: [...vieja('escarcha'), ...nueva('lava')], suceso: 'renueva', terreno: 'lava' });
  expect(caer(vieja('tierra'), 'lava')).toEqual({ loseta: [...vieja('tierra'), ...nueva('lava')], suceso: 'forma', terreno: 'lava' });
});
test('con seis compuestos la casilla está llena: nada entra ni se renueva hasta que baja a cinco', () => {
  expect(TOPE).toBe(6); const cinco = nueva(...TODOS.slice(0, 5)); expect([estaLlena(cinco), estaLlena([...cinco, ...nueva('luz')])]).toEqual([false, false]);
  for (const llena of [vieja(...TODOS.slice(0, TOPE)), vieja('luz', ...TODOS.slice(0, TOPE))]) {
    expect(estaLlena(llena)).toBe(true); for (const t of [...SIMPLES, ...TODOS]) expect(caer(llena, t)).toEqual({ loseta: llena, suceso: 'llena', terreno: t });
    const baja = quitar(llena, TODOS[2]); expect(estaLlena(baja)).toBe(false); expect(caer(baja, 'fulgor')).toMatchObject({ suceso: 'forma', terreno: 'fulgor' });
  }
  expect(caer([...vieja('lava'), ...nueva(...TODOS.filter((t) => t !== 'lava').slice(0, 5))], 'luz').suceso).toBe('llena'); expect(caer(pasaRonda([...vieja('lava'), ...nueva(...TODOS.filter((t) => t !== 'lava').slice(0, 5))]), 'luz').suceso).toBe('espera'); // también se abre si se acaba uno
});
test('caiga lo que caiga, nunca hay repetidos, ni más de seis, ni dos esperando, y lo más viejo va primero', () => {
  let azar = 7; const saca = <T>(de: readonly T[]) => de[(azar = (azar * 48271) % 2147483647) % de.length]; let l: Loseta = [], tope = 0;
  for (let i = 0; i < 4000; i++) {
    l = i % 9 === 8 ? pasaRonda(l) : caer(l, saca([...SIMPLES, ...SIMPLES, ...TODOS])).loseta; tope = Math.max(tope, compuestos(l).length);
    expect(new Set(terrenos(l)).size).toBe(l.length); expect(compuestos(l).length).toBeLessThanOrEqual(TOPE); expect(l.length - compuestos(l).length).toBeLessThanOrEqual(1); expect([...l].sort((a, b) => Number(b.ultima) - Number(a.ultima))).toEqual(l);
  }
  expect(tope).toBe(TOPE);
});
test('cada uno lleva su propia cuenta', () => {
  const l = pasaRonda(caen('lava')), dos = caer(caer(l, 'aire').loseta, 'agua').loseta; expect(dos).toEqual([...vieja('lava'), ...nueva('escarcha')]);
  expect(pasaRonda(dos)).toEqual(vieja('escarcha')); expect(pasaRonda(pasaRonda(dos))).toEqual([]);
});
test('se gasta uno, como cualquiera de los dos que lo forman, y los demás se quedan', () => {
  expect(SIMPLES.filter((s) => sirveDe('lava', s))).toEqual(['fuego', 'tierra']); expect(padres('agua')).toBeUndefined();
  const l = nueva('lava', 'vapor', 'escarcha', 'fuego'); expect(gastables(l, 'fuego')).toEqual(['lava', 'vapor', 'fuego']); expect(gastables(l, 'luz')).toEqual([]);
  expect(quitar(l, 'vapor')).toEqual(nueva('lava', 'escarcha', 'fuego')); expect(suelto(l)?.terreno).toBe('fuego');
});
test('los efectos van en orden: daño, estados, curación y al final el Remolino', () => {
  const que = (v: Terreno[], ...r: [Parameters<typeof resuelve>[1], Parameters<typeof resuelve>[2]?]) => resuelve(v, ...r).map((g) => g.de);
  expect(que(['remolino', 'eclipse', 'brasa', 'fulgor', 'lava', 'luz'], 'alEntrar')).toEqual(['brasa', 'lava', 'luz', 'eclipse', 'fulgor', 'remolino']);
  expect(que(['manantial', 'incendio'], 'alTerminar')).toEqual(['incendio', 'manantial']); // la herida llega primero y la cura la quita
  expect(que(['remolino', 'lava'], 'alEntrar', { lanzado: true })).toEqual(['lava']); expect(que(['lava', 'ponzona'], 'alEntrar', { quien: 'baluarte' })).toEqual(['ponzona']);
  for (const { id } of combinaciones as { id: Terreno }[]) for (const m of ['alFormarse', 'alEntrar', 'alTerminar'] as const) for (const g of resuelve([id], m)) expect(pila.orden.some((k) => k in g), `${id} ${m}`).toBe(true);
});
test('estar en una casilla con varios suma lo que se suma y no repite lo demás', () => {
  expect(dentro(nueva('vapor', 'cristal', 'claridad'))).toEqual({ ataca: true, loAtacan: true, escudo: 1, brecha: 1, recita: true });
  expect(dentro(nueva('claridad', 'silencio')).recita).toBe(false); expect(dentro([])).toEqual({ ataca: false, loAtacan: false, escudo: 0, brecha: 0, recita: true });
  expect([costoDe([]), costoDe(nueva('lava', 'lodo', 'vapor'))]).toEqual([1, 2]); expect([seRodea(nueva('vapor', 'lodo')), seRodea(nueva('vapor', 'ponzona'))]).toEqual([false, true]);
  expect(terrenos(trasEntrar(nueva('brasa', 'lava', 'aire')))).toEqual(['lava', 'aire']);
});
test('cada compuesto tiene su gajo, todos iguales y sin encimarse, y el que espera queda enfrente', () => {
  const vuelta = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), frente = 1.2;
  for (let n = 1; n <= TOPE; n++) for (const con of [false, true]) {
    const l = [...nueva(...TODOS.slice(0, n)), ...(con ? nueva('luz') : [])], r = repartir(l, frente), g = [...r.values()]; expect([...r.keys()].sort()).toEqual(terrenos(l).sort());
    if (g.length === 1) { expect(g[0].medio).toBeGreaterThan(Math.PI); continue; }
    expect(g.reduce((s, x) => s + 2 * x.medio, 0)).toBeCloseTo(2 * Math.PI); if (con) expect(r.get('luz')!.centro).toBe(frente);
    for (const [i, a] of g.entries()) for (const b of g.slice(i + 1)) expect(vuelta(a.centro - b.centro)).toBeGreaterThanOrEqual(Math.min(a.medio + b.medio, Math.PI) - 1e-6);
  }
  const seis = repartir(nueva(...GRUPOS.compuestos), frente), lejos = (t: Terreno) => vuelta(seis.get(t)!.centro - frente); expect(lejos('remolino')).toBeGreaterThan(lejos('lava')); // los altos, atrás
  expect([inventario([]), inventario(nueva('aire')), inventario(nueva('aire', 'lava'))]).toEqual(['Casilla vacía', 'Aire', 'Lava · Aire en espera']);
});
test('cada elemento y cada compuesto tiene colores, suelo y figura que no usa ningún otro', () => {
  const todos = Object.keys(ASPECTOS) as Terreno[]; expect(todos.sort()).toEqual([...SIMPLES, ...combinaciones.map((c) => c.id)].sort());
  expect(Object.values(GRUPOS).map((g) => g.length)).toEqual([6, 6, 9]); expect(Object.values(GRUPOS).flat().sort()).toEqual([...todos].sort());
  const unico = (de: (t: Terreno) => string) => expect(new Set(todos.map(de)).size).toBe(todos.length); unico(nombre); unico((t) => ASPECTOS[t].motivo); unico((t) => ASPECTOS[t].tinte.join());
  // Fuego e Incendio comparten la llama: cambian su color, su tamaño y hacia dónde gira el suelo.
  const figuras = todos.filter((t) => t !== 'incendio').map((t) => ASPECTOS[t].figura ?? t); expect(new Set(figuras).size).toBe(figuras.length); for (const f of todos.flatMap((t) => ASPECTOS[t].figura ?? [])) expect(FIGURAS).toHaveProperty(f);
});
test('los colores vivos se distinguen entre sí y de la ceniza', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), ids = [...(Object.keys(ASPECTOS) as Terreno[]), 'ceniza' as const];
  const lejos = (a: keyof typeof TINTES, b: keyof typeof TINTES) => Math.sqrt([0, 1, 2].reduce((s, k) => s + rgb(TINTES[a][k]).reduce((q, v, i) => q + (v - rgb(TINTES[b][k])[i]) ** 2, 0), 0));
  for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) expect(lejos(a, b), `${a} y ${b}`).toBeGreaterThan(60);
});
