// Junta los textos del narrador y se los pasa a grabar.py, que usa el programa de voz instalado junto a la carpeta del juego.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { archivo } from '../src/reglas/narracion.ts';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url)), escena = (n) => JSON.parse(readFileSync(ruta(`../src/datos/escenas/${n}.json`), 'utf8'));
const python = ruta('../../lengua-arcana-voz/entorno/Scripts/python.exe'), { camino, narracion } = escena('encuentro');
if (!existsSync(python)) { console.error(`Falta el programa de voz en ${python}. En LEEME.md dice cómo instalarlo.`); process.exit(1); }
// Los diálogos llevan «quien» y se quedan en texto: solo habla el narrador.
const textos = [...escena('presentacion').momentos, ...escena('apertura').momentos.filter((m) => !m.quien), ...camino, ...Object.values(narracion).map((texto) => ({ texto }))].map(({ texto }) => ({ clave: archivo(texto), texto }));
process.exit(spawnSync(python, [ruta('grabar.py'), ...process.argv.slice(2)], { input: JSON.stringify(textos), stdio: ['pipe', 'inherit', 'inherit'] }).status ?? 1);
