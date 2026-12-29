import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { centro, clave } from '../src/reglas/hexagonos.ts';
import { geografia, datos, casillas, paseo } from '../src/mundo/terrenoBosque.ts';
import { pintar } from './clima.mjs';

const salida = new URL('../public/bosque/', import.meta.url);
const comprobar = process.argv.includes('--comprobar');
function generar(url, contenido) {
  if (!comprobar) {
    writeFileSync(url, contenido);
    return;
  }
  if (!readFileSync(url).equals(Buffer.from(contenido))) throw new Error(`Desactualizado: ${url.pathname}`);
}

// El plano usa los mismos centros y la misma ruta que Recorrer. El norte corresponde a −Z.
const X = (x) => +(328 + x * 10.5).toFixed(2),
  Y = (z) => +(458 + z * 10.5).toFixed(2);
const puntos = (pares) => pares.map(([x, z]) => `${X(x)},${Y(z)}`).join(' ');
const { inicio, destino, santuario, puente, carreta, roble } = datos;
const libres = casillas(datos.enemigos),
  celdas = [...libres.values()],
  pasos = paseo(inicio[0], destino, (c) => libres.has(clave(c)));
if (!pasos) throw new Error('No hay paso al santuario');
const sitio = ({ x, z }) => [x, z];
const hitos = [
  [centro(inicio[0]), 'Entrada sur', 'Deja sitio para los cuatro héroes.', -65, 77],
  [sitio(carreta), 'La carreta', 'La curva conduce al puente.', -52, 22],
  [sitio(puente), 'El río', 'El puente es el único cruce.', 90, 24],
  [sitio(roble), 'Roble partido', 'El símbolo anticipa el destino.', 17, -57],
  [centro(destino), 'Santuario', 'La niebla nace bajo el arco.', -120, 12],
];
const casilla = (c) => {
  const [x, z] = centro(c);
  return `<use href="#hex" x="${X(x)}" y="${Y(z)}"/>`;
};
const marca = (x, y, i) =>
  `<g transform="translate(${x} ${y})"><circle r="17" fill="#f4cd89" stroke="#181f22" stroke-width="2"/><text text-anchor="middle" y="6" font-size="17" font-weight="bold" fill="#17272b">${i + 1}</text></g>`;
function plano(vacio) {
  const hex = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    return `${(12.124 * Math.cos(a)).toFixed(2)},${(12.124 * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  const red = [];
  for (let y = -24; y <= 23; y++) for (let x = -15; x <= 14; x++) red.push(casilla({ x, y }));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="906" viewBox="0 0 1120 906">
<title>${vacio ? 'Plantilla de escenario' : 'Camino del bosque'} · Mist &amp; Blood</title>
<defs><clipPath id="marco"><rect x="28" y="26" width="600" height="840" rx="8"/></clipPath><polygon id="hex" points="${hex}"/></defs>
<rect width="1120" height="906" fill="#101f24"/>
<g font-family="Segoe UI,Arial,sans-serif" fill="#efe9d9">
<g clip-path="url(#marco)">
<rect width="630" height="880" fill="${vacio ? '#faf5e5' : '#183c37'}"/>
<g id="escala" fill="none" stroke="${vacio ? '#bdb6a3' : '#376355'}" stroke-width="0.56">${red.join('')}</g>
${
  vacio
    ? ''
    : `<g id="terreno">
${datos.claros.map((p) => `<ellipse cx="${X(p.x)}" cy="${Y(p.z)}" rx="${p.rx * 10.5}" ry="${p.rz * 10.5}" fill="#3e6547"/>`).join('')}
<circle cx="${X(santuario.x)}" cy="${Y(santuario.z)}" r="${santuario.radio * 10.5}" fill="#766f5a"/>
<polyline points="${puntos(datos.camino)}" stroke="#886744" stroke-width="44" fill="none" stroke-linejoin="round"/>
<polyline points="${puntos(datos.rio)}" stroke="#438f9d" stroke-width="76" fill="none" stroke-linejoin="round"/>
<polyline points="${puntos(datos.rio)}" stroke="#276779" stroke-width="49" fill="none" stroke-linejoin="round"/>
<rect x="${X(puente.x - puente.ancho / 2)}" y="${Y(puente.z - puente.largo / 2)}" width="${10.5 * puente.ancho}" height="${10.5 * puente.largo}" fill="#744532" stroke="#e1ad6d" stroke-width="4"/>
<rect x="${X(carreta.x) - 11}" y="${Y(carreta.z) - 17}" width="22" height="34" fill="#aa633e" stroke="#f1c79b" stroke-width="3" transform="rotate(24 ${X(carreta.x)} ${Y(carreta.z)})"/>
<circle cx="${X(roble.x)}" cy="${Y(roble.z)}" r="21" fill="#7a492e" stroke="#9bb474" stroke-width="7"/>
<path d="M${X(santuario.x) - 62} ${Y(santuario.z)} h40 m44 0 h40" stroke="#c1c2b5" stroke-width="19"/>
</g>
<g id="pasos" fill="#dceabc" fill-opacity=".23" stroke="#ecedc4" stroke-width=".9">${celdas.map(casilla).join('')}</g>
${datos.obstaculos.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.z)}" r="${p.radio * 9}" fill="#828e87" stroke="#263d35" stroke-width="2"/>`).join('')}
${datos.enemigos
  .map((c) => {
    const [x, z] = centro(c);
    return `<circle cx="${X(x)}" cy="${Y(z)}" r="8" stroke="#ffaf78" stroke-width="2.2" fill="#bd3633"/>`;
  })
  .join('')}
