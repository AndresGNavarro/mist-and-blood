// Plano de consulta. Importa las reglas reales sin cargar Three.js ni iniciar el juego.
// Desde la raíz, node arte3d/escenarios/plano.mjs [--comprobar]
import { readFileSync, writeFileSync } from 'node:fs';
import datos from '../../src/datos/escenarios/junquera.json' with { type: 'json' };
import { altura, muelles, NIVEL_AGUA } from '../../src/mundo/terreno.ts';
import { CERCA, FORMACION, JEFE } from '../../src/reglas/encuentro.ts';
import { libre, MODELADAS } from '../../src/reglas/escenario.ts';
import { camino, centro, clave, distancia } from '../../src/reglas/hexagonos.ts';

const { inicio, salida, plaza, puente, piezas, limites } = datos;
const archivo = new URL('./junquera.svg', import.meta.url);
const escala = 8, X = x => +(448 + x * escala).toFixed(2), Z = z => +(540 + z * escala).toFixed(2);
const xy = ([x, z]) => X(x) + ' ' + Z(z);
const lineas = [];
const dibujar = s => lineas.push(s);
const texto = (x, y, clase, t) => dibujar(`<text x="${x}" y="${y}" class="${clase}">${t}</text>`);
const color = { entrada: '#ffd085', muelle: '#72eff6', encuentro: '#dfbaff' };
const tierra = '#243936', agua = '#133047';
const trazo = puntos => 'M' + puntos.map(xy).join('L');
const recorrido = (origen, destino) => {
  const pasos = camino(origen, destino, libre);
  if (!pasos) throw Error('Revisar el acceso desde ' + clave(origen));
  return [origen, ...pasos];
};
const sur = recorrido(inicio, FORMACION[0]), este = recorrido(salida[0], FORMACION[0]);
const umbral = este.findIndex(c => distancia(c, JEFE) <= CERCA);
if (umbral < 0) throw Error('La ruta del muelle no activa el encuentro');
const taberna = piezas.find(p => p.tipo === 'taberna');
const metros = p => [p.x, p.z];
const libres = [];
// Mismos límites de enumeración que en el constructor de Pueblo.
for (let y = -30; y <= 16; y++) for (let x = -24; x <= 16; x++) {
  if (libre({ x, y })) libres.push(centro({ x, y }));
}

dibujar(`<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="852" viewBox="0 0 1240 852" role="img" aria-labelledby="titulo detalle">
<title id="titulo">La Junquera · Plano de referencia</title>
<desc id="detalle">Con el norte arriba, el grupo parte del sur y cruza el puente hacia la plazoleta. Al salir de la taberna, parte del muelle al este. Los puntos claros indican centros de casillas libres.</desc>
<style>
  text{font-family:'Segoe UI','DejaVu Sans',sans-serif;fill:#edeadf;font-size:16px}
  .titulo{font-family:Georgia,'DejaVu Serif',serif;font-size:39px;fill:#ffedc8}
  .seccion{font-size:13px;letter-spacing:2px;fill:#dfbd85;font-weight:bold}
  .nombre{font-weight:bold;font-size:18px}
  .texto{font-size:15px;fill:#bdcfd3}
  .rotulo{font-weight:bold;font-size:14px;text-anchor:middle;paint-order:stroke;stroke:#102024;stroke-width:4px;stroke-linejoin:round}
  .pin{font-size:15px;font-weight:bold;fill:#0e1b21;text-anchor:middle}
  .cifra{fill:#b6ced0;font-size:14px;text-anchor:end}
</style>
<defs><clipPath id="marco"><rect x="32" y="108" width="736" height="672" rx="6"/></clipPath></defs>
<rect width="1240" height="852" fill="#0c171d"/>
<path d="M32 89H1208 M32 799H1208" stroke="#405254"/>`);
texto(32, 32, 'seccion', 'MIST &amp; BLOOD    /    ARTE DE ESCENARIOS');
texto(30, 73, 'titulo', 'La Junquera');
texto(1208, 66, 'cifra', `${datos.caminos.length} caminos    ·    ${piezas.length} piezas    ·    ${libres.length} casillas libres`);
dibujar(`<g clip-path="url(#marco)"><rect x="32" y="108" width="736" height="672" fill="${tierra}"/>`);

