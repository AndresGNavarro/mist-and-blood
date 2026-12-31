// Mide si el juego distingue los conjuros en latín bien dichos de los que llevan un error. Usa las grabaciones de pruebas/grabar_latin.ts.
//   node pruebas/medir_latin.ts       resumen
//   node pruebas/medir_latin.ts -v    cada grabación, con lo que se oyó
//   node pruebas/medir_latin.ts lengua   solo los que empiezan así
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { preparar } from '../src/voz/audio.ts';
import { MODELO } from '../src/voz/constantes.ts';
import { silabear } from '../src/voz/latin.ts';
import { juzgar } from '../src/voz/recitado.ts';
import { leerWav } from './wav.ts';

const CARPETA = 'pruebas/salidas/latin', vocab = JSON.parse(readFileSync(`public/modelos/${MODELO}/vocab.json`, 'utf8'));
const conjuros = new Map<string, string[]>();
for (const h of ['cronista', 'baluarte']) for (const c of JSON.parse(readFileSync(`impresion/${h}/mazo.json`, 'utf8')).cartas) for (const lado of ['superior', 'inferior'])
  if (c[lado].niveles) conjuros.set(`${c.castellano.split(' ')[0].toLowerCase()}-${lado.slice(0, 3)}`, c[lado].niveles.map((n: { lectura: string }) => n.lectura));

let modelo: Awaited<ReturnType<typeof import('../src/voz/modelo.ts').cargarModelo>> | undefined;
const grupos: Record<string, { bien: number; de: number }> = {}, minimos: number[] = [], sobras: number[] = [];
for (const f of readdirSync(CARPETA).filter((x) => x.endsWith('.wav') && x.startsWith(process.argv.slice(2).find((a) => a !== '-v') ?? ''))) {
  const guarda = `${CARPETA}/${f.replace('.wav', '.json')}`, [id, versos, caso, voz] = f.replace('.wav', '').split('_'), wav = leerWav(`${CARPETA}/${f}`);
  if (!existsSync(guarda)) {
    if (!modelo) { const m = await import('../src/voz/modelo.ts'); m.usarModeloLocal('public/modelos/'); modelo = await m.cargarModelo('cpu'); }
    const { logits, cuadros, tokens } = await modelo(preparar(wav) ?? wav);
    writeFileSync(guarda, JSON.stringify({ cuadros, tokens, logits: Buffer.from(logits.buffer).toString('base64') }));
  }
  const d = JSON.parse(readFileSync(guarda, 'utf8')), b = Buffer.from(d.logits, 'base64');
  const r = juzgar(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), d.cuadros, d.tokens, vocab, conjuros.get(id)!.map(silabear));
  const sale = !r.falla && r.nivel === Number(versos), acierta = caso === 'bien' ? sale : !!r.falla;
  const g = grupos[caso] ??= { bien: 0, de: 0 }; g.de++; g.bien += Number(acierta);
  const peor = r.versos.flat().reduce((m, s) => (s.puntaje < m.puntaje ? s : m)); if (caso === 'bien') { minimos.push(peor.puntaje); sobras.push(r.sobran); }
  if (process.argv.includes('-v')) console.log(acierta ? '  ' : '✗ ', id, versos, caso, voz, `${(wav.length / 16000).toFixed(1)}s`, `n${r.nivel}`, r.falla || 'sale', r.puntaje, `peor ${peor.texto}:${peor.puntaje} sobran ${r.sobran}`, '|', r.versos.flat().filter((s) => s.puntaje < 70).map((s) => `${s.texto}:${s.puntaje}`).join(' '), '|', r.escuchado.join(''));
}
console.table(Object.fromEntries(Object.entries(grupos).map(([k, v]) => [k === 'bien' ? 'bien dicho, sale' : `error (${k}), se quiebra`, `${v.bien} de ${v.de}`])));
console.log('Sonidos seguidos de más en los bien dichos:', sobras.sort((a, b) => b - a).slice(0, 12).join(' '));
console.log('La peor sílaba de cada recitado bien dicho:', minimos.sort((a, b) => a - b).join(' '));
