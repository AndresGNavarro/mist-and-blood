import estados from '../datos/estados.json' with { type: 'json' };
import reglas from '../datos/reglas.json' with { type: 'json' };
import type { Estado } from './estados.ts';

/** Lo que dice cada mitad de una carta. Lo usan el PDF y la pantalla de habilidades. */
export type Accion = { tipo: string; gasta?: { elemento: string; suma?: number; quema?: boolean; otro?: boolean }; raiz?: string; forma?: string; alcance?: number; valor?: number; empuja?: number; choque?: number; aturde?: boolean; olvida?: boolean; devuelve?: number; reparte?: boolean; represalia?: number; atrae?: number; estado?: Estado; carga?: number; absorbe?: number; cruza?: boolean; levanta?: boolean;
  /** De la Ballestera. */
  adelanta?: number; marca?: number; quieto?: boolean; atraviesa?: number; blancos?: number; tarde?: boolean; aleja?: boolean;
  /** De la Velada. */
  revive?: boolean; vela?: boolean; recupera?: boolean; sujeta?: boolean; duelo?: number; todos?: boolean; abriga?: number; vapor?: number; lleva?: boolean };

/** Qué hace un hechizo, sin el punto final. */
export function conjura(a: Accion): string {
  const lejos = `a ${a.alcance} casillas o menos`;
  const tir = a.blancos ? `Reparte este daño entre hasta ${a.blancos} enemigos ${lejos}` : `Daño a un enemigo ${lejos}${a.atraviesa ? `. El enemigo que esté justo detrás recibe ${a.atraviesa}` : ''}`;
  const oma = a.reparte ? `Reparte estos puntos de escudo entre tú y los aliados ${lejos}` : a.represalia ? `Escudo solo para ti. Quien lo golpee recibe ${a.represalia} de daño`
    : a.recupera ? `Un aliado ${lejos} recupera cartas usadas` : `Escudo para ti o un aliado ${lejos}${a.revive ? '. Si está caído, se levanta con esos puntos como vida' : ''}`;
  const vanu = a.atrae ? `Atrae ${a.atrae} casilla a los enemigos a ${1 + a.atrae} casillas. Luego, daño a cada enemigo adyacente` : `Daño a cada enemigo adyacente${a.empuja ? `. Después, empújalos ${a.empuja} casilla` : a.vela ? '. Deja vapor en lugar de fuego' : ''}`;
  return { tir, oma, vanu }[a.forma as 'tir' | 'oma' | 'vanu'] + deja(a).replace(/\.$/, '').replace(/^ /, '. ');
}

/** El estado que recibe el objetivo, si la carta lo da. */
const deja = (a: Accion) => (a.estado ? ` Queda ${estados[a.estado].queda}.` : '');

