import sharp from 'sharp';
import { limitar, mezcla, sembrar, suave } from '../src/mundo/ruido.ts';

/** Tinta ramificada sobre una baldosa continua. Los canales guardan la mancha
 * del terreno, la sombra de cada raíz y su nervadura de luz, respectivamente. */
export async function raices(archivo, campo) {
  const n = 1024, datos = Buffer.alloc(n * n * 3), azar = sembrar(805);
  const mancha = campo(936, 4.3, 4), corriente = campo(151, .012, 3);
  const indice = (x, y) => ((y & (n - 1)) * n + (x & (n - 1))) * 3;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, u = suave(0, 1, x);
    // Mezclar los bordes opuestos permite envolver la textura en los dos ejes.
    const fila = z => mezcla(mancha(x, z), mancha(x - 1, z), u);
    const v = mezcla(fila(y), fila(y - 1), suave(0, 1, y));
    datos[indice(i, j)] = Math.round(255 * limitar(.5 + v * .91));
  }
  function trazo(x, y, radio, luz) {
    const alcance = 3.6 * radio + 2;
    for (let j = Math.ceil(y - alcance); j <= y + alcance; j++) for (let i = Math.ceil(x - alcance); i <= x + alcance; i++) {
      const k = indice(i, j), d = Math.sqrt((i - x) ** 2 + (j - y) ** 2);
      const sombra = .54 * suave(alcance, 0, d) + .46 * suave(radio * 1.55 + .6, radio * .55, d);
      const filo = suave(radio * .51 + .85, 0, d) * luz;
      datos[k + 1] = Math.max(datos[k + 1], 255 * sombra);
      datos[k + 2] = Math.max(datos[k + 2], 255 * filo);
    }
  }
  function rama(x, y, angulo, largo, ancho, orden) {
    let curva = 0;
    const fase = azar() * 6.28, sesgo = azar() - .5;
    let brote = largo * (.08 + .18 * azar());
    for (let i = 0; i < largo; i++) {
      const t = i / largo, a = corriente(x, y);
      curva = curva * .84 + .064 * (azar() - .5) + a * .012;
      angulo += curva + sesgo * (.007 + .052 * t ** 4);
      x += Math.cos(angulo); y += Math.sin(angulo);
      const r = Math.max(.25, ancho * (1 - t) ** .68 * (1 + a * .55));
      trazo(x, y, r, (.73 + .24 * Math.cos(i * .078 + fase)) * suave(1, .68, t));
      if (i < brote || orden === 0) continue;
      const lado = azar() < .5 ? -1 : 1;
      if (orden > 1 && azar() > .54) trazo(x, y, 1.4 * r, 1);
      rama(x, y, angulo + lado * (.41 + azar() * .94), largo * (.19 + .31 * azar()), r * .63, orden - 1);
      brote += largo * (.11 + .18 * azar());
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = azar() * n, y = azar() * n, giro = azar() * 6.28;
    for (let j = 0; j < 4; j++) rama(x, y, giro + j * 1.57 + azar() * .9, 83 + azar() * 154, 3.5 + azar() * 5, 2);
  }
  await sharp(datos, { raw: { width: n, height: n, channels: 3 } }).webp({ lossless: true }).toFile(archivo);
}
