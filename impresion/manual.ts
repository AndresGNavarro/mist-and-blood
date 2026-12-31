// Genera el manual legado 1.0 con los mismos datos que usa el juego: npm run manual
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import combinaciones from '../src/datos/combinaciones.json' with { type: 'json' };
import enemigos from '../src/datos/enemigos.json' with { type: 'json' };
import estados from '../src/datos/estados.json' with { type: 'json' };
import heroes from '../src/datos/heroes.json' with { type: 'json' };
import misiones from '../src/datos/misiones.json' with { type: 'json' };
import palabras from '../src/datos/palabras.json' with { type: 'json' };
import reglas from '../src/datos/reglas.json' with { type: 'json' };
import { danoDe, fuerza, leerDado, type Forma, type Raiz } from '../src/reglas/combate.ts';
import { describe, type AccionEnemiga } from '../src/reglas/enemigos.ts';
import { centro, clave, ESQUINAS, RADIO, seVen, toca, type Celda } from '../src/reglas/hexagonos.ts';
import { puestosDe, type Mision } from '../src/reglas/misiones.ts';
import { simbolo, type Marca } from '../src/simbolo.ts';
import { icono } from './iconos.ts';

const url = (ruta: string) => pathToFileURL(resolve(ruta)).href;
const VERSION = '1.0';
const w = (id: keyof typeof palabras) => palabras[id].texto;
const RAICES = Object.keys(reglas.elementos) as Raiz[], FORMAS = Object.keys(reglas.formas) as Forma[], VOCES = ['debil', 'normal', 'potente'] as const;
const { basicas, anular, umbrales, descansoCorto, descansoLargo, gastar, levantar, herida, veneno } = reglas;
const arcos = (n: number) => `<svg class="arcos" viewBox="0 0 40 22">${[6, 12, 18].map((r, i) => `<path d="M${20 - r} 21a${r} ${r} 0 0 1 ${2 * r} 0" class="${i < n ? 'si' : 'no'}"/>`).join('')}</svg>`;
const ficha = (id: string) => `<span class="ficha f-${id}">${icono(id)}</span>`;
const ejemplo = (texto: string) => `<aside class="ejemplo"><b>Ejemplo.</b> ${texto}</aside>`;

/** Una hoja del manual. El título va al índice. */
const indice: [string, number][] = [];
let numero = 1;
const hoja = (titulo: string, cuerpo: string) => { numero++; indice.push([titulo, numero]); return `<section class="hoja"><h1>${titulo}</h1>${cuerpo}<footer><span>Mist &amp; Blood</span><b>${numero}</b></footer></section>`; };

// Las 20 caras del dado, agrupadas por lo que dan.
const tramos = reglas.dado.map((t, i) => { const de = i ? reglas.dado[i - 1].hasta + 1 : 1; return { ...t, de, caras: t.hasta - de + 1, dice: 'falla' in t ? 'Falla' : 'critico' in t ? '×2' : `+${t.bono}` }; });
const rango = (t: (typeof tramos)[0]) => (t.de === t.hasta ? `${t.de}` : `${t.de} a ${t.hasta}`);
const dado = `<div class="dado">${tramos.map((t, i) => `<div class="t${i}" style="flex:${Math.max(t.caras, 2.3)}"><b>${t.dice}</b><span>${rango(t)}</span></div>`).join('')}</div>`;

/** Un trozo de mapa con la línea que pide la regla. Si no hay ninguna libre, dibuja la que más se acerca. */
function vista(a: Celda, b: Celda, tapan: Celda[], ancho: number, alto: number): string {
  const tapa = (c: Celda) => tapan.some((t) => clave(t) === clave(c)), [ax, az] = centro(a), [bx, bz] = centro(b), ve = seVen(a, b, tapa);
  const pares = ESQUINAS.flatMap(([px, pz]) => ESQUINAS.map(([qx, qz]) => [[ax + px, az + pz], [bx + qx, bz + qz]] as const));
  const largo = ([p, q]: (typeof pares)[0]) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const [p, q] = (ve ? pares.filter(([p, q]) => !tapan.some((c) => toca([...p], [...q], c))) : pares).sort((x, y) => largo(x) - largo(y))[0];
  const punta = (c: Celda, r = RADIO) => { const [x, z] = centro(c); return ESQUINAS.map(([ex, ez]) => `${(x + (ex * r) / RADIO).toFixed(3)},${(z + (ez * r) / RADIO).toFixed(3)}`).join(' '); };
  const celdas = Array.from({ length: ancho * alto }, (_, i) => ({ x: i % ancho, y: Math.floor(i / ancho) }));
  const pieza = (c: Celda, clase: string, t: string) => { const [x, z] = centro(c); return `<circle cx="${x}" cy="${z}" r=".62" class="${clase}"/><text x="${x}" y="${z + 0.24}">${t}</text>`; };
  return `<svg class="mapita" viewBox="-1.05 -1.2 ${ancho * 2 + 1.1} ${(alto - 1) * RADIO * 1.5 + 2.4}">${celdas.map((c) => `<polygon points="${punta(c)}" class="${tapa(c) ? 'muro' : ''}"/>`).join('')}${tapan.map((c) => { const [x, z] = centro(c); return `<path class="lapida" d="M${x - 0.4} ${z + 0.55}v-.75a.4 .4 0 0 1 .8 0v.75z"/>`; }).join('')}
    <line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="${ve ? 'libre' : 'tapada'}"/>${pieza(a, 'heroe', 'H')}${pieza(b, 'rival', 'E')}</svg>`;
}
const VISTAS = [
  { a: { x: 0, y: 2 }, b: { x: 4, y: 1 }, tapan: [{ x: 2, y: 1 }, { x: 3, y: 1 }] },
  { a: { x: 0, y: 2 }, b: { x: 4, y: 1 }, tapan: [{ x: 2, y: 1 }, { x: 2, y: 2 }] },
];
if (!seVen(VISTAS[0].a, VISTAS[0].b, (c) => VISTAS[0].tapan.some((t) => clave(t) === clave(c))) || seVen(VISTAS[1].a, VISTAS[1].b, (c) => VISTAS[1].tapan.some((t) => clave(t) === clave(c)))) throw new Error('Los dibujos de la línea de visión ya no muestran lo que dice el texto');

