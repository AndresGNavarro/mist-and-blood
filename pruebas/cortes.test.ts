import { expect, test } from 'vitest';
import { Group, InstancedMesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3 } from 'three';
import { Efectos } from '../src/mundo/efectos.ts';
import { CORTES, cintasDeTinta, estallidoLocal } from '../src/mundo/pool/cortes.ts';
import { GRUPOS } from '../src/mundo/pool/losetas.ts';
import { crearCorte } from '../src/mundo/pool/planoCorte.ts';

test('Tierra conserva destellos sin giro, Silencio queda quieto y Brasa oculta suelta chispas', () => {
  const e = new Efectos();
  for (const terreno of ['tierra', 'silencio', 'brasa'] as const) {
    cintasDeTinta(e, new Vector3(), terreno, 2);
    const m = e.grupo.children.at(-1) as InstancedMesh;
    const u = (m.material as ShaderMaterial).uniforms;
    const motas = m.count - u.n.value;
    if (terreno === 'silencio') expect(motas).toBe(0);
    else expect(motas).toBeGreaterThan(0);
    if (terreno === 'tierra') {
      expect(u.giro.value).toBe(0);
      expect(u.mineral.value).toBe(1);
    }
    if (terreno === 'brasa') expect(u.carbon.value).toBe(1);
  }
});

test('el fotograma de impacto restaura la escena, respeta la cámara y se cancela al cambiar de ensayo', () => {
  const corte = crearCorte(), escena = new Scene(), suelo = new Group(), oculto = new Group();
  oculto.visible = false;
  const camara = new PerspectiveCamera();
  camara.position.set(2, 3, 5);
  camara.lookAt(0, 1, 0);
  const pos = camara.position.clone(), q = camara.quaternion.clone();
  for (const nivel of [1, 2, 3]) {
    corte.preparar(nivel, 1, new Vector3());
    expect(corte.enPausa()).toBe(false);
    corte.golpear(new Vector3(.2, .17, 0));
    expect(corte.enPausa()).toBe(true);
    corte.pintar(camara, escena, [suelo, oculto], () => {
      expect(escena.overrideMaterial).toBeTruthy();
      expect(suelo.visible).toBe(false);
      expect(camara.position).toEqual(pos);
      expect(camara.quaternion.equals(q)).toBe(true);
      expect(camara.zoom).toBe(1);
    });
    expect(escena.background).toBeNull();
    expect(escena.overrideMaterial).toBeNull();
    expect(suelo.visible).toBe(true);
    expect(oculto.visible).toBe(false);
    corte.avanzar(.1);
    expect(corte.enPausa()).toBe(false);
    expect(corte.paso.enabled).toBe(true);
    corte.avanzar(2);
    expect(corte.paso.enabled).toBe(false);
  }
  corte.preparar(3, 1, new Vector3());
  corte.golpear(new Vector3());
  corte.cancelar();
  expect(corte.paso.enabled || corte.enPausa()).toBe(false);
});

test('Corte de tinta tiene un perfil propio para cada elemento y compuesto del patio', () => {
  const terrenos = Object.values(GRUPOS).flat();
  expect(Object.keys(CORTES).sort()).toEqual([...terrenos].sort());
  expect(new Set(terrenos.map(t => CORTES[t].join())).size).toBe(terrenos.length);
  const e = new Efectos(), inicio = e.grupo.children.length;
  for (const t of terrenos) {
    const pie = new Vector3(2, 0, -1);
    cintasDeTinta(e, pie, t, 2);
    estallidoLocal(e, pie, t, .8);
    e.actualizar(.42);
    expect(e.grupo.children).toHaveLength(inicio + 1);
    expect(e.grupo.children.at(-1)?.position).toEqual(pie);
    e.actualizar(2);
    expect(e.grupo.children).toHaveLength(inicio);
  }
});

test('el trazo respeta su sector, se apaga en la última ronda, se renueva y libera la malla al gastarse', () => {
  const e = new Efectos(), inicio = e.grupo.children.length;
  const vida = { mengua: 0, late: 0, fuera: 0 };
  cintasDeTinta(e, new Vector3(), 'incendio', 3600, vida, 0, { centro: 1, medio: .52 });
  const trazo = e.grupo.children.at(-1) as InstancedMesh;
  const u = (trazo.material as ShaderMaterial).uniforms;
  expect(u.sector.value.toArray()).toEqual([1, .52]);
  e.actualizar(.5);
  const altura = trazo.scale.y;
  vida.mengua = 1;
  e.actualizar(.02);
  expect(trazo.scale.y).toBeLessThan(altura);
  vida.mengua = 0;
  vida.late = 1;
  e.actualizar(.02);
  expect(u.fuerza.value).toBe(1);
  expect(trazo.scale.y).toBe(altura);
  vida.fuera = 1;
  e.actualizar(.02);
  e.actualizar(.02);
  expect(e.grupo.children).toHaveLength(inicio);
});
