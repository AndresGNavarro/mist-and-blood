// Juega muchas partidas de la prueba en papel con jugadores automáticos.
// Uso: node pruebas/simular.ts <bandidos|practica|altar> [partidas] [héroe,héroe]
import cartas from '../src/datos/cartas.json' with { type: 'json' };
import datosHeroes from '../src/datos/heroes.json' with { type: 'json' };
import tipos from '../src/datos/enemigos.json' with { type: 'json' };
import misiones from '../src/datos/misiones.json' with { type: 'json' };
import reglas from '../src/datos/reglas.json' with { type: 'json' };
import type { Accion } from '../src/reglas/acciones.ts';
import type { AccionEnemiga } from '../src/reglas/enemigos.ts';
import { danoDe, leerDado, trasEscudo, type Raiz } from '../src/reglas/combate.ts';
import { costo, danoDeTerreno, type Elemento, type Terreno } from '../src/reglas/elementos.ts';
import { TerrenosSimulador, type Ficha } from './terrenosSimulador.ts';
import { SIMPLES } from '../src/reglas/losetas.ts';
import { dar, estadoDeTirada, estados, modo, sanar, terminarTurno, tirarConEstados, type Estados } from '../src/reglas/estados.ts';
import { rectas } from '../src/reglas/hexagonos.ts';
import { accionEnNivel, enemigoEnNivel, puestosDe, type Mision, type Rango } from '../src/reglas/misiones.ts';

/** Mejora que se paga retirando un elemento cercano. El vapor sirve como fuego o como agua. */
type Gasto = NonNullable<Accion['gasta']>;
type Carta = { nombre: string; iniciativa: number; superior: Accion; inferior: Accion };
type Clase = keyof typeof datosHeroes;
type Heroe = { clase: Clase; pos: number; vida: number; max: number; escudo: number; espinas: number; mano: Carta[]; usadas: Carta[]; retirado: boolean; levantado: boolean; usos: Map<string, number>; absorbido: number; guardado: number; postura: Carta | null; interpone: boolean; est: Estados; tarde?: boolean; empuje: number; iniciativa: number; enJuego: Carta[]; descansa: boolean; apunta: number; quema: boolean; acecha: Accion | null; atado?: boolean };
type Enemigo = { tipo: keyof typeof tipos; rango: Rango; callado?: boolean; pos: number; vida: number; escudo: number; est: Estados; tarde?: boolean; actuo?: boolean; marca?: { de: Heroe; suma: number } };

const ANCHO = misiones.mapa[0].length, ALTO = misiones.mapa.length, CASILLAS = ANCHO * ALTO;
const letra = (h: number) => misiones.mapa[Math.floor(h / ANCHO)][h % ANCHO];
const casilla = (x: number, y: number) => y * ANCHO + x;
const muro = Array.from({ length: CASILLAS }, (_, h) => letra(h) === '#');
const ALTAR = Array.from({ length: CASILLAS }, (_, h) => h).find((h) => letra(h) === 'A')!;
const TUMBAS = Array.from({ length: CASILLAS }, (_, h) => h).filter((h) => letra(h) === 'T');
const cubo = (h: number) => { const y = Math.floor(h / ANCHO), q = (h % ANCHO) - (y - (y & 1)) / 2; return [q, y, -q - y]; };
const dist = Array.from({ length: CASILLAS }, (_, a) => Array.from({ length: CASILLAS }, (_, b) => { const p = cubo(a), q = cubo(b); return Math.max(...p.map((v, i) => Math.abs(v - q[i]))); }));
const vecinas = Array.from({ length: CASILLAS }, (_, a) => Array.from({ length: CASILLAS }, (_, b) => b).filter((b) => dist[a][b] === 1 && !muro[b]));
const caminos = Array.from({ length: CASILLAS }, (_, a) => recorrer(a, 99, () => false));

function recorrer(desde: number, pasos: number, bloqueada: (h: number) => boolean, frena: (h: number) => boolean = () => false, cuesta: (h: number) => number = () => 1): number[] {
  const d = new Array<number>(CASILLAS).fill(99), cola = [desde];
  d[desde] = 0;
  for (const h of cola) if (d[h] < pasos && (h === desde || !frena(h))) for (const v of vecinas[h]) { const n = d[h] + cuesta(v); if (n < d[v] && n <= pasos && !bloqueada(v)) { d[v] = n; cola.push(v); } }
  return d;
}

/** Las rectas de esquina a esquina entre dos casillas. Las que tocan una lápida se descartan: nunca sirven. */
const celda = (h: number) => ({ x: h % ANCHO, y: Math.floor(h / ANCHO) });
const vistas: number[][][][] = Array.from({ length: CASILLAS }, () => []);
for (let a = 0; a < CASILLAS; a++) for (let b = 0; b <= a; b++) {
  const dentro = (c: { x: number; y: number }) => c.x >= 0 && c.y >= 0 && c.x < ANCHO && c.y < ALTO;
  vistas[a][b] = vistas[b][a] = dist[a][b] < 2 ? [[]] : rectas(celda(a), celda(b)).map((l) => l.filter(dentro).map((c) => casilla(c.x, c.y))).filter((l) => !l.some((h) => muro[h]));
}
const cx = (h: number) => (h % ANCHO) + (Math.floor(h / ANCHO) & 1) / 2, cy = (h: number) => Math.floor(h / ANCHO) * Math.sqrt(0.75);
/** Si `c` queda justo detrás de `b` visto desde `a`. */
const detrasDe = (a: number, b: number, c: number) => { const ux = cx(b) - cx(a), uy = cy(b) - cy(a), vx = cx(c) - cx(b), vy = cy(c) - cy(b); return dist[b][c] === 1 && dist[a][c] === dist[a][b] + 1 && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) > 0.86; };

/** Permite ensayar otra preparación sin tocar los datos: CAMBIOS='{"refuerzos":{"cada":2,"tope":4}}' */
const CAMBIOS = JSON.parse(process.env.CAMBIOS ?? '{}') as object;
/** Y otros números en las cartas: CARTAS='{"Amarre":{"superior":{"valor":2}}}' */
for (const [nombre, cambio] of Object.entries(JSON.parse(process.env.CARTAS ?? '{}') as Record<string, Partial<Record<'superior' | 'inferior', object>>>)) for (const c of Object.values(cartas).flat()) if (c.nombre === nombre) { Object.assign(c.superior, cambio.superior); Object.assign(c.inferior, cambio.inferior); }
/** O de los enemigos: ENEMIGOS='{"eco":{"vida":5}}'. Las acciones se cambian por nombre: '{"eco":{"acciones":{"Grito":{"estado":"silencio"}}}}' */
for (const [tipo, { acciones, ...resto }] of Object.entries(JSON.parse(process.env.ENEMIGOS ?? '{}') as Record<string, { acciones?: Record<string, object> }>)) { const t = tipos[tipo as keyof typeof tipos]; Object.assign(t, resto); for (const x of t.acciones) Object.assign(x, acciones?.[x.nombre]); }
const PERFILES = { novato: [0.5, 0.4, 0.1], medio: [0.25, 0.5, 0.25], experto: [0.1, 0.3, 0.6] } as const;
const NIVELES = ['debil', 'normal', 'potente'] as const;
/** Probabilidad de cada resultado del d20 con desventaja, sin nada y con ventaja. */
function probabilidades(caras?: number[]) {
  return Object.fromEntries([-1, 0, 1].map(m => {
    const acumulada = (x: number) => {
      const p = caras ? caras.filter(c => c <= x).length / caras.length : x / 20;
      return m > 0 ? p ** 2 : m < 0 ? 1 - (1 - p) ** 2 : p;
    };
    return [m, reglas.dado.map((t, i) => ({ t, p: acumulada(t.hasta) - acumulada(i ? reglas.dado[i - 1].hasta : 0) }))];
  }));
}
const TIROS = { normal: probabilidades(), bendicion: probabilidades(estados.bendicion.caras), maldicion: probabilidades(estados.maldicion.caras) };
const BONO_VOZ = NIVELES.map((n) => reglas.voz[n]);
/** Lo que vale conservar una carta que se olvida al usarla: guía las decisiones, no es una regla. */
const COSTO_OLVIDO = 1.5;
/** Lo que vale dejar un elemento en el mapa y lo que cuesta gastarlo: también son solo guías. */
const VALOR_ELEMENTO = 0.3;
/** Daño esperado por ronda con el que todavía conviene el descanso largo. */
const PELIGRO_DESCANSO = 1;
/** Cuánto pesa el peligro de una casilla para cada quien, y a qué distancia le gusta estar del enemigo. */
const CAUTELA: Record<Clase, [number, number]> = { baluarte: [0.15, 1], cronista: [0.45, 3], ballestera: [0.45, 3], velada: [0.3, 2] };
/** Cuántas veces ocurre cada efecto; se muestra con -v. */
const efectos = new Map<string, number>();
const anotar = (que: string) => efectos.set(que, (efectos.get(que) ?? 0) + 1);

/** Todo se juega en nivel 1. */
const NIVEL = 1;
/** El escudo propio no se acaba al cerrar la ronda. */
const escudoDe = (e: { tipo: Enemigo['tipo']; rango: Rango }) => enemigoEnNivel(e.tipo, NIVEL, e.rango, 1).escudo;
/** La vida del jefe de los bandidos depende de cuántos héroes juegan. */
const vidaDe = (t: Enemigo['tipo'], heroes: number, elite: boolean): number => (t === 'jefe' ? tipos[t].vidaPorHeroe * heroes : t === 'guardian' && elite ? tipos[t].vidaElite : tipos[t].vida);

