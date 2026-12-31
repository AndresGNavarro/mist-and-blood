import mazo from '../../impresion/cronista/mazo.json' with { type: 'json' };
import { danoDe, leerDado } from './combate.ts';
import { casillasDe, clave, distancia, vecinas, centro, type Celda } from './hexagonos.ts';
import { caer, type Simple, type Terreno } from './losetas.ts';

/** Las diez cartas del Cronista. Los números y los elementos se leen del mazo que se edita para imprimir, que está en latín: «Percute» es golpear; «Iactus», alcance, y «Vade», mover. */
export const mazoCronista = mazo.cartas;
export type CartaCronista = (typeof mazoCronista)[number];
export type MitadCronista = 'superior' | 'inferior';
export type Nivel = 1 | 2 | 3;
type NivelConjuro = { valor: number; texto: string; elemento: string; verso: string; lectura: string; significado: string };
export type Media = { tipo: string; titulo?: string; texto?: string; elemento?: string; efecto?: string; objetivo?: string; comun?: string; niveles?: NivelConjuro[]; area: string[]; olvida: boolean; persistente?: boolean; experiencia: { tipo: string; valores: (number | null)[] } };

const NOMBRES = {
  cerco: 'Cerco de llamas', quemada: 'Tierra quemada', vendaval: 'Vendaval', granizo: 'Granizo', crecida: 'Crecida',
  fatuo: 'Fuego fatuo', pagina: 'Página en blanco', tablilla: 'Tablilla de barro', lengua: 'Lengua de fuego', rosa: 'Rosa de los vientos',
} as const;
export type IdCarta = keyof typeof NOMBRES;
export const idsCronista = Object.keys(NOMBRES) as IdCarta[];
export const cartaDe = (id: IdCarta): CartaCronista => mazoCronista.find((c) => c.castellano === NOMBRES[id])!;
export const mediaDe = (id: IdCarta, mitad: MitadCronista): Media => cartaDe(id)[mitad] as Media;

/** Una entrada por versión que se puede ensayar, en el orden del patio. */
export const recorridoCronista = idsCronista.flatMap((id) =>
  (['superior', 'inferior'] as const).flatMap((lado) =>
    Array.from({ length: mediaDe(id, lado).niveles?.length ?? 1 }, (_, i) => [id, lado, i + 1] as [IdCarta, MitadCronista, Nivel])));

const numero = (m: Media, palabra: string) => Number(new RegExp(`${palabra} (\\d+)`).exec(`${m.titulo ?? ''} ${m.texto ?? ''} ${m.objetivo ?? ''}`)?.[1] ?? 0);
const elementoDe = (t = '') => (t && t !== 'eleccion' ? (t as Terreno) : null);
/** El golpe con un dado neutro, menos lo que pare el escudo. */
const golpe = (ataque: number, escudo = 0, ignora = 0) => Math.max(0, danoDe(ataque, leerDado(10)) - Math.max(0, escudo - ignora));

/** Lo que sale de recitar hasta ese nivel. Algunos conjuros llegan solo hasta el resonante. */
export function conjuroDe(id: IdCarta, mitad: MitadCronista, pedido: Nivel) {
  const m = mediaDe(id, mitad), niveles = m.niveles!, nivel = Math.min(pedido, niveles.length) as Nivel, dice = niveles[nivel - 1];
  const extra = (palabra: string) => Number(new RegExp(`${palabra} (\\d+)`).exec(dice.texto)?.[1] ?? 0);
  return {
    nivel, versos: niveles.slice(0, nivel), verso: dice.verso, valor: dice.valor, elemento: elementoDe(dice.elemento), elige: dice.elemento === 'eleccion',
    alcance: numero(m, 'Iactus') + Number(/\+(\d+) iactus/.exec(dice.texto)?.[1] ?? 0), objetivos: Math.max(1, extra('Hostes')),
    empuja: extra('Pelle'), ignora: Number(/Sperne (\d+)/.exec(dice.texto)?.[1] ?? 0), aturde: dice.texto.includes('Stupefac'), hiere: dice.texto.includes('Vulnera'), elecciones: extra('Elige'),
    experiencia: m.experiencia.tipo === 'fija' || (m.experiencia.tipo === 'resonante' && nivel > 1) ? m.experiencia.valores[0] ?? 0 : 0,
  };
}
/** Lo que hace una acción: sin versos ni niveles. */
export function accionDe(id: IdCarta, mitad: MitadCronista) {
  const m = mediaDe(id, mitad);
  return { ataque: numero(m, 'Percute'), alcance: numero(m, 'Iactus'), pasos: numero(m, 'Vade'), atrae: numero(m, 'Trahe'), inmoviliza: !!m.texto?.includes('Ligatus'), elemento: elementoDe(m.elemento), experiencia: m.experiencia.tipo === 'fija' ? m.experiencia.valores[0] ?? 0 : 0, olvida: m.olvida };
}