/** Título y detalle de una acción que no se recita. */
export function basica(a: Accion): [string, string] {
  if (a.tipo === 'golpear') {
    const extra = a.empuja ? ` Empújalo hasta ${a.empuja} casillas. Si choca con una lápida u otro enemigo, recibe ${a.choque} más; el otro enemigo también recibe ${a.choque}.`
      : a.devuelve ? ` Suma 1 por cada punto que absorbió tu escudo desde tu turno anterior, hasta +${a.devuelve}.`
      : `${a.aturde ? ' Queda aturdido.' : ''}${a.olvida ? '</p><p><b>Olvida esta carta</b> hasta que termine la partida.' : ''}`;
    const propio = a.sujeta ? ' Queda inmovilizado.' : a.duelo ? ` +${a.duelo} por cada aliado caído o con la mitad de su vida o menos.` : extra;
    return [`Golpear ${a.valor}`, `${a.alcance ? `A un enemigo a ${a.alcance} casillas o menos.` : 'A un enemigo adyacente.'}${propio}${deja(a)}`];
  }
  if (a.tipo === 'disparar') return [`Disparar ${a.valor}`, `A un enemigo a ${a.alcance} casillas o menos que puedas ver.${a.adelanta ? ` +${a.adelanta} si aún no actúa en esta ronda.` : a.marca ? ` El siguiente ataque de un aliado contra él hace +${a.marca}.` : a.atrae ? ` Atráelo hasta ${a.atrae} casillas.` : a.quieto ? ' Solo si no te has movido en este turno.' : ''}${deja(a)}`];
  if (a.tipo === 'trampa') return ['Poner trampa', `En una casilla libre a ${a.alcance} o menos. El primer enemigo que entre se detiene y recibe ${a.valor}. Máximo 2 en el mapa.`];
  if (a.tipo === 'avistar') return ['Avistar', 'Mira la próxima acción de un tipo de enemigo. Puedes mandarla al fondo de su mazo.'];
  if (a.tipo === 'lapida') return ['Buscar refugio', `Ponte en una casilla libre a ${a.alcance} o menos que toque una lápida, aunque haya enemigos en medio.`];
  if (a.tipo === 'recargar') return ['Recargar', 'Recupera una carta usada que tenga Disparar.</p><p><b>Olvida esta carta</b> hasta que termine la partida.'];
  if (a.tipo === 'apuntar') return ['Apuntar', `Tu siguiente disparo llega ${a.valor} casillas más lejos y el escudo no lo para.`];
  if (a.tipo === 'acechar') return ['Reacción', `Una vez, hasta tu siguiente turno: dispara ${a.valor} al primer enemigo que se mueva a ${a.alcance} casillas o menos y puedas ver.`];
  if (a.tipo === 'guiar') return ['Guiar', `Hasta ${a.blancos} aliados a ${a.alcance} casillas o menos se mueven ${a.valor}.`];
  if (a.tipo === 'humear') return ['Poner vapor', `En una casilla a ${a.alcance} o menos.`];
  if (a.tipo === 'avivar') return ['Avivar', 'Deja fuego o agua en una casilla adyacente.'];
  if (a.tipo === 'ocultar') return ['Ocultarte', 'Ganas Sigilo.'];
  if (a.tipo === 'traer') return ['Traer', `Pon a tu lado a un aliado a ${a.alcance} casillas o menos, aunque esté caído.`];
  if (a.tipo === 'velar') return ['Persistente', `Los aliados que empiecen su turno junto a ti se curan ${a.valor}.</p><p><b>Termina si te mueves.</b>`];
  if (a.tipo === 'escudo') return [`Escudo ${a.valor}`, 'Para ti.'];
  if (a.tipo === 'postura') return ['Persistente', `Los enemigos que entren en una casilla junto a ti se detienen ahí. Al final de cada turno tuyo, ganas Escudo ${a.valor}.</p><p><b>Termina si te mueves.</b>`];
  if (a.tipo === 'interponer') return ['Reacción', `Una vez, hasta tu siguiente turno: si golpean a un aliado a ${a.alcance} casillas o menos, ponte a su lado y recibe tú el golpe.`];
  if (a.tipo === 'ventaja') return ['Dar ventaja', `Los aliados a ${a.alcance} casillas o menos ganan Ventaja.`];
  if (a.tipo === 'cambiar') return ['Cambiar de lugar', `Con un aliado a ${a.alcance} casillas o menos.`];
  if (a.tipo === 'curar') return [`Curar ${a.valor}`, a.todos ? 'A cada aliado adyacente.' : 'A ti o a un aliado adyacente.'];
  if (a.tipo === 'provocar') return ['Provocar', `Esta ronda, los enemigos que empiecen su turno a ${a.alcance} casillas o menos de ti te atacan a ti.`];
  return [`Mover ${a.valor}`, a.carga ? `En línea recta. Si después golpeas en este turno, +${a.carga} de daño.` : a.absorbe ? `Si terminas sobre un elemento, gástalo para curarte ${a.absorbe}.` : a.cruza ? 'Puedes pasar por casillas de enemigos.' : a.levanta ? 'Si terminas junto a un aliado caído, levántalo con ' + reglas.levantar + ' de vida.'
    : a.tarde ? 'Ahora o al final de la ronda.' : a.aleja ? 'Cada paso debe alejarte del enemigo más cercano.' : a.abriga ? `Si terminas junto a un aliado, los dos ganan Escudo ${a.abriga}.` : a.vapor ? `Si empiezas en vapor, Mover ${a.vapor}.` : a.lleva ? 'Puedes llevar contigo a un aliado adyacente.' : ''];
}

