import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import pueblo from '../src/datos/escenarios/junquera.json';
import taberna from '../src/datos/escenarios/taberna.json';
import { vegetacion } from '../src/mundo/ambiente.ts';
import { cargarPaisaje, indicePaisaje, LADO, METROS } from '../src/mundo/paisaje.ts';
import { alArroyo, alCamino, enMuelle, enPlaza, enPuente, lago } from '../src/mundo/terreno.ts';

const mapa = readFileSync('public/pueblo/clima.bin');
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

describe('La Junquera y El Plato de Más', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('lee el mapa de FastNoise Lite desde el noroeste y respeta sus límites', () => {
    expect(mapa.length).toBe(LADO * LADO * 4);
    expect(indicePaisaje(-METROS, -METROS)).toBe(0);
    expect(indicePaisaje(METROS, METROS)).toBe(mapa.length - 4);
    expect(indicePaisaje(0, METROS / LADO) - indicePaisaje(0, 0)).toBe(LADO * 4);
  });

  it('concentra humedad en las riberas y deja el centro de los caminos despejado', () => {
    const mojado: number[] = [], seco: number[] = [], centro: number[] = [], borde: number[] = [];
    for (let z = -40; z < 40; z++) for (let x = -40; x < 18; x++) {
      const k = indicePaisaje(x, z), d = Math.min(-lago(x, z), alArroyo(x, z) - 1.9), c = alCamino(x, z);
      if (Math.abs(d) < 1) mojado.push(mapa[k]);
      if (d < 6) continue;
      seco.push(mapa[k]);
      if (c < .5) centro.push(mapa[k + 2]);
      if (c > 1.15 && c < 1.75 && enPlaza(x, z) > 1.1) borde.push(mapa[k + 2]);
    }
    expect(media(mojado) - media(seco)).toBeGreaterThan(100);
    expect(media(borde) - media(centro)).toBeGreaterThan(70);
  });

  it('mantiene las flores fuera de los pasos y de los pies del grupo en la portada', () => {
    const lotes = vegetacion(new THREE.DataTexture(mapa, LADO, LADO)).filter(m => m.name === 'Flores');
    const matriz = new THREE.Matrix4(), posiciones: THREE.Vector3[] = [];
    for (const lote of lotes) for (let i = 0; i < lote.count; i++) {
      lote.getMatrixAt(i, matriz); posiciones.push(new THREE.Vector3().setFromMatrixPosition(matriz));
    }
    const loma = posiciones.filter(p => p.z >= 38), aldea = posiciones.filter(p => p.z < 38);
    expect(loma.length).toBeGreaterThan(0);
    expect(aldea.length).toBeGreaterThan(0);
    expect(loma.every(p => pueblo.portada.heroes.every(h => Math.hypot(p.x - h.x, p.z - h.z) > 1.19))).toBe(true);
    expect(aldea.every(({ x, z }) => alCamino(x, z) > 1.69 && enPlaza(x, z) > 1.03 && !enMuelle(x, z) && !enPuente(x, z))).toBe(true);
  });

  it.each(['roble', 'ribera'])('conserva tres canales de detalle para %s', async (nombre) => {
    const textura = sharp(`public/pueblo/${nombre}.webp`);
    expect(await textura.metadata()).toMatchObject({ width: 512, height: 512, channels: 3 });
    const { channels } = await textura.stats();
    expect(channels.every(c => c.stdev > 12)).toBe(true);
  });

  it('alinea las pisadas con la puerta y la bebida con la mesa de dados', async () => {
    const { data, info } = await sharp('public/pueblo/desgaste.webp').raw().toBuffer({ resolveWithObject: true });
    const muestra = (x: number, z: number, canal: number) => {
      const i = Math.floor((x / taberna.cuarto.ancho + .5) * info.width), j = Math.floor((.5 - z / taberna.cuarto.fondo) * info.height);
      return data[(j * info.width + i) * 3 + canal];
    };
    const mesa = taberna.muebles.find(m => m.tipo === 'mesa_dados')!;
    expect(muestra(taberna.puerta.x, -taberna.cuarto.fondo / 2 + .12, 0)).toBeGreaterThan(80);
    expect(muestra(mesa.x, mesa.z, 2)).toBeGreaterThan(100);
    expect(muestra(0, 0, 0)).toBe(0);
  });

  it('omite la descarga en modo original y descarta las capas incompletas', async () => {
    const fotos = new Map<string, THREE.Texture>([['madera', new THREE.Texture()]]);
    const leer = vi.spyOn(THREE.ImageBitmapLoader.prototype, 'loadAsync').mockResolvedValue({} as ImageBitmap);
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('location', { search: '?paisaje=original' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(12))));
    await cargarPaisaje(fotos);
    expect(leer).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    vi.stubGlobal('location', { search: '' });
    await cargarPaisaje(fotos);
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('materiales originales'), expect.objectContaining({ message: 'Tamaño inesperado de clima.bin' }));
    expect([...fotos.keys()]).toEqual(['madera']);
  });
});
