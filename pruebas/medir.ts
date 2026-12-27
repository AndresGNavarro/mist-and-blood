// Muestra cómo separa el puntaje los recitados buenos de los malos.
import { readFileSync, readdirSync } from 'node:fs';
import { calificarRecitado, type IdPalabra } from '../src/voz/calificar.ts';
import { MODELO } from '../src/voz/constantes.ts';

const CARPETA = 'pruebas/salidas/recitados';
const vocab = JSON.parse(readFileSync(`public/modelos/${MODELO}/vocab.json`, 'utf8'));
const grupos: Record<string, number[]> = {};
for (const f of readdirSync(CARPETA)) {
  const [hechizo, caso, voz] = f.replace('.json', '').split('_');
  const d = JSON.parse(readFileSync(`${CARPETA}/${f}`, 'utf8'));
  const b = Buffer.from(d.logits, 'base64');
  const logits = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const r = calificarRecitado(logits, d.cuadros, d.tokens, vocab, hechizo.split('-') as IdPalabra[]);
  (grupos[`${hechizo} ${caso}`] ??= []).push(r.puntaje);
  if (process.argv.includes('-v')) console.log(hechizo, caso, voz, r.puntaje, r.silabas.map((s) => `${s.texto}:${s.puntaje}`).join(' '), '|', r.escuchado.join(' '));
}
console.table(Object.fromEntries(Object.entries(grupos).map(([k, v]) => [k, {
  min: Math.min(...v), promedio: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.max(...v),
}])));

// Decir bien otro hechizo no debe servir.
const ids = ['zarka-tir', 'nelua-oma', 'palem-vanu', 'dogrum-oma', 'fisei-tir'];
const cruces: Record<string, Record<string, number>> = {};
for (const dicho of ids) for (const pedido of ids) {
  const puntajes = readdirSync(CARPETA).filter((f) => f.startsWith(`${dicho}_bien`)).map((f) => {
    const d = JSON.parse(readFileSync(`${CARPETA}/${f}`, 'utf8'));
    const b = Buffer.from(d.logits, 'base64');
    return calificarRecitado(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), d.cuadros, d.tokens, vocab, pedido.split('-') as IdPalabra[]).puntaje;
  });
  (cruces[`dicho: ${dicho}`] ??= {})[`pedido: ${pedido}`] = Math.max(...puntajes);
}
console.log('Puntaje más alto al decir un hechizo cuando se pide otro');
console.table(cruces);