function partida(cual: Mision, voz: readonly number[], azar: () => number, grupo: Clase[]) {
  const mision = { ...misiones[cual], ...CAMBIOS } as unknown as { objetivo: string; refuerzos: { cada: number; tope: number } | null; terrenos?: { casilla: [number, number]; elementos: Elemento[] }[] };
  const nuevo = (clase: Clase, pos: number, vida: number): Heroe => ({ clase, pos, vida, max: vida, escudo: 0, espinas: 0, mano: [...cartas[clase]] as Carta[], usadas: [], retirado: false, levantado: false, usos: new Map(), absorbido: 0, guardado: 0, postura: null, interpone: false, est: {}, empuje: 0, iniciativa: 0, enJuego: [], descansa: false, apunta: 0, quema: false, acecha: null });
  const heroes = grupo.map((clase, i) => nuevo(clase, casilla(0, [4, 5, 3, 6, 2][i]), datosHeroes[clase].vida));
  const puestos = puestosDe(cual, grupo.length), banda = puestos.filter((p) => p.tipo === 'bandido').length;
  let enemigos: Enemigo[] = puestos.map(({ tipo, x, y, rango }) => ({ tipo, rango, pos: casilla(x, y), vida: vidaDe(tipo, grupo.length, rango === 'elite'), escudo: escudoDe({ tipo, rango }), est: {} }));
  const suelo = new TerrenosSimulador(), elementos = suelo.casillas;
  const trampas = new Map<number, number>();
  let traicion = false, llamada = false; // las especiales que se voltearon en esta ronda
  let ronda = 0, turno = 0, provocador: Heroe | null = null, caidas = 0, vapores = 0, danoHeroes = 0;
  const vivos = () => heroes.filter((h) => h.vida > 0 && !h.retirado);
  const hay = (h: number, que: Terreno) => suelo.base(h) === que, vapor = (h: number) => hay(h, 'vapor');
  const cuesta = (h: number) => costo(suelo.base(h)), quema = (h: number, quien?: Clase) => (hay(h, 'lava') && danoDeTerreno('lava', quien) > 0) || hay(h, 'incendio');
  /** El polvo quita 1 de alcance a lo que se hace a distancia. */
  const llega = (alcance: number, a: number, b: number) => dist[a][b] <= (alcance > 1 && (hay(a, 'polvo') || hay(b, 'polvo')) ? alcance - 1 : alcance);
  const ve = (a: number, b: number) => dist[a][b] <= 1 || (!vapor(a) && !vapor(b) && vistas[a][b].some((l) => !l.some(vapor)));
  const ocupada = (h: number) => [...enemigos, ...vivos()].some((u) => u.pos === h);
  const aplicarTerreno = (u: Heroe | Enemigo, pos: number, formado?: Terreno) => {
    for (const estado of suelo.aplicar(pos, u.est, formado)) {
      anotar(`${'clase' in u ? 'héroes' : 'enemigos'}: ${estados[estado].nombre} ${formado ? 'al formarse' : 'al entrar'}`);
    }
  };
  /** Reconstruye una ruta mínima únicamente al ejecutar el movimiento. El destino lo resuelve ir o poner. */
  function cruzar(u: Heroe | Enemigo, fin: number, d: number[], tipo: 'normal' | 'carga' | 'huida' = 'normal') {
    if (!elementos.size || fin === u.pos) return;
    const pasos: number[] = [];
    let v = fin;
    while (d[v] > 1 && d[v] < 99) {
      const previo = vecinas[v].find(p => d[p] === d[v] - (tipo === 'normal' ? cuesta(v) : 1)
        && (tipo !== 'carga' || dist[p][fin] + d[p] === d[fin]));
      if (previo === undefined || previo === u.pos) break;
      pasos.push(previo);
      v = previo;
    }
    for (const pos of pasos.reverse()) aplicarTerreno(u, pos);
  }
  const refuerzo = (e: Enemigo) => { enemigos.push(e); aplicarTerreno(e, e.pos); };
  /** Moverse termina la carta persistente. */
  const ir = (h: Heroe, pos: number) => { if (pos === h.pos) return; if (h.postura) { h.usadas.push(h.postura); h.postura = null; } h.pos = pos; aplicarTerreno(h, pos); const arde = danoDeTerreno(suelo.base(pos), h.clase); if (arde) { perder(h, arde); anotar('héroes en la lava'); } };
  /** Vida que se pierde sin que la pare el escudo. */
  const perder = (h: Heroe, n: number) => { if (n >= h.vida && resiste(h)) return; h.vida -= n; danoHeroes += n; if (h.vida <= 0) caer(h); };
  const caer = (h: Heroe) => { caidas++; h.est = {}; if (h.postura) { h.usadas.push(h.postura); h.postura = null; } };
  const curarA = (h: Heroe, n: number) => { h.vida = Math.min(h.max, h.vida + sanar(h.est, n)); };
  const sortear = <T>(op: ReadonlyArray<T>, p: (x: T, i: number) => number): T => { let r = azar(); for (let i = 0; i < op.length; i++) if ((r -= p(op[i], i)) < 0) return op[i]; return op[op.length - 1]; };
  /** Quien salga de su casilla, por gusto o a la fuerza, cae en la trampa que haya en la nueva. */
  const poner = (e: Enemigo, pos: number) => { if (pos === e.pos) return; e.pos = pos; aplicarTerreno(e, pos); const n = trampas.get(pos); if (n) { trampas.delete(pos); anotar('trampas pisadas'); quitar(e, n); } if (hay(pos, 'lava')) { anotar('enemigos en la lava'); quitar(e, 1); } };
  const quitar = (e: Enemigo, n: number) => { e.vida -= n; if (e.vida <= 0) vencer(e); };
  /** Lo que suma la marca de la Ballestera cuando ataca otra persona. */
  const marca = (h: Heroe, e: Enemigo) => (e.marca && e.marca.de !== h ? e.marca.suma : 0);
  /** Todo ataque tira su d20. A distancia contra alguien adyacente se tira con desventaja. */
  const lanzarDado = (est: Estados, estorbo: boolean) => { const estado = estadoDeTirada(est), dado = tirarConEstados(est, estorbo, azar), t = leerDado(dado); if (estado) anotar(`${estados[estado].nombre} d20=${dado}`); if (t.falla) anotar('ataques fallados'); if (t.critico) anotar('críticos'); return t; };
  const atacar = (h: Heroe, e: Enemigo, n: number, lejos = false) => { const m = marca(h, e); if (m) { e.marca = undefined; anotar('marcas aprovechadas'); } herir(e, danoDe(n + m + (e.est.veneno ? reglas.veneno : 0), lanzarDado(h.est, lejos && dist[h.pos][e.pos] === 1))); };
  /** Quien cae sale del mapa. Si es el jefe, los bandidos huyen. */
  const vencer = (e: Enemigo) => { enemigos = enemigos.filter((x) => x !== e && !(e.tipo === 'jefe' && x.tipo === 'bandido')); };
  /** Un ataque: el escudo resta en cada uno y no se gasta. */
  const herir = (e: Enemigo, n: number) => quitar(e, trasEscudo(n, e.escudo));
  const nublar = (h: number) => { if (!vapor(h)) vapores++; suelo.poner(h, 'vapor', ronda, turno); };
  const dejar = (h: number, raiz: string) => {
    const cae = reglas.elementos[raiz as Raiz].deja as Elemento | null;
    if (cae) depositar(h, cae);
  };
  function depositar(h: number, cae: Elemento) {
    const que = suelo.dejar(h, cae, ronda, turno);
    if (!que) return;
    if (que === 'vapor') vapores++;
    anotar(`se forma ${que}`);
    if (que === 'fulgor' || que === 'eclipse') {
      const ocupante = enemigos.find(e => e.pos === h) ?? vivos().find(x => x.pos === h);
      if (ocupante) aplicarTerreno(ocupante, h, que);
    }
    if (que === 'incendio') { const v = [...vecinas[h]].filter((x) => !elementos.has(x) && !vivos().some((y) => y.pos === x)).sort((x, y) => Number(enemigos.some((e) => e.pos === y)) - Number(enemigos.some((e) => e.pos === x)))[0]; if (v !== undefined) suelo.poner(v, 'fuego', ronda, turno); }
    if (que === 'escarcha') { const e = enemigos.find((x) => x.pos === h) ?? vivos().find((x) => x.pos === h); if (e) e.tarde = true; }
  }
  const gastable = (desde: number, { elemento }: Gasto) => suelo.gastable(turno, h => dist[desde][h] <= reglas.gastar.alcance, elemento);
  const gastarElemento = (f: Ficha) => { suelo.quitar(f); anotar('elementos gastados'); };
  /** Olvida cartas para no recibir un golpe. Los jugadores automáticos solo lo hacen si el golpe los tumbaría. */
  function resiste(h: Heroe): boolean {
    const menosUsadas = (cs: Carta[]) => [...cs].sort((x, y) => (h.usos.get(x.nombre) ?? 0) - (h.usos.get(y.nombre) ?? 0));
    const { mano, usadas } = reglas.anular, libres = h.usadas.filter((c) => !h.enJuego.includes(c));
    if (h.mano.length >= mano) { const fuera = menosUsadas(h.mano).slice(0, mano); h.mano = h.mano.filter((c) => !fuera.includes(c)); }
    else if (libres.length >= usadas) { const fuera = menosUsadas(libres).slice(0, usadas); h.usadas = h.usadas.filter((c) => !fuera.includes(c)); }
    else return false;
    anotar('golpes resistidos');
    return true;
  }
  /** El descanso corto olvida una carta usada al azar; el largo deja elegirla. */
  function descansar(h: Heroe, elige: boolean) {
    const gusto = [...h.usadas].sort((x, y) => (h.usos.get(x.nombre) ?? 0) - (h.usos.get(y.nombre) ?? 0));
    let fuera = elige ? gusto[0] : h.usadas[Math.floor(azar() * h.usadas.length)];
    // Pagar vida para perder otra al azar solo conviene si salió una de las favoritas y sobra salud.
    if (!elige && gusto.length > 2 && gusto.indexOf(fuera) >= gusto.length * 0.6 && h.vida > h.max / 2) { h.vida -= reglas.descansoCorto.cambiar; danoHeroes += reglas.descansoCorto.cambiar; anotar('cartas cambiadas en descanso corto'); const otras = h.usadas.filter((c) => c !== fuera); fuera = otras[Math.floor(azar() * otras.length)]; }
    h.mano.push(...h.usadas.filter((c) => c !== fuera)); h.usadas = [];
    if (h.mano.length < 2 && h.postura) { h.mano.push(h.postura); h.postura = null; }
    if (h.mano.length < 2) h.retirado = true;
    anotar(elige ? 'descansos largos' : 'descansos cortos');
  }

  /** Daño que se espera recibir en una casilla: guía las decisiones, no es una regla. */
  const peligro = (h: number) => enemigos.reduce((s, e) => s + (e.tipo !== 'guardian' ? (caminos[e.pos][h] <= (e.tipo === 'jefe' ? 3 : 4) ? { eco: 1.2, bandido: 1.6, jefe: 2.2 }[e.tipo] : 0) : dist[e.pos][h] <= 4 && ve(e.pos, h) ? 3 : 0), 0) / Math.max(1, vivos().length * 0.75);
  const golpeEsperado = (h: Heroe, e: Enemigo, ataque: readonly number[], estorbo = false) => {
    let s = 0;
    const suma = marca(h, e) + (e.est.veneno ? reglas.veneno : 0), tiros = TIROS[estadoDeTirada(h.est) ?? 'normal'][modo(h.est, estorbo)], igual = ataque[0] === ataque[1] && ataque[1] === ataque[2];
    for (let i = igual ? 2 : 0; i < 3; i++) for (const { t, p } of tiros) { const d = Math.max(0, danoDe(ataque[i] + suma, t) - e.escudo); s += (igual ? 1 : voz[i]) * p * (Math.min(d, e.vida) + (d >= e.vida ? 2.5 : 0)); }
    const calla = llamada && !igual && e.tipo === 'jefe' && !e.actuo && !e.callado ? 2.5 * (voz[1] + voz[2]) : 0;
    return calla + s * ((e.tipo === 'guardian' && mision.objetivo === 'altar') || e.tipo === 'jefe' ? 1.15 : 1);
  };
  const contra = (h: Heroe, e: Enemigo, d: number, estorbo = false) => golpeEsperado(h, e, [d, d, d], estorbo);
  const base = (forma: string) => NIVELES.map((n) => reglas.formas[forma as 'tir'][n]);

  /** Aleja al enemigo por la ruta que más conviene. Choca contra lápidas y otros enemigos. */
  function empujar(e: Enemigo, desde: number, pasos: number) {
    const camino: number[] = [];
    let ruta = { fin: e.pos, intermedias: [] as number[], pasos: 0, choca: false, otro: undefined as Enemigo | undefined }, nota = 0;
    const seguir = (pos: number, n: number) => {
      if (n * 0.3 > nota) { nota = n * 0.3; ruta = { fin: pos, intermedias: camino.slice(0, -1), pasos: n, choca: false, otro: undefined }; }
      if (n === pasos) return;
      for (let v = 0; v < CASILLAS; v++) if (dist[pos][v] === 1 && dist[desde][v] > dist[desde][pos]) {
        const otro = enemigos.find((x) => x !== e && x.pos === v), t = 2 + (otro ? 2 : 0) + n * 0.1;
        if (muro[v] || otro) { if (t > nota) { nota = t; ruta = { fin: pos, intermedias: camino.slice(0, -1), pasos: n, choca: true, otro }; } } else if (!ocupada(v)) { camino.push(v); seguir(v, n + 1); camino.pop(); }
      }
    };
    seguir(e.pos, 0);
    return ruta;
  }
  function desplazar(e: Enemigo, ruta: { fin: number; intermedias: number[] }) {
    for (const pos of ruta.intermedias) aplicarTerreno(e, pos);
    poner(e, ruta.fin);
  }
  /** Atrae a un enemigo hacia una casilla. Solo pasa por casillas libres y se detiene en las trampas. */
  function atraer(desde: number, de: number, pasos: number) {
    const intermedias: number[] = [];
    let pos = de;
    for (let i = 0; i < pasos; i++) {
      const v = vecinas[pos].filter((x) => dist[desde][x] < dist[desde][pos] && !ocupada(x)).sort((x, y) => Number(trampas.has(y)) - Number(trampas.has(x)))[0];
      if (v === undefined) break;
      if (pos !== de) intermedias.push(pos);
      pos = v; if (trampas.has(v)) break;
    }
    return { fin: pos, intermedias };
  }
  /** Casillas a las que se llega si cada paso aleja del enemigo más cercano. */
  function huir(desde: number, pasos: number): number[] {
    const d = new Array<number>(CASILLAS).fill(99), cola = [desde], cerca = (v: number) => Math.min(99, ...enemigos.map((e) => dist[v][e.pos]));
    d[desde] = 0;
    for (const h of cola) if (d[h] < pasos) for (const v of vecinas[h]) if (d[v] === 99 && !enemigos.some((e) => e.pos === v) && (!enemigos.length || cerca(v) > cerca(h))) { d[v] = d[h] + 1; cola.push(v); }
    return d;
  }
  const maltrecho = (x: Heroe) => !x.retirado && x.vida <= x.max / 2;
  function enLinea(desde: number, pasos: number): number[] {
    const d = new Array<number>(CASILLAS).fill(99), o = cubo(desde);
    d[desde] = 0;
    for (const u of vecinas[desde]) for (let n = 1, p = cubo(u); n <= pasos; n++) {
      const [q, y] = o.map((v, i) => v + (p[i] - v) * n), x = q + (y - (y & 1)) / 2, h = casilla(x, y);
      if (x < 0 || x >= ANCHO || y < 0 || y >= ALTO || muro[h] || enemigos.some((e) => e.pos === h)) break;
      d[h] = n;
    }
    return d;
  }

  type Jugada = { valor: number; hacer: () => void };
  const nada: Jugada = { valor: 0, hacer: () => {} };
  function mejor(h: Heroe, a: Accion, desde: number, carga = 0): Jugada {
    let m = nada;
    if ((a.quieto && desde !== h.pos) || (a.tipo === 'hechizo' && h.est.silencio)) return m;
    const probar = (valor: number, hacer: () => void) => { if (valor > m.valor) m = { valor, hacer }; };
    const cubrir = (pos: number, n: number) => Math.min(n, peligro(pos)) * 0.95;
    if (a.tipo === 'golpear') for (const e of enemigos) {
      if (dist[desde][e.pos] > (a.alcance ?? 1) || !ve(desde, e.pos)) continue;
      const n = a.valor! + carga + Math.min(a.devuelve ?? 0, h.guardado) + (a.duelo ?? 0) * heroes.filter((x) => x !== h && maltrecho(x)).length, fijo = (x: Enemigo, d: number) => contra(h, x, d);
      if (a.empuja) {
        const { choca, otro, pasos } = empujar(e, desde, a.empuja);
        probar(fijo(e, n + (choca ? a.choque! : 0)) + (otro ? fijo(otro, a.choque!) : 0) + 0.3 * pasos, () => {
          const r = empujar(e, h.pos, a.empuja!);
          desplazar(e, r); anotar(r.choca ? 'choques' : 'empujones');
          atacar(h, e, n + (r.choca ? a.choque! : 0)); if (r.otro) herir(r.otro, a.choque!);
        });
      } else if (a.aturde) probar(fijo(e, n) + (e.vida > n && !e.est.aturdido ? 2 : 0) - (a.olvida ? COSTO_OLVIDO : 0), () => {
        atacar(h, e, n); dar(e.est, 'aturdido'); anotar('aturdidos');
        if (a.olvida) { h.usadas = h.usadas.filter((c) => c.superior !== a); anotar('cartas olvidadas al usarlas'); }
      });
      else if (a.sujeta) probar(fijo(e, n) + (e.vida > n && !e.actuo && e.tipo !== 'guardian' ? (dist[e.pos][desde] > 1 ? 0.9 : 0.4) : 0.2), () => { atacar(h, e, n); dar(e.est, 'inmovil'); anotar('enemigos inmovilizados'); });
      else {
        const golpe = () => { if (a.devuelve && h.guardado) anotar('golpes devueltos'); if (a.duelo && n > a.valor!) anotar('golpes por un aliado herido'); atacar(h, e, n); };
        const otro = a.gasta?.otro && enemigos.find((x) => x !== e && dist[x.pos][e.pos] === 1);
        if (otro && gastable(desde, a.gasta!) !== undefined) probar(fijo(e, n) + fijo(otro, n) - VALOR_ELEMENTO, () => { const de = gastable(h.pos, a.gasta!); golpe(); if (de !== undefined) { gastarElemento(de); atacar(h, otro, n); anotar('cadenas a dos enemigos'); } });
        probar(fijo(e, n), golpe);
        if (a.gasta?.quema && e.vida > n && !e.est.herido && gastable(desde, a.gasta) !== undefined) probar(fijo(e, n) + 0.8 * Math.min(e.vida - n, e.tipo === 'guardian' ? 3 : 2) * reglas.herida - VALOR_ELEMENTO, () => {
          const de = gastable(h.pos, a.gasta!);
          if (de !== undefined) { gastarElemento(de); dar(e.est, 'herido'); anotar('enemigos heridos'); }
          golpe();
        });
      }
    }
    if (a.tipo === 'disparar') for (const e of enemigos) {
      if (!llega(a.alcance! + h.apunta, desde, e.pos) || !ve(desde, e.pos)) continue;
      const n = a.valor! + (a.adelanta && !e.actuo ? a.adelanta : 0), limpio = h.apunta ? { ...e, escudo: 0 } : e, sigue = e.vida > n;
      const fin = a.atrae ? atraer(desde, e.pos, a.atrae).fin : e.pos;
      const extra = (a.marca && sigue && vivos().length > 1 ? 1.1 : 0) + (h.quema && sigue && !e.est.herido ? 0.8 * reglas.herida * 2 : 0) + (trampas.has(fin) && fin !== e.pos ? Math.min(trampas.get(fin)!, Math.max(0, e.vida - n)) + 0.6 : fin !== e.pos ? 0.2 : 0);
      probar(contra(h, limpio, n, dist[desde][e.pos] === 1) + extra, () => {
        if (h.apunta) { e.escudo = 0; h.apunta = 0; anotar('disparos apuntados'); }
        if (a.adelanta && !e.actuo) anotar('disparos adelantados');
        if (h.quema) { h.quema = false; dar(e.est, 'herido'); anotar('enemigos heridos'); }
        atacar(h, e, n, true);
        if (!enemigos.includes(e)) return;
        if (a.marca) e.marca = { de: h, suma: a.marca };
        if (a.atrae) { const v = atraer(h.pos, e.pos, a.atrae); if (v.fin !== e.pos) { anotar('enemigos atraídos'); desplazar(e, v); } }
      });
    }
    if (a.tipo === 'trampa' && trampas.size < 2) for (let v = 0; v < CASILLAS; v++) {
      if (dist[desde][v] > a.alcance! || muro[v] || ocupada(v) || v === desde || trampas.has(v)) continue;
      let s = 0;
      for (const e of enemigos) {
        if (e.tipo === 'guardian' || e.actuo) continue;
        const meta = vivos().map((x) => (x === h ? desde : x.pos)).sort((x, y) => caminos[e.pos][x] - caminos[e.pos][y])[0];
        if (caminos[e.pos][v] + caminos[v][meta] === caminos[e.pos][meta] && caminos[e.pos][v] <= 3 && v !== meta) s += 0.45 * contra(h, e, a.valor!) + 0.3;
      }
      probar(Math.min(s, 2.6), () => { trampas.set(v, a.valor!); anotar('trampas puestas'); });
    }
    if (a.tipo === 'avistar') probar(0.45, () => {
      for (const t of ['jefe', 'guardian', 'bandido', 'eco'] as const) if (enemigos.some((e) => e.tipo === t)) {
        const c = asomar(t), fuerza = (x: AccionEnemiga) => x.golpe + (x.grupo ?? 0) * 0.5 + (x.escudo ?? 0) * 0.6 + x.mover * 0.1 + x.alcance * 0.15;
        if (fuerza(c) > tipos[t].acciones.reduce((s, x) => s + fuerza(x as AccionEnemiga), 0) / tipos[t].acciones.length) { mazos[t].unshift(mazos[t].pop()!); anotar('acciones mandadas al fondo'); }
        break;
      }
    });
    if (a.tipo === 'recargar') {
      const c = h.usadas.filter((x) => x.superior.tipo === 'disparar' && !h.enJuego.includes(x)).sort((x, y) => y.superior.valor! - x.superior.valor!)[0];
      if (c) probar(h.mano.length < 3 ? 1.9 - COSTO_OLVIDO : 0.1, () => { h.usadas = h.usadas.filter((x) => x !== c && x.inferior !== a); h.mano.push(c); anotar('recargas'); });
    }
    if (a.tipo === 'apuntar') probar(0.4, () => { h.apunta = a.valor!; });
    if (a.tipo === 'acechar') probar(enemigos.some((e) => !e.actuo && dist[desde][e.pos] <= 6) ? 1.1 : 0, () => { h.acecha = a; });
    if (a.tipo === 'curar' && a.todos) {
      const juntos = vivos().filter((x) => x !== h && dist[desde][x.pos] === 1), falta = (n: number) => juntos.reduce((s, x) => s + Math.min(n, x.max - x.vida), 0);
      const aliviar = (n: number) => { for (const x of vivos()) if (x !== h && dist[h.pos][x.pos] === 1) curarA(x, n); };
      probar(falta(a.valor!), () => aliviar(a.valor!));
      if (a.gasta && gastable(desde, a.gasta) !== undefined) probar(falta(a.valor! + a.gasta.suma!) - VALOR_ELEMENTO, () => { const de = gastable(h.pos, a.gasta!); if (de !== undefined) gastarElemento(de); aliviar(a.valor! + (de !== undefined ? a.gasta!.suma! : 0)); });
    } else if (a.tipo === 'curar') for (const x of vivos()) if (dist[desde][x.pos] <= 1 || x === h) {
      const aliviar = (n: number) => curarA(x, n);
      probar(Math.min(a.valor!, x.max - x.vida), () => aliviar(a.valor!));
      if (a.gasta && gastable(desde, a.gasta) !== undefined) probar(Math.min(a.valor! + a.gasta.suma!, x.max - x.vida) - VALOR_ELEMENTO, () => { const de = gastable(h.pos, a.gasta!); if (de !== undefined) gastarElemento(de); aliviar(a.valor! + (de !== undefined ? a.gasta!.suma! : 0)); });
    }
    if (a.tipo === 'escudo') probar(cubrir(desde, a.valor!), () => { h.escudo = Math.max(h.escudo, a.valor!); });
    const cerca0 = vivos().filter((x) => x !== h), cerca = cerca0.filter((x) => dist[desde][x.pos] <= (a.alcance ?? 0));
    if (a.tipo === 'guiar') {
      const elegidos = cerca.map((x) => { const d = recorrer(x.pos, a.valor!, (v) => quema(v, x.clase) || enemigos.some((e) => e.pos === v), undefined, cuesta), v = d.map((n, k) => [n, k]).filter(([n, k]) => n < 99 && k !== desde && !ocupada(k)).map(([, k]) => k).sort((p, q) => sitio(x, q) - sitio(x, p))[0]; return { x, v, d, gana: v === undefined ? 0 : sitio(x, v) - sitio(x, x.pos) }; }).filter((g) => g.gana > 0.05).sort((p, q) => q.gana - p.gana).slice(0, a.blancos);
      probar(elegidos.reduce((s, g) => s + g.gana, 0), () => { for (const { x, v, d } of elegidos) if (!ocupada(v)) { cruzar(x, v, d); ir(x, v); anotar('aliados guiados'); } });
    }
    if (a.tipo === 'humear') for (const v of new Set([desde, ...vivos().filter((x) => x !== h).map((x) => x.pos), ...enemigos.filter((e) => e.tipo === 'guardian').map((e) => e.pos)])) {
      if (dist[desde][v] > a.alcance! || vapor(v)) continue;
      const donde = vivos().map((x) => (x === h ? desde : x.pos)), total = () => donde.reduce((s, x) => s + peligro(x), 0), antes = total(), habia = elementos.get(v);
      suelo.poner(v, 'vapor', ronda, turno); const gana = antes - total(); if (habia) elementos.set(v, habia); else elementos.delete(v);
      const ciego = vivos().some((x) => x.pos === v && x !== h && CAUTELA[x.clase][1] > 1) ? 0.6 : 0;
      probar(gana * 0.7 - ciego, () => nublar(v));
    }
    if (a.tipo === 'avivar') {
      const v = [...enemigos.map((e) => e.pos), ...vecinas[desde]].find((x) => dist[desde][x] === 1 && !elementos.has(x));
      if (v !== undefined) probar(0.35, () => { dejar(v, [...h.mano, ...h.usadas].some((c) => c.superior.gasta?.otro) ? 'zarka' : 'nelua'); anotar('elementos avivados'); });
    }
    if (a.tipo === 'ocultar' && cerca0.length) probar(Math.min(1.5, peligro(desde)) * (h.vida <= 5 ? 1 : 0.35), () => { dar(h.est, 'sigilo', true); anotar('veces oculta'); });
    if (a.tipo === 'velar') { const falta = vivos().filter((x) => x !== h && dist[desde][x.pos] === 1).reduce((s, x) => s + Math.min(2, x.max - x.vida), 0); probar(falta * 0.7, () => { h.postura = h.usadas.find((c) => c.inferior === a)!; h.usadas = h.usadas.filter((c) => c !== h.postura); anotar('velas'); }); }
    if (a.tipo === 'traer') for (const x of cerca) {
      const v = vecinas[desde].filter((k) => !ocupada(k)).sort((p, q) => sitio(x, q) - sitio(x, p))[0];
      if (v !== undefined) probar(sitio(x, v) - sitio(x, x.pos), () => { const w = vecinas[h.pos].filter((k) => !ocupada(k)).sort((p, q) => sitio(x, q) - sitio(x, p))[0]; if (w !== undefined) { ir(x, w); anotar('aliados traídos'); } });
    }
    if (a.tipo === 'postura') probar(cubrir(desde, a.valor!) * 2.2 + (peligro(desde) > 0 ? 0.8 : 0), () => { h.postura = h.usadas.find((c) => c.superior === a)!; h.usadas = h.usadas.filter((c) => c !== h.postura); anotar('posturas'); });
    if (a.tipo === 'interponer' && cerca.length) probar(Math.max(...cerca.map((x) => Math.min(2, peligro(x.pos)) * (x.vida <= 6 ? 1 : 0.4))), () => { h.interpone = true; });
    if (a.tipo === 'ventaja' && cerca.length) probar(0.5 * cerca.length, () => { cerca.forEach((x) => dar(x.est, 'ventaja')); anotar('ventajas'); });
    if (a.tipo === 'provocar') { const n = enemigos.filter((e) => dist[desde][e.pos] <= a.alcance!).length, otro = vivos().find((x) => x !== h); probar(otro && otro.vida <= 6 ? n * 1.2 : n * 0.35, () => { provocador = h; }); }
    if (a.tipo === 'hechizo') {
      const raiz = a.raiz!, forma = a.forma!, b = base(forma);
      const alDano = raiz === 'zarka', fuerza = b.map((x, i) => x + (alDano ? BONO_VOZ[i] : 0));
      const lanzar = () => { const nivel = sortear(NIVELES, (_, i) => voz[i]), bono = reglas.voz[nivel]; return { n: reglas.formas[forma as 'tir'][nivel] + (alDano ? bono : 0), bono, firme: nivel !== 'debil' }; };
      /** Un hechizo normal o potente no deja que el jefe llame a su banda. */
      const acallar = (e: Enemigo, firme: boolean) => { if (firme) e.callado = true; };
      const curar = (n: number) => { const x = vivos().filter((y) => y === h || dist[h.pos][y.pos] === 1).sort((p, q) => (q.max - q.vida) - (p.max - p.vida))[0]; curarA(x, n); };
      const empuja = (e: Enemigo, n: number) => { if (!enemigos.includes(e)) return; const ruta = empujar(e, h.pos, n); if (ruta.fin !== e.pos) { desplazar(e, ruta); anotar('empujones'); } };
      /** El bono de la raíz al atacar, aparte del daño. */
      const premiar = (e: Enemigo, bono: number) => { if (raiz === 'nelua') curar(bono); if (raiz === 'dogrum') h.escudo = Math.max(h.escudo, bono); if (raiz === 'fisei' && bono) empuja(e, bono); };
      const deja = raiz === 'palem' ? 0 : VALOR_ELEMENTO;
      const cura = deja + (raiz === 'dogrum' ? cubrir(desde, voz[1] + 2 * voz[2]) : raiz === 'fisei' ? 0.3 * (voz[1] + 2 * voz[2]) : 0) + (raiz === 'nelua' ? 0.7 * Math.min(1, Math.max(0, ...vivos().map((x) => x.max - x.vida))) : 0);
      if (a.recupera) {
        const libres = (x: Heroe) => x.usadas.filter((c) => !x.enJuego.includes(c)), cuantas = [1, 1, 2];
        for (const x of cerca) if (libres(x).length) {
          const total = voz.reduce((s, q, i) => s + q * Math.min(cuantas[i], libres(x).length) * (i ? 1 : 0.8), 0);
          probar(total * (x.mano.length < 2 ? 1.7 : 1.2) - COSTO_OLVIDO + 0.6, () => {
            const i = sortear(NIVELES, (_, k) => voz[k]), nivel = NIVELES.indexOf(i);
            for (let k = 0; k < cuantas[nivel]; k++) { const cs = libres(x), c = nivel ? [...cs].sort((p, q) => (x.usos.get(q.nombre) ?? 0) - (x.usos.get(p.nombre) ?? 0))[0] : cs[Math.floor(azar() * cs.length)]; if (c) { x.usadas = x.usadas.filter((y) => y !== c); x.mano.push(c); anotar('cartas devueltas a un aliado'); } }
            h.usadas = h.usadas.filter((c) => c.superior !== a); anotar('cartas olvidadas al usarlas');
          });
        }
        return m;
      }
      if (a.blancos) {
        const lista = enemigos.filter((e) => llega(a.alcance!, desde, e.pos) && ve(desde, e.pos));
        /** Reparte el daño: primero a quien puede vencer con menos. */
        const repartir = (n: number, es: Enemigo[]) => { const r = new Map<Enemigo, number>(); for (const e of [...es].sort((x, y) => x.vida + x.escudo - y.vida - y.escudo).slice(0, a.blancos)) { const k = Math.min(n, e.vida + e.escudo - marca(h, e)); if (k > 0) r.set(e, k); n -= Math.max(0, k); } const [ultimo] = r.keys(); if (n > 0 && ultimo) r.set(ultimo, r.get(ultimo)! + n); return r; };
        if (lista.length) probar(voz.reduce((s, q, i) => s + q * [...repartir(b[i], lista)].reduce((t, [e, k]) => t + contra(h, e, k, dist[desde][e.pos] === 1), 0), 0), () => {
          const { n, bono, firme } = lanzar(), r = repartir(n, enemigos.filter((e) => llega(a.alcance! + bono, h.pos, e.pos) && ve(h.pos, e.pos)));
          if (r.size > 1) anotar('virotes repartidos');
          for (const [e, k] of r) { acallar(e, firme); atacar(h, e, k, true); }
        });
        return m;
      }
      if (forma === 'tir') for (const e of enemigos) {
        if (!llega(a.alcance!, desde, e.pos) || !ve(desde, e.pos)) continue;
        const cerca1 = dist[desde][e.pos] === 1, detras = a.atraviesa ? enemigos.find((x) => detrasDe(desde, e.pos, x.pos)) : undefined;
        probar(golpeEsperado(h, e, fuerza, cerca1) + cura + (detras ? contra(h, detras, a.atraviesa!) : 0), () => { const { n, bono, firme } = lanzar(), pos = e.pos; acallar(e, firme); if (detras) { herir(detras, a.atraviesa!); anotar('enemigos atravesados'); } atacar(h, e, n, true); premiar(e, bono); dejar(pos, raiz); });
      }
      if (forma === 'vanu') {
        const blancos = enemigos.filter((e) => dist[desde][e.pos] <= 1 + (a.atrae ?? 0));
        const alivio = a.empuja ? blancos.length * 0.25 : a.vela ? (peligro(desde) > 1.5 ? 0.6 : 0.2) : 0;
        if (blancos.length) probar(blancos.reduce((s, e) => s + golpeEsperado(h, e, fuerza), 0) + cura + alivio, () => {
          for (const e of blancos) if (dist[h.pos][e.pos] === 2) { const v = vecinas[e.pos].find((x) => dist[h.pos][x] === 1 && !ocupada(x)); if (v !== undefined) { poner(e, v); anotar('enemigos atraídos'); } }
          const { n, bono, firme } = lanzar();
          for (const e of raiz === 'palem' ? enemigos.filter((x) => dist[h.pos][x.pos] <= 1 + bono) : blancos) if (dist[h.pos][e.pos] <= (raiz === 'palem' ? 1 + bono : 1)) {
            acallar(e, firme); atacar(h, e, n); if (raiz === 'fisei' && bono) empuja(e, bono);
            if (a.empuja && enemigos.includes(e)) { const v = vecinas[e.pos].filter((x) => dist[h.pos][x] > dist[h.pos][e.pos] && !ocupada(x)).sort((x, y) => Number(trampas.has(y)) - Number(trampas.has(x)))[0]; if (v !== undefined) { poner(e, v); anotar('empujones'); } }
          }
          if (raiz !== 'fisei') premiar(blancos[0], bono);
          if (a.vela) nublar(h.pos); else dejar(h.pos, raiz);
        });
      }
      if (forma === 'oma' && a.reparte) {
        const total = Math.min(voz.reduce((s, q, i) => s + q * (b[i] + (raiz === 'dogrum' ? BONO_VOZ[i] : 0)), 0), [h, ...cerca].reduce((s, x) => s + Math.min(4, peligro(x === h ? desde : x.pos)), 0));
        probar(total * 0.95, () => {
          const { n, bono } = lanzar(), partes = new Map(vivos().filter((x) => dist[h.pos][x.pos] <= a.alcance! + bono).map((x) => [x, 0]));
          for (let i = 0; i < n; i++) { const [x, k] = [...partes].sort((p, q) => peligro(q[0].pos) - q[1] - (peligro(p[0].pos) - p[1]))[0]; partes.set(x, k + 1); }
          for (const [x, k] of partes) x.escudo = Math.max(x.escudo, k);
          if ([...partes.values()].filter(Boolean).length > 1) anotar('escudos repartidos');
        });
      } else if (forma === 'oma') for (const x of vivos()) {
        const pos = x === h ? desde : x.pos;
        if (dist[desde][pos] > a.alcance!) continue;
        probar(cubrir(pos, voz.reduce((s, q, i) => s + q * (b[i] + (raiz === 'dogrum' ? BONO_VOZ[i] : 0)), 0)) + cura + (raiz === 'zarka' ? 0.5 : 0) + (a.represalia ?? 0) * 0.6 * Math.min(3, enemigos.filter((e) => caminos[e.pos][pos] <= 4).length), () => { const { n, bono } = lanzar(); x.escudo = Math.max(x.escudo, n - (alDano ? bono : 0) + (raiz === 'dogrum' ? bono : 0)); x.espinas = (alDano ? bono : 0) + (a.represalia ?? 0); x.empuje = raiz === 'fisei' ? bono : 0; if (raiz === 'nelua' && bono) curarA(x, bono); dejar(x.pos, raiz); });
      }
    }
    return m;
  }
  function sitio(h: Heroe, pos: number): number {
    const meta = mision.objetivo === 'altar' && !enemigos.some((e) => e.tipo === 'guardian') ? caminos[pos][ALTAR] * 1.6 : 0;
    const cerca = Math.min(99, ...enemigos.map((e) => caminos[pos][e.pos]));
    const [cautela, lejos] = CAUTELA[h.clase];
    const junto = traicion && enemigos.some((e) => e.tipo === 'bandido' && !e.actuo && caminos[e.pos][pos] <= 5) && vivos().some((x) => x !== h && dist[x.pos][pos] === 1) ? 1.6 : 0;
    return junto - meta - peligro(pos) * cautela - (enemigos.length ? Math.max(0, cerca - lejos) * 0.45 : 0);
  }
  function plan(h: Heroe, a: Carta, b: Carta): Jugada {
    const sup = a.superior, inf = b.inferior;
    if (h.est.inmovil && ['mover', 'lapida', 'cambiar'].includes(inf.tipo)) return { valor: mejor(h, sup, h.pos).valor + sitio(h, h.pos), hacer: () => mejor(h, sup, h.pos).hacer() };
    if (inf.tipo === 'cambiar') {
      const quieto = mejor(h, sup, h.pos), x = vivos().find((y) => y !== h && dist[h.pos][y.pos] <= inf.alcance!), solo = { valor: quieto.valor + sitio(h, h.pos), hacer: quieto.hacer };
      if (!x) return solo;
      const cambio = sitio(h, x.pos) + sitio(x, h.pos) - sitio(x, x.pos), cambiar = () => { const pos = h.pos; ir(h, x.pos); ir(x, pos); anotar('cambios de lugar'); };
      const antes = { valor: mejor(h, sup, x.pos).valor + cambio, hacer: () => { cambiar(); mejor(h, sup, h.pos).hacer(); } }, despues = { valor: quieto.valor + cambio, hacer: () => { quieto.hacer(); cambiar(); } };
      return [solo, antes, despues].sort((p, q) => q.valor - p.valor)[0];
    }
    if (inf.tipo === 'apuntar' && sup.tipo === 'disparar' && !h.apunta) {
      const x = mejor(h, sup, h.pos); h.apunta = inf.valor!; const y = mejor(h, sup, h.pos); h.apunta = 0;
      const s = sitio(h, h.pos);
      return x.valor + 0.4 >= y.valor ? { valor: x.valor + 0.4 + s, hacer: () => { mejor(h, sup, h.pos).hacer(); h.apunta = inf.valor!; } } : { valor: y.valor + s, hacer: () => { h.apunta = inf.valor!; mejor(h, sup, h.pos).hacer(); } };
    }
    if (inf.tipo !== 'mover' && inf.tipo !== 'lapida') { const x = mejor(h, sup, h.pos), y = mejor(h, inf, h.pos); return { valor: x.valor + y.valor + sitio(h, h.pos), hacer: () => { mejor(h, sup, h.pos).hacer(); mejor(h, inf, h.pos).hacer(); } }; }
    const conEnemigo = (v: number) => enemigos.some((e) => e.pos === v), evita = (v: number) => quema(v, h.clase) || conEnemigo(v);
    const d = inf.tipo === 'lapida' ? dist[h.pos].map((n, v) => (v === h.pos ? 0 : n <= inf.alcance! && !muro[v] && muro.some((x, k) => x && dist[k][v] === 1) ? 1 : 99))
      : inf.aleja ? huir(h.pos, inf.valor!) : inf.vapor && vapor(h.pos) ? recorrer(h.pos, inf.vapor, evita, undefined, cuesta) : inf.carga ? enLinea(h.pos, inf.valor!) : recorrer(h.pos, inf.valor!, (v) => quema(v, h.clase) || (!inf.cruza && conEnemigo(v)), undefined, cuesta);
    const aqui = (v: number) => elementos.get(v)?.find(f => f.turno !== turno);
    const gastar = () => { const ficha = aqui(h.pos); if (inf.absorbe && h.vida < h.max && ficha) { gastarElemento(ficha); curarA(h, inf.absorbe); }
      if (inf.abriga) for (const x of vivos()) if (x !== h && dist[h.pos][x.pos] === 1) { x.escudo = Math.max(x.escudo, inf.abriga); h.escudo = Math.max(h.escudo, inf.abriga); anotar('escudos por estar juntos'); break; }
      if (inf.gasta?.quema && !h.quema) { const de = gastable(h.pos, inf.gasta); if (de !== undefined) { gastarElemento(de); h.quema = true; } } };
    const llevado = inf.lleva ? vivos().find((x) => x !== h && dist[h.pos][x.pos] === 1) : undefined;
    const llevar = (v: number) => (llevado ? vecinas[v].filter((k) => k !== v && (!ocupada(k) || k === h.pos || k === llevado.pos)).sort((p, q) => sitio(llevado, q) - sitio(llevado, p))[0] : undefined);
    const mover1 = (v: number) => { const k = v === h.pos ? undefined : llevar(v);
      if (inf.tipo !== 'lapida') cruzar(h, v, d, inf.carga ? 'carga' : inf.aleja ? 'huida' : 'normal');
      ir(h, v); if (k !== undefined && sitio(llevado!, k) > sitio(llevado!, llevado!.pos)) { ir(llevado!, k); anotar('aliados llevados'); } gastar(); };
    const extra = (v: number) => { const k = v === h.pos ? undefined : llevar(v);
      return (k !== undefined ? Math.max(0, sitio(llevado!, k) - sitio(llevado!, llevado!.pos)) : 0) + (inf.abriga ? Math.max(0, ...vivos().filter((x) => x !== h && dist[v][x.pos] === 1).map((x) => 0.6 * Math.min(1, peligro(x.pos)) + 0.6 * Math.min(1, peligro(v)))) : 0) + (inf.gasta?.quema && !h.quema && gastable(v, inf.gasta) !== undefined ? 0.5 : 0); };
    let m: Jugada = { valor: -1e9, hacer: () => {} };
    const quieto = mejor(h, sup, h.pos);
    for (let v = 0; v < CASILLAS; v++) {
      if (d[v] === 99 || conEnemigo(v) || heroes.some((x) => x !== h && x.vida > 0 && !x.retirado && x.pos === v)) continue;
      const carga = v === h.pos ? 0 : inf.carga ?? 0, antes = mejor(h, sup, v, carga);
      const s = sitio(h, v) + extra(v) - (h.postura && v !== h.pos ? 0.8 : 0) + (inf.absorbe && aqui(v) ? Math.min(inf.absorbe, h.max - h.vida) * 0.95 : 0);
      if (antes.valor + s > m.valor) m = { valor: antes.valor + s, hacer: () => { mover1(v); mejor(h, sup, v, carga).hacer(); } };
      if ((sup.tipo !== 'postura' || v === h.pos) && quieto.valor + s > m.valor) m = { valor: quieto.valor + s, hacer: () => { quieto.hacer(); if (!conEnemigo(v)) mover1(v); else gastar(); } };
    }
    return m;
  }
  /** Cualquier mitad superior sirve de golpe básico y cualquier inferior de movimiento básico. Se omiten las que ya son mejores. */
  const { golpear, mover } = reglas.basicas;
  const opciones = (a: Carta, b: Carta): [Carta, Carta, number][] => {
    const arriba = { ...a, superior: { tipo: 'golpear', valor: golpear } as Accion }, abajo = { ...b, inferior: { tipo: 'mover', valor: mover } as Accion };
    const conGolpe = a.superior.tipo !== 'golpear' || a.superior.olvida || a.superior.valor! < golpear, conPaso = b.inferior.tipo !== 'mover' || b.inferior.carga || b.inferior.aleja;
    return [[a, b, 0], ...(conGolpe ? [[arriba, b, 1]] : []), ...(conPaso ? [[a, abajo, 1]] : []), ...(conGolpe && conPaso ? [[arriba, abajo, 2]] : [])] as [Carta, Carta, number][];
  };
  const mejorPlan = (h: Heroe, a: Carta, b: Carta) => {
    let m: Jugada = { valor: -1e9, hacer: () => {} };
    for (const [x, y, basicas] of [...opciones(a, b), ...opciones(b, a)]) {
      const p = plan(h, x, y);
      if (p.valor > m.valor + 1e-9) m = { valor: p.valor, hacer: () => { for (let i = 0; i < basicas; i++) anotar('acciones básicas'); p.hacer(); } };
    }
    return m;
  };

  const mazos = Object.fromEntries(Object.keys(tipos).map((k) => [k, [] as AccionEnemiga[]])) as Record<Enemigo['tipo'], AccionEnemiga[]>;
  const asomar = (t: Enemigo['tipo']) => { const c = robar(t); mazos[t].push(c); return c; };
  const robar = (t: Enemigo['tipo']) => { if (!mazos[t].length) mazos[t] = [...tipos[t].acciones].map((c) => [azar(), c] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]); return mazos[t].pop()!; };

  const tumbaCerca = (hs: Heroe[]) => [...TUMBAS].sort((x, y) => Math.min(...hs.map((h) => dist[x][h.pos]), 99) - Math.min(...hs.map((h) => dist[y][h.pos]), 99))[0];
  /** Cada bandido avanza y golpea; si falta alguno, llega otro. */
  function llamar({ mover, golpe }: { mover: number; golpe: number }): void {
    const quedan = enemigos.filter((x) => x.tipo === 'bandido');
    for (const x of quedan) if (enemigos.includes(x)) turnoEnemigo(x, { nombre: 'Llamado', iniciativa: 0, mover, golpe, alcance: 1 });
    const pos = tumbaCerca(vivos());
    if (quedan.length < banda && !ocupada(pos)) { refuerzo({ tipo: 'bandido', rango: 'normal', pos, vida: tipos.bandido.vida, escudo: 0, est: {}, actuo: true }); anotar('bandidos que llegan'); }
  }
  function turnoEnemigo(e: Enemigo, c: AccionEnemiga): void {
    if (c.voz && e.est.silencio) { anotar('gritos silenciados'); return; }
    if (c.llama) { anotar(e.callado ? 'llamados que calló un hechizo' : 'llamados a la banda'); if (!e.callado) llamar(c.llama); return; }
    const blancos = vivos().filter((h) => !h.est.sigilo); // a quien está en sigilo no lo pueden elegir ni golpear
    if (!blancos.length) return;
    const p = provocador as Heroe | null;
    const blanco = p && blancos.includes(p) && dist[e.pos][p.pos] <= 3 ? p : [...blancos].sort((x, y) => caminos[e.pos][x.pos] - caminos[e.pos][y.pos] || x.iniciativa - y.iniciativa)[0];
    const firme = vivos().find((h) => h.postura?.superior.tipo === 'postura');
    const alcanza = (pos: number) => llega(c.alcance, pos, blanco.pos) && ve(pos, blanco.pos);
    if (!alcanza(e.pos) && c.mover && !e.est.inmovil) {
      const andar = (rodea: boolean) => recorrer(e.pos, c.mover, (v) => (rodea && quema(v)) || vivos().some((h) => h.pos === v), (v) => !!firme && dist[v][firme.pos] === 1, cuesta);
      const sitios = (x: number[]) => x.map((n, v) => [n, v]).filter(([n, v]) => n < 99 && (v === e.pos || !enemigos.some((x) => x.pos === v)));
      // Rodean la lava y el incendio; solo los cruzan si no hay otra manera de acercarse.
      let d = andar(true), libres = sitios(d);
      if (!libres.some(([, v]) => alcanza(v) || caminos[v][blanco.pos] < caminos[e.pos][blanco.pos])) { d = andar(false); libres = sitios(d); }
      const fin = (libres.filter(([, v]) => alcanza(v)).sort((x, y) => x[0] - y[0])[0] ?? libres.sort((x, y) => caminos[x[1]][blanco.pos] - caminos[y[1]][blanco.pos] || x[0] - y[0])[0])[1], de = e.pos;
      // Los enemigos no esquivan las trampas: si una está en el camino más corto, se detienen ahí.
      const pisa = (v: number): number | undefined => { if (v === de) return undefined; for (const u of vecinas[v]) if (d[u] === d[v] - cuesta(v)) { const t = pisa(u); if (t !== undefined) return t; } return trampas.has(v) && !enemigos.some((x) => x !== e && x.pos === v) ? v : undefined; };
      const destino = trampas.size ? pisa(fin) ?? fin : fin;
      cruzar(e, destino, d);
      poner(e, destino);
      if (!enemigos.includes(e)) return;
      if (e.pos !== de) { const t = vivos().find((h) => h.acecha && llega(h.acecha.alcance! + h.apunta, h.pos, e.pos) && ve(h.pos, e.pos)); if (t) { const n = t.acecha!.valor!; t.acecha = null; if (t.apunta) { e.escudo = 0; t.apunta = 0; } anotar('disparos al acecho'); atacar(t, e, n, true); if (!enemigos.includes(e)) return; } }
    }
    if (!alcanza(e.pos)) return;
    const aislado = !vivos().some((x) => x !== blanco && dist[x.pos][blanco.pos] === 1), otros = c.todos ? blancos.filter((x) => x !== blanco && dist[x.pos][e.pos] === 1) : [];
    if (c.solo) anotar(aislado ? 'a traición contra alguien solo' : 'a traición contra alguien acompañado');
    const n = c.golpe + (aislado ? c.solo ?? 0 : 0) + (c.grupo && enemigos.some((x) => x !== e && x.tipo === 'eco' && dist[x.pos][blanco.pos] === 1) ? c.grupo : 0);
    let recibe = blanco;
    const g = vivos().find((h) => h.interpone && h !== blanco && dist[h.pos][blanco.pos] <= 2);
    if (g && g.vida > n && (g.vida + g.escudo > blanco.vida || n >= 3)) {
      const junto = dist[g.pos][blanco.pos] === 1 ? g.pos : vecinas[blanco.pos].find((v) => dist[g.pos][v] === 1 && !ocupada(v));
      if (junto !== undefined) { ir(g, junto); g.interpone = false; recibe = g; anotar('golpes recibidos por un aliado'); }
    }
    const pega = danar(recibe, n, e, c.alcance > 1);
    for (const x of otros) if (x !== recibe && x.vida > 0) { danar(x, c.golpe, e); anotar('golpes de más por el tajo ancho'); }
    if (!pega || recibe.vida <= 0 || e.est.silencio) return; // silenciado, sus golpes no llevan efecto
    if (c.atrae) llevar(recibe, c.atrae, (de, a) => dist[a][e.pos] < dist[de][e.pos], 'héroes arrastrados');
    if (c.empuja) llevar(recibe, c.empuja, (de, a) => dist[a][e.pos] > dist[de][e.pos], 'héroes empujados');
    if (c.ata) { dar(recibe.est, 'inmovil'); recibe.atado = true; anotar('héroes atados'); }
    if (c.estado) { dar(recibe.est, c.estado); anotar(`héroes: ${c.estado}`); }
  }
  function actuar(e: Enemigo, carta: AccionEnemiga): void {
    const c = accionEnNivel(e.tipo, carta, NIVEL, e.rango);
    if (e.est.herido) { quitar(e, reglas.herida); anotar('heridas que sangran'); if (!enemigos.includes(e)) { anotar('vencidos por la herida'); return; } }
    e.escudo += c.escudo ?? 0;
    if (e.est.aturdido) anotar('turnos enemigos perdidos'); else turnoEnemigo(e, c);
    e.actuo = true; if (hay(e.pos, 'incendio')) dar(e.est, 'herido');
    terminarTurno(e.est);
  }
  /** Mueve a la fuerza a un héroe, casilla por casilla, mientras haya lugar. */
  function llevar(h: Heroe, pasos: number, sirve: (de: number, a: number) => boolean, que: string): void {
    let pos = h.pos;
    for (let i = 0; i < pasos; i++) {
      const siguiente = vecinas[pos].find(v => sirve(pos, v) && !ocupada(v));
      if (siguiente === undefined) break;
      if (pos !== h.pos) aplicarTerreno(h, pos);
      pos = siguiente;
    }
    if (pos !== h.pos) { ir(h, pos); anotar(que); }
  }
  /** Le quita vida a un héroe. Devuelve falso si anuló el golpe. */
  function danar(recibe: Heroe, golpe: number, e: Enemigo, lejos = false): boolean {
    const n = danoDe(golpe + (recibe.est.veneno ? reglas.veneno : 0), lanzarDado(e.est, lejos && dist[e.pos][recibe.pos] === 1)), a = Math.min(recibe.escudo, n);
    if (recibe.escudo > 0 && recibe.espinas) { quitar(e, recibe.espinas); anotar('represalias'); }
    if (recibe.escudo > 0 && recibe.empuje && enemigos.includes(e)) { desplazar(e, empujar(e, recibe.pos, recibe.empuje)); }
    recibe.absorbido += a;
    if (n - a >= recibe.vida && resiste(recibe)) return false;
    recibe.vida -= n - a; danoHeroes += n - a;
    if (recibe.vida <= 0) caer(recibe);
    return true;
  }
  /** Lo que pasa al empezar el turno de un héroe. Devuelve falso si no puede seguir. */
  function empezar(h: Heroe): boolean {
    if (h.vida <= 0) return false;
    h.guardado = h.absorbido; h.escudo = h.espinas = h.empuje = h.absorbido = 0; h.interpone = false; h.acecha = null;
    if (h.est.herido) { anotar('heridas que sangran'); perder(h, reglas.herida); }
    if (h.vida <= 0) return false;
    if (h.atado && vivos().some((x) => x !== h && dist[x.pos][h.pos] === 1)) { delete h.est.inmovil; anotar('atados que soltó un aliado'); }
    h.atado = false;
    const v = vivos().find((x) => x !== h && x.postura?.inferior.tipo === 'velar' && dist[x.pos][h.pos] === 1);
    if (v && (h.vida < h.max || h.est.herido || h.est.veneno)) { curarA(h, v.postura!.inferior.valor!); anotar('curas por velar'); }
    return true;
  }

  while (ronda < 25) {
    ronda++; turno++; provocador = null; traicion = llamada = false; for (const e of enemigos) e.actuo = e.callado = false;
    // Las primeras misiones no generan luz ni oscuridad. CAMBIOS permite ensayarlas sin alterar sus mazos.
    if (ronda === 1) for (const { casilla: [x, y], elementos: iniciales } of mision.terrenos ?? []) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= ANCHO || y < 0 || y >= ALTO || muro[casilla(x, y)]) throw new Error(`Casilla de terreno inválida: ${x},${y}`);
      for (const cae of iniciales) {
        if (!SIMPLES.includes(cae)) throw new Error(`Elemento desconocido: ${cae}`);
        depositar(casilla(x, y), cae);
      }
    }
    const turnos: { iniciativa: number; de?: Heroe; hacer: () => void }[] = [];
    for (const h of vivos()) {
      h.guardado = h.absorbido; h.enJuego = [];
      if (h.descansa) {
        h.descansa = false; h.iniciativa = reglas.descansoLargo.iniciativa;
        turnos.push({ iniciativa: h.iniciativa, de: h, hacer: () => {
          if (!empezar(h)) return;
          descansar(h, true);
          curarA(h, reglas.descansoLargo.cura);
          if (h.postura?.superior.tipo === 'postura') h.escudo = h.postura.superior.valor!;
        } });
        continue;
      }
      let elegido: [Carta, Carta] | null = null, valor = -1e9;
      for (let i = 0; i < h.mano.length; i++) for (let j = i + 1; j < h.mano.length; j++) { const v = mejorPlan(h, h.mano[i], h.mano[j]).valor + azar() * 0.05; if (v > valor) { valor = v; elegido = [h.mano[i], h.mano[j]]; } }
      const [a, b] = elegido!;
      h.mano = h.mano.filter((c) => c !== a && c !== b); h.usadas.push(a, b); h.enJuego = [a, b]; h.iniciativa = Math.min(a.iniciativa, b.iniciativa);
      for (const c of [a, b]) h.usos.set(c.nombre, (h.usos.get(c.nombre) ?? 0) + 1);
      turnos.push({ iniciativa: h.iniciativa, de: h, hacer: () => {
        h.enJuego = [];
        if (!empezar(h)) return;
        if (h.est.aturdido) { anotar('turnos de héroe perdidos'); return; }
        const caido = heroes.find((x) => x !== h && x.vida <= 0 && !x.levantado);
        const canto = [a, b].find((c) => c.superior.revive);
        if (caido && canto && !h.est.silencio && dist[h.pos][caido.pos] <= canto.superior.alcance!) {
          caido.vida = Math.min(caido.max, (() => { const k = sortear(NIVELES, (_, i) => voz[i]); return reglas.formas.oma[k] + reglas.voz[k]; })()); caido.levantado = true; anotar('aliados levantados con agua'); dejar(caido.pos, 'nelua');
          const { valor, hacer } = plan(h, { ...canto, superior: { tipo: 'nada' } }, canto === a ? b : a); if (valor > -1e8) hacer();
          return;
        }
        const alza = [a, b].find((c) => c.inferior.levanta); // sin una carta que lo diga, quien cae queda fuera
        if (caido && alza) {
          const d = recorrer(h.pos, h.est.inmovil ? 0 : alza.inferior.valor!, (v) => quema(v, h.clase) || enemigos.some((e) => e.pos === v), undefined, cuesta), junto = [h.pos, ...vecinas[caido.pos]].filter((v) => d[v] < 99 && dist[v][caido.pos] === 1 && (v === h.pos || !ocupada(v)));
          if (junto.length) { cruzar(h, junto[0], d); ir(h, junto[0]); caido.vida = reglas.levantar; caido.levantado = true; anotar('aliados levantados con la campanada'); mejor(h, (alza === a ? b : a).superior, h.pos).hacer(); return; }
        }
        mejorPlan(h, a, b).hacer();
        if (h.postura?.superior.tipo === 'postura') h.escudo = Math.max(h.escudo, h.postura.superior.valor!);
      } });
    }
    for (const t of ['bandido', 'jefe', 'eco', 'guardian'] as const) if (enemigos.some((e) => e.tipo === t)) {
      const c = robar(t); traicion ||= !!c.solo; llamada ||= !!c.llama;
      turnos.push({ iniciativa: c.iniciativa, hacer: () => { for (const e of [...enemigos]) if (e.tipo === t && enemigos.includes(e)) {
        if (e.tarde) { e.tarde = false; anotar('enemigos demorados por la escarcha'); turnos.push({ iniciativa: 100, hacer: () => { if (enemigos.includes(e)) actuar(e, c); } }); } else actuar(e, c); } } });
    }
    for (const t of turnos.sort((x, y) => x.iniciativa - y.iniciativa)) {
      turno++;
      if (t.de?.tarde) { t.de.tarde = false; turnos.push({ ...t, iniciativa: 100 }); continue; }
      t.hacer();
      if (t.de && t.de.vida > 0) { if (hay(t.de.pos, 'incendio')) dar(t.de.est, 'herido'); terminarTurno(t.de.est); }
    }

    const enPie = vivos();
    const gana = mision.objetivo === 'vencer' ? !enemigos.length : mision.objetivo === 'jefe' ? !enemigos.some((e) => e.tipo === 'jefe') : !enemigos.some((e) => e.tipo === 'guardian') && enPie.length > 0 && enPie.every((h) => dist[h.pos][ALTAR] <= 1);
    if (enPie.length && gana) return { gana: true, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
    suelo.terminarRonda(ronda);
    for (const e of enemigos) e.escudo = escudoDe(e);
    // Con menos de 2 cartas se descansa. Los jugadores automáticos eligen el largo si les falta vida y no corren peligro.
    for (const h of enPie) if (h.mano.length < 2) {
      if (h.max - h.vida >= reglas.descansoLargo.cura && peligro(h.pos) < PELIGRO_DESCANSO && h.mano.length + h.usadas.length > 2) h.descansa = true;
      else descansar(h, false);
    }
    if (mision.refuerzos && ronda % mision.refuerzos.cada === 0 && enemigos.filter((e) => e.tipo === 'eco').length < mision.refuerzos.tope) {
      const cerca = tumbaCerca(enPie);
      if (![...enemigos, ...enPie].some((u) => u.pos === cerca)) refuerzo({ tipo: 'eco', rango: 'normal', pos: cerca, vida: tipos.eco.vida, escudo: 0, est: {} });
    }
    if (!vivos().length) return { gana: false, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
  }
  return { gana: false, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
}

const opcion = process.argv.slice(2).filter((x) => x !== '-v');
const cual = (opcion[0] ?? 'altar') as Mision, veces = Number(opcion[1] ?? 300), grupo = (opcion[2] ?? 'baluarte,cronista').split(',') as Clase[];
for (const h of grupo) if (!(h in datosHeroes)) throw new Error(`No existe el héroe «${h}». Hay ${Object.keys(datosHeroes).join(', ')}`);
const tabla: Record<string, Record<string, number | string>> = {};
for (const [perfil, voz] of Object.entries(PERFILES)) {
  let s = 12345;
  const azar = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = Array.from({ length: veces }, () => partida(cual, voz, azar, grupo));
  const prom = (f: (x: (typeof r)[0]) => number) => +(r.reduce((a, x) => a + f(x), 0) / veces).toFixed(1), rondas = r.map((x) => x.ronda).sort((a, b) => a - b);
  tabla[perfil] = { 'gana %': Math.round((100 * r.filter((x) => x.gana).length) / veces), rondas: prom((x) => x.ronda), 'rondas p10-p90': `${rondas[Math.floor(veces * 0.1)]}-${rondas[Math.floor(veces * 0.9)]}`, 'daño recibido': prom((x) => x.danoHeroes), caídas: prom((x) => x.caidas), vapores: prom((x) => x.vapores) };
  if (perfil === 'medio' && process.argv.includes('-v')) for (const i of grupo.keys()) { const u: Record<string, number> = {}; for (const x of r) for (const [k, n] of x.usos[i]) u[k] = (u[k] ?? 0) + n / veces; console.log(Object.entries(u).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')); }
}
if (process.argv.includes('-v')) console.log('Por partida:', [...efectos].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / veces / 3).toFixed(2)}`).join(', '));
console.log(grupo.join(' y '), cual, `(${veces} partidas por perfil)`);
console.table(tabla);
