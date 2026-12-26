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
import { bonoDelDado, calificar, resolver, tirarD20 } from '../src/reglas/combate.ts';
import { diagnosticar, preparar } from '../src/voz/audio.ts';
import { calificarRecitado } from '../src/voz/calificar.ts';

describe('reglas', () => {
  it('califica en los límites', () => {
    expect([0, 59, 60, 79, 80, 100].map((p) => calificar(p))).toEqual(['debil', 'debil', 'normal', 'normal', 'potente', 'potente']);
  });
  it('da el bono del documento: 8 caras +0, 10 caras +1, 2 caras +2', () => {
    const bonos = Array.from({ length: 20 }, (_, i) => bonoDelDado(i + 1));
    expect([0, 1, 2].map((b) => bonos.filter((x) => x === b).length)).toEqual([8, 10, 2]);
    expect(() => bonoDelDado(0)).toThrow();
    expect(() => bonoDelDado(21)).toThrow();
  });
  it('el d20 va de 1 a 20', () => {
    expect([tirarD20(() => 0), tirarD20(() => 0.999999)]).toEqual([1, 20]);
  });
  it('el dado suma según el elemento', () => {
    expect(resolver('zarka', 'tir', 90, 20)).toMatchObject({ total: 7, descripcion: '7 de daño a un enemigo' });
    expect(resolver('nelua', 'tir', 70, 12).descripcion).toBe('3 de daño a un enemigo y +1 de curación');
    expect(resolver('zarka', 'oma', 70, 12).descripcion).toBe('3 de daño absorbido y +1 de daño a quien golpee el escudo');
    expect(resolver('palem', 'vanu', 10, 3).descripcion).toBe('1 de daño a cada enemigo adyacente');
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
    const deja = { fuego: 'zarka', agua: 'nelua' }, gastan = mitades.filter((m) => m.gasta);
    expect(gastan.length).toBeGreaterThan(0);
    for (const { tipo, gasta } of gastan) {
      expect(Number(!!gasta!.suma) + Number(!!gasta!.quema) + Number(!!gasta!.otro)).toBe(1);
      expect(gasta!.suma ? ['curar'] : ['golpear', 'mover']).toContain(tipo);
      expect(mitades.some((m) => m.raiz === deja[gasta!.elemento as 'fuego'])).toBe(true);
    }
  });
  it('una acción básica no es mejor que golpear o recitar con una carta', () => {
    expect(reglas.basicas.golpear).toBeLessThan(reglas.formas.tir.debil);
    for (const m of mitades) if (m.tipo === 'golpear') expect(m.valor).toBeGreaterThanOrEqual(reglas.basicas.golpear);
  });
  it('el descanso largo actúa después de todas las cartas', () => {
    const todas = [...Object.values(cartas).flat(), ...Object.values(enemigos).flatMap((e) => e.acciones)].map((x) => x.iniciativa);
    expect(reglas.descansoLargo.iniciativa).toBeGreaterThan(Math.max(...todas));
  });
  it('el altar usa al Guardián élite, con más vida que el normal', () => {
    expect(misiones.altar.enemigos[0]).toEqual(['guardian', 8, 4, 'elite']);
    expect(enemigos.guardian.vidaElite).toBeGreaterThan(enemigos.guardian.vida);
  });
});

describe('los bandidos', () => {
  const { bandidos } = misiones, puestos = [...bandidos.enemigos, ...bandidos.conTres, ...bandidos.conCuatro] as [string, number, number][];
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
  it('hay un jefe y tres bandidos por cada dos héroes', () => {
    const cuantos = (lista: unknown[][]) => lista.filter(([t]) => t === 'bandido').length;
    expect(puestos.filter(([t]) => t === 'jefe')).toHaveLength(1);
    expect(cuantos(bandidos.enemigos)).toBe(3);
    expect(cuantos(puestos)).toBe(6);
  });
  it('en todas las misiones, cada enemigo empieza solo en una casilla libre', () => {
    for (const lista of [puestos, misiones.practica.enemigos, misiones.altar.enemigos] as [string, number, number][][]) {
      expect(new Set(lista.map(([, x, y]) => `${x},${y}`)).size).toBe(lista.length);
      for (const [, x, y] of lista) expect(misiones.mapa[y][x]).toBe('.');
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
  const perfecto = ['s', 'a', 'ɾ', 'k', 'a', 't', 'i', 'ɾ'];
  it('un recitado exacto vale 100', () => expect(decir(...perfecto).puntaje).toBe(100));
  it('cambiar un sonido baja el puntaje y señala la sílaba', () => {
    const r = decir('s', 'a', 'ɾ', 'm', 'a', 't', 'i', 'ɾ');
    expect(r.puntaje).toBeLessThan(90);
    expect(r.silabas.find((s) => s.texto === 'ka')!.puntaje).toBeLessThan(60);
  });
  it('agregar sonidos de más baja el puntaje', () => {
    expect(decir(...perfecto, 'n', 'e', 'l', 'u', 'm', 'o').puntaje).toBeLessThan(70);
  });
  it('repetir solo una sílaba no basta', () => expect(decir('t', 'i', 't', 'i', 't', 'i', 't', 'i').puntaje).toBeLessThan(60));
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
  const base: Intento = { fecha: 'f', quien: '=1+1', hechizo: 'zarka-tir', puntaje: 90, calificacion: 'potente', escuchado: 's a "', dado: 3, ms: 5, intencion: 'bien' };
  it('cuenta aciertos por intención', () => {
    expect(aciertos([base, { ...base, calificacion: 'debil' }, { ...base, intencion: 'mal' }, { ...base, intencion: '' }])).toEqual({ bien: [1, 2], mal: [0, 1] });
  });
  it('protege el CSV', () => expect(aCsv([base])).toContain(`"'=1+1","zarka-tir","bien","90","potente","s a """`));
});
