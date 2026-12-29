import { regionJunquera } from '../src/mundo/terreno.ts';
import sharp from 'sharp';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alcance, DURACION } from '../src/mundo/invasion.ts';
import { Niebla } from '../src/mundo/niebla.ts';
import { lumbre } from '../src/mundo/suelo.ts';

type Escenario = ConstructorParameters<typeof Niebla>[0];
function aldea() {
  vi.stubGlobal('createImageBitmap', vi.fn());
  const leer = vi.spyOn(THREE.ImageBitmapLoader.prototype, 'loadAsync').mockResolvedValue({} as ImageBitmap);
  const material = () => new THREE.MeshStandardMaterial();
  const obra = Object.fromEntries(['piedra', 'roca', 'madera', 'paja', 'yeso', 'corteza', 'ramitas', 'hoja', 'junco']
    .map(nombre => [nombre, material()])) as Escenario['superficies']['obra'];
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(), material());
  const c: Escenario = {
    region: { ...regionJunquera, lumbre },
    escena: new THREE.Scene(), sol: new THREE.DirectionalLight(), foco: new THREE.SpotLight(),
    lamparas: [{ en: new THREE.Vector3(), color: '#ff8a3c', fuerza: 10, alcance: 7, tiembla: true }],
    ventana: material(), ausentes: [new THREE.Group()], fogatas: [new THREE.Group()], reloj: { value: 0 }, cuantos: 4,
    superficies: { suelo, agua: new THREE.Mesh(new THREE.PlaneGeometry(), material()), matas: [], obra },
  };
  const niebla = new Niebla(c);
  const capas = niebla.grupo.children.find(o => o instanceof THREE.InstancedMesh)!;
  return { c, leer, niebla, suelo, manto: (capas.material as THREE.ShaderMaterial).uniforms };
}

describe('La invasión de La Junquera', () => {
  afterEach(() => { lumbre.value = 1; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('guarda la mancha, el surco oscuro y un hilo de luz más delgado', async () => {
    const textura = sharp('public/pueblo/raices.webp');
    expect(await textura.metadata()).toMatchObject({ width: 1024, height: 1024, channels: 3 });
    const { channels } = await textura.stats();
    expect(channels.every(c => c.min === 0 && c.max > 200)).toBe(true);
    expect(channels[2].mean).toBeLessThan(channels[1].mean);
  });

  it('precarga una sola vez y apaga las luces del pueblo solo al entrar', async () => {
    const { c, leer, niebla, suelo } = aldea();
    expect(leer).not.toHaveBeenCalled();
    await Promise.all([niebla.preparar(), niebla.preparar()]);
    expect(leer).toHaveBeenCalledTimes(1);
    expect(niebla.grupo.visible).toBe(false);
    expect(c.ausentes[0].visible).toBe(true);
    expect(lumbre.value).toBe(1);
    niebla.poner(); niebla.poner();
    expect(c.lamparas).toHaveLength(1 + c.cuantos);
    expect(c.lamparas[0].fuerza).toBe(0);
    expect(c.ausentes[0].visible).toBe(false);
    expect(lumbre.value).toBe(0);
    expect(suelo.material.defines?.SIN_LUMBRE).toBe(1);
    expect(niebla.grupo.children.filter(o => o instanceof THREE.Points)).toHaveLength(1);
  });

  it('sincroniza el avance y los claros de los aceros en la ceniza y el manto', async () => {
    const { niebla, manto } = aldea(), camara = new THREE.PerspectiveCamera();
    await niebla.preparar(); niebla.poner();
    const polvo = niebla.grupo.children.find(o => o instanceof THREE.Points)!;
    const particulas = (polvo.material as THREE.ShaderMaterial).uniforms;
    expect(particulas.uAceros).toBe(manto.uAceros);
    expect(particulas.uAlcance).toBe(manto.uAlcance);
    expect(niebla.avance).toBe(0);
    expect(manto.uAlcance.value).toBeLessThan(0);
    niebla.aceros[0].en.set(3, 1, 6);
    niebla.actualizar(DURACION / 2, camara);
    expect(niebla.avance).toBeCloseTo(0.5);
    expect(manto.uAceros.value[0].toArray()).toEqual([3, 1, 6, 1]);
    expect(manto.uAlcance.value).toBeGreaterThan(0);
    expect(manto.uAlcance.value).toBeLessThan(alcance(DURACION));
    niebla.actualizar(DURACION * 2, camara);
    expect(niebla.avance).toBe(1);
    expect(manto.uAlcance.value).toBe(alcance(DURACION));
  });

  it('con movimiento reducido muestra el estado final desde el primer cuadro', async () => {
    const { niebla, manto } = aldea();
    await niebla.preparar(); niebla.poner();
    niebla.actualizar(.01, new THREE.PerspectiveCamera(), true);
    expect(niebla.avance).toBe(1);
    expect(manto.uAlcance.value).toBe(alcance(DURACION));
  });

  it('omite las raíces al comparar con los materiales originales', async () => {
    vi.stubGlobal('location', { search: '?paisaje=original' });
    const { niebla, leer } = aldea();
    await niebla.preparar(); niebla.poner();
    expect(leer).not.toHaveBeenCalled();
    expect(niebla.grupo.visible).toBe(true);
  });

  it('mantiene la niebla y los aceros si no se puede descargar la máscara', async () => {
    const { c, leer, niebla, suelo } = aldea();
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('Sin conexión');
    leer.mockRejectedValue(error);
    niebla.poner(); await niebla.preparar();
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('raíces'), error);
    expect(niebla.grupo.visible).toBe(true);
    expect(c.escena.fog).toBeInstanceOf(THREE.FogExp2);
    expect(c.lamparas).toHaveLength(1 + c.cuantos);
    expect(suelo.material.defines?.SIN_LUMBRE).toBeUndefined();
    expect(niebla.grupo.children.some(o => o instanceof THREE.Points)).toBe(false);
  });
});