// Ejemplo de ataque, calculado con las reglas de verdad.
const EJ = { voz: 'normal' as const, tiro: 12, escudo: 2 }, ejFuerza = fuerza('zarka', 'tir', EJ.voz), ejDano = danoDe(ejFuerza, leerDado(EJ.tiro));

const inicio = hoja('Qué es Mist & Blood'.replace('&', '&amp;'), `
  <p class="entrada">Entre un pueblo y otro solo hay niebla, y la niebla no está vacía. Los héroes llevan acero, y por eso pueden cruzarla. Juegan de una a cuatro personas, cada una con un héroe, por turnos y con cartas, sobre un mapa de casillas hexagonales. Los hechizos se recitan en voz alta.</p>
  <div class="dos">
    <div><h2>Tres ideas</h2>
      <p><b>Tus cartas son tu aguante.</b> Cada ronda usas dos. Al descansar las recuperas, menos una que se pierde. Cuando ya no juntas dos, quedas fuera.</p>
      <p><b>La voz decide la fuerza.</b> Las palabras son difíciles a propósito. Decirlas mal no cancela tu turno: el hechizo sale débil. Decirlas bien lo vuelve potente.</p>
      <p><b>El suelo recuerda.</b> Cada hechizo deja un elemento en el mapa. Dos distintos en la misma casilla se combinan y cambian el terreno para todos.</p>
      <h2>Ganar y perder</h2>
      <p>Cada misión dice cómo se gana. Pierden si ningún héroe sigue en pie.</p></div>
    <div><h2>Qué se usa</h2>
      <ul><li>Un mapa de hexágonos y la figura de cada héroe y enemigo</li><li>8 cartas por héroe</li><li>Un mazo de acciones por tipo de enemigo</li><li>Un dado de 20 caras (d20)</li><li>Fichas de elementos y de estados</li><li>Un micrófono, o alguien que escuche</li></ul>
      <h2>Los héroes</h2>
      <table class="heroes">${Object.entries(heroes).map(([id, h]) => `<tr><td class="s-${id}">${simbolo(id as Marca)}</td><td><b>${h.nombre}</b></td><td>${h.vida} de vida</td></tr>`).join('')}</table></div>
  </div>
  <h2>En este manual</h2>__INDICE__`);

const ronda = hoja('La ronda', `
  <p class="entrada">Una partida es una serie de rondas. En cada una actúan todos los héroes y todos los enemigos, del número de iniciativa más bajo al más alto.</p>
  <ol class="pasos">
    <li><b>Elegir.</b> Cada quien escoge 2 cartas de su mano, en secreto. Decide cuál de las dos marca su iniciativa. Quien hace un descanso largo no elige cartas y actúa con iniciativa ${descansoLargo.iniciativa}.</li>
    <li><b>Revelar.</b> Todos muestran sus cartas a la vez. Se voltea una acción por cada tipo de enemigo que haya en el mapa.</li>
    <li><b>Actuar.</b> De menor a mayor iniciativa. Los enemigos del mismo tipo actúan uno por uno, en orden de número.</li>
    <li><b>Cerrar.</b> Revisen si ganaron, retiren los elementos vencidos, descansen si quieren o si les toca y pongan los refuerzos de la misión.</li>
  </ol>
  <h2>Tu turno</h2>
  <p>Usa la <b>mitad superior</b> de una carta y la <b>mitad inferior</b> de la otra, en el orden que prefieras. Puedes renunciar a una mitad o a parte de ella. Después, las dos cartas pasan a tus usadas.</p>
  <div class="basicas"><div><span>Cualquier mitad superior</span><b>Golpear <u>${basicas.golpear}</u></b><small>a un enemigo adyacente</small></div><div><span>Cualquier mitad inferior</span><b>Mover <u>${basicas.mover}</u></b><small>hasta ${basicas.mover} casillas</small></div></div>
  <p><b>Acciones básicas.</b> Siempre puedes cambiar lo que dice una mitad por su acción básica. Así tampoco pagas su costo: si la carta pedía olvidarla, la conservas.</p>
  <div class="dos">
    <div><h2>Al empezar tu turno</h2><ol><li>Se acaban tu escudo y tus reacciones pendientes.</li><li>Si estás herido, pierdes ${herida} de vida.</li><li>Cuentan los efectos de «al empezar el turno», como las curaciones de una carta persistente.</li></ol></div>
    <div><h2>Al terminar tu turno</h2><ol><li>Si estás sobre un Incendio, quedas herido.</li><li>Ganas lo que diga tu carta persistente.</li><li>Terminan los estados que duraban hasta este turno.</li></ol></div>
  </div>
  <h2>Tipos de carta</h2>
  <table class="limpia"><tr><th>Persistente</th><td>Se queda frente a ti y no vuelve a la mano al descansar. Termina cuando la carta lo dice, y entonces pasa a las usadas.</td></tr>
  <tr><th>Reacción</th><td>Se prepara en tu turno y ocurre una vez en el de otro. Si no pasó antes de tu siguiente turno, se pierde.</td></tr>
  <tr><th>Olvida esta carta</th><td>Al usar esa mitad, la carta sale del juego hasta que termine la partida.</td></tr></table>`);

