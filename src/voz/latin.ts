import type sonidos from '../datos/sonidos.json';

export type Sonido = keyof typeof sonidos;
/** Una sílaba de un verso. `texto` es como se lee, `sonidos` lo que el juego espera oír y `palabra`, cuál de las palabras del verso es. */
export interface Silaba { texto: string; palabra: number; sonidos: Sonido[] }

const VOCALES = 'aeiou', ACENTOS: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const JUNTAS = /^(?:[pbkgf][lr]|[td]r|rr)$/; // consonantes que no se separan
const llana = (l: string) => ACENTOS[l] ?? l;
const vocal = (l: string) => VOCALES.includes(llana(l));
/** La «i» y la «u» sin acento se pegan a la vocal de junto: «fó-lia», «lín-gua», pero «fí-at». */
const debil = (l: string) => l === 'i' || l === 'u';

function partir(palabra: string): string[] {
  const letras = [...palabra], nucleos: [number, number][] = [];
  for (let i = 0; i < letras.length; i++) {
    if (!vocal(letras[i])) continue;
    const previo = nucleos.at(-1);
    if (previo && previo[1] === i && (debil(letras[i]) || debil(letras[i - 1]))) previo[1] = i + 1;
    else nucleos.push([i, i + 1]);
  }
  const cortes = nucleos.slice(1).map(([desde], n) => {
    const entre = desde - nucleos[n][1];
    if (entre < 2) return desde - entre;
    return JUNTAS.test(letras.slice(desde - 2, desde).join('')) ? desde - 2 : desde - 1;
  });
  return [0, ...cortes].map((c, i) => letras.slice(c, cortes[i] ?? letras.length).join(''));
}

function sonidosDe(silaba: string): Sonido[] {
  const letras = [...silaba.replace('rr', 'r')], fuerte = letras.findIndex((l) => vocal(l) && !debil(l));
  return letras.map((l, i) => {
    if (fuerte >= 0 && debil(l)) return l === 'i' ? 'y' : 'w';
    if (l === 'g' && 'ei'.includes(llana(letras[i + 1] ?? '-'))) return 'ge';
    return llana(l) as Sonido;
  });
}

/** Separa en sílabas la guía de lectura de un verso, como «sagíta, dik bérbum; língua, bóla». */
export function silabear(lectura: string): Silaba[] {
  return lectura.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
    .flatMap((p, palabra) => partir(p).map((texto) => ({ texto, palabra, sonidos: sonidosDe(texto) })));
}
