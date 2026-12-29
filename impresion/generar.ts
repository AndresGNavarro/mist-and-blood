// Arma el PDF para la prueba en papel a partir de los mismos datos que usa el juego.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import cartas from '../src/datos/cartas.json' with { type: 'json' };
import enemigos from '../src/datos/enemigos.json' with { type: 'json' };
import heroes from '../src/datos/heroes.json' with { type: 'json' };
import misiones from '../src/datos/misiones.json' with { type: 'json' };
import palabras from '../src/datos/palabras.json' with { type: 'json' };
import reglas from '../src/datos/reglas.json' with { type: 'json' };
import { fuerza, type Raiz } from '../src/reglas/combate.ts';
import { basica, conjura, mejora, type Accion } from '../src/reglas/acciones.ts';
import { describe, type AccionEnemiga } from '../src/reglas/enemigos.ts';
import { enemigoEnNivel, puestosDe } from '../src/reglas/misiones.ts';
import { simbolo, type Marca } from '../src/simbolo.ts';

const url = (ruta: string) => pathToFileURL(resolve(ruta)).href;
const palabra = (id: string) => palabras[id as keyof typeof palabras];
const HEROES = {
  baluarte: { nombre: 'Baluarte', color: '#6d2030', encuadre: '1%', papel: 'Protege al equipo. Aguanta golpes y recita escudos.' },
  cronista: { nombre: 'Cronista', color: '#33386b', encuadre: '2%', papel: 'Ataca a distancia y combina elementos.' },
};

/** La letra de los títulos dibuja el 1 como una I; las cifras van en la otra. */
const cifras = (t: string) => t.replace(/\d+/g, '<b class="num">$&</b>');

/** Mejora opcional de una carta, con el color de la ficha que se gasta. */
const gasto = (a: Accion) => a.gasta ? `<p class="gasto"><b class="${a.gasta.elemento}">Gasta ${a.gasta.elemento}</b> ${mejora(a)}</p>` : '';

const arcos = (encendidos: number, clase = '') => `<svg class="arcos ${clase}" viewBox="0 0 40 22">${[6, 12, 18].map((r, i) => `<path d="M${20 - r} 21a${r} ${r} 0 0 1 ${2 * r} 0" class="${i < encendidos ? 'si' : 'no'}"/>`).join('')}</svg>`;

function superior(a: Accion): string {
  if (a.tipo === 'hechizo') {
    const { raiz, forma } = a as { raiz: string; forma: 'tir' | 'oma' | 'vanu' };
    // El fuego ya va sumado en los números; las demás raíces dan su bono aparte.
    const { bono, alEscudar } = reglas.elementos[raiz as Raiz], aparte = forma === 'oma' ? alEscudar : bono;
    const [, normal, potente] = Object.values(reglas.voz), extra = aparte === (forma === 'oma' ? 'escudo' : 'daño') ? '' : `<p class="d20"><b>Bono de voz:</b> +${normal} o +${potente} ${a.represalia ? 'a ese daño' : `de ${aparte}`}.</p>`;
    return `<p class="conjuro">${palabra(raiz).texto} ${palabra(forma).texto}</p><p class="lee">Se lee «${palabra(raiz).lectura} ${palabra(forma).lectura}»</p>
      <div class="niveles">${(['debil', 'normal', 'potente'] as const).map((n, i) => `<span>${arcos(i + 1)}<b>${fuerza(raiz as Raiz, forma, n)}</b></span>`).join('')}</div>
      <p>${conjura(a)}.</p>${extra}`;
  }
  const [titulo, detalle] = basica(a);
  return `<p class="grande">${cifras(titulo)}</p><p>${detalle}</p>${gasto(a)}`;
}

