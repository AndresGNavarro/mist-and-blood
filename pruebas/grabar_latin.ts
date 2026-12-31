// Recita los conjuros en latín con las voces de Windows, para medir si el juego los distingue. No usa internet ni cuesta.
//   node pruebas/grabar_latin.ts && node pruebas/medir_latin.ts
// Las voces son en inglés, así que se les dicta sonido por sonido. Sirven para comparar aciertos y errores, no para saber cómo le irá a una persona.
// Guarda en pruebas/salidas/latin (no va a Git) archivos `conjuro_versos_caso_voz.wav`: `bien` se dice como está escrito; los demás llevan un error a propósito.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { silabear } from '../src/voz/latin.ts';

const SALE = 'pruebas/salidas/latin', VOCES = ['David', 'Zira'], RITMOS = { l: '-10%', n: '+5%', r: '+25%' };
const IPA: Record<string, string> = { a: 'ɑ', e: 'ɛ', i: 'i', o: 'o', u: 'u', r: 'ɹ', g: 'ɡ', ge: 'ɡ', y: 'j', w: 'w' };
const [UNO, DOS, TRES] = ['sagíta, dik bérbum; língua, bóla', 'ígnis, lámbe férrum, lámbe búltum, lámbe bósem', 'áer, da flátum; fláma klámat, fláma kántat, fláma régnat'];
/** Un error por recitado: una sílaba, una palabra de menos o de más, o el verso a medias. */
const ERRORES: [string, string[]][] = [
  ['silaba', [UNO.replace('bóla', 'móla')]], ['silaba', [UNO.replace('dik', 'das')]], ['silaba', [UNO, DOS.replace('búltum', 'píntum')]], ['silaba', [UNO, DOS, TRES.replace('kántat', 'sóltat')]],
  ['falta', [UNO.replace('língua, ', '')]], ['falta', [UNO, DOS.replace('lámbe búltum, ', '')]], ['sobra', [UNO.replace('língua', 'késo, língua')]],
  ['medias', [UNO, 'ígnis, lámbe férrum, lámbe']], ['medias', [UNO, DOS, 'áer, da flátum; fláma klámat']], ['salta', [UNO, TRES]], ['otro', ['térra, tréme; térra trémat, térra tónet, térra túndat']],
];

const pedidos: [string, string[], string[]?][] = [1, 2, 3].map((n) => [`lengua-sup_${n}_bien`, [UNO, DOS, TRES].slice(0, n)]);
ERRORES.forEach(([caso, versos], i) => pedidos.push([`lengua-sup_${versos.length}_${caso}${i}`, versos]));
for (const h of ['cronista', 'baluarte']) for (const c of JSON.parse(readFileSync(`impresion/${h}/mazo.json`, 'utf8')).cartas) for (const lado of ['superior', 'inferior']) {
  const id = `${c.castellano.split(' ')[0].toLowerCase()}-${lado.slice(0, 3)}`, versos = c[lado].niveles?.map((n: { lectura: string }) => n.lectura);
  if (versos && id !== 'lengua-sup') pedidos.push([`${id}_${versos.length}_bien`, versos, ['n']]); // los demás conjuros, enteros y a un solo ritmo
}

const palabra = (t: string) => `<phoneme alphabet="ipa" ph="${silabear(t).map((s) => (/[áéíóú]/.test(s.texto) ? 'ˈ' : '') + s.sonidos.map((x) => IPA[x] ?? x).join('')).join('.')}">x</phoneme>`;
const ssml = (versos: string[], ritmo: string) => `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><prosody rate="${ritmo}">${versos.map((v) => v.split(/\s+/).map((p) => palabra(p) + (/[,;]$/.test(p) ? ',' : '')).join(' ')).join(', ')}</prosody></speak>`;

mkdirSync(SALE, { recursive: true });
writeFileSync(`${SALE}/pedidos.json`, JSON.stringify(pedidos.flatMap(([nombre, versos, solo]) => VOCES.flatMap((voz) => Object.entries(RITMOS).filter(([l]) => !solo || solo.includes(l)).map(([l, ritmo]) => ({ voz: `Microsoft ${voz} Desktop`, ruta: resolve(`${SALE}/${nombre}_${voz}${l}.wav`), ssml: ssml(versos, ritmo) })))).filter((p) => !existsSync(p.ruta))));
const { status } = spawnSync('powershell', ['-NoProfile', '-Command', `
  Add-Type -AssemblyName System.Speech
  $voz = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $formato = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $lista = [IO.File]::ReadAllText('${resolve(SALE, 'pedidos.json')}') | ConvertFrom-Json
  foreach ($p in $lista) { $voz.SelectVoice($p.voz); $voz.SetOutputToWaveFile($p.ruta, $formato); $voz.SpeakSsml($p.ssml) }
  $voz.Dispose(); Write-Output "$($lista.Count) recitados"`], { stdio: 'inherit' });
process.exitCode = status ?? 1;
