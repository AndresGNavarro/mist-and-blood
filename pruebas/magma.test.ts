import { expect, test } from 'vitest';
import { danoDe, leerDado } from '../src/reglas/combate.ts';
import { danoDeTerreno } from '../src/reglas/elementos.ts';
import { rasgoFuria, topeFuria } from '../src/reglas/furia.ts';
import { activarCorazon, empezarTurno, experienciaPorUso, golpeMagma, magma, recibirDano, vidaMaxima } from '../src/reglas/magma.ts';

test('Corazón de magma tiene dos acciones físicas y tres usos con experiencia', () => {
  expect(magma.iniciativa).toBe(46);
  expect(magma.superior).toMatchObject({ tipo: 'accion', titulo: 'Golpear 2 Alcance 2', olvida: false });
  expect(magma.inferior).toMatchObject({ tipo: 'accion', titulo: 'Persistente', olvida: true });
  expect(experienciaPorUso).toEqual([1, 1, 1]);
});

test('la Furia solo aumenta el ataque, con un máximo de cinco antes de tirar', () => {
  for (const puntos of [0, 1, 2, 3]) {
    const golpe = golpeMagma(puntos);
    expect(golpe).toEqual({ alcance: 2, ataque: 2 + puntos, furia: puntos });
    expect(danoDe(golpe.ataque, leerDado(10))).toBe(2 + puntos);
  }
  expect(golpeMagma(4).ataque).toBe(5);
  expect(golpeMagma(-1).ataque).toBe(2);
});

test('activar no cura de inmediato, cada inicio de turno cura hasta dos y no gasta usos', () => {
  const inicial = activarCorazon(vidaMaxima - 3, 1);
  expect(inicial.vida).toBe(vidaMaxima - 3);
  const uno = empezarTurno(inicial);
  expect(uno.vida).toBe(vidaMaxima - 1);
  expect(empezarTurno(uno)).toEqual({ ...inicial, vida: vidaMaxima });
});

test('la Lava no daña al Baluarte, así que tampoco gasta usos ni acumula Furia', () => {
  const inicial = activarCorazon(vidaMaxima, 0);
  expect(danoDeTerreno('lava', 'baluarte')).toBe(0);
  expect(recibirDano(inicial, danoDeTerreno('lava', 'baluarte'))).toEqual(inicial);
  expect(rasgoFuria).toBe('La Lava no te hace daño.');
});

test('cada evento de daño consume un uso aunque la Furia esté llena, un bloqueo no cuenta', () => {
  const inicial = activarCorazon(vidaMaxima, 2);
  expect(recibirDano(inicial, 0)).toEqual(inicial);
  const uno = recibirDano(inicial, 4);
  expect(uno).toEqual({ vida: vidaMaxima - 4, furia: topeFuria, usos: 1, experiencia: 1, olvidada: false });
  const dos = recibirDano(uno, 1);
  expect(dos).toMatchObject({ furia: topeFuria, usos: 2, experiencia: 2, olvidada: false });
  const tres = recibirDano(dos, 1);
  expect(tres).toMatchObject({ furia: topeFuria, usos: 3, experiencia: 3, olvidada: true });
  expect(empezarTurno(tres)).toEqual(tres);
  expect(recibirDano(tres, 1)).toEqual({ ...tres, vida: tres.vida - 1 });
});