const pista = (n: number, clase = '') => `<div class="pista ${clase}">${Array.from({ length: n }, (_, i) => `<i>${n - i}</i>`).join('')}</div>`;
function hojaDeCartas(id: keyof typeof HEROES): string {
  const h = HEROES[id];
  const fondo = `background-image:url('${url(`public/arte/${id}.webp`)}');background-position:100% ${h.encuadre}`;
  const guarda = Math.max(0, ...cartas[id].map((c) => (c.superior as Accion).devuelve ?? 0));
  return `<section class="hoja cartas" style="--color:${h.color}">
    ${cartas[id].map((c) => { const [t, d] = basica(c.inferior); return `<article class="carta"><header style="${fondo}"><b class="ini">${c.iniciativa}</b><h3>${c.nombre}</h3></header>
      <div class="sup">${superior(c.superior)}<span class="basica">o Golpear ${reglas.basicas.golpear}</span></div><div class="inf"><span class="basica">o Mover ${reglas.basicas.mover}</span><span class="sello">${simbolo(id)}</span><p class="grande">${cifras(t)}</p>${d ? `<p>${d}</p>` : ''}${gasto(c.inferior)}</div></article>`; }).join('')}
    <article class="carta ficha${guarda ? ' guarda' : ''}"><header class="alto" style="${fondo}">${simbolo(id)}<h3>${h.nombre}</h3></header><p>${h.papel}</p><p><b>Vida</b></p>${pista(heroes[id].vida)}<p><b>Escudo</b></p>${pista(5, 'escudo')}${guarda ? `<p><b>Absorbido</b></p>${pista(guarda, 'escudo')}` : ''}</article>
  </section>`;
}

// Mapa: hexágonos de 22 mm de lado a lado, con la punta hacia arriba.
const W = 22, R = W / Math.sqrt(3), centro = (x: number, y: number) => [W / 2 + x * W + (y % 2 ? W / 2 : 0) + 0.5, R + y * 1.5 * R + 0.5];
const hex = (cx: number, cy: number, r: number) => Array.from({ length: 6 }, (_, i) => `${(cx + r * Math.sin((i * Math.PI) / 3)).toFixed(2)},${(cy - r * Math.cos((i * Math.PI) / 3)).toFixed(2)}`).join(' ');
function mapa(): string {
  const marcas = new Map<string, string[]>();
  const marcar = (x: number, y: number, texto: string) => marcas.set(`${x},${y}`, [...(marcas.get(`${x},${y}`) ?? []), texto]);
  puestosDe('altar', 2).forEach(({ tipo, x, y }, i) => marcar(x, y, tipo === 'guardian' ? 'Guardián' : `Eco ${i}`)); marcar(8, 3, 'Eco 3*');
  puestosDe('bandidos', 2).forEach(({ tipo, x, y }, i) => marcar(x, y, tipo === 'jefe' ? 'Jefe' : `Bandido ${i}`));
  const casillas = misiones.mapa.flatMap((fila, y) => [...fila].map((l, x) => {
    const [cx, cy] = centro(x, y), marca = marcas.get(`${x},${y}`);
    let s = `<polygon points="${hex(cx, cy, R)}" class="${l === '#' ? 'muro' : l === 'H' ? 'inicio' : l === 'A' ? 'altar' : 'suelo'}"/>`;
    if (l === '#') s += `<path class="lapida" d="M${cx - 4} ${cy + 6}v-8a4 4 0 0 1 8 0v8z"/>`;
    if (l === 'H') s += `<text x="${cx}" y="${cy + 1}">Inicio</text>`;
    if (l === 'T') s += `<path class="tumba" d="M${cx - 6} ${cy + 3}l3-7h6l3 7z"/><text x="${cx}" y="${cy + 8}">Tumba</text>`;
    if (l === 'A') s += `<g transform="translate(${cx - 8} ${cy - 7}) scale(.4)" class="arcos">${[6, 12, 18].map((r) => `<path d="M${20 - r} 21a${r} ${r} 0 0 1 ${2 * r} 0" class="si"/>`).join('')}</g><text x="${cx}" y="${cy + 6}">Altar</text>`;
    marca?.forEach((m, i) => { s += `<text class="marca" x="${cx}" y="${cy + 1 + (i - (marca.length - 1) / 2) * 4.2}">${m}</text>`; });
    return s;
  })).join('');
  const ancho = 11.5 * W + 1, alto = (8 * 1.5 + 2) * R + 1;
  return `<section class="hoja mapa"><svg style="width:${ancho}mm;height:${alto.toFixed(1)}mm" viewBox="0 0 ${ancho} ${alto.toFixed(1)}">${casillas}</svg>
    <p><b>Lápida:</b> bloquea el paso y la vista. <b>Tumba:</b> se puede pisar; de ahí salen los enemigos nuevos. <b>*</b> Solo en la partida 2.</p></section>`;
}

