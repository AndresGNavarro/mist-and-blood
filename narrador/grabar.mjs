// Graba al narrador con ElevenLabs. Cada letra gasta créditos del plan, así que solo graba lo que falta.
//   npm run narrador                              los textos que aún no tienen voz
//   npm run narrador -- otra "parte del texto"    repite una frase, si no convence cómo quedó
//   npm run narrador -- todo                      vuelve a grabar todos los textos
//   npm run narrador -- local                     la voz anterior (el anciano), sin internet ni créditos: grabar.py
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archivo } from '../src/reglas/narracion.ts';

const VOZ = 'S3IzZfySI0ew2bHauy7G', MODELO = 'eleven_v4'; // «Charlee - Commanding & Cinematic», de la biblioteca de ElevenLabs
const TONO = '[ominous]', A_LA_VEZ = 3; // cómo lo dice, si `tonos.json` no indica otra cosa

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url)), leer = (r) => JSON.parse(readFileSync(ruta(r), 'utf8')), escena = (n) => leer(`../src/datos/escenas/${n}.json`);
const python = ruta('../../lengua-arcana-voz/entorno/Scripts/python.exe'), INDICE = '../src/datos/voces.json', { camino, narracion } = escena('encuentro'), [que = '', ...resto] = process.argv.slice(2);
if (!existsSync(python)) { console.error(`Falta el programa de voz en ${python}. En LEEME.md dice cómo instalarlo.`); process.exit(1); }
// Un diálogo lleva «quien» y se graba con la voz de esa persona. Quien no esté aquí se queda en texto.
// Con `puerta`, suena apagada, como del otro lado de una puerta cerrada; su original se guarda en `narrador/originales`.
const PERSONAJES = {
  Mencía: { voz: 'xTNZKgOQwmwWXcrmZIca' }, // «Saya - Warm & Reliable»
  Alguien: { voz: '50qjXATvKzGyhEsDeFa5', puerta: true }, // «Ezequiel - Raspy Narrator»: el jefe de los bandidos, desde el muelle
};
const textos = [...escena('presentacion').momentos, ...escena('apertura').momentos.filter((m) => !m.quien || m.quien in PERSONAJES), ...camino, ...Object.values(narracion).map((texto) => ({ texto }))].map(({ texto, quien }) => ({ clave: archivo(texto, quien), texto, quien }));
if (que === 'local') process.exit(spawnSync(python, [ruta('grabar.py'), ...resto], { input: JSON.stringify(textos.filter((t) => !t.quien)), stdio: ['pipe', 'inherit', 'inherit'] }).status ?? 1);
if (!['', 'otra', 'todo'].includes(que) || (que === 'otra' && !resto.length)) { console.error('Se usa así: npm run narrador, con -- todo, -- otra "parte del texto" o -- local'); process.exit(1); }

const indice = leer(INDICE), tonos = leer('tonos.json'), mp3 = (clave) => ruta(`../public/voces/${clave}.mp3`), busca = resto.join(' ').toLowerCase();
const faltan = textos.filter((t) => (que === 'otra' ? t.texto.toLowerCase().includes(busca) : que === 'todo' || !(t.clave in indice) || !existsSync(mp3(t.clave))));
for (const t of Object.keys(tonos)) if (!textos.some((x) => x.texto === t)) console.warn(`tonos.json tiene un texto que ya no se usa: ${t}`);
if (!faltan.length) { console.log(que === 'otra' ? 'Ningún texto del narrador contiene eso.' : 'Todos los textos del narrador ya tienen voz.'); process.exit(); }

const { elevenlabs } = await import('../servidor/elevenlabs.ts'), carpeta = mkdtempSync(join(tmpdir(), 'narrador-')), listos = [], cola = [...faltan];
const grabar = async () => {
  for (let t = cola.shift(); t; t = cola.shift()) try {
    const audio = await elevenlabs.textToSpeech.convert(PERSONAJES[t.quien]?.voz ?? VOZ, { text: tonos[t.texto] ?? (t.quien ? t.texto : `${TONO} ${t.texto}`), modelId: MODELO, outputFormat: 'mp3_44100_128', voiceSettings: { stability: 0.4, similarityBoost: 0.8 } });
    const entra = join(carpeta, `${t.clave}.mp3`); writeFileSync(entra, Buffer.from(await new Response(audio).arrayBuffer()));
    const puerta = PERSONAJES[t.quien]?.puerta ?? false; if (puerta) { mkdirSync(ruta('originales'), { recursive: true }); copyFileSync(entra, ruta(`originales/${t.clave}.mp3`)); }
    listos.push({ ...t, puerta, entra, sale: mp3(t.clave) });
  } catch (error) { process.exitCode = 1; console.error(`No se pudo grabar «${t.texto}»`, error.statusCode ?? '', JSON.stringify(error.body ?? error.message)); }
};
await Promise.all(Array.from({ length: A_LA_VEZ }, grabar));

if (listos.length) {
  const { status, stdout } = spawnSync(python, [ruta('acabar.py')], { input: JSON.stringify(listos), stdio: ['pipe', 'pipe', 'inherit'], encoding: 'utf8' });
  if (status) { console.error(`No se pudieron terminar las grabaciones. Las originales están en ${carpeta}`); process.exit(1); }
  JSON.parse(stdout).forEach((dura, i) => { const { clave, texto } = listos[i]; indice[clave] = dura; console.log(`${clave}  ${dura.toFixed(1).padStart(4)} s  ${(texto.length / dura).toFixed(1).padStart(4)} letras/s  ${texto.slice(0, 60)}`); });
  writeFileSync(ruta(INDICE), `${JSON.stringify(Object.fromEntries(textos.filter((t) => t.clave in indice).map((t) => [t.clave, indice[t.clave]])), null, 2)}\n`);
}
for (const f of readdirSync(ruta('../public/voces'))) if (/^[0-9a-f]{8}\.mp3$/.test(f) && !textos.some((t) => f === `${t.clave}.mp3`)) rmSync(ruta(`../public/voces/${f}`)); // las de textos que ya cambiaron
rmSync(carpeta, { recursive: true, force: true });