const moverse = hoja('Moverse y ver', `
  <div class="dos">
    <div><h2>Mover</h2>
      <p>Cada casilla cuesta 1 de movimiento; el Lodo cuesta 2. Puedes pasar por la casilla de un aliado, pero no terminar en ella. No se cruzan enemigos ni lápidas.</p></div>
    <div><h2>Empujar y atraer</h2>
      <p><b>Empujar</b> aleja del que empuja en cada paso; <b>atraer</b> acerca. Solo por casillas libres, y sin gastar movimiento: el Lodo no los frena. Quien pasa por una trampa o por Lava sufre su efecto.</p></div>
  </div>
  <h2>Línea de visión, de esquina a esquina</h2>
  <p>Para atacar a distancia hay que ver al objetivo. Elige una esquina de tu casilla y una de la suya. Si alguna recta entre las dos no toca nada que tape, lo ves. <b>Basta con una.</b></p>
  <div class="vistas"><figure>${vista(VISTAS[0].a, VISTAS[0].b, VISTAS[0].tapan, 5, 3)}<figcaption><b>Lo ves.</b> Las lápidas están en medio, pero queda una recta libre.</figcaption></figure>
  <figure>${vista(VISTAS[1].a, VISTAS[1].b, VISTAS[1].tapan, 5, 3)}<figcaption><b>No lo ves.</b> Las 36 rectas posibles tocan una lápida.</figcaption></figure></div>
  <ul><li><b>Tapan la vista</b> las lápidas y el Vapor. Tocar su orilla o su punta también cuenta.</li><li><b>No tapan</b> las figuras, los demás elementos ni las tumbas.</li><li>Las casillas vecinas siempre se ven.</li><li>Para curar o dar escudo a un aliado basta con el alcance: no hace falta verlo.</li></ul>
  <h2>Alcance</h2>
  <p>Cuenta las casillas desde la tuya, sin contar esa, por el camino más corto y aunque haya algo en medio. «Adyacente» es alcance 1. Si el objetivo o tú están en Polvo, los ataques a distancia pierden 1 de alcance.</p>
  <p>Atacar a distancia a un enemigo <b>adyacente</b> se hace con desventaja. Cuenta como ataque a distancia todo Disparar y todo hechizo con ${w('tir')}.</p>`);

const atacar = hoja('Atacar', `
  <p class="entrada">Golpes, disparos y hechizos usan el mismo dado. También los enemigos.</p>
  <ol class="pasos">
    <li><b>Suma tu ataque.</b> El número de la carta, o la fuerza que te dio la voz, más los bonos: marca, carga, veneno y otros.</li>
    <li><b>Tira el d20.</b> Una vez por cada objetivo.</li>
    <li><b>Resta el escudo.</b> Lo que quede es la vida que pierde.</li>
    <li><b>Aplica los efectos.</b> Empujones, estados y elementos ocurren aunque el dado haya fallado, si el objetivo sigue en pie.</li>
  </ol>
  <h2>El d20</h2>${dado}
  <p>El <b>20</b> es un crítico: duplica todo el ataque, con sus bonos. El <b>1</b> falla: 0 de daño. Curar, dar escudo, las trampas, la Lava y las heridas no son ataques y nunca tiran dado.</p>
  <div class="dos"><div class="modo"><span class="ficha f-ventaja">${icono('ventaja')}</span><p><b>Ventaja.</b> Tira dos d20 y usa el mejor.</p></div><div class="modo"><span class="ficha f-desventaja">${icono('desventaja')}</span><p><b>Desventaja.</b> Tira dos d20 y usa el peor.</p></div></div>
  <p>No se acumulan. Si tienes las dos, se anulan y tiras un solo dado.</p>
  ${ejemplo(`El Cronista recita <i>${w('zarka')} ${w('tir')}</i> y le sale normal: ${reglas.formas.tir.normal} de daño y +${reglas.voz.normal} por el fuego, ${ejFuerza} en total. En el d20 saca ${EJ.tiro}, que da +${leerDado(EJ.tiro).bono}. El ataque llega con ${ejDano}. El Guardián tiene Escudo ${EJ.escudo}, así que pierde ${ejDano - EJ.escudo} de vida. Con un 20 habrían sido ${danoDe(ejFuerza, leerDado(20))} de ataque y ${danoDe(ejFuerza, leerDado(20)) - EJ.escudo} de vida.`)}
  <h2>Escudo</h2>
  <p>Escudo 3 absorbe los próximos 3 puntos de daño y se gasta al hacerlo. Si recibes otro, conservas el mayor: no se suman. Dura hasta que empieza tu siguiente turno; el de un enemigo, hasta el final de la ronda. No detiene las heridas ni la Lava.</p>
  <h2>Trampas</h2>
  <p>El primer enemigo que entra se detiene y recibe el daño. Los enemigos no las esquivan. Puede haber 2 en el mapa.</p>`);

const recitar = hoja('Recitar', `<div class="voz">
  <p class="entrada">Un hechizo son dos palabras: la <b>raíz</b> dice de qué está hecho y la <b>forma</b>, qué hace. Mantén presionado el botón y recítalas en voz alta.</p>
  <div class="niveles">${VOCES.map((v, i) => `<div>${arcos(i + 1)}<b>${['Débil', 'Normal', 'Potente'][i]}</b><p>${[`Menos de ${umbrales.normal} de 100`, `${umbrales.normal} o más`, `${umbrales.potente} o más, y ninguna sílaba por debajo de ${umbrales.silaba}`][i]}</p><strong>+${reglas.voz[v]}</strong><small>de bono</small></div>`).join('')}</div>
  <p>La voz da dos cosas: los puntos de la forma y el <b>bono de voz</b>, que mejora lo que sabe hacer la raíz. Es aparte del d20: un hechizo potente puede fallar en el dado, y uno débil puede salir crítico.</p>
  <h2>Qué hace cada forma</h2>
  <table><tr><th>Forma</th><th>Efecto</th><th>Débil</th><th>Normal</th><th>Potente</th></tr>${FORMAS.map((f) => `<tr><td><i>${w(f)}</i></td><td>${{ tir: 'Daño a un enemigo que veas', oma: 'Escudo para ti o un aliado', vanu: 'Daño a cada enemigo adyacente' }[f]}</td>${VOCES.map((v) => `<td class="n">${reglas.formas[f][v]}</td>`).join('')}</tr>`).join('')}</table>
  <h2>Qué mejora cada raíz</h2>
  <table><tr><th>Raíz</th><th>El bono al atacar</th><th>El bono al dar escudo</th><th>Deja</th></tr>${RAICES.map((r) => { const e = reglas.elementos[r]; return `<tr><td><i>${w(r)}</i></td><td>${{ daño: 'Más daño', curación: 'Cura a ti o a un aliado adyacente', escudo: 'Escudo para ti', empuje: 'Casillas que empujas', alcance: 'Más alcance: elige el objetivo después de recitar' }[e.bono]}</td><td>${{ daño: 'Daño a quien golpee el escudo', curación: 'Cura a quien recibe el escudo', escudo: 'Más escudo', empuje: 'Empuja a quien golpee el escudo', alcance: 'Más alcance' }[e.bono]}</td><td>${e.deja ? `${ficha(e.deja)}` : 'Nada'}</td></tr>`; }).join('')}</table>
  <h2>Reglas de la voz</h2>
  <ul><li>Recitar mal nunca cancela el turno: el hechizo sale débil.</li><li>Si solo se oyó ruido o silencio, repites sin costo.</li><li>El juego marca la sílaba que falló, para que la practiques.</li><li>Solo escucha mientras mantienes el botón, y la voz se califica en tu equipo.</li></ul>
  <p><b>En la mesa, sin micrófono,</b> otra persona califica: débil con dos sílabas mal o más; normal leyendo o con una mal; potente de memoria y sin errores.</p></div>`);

