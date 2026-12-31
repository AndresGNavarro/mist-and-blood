import { IcosahedronGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import cartas from '../src/datos/cartas.json';
import enemigos from '../src/datos/enemigos.json';
import misiones from '../src/datos/misiones.json';
import reglas from '../src/datos/reglas.json';
import hechizos from '../src/datos/hechizos.json';
import palabras from '../src/datos/palabras.json';
import sonidos from '../src/datos/sonidos.json';
import { numerar } from '../src/escena/dado.ts';
import { aciertos, aCsv, type Intento } from '../src/registro.ts';
import combinaciones from '../src/datos/combinaciones.json';
import { calificar, danoDe, fuerza, leerDado, resolver, tirar, tirarD20, trasEscudo, type Raiz } from '../src/reglas/combate.ts';
import { combinar, costo, danoDeTerreno, sirve, type Elemento, type Terreno } from '../src/reglas/elementos.ts';
import { dar, modo, sanar, terminarTurno, type Estados } from '../src/reglas/estados.ts';
import { rectas, seVen } from '../src/reglas/hexagonos.ts';
import { puestosDe, type Mision } from '../src/reglas/misiones.ts';
import { diagnosticar, preparar } from '../src/voz/audio.ts';
import { calificarRecitado } from '../src/voz/calificar.ts';

describe('reglas', () => {
  it('califica en los límites', () => {
    expect([0, 69, 70, 79, 80, 100].map((p) => calificar(p))).toEqual(['debil', 'debil', 'normal', 'normal', 'potente', 'potente']);
  });
  it('una sola sílaba mal dicha quita lo potente, pero no hace débil el hechizo', () => {
    expect([calificar(94, 54), calificar(94, 55), calificar(60, 100)]).toEqual(['normal', 'potente', 'debil']);
  });
  it('el d20 falla con 1, da +0, +1 o +2 y duplica con 20', () => {
    const caras = Array.from({ length: 20 }, (_, i) => leerDado(i + 1)), medias = caras.slice(1, -1);
    expect([caras[0].falla, caras[19].critico, caras.filter((c) => c.falla || c.critico).length]).toEqual([true, true, 2]);
    expect([0, 1, 2].map((b) => medias.filter((c) => c.bono === b).length)).toEqual([9, 7, 2]);
    expect([1, 5, 11, 18, 20].map((d) => danoDe(3, leerDado(d)))).toEqual([0, 3, 4, 5, 6]);
    expect(() => leerDado(0)).toThrow();
    expect(() => leerDado(21)).toThrow();
  });
  it('el d20 va de 1 a 20; con ventaja vale el mejor de dos y con desventaja, el peor', () => {
    expect([tirarD20(() => 0), tirarD20(() => 0.999999)]).toEqual([1, 20]);
    const dos = () => { const r = [0.1, 0.9]; return () => r.shift()!; };
    expect([tirar(0, dos()), tirar(1, dos()), tirar(-1, dos())]).toEqual([3, 19, 3]);
  });
  it('la voz pone la fuerza y el bono de la raíz, y el dado va aparte', () => {
    expect(resolver('zarka', 'tir', 90, 5)).toMatchObject({ total: 6, descripcion: '6 de daño a un enemigo' });
    expect(resolver('zarka', 'tir', 90, 20)).toMatchObject({ total: 12, descripcion: 'Crítico: 12 de daño a un enemigo' });
    expect(resolver('nelua', 'tir', 75, 12).descripcion).toBe('4 de daño a un enemigo y +1 de curación');
    expect(resolver('nelua', 'tir', 75, 1).descripcion).toBe('Falla: 0 de daño a un enemigo y +1 de curación');
    expect(resolver('fisei', 'vanu', 90, 3).descripcion).toBe('3 de daño a cada enemigo adyacente y +2 de empuje');
    expect(resolver('palem', 'vanu', 10, 3).descripcion).toBe('1 de daño a cada enemigo adyacente');
  });
  it('el escudo resta en cada ataque y no se gasta', () => {
    expect([5, 3, 2, 1].map((n) => trasEscudo(n, 2))).toEqual([3, 1, 0, 0]);
    expect([trasEscudo(5, 2, 1), trasEscudo(5, 2, 4)]).toEqual([4, 5]);
  });

  it('un escudo no falla ni se duplica con el dado', () => {
    for (const d of [1, 12, 20]) expect(resolver('dogrum', 'oma', 90, d).total).toBe(6);
    expect(resolver('zarka', 'oma', 75, 20).descripcion).toBe('3 de daño absorbido y +1 de daño a quien golpee el escudo');
  });
  it('recitar mejor siempre vale más', () => {
    for (const r of Object.keys(reglas.elementos) as Raiz[]) for (const f of ['tir', 'oma', 'vanu'] as const) { const n = (['debil', 'normal', 'potente'] as const).map((v) => fuerza(r, f, v)); expect(n[0] < n[1] && n[1] < n[2]).toBe(true); }
  });
});

describe('combinaciones de elementos', () => {
  it('cada par da lo mismo en cualquier orden', () => {
    for (const { id, de: [a, b] } of combinaciones) { expect(combinar(a as Elemento, b as Elemento)).toBe(id); expect(combinar(b as Elemento, a as Elemento)).toBe(id); }
  });
  it('los cuatro elementos dan seis combinaciones distintas', () => {
    const e: Elemento[] = ['fuego', 'agua', 'tierra', 'aire'], salen = e.flatMap((a, i) => e.slice(i + 1).map((b) => combinar(a, b)));
    expect(new Set(salen).size).toBe(6);
    for (const x of salen) expect(e).not.toContain(x);
  });
  it('el mismo elemento se renueva y una combinación no se vuelve a combinar', () => {
    expect([combinar(undefined, 'fuego'), combinar('fuego', 'fuego'), combinar('vapor', 'tierra')]).toEqual(['fuego', 'fuego', 'vapor']);
  });
  it('una combinación se gasta como cualquiera de sus dos elementos', () => {
    expect([sirve('lava', 'fuego'), sirve('lava', 'tierra'), sirve('lava', 'agua'), sirve('agua', 'agua')]).toEqual([true, true, false, true]);
  });
  it('la Lava quita 1 de vida a todos menos al Baluarte, que es inmune', () => {
    for (const quien of ['cronista', 'ballestera', 'velada', 'bandido', 'guardian']) expect(danoDeTerreno('lava', quien)).toBe(1);
    expect(danoDeTerreno('lava', 'baluarte')).toBe(0);
    for (const t of ['fuego', 'tierra', 'incendio', undefined] as (Terreno | undefined)[]) expect(danoDeTerreno(t, 'cronista')).toBe(0);
  });
  it('solo el lodo cuesta doble', () => { for (const t of ['lava', 'vapor', 'polvo', undefined] as (Terreno | undefined)[]) expect(costo(t)).toBe(1); expect(costo('lodo')).toBe(2); });
});

describe('estados', () => {
  it('duran hasta el final del siguiente turno; si los recibes en el tuyo, ese no cuenta', () => {
    const ajeno: Estados = {}, propio: Estados = {};
    dar(ajeno, 'aturdido'); dar(propio, 'sigilo', true);
    terminarTurno(ajeno); terminarTurno(propio);
    expect([ajeno.aturdido, !!propio.sigilo]).toEqual([undefined, true]);
    terminarTurno(propio); expect(propio.sigilo).toBeUndefined();
  });
  it('la herida y el veneno duran hasta curarse, y el veneno se come la curación', () => {
    const e: Estados = {}; dar(e, 'herido');
    for (let i = 0; i < 9; i++) terminarTurno(e);
    expect(e.herido).toBe(Infinity);
    expect([sanar(e, 3), e.herido]).toEqual([3, undefined]);
    dar(e, 'herido'); dar(e, 'veneno');
    expect([sanar(e, 3), Object.keys(e).length, sanar(e, 3)]).toEqual([0, 0, 3]);
  });
  it('ventaja y desventaja se anulan', () => {
    expect([modo({}), modo({ ventaja: 1 }), modo({ desventaja: 1 }), modo({ ventaja: 1 }, true)]).toEqual([0, 1, -1, 0]);
  });
});

describe('línea de visión de esquina a esquina', () => {
  const tapan = (...c: [number, number][]) => ({ x, y }: { x: number; y: number }) => c.some(([a, b]) => a === x && b === y);
  it('una lápida en medio no tapa si se puede mirar por un lado', () => {
    expect(seVen({ x: 0, y: 0 }, { x: 4, y: 0 }, tapan())).toBe(true);
    expect(seVen({ x: 0, y: 0 }, { x: 2, y: 0 }, tapan([1, 0]))).toBe(false);
    expect(seVen({ x: 0, y: 2 }, { x: 3, y: 3 }, tapan([1, 2]))).toBe(true);
  });
  it('un muro completo sí tapa, y las casillas vecinas siempre se ven', () => {
    const muro = ({ x }: { x: number }) => x === 2;
    expect(seVen({ x: 0, y: 3 }, { x: 5, y: 3 }, muro)).toBe(false);
    expect(seVen({ x: 0, y: 0 }, { x: 1, y: 0 }, () => true)).toBe(true);
  });
  it('verse es mutuo', () => {
    const muro = tapan([3, 2], [2, 4], [4, 3], [3, 5]);
    for (let i = 0; i < 40; i++) { const a = { x: i % 3, y: i % 7 }, b = { x: 4 + (i % 4), y: (i * 3) % 7 }; expect(seVen(a, b, muro)).toBe(seVen(b, a, muro)); }
    expect(rectas({ x: 0, y: 0 }, { x: 3, y: 0 }).length).toBeGreaterThan(1);
  });
});

describe('datos', () => {
  it('cada hechizo usa palabras y sonidos que existen', () => {
    for (const h of hechizos) for (const id of [h.raiz, h.forma]) {
      const palabra = palabras[id as keyof typeof palabras];
      expect(palabra.silabas.map((s) => s.texto).join('')).toBe(palabra.texto);
      for (const s of palabra.silabas.flatMap((x) => x.sonidos)) expect(sonidos).toHaveProperty(s);
    }
  });
});

describe('cartas', () => {
  it('cada héroe tiene 8, con iniciativas distintas y hechizos solo en la mitad superior', () => {
    for (const mazo of Object.values(cartas)) {
      expect(mazo).toHaveLength(8);
      expect(new Set(mazo.map((c) => c.iniciativa)).size).toBe(8);
      for (const { superior, inferior } of mazo) {
        expect(inferior.tipo).not.toBe('hechizo');
        if (superior.tipo === 'hechizo') { expect(palabras).toHaveProperty(superior.raiz!); expect(palabras).toHaveProperty(superior.forma!); }
      }
    }
  });
  it('en los mazos del Baluarte, la Ballestera y la Velada no se repite ninguna mitad', () => {
    expect(new Set([cartas.baluarte, cartas.ballestera, cartas.velada].flat().flatMap((c) => [c.superior, c.inferior]).map((a) => JSON.stringify(a))).size).toBe(48);
  });
  it('ningún héroe ni enemigo empata en iniciativa con otro', () => {
    const todas = [...Object.values(cartas).flat(), ...Object.values(enemigos).flatMap((e) => e.acciones)].map((c) => c.iniciativa);
    expect(new Set(todas).size).toBe(todas.length);
  });
});

describe('elementos y descansos', () => {
  const mitades = Object.values(cartas).flat().flatMap((c) => [c.superior, c.inferior]) as { tipo: string; raiz?: string; valor?: number; gasta?: { elemento: string; suma?: number; quema?: boolean; otro?: boolean } }[];
  it('cada carta que gasta un elemento da una sola mejora, y otra carta deja ese elemento', () => {
    const gastan = mitades.filter((m) => m.gasta);
    expect(gastan.length).toBeGreaterThan(0);
    for (const { tipo, gasta } of gastan) {
      expect(Number(!!gasta!.suma) + Number(!!gasta!.quema) + Number(!!gasta!.otro)).toBe(1);
      expect(gasta!.suma ? ['curar'] : ['golpear', 'mover']).toContain(tipo);
      expect(mitades.some((m) => m.raiz && reglas.elementos[m.raiz as Raiz].deja === gasta!.elemento)).toBe(true);
    }
  });
  it('una acción básica no supera a recitar ni a una mitad superior que solo golpea', () => {
    expect(reglas.basicas).toEqual({ golpear: 2, mover: 2 });
    expect(reglas.basicas.golpear).toBeLessThanOrEqual(reglas.formas.tir.debil);
    for (const { superior } of Object.values(cartas).flat()) if (superior.tipo === 'golpear' && Object.keys(superior).length === 2) expect(superior.valor).toBeGreaterThanOrEqual(reglas.basicas.golpear);
  });
  it('el descanso largo actúa después de todas las cartas', () => {
    const todas = [...Object.values(cartas).flat(), ...Object.values(enemigos).flatMap((e) => e.acciones)].map((x) => x.iniciativa);
    expect(reglas.descansoLargo.iniciativa).toBeGreaterThan(Math.max(...todas));
  });
  it('el altar usa al Guardián élite, con más vida que el normal', () => {
    for (const n of [2, 3, 4]) expect(puestosDe('altar', n)[0]).toEqual({ tipo: 'guardian', x: 8, y: 4, rango: 'elite' });
    expect(enemigos.guardian.vidaElite).toBeGreaterThan(enemigos.guardian.vida);
  });
});

describe('los bandidos', () => {
  it('cada uno tiene dos habilidades base, dos veces en su mazo, y sus especiales una sola vez', () => {
    for (const [quien, especiales] of [['bandido', 1], ['jefe', 2]] as const) {
      const veces = new Map<string, number>(), mazo: { nombre: string; especial?: boolean }[] = enemigos[quien].acciones;
      for (const a of mazo) veces.set(a.nombre, (veces.get(a.nombre) ?? 0) + 1);
      const unicas = new Set(mazo.filter((a) => a.especial).map((a) => a.nombre));
      expect(unicas.size).toBe(especiales);
      expect(veces.size).toBe(2 + especiales);
      for (const [nombre, n] of veces) expect(n).toBe(unicas.has(nombre) ? 1 : 2);
    }
  });
  it('hay un jefe, y tres, cuatro o seis bandidos con dos, tres o cuatro héroes', () => {
    const cuantos = (tipo: string) => [2, 3, 4].map((n) => puestosDe('bandidos', n).filter((p) => p.tipo === tipo).length);
    expect([cuantos('jefe'), cuantos('bandido')]).toEqual([[1, 1, 1], [3, 4, 6]]);
  });
  it('en todas las misiones, cada enemigo empieza solo en una casilla libre', () => {
    for (const mision of ['bandidos', 'practica', 'altar'] as Mision[]) for (const n of [2, 3, 4]) {
      const lista = puestosDe(mision, n);
      expect(new Set(lista.map(({ x, y }) => `${x},${y}`)).size).toBe(lista.length);
      for (const { x, y } of lista) expect(misiones.mapa[y][x]).toBe('.');
    }
  });
});

describe('dado', () => {
  it('lleva del 1 al 20 y las caras opuestas suman 21', () => {
    const caras = numerar(new IcosahedronGeometry(1, 0));
    expect(caras.map((c) => c.numero).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    for (const c of caras) expect(caras.find((o) => o.normal.dot(c.normal) < -0.999)!.numero).toBe(21 - c.numero);
  });
});

describe('voz', () => {
  const vocab = Object.fromEntries(['<pad>', '<s>', '</s>', '<unk>', 's', 'a', 'ɾ', 'k', 't', 'i', 'o', 'm', 'n', 'e', 'l', 'u'].map((s, i) => [s, i]));
  const decir = (...dichos: string[]) => {
    const secuencia = dichos.flatMap((s) => ['<pad>', s, s]).concat('<pad>');
    const n = Object.keys(vocab).length, logits = new Float32Array(secuencia.length * n);
    secuencia.forEach((s, t) => { logits[t * n + vocab[s]] = 12; });
    return calificarRecitado(logits, secuencia.length, n, vocab, ['zarka', 'tir']);
  };
  const perfecto = [...palabras.zarka.silabas, ...palabras.tir.silabas].flatMap((s) => s.sonidos).map((s) => (s === 'r' ? 'ɾ' : s));
  it('un recitado exacto vale 100', () => expect(decir(...perfecto).puntaje).toBe(100));
  it('cambiar un sonido baja el puntaje y señala la sílaba', () => {
    const r = decir(...perfecto.map((s, i) => (i === 3 ? 'm' : s)));
    expect(r.puntaje).toBeLessThan(100);
    expect(r.silabas[1].texto).toBe('ka');
    expect(r.silabas[1].puntaje).toBeLessThan(60);
  });
  it('agregar otra palabra baja el puntaje', () => {
    expect(decir(...perfecto, ...'nelumonelumonelumo').puntaje).toBeLessThan(70);
  });
  it('repetir solo una sílaba no basta', () => expect(decir(...'titititititititititi').puntaje).toBeLessThan(60));
  it('silencio o muy pocos cuadros no cuentan', () => {
    expect(decir('<pad>', '<pad>', '<pad>').oido).toBe(false);
    expect(decir('s', 'a').oido).toBe(false);
  });
  it('agrega silencio a los lados y rechaza lo que no se oye', () => {
    const audio = new Float32Array(48000).map((_, i) => (i > 16000 && i < 32000 ? Math.sin(i / 5) * 0.3 : 0));
    const listo = preparar(audio)!;
    expect(listo.length).toBe(48000 + 2 * 4800);
    expect(listo.slice(4800, -4800)).toEqual(audio);
    expect(preparar(new Float32Array(48000))).toBeNull();
    expect(preparar(new Float32Array(0))).toBeNull();
  });
});

describe('micrófono', () => {
  const voz = (volumen: number) => new Float32Array(16000).map((_, i) => Math.sin(i / 5) * volumen);
  it('distingue sin datos, silenciado y volumen bajo', () => {
    expect(diagnosticar(new Float32Array(0))).toBe('sin-datos');
    expect(diagnosticar(new Float32Array(16000))).toBe('muda');
    expect(diagnosticar(voz(0.001))).toBe('baja');
  });
  it('acepta una voz baja, pero no un susurro inaudible', () => {
    expect(preparar(voz(0.005))).not.toBeNull();
    expect(preparar(voz(0.001))).toBeNull();
  });
});

describe('registro', () => {
  const base: Intento = { fecha: 'f', quien: '=1+1', conjuro: 'lengua', nivel: 1, falla: '', puntaje: 90, peor: 'bó 80', escuchado: 's a "', segundos: 2, ms: 5, intencion: 'bien' };
  it('cuenta aciertos por intención', () => {
    expect(aciertos([base, { ...base, falla: 'silaba' }, { ...base, intencion: 'mal' }, { ...base, intencion: '' }])).toEqual({ bien: [1, 2], mal: [0, 1] });
  });
  it('protege el CSV', () => expect(aCsv([base])).toContain(`"'=1+1","lengua","bien","1","","90","bó 80","s a """`));
});
