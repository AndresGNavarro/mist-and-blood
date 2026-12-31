import { readFileSync } from 'node:fs';
import { describe, expect, it, test } from 'vitest';
import equivalencias from '../src/datos/sonidos.json';
import { silabear } from '../src/voz/latin.ts';
import { juzgar } from '../src/voz/recitado.ts';

const partida = (t: string) => silabear(t).map((s) => s.texto).join('-');
const LENGUA = ['sagíta, dik bérbum; língua, bóla', 'ígnis, lámbe férrum, lámbe búltum, lámbe bósem', 'áer, da flátum; fláma klámat, fláma kántat, fláma régnat'].map(silabear);

test('separa en sílabas la guía de lectura', () => {
  expect(partida('áureks, súrge; flátu fránge')).toBe('áu-reks-súr-ge-flá-tu-frán-ge');
  expect(partida('fólia skríbe dúo errántes mónstra línguam')).toBe('fó-lia-skrí-be-dú-o-e-rrán-tes-móns-tra-lín-guam');
  expect(silabear('dik bérbum').map((s) => s.palabra)).toEqual([0, 1, 1]);
});
test('los versos usan las runas en latín y la «c» suave medieval', () => {
  const niveles = ['cronista', 'baluarte'].flatMap((h) => JSON.parse(readFileSync(`impresion/${h}/mazo.json`, 'utf8')).cartas).flatMap((c) => [c.superior, c.inferior]).flatMap((m) => m.niveles ?? []);
  for (const { verso, lectura } of niveles) {
    expect(verso).not.toMatch(/Ignar|Undal|Térrum|Áurex|Ságor|Múrox|Klángor|Lúpar/);
    expect(lectura, verso).not.toMatch(/k[eéií]/);
  }
});
test('el juego sabe oír todos los sonidos de los conjuros de los dos mazos', () => {
  const versos = ['cronista', 'baluarte'].flatMap((h) => JSON.parse(readFileSync(`impresion/${h}/mazo.json`, 'utf8')).cartas).flatMap((c) => [c.superior, c.inferior]).flatMap((m) => m.niveles ?? []);
  expect(versos.length).toBeGreaterThan(40);
  for (const { lectura } of versos) for (const { texto, sonidos } of silabear(lectura)) { expect(texto, lectura).toMatch(/[aeiouáéíóú]/); for (const s of sonidos) expect(equivalencias, `${lectura}: ${texto}`).toHaveProperty(s); }
});

describe('recitar', () => {
  const vocab: Record<string, number> = { '<pad>': 0, '<s>': 1, '</s>': 2, '<unk>': 3 };
  for (const s of Object.values(equivalencias)) for (const t of Object.keys(s)) vocab[t] ??= Object.keys(vocab).length;
  const n = Object.keys(vocab).length, IPA: Record<string, string> = { r: 'ɾ', g: 'ɡ', ge: 'ɡ', y: 'j' };
  /** Como si el modelo oyera exactamente esos sonidos, con un cuadro de silencio entre cada uno. */
  const oir = (texto: string, segundos = 0) => {
    const cuadros = ['<pad>', ...silabear(texto).flatMap((s) => s.sonidos).flatMap((s) => [IPA[s] ?? s, '<pad>'])], logits = new Float32Array(cuadros.length * n);
    cuadros.forEach((c, i) => { logits[i * n + vocab[c]] = 15; });
    return juzgar(logits, cuadros.length, n, vocab, LENGUA, segundos, [3, 5.5, 8.5]);
  };
  const [uno, dos, tres] = ['sagíta dik bérbum língua bóla', 'ígnis lámbe férrum lámbe búltum lámbe bósem', 'áer da flátum fláma klámat fláma kántat fláma régnat'];

  it('reconoce hasta qué verso se llegó', () => {
    expect([oir(uno), oir(`${uno} ${dos}`), oir(`${uno} ${dos} ${tres}`)].map((r) => [r.nivel, r.falla])).toEqual([[1, ''], [2, ''], [3, '']]);
  });
  it('una sola sílaba mal dicha lo quiebra, y dice cuál', () => {
    const r = oir(`${uno} ${dos.replace('búltum', 'píntum')}`);
    expect([r.nivel, r.falla]).toEqual([2, 'silaba']);
    expect(r.versos[1].reduce((m, s) => (s.puntaje < m.puntaje ? s : m)).texto).toBe('búl');
  });
  it('también lo quiebran saltarse una palabra, dejar el verso a medias o decir otra de más', () => {
    expect([uno.replace('língua ', ''), `${uno} ígnis lámbe férrum lámbe`].map((t) => oir(t).falla)).toEqual(['silaba', 'sobra']);
    expect(oir(uno.replace('língua', 'késo língua')).falla).toBe('sobra');
    expect(oir(`${uno} késo`).falla).toBe('sobra');
  });
  it('la brecha se cierra en el segundo de cada verso', () => {
    expect([oir(uno, 2.9), oir(uno, 3.1), oir(`${uno} ${dos}`, 5.4), oir(`${uno} ${dos}`, 5.6)].map((r) => r.falla)).toEqual(['', 'tiempo', '', 'tiempo']);
  });
  it('el silencio no cuenta', () => { expect(oir('').oido).toBe(false); });
});