const accion = (a: AccionEnemiga) => describe(a).map((x) => `<p>${x}</p>`).join('');
const ficha = (clase: string, texto: string, n = 1) => `<span class="disco ${clase}">${clase in HEROES ? simbolo(clase as Marca) : ''}${texto}</span>`.repeat(n);
const elemento = (clase: string, texto: string, n: number) => `<span class="elem ${clase}"><i>▲</i>${texto}</span>`.repeat(n);
const enemigosYFichas = `<section class="hoja enemigos">
  <div class="mazo">${[enemigos.eco, enemigos.guardian].flatMap((e) => e.acciones.map((a) => `<article class="accion ${e.nombre === 'Eco' ? 'eco' : 'guardian'}"><header><b class="ini">${a.iniciativa}</b><h3>${e.nombre}: ${a.nombre}</h3></header>${accion(a)}</article>`)).join('')}
    </div>
  <h2>Fichas para recortar</h2>
  <div class="fichas">${ficha('baluarte', 'Baluarte')}${ficha('cronista', 'Cronista')}${ficha('guardian', 'Guardián')}${[1, 2, 3, 4].map((n) => ficha('eco', `Eco ${n}`)).join('')}</div>
  <div class="fichas">${elemento('fuego', 'Fuego', 7)}${elemento('agua', 'Agua', 5)}${elemento('vapor', 'Vapor', 4)}</div>
  <h2>Vida de los enemigos</h2>
  <p>Marquen la vida actual con un marcador. Al salir un Eco nuevo, usen un número libre y vuelvan a ponerlo en ${enemigos.eco.vida}. El Guardián élite empieza cada ronda con Escudo ${enemigoEnNivel('guardian', 1, 'elite', 2).escudo}, y se mueve y golpea 1 más de lo que dice su acción.</p>
  <div class="vidas">${[1, 2, 3, 4].map((n) => `<b>Eco ${n}</b>${pista(enemigos.eco.vida)}`).join('')}<b>Guardián élite</b>${pista(enemigos.guardian.vidaElite)}</div>
</section>`;

const { bandido, jefe } = enemigos, dosHeroes = 2;
const hojaDeBandidos = `<section class="hoja enemigos bandidos">
  <h1>Los bandidos</h1>
  <div class="mazo">${[bandido, jefe].flatMap((e) => (e.acciones as AccionEnemiga[]).map((a) => `<article class="accion ${e === jefe ? 'jefe' : 'bandido'}"><header><b class="ini">${a.iniciativa}</b><h3>${e.nombre}: ${a.nombre}</h3></header>${accion(a)}</article>`)).join('')}</div>
  <div class="aparte"><div>
    <h2>Reglas de esta partida</h2>
    <p><b>Inmovilizado.</b> No te mueves hasta el final de tu siguiente turno, pero puedes atacar y recitar. La soga del jefe se suelta si un aliado está junto a ti cuando empieza tu turno.</p>
    <p><b>Atraer y empujar.</b> Atraer acerca al héroe a quien lo golpeó; empujar lo aleja. Solo a casillas libres. Si anulas el golpe, no te mueve ni te inmoviliza.</p>
    <p><b>Llamar a la banda.</b> El bandido nuevo sale en la tumba más cercana a un héroe y actúa desde la ronda siguiente. Nunca hay más de ${puestosDe('bandidos', 2).length - 1}. Un hechizo débil no calla al jefe.</p>
  </div><div>
    <h2>Fichas y vida</h2>
    <div class="fichas">${ficha('jefe', 'Jefe')}${[1, 2, 3].map((n) => ficha('bandido', `Bandido ${n}`)).join('')}</div>
    <div class="vidas">${[1, 2, 3].map((n) => `<b>Bandido ${n}</b>${pista(bandido.vida)}`).join('')}</div>
    <div class="vidas larga"><b>Jefe</b>${pista(jefe.vidaPorHeroe * dosHeroes)}</div>
  </div></div>
</section>`;

