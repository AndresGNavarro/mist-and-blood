import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { campo, pintar } from './clima.mjs';
import sharp from 'sharp';
import { raices } from './raices.mjs';
import taberna from '../src/datos/escenarios/taberna.json' with { type: 'json' };
import { LADO, METROS } from '../src/mundo/paisaje.ts';
import { limitar, suave } from '../src/mundo/ruido.ts';
import { geografia } from '../src/mundo/terreno.ts';

const raiz = resolve(import.meta.dirname, '..'), salida = join(raiz, 'public/pueblo');
const materiales = ['ribera', 'roble'];

async function exportar() {
  const exe = resolve(process.env.MATERIAL_MAKER || join(raiz, 'tmp/material-maker-1.8/material_maker_1_8_windows/material_maker.exe'));
  if (!existsSync(exe)) throw new Error('Indica la ruta al ejecutable de Material Maker 1.8 en MATERIAL_MAKER.');
  const fuentes = materiales.map(n => join(import.meta.dirname, 'materiales', n + '.ptex'));
  const tmp = join(raiz, 'tmp');
  mkdirSync(tmp, { recursive: true });
  const carpeta = mkdtempSync(join(tmp, 'paisaje-'));
  try {
    const proceso = spawnSync(exe, ['--export-material', '--target', 'Blender', '-o', carpeta, ...fuentes],
      { cwd: dirname(exe), windowsHide: true, encoding: 'utf8', timeout: 90000 });
    if (proceso.error) throw proceso.error;
    if (proceso.status !== 0) throw new Error(proceso.stdout + proceso.stderr);
    // Los tres canales son independientes. La compresión con pérdida mezcla sus valores.
    const mapas = await Promise.all(materiales.map(n => sharp(join(carpeta, n + '_albedo.png'))
      .resize(512, 512).removeAlpha().webp({ lossless: true }).toBuffer()));
    materiales.forEach((n, i) => writeFileSync(join(salida, n + '.webp'), mapas[i]));
    console.log('Material Maker · ribera.webp y roble.webp');
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

/** Máscara de la taberna en planta. R se lee solo en el piso, G y B en la cara
 * superior de los tablones de las mesas. Las posiciones locales siguen interior.py. */
async function desgaste() {
  const { cuarto, puerta, muebles } = taberna, ancho = 1024, alto = Math.round(ancho * cuarto.fondo / cuarto.ancho);
  const mapa = Buffer.alloc(ancho * alto * 3), mancha = campo(57, 6, 3), grano = campo(237, 18, 2);
  const mueble = tipo => {
    const m = muebles.find(m => m.tipo === tipo), giro = m.giro * Math.PI / 180;
    const c = Math.cos(giro), s = Math.sin(giro);
    return (x, z) => [(x - m.x) * c - (z - m.z) * s, (x - m.x) * s + (z - m.z) * c];
  };
  const barra = mueble('barra'), mesa = mueble('mesa_larga'), dados = mueble('mesa_dados');
  const aros = [[-1.21,.35], [-.76,.22], [.17,.34], [.19,.35], [.82,.34], [1.65,.16], [1.75,.24]];
  const elipse = (x, z, a, b) => Math.hypot(x / a, z / b);
  for (let j = 0; j < alto; j++) for (let i = 0; i < ancho; i++) {
    const x = ((i + .5) / ancho - .5) * cuarto.ancho, z = (.5 - (j + .5) / alto) * cuarto.fondo;
    const k = (j * ancho + i) * 3, d = z + cuarto.fondo / 2, umbral = x - puerta.x;
    if (Math.abs(umbral) < 1.2 && d < 3.6) {
      const n = mancha(x, z), veta = grano(x, z);
      const agua = suave(1.1, .76, elipse(umbral, d, .86, .66) + n * .64 + veta * .2);
      // Huellas incompletas, con puntera y talón. El agua se agota al entrar.
      const paso = Math.round((d - .38) / .54), pie = paso % 2 ? -1 : 1;
      const u = umbral - .135 * pie + .08 * d, v = d - .38 - paso * .54;
      const suela = Math.min(elipse(u - v * .18 * pie, v - .05, .077, .113), elipse(u, v + .103, .059, .048));
      mapa[k] = 255 * limitar(Math.max(agua * .81, suave(1.12,.71,suela + veta * .36) * (1 - d / 3.6)) * (1 + .41 * n));
    }
    const [u, v] = barra(x, z), [a, b] = mesa(x, z), [p, q] = dados(x, z);
    const mostrador = Math.abs(u) < 2.9 && Math.abs(v) < .6, mantel = Math.abs(a) < 2.61 && Math.abs(b) < .52;
    if (!mostrador && !mantel && Math.hypot(p, q) > .61) continue;
    const n = mancha(x, z), veta = grano(x, z);
    let roce, bebida = 0;
    if (mostrador) {
      roce = suave(.05,.54, v + .27 * n);
      for (const [cx, cz] of aros) bebida = Math.max(bebida, suave(.022, .006, Math.abs(Math.hypot(u - cx, v - cz) - .079) + veta * .012));
    } else if (mantel) {
      roce = suave(.26,.51, Math.abs(b) + .13 * n);
    } else {
      roce = suave(.27,.58, Math.hypot(p, q) + .13 * n);
      // La boca de la jarra caída apunta hacia los dados.
      const charco = Math.min(elipse(p - .015, q + .058, .215,.108), elipse(p - .13, q + .008, .093,.128),
        elipse(p + .15, q + .126, .094, .064), elipse(p + .025, q - .113, .025,.035));
      bebida = suave(1.04, .84, charco + n * .38 + veta * .13);
    }
    mapa[k + 1] = 255 * limitar(roce * (.74 + .38 * veta));
    mapa[k + 2] = 255 * limitar(bebida * (.96 + .26 * veta));
  }
  await sharp(mapa, { raw: { width: ancho, height: alto, channels: 3 } })
    .webp({ lossless: true }).toFile(join(salida, 'desgaste.webp'));
}

mkdirSync(salida, { recursive: true });
if (process.argv.includes('--materiales')) await exportar();
writeFileSync(join(salida, 'clima.bin'), pintar(geografia));
await desgaste();
await raices(join(salida, 'raices.webp'), campo);
console.log(`FastNoise Lite · clima.bin (${LADO} × ${LADO}, ${METROS} m), desgaste.webp y raices.webp`);