const fila = (id: keyof typeof palabras) => { const p = palabras[id]; return `<tr><td class="pal">${p.texto}</td><td>${p.silabas.map((s) => s.texto.toLowerCase()).join(' · ')}</td><td>«${p.lectura}»</td><td>${p.significado[0].toUpperCase() + p.significado.slice(1)}</td></tr>`; };
const lexico = hoja('El léxico', `
  <p class="entrada">Cinco raíces y tres formas dan quince hechizos. Se leen como en español, pero están hechos para enredar la lengua.</p>
  <h2>Raíces</h2><table class="lexico"><tr><th>Palabra</th><th>Sílabas</th><th>Se lee</th><th>Es</th></tr>${RAICES.map(fila).join('')}</table>
  <h2>Formas</h2><table class="lexico"><tr><th>Palabra</th><th>Sílabas</th><th>Se lee</th><th>Es</th></tr>${FORMAS.map(fila).join('')}</table>
  <p>La fuerza va siempre en la sílaba con acento. La <b>z</b> se dice como <b>s</b>, y la <b>v</b>, como <b>b</b>.</p>
  <h2>Los quince hechizos</h2>
  <table class="todos"><tr><th></th>${FORMAS.map((f) => `<th>${{ tir: 'Proyectil', oma: 'Escudo', vanu: 'Área' }[f]}</th>`).join('')}</tr>${RAICES.map((r) => `<tr><th>${{ zarka: 'Fuego', nelua: 'Agua', dogrum: 'Tierra', fisei: 'Aire', palem: 'Sin elemento' }[r]}</th>${FORMAS.map((f) => `<td><i>${w(r)} ${w(f)}</i><span>${VOCES.map((v) => fuerza(r, f, v)).join(' · ')}</span></td>`).join('')}</tr>`).join('')}</table>
  <p>Los números son el daño o el escudo si el hechizo sale débil, normal o potente, antes del dado. En fuego y en el escudo de tierra ya incluyen el bono de voz. La luz y la oscuridad llegan en el tercer capítulo y aún no tienen palabra.</p>`);

const elementos = hoja('Los elementos en el campo', `
  <p class="entrada">El elemento de un hechizo cae donde ocurre: con <i>${w('tir')}</i>, en la casilla del enemigo; con <i>${w('oma')}</i>, en la de quien recibe el escudo; con <i>${w('vanu')}</i>, en la tuya. Si ahí queda otro elemento, se combinan.</p>
  <div class="combos">${combinaciones.map((c) => `<article class="${c.id}"><div class="suma">${ficha(c.de[0])}<i>+</i>${ficha(c.de[1])}<i>=</i>${ficha(c.id)}</div><div><h3>${c.nombre}</h3><p>${c.efecto}${'despues' in c ? ' <small>Desde el tercer capítulo.</small>' : ''}</p></div></article>`).join('')}</div>
  <div class="dos">
    <div><h2>Cuánto duran</h2>
      <p>Hasta el final de la ronda siguiente. Pon la ficha con la flecha hacia arriba; al cerrar la ronda, retira las que estén de cabeza y voltea las demás.</p>
      <ul><li>Si cae el mismo elemento, se renueva.</li><li>Una combinación no se vuelve a combinar: si le cae otro elemento, solo se renueva.</li><li>Solo hay una ficha por casilla.</li></ul></div>
    <div><h2>Gastar</h2>
      <p>Algunas cartas mejoran si retiras un elemento a ${gastar.alcance} casillas o menos de ti. No puede ser uno que dejaste en ese mismo turno. Una combinación sirve como cualquiera de los dos que la formaron: la Lava, como fuego o como tierra.</p>
      <h2>A todos por igual</h2>
      <p>El terreno afecta a héroes y enemigos. Los enemigos rodean la Lava y el Incendio, y solo los cruzan si no hay otra manera de acercarse. Empujarlos adentro siempre funciona.</p></div>
  </div>`);

const estadosHoja = hoja('Los estados', `
  <p class="entrada">Un golpe, un hechizo o el terreno pueden dejarte en un estado. Sirven igual para héroes y enemigos.</p>
  <div class="estados">${Object.entries(estados).map(([id, e]) => `<article>${ficha(id)}<div><h3>${e.nombre}</h3><p>${e.texto}</p></div></article>`).join('')}</div>
  <h2>Cuánto duran</h2>
  <table class="limpia"><tr><th>Hasta curarse</th><td>${Object.values(estados).filter((e) => e.clase === 'cura').map((e) => e.nombre).join(' y ')}.</td></tr>
  <tr><th>Hasta el final de tu siguiente turno</th><td>${Object.values(estados).filter((e) => e.clase === 'dura').map((e) => e.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}. Si lo recibes durante tu propio turno, ese no cuenta.</td></tr></table>
  <h2>Reglas comunes</h2>
  <ul><li>Un estado repetido no se acumula: vuelve a empezar su duración.</li><li>Los estados se aplican aunque el d20 falle, pero no si el golpe se anuló olvidando cartas.</li><li>El veneno suma ${veneno} antes del dado, así que un crítico también lo duplica.</li><li>Una curación actúa una sola vez: si había veneno, lo quita junto con la herida y no devuelve vida.</li></ul>
  ${ejemplo(`Un héroe herido y envenenado recibe Curar 3. Pierde los dos estados y no recupera vida. La siguiente curación ya le devuelve los puntos completos.`)}`);