const reglasHtml = `<section class="hoja texto">
  <h1>Mist &amp; Blood: prueba en papel</h1>
  <p class="intro">Dos héroes, un mapa y una lengua que hay que pronunciar bien. Juegan dos personas, una por héroe, o una sola con ambos. Hacen falta un d20, tijeras, lápiz, una regla y diez marcadores pequeños, como monedas o frijoles, para la vida y los escudos.</p>
  <div class="columnas">
    <h2>Preparar</h2>
    <p>Recorten las cartas y las fichas. Pongan al Baluarte y al Cronista en casillas de inicio y a los enemigos de la partida en las casillas con su nombre. Cada jugador toma sus 8 cartas. Barajen por separado las acciones de cada tipo de enemigo.</p>
    <h2>Partidas</h2>
    <p><b>Partida 1, los bandidos.</b> El jefe y tres bandidos. Ganan en cuanto cae el jefe, porque los demás huyen. Sus reglas están en la hoja de los bandidos.</p>
    <p><b>Partida 2, los Ecos.</b> Tres Ecos, sin Guardián. Ganan al vencerlos.</p>
    <p><b>Partidas 3 a 5, el altar.</b> Un Guardián élite, con ${enemigos.guardian.vidaElite} de vida, y los Ecos 1 y 2. Ganan si, al final de una ronda, el Guardián está vencido y todos los héroes en pie están en el altar o junto a él.</p>
    <p>En las partidas del altar, al final de cada ronda sale un Eco nuevo en la tumba más cercana a un héroe. No sale si ya hay ${misiones.altar.refuerzos.tope} Ecos o si esa tumba está ocupada. Actúa desde la ronda siguiente.</p>
    <p>Pierden si no queda ningún héroe en pie.</p>
    <h2>Cada ronda</h2>
    <ol>
      <li><b>Elijan 2 cartas</b> cada quien, en secreto. La de arriba marca su iniciativa. Muéstrenlas a la vez.</li>
      <li><b>Volteen una acción</b> por cada tipo de enemigo en el mapa.</li>
      <li><b>Actúen de menor a mayor iniciativa.</b></li>
      <li><b>En tu turno</b> usa la mitad superior de una carta y la inferior de la otra, en el orden que quieras.</li>
      <li><b>Al final</b> revisen si ganaron, retiren elementos, descansen si toca y agreguen el Eco nuevo.</li>
    </ol>
    <h2>Acciones básicas</h2>
    <p>Cualquier mitad superior sirve como <b>Golpear ${reglas.basicas.golpear}</b> a un enemigo adyacente, y cualquier mitad inferior, como <b>Mover ${reglas.basicas.mover}</b>. Se usan en lugar de lo que dice la carta. Si la carta pedía olvidarla, así no la olvidas.</p>
    <h2>Recitar</h2>
    <p>Di el hechizo en voz alta. La otra persona te califica:</p>
    <table><tr><td>${arcos(1)}</td><td><b>Débil</b></td><td>Dos sílabas mal o más</td></tr><tr><td>${arcos(2)}</td><td><b>Normal</b></td><td>Leyendo la carta, o una sílaba mal</td></tr><tr><td>${arcos(3)}</td><td><b>Potente</b></td><td>De memoria y sin errores</td></tr></table>
    <p>Si juegas a solas, tira el d20 por la voz: 1 a 5 débil, 6 a 15 normal, 16 a 20 potente.</p>
    <p>La voz fija los puntos del hechizo y el <b>bono de voz</b> que dice la carta: +${reglas.voz.normal} si sale normal y +${reglas.voz.potente} si sale potente. Recitar mal no cancela tu turno.</p>
    <h2>El d20</h2>
    <p>Todo ataque lo tira, de héroes y enemigos, una vez por objetivo: <b>1</b> falla, <b>2 a 10</b> da +0, <b>11 a 17</b> da +1, <b>18 o 19</b> da +2 y <b>20</b> duplica el ataque. Escudos y curaciones no tiran.</p>
    <p>Atacar a distancia a un enemigo adyacente se hace con <b>desventaja</b>: dos d20 y vale el peor. Con <b>ventaja</b> vale el mejor.</p>
    <h2>Mover y protegerse</h2>
    <p>No se cruzan enemigos ni lápidas. Se puede pasar por un aliado, pero no quedarse en su casilla.</p>
    <p>El escudo absorbe daño y dura hasta el siguiente turno de quien lo tiene. Si recibes otro, conservas el mayor.</p>
    <h2>Ver</h2>
    <p>Para atacar a distancia hay que ver al objetivo. Pon una regla de una esquina de tu casilla a una esquina de la suya: basta con que una línea no toque lápidas ni vapor. Las figuras no estorban, y para dar un escudo no hace falta ver.</p>
    <h2>Descansar y olvidar</h2>
    <p>Al final de la ronda puedes descansar si tienes 2 cartas usadas o más. Con menos de 2 en la mano, es obligatorio. Elige cómo:</p>
    <p><b>Descanso corto.</b> Baraja tus cartas usadas, olvida una al azar y recupera las demás. Una vez por descanso, puedes pagar ${reglas.descansoCorto.cambiar} de vida para conservar esa y olvidar otra al azar.</p>
    <p><b>Descanso largo.</b> La ronda siguiente no juegas cartas y tu iniciativa es ${reglas.descansoLargo.iniciativa}. En tu turno, elige una carta usada para olvidar, recupera las demás y cúrate ${reglas.descansoLargo.cura}.</p>
    <p>Una carta olvidada no vuelve hasta que termine la partida. Si después de descansar no juntas 2 cartas, te retiras del mapa.</p>
    <p>Si una carta dice que la olvides, hazlo en cuanto la uses.</p>
    <h2>Resistir un golpe</h2>
    <p>Cuando un golpe vaya a quitarte vida, puedes anularlo por completo. Para eso, olvida <b>${reglas.anular.mano} carta de tu mano</b> o <b>${reglas.anular.usadas} usadas</b>. Decide después de restar tu escudo.</p>
    <p>Las 2 cartas que elegiste para la ronda no cuentan hasta que pase tu turno.</p>
    <h2>Caer</h2>
    <p>Con 0 de vida quedas fuera. Solo te levanta una carta que lo diga, como <i>Última campanada</i>, y una sola vez por partida.</p>
  </div>
</section>
<section class="hoja texto">
  <h1>Elementos y cartas</h1>
  <div class="columnas segunda">
    <h2>Elementos</h2>
    <p>${palabra('zarka').texto} deja fuego y ${palabra('nelua').texto} deja agua; ${palabra('palem').texto} no deja nada. Caen en la casilla del enemigo (<i>${palabra('tir').texto}</i>), en la de quien recibe el escudo (<i>${palabra('oma').texto}</i>) o en la tuya (<i>${palabra('vanu').texto}</i>).</p>
    <p>Si caen fuego y agua en la misma casilla, cámbienlos por <b>vapor</b>. Desde, hacia o a través del vapor solo se ve la casilla de al lado: sirve para esconderse del Guardián. Las demás combinaciones están en el manual.</p>
    <p>Pongan cada elemento con la flecha hacia arriba. Al final de la ronda, retiren los que estén de cabeza y luego volteen los demás.</p>
    <h2>Gastar un elemento</h2>
    <p>Algunas cartas mejoran si gastas un elemento. Retíralo de una casilla a ${reglas.gastar.alcance} o menos de ti. El vapor sirve como fuego o como agua. No puedes gastar uno que dejaste en ese mismo turno.</p>
    <p><b>Herido.</b> Pon la ficha gastada sobre el enemigo; ahí ya no se voltea ni se retira. Pierde ${reglas.herida} de vida al empezar cada turno suyo, aunque tenga escudo. No se acumula.</p>
    <p><b>Aturdido.</b> No hace nada hasta el final de su siguiente turno.</p>
    <h2>Enemigos</h2>
    <p>Cada enemigo va por el héroe que tenga a menos pasos; si hay empate, por el de menor iniciativa en esa ronda. Se mueve solo lo necesario para atacar. Si no lo alcanza o no lo ve, se acerca todo lo que pueda. Pueden pasar entre ellos, pero no por la casilla de un héroe. Los que son del mismo tipo actúan en orden de número.</p>
    <h2>Cartas del Baluarte</h2>
    <p><b>Persistente.</b> Deja la carta frente a ti; no la recuperas al descansar. Termina si cambias de casilla o, si quieres, al descansar. Entonces pasa a las usadas.</p>
    <p><b>Reacción.</b> Se usa fuera de tu turno, si hay una casilla libre junto al aliado o ya estás a su lado. Tu escudo te protege de ese golpe.</p>
    <p><b>Empujar y atraer.</b> Empujar aleja de ti en cada paso; atraer acerca. Solo a casillas libres.</p>
    <p><b>Golpe devuelto.</b> Suma en la pista «Absorbido» lo que pare tu escudo. Vuelve a cero al terminar tu turno.</p>
  </div>
</section>`;

