import * as THREE from 'three';

/** La que `cambia` se mueve o cambia de color mientras está encendida. */
export type Lampara = { en: THREE.Vector3; color: string; fuerza: number; alcance: number; tiembla?: boolean; cambia?: boolean };
const VIVAS = 9; // cada luz encendida cuesta en toda la pantalla, así que solo brillan las más cercanas a lo que se mira

/** Las luces de color del pueblo. Hay muchas en el mapa, pero siempre se dibujan las mismas pocas. */
export class Luces {
  readonly grupo = new THREE.Group();
  /** El charco de luz que sigue a quien se está jugando. */
  readonly foco = new THREE.SpotLight('#ffe6b4', 190, 36, 0.34, 0.8, 1.6);
  /** En un corte de cámara, las luces cambian de golpe. */
  corte = false;
  private vivas: { luz: THREE.PointLight; de: Lampara | null; k: number }[];

  constructor(private lamparas: Lampara[], cuantas = VIVAS) {
    this.vivas = Array.from({ length: cuantas }, () => ({ luz: new THREE.PointLight('#fff', 0, 1, 1.7), de: null, k: 0 }));
    this.grupo.add(this.foco, this.foco.target, ...this.vivas.map((v) => v.luz));
  }

  /** `mira` es el centro de la vista y `quien`, los pies de quien se juega. */
  actualizar(dt: number, mira: THREE.Vector3, quien: THREE.Vector3, t: number): void {
    const cerca = [...this.lamparas].sort((a, b) => a.en.distanceTo(mira) - a.alcance - b.en.distanceTo(mira) + b.alcance).slice(0, this.vivas.length), paso = this.corte ? 9 : dt * 2.5;
    for (const v of this.corte ? [...this.vivas, ...this.vivas] : this.vivas) { // en un corte, la primera vuelta apaga y la segunda enciende
      const sigue = !!v.de && cerca.includes(v.de); v.k = Math.max(0, Math.min(1, v.k + (sigue ? paso : -paso * 2)));
      if (!sigue && v.k <= 0) { // la que se apagó por completo toma el lugar de una nueva
        v.de = cerca.find((l) => !this.vivas.some((w) => w.de === l)) ?? null;
        if (v.de) { v.luz.position.copy(v.de.en); v.luz.color.set(v.de.color); v.luz.distance = v.de.alcance; }
      }
      if (v.de?.cambia) { v.luz.position.copy(v.de.en); v.luz.color.set(v.de.color); v.luz.distance = v.de.alcance; }
      const { fuerza = 0, tiembla = false, en } = v.de ?? {};
      v.luz.intensity = fuerza * v.k * (tiembla ? 1 + 0.07 * Math.sin(t * 9 + en!.x * 3) + 0.05 * Math.sin(t * 23 + en!.z * 5) : 1);
    }
    this.corte = false;
    this.foco.position.set(quien.x - 3, quien.y + 17, quien.z + 4); this.foco.target.position.copy(quien);
  }
}