const recta = (a: Celda, b: Celda) => { const [ax, az] = centro(a), [bx, bz] = centro(b); return Math.hypot(ax - bx, az - bz); };
/** Aleja (o acerca) a varios a la vez, casilla por casilla. Se mueve primero quien deja libre el paso. Quien no puede seguir, se queda. */
function llevar(yo: Celda, quienes: Celda[], pasos: number, sentido: 1 | -1): Celda[][] {
  const van = quienes.map((c) => [c]);
  for (let p = 0; p < pasos; p++) {
    const orden = van.map((_, i) => i).sort((a, b) => sentido * (recta(yo, van[b].at(-1)!) - recta(yo, van[a].at(-1)!)));
    for (const i of orden) {
      const aqui = van[i].at(-1)!, ocupa = new Set([clave(yo), ...van.filter((_, j) => j !== i).map((r) => clave(r.at(-1)!))]);
      const sigue = vecinas(aqui).filter((c) => !ocupa.has(clave(c)) && sentido * (distancia(yo, c) - distancia(yo, aqui)) > 0).sort((a, b) => sentido * (recta(yo, b) - recta(yo, a)));
      if (sigue[0]) van[i].push(sigue[0]);
    }
  }
  return van.map((r) => r.slice(1));
}
export const empujar = (yo: Celda, quienes: Celda[], pasos: number) => llevar(yo, quienes, pasos, 1);
export const atraer = (yo: Celda, quienes: Celda[], pasos: number) => llevar(yo, quienes, pasos, -1);

