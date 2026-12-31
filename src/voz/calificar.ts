import palabras from '../datos/palabras.json' with { type: 'json' };
import equivalencias from '../datos/sonidos.json' with { type: 'json' };
import type { Silaba, Sonido } from './latin.ts';

export type IdPalabra = keyof typeof palabras;

/** `desde` y `hasta` son los cuadros donde se oyó; cada cuadro dura 20 ms. */
export interface SilabaCalificada { texto: string; palabra: number; puntaje: number; desde: number; hasta: number }
export interface Calificado {
  oido: boolean;
  puntaje: number;
  silabas: SilabaCalificada[];
  /** Lo que el modelo escuchó, en alfabeto fonético. */
  escuchado: string[];
  /** Cuántos sonidos seguidos se oyeron donde no iba ninguno. */
  sobran: number;
}

const BLANCO = 0;
const ESPECIALES = 4; // <pad>, <s>, </s>, <unk>
const PISO = 1e-6;

// La probabilidad de un sonido se convierte en una calidad de 0 a 1, en escala logarítmica.
const CALIDAD_MINIMA = -3; // log10: 0.001 o menos vale 0
const CALIDAD_MAXIMA = -0.2; // log10: 0.63 o más vale 1

function calidad(probabilidad: number): number {
  const q = (Math.log10(Math.max(PISO, probabilidad)) - CALIDAD_MINIMA) / (CALIDAD_MAXIMA - CALIDAD_MINIMA);
  return Math.min(1, Math.max(0, q));
}

/** El peso limita la calidad: un sonido parecido (peso 0.4) nunca vale más de 0.4, por muy claro que suene. */
function calidadEnCuadro(grupo: ReadonlyArray<readonly [number, number]>, prob: Float32Array, ini: number): number {
  let mejor = 0, acumulada = 0;
  for (const [token, peso] of grupo) {
    acumulada += prob[ini + token];
    mejor = Math.max(mejor, peso * calidad(acumulada));
  }
  return mejor;
}

function softmaxPorCuadro(logits: Float32Array, cuadros: number, tokens: number): Float32Array {
  const salida = new Float32Array(logits.length);
  for (let t = 0; t < cuadros; t++) {
    const ini = t * tokens;
    let max = -Infinity;
    for (let v = 0; v < tokens; v++) max = Math.max(max, logits[ini + v]);
    let suma = 0;
    for (let v = 0; v < tokens; v++) suma += salida[ini + v] = Math.exp(logits[ini + v] - max);
    for (let v = 0; v < tokens; v++) salida[ini + v] /= suma;
  }
  return salida;
}

/** Los sonidos que se oyeron, cada uno con el cuadro donde empezó. */
function decodificar(prob: Float32Array, cuadros: number, tokens: number): [number, number][] {
  const ids: [number, number][] = [];
  let previo = -1;
  for (let t = 0; t < cuadros; t++) {
    let mejor = 0;
    for (let v = 1; v < tokens; v++) if (prob[t * tokens + v] > prob[t * tokens + mejor]) mejor = v;
    if (mejor !== previo && mejor >= ESPECIALES) ids.push([mejor, t]);
    previo = mejor;
  }
  return ids;
}

/** Alinea los sonidos esperados con el audio (Viterbi sobre estados CTC) y da los cuadros de cada uno. */
function alinear(emision: Float32Array[], blanco: Float32Array, cuadros: number): Array<[number, number]> {
  const estados = emision.length * 2 + 1;
  const log = (e: number, t: number) => Math.log(Math.max(PISO, e % 2 ? emision[(e - 1) / 2][t] : blanco[t]));
  let costo = new Float64Array(estados).fill(-Infinity);
  costo[0] = log(0, 0);
  costo[1] = log(1, 0);
  const origen: Int32Array[] = [];
  for (let t = 1; t < cuadros; t++) {
    const nuevo = new Float64Array(estados).fill(-Infinity);
    const desde = new Int32Array(estados);
    for (let e = 0; e < estados; e++) {
      let mejor = e;
      if (e > 0 && costo[e - 1] > costo[mejor]) mejor = e - 1;
      // Entre dos sonidos se puede saltar el blanco.
      if (e % 2 && e > 1 && costo[e - 2] > costo[mejor]) mejor = e - 2;
      nuevo[e] = costo[mejor] + log(e, t);
      desde[e] = mejor;
    }
    costo = nuevo;
    origen.push(desde);
  }
  let estado = costo[estados - 1] > costo[estados - 2] ? estados - 1 : estados - 2;
  const tramos: Array<[number, number]> = emision.map(() => [cuadros, -1]);
  for (let t = cuadros - 1; t >= 0; t--) {
    if (estado % 2) {
      const tramo = tramos[(estado - 1) / 2];
      tramo[0] = Math.min(tramo[0], t);
      tramo[1] = Math.max(tramo[1], t);
    }
    if (t > 0) estado = origen[t - 1][estado];
  }
  return tramos;
}

