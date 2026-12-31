import { combinar, sirve, type Elemento, type Terreno } from '../src/reglas/elementos.ts';
import { dar, type Estado, type Estados } from '../src/reglas/estados.ts';
import { resuelve } from '../src/reglas/losetas.ts';

export type Ficha = { pos: number; que: Terreno; hasta: number; turno: number };
const deTirada = (que: Terreno) => que === 'fulgor' || que === 'eclipse';

/** Fulgor y Eclipse pueden convivir con el terreno anterior y caducan por separado. */
export class TerrenosSimulador {
  casillas = new Map<number, Ficha[]>();

  base(pos: number) {
    return this.casillas.get(pos)?.find(f => !deTirada(f.que))?.que;
  }

  poner(pos: number, que: Terreno, ronda: number, turno: number) {
    const otras = this.casillas.get(pos)?.filter(f => deTirada(f.que) && f.que !== que) ?? [];
    this.casillas.set(pos, [...otras, { pos, que, hasta: ronda + 1, turno }]);
  }

  /** Solo un compuesto nuevo afecta al ocupante. Renovarlo no vuelve a dar el estado. */
  dejar(pos: number, cae: Elemento, ronda: number, turno: number) {
    const previo = this.base(pos), que = combinar(previo, cae);
    const nuevo = que !== cae && !this.casillas.get(pos)?.some(f => f.que === que);
    this.poner(pos, que, ronda, turno);
    return nuevo ? que : undefined;
  }

  aplicar(pos: number, est: Estados, formado?: Terreno) {
    const dados: Estado[] = [];
    for (const { que } of this.casillas.get(pos) ?? []) {
      if (!deTirada(que) || (formado && formado !== que)) continue;
      for (const { estado } of resuelve([que], formado ? 'alFormarse' : 'alEntrar')) {
        if (estado) { dar(est, estado); dados.push(estado); }
      }
    }
    return dados;
  }

  gastable(turno: number, cerca: (pos: number) => boolean, elemento?: string) {
    let mejor: Ficha | undefined;
    for (const [pos, fichas] of this.casillas) if (cerca(pos)) for (const f of fichas) {
      if (f.turno === turno || (elemento && !sirve(f.que, elemento))) continue;
      if (!mejor || (f.que === elemento && mejor.que !== elemento) ||
          ((f.que === elemento) === (mejor.que === elemento) && f.hasta < mejor.hasta)) mejor = f;
    }
    return mejor;
  }

  quitar(ficha: Ficha) {
    const otras = this.casillas.get(ficha.pos)?.filter(f => f !== ficha);
    if (otras?.length) this.casillas.set(ficha.pos, otras);
    else this.casillas.delete(ficha.pos);
  }

  terminarRonda(ronda: number) {
    for (const fichas of this.casillas.values()) for (const f of fichas) if (f.hasta <= ronda) this.quitar(f);
  }
}
