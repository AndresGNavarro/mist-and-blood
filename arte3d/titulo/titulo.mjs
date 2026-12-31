// Campanario negro. La portada impresa usa el original y el juego una copia WebP.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ruta = (archivo) => fileURLToPath(new URL('../../' + archivo, import.meta.url));
const original = sharp(ruta('output/Logotipos/Belforte/3A-campanario-negro.png'));
await original.webp({ quality: 93, effort: 6, smartSubsample: true }).toFile(ruta('public/titulo.webp'));
