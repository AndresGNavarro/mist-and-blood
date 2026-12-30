import { expect, test } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import type { Campo } from '../src/mundo/campo.ts';
import { Efectos } from '../src/mundo/efectos.ts';
import { cosechaTinta } from '../src/mundo/pool/cosechaTinta.ts';
import { estampa } from '../src/mundo/pool/estampa.ts';
import { magmaTinta } from '../src/mundo/pool/magmaTinta.ts';
import { mazoTinta } from '../src/mundo/pool/mazoTinta.ts';
import { crearCorte } from '../src/mundo/pool/planoCorte.ts';
import { astillas, corriente, cresta, halo, oleaje, PALETAS, tajo, venda } from '../src/mundo/pool/trazosTinta.ts';

test('Corte de tinta dibuja todos los momentos de Estampa que usan las cartas', () => {
  const comunes = ['nombre', 'idea', 'tardaArea', 'conjura', 'brota', 'rastro', 'terreno', 'huella', 'escudo', 'encuadre'];
  const propios = new Set([...Object.keys(cosechaTinta), ...Object.keys(magmaTinta), ...Object.keys(mazoTinta)]);
  expect(Object.keys(estampa).filter((m) => !propios.has(m) && !comunes.includes(m))).toEqual([]);
});

test('un golpe marca hasta tres alcanzados y no pisa una carga ni otro golpe reciente', () => {
  const corte = crearCorte(), u = corte.paso.uniforms, camara = new PerspectiveCamera(), en = [0, 1, 2, 3].map((x) => new Vector3(x, 1, -5));
  const cuantos = () => { corte.pintar(camara, { overrideMaterial: null } as never, [], () => {}); return u.cantidad.value; };
  corte.impacto([], 1);
  expect(corte.paso.enabled).toBe(false);
  corte.impacto(en, 0.8);
  expect(corte.enPausa()).toBe(true);
  expect(cuantos()).toBe(3);
  corte.avanzar(0.57);
  corte.impacto([en[0]], 0.8);
  expect(corte.enPausa()).toBe(false);
  corte.avanzar(0.1);
  corte.impacto([en[0]], 0.8);
  expect(corte.enPausa()).toBe(true);
  expect(cuantos()).toBe(1);
  corte.preparar(2, 1, en[0]);
  corte.impacto(en, 0.8);
  expect(corte.enPausa()).toBe(false);
  corte.avanzar(0.95);
  corte.impacto(en, 0.8);
  expect(corte.enPausa()).toBe(true);
});

test('los trazos de tinta se retiran solos al terminar', () => {
  const efectos = new Efectos(), c = { efectos, camara: new PerspectiveCamera() } as unknown as Campo, p = PALETAS.fuego, a = new Vector3(), b = new Vector3(1, 0, 0);
  const base = efectos.grupo.children.length;
  tajo(c, a, p);
  oleaje(c, a, [b], p);
  astillas(c, a, 1, p);
  corriente(c, a, () => b, 0.5, p[1], p[2]);
  halo(c, () => a, p, 1, 0.5);
  cresta(c, a, b, p, 1);
  venda(c, () => a, p, 0.5);
  expect(efectos.grupo.children.length).toBe(base + 7);
  for (let i = 0; i < 40; i++) efectos.actualizar(1 / 30);
  expect(efectos.grupo.children.length).toBe(base);
});
