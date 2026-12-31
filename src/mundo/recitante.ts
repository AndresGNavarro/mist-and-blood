import * as THREE from 'three';
import { Campo } from './campo.ts'; // va antes que los guiones: se necesitan entre sí
import type { Nivel } from '../reglas/cronista.ts';
import { esquirlas } from './estelas.ts';
import { ESCENAS, type Eleccion } from './pool/cronista.ts';
import { grimorio, type Grimorio } from './pool/momentosCronista.ts';
import { suelosVivos } from './pool/suelos/casillas.ts';

const ROTO = new THREE.Color('#e8563e'), CONJURO = ESCENAS.lengua.superior, MIRA = 2.7, LEJOS = 1.5;
const elige = (nivel: Nivel): Eleccion => ({ nivel, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'] });
const calla = () => {};

/** El Cronista en el patio, para la prueba de voz: espera, lee mientras alguien recita y lanza lo que haya salido. */
export class Recitante {
  private constructor(private campo: Campo, private g: Grimorio) {}

  static async crear(lienzo: HTMLCanvasElement, capa: HTMLElement, g: Grimorio): Promise<Recitante> {
    const campo = await Campo.crear(lienzo, capa, ['cronista']), r = new Recitante(campo, g);
    campo.efectos.corteDeTinta = true; campo.efectos.suelos = suelosVivos;
    await campo.calentar(([1, 2, 3] as Nivel[]).map((n) => (c) => CONJURO(c, grimorio, elige(n), calla)), 'cronista');
    r.espera(); return r;
  }
  private situar(c: Campo): void { c.situar({ munecos: [[3, 0]], mira: MIRA, lejos: LEJOS }); }

  espera(): void { this.campo.detener(); this.situar(this.campo); }
  /** Alguien empezó a recitar: abre el libro y el patio se oscurece. */
  lee(): void {
    this.campo.ensayar((c) => { this.situar(c); c.yo.heroe.hacer('leer', 'leer'); c.penumbra(0, 30, .5); return 30; }, false);
  }
  lanza(nivel: Nivel): void { this.campo.ensayar((c) => CONJURO(c, this.g, elige(nivel), calla), false); }
  /** El conjuro se quiebra en la mano y rebota. */
  quiebra(): void {
    this.campo.ensayar((c) => {
      const { yo, efectos } = c;
      this.situar(c);
      c.en(.12, () => {
        const p = yo.mano;
        efectos.estallido(p, ROTO, .5); esquirlas(efectos, p, ROTO, 1); efectos.alumbrar(p, ROTO, 4, .35); c.temblar(.04); c.decir('−1', yo.raiz);
        c.mueve(yo.raiz, yo.raiz.position.clone().add(new THREE.Vector3(-.3, 0, 0)), .12, .22); c.mueve(yo.raiz, yo.raiz.position.clone(), .8, .6);
      });
      return 2.6;
    }, false);
  }
}
