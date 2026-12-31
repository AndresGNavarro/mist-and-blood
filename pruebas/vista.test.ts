import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import datos from '../src/datos/escenarios/junquera.json';
import bosque from '../src/datos/escenarios/bosque.json';
import taberna from '../src/datos/escenarios/taberna.json';
import { centro } from '../src/reglas/hexagonos.ts';
import { AEREA, LEJOS, tramo, Vista } from '../src/mundo/vista.ts';

const evento = (tipo: string, mas: object) => Object.assign(new Event(tipo, { cancelable: true }), mas);
let ventana: EventTarget, raiz: EventTarget, lienzo: EventTarget, camara: THREE.PerspectiveCamera, vista: Vista;
/** Distancia, inclinación y giro de la vista. */
const como = () => new THREE.Spherical().setFromVector3(camara.position.clone().sub(vista.mira));
const pasa = (segundos: number) => { for (let i = 0; i < segundos * 60; i++) vista.actualizar(1 / 60, 3); };
const rueda = (muescas: number) => { for (let i = 0; i < Math.abs(muescas); i++) lienzo.dispatchEvent(evento('wheel', { deltaY: 100 * Math.sign(muescas) * Math.min(1, Math.abs(muescas) - i), deltaMode: 0, ctrlKey: false })); pasa(2); };
const acercarEn = (clientX: number, clientY: number, ctrlKey = false) => {
  lienzo.dispatchEvent(evento('wheel', { clientX, clientY, deltaY: ctrlKey ? -12.5 : -100, deltaMode: 0, ctrlKey }));
};
const arrastra = (boton: number, dx: number, dy: number) => {
  const e = (tipo: string, x: number, y: number) => evento(tipo, { pointerId: 1, pointerType: 'mouse', button: boton, clientX: x, clientY: y, pageX: x, pageY: y });
  lienzo.dispatchEvent(e('pointerdown', 400, 400));
  for (let i = 1; i <= 10; i++) { raiz.dispatchEvent(e('pointermove', 400 + (dx * i) / 10, 400 + (dy * i) / 10)); pasa(0.02); }
  raiz.dispatchEvent(e('pointerup', 400 + dx, 400 + dy)); pasa(2);
};
const ir = (id: string) => { const l = datos.lugares.find((v) => v.id === id)!; vista.volar(new THREE.Vector3(...(l.desde as [number, number, number])), new THREE.Vector3(...(l.mira as [number, number, number])), true); pasa(0.1); };

