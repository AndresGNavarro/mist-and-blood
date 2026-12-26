import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import datos from '../src/datos/escenarios/junquera.json';
import { base, gente, libre, MODELADAS, nombreDe, ocupa, piezas } from '../src/reglas/escenario.ts';
import { altura, enMuelle, enPlaza, NIVEL_AGUA, piso } from '../src/mundo/terreno.ts';
import { camino, celdaEn, centro, distancia, vecinas, type Celda } from '../src/reglas/hexagonos.ts';

/** Lo que declara un archivo de modelos: sus piezas y sus animaciones. */
const contenido = (archivo: string) => { const b = readFileSync(archivo); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { nodes: { name: string }[]; animations?: { name: string }[] }; };
const cerca = (x: number, z: number) => { const c = celdaEn(x, z); return [c, ...vecinas(c)].find(libre)!; };

describe('hexágonos', () => {
  it('convierte de casilla a metros y de regreso', () => {
    for (let x = -24; x <= 14; x++) for (let y = -16; y <= 16; y++) expect(celdaEn(...centro({ x, y }))).toEqual({ x, y });
  });
  it('las seis vecinas están a un paso y a 2 metros', () => {
    for (const c of [{ x: 3, y: 4 }, { x: -2, y: -5 }]) for (const v of vecinas(c)) {
      const [a, b] = centro(c), [p, q] = centro(v);
      expect(distancia(c, v)).toBe(1);
      expect(Math.hypot(a - p, b - q)).toBeCloseTo(2);
    }
  });
});

describe('La Junquera', () => {
  const inicio: Celda = datos.inicio;
  it('cada edificio del mapa está modelado con sus medidas (si no, corre «npm run edificios»)', () => {
    const modelos = contenido('public/pueblo/edificios.glb').nodes.map((n) => n.name), casas = piezas.filter((p) => p.largo && MODELADAS.includes(p.tipo)).map(nombreDe);
    expect(new Set(casas).size).toBe(casas.length);
    expect(modelos).toEqual(expect.arrayContaining([...piezas.filter((p) => MODELADAS.includes(p.tipo)).map(nombreDe), 'rueda', 'gallina', 'gallina_cabeza']));
  });
  it('cada habitante está modelado y sabe hacer lo suyo (si no, corre «npm run gente»)', () => {
    const { nodes, animations } = contenido('public/heroes/gente.glb');
    expect(nodes.map((n) => n.name)).toEqual(expect.arrayContaining(gente.map((g) => g.quien)));
    expect(animations!.map((a) => a.name)).toEqual(expect.arrayContaining(gente.map((g) => g.hace)));
  });
  it('quien camina por el pueblo no atraviesa nada', () => {
    for (const { quien, ruta } of gente) for (let i = 1; i < (ruta?.length ?? 0); i++) for (let t = 0; t <= 1; t += 0.05) {
      const [x, z] = [0, 1].map((k) => ruta![i - 1][k] * (1 - t) + ruta![i][k] * t);
      expect(piezas.filter((p) => ocupa(p, x, z, 0.25)).map((p) => p.tipo), `${quien} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toEqual([]);
      expect(piso(x, z), `${quien} se moja en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(-0.32);
    }
  });
  it('los edificios no se enciman ni tapan los caminos', () => {
    const grandes = piezas.filter((p) => p.largo && MODELADAS.includes(p.tipo));
    const puntos = (p: (typeof piezas)[number]) => { const a = ((p.giro ?? 0) * Math.PI) / 180, l: [number, number][] = []; for (let u = -0.5; u <= 0.5; u += 0.1) for (let v = -0.5; v <= 0.5; v += 0.1) { const dx = u * p.largo!, dz = v * p.ancho!; l.push([p.x + dx * Math.cos(a) + dz * Math.sin(a), p.z - dx * Math.sin(a) + dz * Math.cos(a)]); } return l; };
    for (const p of grandes) for (const [x, z] of puntos(p)) expect(grandes.filter((q) => q !== p && ocupa(q, x, z, 0.3)).map(nombreDe), `${nombreDe(p)} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toEqual([]);
    for (const linea of datos.caminos) for (let i = 1; i < linea.length; i++) for (let t = 0; t <= 1; t += 0.05) {
      const [x, z] = [0, 1].map((k) => linea[i - 1][k] * (1 - t) + linea[i][k] * t);
      if (z < 30 && enPlaza(x, z) > 1) expect.soft(piezas.filter((q) => q.tipo !== 'muro' && ocupa(q, x, z, 0.5)).map(nombreDe), `camino en ${x.toFixed(1)}, ${z.toFixed(1)}`).toEqual([]);
    }
  });
  it('empieza al sur del arroyo, en una casilla libre', () => { expect(libre(inicio)).toBe(true); });
  it('todos los lugares del pueblo se alcanzan a pie', () => {
    for (const [x, z] of [[-2, 3.4], [2, -2.4], [7, -5.6], [12, 4], [23, -0.8], [27, -1.7], [-6, -19], [-7.4, -8.6], [-1, -10.4], [-20, -7], [-34, -8], [-42, -9], [-24, -23.6], [-34, -20], [-7.6, -36], [-9.4, -50], [2, -31], [14, -26.4], [28, -27.4]]) expect(camino(inicio, cerca(x, z), libre), `${x}, ${z}`).not.toBeNull();
  });
  it('la taberna flota al final del muelle sin tocar nada', () => {
    const t = piezas.find((p) => p.tipo === 'taberna')!, a = (t.giro! * Math.PI) / 180;
    expect(base(t)).toBe(NIVEL_AGUA);
    for (let u = -0.5; u <= 0.5; u += 0.05) for (let v = -0.5; v <= 0.5; v += 0.1) {
      const dx = u * t.largo!, dz = v * t.ancho!, x = t.x + dx * Math.cos(a) + dz * Math.sin(a), z = t.z - dx * Math.sin(a) + dz * Math.cos(a);
      expect(ocupa(t, x, z, 0.01)).toBe(true);
      expect(altura(x, z), `fondo en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(NIVEL_AGUA - 0.75); // el casco no encalla
      expect(enMuelle(x, z)).toBe(false);
      expect(piezas.filter((p) => p !== t && ocupa(p, x, z, 0)).map((p) => p.tipo)).toEqual([]);
    }
    expect(ocupa(t, 27.57, -1.89, 1.4), 'la pasarela alcanza el muelle').toBe(true);
  });
  it('solo se cruza el arroyo por el puente', () => {
    const { x, z, largo } = datos.puente;
    const sinPuente = (c: Celda) => { const p = centro(c); return libre(c) && !(Math.abs(p[0] - x) < 2 && Math.abs(p[1] - z) < largo / 2); };
    expect(camino(inicio, cerca(2, -2.4), sinPuente)).toBeNull();
  });
});