// Agua donde el relieve cae por debajo de su cota. Muestreo de 25 cm, una fila por trazo.
const filas = [];
for (let v = 109; v < 780; v += 2) {
  let desde;
  for (let u = 33; u <= 769; u += 2) {
    const sumergido = u < 768 && altura((u - 448) / escala, (v - 540) / escala) < NIVEL_AGUA;
    if (sumergido && desde === undefined) desde = u - 1;
    if (!sumergido && desde !== undefined) { filas.push(`M${desde} ${v}H${u - 1}`); desde = undefined; }
  }
}
dibujar(`<path d="${filas.join('')}" stroke="${agua}" stroke-width="2.05" fill="none"/>`);
for (const a of datos.arroyo) dibujar(`<path d="${trazo(a)}" fill="none" stroke="#31657b" stroke-width="1.6"/>`);
for (const l of datos.caminos) dibujar(`<path d="${trazo(l)}" fill="none" stroke="#977c55" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>`);
dibujar(`<ellipse cx="${X(plaza.x)}" cy="${Z(plaza.z)}" rx="${plaza.ancho * 4}" ry="${plaza.fondo * 4}" fill="#826f55"/>`);
function pieza({ x, z, largo, ancho, giro = 0 }, relleno, borde) {
  const a = +(largo * escala / 2).toFixed(2), b = +(ancho * escala / 2).toFixed(2);
  dibujar(`<g transform="translate(${xy([x,z])}) rotate(${-giro})" stroke="${borde}" stroke-width="1.3"><rect x="${-a}" y="${-b}" width="${2*a}" height="${2*b}" rx="2" fill="${relleno}"/><path d="M${-a} 0H${a}"/></g>`);
}
for (const p of piezas) {
  if (MODELADAS.includes(p.tipo) && p.largo) pieza(p, '#765547', '#d9ad83');
  if (p.tipo === 'huerto' || p.tipo === 'puesto') pieza({ largo: 3, ancho: 2, ...p }, '#776d43', '#bdad74');
  if (p.tipo === 'arbol' || p.tipo === 'sauce') {
    dibujar(`<circle cx="${X(p.x)}" cy="${Z(p.z)}" r="${(10 * (p.escala ?? 1)).toFixed(2)}" fill="#2e594d" stroke="#75a88a" stroke-width="1.6"/>`);
  }
}
for (const m of muelles) pieza(m, '#997950', '#dcb77b');
pieza({ ...puente, giro: 90 }, '#b49369', '#fedfa3');
dibujar(`<rect x="${X(limites.x[0])}" y="${Z(limites.z[0])}" width="${escala*(limites.x[1]-limites.x[0])}" height="${escala*(limites.z[1]-limites.z[0])}" fill="none" stroke="#b3c6bc" stroke-dasharray="6 6"/>
<path d="${libres.map(p => 'M'+xy(p)+'h.01').join('')}" stroke-linecap="round" stroke-width="2.5" stroke="#d2e8dd" opacity=".58"/>`);
for (const [pasos, tinta] of [[sur,color.entrada], [este.slice(0,umbral+1),color.muelle]]) {
  const d = trazo(pasos.map(centro));
  dibujar(`<path d="${d}" fill="none" stroke="#102024" stroke-width="9" stroke-linejoin="round"/>
<path d="${d}" fill="none" stroke="${tinta}" stroke-width="4.5" stroke-linejoin="round"/>`);
}
for (const [x,z,n] of [[-29,-33,'Cordelería'],[-3.5,-41,'Huertas'],[28,-36,'Palafitos'],[-12,3.7,'Molino'],[15,-12.5,'Capilla'],[-28,9,'Arroyo'],[31,17,'Lago']]) texto(X(x),Z(z),'rotulo',n);
function marca(x, y, n, tinta) {
  dibujar(`<circle cx="${x}" cy="${y}" r="14" fill="${tinta}" stroke="#0c171d" stroke-width="2"/>`);
  texto(x,y+5,'pin',n);
}
const hitos = [
  [centro(inicio), color.entrada, 'Entrada sur', `Inicio en la casilla (${clave(inicio)}).`],
  [metros(puente), color.entrada, 'Puente del molino', 'Paso sobre el arroyo y origen de la niebla.'],
  [metros(taberna), color.muelle, 'La Barcaza', 'La pasarela conecta la puerta con el muelle.'],
  [centro(salida[0]), color.muelle, 'Salida del grupo', `El primer héroe parte de (${clave(salida[0])}).`],
  [centro(este[umbral]), color.encuentro, 'Umbral del encuentro', `En esta ruta se alcanza en (${clave(este[umbral])}).`],
  [metros(plaza), color.encuentro, 'La plazoleta', 'Reservar espacio para las dos formaciones.'],
];
hitos.forEach(([p,c],i)=>marca(X(p[0]),Z(p[1]),i+1,c));
dibujar(`<path d="M60 164l8 -24 8 24 -8 -5z" fill="#ffedc8"/>
<path d="M55 741v8h80v-8" fill="none" stroke="#ffedc8" stroke-width="2"/>`);
texto(68,134,'rotulo','N');
texto(95,737,'rotulo','10 m');
dibujar('</g>');
texto(801,125,'seccion','PUNTOS DE CONTROL');
hitos.forEach(([,c,t,s],i)=>{
  const y = 165 + 72*i;
  marca(817,y,i+1,c);
  texto(847,y+5,'nombre',t);
  texto(847,y+29,'texto',s);
});
dibujar('<path d="M801 580H1208" stroke="#405254"/>');
texto(801,615,'seccion','LECTURA DEL PLANO');
const leyenda = [
  [color.entrada, 'Del sur a la formación del primer héroe'],
  [color.muelle, 'Del muelle al umbral del encuentro'],
  ['#b3c6bc', 'Límites de juego en metros'],
  ['#d2e8dd', 'Centro de una casilla libre'],
];
leyenda.forEach(([c,t],i)=>{
  const y = 652 + 36*i;
  dibujar(`<path d="M803 ${y}h35" stroke="${c}" stroke-width="${i===2?1.5:4}" stroke-linecap="round" stroke-dasharray="${['none','none','6 6','.1 10'][i]}"/>`);
  texto(855,y+5,'texto',t);
});
texto(32,830,'texto','Esquema de navegación. Se omiten objetos menores. Las rutas de ejemplo se calculan con las reglas del juego.');
texto(1208,830,'cifra','Norte arriba   ·   +X este   ·   +Z sur');
dibujar('</svg>');
const plano = lineas.join('\n')+'\n';
if (process.argv.includes('--comprobar')) {
  if (readFileSync(archivo, 'utf8').replaceAll('\r\n', '\n') !== plano) throw Error('Regenera junquera.svg con node arte3d/escenarios/plano.mjs');
  console.log('Plano al día.');
} else {
  writeFileSync(archivo, plano);
  console.log('Plano de La Junquera guardado junto a esta guía.');
}
