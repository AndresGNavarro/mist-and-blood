// Hace con ElevenLabs las capas de sonido de las habilidades, desde `src/datos/capas.json`. Cada capa tiene varias tomas, para elegir.
// Cada segundo cuesta unos 10 créditos, medidos en la cuenta el 29 de diciembre de 2026. Los originales quedan en `tmp/capas`: volver a nivelarlos no cuesta nada.
//   npm run capas                     las tomas que faltan
//   npm run capas -- otra golpe-2     repite una o varias, si no convencen
//   npm run capas -- nivelar          vuelve a cortar y nivelar todo, sin gastar
// Con `de` en vez de `pide`, la capa sale de un sonido que ya está en public/sonidos, y tampoco cuesta.
// En public quedan solo las tomas de `usa`: el juego las alterna para que un golpe no suene igual dos veces.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MODELO = 'eleven_text_to_sound_v3', FIEL = 0.5, A_LA_VEZ = 3, PRECIO = 10, FORMATO = 'wav_48000';
const ruta = (r) => fileURLToPath(new URL(r, import.meta.url)), python = ruta('../../lengua-arcana-voz/entorno/Scripts/python.exe');
const crudo = (n) => ruta(`../tmp/capas/${n}.wav`), listo = (n) => ruta(`../public/sonidos/capas/${n}.mp3`);
const capas = JSON.parse(readFileSync(ruta('../src/datos/capas.json'), 'utf8')), [que = '', ...cuales] = process.argv.slice(2);
const todas = Object.entries(capas).filter(([, c]) => c.pide).flatMap(([capa, { pide, usa, segundos, corte, dura = 0, cumbre = 0, sube = false, centro = false }]) => pide.map((texto, i) => ({ nombre: `${capa}-${i + 1}`, pide: texto, usa: usa.includes(i + 1), segundos, corte, dura, cumbre, sube, centro })));
const porCodigo = Object.entries(capas).filter(([, c]) => c.codigo || c.de).map(([capa, { codigo, de, corte, dura = 0, cumbre = 0 }]) => ({ nombre: `${capa}-1`, codigo, entra: de && ruta(`../public/sonidos/${de}.mp3`), corte, dura, cumbre, sube: false, centro: false, usa: true, sale: listo(`${capa}-1`) }));
if (!existsSync(python)) { console.error(`Falta el programa de voz en ${python}. En LEEME.md dice cómo instalarlo.`); process.exit(1); }
if (!['', 'otra', 'nivelar'].includes(que) || (que === 'otra' && !cuales.length) || cuales.some((c) => !todas.some((t) => t.nombre === c))) { console.error(`Se usa así: npm run capas, npm run capas -- otra nombre o npm run capas -- nivelar. Hay: ${todas.map((t) => t.nombre).join(', ')}`); process.exit(1); }
for (const c of ['../tmp/capas', '../public/sonidos/capas']) mkdirSync(ruta(c), { recursive: true });

const pedidas = que === 'nivelar' ? [] : todas.filter((t) => (que ? cuales.includes(t.nombre) : !existsSync(crudo(t.nombre)) && !(t.usa && existsSync(listo(t.nombre)))));
if (pedidas.length) {
  console.log(`${pedidas.length} tomas, unos ${Math.round(pedidas.reduce((s, t) => s + t.segundos * PRECIO, 0))} créditos`);
  const { elevenlabs } = await import('../servidor/elevenlabs.ts'), cola = [...pedidas];
  const hacer = async () => {
    for (let t = cola.shift(); t; t = cola.shift()) try {
      const audio = await elevenlabs.textToSoundEffects.convert({ text: t.pide, durationSeconds: t.segundos, promptInfluence: FIEL, modelId: MODELO, outputFormat: FORMATO }, { maxRetries: 4 });
      writeFileSync(crudo(t.nombre), Buffer.from(await new Response(audio).arrayBuffer()));
    } catch (error) { process.exitCode = 1; console.error(`No se pudo hacer «${t.nombre}»`, error.statusCode ?? '', JSON.stringify(error.body ?? error.message)); }
  };
  await Promise.all(Array.from({ length: A_LA_VEZ }, hacer));
}
const nivela = [...todas.filter((t) => existsSync(crudo(t.nombre))).map((t) => ({ ...t, entra: crudo(t.nombre), sale: listo(t.nombre) })), ...porCodigo].filter((t) => t.usa && (que === 'nivelar' || pedidas.some((p) => p.nombre === t.nombre) || !existsSync(t.sale)));
const sirven = new Set([...todas, ...porCodigo].filter((t) => t.usa).map((t) => `${t.nombre}.mp3`));
for (const f of readdirSync(ruta('../public/sonidos/capas'))) if (!sirven.has(f)) rmSync(ruta(`../public/sonidos/capas/${f}`));
if (!nivela.length) console.log('No hay tomas nuevas.');
else if (spawnSync(python, [ruta('capas.py')], { input: JSON.stringify(nivela), stdio: ['pipe', 'inherit', 'inherit'] }).status) process.exit(1);
