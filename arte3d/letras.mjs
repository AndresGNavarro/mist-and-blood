// Saca de la tipografía de los títulos el contorno de los textos del letrero, porque Blender no abre .woff2. Si cambias un texto: node arte3d/letras.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

const TEXTOS = { nombre: 'El Plato de Más', lema: 'Una vez al año se hace a la mar' };
const b = readFileSync(join(import.meta.dirname, '../node_modules/@fontsource/im-fell-double-pica/files/im-fell-double-pica-latin-400-normal.woff2'));
const NOMBRES = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca'];

// Índice de tablas y contenido
let i = 48;
const numero = () => { let v = 0, c; do { c = b[i++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
const indice = Array.from({ length: b.readUInt16BE(12) }, () => {
  const f = b[i++], tipo = f & 63, version = f >> 6, nombre = tipo === 63 ? b.toString('latin1', i, (i += 4)) : NOMBRES[tipo] ?? `#${tipo}`;
  const largo = numero(), cambia = nombre === 'glyf' || nombre === 'loca' ? version !== 3 : version !== 0;
  return { nombre, cambia, largo: cambia ? numero() : largo };
});
const todo = brotliDecompressSync(b.subarray(i, i + b.readUInt32BE(20))), T = {};
let lugar = 0;
for (const { nombre, cambia, largo } of indice) { T[nombre] = Object.assign(todo.subarray(lugar, lugar + largo), { cambia }); lugar += largo; }

// Letra → figura (cmap de formato 4) y ancho
const letra = (() => {
  const c = T.cmap, sub = Array.from({ length: c.readUInt16BE(2) }, (_, k) => c.readUInt32BE(8 + k * 8)).find((o) => c.readUInt16BE(o) === 4), n = c.readUInt16BE(sub + 6);
  return (u) => {
    for (let k = 0; k < n; k += 2) if (u <= c.readUInt16BE(sub + 14 + k)) {
      const ini = c.readUInt16BE(sub + 16 + n + k), suma = c.readUInt16BE(sub + 16 + 2 * n + k), en = sub + 16 + 3 * n + k, r = c.readUInt16BE(en);
      if (u < ini) return 0;
      const g = r ? c.readUInt16BE(en + r + (u - ini) * 2) : u;
      return r && !g ? 0 : (g + suma) & 65535;
    }
    return 0;
  };
})();
const medidas = T.hhea.readUInt16BE(34), ancho = (g) => { const k = Math.min(g, medidas - 1); return T.hmtx.cambia ? T.hmtx.readUInt16BE(1 + k * 2) : T.hmtx.readUInt16BE(k * 4); };

// Contornos de cada figura
const g = T.glyf, cuantas = g.readUInt16BE(4), flujo = {};
let o = 36;
['contornos', 'puntos', 'marcas', 'figuras', 'compuestas'].forEach((n, k) => { const l = g.readUInt32BE(8 + k * 4); flujo[n] = { d: g.subarray(o, o + l), i: 0 }; o += l; });
const u8 = (f) => f.d[f.i++], u16 = (f) => { f.i += 2; return f.d.readUInt16BE(f.i - 2); }, s16 = (f) => { f.i += 2; return f.d.readInt16BE(f.i - 2); };
const corto = (f) => { const c = u8(f); return c === 253 ? u16(f) : c === 255 ? u8(f) + 253 : c === 254 ? u8(f) + 506 : c; };
const signo = (f, v) => (f & 1 ? v : -v);
function paso(m) {
  const f = m & 127, q = flujo.figuras, a = u8(q);
  if (f < 10) return [0, signo(f, ((f & 14) << 7) + a)];
  if (f < 20) return [signo(f, (((f - 10) & 14) << 7) + a), 0];
  if (f < 84) return [signo(f, 1 + ((f - 20) & 48) + (a >> 4)), signo(f >> 1, 1 + (((f - 20) & 12) << 2) + (a & 15))];
  const c = u8(q);
  if (f < 120) return [signo(f, 1 + (Math.floor((f - 84) / 12) << 8) + a), signo(f >> 1, 1 + (((f - 84) % 12 >> 2) << 8) + c)];
  const d = u8(q);
  return f < 124 ? [signo(f, (a << 4) + (c >> 4)), signo(f >> 1, ((c & 15) << 8) + d)] : [signo(f, (a << 8) + c), signo(f >> 1, (d << 8) + u8(q))];
}
const figuras = Array.from({ length: cuantas }, () => {
  const n = s16(flujo.contornos);
  if (n < 0) { // letra con acento: suma de otras
    const partes = []; let m;
    do {
      m = u16(flujo.compuestas); const cual = u16(flujo.compuestas), lee = m & 1 ? () => s16(flujo.compuestas) : () => (u8(flujo.compuestas) << 24) >> 24;
      partes.push([cual, lee(), lee()]);
      flujo.compuestas.i += m & 8 ? 2 : m & 64 ? 4 : m & 128 ? 8 : 0;
    } while (m & 32);
    if (m & 256) corto(flujo.figuras);
    return { partes };
  }
  const largos = Array.from({ length: n }, () => corto(flujo.puntos));
  let x = 0, y = 0;
  const aros = largos.map((l) => Array.from({ length: l }, () => { const m = u8(flujo.marcas), [dx, dy] = paso(m); return { x: (x += dx), y: (y += dy), fijo: !(m >> 7) }; }));
  if (n) corto(flujo.figuras); // largo de las instrucciones
  return { aros };
});
const medio = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, fijo: true });
function plano(aro) { // curvas a tramos rectos
  const P = aro.flatMap((p, k) => { const s = aro[(k + 1) % aro.length]; return p.fijo || s.fijo ? [p] : [p, medio(p, s)]; }), ini = P.findIndex((p) => p.fijo), Q = [...P.slice(ini), ...P.slice(0, ini + 1)], fuera = [];
  for (let k = 0; k < Q.length - 1; k++) {
    if (!Q[k].fijo) continue;
    fuera.push([Q[k].x, Q[k].y]);
    if (!Q[k + 1].fijo) for (const t of [0.25, 0.5, 0.75]) fuera.push(['x', 'y'].map((e) => (1 - t) ** 2 * Q[k][e] + 2 * t * (1 - t) * Q[k + 1][e] + t * t * Q[k + 2][e]));
  }
  return fuera;
}
const contornos = (k) => { const f = figuras[k]; return f.aros ? f.aros.map(plano) : f.partes.flatMap(([c, dx, dy]) => contornos(c).map((a) => a.map(([x, y]) => [x + dx, y + dy]))); };

const em = T.head.readUInt16BE(18);
const salida = Object.fromEntries(Object.entries(TEXTOS).map(([clave, texto]) => {
  let x = 0;
  return [clave, [...texto].flatMap((c) => { const k = letra(c.codePointAt(0)), aros = contornos(k).map((a) => a.map((p) => [+((p[0] + x) / em).toFixed(4), +(p[1] / em).toFixed(4)])); x += ancho(k); return aros; })];
}));
writeFileSync(join(import.meta.dirname, 'letrero.json'), JSON.stringify(salida));
console.log('LISTO', Object.entries(salida).map(([k, a]) => `${k}: ${a.length} contornos, ${a.flat().length} puntos`).join('; '));