const en = (area: Celda[], c: Celda) => area.some((a) => clave(a) === clave(c));
/** *Cerco de llamas*: a todos los que estén justo a dos casillas. Ni más cerca ni más lejos. */
export function resolverCerco(yo: Celda, enemigos: Celda[]) {
  const a = accionDe('cerco', 'superior'), area = casillasDe(mediaDe('cerco', 'superior').area, yo), alcanzados = enemigos.filter((c) => en(area, c));
  return { ...a, area, alcanzados, dano: golpe(a.ataque), siembra: alcanzados };
}
/** *Tierra quemada*: a todos los que estén a su alcance. */
export function resolverQuemada(yo: Celda, enemigos: Celda[]) {
  const a = accionDe('quemada', 'superior'), alcanzados = enemigos.filter((c) => distancia(yo, c) <= a.alcance);
  return { ...a, alcanzados, dano: golpe(a.ataque), siembra: alcanzados };
}
/** *Vendaval*: el elemento cae donde quedó cada uno, después del empujón. */
export function resolverVendaval(nivel: Nivel, yo: Celda, enemigos: Celda[]) {
  const r = conjuroDe('vendaval', 'superior', nivel), rutas = empujar(yo, enemigos, r.empuja), quedan = enemigos.map((c, i) => rutas[i].at(-1) ?? c);
  return { ...r, rutas, quedan, dano: r.valor, siembra: r.elemento ? quedan : [] };
}
/** *Granizo*, *Fuego fatuo*, *Tablilla* y *Lengua de fuego*: daño a quien elige, y el elemento debajo. */
export function resolverDano(id: IdCarta, nivel: Nivel, enemigos: Celda[]) {
  const r = conjuroDe(id, 'superior', nivel);
  return { ...r, dano: r.valor, siembra: r.elemento ? enemigos : [] };
}
/** *Crecida*, arriba: con el segundo verso pega a dos y la piedra se lleva dos de escudo. */
export function resolverOla(nivel: Nivel, enemigos: (Celda & { escudo?: number })[]) {
  const r = conjuroDe('crecida', 'superior', nivel), golpes = enemigos.slice(0, r.objetivos).map((enemigo) => ({ enemigo, dano: Math.max(0, r.valor - Math.max(0, (enemigo.escudo ?? 0) - r.ignora)) }));
  return { ...r, golpes, siembra: r.elemento ? golpes.map((g) => g.enemigo) : [] };
}
/** *Crecida*, abajo: golpea, atrae y congela donde terminan. */
export function resolverResaca(yo: Celda, enemigos: Celda[]) {
  const a = accionDe('crecida', 'inferior'), rutas = atraer(yo, enemigos, a.atrae), quedan = enemigos.map((c, i) => rutas[i].at(-1) ?? c);
  return { ...a, rutas, quedan, dano: golpe(a.ataque), siembra: quedan };
}
/** *Página en blanco*: con el tercer verso, los dos elementos escritos se atan en un compuesto. */
export function resolverPagina(nivel: Nivel, uno: Simple, otro: Simple) {
  const r = conjuroDe('pagina', 'superior', nivel), escritos: Simple[] = r.nivel === 1 ? [] : r.nivel === 2 || uno === otro ? [uno] : [uno, otro];
  const elemento: Terreno | null = escritos.length === 2 ? caer([{ terreno: escritos[0], ultima: false }], escritos[1]).terreno : escritos[0] ?? null;
  return { ...r, escritos, elemento, dano: r.valor };
}
/** *Rosa de los vientos*: cada viento elegido agrega lo suyo. Todos caen bajo cada enemigo y dos se combinan. */
export function resolverRosa(nivel: Nivel, elegidos: Simple[], yo: Celda, enemigos: Celda[]) {
  const r = conjuroDe('rosa', 'superior', nivel), vientos = [...new Set(elegidos)].slice(0, r.elecciones), comun = mediaDe('rosa', 'superior').comun!, dice = (patron: RegExp) => Number(patron.exec(comun)?.[1] ?? 0);
  const con = (e: Simple) => vientos.includes(e), blancos = enemigos.slice(0, con('tierra') ? dice(/Hostes (\d+)/) : 1), empuja = con('aire') ? dice(/Pelle (\d+)/) : 0, rutas = empujar(yo, blancos, empuja);
  return { ...r, vientos, blancos, empuja, aturde: con('agua'), dano: r.valor + (con('fuego') ? dice(/\+(\d+) dampni/) : 0), rutas, quedan: blancos.map((c, i) => rutas[i].at(-1) ?? c),
    elemento: (vientos.length === 2 ? caer([{ terreno: vientos[0], ultima: false }], vientos[1]).terreno : vientos[0] ?? null) as Terreno | null };
}
/** Un camino recitado. *Tablilla* no deja nada donde termina; *Lengua de fuego*, en todo el recorrido. */
export function resolverCamino(id: 'tablilla' | 'lengua', nivel: Nivel, ruta: Celda[]) {
  const r = conjuroDe(id, 'inferior', nivel), pisa = ruta.slice(0, r.valor), menosFinal = !!mediaDe(id, 'inferior').comun?.includes('excepto ubi desinis');
  return { ...r, ruta: pisa, siembra: r.elemento ? (menosFinal ? pisa.slice(0, -1) : pisa) : [] };
}
/** La persistente de *Página en blanco*: gastar un elemento da +1 a todo el ataque, una vez por ataque. */
export const bonoPagina = Number(/\+(\d+) toti/.exec(mediaDe('pagina', 'inferior').texto!)![1]);
/** La de *Rosa de los vientos*: hasta dónde llega el elemento que deja y cuánto resta a sus ataques. */
export const alcanceRosa = Number(/intra (\d+) loca/.exec(mediaDe('rosa', 'inferior').texto!)![1]), penaRosa = Number(/[−-](\d+) omnibus/.exec(mediaDe('rosa', 'inferior').texto!)![1]);
