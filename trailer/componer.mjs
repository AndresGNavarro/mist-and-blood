// Compone la música del tráiler con ElevenLabs según trailer/partitura.json. Gasta unos 900 créditos por minuto.
// Uso: node --use-system-ca trailer/componer.mjs <semilla> [semilla …]   Queda en tmp/trailer/musica11/<semilla>.mp3
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { elevenlabs } from '../servidor/elevenlabs.ts';
const P = JSON.parse(readFileSync('trailer/partitura.json', 'utf8')); mkdirSync('tmp/trailer/musica11', { recursive: true });
const saldo = async () => (await elevenlabs.user.subscription.get()).characterCount, antes = await saldo();
await Promise.all(process.argv.slice(2).map(async (s) => { try {
  const a = await elevenlabs.music.compose({ outputFormat: 'mp3_44100_128', modelId: P.modelo, seed: Number(s), compositionPlan: { chunks: P.partes.map((q) => ({ text: q.texto, durationMs: q.seg * 1000, positiveStyles: q.estilo, negativeStyles: P.evita })) } }, { timeoutInSeconds: 500 });
  const b = Buffer.from(await new Response(a).arrayBuffer()); writeFileSync(`tmp/trailer/musica11/${s}.mp3`, b); console.log(s, (b.length / 1e6).toFixed(2), 'MB');
} catch (e) { process.exitCode = 1; console.error(s, e.statusCode ?? '', JSON.stringify(e.body ?? e.message).slice(0, 600)); } }));
await new Promise((r) => setTimeout(r, 4000)); console.log('créditos: antes', antes, 'ahora', await saldo());
