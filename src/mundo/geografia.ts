/** Metros en el plano XZ. La altura representa el terreno y piso incluye los pasos elevados. */
export type Campo = (x: number, z: number) => number;
export type Geografia = {
  altura: Campo; piso: Campo; alCamino: Campo; alArroyo: Campo; lago: Campo; enPlaza: Campo; NIVEL_AGUA: number;
};

export function aLinea(x: number, z: number, linea: number[][]): number {
  let mejor = Infinity;
  for (let i = 1; i < linea.length; i++) {
    const [ax, az] = linea[i - 1], dx = linea[i][0] - ax, dz = linea[i][1] - az;
    const d2 = dx * dx + dz * dz;
    const t = d2 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / d2)) : 0;
    const ex = x - ax - dx * t, ez = z - az - dz * t;
    mejor = Math.min(mejor, ex * ex + ez * ez);
  }
  return Math.sqrt(mejor);
}