const aguantar = hoja('Aguantar, descansar y caer', `
  <h2>Anular un golpe</h2>
  <p>Cuando algo vaya a quitarte vida, puedes evitarlo por completo. A cambio, olvida <b>${anular.mano} carta de tu mano</b> o <b>${anular.usadas} de tus usadas</b>. Decide después de ver el dado y de restar tu escudo. Si el golpe traía un efecto, tampoco ocurre. Las 2 cartas que elegiste para la ronda no sirven para pagar hasta que pase tu turno.</p>
  <h2>Descansar</h2>
  <p>Al final de la ronda puedes descansar si tienes 2 cartas usadas o más. Con menos de 2 en la mano, es obligatorio.</p>
  <div class="descansos">
    <div><h3>Descanso corto</h3><p>Ocurre en ese momento y no te cuesta turno.</p><ol><li>Olvida al azar una de tus cartas usadas.</li><li>Si no quieres perder esa, paga <b>${descansoCorto.cambiar} de vida</b>: la conservas y olvidas otra al azar. Solo una vez por descanso.</li><li>Recupera las demás.</li></ol></div>
    <div><h3>Descanso largo</h3><p>Ocupa tu turno de la ronda siguiente, con iniciativa ${descansoLargo.iniciativa}.</p><ol><li>Elige qué carta usada olvidas.</li><li>Recupera las demás.</li><li>Cúrate ${descansoLargo.cura}.</li></ol></div>
  </div>
  <p>Una carta olvidada no vuelve hasta que termine la partida.</p>
  <h2>Quedar fuera</h2>
  <p>Quedas fuera de la partida si llegas a <b>0 de vida</b> o si no puedes jugar 2 cartas ni descansar para juntarlas. Un aliado no puede levantarte por su cuenta.</p>
  <p><b>Única excepción:</b> una carta que lo diga con todas sus letras. Por eso, la figura de quien llegó a 0 se queda acostada en su casilla. Se puede pasar y terminar sobre ella, y los enemigos la ignoran. A cada héroe se le puede levantar una sola vez por partida.</p>
  <table class="limpia"><tr><th>Última campanada</th><td>Baluarte, mitad inferior. Levanta con ${levantar} de vida a un aliado adyacente.</td></tr><tr><th>Traer de vuelta</th><td>Velada, mitad superior. Lo levanta con tantos puntos de vida como dé el hechizo.</td></tr></table>
  ${ejemplo(`Al final de la ronda te queda 1 carta en la mano y tienes 6 usadas. Eliges descanso corto y sale <i>Embestida</i>. Pagas ${descansoCorto.cambiar} de vida para conservarla y sale <i>Desafío</i>, que se olvida. Empiezas la ronda siguiente con 6 cartas.`)}`);

const POR_TIPO = Object.values(enemigos) as { nombre: string; vida?: number; vidaElite?: number; vidaPorHeroe?: number; acciones: AccionEnemiga[] }[];
const enemigosHoja = hoja('Los enemigos', `
  <div class="dos">
    <div><h2>Cómo actúan</h2><ol><li><b>Eligen</b> al héroe que tengan a menos pasos. Si hay empate, al de menor iniciativa.</li><li><b>Se mueven</b> lo justo para atacarlo. Si no lo alcanzan o no lo ven, se acercan todo lo que puedan.</li><li><b>Atacan</b> con lo que diga su acción y tiran su d20.</li></ol></div>
    <div><h2>Casos especiales</h2><ul><li>Pasan entre ellos, pero no por la casilla de un héroe.</li><li>No eligen a quien está en sigilo. Si todos lo están, no hacen nada.</li><li>Las acciones de <b>Voz</b> no ocurren si quien las hace está silenciado.</li><li>Al acabarse un mazo de acciones, se baraja de nuevo.</li></ul></div>
  </div>
  ${POR_TIPO.map((t) => { const vistas = new Set<string>(); return `<h2 class="rival">${t.nombre} <small>${t.vidaPorHeroe ? `${t.vidaPorHeroe} de vida por héroe` : `${t.vida} de vida${t.vidaElite ? `; élite, ${t.vidaElite}` : ''}`}</small></h2><table class="acciones">${t.acciones.filter((a) => !vistas.has(a.nombre) && vistas.add(a.nombre)).map((a) => `<tr><th>${a.nombre}</th><td class="ini">${t.acciones.filter((x) => x.nombre === a.nombre).map((x) => x.iniciativa).join(', ')}</td><td>${[...new Set(t.acciones.filter((x) => x.nombre === a.nombre).map((x) => describe(x).join(' ')))].join('<br>')}</td></tr>`).join('')}</table>`; }).join('')}`);