export function calificarRecitado(
  logits: Float32Array, cuadros: number, tokens: number,
  vocabulario: Record<string, number>, hechizo: IdPalabra[],
): Calificado {
  return calificarSilabas(logits, cuadros, tokens, vocabulario, hechizo.flatMap((id, palabra) => palabras[id].silabas.map((s) => ({ texto: s.texto, palabra, sonidos: s.sonidos as Sonido[] }))));
}

export function calificarSilabas(logits: Float32Array, cuadros: number, tokens: number, vocabulario: Record<string, number>, silabas: Silaba[]): Calificado {
  const esperados = silabas.flatMap((s) => s.sonidos);
  const prob = softmaxPorCuadro(logits, cuadros, tokens);
  const ids = decodificar(prob, cuadros, tokens);
  const nombres = Object.fromEntries(Object.entries(vocabulario).map(([k, v]) => [v, k]));
  const escuchado = ids.map(([i]) => nombres[i]);
  const nulo = { oido: false, puntaje: 0, escuchado, sobran: 0, silabas: silabas.map((s) => ({ texto: s.texto, palabra: s.palabra, puntaje: 0, desde: 0, hasta: 0 })) };
  if (ids.length < 2 || cuadros < esperados.length) return nulo;

  const pesos = esperados.map((s) => Object.entries(equivalencias[s])
    .filter(([token]) => token in vocabulario).map(([token, peso]) => [vocabulario[token], peso] as const)
    .sort((a, b) => b[1] - a[1])); // del más parecido al menos parecido, para acumular
  const emision = pesos.map((grupo) => Float32Array.from({ length: cuadros }, (_, t) =>
    grupo.reduce((suma, [v, peso]) => suma + peso * prob[t * tokens + v], 0)));
  const blanco = Float32Array.from({ length: cuadros }, (_, t) => prob[t * tokens + BLANCO]);

  const tramos = alinear(emision, blanco, cuadros);
  const calidades = tramos.map(([ini, fin], i) => {
    let mejor = 0;
    for (let t = ini; t <= fin; t++) mejor = Math.max(mejor, calidadEnCuadro(pesos[i], prob, t * tokens));
    return mejor;
  });

  // Los sonidos de más también cuentan: "Zarkatanga tir" no es "Zarka tir".
  const sobrantes = Math.max(0, ids.length - esperados.length - 1);
  const castigo = esperados.length / (esperados.length + sobrantes);
  const promedio = (lista: number[]) => lista.reduce((a, b) => a + b, 0) / lista.length;
  const sobran = Math.max(...[...tramos, [cuadros, cuadros]].map(([ini], i) => ids.filter(([, t]) => t > (tramos[i - 1]?.[1] ?? -1) && t < ini).length));
  let pos = 0;
  const calificadas = silabas.map((s) => {
    const ini = pos, parte = calidades.slice(ini, (pos += s.sonidos.length));
    return { texto: s.texto, palabra: s.palabra, puntaje: Math.round(promedio(parte) * 100), desde: tramos[ini][0], hasta: tramos[pos - 1][1] };
  });
  return { oido: true, puntaje: Math.round(promedio(calidades) * castigo * 100), silabas: calificadas, escuchado, sobran };
}
