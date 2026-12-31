// Graba las voces del tráiler con ElevenLabs según trailer/guion.json. Gasta créditos: uno por letra, más o menos.
// Uso: node --use-system-ca trailer/hablar.mjs <tomas> [frases separadas por coma]   Quedan en tmp/trailer/voz11/<frase>_<toma>.mp3
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { elevenlabs } from '../servidor/elevenlabs.ts';
const guion = JSON.parse(readFileSync('trailer/guion.json', 'utf8')), tomas = Number(process.argv[2] ?? 1), cuales = process.argv[3]?.split(','), saldo = async () => (await elevenlabs.user.subscription.get()).characterCount;
mkdirSync('tmp/trailer/voz11', { recursive: true }); const antes = await saldo(), cola = [];
for (const [quien, { voz, estabilidad, frases }] of Object.entries(guion)) for (const [id, text] of Object.entries(frases)) if (!cuales || cuales.includes(id)) for (let k = 1; k <= tomas; k++) { const f = `tmp/trailer/voz11/${id}_${k}.mp3`; if (!existsSync(f)) cola.push({ quien, voz, estabilidad, text, f }); }
await Promise.all([1, 2, 3].map(async () => { for (let q = cola.shift(); q; q = cola.shift()) try { const a = await elevenlabs.textToSpeech.convert(q.voz, { text: q.text, modelId: 'eleven_v4', languageCode: 'es', outputFormat: 'mp3_44100_128', voiceSettings: { stability: q.estabilidad, similarityBoost: .8 } }); writeFileSync(q.f, Buffer.from(await new Response(a).arrayBuffer())); console.log(q.f); } catch (e) { process.exitCode = 1; console.error(q.f, e.statusCode ?? '', JSON.stringify(e.body ?? e.message).slice(0, 300)); } }));
await new Promise((r) => setTimeout(r, 3000)); console.log('créditos gastados', (await saldo()) - antes);
