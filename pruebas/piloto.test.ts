import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { Piloto } from '../src/mundo/piloto.ts';

const base = 'public/effekseer/';
test('el piloto incluye WebAssembly, los cinco proyectos editables y sus texturas locales', () => {
  expect(WebAssembly.validate(new Uint8Array(readFileSync(base + 'runtime/effekseer.wasm')))).toBe(true);
  for (const nombre of ['cometa', 'pira', 'marea', 'rocio', 'anima']) {
    const datos = readFileSync(base + nombre + '.efkefc');
    expect(datos.toString('ascii', 0, 4)).toBe('EFKE');
    const bloques = new Map<string, Buffer>();
    for (let i = 8; i < datos.length;) {
      const fin = i + 8 + datos.readUInt32LE(i + 4);
      expect(fin).toBeLessThanOrEqual(datos.length);
      bloques.set(datos.toString('ascii', i, i + 4), datos.subarray(i + 8, fin));
      i = fin;
    }
    expect(bloques.get('EDIT')?.length).toBeGreaterThan(0);
    expect(bloques.get('BIN_')?.toString('ascii', 0, 4)).toBe('SKFE');
    const info = bloques.get('INFO')!;
    const texturas = info.toString('utf16le').match(/texturas\/[\w-]+\.png/g) ?? [];
    expect(texturas.length).toBeGreaterThan(0);
    expect(texturas.length).toBe(info.readUInt32LE(4));
    for (const ruta of texturas) expect(readFileSync(base + ruta).toString('ascii', 1, 4)).toBe('PNG');
  }
});

afterEach(() => { vi.unstubAllGlobals(); });

function simularMotor(fallar = false) {
  const h = { exists: true, setScale: vi.fn(), setSpeed: vi.fn() };
  const contexto = {
    init: vi.fn(), update: vi.fn(), stopAll: vi.fn(), play: vi.fn(() => h),
    setRestorationOfStatesFlag: vi.fn(), setProjectionMatrix: vi.fn(), setCameraMatrix: vi.fn(), draw: vi.fn(),
    loadEffect: (ruta: string, _: number, ok: () => void, error: (motivo: string, ruta: string) => void) => {
      if (fallar && ruta.endsWith('marea.efkefc')) error('Ausente', ruta);
      else ok();
      return { ruta };
    },
  };
  vi.stubGlobal('window', { setTimeout });
  vi.stubGlobal('document', { createElement: () => ({}), head: { append: (script: HTMLScriptElement) => script.onload!(new Event('load')) } });
  vi.stubGlobal('effekseer', { initRuntime: (_: string, ok: () => void) => ok(), createContext: () => contexto });
  const destino = new THREE.WebGLRenderTarget(2, 2);
  const render = { getContext: vi.fn(), resetState: vi.fn(), getRenderTarget: () => destino, setRenderTarget: vi.fn() } as unknown as THREE.WebGLRenderer;
  return { render, contexto, h, escena: new THREE.Scene() };
}

test('el piloto respeta la pausa, el ritmo del juego y los cortes entre cartas', async () => {
  const { render, contexto, h, escena } = simularMotor();
  const p = await Piloto.cargar(render, escena);
  const capa = escena.children[0];
  expect(capa.visible).toBe(false);
  p.lanzar('cometa', new THREE.Vector3(1, 2, 3), .7, .5);
  expect(contexto.play).toHaveBeenCalledWith({ ruta: expect.stringMatching(/cometa\.efkefc$/) }, 1, 2, 3);
  expect(h.setScale).toHaveBeenCalledWith(.7, .7, .7);
  expect(h.setSpeed).toHaveBeenCalledWith(.5);
  p.actualizar(0);
  expect(contexto.update).not.toHaveBeenCalled();
  p.actualizar(1 / 120);
  expect(contexto.update).toHaveBeenCalledWith(.5);
  expect(capa.visible).toBe(true);
  p.limpiar(); p.limpiar();
  expect(contexto.stopAll).toHaveBeenCalledTimes(1);
  expect(capa.visible).toBe(false);
  p.lanzar('anima', new THREE.Vector3(), 1);
  h.exists = false;
  p.actualizar(1 / 30);
  expect(capa.visible).toBe(false);
});

test('si falla un proyecto, la escena conserva solo sus efectos originales', async () => {
  const { render, escena } = simularMotor(true);
  await expect(Piloto.cargar(render, escena)).rejects.toThrow('marea.efkefc');
  expect(escena.children).toHaveLength(0);
});

test('las partículas devuelven a Three el destino del patio antes del posprocesado', async () => {
  const { render, contexto, escena } = simularMotor();
  const p = await Piloto.cargar(render, escena);
  p.lanzar('marea', new THREE.Vector3(), 1);
  const m = escena.children[0] as THREE.Mesh;
  const destino = render.getRenderTarget();
  vi.mocked(render.resetState).mockClear();
  m.onAfterRender(render, escena, new THREE.PerspectiveCamera(), m.geometry, m.material as THREE.Material, new THREE.Group());
  expect(contexto.setRestorationOfStatesFlag).toHaveBeenCalledWith(false);
  expect(contexto.draw).toHaveBeenCalledOnce();
  expect(render.setRenderTarget).toHaveBeenCalledWith(destino);
  expect(contexto.draw).toHaveBeenCalledBefore(vi.mocked(render.resetState));
  expect(render.resetState).toHaveBeenCalledBefore(vi.mocked(render.setRenderTarget));
});
