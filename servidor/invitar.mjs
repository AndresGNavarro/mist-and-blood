// Invitaciones para entrar al juego. Uso:
//   npm run invitar Ana          crea el código de Ana, o le da uno nuevo y anula el anterior
//   npm run invitar:quitar Ana   le quita el acceso
//   npm run invitar              muestra a quién se invitó
//   npm run invitar:subir        vuelve a enviar las invitaciones a Cloudflare
//   npm run invitar:local Ana    crea el código sin enviarlo a Cloudflare: sirve para probar con `npx wrangler dev`.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { abrirCandado, guardarCandado } from './candado.mjs';
import { crearCodigo, huella } from './puerta.ts';

const opciones = process.argv.slice(2), tiene = (o) => opciones.includes(o), nombre = opciones.filter((o) => !o.startsWith('--')).join(' ').trim().normalize('NFC');
const salir = (texto) => { console.error(texto); process.exit(1); };
const rara = opciones.find((o) => o.startsWith('--') && !['--quitar', '--subir', '--local'].includes(o));
if (rara) salir(`No conozco la opción ${rara}.`);

const candado = abrirCandado() ?? { firma: randomBytes(32).toString('hex'), invitados: {} }, { invitados } = candado;
let codigo = '';
if (tiene('--quitar')) {
  if (!Object.hasOwn(invitados, nombre)) salir(nombre ? `«${nombre}» no está en la lista. Escríbelo igual que al invitar.` : 'Falta el nombre.');
  delete invitados[nombre];
} else if (nombre) {
  if (!/^[\p{L}\p{N}][\p{L}\p{N} -]{0,29}$/u.test(nombre)) salir('El nombre puede llevar letras, números, espacios y guiones, hasta 30.');
  codigo = crearCodigo(); invitados[nombre] = await huella(candado, codigo);
} else if (!tiene('--subir')) {
  const lista = Object.keys(invitados);
  console.log(lista.length ? `Invitados (${lista.length}):\n${lista.map((n) => `  ${n}`).join('\n')}` : 'Todavía no hay invitados.');
  process.exit();
}
guardarCandado(candado);

if (!tiene('--local')) {
  const { status } = spawnSync(process.execPath, ['--use-system-ca', 'node_modules/wrangler/bin/wrangler.js', 'secret', 'put', 'CANDADO'], { input: JSON.stringify(candado), stdio: ['pipe', 'inherit', 'inherit'] });
  if (status !== 0) salir(`\nEl cambio quedó en este equipo, pero NO llegó a Cloudflare${tiene('--quitar') ? `: «${nombre}» todavía puede entrar` : ''}. Corre «npm run entrar» y luego «npm run invitar:subir».${codigo ? `\nCódigo de ${nombre}, que servirá después de subirlo: ${codigo}` : ''}`);
}
if (codigo) console.log(`\nCódigo de ${nombre}: ${codigo}\nCópialo ahora: no se guarda y no se puede volver a ver. Si se pierde, repite el comando y tendrá uno nuevo.`);
else if (tiene('--quitar')) console.log(`\n«${nombre}» ya no puede entrar.`);
