// Juega muchas partidas de la prueba en papel con jugadores automáticos.
// Uso: node pruebas/simular.ts <practica|altar> [partidas]
import cartas from '../src/datos/cartas.json' with { type: 'json' };
import tipos from '../src/datos/enemigos.json' with { type: 'json' };
import misiones from '../src/datos/misiones.json' with { type: 'json' };
import reglas from '../src/datos/reglas.json' with { type: 'json' };

/** Mejora que se paga retirando un elemento cercano. El vapor sirve como fuego o como agua. */
type Gasto = { elemento: 'fuego' | 'agua'; suma?: number; quema?: boolean };
type Accion = { tipo: string; gasta?: Gasto; raiz?: string; forma?: string; alcance?: number; valor?: number; empuja?: number; choque?: number; aturde?: boolean; olvida?: boolean; devuelve?: number; reparte?: boolean; represalia?: number; atrae?: number; carga?: number; absorbe?: number; cruza?: boolean; levanta?: boolean };
type Carta = { nombre: string; iniciativa: number; superior: Accion; inferior: Accion };
type AccionEnemiga = { nombre: string; iniciativa: number; mover: number; golpe: number; alcance: number; grupo?: number; escudo?: number };
type Heroe = { clase: 'cronista' | 'baluarte'; pos: number; vida: number; max: number; escudo: number; espinas: number; mano: Carta[]; usadas: Carta[]; retirado: boolean; levantado: boolean; usos: Map<string, number>; absorbido: number; guardado: number; postura: Carta | null; interpone: boolean; ventaja: boolean; iniciativa: number; enJuego: Carta[]; descansa: boolean };
type Enemigo = { tipo: 'eco' | 'guardian'; pos: number; vida: number; escudo: number; aturdido?: boolean; quemado?: boolean };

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

function recorrer(desde: number, pasos: number, bloqueada: (h: number) => boolean, frena: (h: number) => boolean = () => false): number[] {
  const d = new Array<number>(CASILLAS).fill(99), cola = [desde];
  d[desde] = 0;
  for (const h of cola) if (d[h] < pasos && (h === desde || !frena(h))) for (const v of vecinas[h]) if (d[v] === 99 && !bloqueada(v)) { d[v] = d[h] + 1; cola.push(v); }
  return d;
}

/** Casillas que cruza la regla entre dos centros. Si pasa justo por un borde, basta con que un lado esté libre. */
const lineas = Array.from({ length: CASILLAS }, (_, a) => Array.from({ length: CASILLAS }, (_, b) => {
  const lado = (e: number) => {
    const p = cubo(a), q = cubo(b), n = dist[a][b], r: number[] = [];
    for (let i = 1; i < n; i++) {
      const c = p.map((v, k) => v + ((q[k] - v) * i) / n + [e, 2 * e, -3 * e][k]), m = c.map(Math.round), f = c.map((v, k) => Math.abs(v - m[k]));
      const k = f.indexOf(Math.max(...f)); m[k] = -m[(k + 1) % 3] - m[(k + 2) % 3];
      r.push(casilla(m[0] + (m[1] - (m[1] & 1)) / 2, m[1]));
    }
    return r;
  };
  return [lado(1e-4), lado(-1e-4)];
}));

/** Permite ensayar otra preparación sin tocar los datos: CAMBIOS='{"refuerzos":{"cada":2,"tope":4}}' */
const CAMBIOS = JSON.parse(process.env.CAMBIOS ?? '{}') as object;
const PERFILES = { novato: [0.5, 0.4, 0.1], medio: [0.25, 0.5, 0.25], experto: [0.1, 0.3, 0.6] } as const;
const NIVELES = ['debil', 'normal', 'potente'] as const;
const BONOS = [[0, 0.4], [1, 0.5], [2, 0.1]] as const;
/** Lo que vale conservar una carta que se olvida al usarla: guía las decisiones, no es una regla. */
const COSTO_OLVIDO = 1.5;
/** Lo que vale dejar un elemento en el mapa y lo que cuesta gastarlo: también son solo guías. */
const VALOR_ELEMENTO = 0.3;
/** Daño esperado por ronda con el que todavía conviene el descanso largo. */
const PELIGRO_DESCANSO = 1;
/** Cuántas veces ocurre cada efecto; se muestra con -v. */
const efectos = new Map<string, number>();
const anotar = (que: string) => efectos.set(que, (efectos.get(que) ?? 0) + 1);

