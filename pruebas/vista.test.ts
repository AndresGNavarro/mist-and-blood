import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import datos from '../src/datos/escenarios/junquera.json';
import { centro } from '../src/reglas/hexagonos.ts';
import { AEREA, LEJOS, tramo, Vista } from '../src/mundo/vista.ts';

const evento = (tipo: string, mas: object) => Object.assign(new Event(tipo, { cancelable: true }), mas);
let ventana: EventTarget, raiz: EventTarget, lienzo: EventTarget, camara: THREE.PerspectiveCamera, vista: Vista;
/** Distancia, inclinación y giro de la vista. */
const como = () => new THREE.Spherical().setFromVector3(camara.position.clone().sub(vista.mira));
const pasa = (segundos: number) => { for (let i = 0; i < segundos * 60; i++) vista.actualizar(1 / 60, 3); };
const rueda = (muescas: number) => { for (let i = 0; i < Math.abs(muescas); i++) lienzo.dispatchEvent(evento('wheel', { deltaY: 100 * Math.sign(muescas) * Math.min(1, Math.abs(muescas) - i), deltaMode: 0, ctrlKey: false })); pasa(2); };
const arrastra = (boton: number, dx: number, dy: number) => {
  const e = (tipo: string, x: number, y: number) => evento(tipo, { pointerId: 1, pointerType: 'mouse', button: boton, clientX: x, clientY: y, pageX: x, pageY: y });
  lienzo.dispatchEvent(e('pointerdown', 400, 400));
  for (let i = 1; i <= 10; i++) { raiz.dispatchEvent(e('pointermove', 400 + (dx * i) / 10, 400 + (dy * i) / 10)); pasa(0.02); }
  raiz.dispatchEvent(e('pointerup', 400 + dx, 400 + dy)); pasa(2);
};
const ir = (id: string) => { const l = datos.lugares.find((v) => v.id === id)!; vista.volar(new THREE.Vector3(...(l.desde as [number, number, number])), new THREE.Vector3(...(l.mira as [number, number, number])), true); pasa(0.1); };

