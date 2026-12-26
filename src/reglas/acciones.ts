/** Lo que dice cada mitad de una carta. Lo usan el PDF y la pantalla de habilidades. */
export type Accion = { tipo: string; gasta?: { elemento: string; suma?: number; quema?: boolean }; raiz?: string; forma?: string; alcance?: number; valor?: number; empuja?: number; choque?: number; aturde?: boolean; olvida?: boolean; devuelve?: number; reparte?: boolean; represalia?: number; atrae?: number; carga?: number; absorbe?: number; cruza?: boolean; levanta?: boolean };

/** Qué hace un hechizo, sin el punto final. */
export function conjura(a: Accion): string {
  const oma = a.reparte ? `Reparte estos puntos de escudo entre tú y los aliados a ${a.alcance} casillas o menos` : a.represalia ? `Escudo solo para ti. Quien lo golpee recibe ${a.represalia} de daño` : `Escudo para ti o un aliado a ${a.alcance} casillas o menos`;
  const vanu = a.atrae ? `Atrae ${a.atrae} casilla a los enemigos a ${1 + a.atrae} casillas. Luego, daño a cada enemigo adyacente` : 'Daño a cada enemigo adyacente';
  return { tir: `Daño a un enemigo a ${a.alcance} casillas o menos`, oma, vanu }[a.forma as 'tir' | 'oma' | 'vanu'];
}

/** Título y detalle de una acción que no se recita. */
export function basica(a: Accion): [string, string] {
  if (a.tipo === 'golpear') {
    const extra = a.empuja ? ` Empújalo hasta ${a.empuja} casillas. Si choca con una lápida u otro enemigo, recibe ${a.choque} más; el otro enemigo también recibe ${a.choque}.`
      : a.devuelve ? ` Suma 1 por cada punto que absorbió tu escudo desde tu turno anterior, hasta +${a.devuelve}.`
      : `${a.aturde ? ' Pierde su siguiente turno.' : ''}${a.olvida ? '</p><p><b>Olvida esta carta</b> hasta que termine la partida.' : ''}`;
    return [`Golpear ${a.valor}`, `A un enemigo adyacente.${extra}`];
  }
  if (a.tipo === 'escudo') return [`Escudo ${a.valor}`, 'Para ti.'];
  if (a.tipo === 'postura') return ['Persistente', `Los enemigos que entren en una casilla junto a ti se detienen ahí. Al final de cada turno tuyo, ganas Escudo ${a.valor}.</p><p><b>Termina si te mueves.</b>`];
  if (a.tipo === 'interponer') return ['Reacción', `Una vez, hasta tu siguiente turno: si golpean a un aliado a ${a.alcance} casillas o menos, ponte a su lado y recibe tú el golpe.`];
  if (a.tipo === 'ventaja') return ['Dar ventaja', `Los aliados a ${a.alcance} casillas o menos tiran dos d20 en su próximo hechizo de esta ronda y usan el mejor.`];
  if (a.tipo === 'cambiar') return ['Cambiar de lugar', `Con un aliado a ${a.alcance} casillas o menos.`];
  if (a.tipo === 'curar') return [`Curar ${a.valor}`, 'A ti o a un aliado adyacente.'];
  if (a.tipo === 'provocar') return ['Provocar', `Esta ronda, los enemigos que empiecen su turno a ${a.alcance} casillas o menos de ti te atacan a ti.`];
  return [`Mover ${a.valor}`, a.carga ? `En línea recta. Si después golpeas en este turno, +${a.carga} de daño.` : a.absorbe ? `Si terminas sobre fuego, agua o vapor, gástalo para curarte ${a.absorbe}.` : a.cruza ? 'Puedes pasar por casillas de enemigos.' : a.levanta ? 'Si terminas junto a un aliado caído, levántalo sin gastar tu turno.' : ''];
}

/** La animación del Baluarte para cada mitad de carta. Los nombres son los de arte3d/habilidades_baluarte.py. */
export function animacion(a: Accion): string {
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
