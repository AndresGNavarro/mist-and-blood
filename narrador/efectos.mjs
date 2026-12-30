// Hace con ElevenLabs los efectos de sonido y los ambientes de `src/datos/efectos.json`.
// Cada segundo cuesta 40 créditos, así que solo hace los que faltan.
//   npm run efectos                    los que aún no tienen archivo
//   npm run efectos -- otra campana    repite uno o varios, si no convencen
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODELO = 'eleven_text_to_sound_v3', FIEL = 0.5, A_LA_VEZ = 3; // FIEL: qué tanto se apega a lo que se le pide, de 0 a 1
const ruta = (r) => fileURLToPath(new URL(r, import.meta.url)), python = ruta('../../lengua-arcana-voz/entorno/Scripts/python.exe'), mp3 = (n) => ruta(`../public/sonidos/${n}.mp3`);
const { ambientes, sonidos } = JSON.parse(readFileSync(ruta('../src/datos/efectos.json'), 'utf8')), [que = '', ...cuales] = process.argv.slice(2);
const todos = [...Object.entries(ambientes).map(([nombre, e]) => ({ nombre, ...e, vuelta: true })), ...Object.entries(sonidos).map(([nombre, e]) => ({ nombre, ...e, vuelta: false }))];
if (!existsSync(python)) { console.error(`Falta el programa de voz en ${python}. En LEEME.md dice cómo instalarlo.`); process.exit(1); }
if (!['', 'otra'].includes(que) || (que === 'otra' && !cuales.length) || cuales.some((c) => !todos.some((t) => t.nombre === c))) { console.error(`Se usa así: npm run efectos, o npm run efectos -- otra nombre. Hay: ${todos.map((t) => t.nombre).join(', ')}`); process.exit(1); }
const faltan = todos.filter((t) => (que ? cuales.includes(t.nombre) : !existsSync(mp3(t.nombre))));
if (!faltan.length) { console.log('Todos los efectos ya tienen archivo.'); process.exit(); }
console.log(`${faltan.length} efectos, unos ${faltan.reduce((s, t) => s + t.segundos * 40, 0)} créditos`);

const { elevenlabs } = await import('../servidor/elevenlabs.ts'), carpeta = mkdtempSync(join(tmpdir(), 'efectos-')), listos = [], cola = [...faltan];
const hacer = async () => {
  for (let t = cola.shift(); t; t = cola.shift()) try {
    const audio = await elevenlabs.textToSoundEffects.convert({ text: t.pide, durationSeconds: t.segundos, promptInfluence: FIEL, modelId: MODELO, loop: t.vuelta, outputFormat: 'mp3_44100_128' });
    const entra = join(carpeta, `${t.nombre}.mp3`); writeFileSync(entra, Buffer.from(await new Response(audio).arrayBuffer())); listos.push({ nombre: t.nombre, vuelta: t.vuelta, entra, sale: mp3(t.nombre) });
  } catch (error) { process.exitCode = 1; console.error(`No se pudo hacer «${t.nombre}»`, error.statusCode ?? '', JSON.stringify(error.body ?? error.message)); }
};
await Promise.all(Array.from({ length: A_LA_VEZ }, hacer));
if (listos.length && spawnSync(python, [ruta('nivelar.py')], { input: JSON.stringify(listos), stdio: ['pipe', 'inherit', 'inherit'] }).status) { console.error(`No se pudieron terminar. Los originales están en ${carpeta}`); process.exit(1); }
rmSync(carpeta, { recursive: true, force: true });