describe('la vista del pueblo', () => {
  const nueva = (tejado?: (x: number, z: number) => number) => {
    ventana = new EventTarget(); vi.stubGlobal('window', ventana);
    raiz = new EventTarget();
    lienzo = Object.assign(new EventTarget(), { style: {}, clientWidth: 1600, clientHeight: 900, ownerDocument: raiz, getRootNode: () => raiz, setPointerCapture() {}, releasePointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }) });
    camara = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 900); vista = new Vista(camara, lienzo as HTMLElement, datos.limites, { matches: false }, tejado);
  };
  beforeEach(() => nueva());

  it('al alejarse con la rueda termina desde el aire, y al acercarse vuelve a bajar', () => {
    for (const { id } of datos.lugares) {
      ir(id); const antes = como();
      rueda(40); expect(como().phi, id).toBeCloseTo(AEREA); expect(como().radius, id).toBeCloseTo(LEJOS);
      rueda(-tramo(antes.radius) / 0.11); expect(como().radius, id).toBeCloseTo(antes.radius); expect(como().phi, id).toBeCloseTo(antes.phi);
    }
  });
  it('en la portada se ve a los cuatro héroes en cualquier pantalla, y no atiende la rueda', () => {
    for (const aspecto of [21 / 9, 16 / 9, 4 / 3, 1, 9 / 19.5]) {
      nueva(); camara.aspect = aspecto; vista.posar(datos.portada); pasa(20);
      const antes = camara.position.clone(); rueda(10); expect(camara.position.distanceTo(antes)).toBeLessThan(1.5); // solo se mece
      camara.updateMatrixWorld();
      for (const { x, z } of datos.portada.heroes) for (const y of [6.5, 8.3]) {
        const p = new THREE.Vector3(x, y, z).project(camara);
        expect(Math.abs(p.x), `ancho ${aspecto}`).toBeLessThan(0.98); expect(p.y, `alto ${aspecto}`).toBeGreaterThan(aspecto > 1.2 ? -0.93 : -0.62); expect(p.y).toBeLessThan(0.35); // en vertical, el menú ocupa la parte de abajo
      }
    }
    vista.posar(null); ir('loma'); const antes = como(); rueda(-3); expect(como().radius).toBeLessThan(antes.radius); // al salir, la vista responde otra vez
  });
  it('si el grupo se veía antes de subir, sigue a la vista desde el aire', () => {
    const [x, z] = centro(datos.inicio), grupo = new THREE.Vector3(x, 0, z), pasa2 = () => { for (let i = 0; i < 120; i++) { vista.actualizar(1 / 60, 3, grupo); camara.updateMatrixWorld(); } };
    ir('loma'); camara.updateMatrixWorld(); pasa2(); for (let i = 0; i < 12; i++) lienzo.dispatchEvent(evento('wheel', { deltaY: 100, deltaMode: 0, ctrlKey: false })); pasa2();
    const p = grupo.clone().project(camara); expect(Math.abs(p.x)).toBeLessThan(0.7); expect(Math.abs(p.y)).toBeLessThan(0.6);
    ir('colina'); camara.updateMatrixWorld(); pasa2(); const antes = vista.mira.clone(); for (let i = 0; i < 30; i++) lienzo.dispatchEvent(evento('wheel', { deltaY: 100, deltaMode: 0, ctrlKey: false })); pasa2();
    expect(vista.mira.distanceTo(antes)).toBeCloseTo(0);
  });
  it('al subir pasa por encima de las casas, y al volver queda como estaba', () => {
    const casa = 9; nueva((_, z) => (z > 7 && z < 12 ? casa : -Infinity));
    vista.volar(new THREE.Vector3(0, 1.8, 4.6), new THREE.Vector3(0, 1, 0), true); pasa(0.1); const antes = camara.position.clone();
    let cruza = false; for (let i = 0; i < 40; i++) { rueda(0.5); const { y, z } = camara.position; if (z > 7.5 && z < 11.5) { cruza = true; expect(y).toBeGreaterThan(casa - 0.1); } }
    expect(cruza).toBe(true); rueda(-tramo(antes.distanceTo(vista.mira)) / 0.11); pasa(1); expect(camara.position.distanceTo(antes)).toBeLessThan(0.05);
  });
  it('en pantallas táctiles, juntar dos dedos también la lleva hasta arriba', () => {
    ir('puente');
    const dedo = (tipo: string, id: number, x: number) => evento(tipo, { pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: 400, pageX: x, pageY: 400 });
    for (let vez = 0; vez < 4; vez++) {
      lienzo.dispatchEvent(dedo('pointerdown', 1, 200)); lienzo.dispatchEvent(dedo('pointerdown', 2, 600));
      for (let i = 1; i <= 10; i++) { raiz.dispatchEvent(dedo('pointermove', 1, 200 + i * 13)); raiz.dispatchEvent(dedo('pointermove', 2, 600 - i * 13)); pasa(0.02); }
      raiz.dispatchEvent(dedo('pointerup', 1, 330)); raiz.dispatchEvent(dedo('pointerup', 2, 470)); pasa(1);
    }
    expect(como().radius).toBeCloseTo(LEJOS); expect(como().phi).toBeCloseTo(AEREA);
  });
  it('se aleja sin brincos', () => {
    ir('plazoleta'); let antes = como();
    lienzo.dispatchEvent(evento('wheel', { deltaY: 2000, deltaMode: 0, ctrlKey: false }));
    for (let i = 0; i < 120; i++) { vista.actualizar(1 / 60, 3); const s = como(); expect(s.radius / antes.radius).toBeLessThan(1.05); expect(Math.abs(s.phi - antes.phi)).toBeLessThan(0.05); antes = s; }
  });
  it('arrastrar contra el borde del pueblo no gira ni aleja la vista', () => {
    ir('orilla'); const antes = como();
    for (let i = 0; i < 6; i++) arrastra(0, -500, -300);
    expect(vista.mira.x).toBe(datos.limites.x[1]); expect(vista.mira.z).toBe(datos.limites.z[1]);
    expect(como().theta).toBeCloseTo(antes.theta); expect(como().phi).toBeCloseTo(antes.phi); expect(como().radius).toBeCloseTo(antes.radius);
  });
  it('gira con Q y E, y se detiene al soltar', () => {
    ir('loma'); const antes = como();
    ventana.dispatchEvent(evento('keydown', { code: 'KeyE' })); pasa(0.5); ventana.dispatchEvent(evento('keyup', { code: 'KeyE' })); pasa(1);
    const giro = antes.theta - como().theta; expect(giro).toBeGreaterThan(0.6); expect(como().phi).toBeCloseTo(antes.phi);
    pasa(1); expect(antes.theta - como().theta).toBeCloseTo(giro);
    ventana.dispatchEvent(evento('keydown', { code: 'KeyQ' })); pasa(0.5); ventana.dispatchEvent(evento('keyup', { code: 'KeyQ' })); pasa(1);
    expect(como().theta).toBeCloseTo(antes.theta);
  });
  it('gira con el botón derecho o con la rueda presionada, sin cabecear si la mano va de lado', () => {
    for (const boton of [1, 2]) {
      ir('puente'); const antes = como();
      arrastra(boton, 200, 40); expect(Math.abs(como().theta - antes.theta)).toBeGreaterThan(1); expect(como().phi).toBeCloseTo(antes.phi);
      arrastra(boton, 0, 80); expect(como().phi).toBeLessThan(antes.phi - 0.3);
    }
  });

  describe('la cámara de juego', () => {
    const heroe = new THREE.Vector3();
    beforeEach(() => { ir('loma'); heroe.set(-2, 0, 14); vista.jugar(heroe); pasa(3); });
    const sobre = () => Math.hypot(vista.mira.x - heroe.x, vista.mira.z - heroe.z);

    it('llega volando hasta el grupo y no gira ni cabecea', () => {
      const antes = como(); expect(vista.fija).toBe(true); expect(sobre()).toBeLessThan(0.05);
      ventana.dispatchEvent(evento('keydown', { code: 'KeyE' })); pasa(0.5); ventana.dispatchEvent(evento('keyup', { code: 'KeyE' }));
      arrastra(2, 200, 80); rueda(5);
      expect(como().theta).toBeCloseTo(antes.theta); expect(como().phi).toBeCloseTo(antes.phi);
    });
    it('la rueda acerca y aleja sin pasar de la altura permitida', () => {
      rueda(60); expect(camara.position.y - vista.mira.y).toBeLessThanOrEqual(LEJOS); expect(vista.aire).toBe(1);
      const lejos = como().radius; rueda(-60); expect(como().radius).toBeLessThan(lejos / 2); expect(vista.aire).toBe(0);
    });
    it('acompaña a quien camina; al arrastrar se suelta y al volver a caminar lo alcanza', () => {
      for (let i = 0; i < 120; i++) { heroe.x += 2 / 60; vista.actualizar(1 / 60, 3); } pasa(2); expect(sobre()).toBeLessThan(0.05);
      arrastra(0, -300, 0); expect(sobre()).toBeGreaterThan(2);
      vista.jugar(heroe); pasa(2); expect(sobre()).toBeLessThan(0.05);
    });
    it('al ir a otro lugar vuelve la vista libre, con su lente', () => {
      expect(camara.fov).toBeLessThan(30); ir('puente'); pasa(3); expect(vista.fija).toBe(false); expect(camara.fov).toBe(38);
      const antes = como(); arrastra(2, 200, 0); expect(Math.abs(como().theta - antes.theta)).toBeGreaterThan(1);
    });
  });
});