describe('la vista del pueblo', () => {
  const nueva = (tejado?: (x: number, z: number) => number, lugar: ConstructorParameters<typeof Vista>[2] = datos, quieto = false, piso?: (x: number, z: number) => number) => {
    ventana = new EventTarget(); vi.stubGlobal('window', ventana);
    raiz = new EventTarget();
    lienzo = Object.assign(new EventTarget(), { style: {}, clientWidth: 1600, clientHeight: 900, ownerDocument: raiz, getRootNode: () => raiz, setPointerCapture() {}, releasePointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }) });
    const [lente, lejos] = lugar === bosque ? [43, 440] : lugar === taberna ? [24, 300] : [38, 900];
    camara = new THREE.PerspectiveCamera(lente, 16 / 9, 0.3, lejos); vista = new Vista(camara, lienzo as HTMLElement, lugar, { matches: quieto }, tejado, piso);
  };
  beforeEach(() => nueva());

  it('desde cada lugar sube al mapa al llegar al tope y vuelve a la inclinación y distancia originales', () => {
    for (const { id } of datos.lugares) {
      ir(id); const antes = como();
      rueda(tramo(antes.radius) / 0.11 - 0.01);
      expect(vista.enMapa, id).toBe(false); expect(como().phi, id).toBeCloseTo(AEREA);
      expect(como().radius, id).toBeCloseTo(Math.max(LEJOS, antes.radius), 1);
      rueda(40); expect(vista.enMapa, id).toBe(true); expect(como().phi, id).toBe(0);
      rueda(-tramo(antes.radius) / 0.11); expect(como().radius, id).toBeCloseTo(antes.radius); expect(como().phi, id).toBeCloseTo(antes.phi);
      expect(vista.enMapa, id).toBe(false); expect(como().theta, id).toBeCloseTo(antes.theta);
    }
  });
  it('en la portada se ve a los cuatro héroes en cualquier pantalla, y no atiende la rueda', () => {
    for (const aspecto of [21 / 9, 16 / 9, 4 / 3, 1, 9 / 19.5]) {
      nueva(); camara.aspect = aspecto; vista.posar(datos.portada); pasa(20);
      const antes = camara.position.clone(); rueda(10); expect(vista.enMapa).toBe(false); expect(camara.position.distanceTo(antes)).toBeLessThan(1.5); // solo se mece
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
    expect(vista.enMapa).toBe(true); rueda(-1); expect(vista.mira.distanceTo(antes)).toBeCloseTo(0);
  });
  it('al subir pasa por encima de las casas, y al volver queda como estaba', () => {
    const casa = 9; nueva((_, z) => (z > 7 && z < 12 ? casa : -Infinity));
    vista.volar(new THREE.Vector3(0, 1.8, 4.6), new THREE.Vector3(0, 1, 0), true); pasa(0.1); const antes = camara.position.clone(), radio = como().radius;
    let cruza = false; for (let i = 0; i < 40; i++) { rueda(0.5); const { y, z } = camara.position; if (z > 7.5 && z < 11.5) { cruza = true; expect(y).toBeGreaterThan(casa - 0.1); } }
    expect(cruza).toBe(true); rueda(-tramo(radio) / 0.11); pasa(1); expect(camara.position.distanceTo(antes)).toBeLessThan(0.05);
  });
  it('en pantallas táctiles, juntar dos dedos también la lleva hasta arriba', () => {
    ir('puente');
    const dedo = (tipo: string, id: number, x: number) => evento(tipo, { pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: 400, pageX: x, pageY: 400 });
    for (let vez = 0; vez < 4; vez++) {
      lienzo.dispatchEvent(dedo('pointerdown', 1, 200)); lienzo.dispatchEvent(dedo('pointerdown', 2, 600));
      for (let i = 1; i <= 10; i++) { raiz.dispatchEvent(dedo('pointermove', 1, 200 + i * 13)); raiz.dispatchEvent(dedo('pointermove', 2, 600 - i * 13)); pasa(0.02); }
      raiz.dispatchEvent(dedo('pointerup', 1, 330)); raiz.dispatchEvent(dedo('pointerup', 2, 470)); pasa(1);
    }
    expect(vista.enMapa).toBe(true); expect(como().phi).toBe(0);
    lienzo.dispatchEvent(dedo('pointerdown', 1, 330)); lienzo.dispatchEvent(dedo('pointerdown', 2, 470));
    lienzo.dispatchEvent(evento('touchstart', { touches: [{ clientX: 530, clientY: 400 }, { clientX: 670, clientY: 400 }] }));
    raiz.dispatchEvent(dedo('pointermove', 1, 270)); raiz.dispatchEvent(dedo('pointermove', 2, 530)); pasa(1);
    raiz.dispatchEvent(dedo('pointerup', 1, 270)); raiz.dispatchEvent(dedo('pointerup', 2, 530));
    expect(vista.enMapa).toBe(false); expect(como().radius).toBeLessThan(LEJOS);
    expect(vista.mira.x).toBeCloseTo(datos.mapa.x - 200 / 9);
    expect(vista.mira.z).toBeCloseTo(datos.mapa.z - 50 / 9);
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

  describe.each([datos, bosque, taberna])('mapa completo · $nombre', (lugar) => {
    it('encuadra todo el terreno con el norte arriba en horizontal, cuadrado y vertical', () => {
      nueva(undefined, lugar);
      vista.jugar(new THREE.Vector3(2, 0, 1), true); pasa(1);
      const aviso = vi.fn();
      vista.alMapa(aviso);
      rueda(3); expect(vista.enMapa).toBe(false);
      rueda(1); expect(vista.enMapa).toBe(true);
      rueda(10); expect(aviso.mock.calls).toEqual([[true, false]]);
      const { x, z, lado } = lugar.mapa;
      for (const aspecto of [21 / 9, 16 / 9, 1, 9 / 19.5]) {
        camara.aspect = aspecto; camara.updateProjectionMatrix(); pasa(0.05); camara.updateMatrixWorld();
        const proyectar = (x: number, z: number) => new THREE.Vector3(x, 0, z).project(camara);
        const medio = proyectar(x, z);
        expect(medio.x).toBeCloseTo(0); expect(medio.y).toBeCloseTo(0);
        expect(proyectar(x, z - lado / 2).y).toBeCloseTo(Math.min(1, aspecto));
        expect(proyectar(x + lado / 2, z).x).toBeCloseTo(Math.min(1, 1 / aspecto));
        for (const px of lugar.limites.x) for (const pz of lugar.limites.z) {
          const p = proyectar(px, pz);
          expect(Math.abs(p.x)).toBeLessThan(1); expect(Math.abs(p.y)).toBeLessThan(1); expect(Math.abs(p.z)).toBeLessThan(1);
        }
      }
      rueda(-1); expect(aviso.mock.calls).toEqual([[true, false], [false, false]]);
      expect(vista.fija).toBe(true); expect(camara.fov).toBe(24);
    });
    it('normaliza la rueda en píxeles, líneas, páginas y gesto de panel táctil', () => {
      for (const [deltaMode, deltaY, ctrlKey] of [[0, 100, false], [1, 100 / 33, false], [2, 0.25, false], [0, 12.5, true]]) {
        nueva(undefined, lugar, true);
        vista.jugar(new THREE.Vector3(), true); pasa(0.02);
        const mover = (signo: number) => {
          const e = evento('wheel', { deltaY: Number(deltaY) * signo, deltaMode, ctrlKey });
          lienzo.dispatchEvent(e); expect(e.defaultPrevented).toBe(true); vista.actualizar(1 / 60, 3);
        };
        mover(1); expect(como().radius).toBeCloseTo(25 * Math.exp(0.11));
        mover(1); mover(1); mover(1); expect(vista.pesoMapa).toBe(1);
        mover(-1); expect(vista.pesoMapa).toBe(0); expect(como().radius).toBeCloseTo(38 * Math.exp(-0.11));
      }
    });
    it.each([false, true])('la rueda centra el primer punto y suelta al grupo, movimiento reducido %s', (quieto) => {
      nueva(undefined, lugar, quieto);
      const heroe = new THREE.Vector3(1, 0, 2);
      vista.jugar(heroe, true); pasa(1); rueda(5);
      const aviso = vi.fn(); vista.alMapa(aviso);
      acercarEn(980, 315);
      // Una ráfaga de rueda sigue acercando mientras se mueve el puntero.
      acercarEn(501, 578);
      pasa(1 / 60);
      expect(vista.pesoMapa === 0).toBe(quieto);
      expect(aviso.mock.calls).toEqual([[false, true]]);
      heroe.set(-2, 0, 3); pasa(2);
      const { x, z, lado } = lugar.mapa;
      expect(vista.mira.x).toBeCloseTo(x + lado * 0.2);
      expect(vista.mira.z).toBeCloseTo(z - lado * 0.15);
      expect(como().radius).toBeCloseTo(38 * Math.exp(-0.22));
      vista.jugar(heroe); pasa(2);
      expect(vista.mira.distanceTo(new THREE.Vector3(-2, 1, 3))).toBeLessThan(0.01);
    });
    it('en vertical usa el rectángulo del lienzo, el relieve y el gesto del panel táctil', () => {
      const piso = (x: number) => 1 + x * 0.02;
      nueva(undefined, lugar, true, piso);
      const rect = { left: 70, top: 20, width: 400, height: 860 };
      Object.assign(lienzo, { getBoundingClientRect: () => rect });
      camara.aspect = rect.width / rect.height; camara.updateProjectionMatrix();
      vista.jugar(new THREE.Vector3(), true); vista.mapa(true); pasa(0.1); camara.updateMatrixWorld();
      const x = lugar.mapa.x - lugar.mapa.lado * 0.2;
      const destino = new THREE.Vector3(x, piso(x), lugar.mapa.z + lugar.mapa.lado * 0.18);
      const p = destino.clone().project(camara);
      acercarEn(rect.left + rect.width * (1 + p.x) / 2, rect.top + rect.height * (1 - p.y) / 2, true);
      pasa(0.1);
      expect(vista.mira.distanceTo(destino)).toBeLessThan(0.002);
    });
    it('respeta los extremos del escenario y evita apuntar al vacío en las franjas exteriores', () => {
      nueva(undefined, lugar);
      const heroe = new THREE.Vector3(1, 0, 1);
      vista.jugar(heroe, true); vista.mapa(true, true); pasa(1);
      acercarEn(50, 300); heroe.set(3, 0, -2); pasa(2);
      expect(vista.mira.distanceTo(new THREE.Vector3(3, 1, -2))).toBeLessThan(0.01);
      for (const lado of [0, 1]) {
        vista.mapa(true, true); pasa(0.1);
        acercarEn(351 + lado * 898, 1 + lado * 898); pasa(2);
        expect(vista.mira.x).toBeCloseTo(lugar.limites.x[lado]);
        expect(vista.mira.z).toBeCloseTo(lugar.limites.z[lado]);
      }
    });
    it('seguir al grupo y cambiar de encuadre por código respeta el mapa y las escenas', () => {
      nueva(undefined, lugar);
      const heroe = new THREE.Vector3();
      vista.jugar(heroe, true); vista.acercarse(38); pasa(2); expect(vista.enMapa).toBe(false);
      vista.mapa(true); pasa(0.25);
      expect(vista.pesoMapa).toBeGreaterThan(0); expect(vista.pesoMapa).toBeLessThan(1);
      rueda(-1); expect(vista.pesoMapa).toBe(0);
      vista.mapa(true); pasa(1);
      const norte = camara.position.clone();
      heroe.set(4, 0, -4); arrastra(0, 200, 100);
      expect(camara.position.distanceTo(norte)).toBeCloseTo(0);
      vista.mapa(false); pasa(2);
      expect(vista.mira.distanceTo(new THREE.Vector3(4, 1, -4))).toBeLessThan(0.01);
    });
  });

  it('el botón mapa conserva un encuadre libre al volver y una nueva toma lo sustituye', () => {
    ir('capilla'); arrastra(2, 85, 0); arrastra(0, 120, 20);
    const antes = camara.position.clone(), centro = vista.mira.clone();
    vista.mapa(true); pasa(1); arrastra(2, 100, 10);
    vista.mapa(false); pasa(1);
    expect(camara.position.distanceTo(antes)).toBeLessThan(0.01);
    expect(vista.mira.distanceTo(centro)).toBeLessThan(0.01);
    vista.mapa(true); pasa(1); ir('puente');
    expect(vista.pesoMapa).toBe(0); expect(vista.enMapa).toBe(false);
    expect(vista.mira.x).toBeCloseTo(-1.4);
  });
  it('invertir la rueda al empezar a abrir el mapa conserva la continuidad de una toma cercana', () => {
    ir('lope');
    vista.mapa(true); pasa(0.1);
    const radio = como().radius;
    const rayo = new THREE.Raycaster();
    camara.updateMatrixWorld();
    rayo.setFromCamera(new THREE.Vector2(0.1, 0), camara);
    const punto = rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3())!;
    acercarEn(880, 450); pasa(1 / 60);
    expect(como().radius).toBeLessThan(radio * 1.1);
    pasa(1);
    expect(vista.mira.distanceTo(punto)).toBeLessThan(0.01);
  });
  it('explorar desde una toma cercana mantiene el giro y el botón vuelve a la zona elegida', () => {
    ir('lope'); arrastra(2, 85, 0);
    const giro = como().theta;
    vista.mapa(true); pasa(1);
    acercarEn(620, 540); pasa(2);
    expect(vista.fija).toBe(false); expect(como().theta).toBeCloseTo(giro);
    expect(como().radius).toBeGreaterThan(20);
    expect(vista.mira.x).toBeCloseTo(-27); expect(vista.mira.z).toBeCloseTo(-2);
    const antes = camara.position.clone();
    vista.mapa(true); pasa(1); vista.mapa(false); pasa(1);
    expect(camara.position.distanceTo(antes)).toBeLessThan(0.01);
  });

  describe('la cámara de juego', () => {
    const heroe = new THREE.Vector3();
    beforeEach(() => { ir('loma'); heroe.set(-2, 0, 14); vista.jugar(heroe); pasa(3); });
    const sobre = () => Math.hypot(vista.mira.x - heroe.x, vista.mira.z - heroe.z);

    it('llega volando hasta el grupo y no gira ni cabecea', () => {
      const antes = como(); expect(vista.fija).toBe(true); expect(sobre()).toBeLessThan(0.05);
      ventana.dispatchEvent(evento('keydown', { code: 'KeyE' })); pasa(0.5); ventana.dispatchEvent(evento('keyup', { code: 'KeyE' }));
      arrastra(2, 200, 80); rueda(3);
      expect(como().theta).toBeCloseTo(antes.theta); expect(como().phi).toBeCloseTo(antes.phi);
    });
    it('la rueda pasa del tablero al mapa y desde ahí vuelve al tablero', () => {
      rueda(3.6); expect(camara.position.y - vista.mira.y).toBeLessThanOrEqual(LEJOS); expect(vista.aire).toBe(1);
      rueda(60); expect(vista.enMapa).toBe(true); expect(como().phi).toBe(0);
      const lejos = como().radius; rueda(-60); expect(como().radius).toBeLessThan(lejos / 2); expect(vista.aire).toBe(0);
      expect(vista.fija).toBe(true); expect(vista.enMapa).toBe(false); expect(sobre()).toBeLessThan(0.05);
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