const puestos = (mision: Mision) => { const n = new Map<string, number>(); for (const { tipo } of puestosDe(mision, 2)) n.set(tipo, (n.get(tipo) ?? 0) + 1); return [...n].map(([t, k]) => `${k} ${k > 1 && t !== 'guardian' ? { eco: 'Ecos', bandido: 'bandidos' }[t] : { eco: 'Eco', bandido: 'bandido', jefe: 'jefe', guardian: 'Guardián élite' }[t]}`).join(', ').replace(/, ([^,]*)$/, ' y $1'); };
const { bandidos, practica, altar } = misiones;
const cx = (x: number, y: number) => centro({ x, y });
const mapa = `<svg class="mapa" viewBox="-1.1 -1.25 23.2 16.35">${misiones.mapa.flatMap((f, y) => [...f].map((l, x) => { const [a, b] = cx(x, y); return `<polygon points="${ESQUINAS.map(([p, q]) => `${(a + p).toFixed(3)},${(b + q).toFixed(3)}`).join(' ')}" class="${{ '#': 'muro', H: 'salida', A: 'altar' }[l] ?? ''}"/>${l === '#' ? `<path class="lapida" d="M${a - 0.4} ${b + 0.55}v-.75a.4 .4 0 0 1 .8 0v.75z"/>` : l === 'T' ? `<path class="tumba" d="M${a - 0.55} ${b + 0.4}l.3-.8h.5l.3.8z"/>` : l === 'A' ? `<text x="${a}" y="${b + 0.2}">Altar</text>` : l === 'H' ? `<text x="${a}" y="${b + 0.2}">Inicio</text>` : ''}`; })).join('')}</svg>`;
const misionesHoja = hoja('Las misiones', `
  <p class="entrada">Las tres primeras se juegan en el mismo mapa. Los héroes empiezan en las casillas de inicio.</p>
  ${mapa}
  <p class="leyenda"><span class="c-salida">Inicio</span><span class="c-muro">Lápida: tapa el paso y la vista</span><span class="c-tumba">Tumba: se puede pisar; de ahí salen los refuerzos</span><span class="c-altar">Altar</span></p>
  <table><tr><th>Misión</th><th>Enemigos con dos héroes</th><th>Se gana cuando</th></tr>
    <tr><td><b>1. ${bandidos.nombre}</b></td><td>${puestos('bandidos')}. Con tres héroes, ${puestosDe('bandidos', 3).length - puestosDe('bandidos', 2).length} bandido más; con cuatro, ${puestosDe('bandidos', 4).length - puestosDe('bandidos', 2).length}.</td><td>Cae el jefe. Los demás huyen.</td></tr>
    <tr><td><b>2. ${practica.nombre}</b></td><td>${puestos('practica')}</td><td>No queda ninguno.</td></tr>
    <tr><td><b>3. ${altar.nombre}</b></td><td>${puestos('altar')}. Cada ronda sale un Eco nuevo, hasta un máximo de ${altar.refuerzos.tope}.</td><td>Al cerrar la ronda, el Guardián está vencido y los héroes en pie están en el altar o junto a él.</td></tr></table>
  <h2>Refuerzos</h2>
  <p>Salen al cerrar la ronda, en la tumba más cercana a un héroe, y actúan desde la siguiente. Si la tumba está ocupada, no salen. Cuando el jefe llama a su banda, el bandido que llega sigue la misma regla.</p>`);

const sumario = hoja('Referencia rápida', `
  <div class="dos ref">
    <div>
      <h2>La ronda</h2><p>Elegir 2 cartas · Revelar · Actuar de menor a mayor · Cerrar</p>
      <h2>Básicas</h2><p>Superior: <b>Golpear ${basicas.golpear}</b>. Inferior: <b>Mover ${basicas.mover}</b>.</p>
      <h2>Ataque</h2><p>Carta o voz, más bonos, más d20, menos escudo.</p>
      <table>${tramos.map((t) => `<tr><th>${rango(t)}</th><td>${'falla' in t ? 'Falla: 0 de daño' : 'critico' in t ? 'Crítico: ataque doble' : `+${t.bono}`}</td></tr>`).join('')}</table>
      <h2>Voz</h2>
      <table><tr><th></th><th>Débil</th><th>Normal</th><th>Potente</th></tr>${FORMAS.map((f) => `<tr><td><i>${w(f)}</i></td>${VOCES.map((v) => `<td class="n">${reglas.formas[f][v]}</td>`).join('')}</tr>`).join('')}<tr><td>Bono de la raíz</td>${VOCES.map((v) => `<td class="n">+${reglas.voz[v]}</td>`).join('')}</tr></table>
      <h2>Cartas</h2><p><b>Anular un golpe:</b> olvida ${anular.mano} de la mano o ${anular.usadas} usadas.</p><p><b>Descanso corto:</b> olvida una al azar; ${descansoCorto.cambiar} de vida para cambiarla una vez.</p><p><b>Descanso largo:</b> iniciativa ${descansoLargo.iniciativa}, eliges cuál olvidar y curas ${descansoLargo.cura}.</p>
    </div>
    <div>
      <h2>Combinaciones</h2>
      <table class="mini">${combinaciones.map((c) => `<tr><td>${ficha(c.de[0])}${ficha(c.de[1])}</td><td><b>${c.nombre}</b> ${{ vapor: 'tapa la vista', lodo: 'cuesta 2 entrar', incendio: 'se extiende y hiere', lava: '1 de daño al entrar', escarcha: 'actúa al final de la ronda', polvo: '−1 de alcance', eclipse: 'borra todos los elementos' }[c.id]}</td></tr>`).join('')}</table>
      <h2>Estados</h2>
      <table class="mini">${Object.entries(estados).map(([id, e]) => `<tr><td>${ficha(id)}</td><td><b>${e.nombre}</b> ${{ aturdido: 'pierde el turno', inmovil: 'no se mueve', silencio: 'no recita', herido: `−${herida} al empezar cada turno`, veneno: `+${veneno} a cada ataque en su contra`, curar: 'da vida; quita herida y veneno', sigilo: 'los enemigos no lo eligen', ventaja: 'dos d20, el mejor', desventaja: 'dos d20, el peor' }[id]}</td></tr>`).join('')}</table>
    </div>
  </div>`);

const portada = `<section class="hoja portada" style="background-image:url('${url('public/arte/ciudad.webp')}')"><img src="${url('output/Logotipos/Belforte/3A-campanario-negro.png')}" alt="Mist &amp; Blood"><div><h1>Manual de reglas y mecánicas</h1><p>Versión ${VERSION}</p></div></section>`;
const tabla = `<ol class="indice">${indice.slice(1).map(([t, n]) => `<li><span>${t}</span><b>${n}</b></li>`).join('')}</ol>`;
const contenido = [portada, inicio.replace('__INDICE__', tabla), ronda, moverse, atacar, recitar, lexico, elementos, estadosHoja, aguantar, enemigosHoja, misionesHoja, sumario].join('');

