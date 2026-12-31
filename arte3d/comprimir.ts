import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Logger, NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

/** Comprime un personaje con meshoptimizer. Conserva triángulos, texturas, huesos y animaciones; solo guarda con menos decimales los movimientos, las normales y los UV. */
export async function comprimir(original: Uint8Array): Promise<Uint8Array> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = (await io.readBinary(original)).setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(
    dedup({ propertyTypes: [PropertyType.ACCESSOR] }),
    resample({ tolerance: 1e-5 }),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    // Las posiciones se quedan como están. Si se cuantizan, cambian las matrices de los huesos y `Heroe.punto` coloca los efectos de manos y armas a un metro de su lugar.
    quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeWeight: 8 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  return io.writeBinary(doc);
}

/** Comprime, en su lugar, todos los modelos de una carpeta ya compilada. Los originales de `public/heroes` no se tocan. */
export async function comprimirCarpeta(carpeta: string): Promise<{ archivos: number; antes: number; ahora: number }> {
  const suma = { archivos: 0, antes: 0, ahora: 0 };
  for (const f of readdirSync(carpeta).filter((n) => n.endsWith('.glb'))) {
    const original = readFileSync(`${carpeta}/${f}`), chico = await comprimir(original);
    writeFileSync(`${carpeta}/${f}`, chico);
    suma.archivos++; suma.antes += original.length; suma.ahora += chico.length;
  }
  return suma;
}