function partida(cual: 'practica' | 'altar', voz: readonly number[], azar: () => number) {
  const mision = { ...misiones[cual], ...CAMBIOS } as unknown as { objetivo: string; enemigos: [Enemigo['tipo'], number, number, 'elite'?][]; refuerzos: { cada: number; tope: number } | null };
  const nuevo = (clase: Heroe['clase'], pos: number, vida: number): Heroe => ({ clase, pos, vida, max: vida, escudo: 0, espinas: 0, mano: [...cartas[clase]] as Carta[], usadas: [], retirado: false, levantado: false, usos: new Map(), absorbido: 0, guardado: 0, postura: null, interpone: false, ventaja: false, iniciativa: 0, enJuego: [], descansa: false });
  const heroes = [nuevo('baluarte', casilla(0, 4), 16), nuevo('cronista', casilla(0, 5), 12)];
  let enemigos: Enemigo[] = mision.enemigos.map(([tipo, x, y, rango]) => ({ tipo, pos: casilla(x, y), vida: rango && tipo === 'guardian' ? tipos[tipo].vidaElite : tipos[tipo].vida, escudo: 0 }));
  const elementos = new Map<number, { que: string; hasta: number; turno: number }>();
  let ronda = 0, turno = 0, provocador: Heroe | null = null, caidas = 0, vapores = 0, danoHeroes = 0;
  const vivos = () => heroes.filter((h) => h.vida > 0 && !h.retirado);
  const vapor = (h: number) => elementos.get(h)?.que === 'vapor';
  const ve = (a: number, b: number) => dist[a][b] <= 1 || (!vapor(a) && !vapor(b) && lineas[a][b].some((l) => l.every((h) => !muro[h] && !vapor(h))));
  const ocupada = (h: number) => [...enemigos, ...vivos()].some((u) => u.pos === h);
  /** Moverse termina la carta persistente. */
  const ir = (h: Heroe, pos: number) => { if (pos !== h.pos && h.postura) { h.usadas.push(h.postura); h.postura = null; } h.pos = pos; };
  const sortear = <T>(op: ReadonlyArray<T>, p: (x: T, i: number) => number): T => { let r = azar(); for (let i = 0; i < op.length; i++) if ((r -= p(op[i], i)) < 0) return op[i]; return op[op.length - 1]; };
  const herir = (e: Enemigo, n: number) => { const a = Math.min(e.escudo, n); e.escudo -= a; e.vida -= n - a; if (e.vida <= 0) enemigos = enemigos.filter((x) => x !== e); };
  const dejar = (h: number, raiz: string) => {
    if (raiz === 'palem') return;
    const previo = elementos.get(h)?.que;
    const que = previo && previo !== raiz && previo !== 'vapor' ? 'vapor' : previo === 'vapor' ? 'vapor' : raiz;
    if (que === 'vapor' && previo !== 'vapor') vapores++;
    elementos.set(h, { que, hasta: ronda + 1, turno });
  };
  /** Elemento que se puede gastar desde una casilla: cerca, del tipo que pide la carta y de un turno anterior. El vapor se deja para el final. */
  const gastable = (desde: number, { elemento }: Gasto) => [...elementos].filter(([h, e]) => dist[desde][h] <= reglas.gastar.alcance && e.turno !== turno && (e.que === 'vapor' || e.que === (elemento === 'fuego' ? 'zarka' : 'nelua')))
    .sort(([, x], [, y]) => Number(x.que === 'vapor') - Number(y.que === 'vapor') || x.hasta - y.hasta)[0]?.[0];
  const gastarElemento = (h: number) => { elementos.delete(h); anotar('elementos gastados'); };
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
    const fuera = elige ? [...h.usadas].sort((x, y) => (h.usos.get(x.nombre) ?? 0) - (h.usos.get(y.nombre) ?? 0))[0] : h.usadas[Math.floor(azar() * h.usadas.length)];
    h.mano.push(...h.usadas.filter((c) => c !== fuera)); h.usadas = [];
    if (h.mano.length < 2 && h.postura) { h.mano.push(h.postura); h.postura = null; }
    if (h.mano.length < 2) h.retirado = true;
    anotar(elige ? 'descansos largos' : 'descansos cortos');
  }

  /** Daño que se espera recibir en una casilla: guía las decisiones, no es una regla. */
  const peligro = (h: number) => enemigos.reduce((s, e) => s + (e.tipo === 'eco' ? (caminos[e.pos][h] <= 4 ? 1.2 : 0) : dist[e.pos][h] <= 4 && ve(e.pos, h) ? 3 : 0), 0) / Math.max(1, vivos().length * 0.75);
  const golpeEsperado = (e: Enemigo, base: readonly number[], conBono: boolean) => {
    let s = 0;
    voz.forEach((q, i) => { for (const [b, p] of conBono ? BONOS : ([[0, 1]] as const)) { const d = Math.max(0, base[i] + b - e.escudo); s += q * p * (Math.min(d, e.vida) + (d >= e.vida ? 2.5 : 0)); } });
    return s * (e.tipo === 'guardian' && mision.objetivo === 'altar' ? 1.15 : 1);
  };
  const base = (forma: string) => NIVELES.map((n) => reglas.formas[forma as 'tir'][n]);

  /** Aleja al enemigo por la ruta que más conviene. Choca contra lápidas y otros enemigos. */
  function empujar(e: Enemigo, desde: number, pasos: number) {
    let ruta = { fin: e.pos, pasos: 0, choca: false, otro: undefined as Enemigo | undefined }, nota = 0;
    const seguir = (pos: number, n: number) => {
      if (n * 0.3 > nota) { nota = n * 0.3; ruta = { fin: pos, pasos: n, choca: false, otro: undefined }; }
      if (n === pasos) return;
      for (let v = 0; v < CASILLAS; v++) if (dist[pos][v] === 1 && dist[desde][v] > dist[desde][pos]) {
        const otro = enemigos.find((x) => x !== e && x.pos === v), t = 2 + (otro ? 2 : 0) + n * 0.1;
        if (muro[v] || otro) { if (t > nota) { nota = t; ruta = { fin: pos, pasos: n, choca: true, otro }; } } else if (!ocupada(v)) seguir(v, n + 1);
      }
    };
    seguir(e.pos, 0);
    return ruta;
  }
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
    const probar = (valor: number, hacer: () => void) => { if (valor > m.valor) m = { valor, hacer }; };
    const cubrir = (pos: number, n: number) => Math.min(n, peligro(pos)) * 0.95;
    if (a.tipo === 'golpear') for (const e of enemigos) {
      if (dist[desde][e.pos] !== 1) continue;
      const n = a.valor! + carga + Math.min(a.devuelve ?? 0, h.guardado), fijo = (x: Enemigo, d: number) => golpeEsperado(x, [d, d, d], false);
      if (a.empuja) {
        const { choca, otro, pasos } = empujar(e, desde, a.empuja);
        probar(fijo(e, n + (choca ? a.choque! : 0)) + (otro ? fijo(otro, a.choque!) : 0) + 0.3 * pasos, () => {
          const r = empujar(e, h.pos, a.empuja!);
          e.pos = r.fin; anotar(r.choca ? 'choques' : 'empujones');
          herir(e, n + (r.choca ? a.choque! : 0)); if (r.otro) herir(r.otro, a.choque!);
        });
      } else if (a.aturde) probar(fijo(e, n) + (e.vida > n && !e.aturdido ? 2 : 0) - (a.olvida ? COSTO_OLVIDO : 0), () => {
        herir(e, n); e.aturdido = true;
        if (a.olvida) { h.usadas = h.usadas.filter((c) => c.superior !== a); anotar('cartas olvidadas al usarlas'); }
      });
      else {
        const golpe = () => { if (a.devuelve && h.guardado) anotar('golpes devueltos'); herir(e, n); };
        probar(fijo(e, n), golpe);
        if (a.gasta?.quema && e.vida > n && !e.quemado && gastable(desde, a.gasta) !== undefined) probar(fijo(e, n) + 0.8 * Math.min(e.vida - n, e.tipo === 'guardian' ? 3 : 2) * reglas.gastar.quemadura - VALOR_ELEMENTO, () => {
          const de = gastable(h.pos, a.gasta!);
          if (de !== undefined) { gastarElemento(de); e.quemado = true; anotar('quemaduras'); }
          golpe();
        });
      }
    }
    if (a.tipo === 'curar') for (const x of vivos()) if (dist[desde][x.pos] <= 1 || x === h) {
      const sanar = (n: number) => { x.vida = Math.min(x.max, x.vida + n); };
      probar(Math.min(a.valor!, x.max - x.vida), () => sanar(a.valor!));
      if (a.gasta && gastable(desde, a.gasta) !== undefined) probar(Math.min(a.valor! + a.gasta.suma!, x.max - x.vida) - VALOR_ELEMENTO, () => { const de = gastable(h.pos, a.gasta!); if (de !== undefined) gastarElemento(de); sanar(a.valor! + (de !== undefined ? a.gasta!.suma! : 0)); });
    }
    if (a.tipo === 'escudo') probar(cubrir(desde, a.valor!), () => { h.escudo = Math.max(h.escudo, a.valor!); });
    const cerca = vivos().filter((x) => x !== h && dist[desde][x.pos] <= (a.alcance ?? 0));
    if (a.tipo === 'postura') probar(cubrir(desde, a.valor!) * 2.2 + (peligro(desde) > 0 ? 0.8 : 0), () => { h.postura = h.usadas.find((c) => c.superior === a)!; h.usadas = h.usadas.filter((c) => c !== h.postura); anotar('posturas'); });
    if (a.tipo === 'interponer' && cerca.length) probar(Math.max(...cerca.map((x) => Math.min(2, peligro(x.pos)) * (x.vida <= 6 ? 1 : 0.4))), () => { h.interpone = true; });
    if (a.tipo === 'ventaja' && cerca.length) probar(0.35 * cerca.length, () => { cerca.forEach((x) => { x.ventaja = true; }); anotar('ventajas'); });
    if (a.tipo === 'provocar') { const n = enemigos.filter((e) => dist[desde][e.pos] <= a.alcance!).length, otro = vivos().find((x) => x !== h); probar(otro && otro.vida <= 6 ? n * 1.2 : n * 0.35, () => { provocador = h; }); }
    if (a.tipo === 'hechizo') {
      const raiz = a.raiz!, forma = a.forma!, b = base(forma);
      const tirar = () => sortear(BONOS, (x) => x[1])[0];
      const lanzar = () => { const n = reglas.formas[forma as 'tir'][sortear(NIVELES, (_, i) => voz[i])], bono = h.ventaja ? Math.max(tirar(), tirar()) : tirar(); h.ventaja = false; return { n, bono }; };
      const curar = (n: number) => { const x = vivos().filter((y) => y === h || dist[h.pos][y.pos] === 1).sort((p, q) => (q.max - q.vida) - (p.max - p.vida))[0]; x.vida = Math.min(x.max, x.vida + n); };
      const deja = raiz === 'palem' ? 0 : VALOR_ELEMENTO;
      const cura = deja + (raiz === 'nelua' ? 0.7 * Math.min(1, Math.max(0, ...vivos().map((x) => x.max - x.vida))) : 0);
      if (forma === 'tir') for (const e of enemigos) {
        if (dist[desde][e.pos] > a.alcance! || !ve(desde, e.pos)) continue;
        probar(golpeEsperado(e, b, raiz === 'zarka') + cura, () => { const { n, bono } = lanzar(), pos = e.pos; herir(e, n + (raiz === 'zarka' ? bono : 0)); if (raiz === 'nelua') curar(bono); dejar(pos, raiz); });
      }
      if (forma === 'vanu') {
        const blancos = enemigos.filter((e) => dist[desde][e.pos] <= 1 + (a.atrae ?? 0));
        if (blancos.length) probar(blancos.reduce((s, e) => s + golpeEsperado(e, b, raiz === 'zarka'), 0) + cura, () => {
          for (const e of blancos) if (dist[h.pos][e.pos] === 2) { const v = vecinas[e.pos].find((x) => dist[h.pos][x] === 1 && !ocupada(x)); if (v !== undefined) { e.pos = v; anotar('enemigos atraídos'); } }
          const { n, bono } = lanzar();
          for (const e of blancos) if (dist[h.pos][e.pos] === 1) herir(e, n + (raiz === 'zarka' ? bono : 0));
          if (raiz === 'nelua') curar(bono);
          dejar(h.pos, raiz);
        });
      }
      if (forma === 'oma' && a.reparte) {
        const total = Math.min(voz[0] * 2 + voz[1] * 3 + voz[2] * 5, [h, ...cerca].reduce((s, x) => s + Math.min(4, peligro(x === h ? desde : x.pos)), 0));
        probar(total * 0.95, () => {
          const { n, bono } = lanzar(), partes = new Map(vivos().filter((x) => dist[h.pos][x.pos] <= a.alcance! + bono).map((x) => [x, 0]));
          for (let i = 0; i < n; i++) { const [x, k] = [...partes].sort((p, q) => peligro(q[0].pos) - q[1] - (peligro(p[0].pos) - p[1]))[0]; partes.set(x, k + 1); }
          for (const [x, k] of partes) x.escudo = Math.max(x.escudo, k);
          if ([...partes.values()].filter(Boolean).length > 1) anotar('escudos repartidos');
        });
      } else if (forma === 'oma') for (const x of vivos()) {
        const pos = x === h ? desde : x.pos;
        if (dist[desde][pos] > a.alcance!) continue;
        probar(cubrir(pos, voz[0] * 2 + voz[1] * 3 + voz[2] * 5) + cura + (raiz === 'zarka' ? 0.5 : 0) + (a.represalia ?? 0) * 0.6 * Math.min(3, enemigos.filter((e) => caminos[e.pos][pos] <= 4).length), () => { const { n, bono } = lanzar(); x.escudo = Math.max(x.escudo, n); x.espinas = (raiz === 'zarka' ? bono : 0) + (a.represalia ?? 0); if (raiz === 'nelua') x.vida = Math.min(x.max, x.vida + bono); dejar(x.pos, raiz); });
      }
    }
    return m;
  }
  const sitio = (h: Heroe, pos: number) => {
    const meta = mision.objetivo === 'altar' && !enemigos.some((e) => e.tipo === 'guardian') ? caminos[pos][ALTAR] * 1.6 : 0;
    const cerca = Math.min(99, ...enemigos.map((e) => caminos[pos][e.pos]));
    return -meta - peligro(pos) * (h.clase === 'cronista' ? 0.45 : 0.15) - (enemigos.length ? Math.max(0, cerca - (h.clase === 'cronista' ? 3 : 1)) * 0.45 : 0);
  };
  function plan(h: Heroe, a: Carta, b: Carta): Jugada {
    const sup = a.superior, inf = b.inferior;
    if (inf.tipo === 'cambiar') {
      const quieto = mejor(h, sup, h.pos), x = vivos().find((y) => y !== h && dist[h.pos][y.pos] <= inf.alcance!), solo = { valor: quieto.valor + sitio(h, h.pos), hacer: quieto.hacer };
      if (!x) return solo;
      const cambio = sitio(h, x.pos) + sitio(x, h.pos) - sitio(x, x.pos), cambiar = () => { const pos = h.pos; ir(h, x.pos); x.pos = pos; anotar('cambios de lugar'); };
      const antes = { valor: mejor(h, sup, x.pos).valor + cambio, hacer: () => { cambiar(); mejor(h, sup, h.pos).hacer(); } }, despues = { valor: quieto.valor + cambio, hacer: () => { quieto.hacer(); cambiar(); } };
      return [solo, antes, despues].sort((p, q) => q.valor - p.valor)[0];
    }
    if (inf.tipo !== 'mover') { const x = mejor(h, sup, h.pos), y = mejor(h, inf, h.pos); return { valor: x.valor + y.valor + sitio(h, h.pos), hacer: () => { mejor(h, sup, h.pos).hacer(); mejor(h, inf, h.pos).hacer(); } }; }
    const conEnemigo = (v: number) => enemigos.some((e) => e.pos === v);
    const d = inf.carga ? enLinea(h.pos, inf.valor!) : recorrer(h.pos, inf.valor!, (v) => !inf.cruza && conEnemigo(v));
    const aqui = (v: number) => elementos.has(v) && elementos.get(v)!.turno !== turno;
    const gastar = () => { if (inf.absorbe && h.vida < h.max && aqui(h.pos)) { gastarElemento(h.pos); h.vida = Math.min(h.max, h.vida + inf.absorbe); } };
    let m: Jugada = { valor: -1e9, hacer: () => {} };
    const quieto = mejor(h, sup, h.pos);
    for (let v = 0; v < CASILLAS; v++) {
      if (d[v] === 99 || conEnemigo(v) || heroes.some((x) => x !== h && x.vida > 0 && !x.retirado && x.pos === v)) continue;
      const carga = v === h.pos ? 0 : inf.carga ?? 0, antes = mejor(h, sup, v, carga);
      const s = sitio(h, v) - (h.postura && v !== h.pos ? 0.8 : 0) + (inf.absorbe && aqui(v) ? Math.min(inf.absorbe, h.max - h.vida) * 0.95 : 0);
      if (antes.valor + s > m.valor) m = { valor: antes.valor + s, hacer: () => { ir(h, v); gastar(); mejor(h, sup, v, carga).hacer(); } };
      if ((sup.tipo !== 'postura' || v === h.pos) && quieto.valor + s > m.valor) m = { valor: quieto.valor + s, hacer: () => { quieto.hacer(); if (!conEnemigo(v)) ir(h, v); gastar(); } };
    }
    return m;
  }
  /** Cualquier mitad superior sirve de golpe básico y cualquier inferior de movimiento básico. Se omiten las que ya son mejores. */
  const { golpear, mover } = reglas.basicas;
  const opciones = (a: Carta, b: Carta): [Carta, Carta, number][] => {
    const arriba = { ...a, superior: { tipo: 'golpear', valor: golpear } as Accion }, abajo = { ...b, inferior: { tipo: 'mover', valor: mover } as Accion };
    const conGolpe = a.superior.tipo !== 'golpear' || a.superior.olvida, conPaso = b.inferior.tipo !== 'mover' || b.inferior.carga;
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
  const robar = (t: Enemigo['tipo']) => { if (!mazos[t].length) mazos[t] = [...tipos[t].acciones].map((c) => [azar(), c] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]); return mazos[t].pop()!; };

  function turnoEnemigo(e: Enemigo, c: AccionEnemiga): void {
    const blancos = vivos();
    if (!blancos.length) return;
    const p = provocador as Heroe | null;
    const blanco = p && p.vida > 0 && dist[e.pos][p.pos] <= 3 ? p : blancos.sort((x, y) => caminos[e.pos][x.pos] - caminos[e.pos][y.pos] || x.iniciativa - y.iniciativa)[0];
    const firme = vivos().find((h) => h.postura);
    const alcanza = (pos: number) => dist[pos][blanco.pos] <= c.alcance && ve(pos, blanco.pos);
    if (!alcanza(e.pos) && c.mover) {
      const d = recorrer(e.pos, c.mover, (v) => vivos().some((h) => h.pos === v), (v) => !!firme && dist[v][firme.pos] === 1);
      const libres = d.map((n, v) => [n, v]).filter(([n, v]) => n < 99 && (v === e.pos || !enemigos.some((x) => x.pos === v)));
      e.pos = (libres.filter(([, v]) => alcanza(v)).sort((x, y) => x[0] - y[0])[0] ?? libres.sort((x, y) => caminos[x[1]][blanco.pos] - caminos[y[1]][blanco.pos] || x[0] - y[0])[0])[1];
    }
    if (!alcanza(e.pos)) return;
    const n = c.golpe + (c.grupo && enemigos.some((x) => x !== e && x.tipo === 'eco' && dist[x.pos][blanco.pos] === 1) ? c.grupo : 0);
    let recibe = blanco;
    const g = vivos().find((h) => h.interpone && h !== blanco && dist[h.pos][blanco.pos] <= 2);
    if (g && g.vida > n && (g.vida + g.escudo > blanco.vida || n >= 3)) {
      const junto = dist[g.pos][blanco.pos] === 1 ? g.pos : vecinas[blanco.pos].find((v) => dist[g.pos][v] === 1 && !ocupada(v));
      if (junto !== undefined) { ir(g, junto); g.interpone = false; recibe = g; anotar('golpes recibidos por un aliado'); }
    }
    const a = Math.min(recibe.escudo, n);
    if (recibe.escudo > 0 && recibe.espinas) { herir(e, recibe.espinas); anotar('represalias'); }
    recibe.escudo -= a; recibe.absorbido += a;
    if (n - a >= recibe.vida && resiste(recibe)) return;
    recibe.vida -= n - a; danoHeroes += n - a;
    if (recibe.vida <= 0) { caidas++; if (recibe.postura) { recibe.usadas.push(recibe.postura); recibe.postura = null; } }
  }

  while (ronda < 25) {
    ronda++; turno++; provocador = null;
    const turnos: { iniciativa: number; hacer: () => void }[] = [];
    for (const h of vivos()) {
      h.guardado = h.absorbido; h.ventaja = false; h.enJuego = [];
      if (h.descansa) {
        h.descansa = false; h.iniciativa = reglas.descansoLargo.iniciativa;
        turnos.push({ iniciativa: h.iniciativa, hacer: () => {
          if (h.vida <= 0) return;
          h.escudo = h.espinas = h.absorbido = 0; h.interpone = false;
          descansar(h, true);
          h.vida = Math.min(h.max, h.vida + reglas.descansoLargo.cura);
          if (h.postura) h.escudo = h.postura.superior.valor!;
        } });
        continue;
      }
      let elegido: [Carta, Carta] | null = null, valor = -1e9;
      for (let i = 0; i < h.mano.length; i++) for (let j = i + 1; j < h.mano.length; j++) { const v = mejorPlan(h, h.mano[i], h.mano[j]).valor + azar() * 0.05; if (v > valor) { valor = v; elegido = [h.mano[i], h.mano[j]]; } }
      const [a, b] = elegido!;
      h.mano = h.mano.filter((c) => c !== a && c !== b); h.usadas.push(a, b); h.enJuego = [a, b]; h.iniciativa = Math.min(a.iniciativa, b.iniciativa);
      for (const c of [a, b]) h.usos.set(c.nombre, (h.usos.get(c.nombre) ?? 0) + 1);
      turnos.push({ iniciativa: h.iniciativa, hacer: () => {
        if (h.vida <= 0) return;
        h.enJuego = []; h.guardado = h.absorbido;
        h.escudo = h.espinas = h.absorbido = 0; h.interpone = false;
        const caido = heroes.find((x) => x !== h && x.vida <= 0 && !x.levantado);
        if (caido) {
          const mov = Math.max(mover, ...[a, b].map((c) => (c.inferior.tipo === 'mover' ? c.inferior.valor! : 0)));
          const d = recorrer(h.pos, mov, (v) => enemigos.some((e) => e.pos === v)), junto = vecinas[caido.pos].filter((v) => d[v] < 99);
          if (dist[h.pos][caido.pos] <= 1 || junto.length) { 
            if (dist[h.pos][caido.pos] > 1) ir(h, junto[0]);
            caido.vida = 4; caido.levantado = true;
            const gratis = [a, b].find((c) => c.inferior.levanta);
            if (gratis) { anotar('aliados levantados sin gastar turno'); mejor(h, (gratis === a ? b : a).superior, h.pos).hacer(); }
            return;
          }
        }
        mejorPlan(h, a, b).hacer();
        if (h.postura) h.escudo = Math.max(h.escudo, h.postura.superior.valor!);
      } });
    }
    for (const t of ['eco', 'guardian'] as const) if (enemigos.some((e) => e.tipo === t)) {
      const c = robar(t);
      turnos.push({ iniciativa: c.iniciativa, hacer: () => { for (const e of [...enemigos]) if (e.tipo === t && enemigos.includes(e)) {
        if (e.quemado) { e.vida -= reglas.gastar.quemadura; if (e.vida <= 0) { enemigos = enemigos.filter((x) => x !== e); anotar('vencidos por quemadura'); continue; } }
        e.escudo = c.escudo ?? 0; if (e.aturdido) { e.aturdido = false; anotar('turnos enemigos perdidos'); } else turnoEnemigo(e, c); } } });
    }
    for (const t of turnos.sort((x, y) => x.iniciativa - y.iniciativa)) { turno++; t.hacer(); }

    const enPie = vivos();
    const gana = mision.objetivo === 'vencer' ? !enemigos.length : !enemigos.some((e) => e.tipo === 'guardian') && enPie.length > 0 && enPie.every((h) => dist[h.pos][ALTAR] <= 1);
    if (enPie.length && gana) return { gana: true, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
    for (const [h, e] of elementos) if (e.hasta <= ronda) elementos.delete(h);
    for (const e of enemigos) e.escudo = 0;
    // Con menos de 2 cartas se descansa. Los jugadores automáticos eligen el largo si les falta vida y no corren peligro.
    for (const h of enPie) if (h.mano.length < 2) {
      if (h.max - h.vida >= reglas.descansoLargo.cura && peligro(h.pos) < PELIGRO_DESCANSO && h.mano.length + h.usadas.length > 2) h.descansa = true;
      else descansar(h, false);
    }
    if (mision.refuerzos && ronda % mision.refuerzos.cada === 0 && enemigos.filter((e) => e.tipo === 'eco').length < mision.refuerzos.tope) {
      const cerca = [...TUMBAS].sort((x, y) => Math.min(...enPie.map((h) => dist[x][h.pos]), 99) - Math.min(...enPie.map((h) => dist[y][h.pos]), 99))[0];
      if (![...enemigos, ...enPie].some((u) => u.pos === cerca)) enemigos.push({ tipo: 'eco', pos: cerca, vida: tipos.eco.vida, escudo: 0 });
    }
    if (!vivos().length) return { gana: false, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
  }
  return { gana: false, ronda, caidas, vapores, danoHeroes, usos: heroes.map((h) => h.usos) };
}

const cual = (process.argv[2] ?? 'altar') as 'practica' | 'altar', veces = Number(process.argv[3] ?? 300);
const tabla: Record<string, Record<string, number | string>> = {};
for (const [perfil, voz] of Object.entries(PERFILES)) {
  let s = 12345;
  const azar = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = Array.from({ length: veces }, () => partida(cual, voz, azar));
  const prom = (f: (x: (typeof r)[0]) => number) => +(r.reduce((a, x) => a + f(x), 0) / veces).toFixed(1), rondas = r.map((x) => x.ronda).sort((a, b) => a - b);
  tabla[perfil] = { 'gana %': Math.round((100 * r.filter((x) => x.gana).length) / veces), rondas: prom((x) => x.ronda), 'rondas p10-p90': `${rondas[Math.floor(veces * 0.1)]}-${rondas[Math.floor(veces * 0.9)]}`, 'daño recibido': prom((x) => x.danoHeroes), caídas: prom((x) => x.caidas), vapores: prom((x) => x.vapores) };
  if (perfil === 'medio' && process.argv.includes('-v')) for (const i of [0, 1]) { const u: Record<string, number> = {}; for (const x of r) for (const [k, n] of x.usos[i]) u[k] = (u[k] ?? 0) + n / veces; console.log(Object.entries(u).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')); }
}
if (process.argv.includes('-v')) console.log('Por partida:', [...efectos].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / veces / 3).toFixed(2)}`).join(', '));
console.log(cual, `(${veces} partidas por perfil)`);
console.table(tabla);