const preguntas = ['Fecha', 'Minutos', '¿Ganaron? ¿Cuántas rondas?', 'Débiles, normales y potentes', '¿Gastaron elementos? ¿Sirvió el vapor?', 'Golpes resistidos y descansos cortos y largos', 'Turno más aburrido', 'Regla que causó dudas', 'Carta que nadie quiso usar'];
const notas = `<section class="hoja notas"><h1>Notas de las cinco partidas</h1><p>Anoten al terminar cada una, mientras está fresco. Lo más útil son las dudas y los momentos aburridos.</p>
  <table><tr><th></th>${[1, 2, 3, 4, 5].map((n) => `<th>${n}. ${['Los bandidos', 'Los Ecos'][n - 1] ?? 'El altar'}</th>`).join('')}</tr>${preguntas.map((p) => `<tr><th>${p}</th>${'<td></td>'.repeat(5)}</tr>`).join('')}</table></section>`;

const fuente = (paquete: string, archivo: string) => url(`node_modules/@fontsource/${paquete}/files/${archivo}`);
const css = `
@font-face { font-family: Fell; src: url('${fuente('im-fell-double-pica', 'im-fell-double-pica-latin-400-normal.woff2')}'); }
@font-face { font-family: Alegreya; font-weight: 400; src: url('${fuente('alegreya-sans', 'alegreya-sans-latin-400-normal.woff2')}'); }
@font-face { font-family: Alegreya; font-weight: 700; src: url('${fuente('alegreya-sans', 'alegreya-sans-latin-700-normal.woff2')}'); }
@page { size: 215.9mm 279.4mm; margin: 0; } @page mapa { size: 279.4mm 215.9mm; margin: 0; }
* { box-sizing: border-box; margin: 0; print-color-adjust: exact; }
body { font: 9.6pt/1.32 Alegreya; font-variant-numeric: lining-nums; color: #15181c; }
h1, h2, h3, .grande, .conjuro { font-family: Fell; font-weight: 400; line-height: 1.1; }
.hoja { width: 215.9mm; height: 279.4mm; break-after: page; overflow: hidden; } .hoja:last-child { break-after: auto; }
.arcos path { fill: none; stroke-width: 2.6; } .arcos .si { stroke: #c98a16; } .arcos .no { stroke: #ccd0d4; stroke-width: 1.4; }
.cartas { display: grid; grid-template: repeat(3, 87.5mm) / repeat(3, 63mm); place-content: center; }
.carta { display: flex; flex-direction: column; border: .25mm solid #9aa1a8; overflow: hidden; }
.carta header { display: flex; align-items: center; gap: 2mm; height: 14mm; padding: 0 2.5mm; background: var(--color) no-repeat; background-size: 62%; color: #fff; position: relative; }
.carta header::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, var(--color) 44%, transparent 86%); }
.carta header > * { position: relative; } .carta h3 { font-size: 14pt; text-shadow: 0 0 2mm #000; }
.ini { display: grid; place-items: center; flex: none; width: 9mm; height: 9mm; border-radius: 50%; background: #fff; color: #15181c; font-size: 13pt; }
.sup, .inf { padding: 2.2mm 3mm; text-align: center; } .sup { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 1mm; } .inf { position: relative; min-height: 18mm; display: flex; flex-direction: column; justify-content: center; border-top: .5mm solid var(--color); background: #f1f2f3; }
.basica { position: absolute; left: 3mm; color: #4c545c; font-size: 8pt; line-height: 1; } .sup .basica { bottom: 1.2mm; } .inf .basica { top: 1.2mm; }
.gasto { font-size: 9pt; } .gasto b { margin-right: .8mm; padding: 0 1.2mm; border-width: .25mm; border-style: solid; border-radius: 1mm; }
.sello { position: absolute; inset: -4.1mm auto auto calc(50% - 4.1mm); display: grid; place-items: center; width: 8.2mm; height: 8.2mm; border-radius: 50%; background: var(--color); color: #fff; } .sello svg { width: 4.9mm; } .inf .grande { margin-top: 2.6mm; }
.grande { font-size: 17pt; } .num { font: 700 1em Alegreya; font-variant-numeric: lining-nums; } .carta p { text-wrap: balance; } .conjuro { font-size: 15pt; white-space: nowrap; color: #8a5a06; } .lee { color: #4c545c; font-size: 9pt; }
.niveles { display: flex; justify-content: center; gap: 4mm; } .niveles span { display: grid; justify-items: center; } .niveles svg { width: 11mm; } .niveles b { font-size: 14pt; line-height: 1.1; } .d20 { font-size: 9pt; }
.ficha { gap: 1.2mm; } .carta .alto { height: 27mm; background-position-y: 12%; align-items: end; padding-bottom: 2mm; } .ficha h3 { font-size: 20pt; } .carta .alto { flex-direction: column; justify-content: end; align-items: start; gap: 1mm; } .alto svg { width: 11mm; } .ficha > p { padding: 0 3mm; }
.pista { display: grid; grid-template-columns: repeat(6, 1fr); gap: 1mm; padding: 0 3mm; } .pista i { display: grid; place-items: center; height: 7.4mm; border: .25mm solid #9aa1a8; border-radius: 1mm; font-style: normal; font-weight: 700; }
.guarda .pista { grid-template-columns: repeat(8, 1fr); } .guarda .pista i { height: 5.8mm; }
.mapa { page: mapa; width: 279.4mm; height: 215.9mm; display: grid; place-content: center; justify-items: center; gap: 3mm; }
.mapa text { font: 3.1px Alegreya; text-anchor: middle; fill: #4c545c; } .mapa .marca { font-size: 3.6px; font-weight: 700; fill: #6d2030; }
polygon { fill: #fff; stroke: #59636e; stroke-width: .35; } .muro { fill: #b9bfc5; } .inicio { fill: #e4e8f3; } polygon.altar { fill: #fdf0d2; } .lapida { fill: #6b747d; } .tumba { fill: none; stroke: #6d2030; stroke-width: .5; }
.enemigos { padding: 11mm 13mm; } .mazo { display: grid; grid-template-columns: repeat(3, 63mm); }
.accion { min-height: 36mm; border: .25mm solid #9aa1a8; padding: 2.5mm 3mm; } .accion header { display: flex; align-items: center; gap: 2mm; margin-bottom: 1.5mm; } .accion h3 { font-size: 13pt; } .accion .ini { background: #3a4048; color: #fff; } .guardian .ini { background: #6d2030; } .jefe .ini { background: #8a6212; }
.bandidos h1 { margin-bottom: 4mm; } .bandidos .accion { min-height: 41mm; } .bandidos .accion h3 { font-size: 12pt; } .aparte { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; } .aparte p + p { margin-top: 1.5mm; }
.disco.bandido { background: #e8e2d6; border-color: #8a6212; } .disco.jefe { background: #8a6212; border-color: #8a6212; color: #fff; } .aparte .vidas { grid-template-columns: 18mm auto; } .aparte .vidas .pista { grid-column: auto !important; } .larga .pista { display: grid !important; grid-template-columns: repeat(8, 8mm); } .vidas.larga .pista i { width: auto; }
.vidas { display: grid; grid-template-columns: 18mm auto 18mm auto; gap: 2mm 3mm; align-items: center; justify-content: start; margin-top: 2mm; } .vidas .pista { display: flex; padding: 0; } .vidas .pista i { width: 9mm; } .vidas .pista { flex-wrap: wrap; } .enemigos:not(.bandidos) .vidas .pista:last-child { max-width: 90mm; } .vidas .pista:last-child { grid-column: 2 / -1; }
h2 { font-size: 14pt; color: #6d2030; } .enemigos h2 { margin: 5mm 0 2mm; } .fichas { display: flex; flex-wrap: wrap; gap: 2.5mm; margin-bottom: 4mm; }
.disco { display: grid; place-content: center; justify-items: center; line-height: 1.1; gap: .4mm; width: 17mm; height: 17mm; border-radius: 50%; border: .8mm solid; font-weight: 700; font-size: 8.6pt; } .disco svg { width: 7mm; } .disco.baluarte { background: #6d2030; color: #fff; border-color: #6d2030; } .disco.cronista { background: #33386b; color: #fff; border-color: #33386b; } .disco.guardian { background: #d9dde0; border-color: #6d2030; } .disco.eco { border-color: #3a4048; }
.elem { display: grid; place-content: center; justify-items: center; width: 20mm; height: 13mm; border: .5mm solid; border-radius: 1.5mm; font-weight: 700; line-height: 1.1; } .elem i { font-style: normal; font-size: 8pt; } .fuego { background: #fbe0cc; border-color: #b8480f; } .agua { background: #d8e8f7; border-color: #22609c; } .vapor { background: #eceeef; border-color: #59636e; }
.texto { padding: 12mm 14mm; font-size: 10.4pt; } h1 { font-size: 24pt; } .intro { margin: 1.5mm 0 3mm; max-width: 180mm; } .columnas { columns: 2; column-gap: 8mm; height: 226mm; column-fill: auto; } .columnas.segunda { height: auto; margin-top: 4mm; column-fill: balance; } .columnas h2 { margin: 2.6mm 0 .8mm; break-after: avoid; } .columnas h2:first-child { margin-top: 0; } .columnas p + p, .columnas table { margin-top: 1mm; } ol { padding-left: 4.5mm; } .columnas svg { width: 9mm; } .columnas td { padding: .4mm 2mm .4mm 0; }
.notas { padding: 12mm 13mm; } .notas p { margin: 1.5mm 0 4mm; } .notas table { width: 100%; border-collapse: collapse; table-layout: fixed; } .notas th, .notas td { border: .25mm solid #9aa1a8; padding: 1.5mm; text-align: left; vertical-align: top; } .notas tr + tr { height: 29mm; } .notas tr:nth-child(2), .notas tr:nth-child(3) { height: 12mm; } .notas th:first-child { width: 28mm; }
`;

const salida = resolve('impresion/prueba-en-papel.pdf');
const navegador = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!navegador) throw new Error('Se necesita Chrome o Edge para crear el PDF');
const temporal = mkdtempSync(join(tmpdir(), 'lengua-'));
writeFileSync(join(temporal, 'hoja.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><title>Mist &amp; Blood: prueba en papel</title><style>${css}</style>${reglasHtml}${mapa()}${hojaDeCartas('baluarte')}${hojaDeCartas('cronista')}${hojaDeBandidos}${enemigosYFichas}${notas}</html>`);
spawnSync(navegador, ['--headless=new', `--user-data-dir=${join(temporal, 'perfil')}`, '--no-pdf-header-footer', '--virtual-time-budget=5000', `--print-to-pdf=${salida}`, pathToFileURL(join(temporal, 'hoja.html')).href], { stdio: 'ignore' });
rmSync(temporal, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (!existsSync(salida)) throw new Error('No se pudo crear el PDF');
console.log(`Listo: ${salida}`);
