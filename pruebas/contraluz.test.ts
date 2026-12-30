import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { acabadoTinta } from '../src/mundo/pintura.ts';
import { entintar } from '../src/mundo/tinta.ts';
import { Captura } from '../src/mundo/captura.ts';

describe('Acabado de los escenarios', () => {
  it('mantiene el rumbo del claro cuando cambia la orientación, la distancia focal o el formato de pantalla', () => {
    const camara = new THREE.PerspectiveCamera(43, 16 / 9, 0.18, 440);
    const pase = acabadoTinta(camara, 'bosque');
    const render = { setRenderTarget: vi.fn(), render: vi.fn() } as unknown as THREE.WebGLRenderer;
    const entrada = new THREE.WebGLRenderTarget(), salida = new THREE.WebGLRenderTarget();
    for (const [aspecto, fov, giro] of [[16 / 9, 43, 0], [9 / 16, 24, 0.7]]) {
      camara.aspect = aspecto;
      camara.fov = fov;
      camara.rotation.set(-0.3, giro, 0);
      camara.updateProjectionMatrix();
      camara.updateMatrixWorld();
      pase.render(render, salida, entrada, 0, false);
      const campo = pase.uniforms.uCampo.value;
      const desdeColor = new THREE.Vector3(campo.x * .6, campo.y * -.4, -1).transformDirection(pase.uniforms.uCamara.value);
      const desdeEscena = new THREE.Vector3(.6, -.4, 0).unproject(camara).normalize();
      expect(desdeColor.distanceTo(desdeEscena)).toBeLessThan(1e-6);
    }
    entrada.dispose(); salida.dispose(); pase.dispose();
  });

  it('selecciona el acabado de tela de cada héroe solo si trae mapa de rugosidad', () => {
    for (const nombre of ['baluarte', 'cronista', 'ballestera', 'velada']) for (const mapa of [new THREE.Texture(), null]) {
      const modelo = new THREE.Group(), material = new THREE.MeshStandardMaterial({ name: nombre, roughnessMap: mapa });
      modelo.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
      entintar(modelo);
      expect(Object.hasOwn(material.defines ?? {}, 'TELA_BALUARTE')).toBe(nombre === 'baluarte' && !!mapa);
      expect(Object.hasOwn(material.defines ?? {}, 'TELA_BALLESTERA')).toBe(nombre === 'ballestera' && !!mapa);
      expect(Object.hasOwn(material.defines ?? {}, 'TELA_CRONISTA')).toBe(nombre === 'cronista' && !!mapa);
      expect(Object.hasOwn(material.defines ?? {}, 'TELA_VELADA')).toBe(nombre === 'velada' && !!mapa);
    }
  });

  it('reserva el doble contraluz para los héroes sin cambiar el modelo ni los colores de su textura', () => {
    const textura = new THREE.Texture();
    for (const heroe of [false, true]) {
      const modelo = new THREE.Group(), geometria = new THREE.BoxGeometry();
      const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
      const cuerpo = new THREE.Mesh(geometria, material);
      modelo.add(cuerpo);
      entintar(modelo, textura, heroe);
      expect(material.map).toBe(textura);
      expect(material.defines).toHaveProperty('PINTADO');
      expect(Object.hasOwn(material.defines ?? {}, 'HEROE')).toBe(heroe);
      expect(cuerpo.geometry).toBe(geometria);
      expect(modelo.children).toHaveLength(2); // cuerpo y contorno
    }
  });

  it('lee el lienzo una sola vez por captura solicitada', () => {
    const captura = new Captura(), toBlob = vi.fn();
    const lienzo = { toBlob } as unknown as HTMLCanvasElement;
    captura.tomar(lienzo);
    expect(toBlob).not.toHaveBeenCalled();
    captura.pedir('Puente');
    captura.tomar(lienzo);
    captura.tomar(lienzo);
    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', expect.any(Number));
  });
});