<polyline id="ruta" points="${puntos([inicio[0], ...pasos].map(centro))}" fill="none" stroke="#ffda7d" stroke-width="5" stroke-linejoin="round"/>
${hitos.map(([[x, z], , , dx, dy], i) => `<path d="M${X(x)} ${Y(z)}l${dx} ${dy}" stroke="#f4cd89" stroke-width="1.8"/>${marca(X(x) + dx, Y(z) + dy, i)}`).join('')}`
}
</g>
<g transform="translate(583 75)" text-anchor="middle" fill="${vacio ? '#263e37' : '#efdfb2'}"><text y="-12" font-size="17">N</text><path d="M0 -4L11 25 0 18 -11 25Z"/></g>
<text x="674" y="79" font-size="15" fill="#dcbc78" font-weight="bold" letter-spacing="3">MIST &amp; BLOOD  /  ESCENARIOS</text>
<text x="672" y="139" font-size="40" font-family="Georgia,serif">${vacio ? 'Plano de referencia' : datos.nombre}</text>
<text x="675" y="182" font-size="19" fill="#abcac1">${vacio ? 'Dibuja en una capa sobre los hexágonos.' : `${celdas.length} casillas transitables  ·  ${pasos.length} pasos hasta el altar`}</text>
<path stroke="#52716b" d="M675 214h391 M675 713h391"/>
${hitos
  .map(([, nombre, frase], i) => {
    const y = 273 + i * 93;
    return `${marca(692, y, i)}<text x="730" y="${y + 6}" font-size="24" font-family="Georgia,serif">${vacio ? ['Entrada y orientación', 'Lugares reconocibles', 'Cruces y obstáculos', 'Cámara y ambiente', 'Destino y salida'][i] : nombre}</text>
    ${vacio ? `<path d="M730 ${y + 42}h330" stroke="#65847b"/>` : `<text x="730" y="${y + 36}" font-size="17" fill="#b6d1c8">${frase}</text>`}`;
  })
  .join('')}
<text x="675" y="763" font-size="17">Cada hexágono mide 2 m de ancho.</text>
<path stroke="#f4cd89" stroke-width="3" d="M675 797v14m0 -7h105m0 -7v14"/>
<text x="799" y="810" font-size="17">10 m</text>
<text x="675" y="853" font-size="16" fill="#abcac1">${vacio ? 'Añade una imagen de luz y color si la tienes.' : 'Oro · ruta    /    Rojo · rivales    /    Gris · obstáculos'}</text>
</g></svg>\n`;
}

if (!comprobar) mkdirSync(salida, { recursive: true });
generar(new URL('clima.bin', salida), pintar(geografia, datos.semilla));
generar(new URL('./escenarios/bosque.svg', import.meta.url), plano(false));
generar(new URL('./escenarios/plantilla.svg', import.meta.url), plano(true));
console.log(`Bosque · ${celdas.length} casillas · ${pasos.length} pasos · clima y planos ${comprobar ? 'verificados' : 'generados'}`);