/** Lo que se gana al gastar el elemento que pide la carta. */
export const mejora = (a: Accion): string => a.gasta!.otro ? 'Golpea también a otro enemigo junto a él.' : a.gasta!.suma ? `Curas ${a.gasta!.suma} más.` : a.tipo === 'mover' ? 'Tu siguiente disparo deja herido.' : 'Queda herido por la quemadura.';

/** Quienes ya tienen animadas sus cartas. */
export type Practicante = 'baluarte' | 'cronista' | 'ballestera' | 'velada';
/** La animación de cada mitad de carta. Los nombres son los de los archivos arte3d/habilidades_*.py. */
export const animacion = (heroe: Practicante, a: Accion): string => ({ baluarte: delBaluarte, cronista: delCronista, ballestera: deLaBallestera, velada: deLaVelada })[heroe](a);

function delBaluarte(a: Accion): string {
  switch (a.tipo) {
    case 'ventaja': return 'alentar';
    case 'postura': return 'plantarse';
    case 'cambiar': return 'relevo';
    case 'escudo': return 'guardia';
    case 'hechizo': return a.reparte ? 'fila' : a.represalia ? 'brasas' : a.atrae ? 'remolino' : 'golpe';
    case 'golpear': return a.empuja ? 'embestida' : a.devuelve ? 'devolver' : a.aturde ? 'campanada' : 'golpe';
    case 'mover': return a.carga ? 'cargar' : a.absorbe ? 'absorber' : a.cruza ? 'atravesar' : a.levanta ? 'levantar' : 'caminar';
    default: return a.tipo; // provocar e interponer se llaman igual
  }
}

function delCronista(a: Accion): string {
  switch (a.tipo) {
    case 'hechizo': return { zarkatir: 'dardo', zarkavanu: 'circulo', neluatir: 'lanza', neluaoma: 'manto', palemtir: 'palabra' }[`${a.raiz}${a.forma}`] ?? 'golpe';
    case 'golpear': return a.gasta ? 'librazo' : a.valor === 1 ? 'empujon' : 'reves';
    case 'mover': return ['leer', 'apurar', 'correr'][a.valor! - 2]; // entre más lejos, más de prisa
    case 'escudo': return 'guardia';
    default: return a.tipo; // curar se llama igual
  }
}

function deLaBallestera(a: Accion): string {
  switch (a.tipo) {
    case 'disparar': return a.adelanta ? 'adelantar' : a.marca ? 'marcar' : a.atrae ? 'cuerda' : a.quieto ? 'asentar' : 'golpe';
    case 'hechizo': return a.atraviesa ? 'punta' : a.empuja ? 'grito' : a.blancos ? 'lluvia' : 'golpe';
    case 'mover': return a.aleja ? 'retroceder' : a.gasta ? 'encender' : 'escurrir';
    case 'trampa': return 'abrojos';
    case 'lapida': return 'cubrirse';
    default: return a.tipo; // avistar, recargar, apuntar y acechar se llaman igual
  }
}

function deLaVelada(a: Accion): string {
  switch (a.tipo) {
    case 'hechizo': return a.revive ? 'volver' : a.vela ? 'velo' : a.recupera ? 'respiro' : 'golpe';
    case 'golpear': return a.sujeta ? 'amarre' : a.duelo ? 'nadie' : 'cadena';
    case 'mover': return a.vapor ? 'deslizar' : a.lleva ? 'llevar' : 'arrimar';
    case 'curar': return 'ungir';
    default: return a.tipo; // guiar, humear, avivar, ocultar, traer y velar se llaman igual
  }
}