const fuente = (paquete: string, archivo: string) => url(`node_modules/@fontsource/${paquete}/files/${archivo}`);
const css = `
@font-face { font-family: Fell; src: url('${fuente('im-fell-double-pica', 'im-fell-double-pica-latin-400-normal.woff2')}'); }
@font-face { font-family: Alegreya; font-weight: 400; src: url('${fuente('alegreya-sans', 'alegreya-sans-latin-400-normal.woff2')}'); }
@font-face { font-family: Alegreya; font-weight: 700; src: url('${fuente('alegreya-sans', 'alegreya-sans-latin-700-normal.woff2')}'); }
@page { size: 215.9mm 279.4mm; margin: 0; }
:root { --lacre: #6d2030; --tinta: #171a1f; --gris: #59636e; --linea: #c9ced3; --oro: #b57a10; }
* { box-sizing: border-box; margin: 0; print-color-adjust: exact; }
body { font: 11pt/1.42 Alegreya; font-variant-numeric: lining-nums; color: var(--tinta); }
.hoja { position: relative; width: 215.9mm; height: 279.4mm; padding: 15mm 18mm 18mm; break-after: page; overflow: hidden; } .hoja:last-child { break-after: auto; }
h1, h2, h3 { font-family: Fell; font-weight: 400; line-height: 1.12; } h1 { font-size: 30pt; color: var(--lacre); margin-bottom: 3mm; } h2 { font-size: 16pt; color: var(--lacre); margin: 4.6mm 0 1.2mm; } h3 { font-size: 14pt; }
p + p, p + ul, ul + p, table + p, p + table { margin-top: 1.6mm; } ul, ol { padding-left: 5mm; } li + li { margin-top: .8mm; } li::marker { color: var(--lacre); }
.entrada { font-size: 12.6pt; line-height: 1.38; color: #333b44; max-width: 172mm; }
footer { position: absolute; inset: auto 18mm 8.5mm; display: flex; justify-content: space-between; font-size: 9pt; color: var(--gris); }
.dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0 9mm; } .dos > div > h2:first-child { margin-top: 4.6mm; }
.pasos { list-style: none; padding: 0; counter-reset: p; margin-top: 3.5mm; } .pasos li { position: relative; padding-left: 10mm; counter-increment: p; } .pasos li + li { margin-top: 1.8mm; } .pasos li::before { content: counter(p); position: absolute; left: 0; top: -.2mm; width: 6.8mm; height: 6.8mm; display: grid; place-items: center; border-radius: 50%; background: var(--lacre); color: #fff; font-weight: 700; font-size: 10.5pt; }
table { width: 100%; border-collapse: collapse; } th, td { text-align: left; vertical-align: middle; padding: 1.25mm 2.5mm 1.25mm 0; border-bottom: .2mm solid var(--linea); } th { font-weight: 700; } tr:first-child > th { color: var(--gris); font-size: 9.6pt; } .limpia th { width: 38mm; vertical-align: top; color: var(--tinta) !important; font-size: 11pt !important; } .n { font-weight: 700; font-size: 12.5pt; }
i { font-style: normal; font-family: Fell; font-size: 1.08em; color: #7a5206; } .ejemplo { margin-top: 3.4mm; padding: 2.8mm 3.6mm; background: #f3f0e8; border-radius: 1.5mm; } small { font-size: 9.2pt; color: var(--gris); }
.indice { list-style: none; padding: 0; columns: 2; column-gap: 9mm; } .indice li { display: flex; justify-content: space-between; margin: 0; padding: 1.1mm 0; border-bottom: .2mm solid var(--linea); break-inside: avoid; }
.heroes svg { display: block; width: 7mm; } .heroes td:first-child { width: 11mm; } .heroes td:last-child { text-align: right; } .s-baluarte { color: #6d2030; } .s-cronista { color: #33386b; } .s-ballestera { color: #46592b; } .s-velada { color: #8a6a3c; }
.basicas { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; margin: 3mm 0; } .basicas div { display: grid; justify-items: center; padding: 3mm; border: .4mm solid var(--lacre); border-radius: 1.5mm; } .basicas span { font-size: 10pt; color: var(--gris); } .basicas b { font: 400 21pt/1.15 Fell; } u { text-decoration: none; font: 700 .92em Alegreya; }
.dado { display: flex; gap: .8mm; margin: 2mm 0 2.6mm; } .dado div { display: grid; justify-items: center; padding: 2.2mm 0; background: #e6e9ec; border-radius: 1mm; } .dado b { font-size: 16pt; line-height: 1.1; } .dado span { font-size: 9.6pt; } .dado .t0 { background: #2c3138; color: #fff; } .dado .t0 b { font-size: 11.5pt; line-height: 1.6; } .dado .t2 { background: #ecdcb8; } .dado .t3 { background: #dcb766; } .dado .t4 { background: var(--lacre); color: #fff; }
.modo { display: flex; align-items: center; gap: 3mm; margin: 1mm 0; }
.ficha { display: inline-grid; place-items: center; flex: none; width: 8.4mm; height: 9.4mm; vertical-align: middle; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: #3a4048; color: #fff; } .icono { width: 5.4mm; height: 5.4mm; } .icono path { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.f-fuego { background: #b8480f; } .f-agua { background: #22609c; } .f-tierra { background: #6b5124; } .f-aire { background: #4d7f86; } .f-luz { background: #b98a12; } .f-oscuridad { background: #2a2540; } .f-vapor { background: #7b858e; } .f-lodo { background: #54452f; } .f-incendio { background: #d06a00; } .f-lava { background: #8e1f12; } .f-escarcha { background: #3f7fae; } .f-polvo { background: #96835c; } .f-eclipse { background: #14121f; }
.f-herido { background: #9c1f2a; } .f-veneno { background: #4c6b1f; } .f-curar { background: #2d7552; } .f-sigilo { background: #4b4a63; } .f-ventaja { background: #a8780f; } .f-desventaja { background: #5a5f66; } .f-aturdido { background: #7a4c8c; } .f-inmovil { background: #6d5a3a; } .f-silencio { background: #33386b; }
.combos { margin-top: 3.4mm; } .combos article { display: grid; grid-template-columns: 45mm 1fr; align-items: center; padding: 1.7mm 0; border-bottom: .2mm solid var(--linea); } .suma { display: flex; align-items: center; gap: 1.6mm; } .suma i { color: var(--gris); font-size: 13pt; } .combos p { line-height: 1.32; }
.estados { display: grid; grid-template-columns: 1fr 1fr; gap: 0 9mm; margin-top: 3mm; } .estados article { display: flex; gap: 3.4mm; padding: 2.2mm 0; border-bottom: .2mm solid var(--linea); } .estados .ficha { width: 11mm; height: 12.4mm; } .estados .icono { width: 7mm; height: 7mm; } .estados p { line-height: 1.32; font-size: 10.6pt; }
.niveles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm; margin: 3mm 0; } .niveles > div { display: grid; justify-items: center; align-content: start; text-align: center; padding: 2.6mm 2mm; background: #f3f0e8; border-radius: 1.5mm; } .niveles b { font: 400 15pt Fell; } .niveles p { font-size: 10pt; line-height: 1.25; min-height: 8.6mm; margin-top: .6mm; } .niveles strong { font-size: 17pt; line-height: 1.1; } .arcos { width: 13mm; } .arcos path { fill: none; stroke-width: 2.6; } .arcos .si { stroke: #c98a16; } .arcos .no { stroke: #c3c7cb; stroke-width: 1.4; }
.voz td { padding-block: .8mm; } .voz .ficha { width: 7mm; height: 7.8mm; } .voz .icono { width: 4.6mm; height: 4.6mm; } .voz h2 { margin-top: 3.6mm; } .voz li + li { margin-top: .3mm; }
.pal { font: 14.5pt Fell; color: #7a5206; } .lexico { table-layout: fixed; } .lexico td { padding-block: .8mm; } .todos i { display: block; white-space: nowrap; font-size: 11pt; } .todos span { font-weight: 700; } .todos td { padding-block: .8mm; }
.vistas { display: grid; grid-template-columns: 1fr 1fr; gap: 9mm; margin: 3mm 0; } figcaption { margin-top: 1mm; font-size: 10.2pt; line-height: 1.3; } .mapita { width: 100%; } polygon { fill: #fff; stroke: #8b949d; stroke-width: .05; } polygon.muro { fill: #cfd4d8; } .lapida { fill: #626b74; } .heroe { fill: #33386b; } .rival { fill: var(--lacre); } svg text { font: 700 .7px Alegreya; fill: #fff; text-anchor: middle; } line { stroke-width: .13; } line.libre { stroke: #2d7552; } line.tapada { stroke: #b3261e; stroke-dasharray: .3 .2; }
.mapa { display: block; width: 138mm; margin: 3mm auto 1mm; } .mapa text { font-size: .52px; fill: #333b44; } polygon.salida { fill: #e1e6f4; } polygon.altar { fill: #f6e2b4; } .tumba { fill: none; stroke: var(--lacre); stroke-width: .09; } .leyenda { display: flex; justify-content: center; gap: 5mm; font-size: 9.4pt; color: var(--gris); margin-bottom: 3mm; } .leyenda span::before { content: ''; display: inline-block; width: 3mm; height: 3mm; margin-right: 1.3mm; vertical-align: -.3mm; border: .25mm solid #8b949d; } .c-salida::before { background: #e1e6f4; } .c-muro::before { background: #626b74; } .c-tumba::before { border-color: var(--lacre) !important; } .c-altar::before { background: #f6e2b4; }
.descansos { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; margin: 3mm 0; } .descansos > div { padding: 3.4mm 4mm; background: #f3f0e8; border-radius: 1.5mm; } .descansos ol { margin-top: 1.4mm; }
.rival { margin-top: 3.2mm; fill: none; } .rival small { font-family: Alegreya; } .acciones { font-size: 10pt; line-height: 1.28; } .acciones th { width: 34mm; color: var(--tinta) !important; font-size: 10pt !important; } .acciones td, .acciones th { padding-block: .75mm; vertical-align: top; } .ini { width: 15mm; color: var(--lacre); font-weight: 700; white-space: nowrap; }
circle.rival { fill: var(--lacre); }
.ref h2 { margin-top: 3.4mm; } .ref td, .ref th { padding-block: .8mm; } .ref tr:first-child > th { font-size: inherit; color: inherit; } .mini .ficha { width: 7mm; height: 7.8mm; margin-right: .8mm; } .mini .icono { width: 4.6mm; height: 4.6mm; } .mini td:first-child { width: 1%; white-space: nowrap; }
.portada { padding: 0; display: flex; flex-direction: column; justify-content: space-between; align-items: center; background: #0c1a20 center / cover; color: #efe6d4; text-align: center; } .portada::before { content: ''; position: absolute; inset: 0; background: linear-gradient(#04090dcc, #04090d55 30%, #04090d22 55%, #04090df2 88%); } .portada > * { position: relative; } .portada img { width: 144mm; margin-top: 18mm; } .portada div { margin-bottom: 26mm; } .portada h1 { font-size: 34pt; color: inherit; margin-bottom: 2mm; } .portada p { font-size: 13pt; color: #cfc6b4; }
`;

const salida = resolve('impresion/manual-de-reglas.pdf');
const navegador = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!navegador) throw new Error('Se necesita Chrome o Edge para crear el PDF');
const temporal = mkdtempSync(join(tmpdir(), 'manual-')), antes = Date.now();
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Mist &amp; Blood: manual de reglas y mecánicas</title><style>${css}</style>${contenido}</html>`;
writeFileSync(join(temporal, 'hoja.html'), html);
if (process.env.HTML) writeFileSync(process.env.HTML, html); // para revisar cada hoja en pantalla
spawnSync(navegador, ['--headless=new', `--user-data-dir=${join(temporal, 'perfil')}`, '--no-pdf-header-footer', '--virtual-time-budget=5000', '--allow-file-access-from-files', `--print-to-pdf=${salida}`, pathToFileURL(join(temporal, 'hoja.html')).href], { stdio: 'ignore' });
rmSync(temporal, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (!existsSync(salida) || statSync(salida).mtimeMs < antes - 2000) throw new Error('No se pudo crear el PDF. Si lo tienes abierto, ciérralo');
console.log(`Listo: ${salida}, ${numero} hojas`);
