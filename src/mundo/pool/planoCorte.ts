import * as T from 'three';
import { crearFotograma } from '../fotograma.ts';
import { suave } from '../ruido.ts';

/** Dibuja en coordenadas de pantalla sin modificar la cámara ni el reloj de la partida. */
export function crearCorte() {
  const { paso, u, proyectar, imprimir } = crearFotograma();
  const centro = new T.Vector3();
  let mas: T.Vector3[] = []; // los demás alcanzados por el mismo golpe
  let s = 0,
    intensidad = 1,
    contacto = false;
  function cancelar() {
    paso.enabled = false;
  }
  const enPausa = () => paso.enabled && contacto && s < 0.035;
  return {
    /** Cuánto se ven las rayas de velocidad a pantalla completa, de 0 a 1. El fotograma de siluetas no cambia. */
    rayas: 1,
    paso,
    cancelar,
    enPausa,
    /** `acento` cambia el color de la voz por el de un elemento. */
    preparar(nivel: number, dura: number, pie: T.Vector3, acento?: T.Color) {
      paso.enabled = true;
      contacto = false;
      mas = [];
      s = -dura;
      centro.copy(pie).setY(0.18);
      intensidad = 0.46 + 0.18 * nivel;
      if (acento) u.acento.value.set(acento.r, acento.g, acento.b);
      else if (nivel === 1) u.acento.value.set(0.57, 0.64, 0.76);
      else if (nivel === 2) u.acento.value.set(1, 0.58, 0.095);
      else u.acento.value.set(0.94, 0.096, 0.038);
    },
    proyectil(en: T.Vector3, vuelo: number, furia: number) {
      paso.enabled = true;
      contacto = false;
      mas = [];
      s = -vuelo;
      centro.copy(en);
      intensidad = 0.55 + 0.15 * furia;
      u.acento.value.set(1, 0.42 - 0.11 * furia, 0.035);
    },
    golpear(en: T.Vector3, evento?: 'baja' | 'herida') {
      if (evento) {
        paso.enabled = true;
        intensidad = 0.56;
        if (evento === 'baja') u.acento.value.set(0.46, 0.78, 0.72);
        else u.acento.value.set(0.95, 0.18, 0.05);
      }
      centro.copy(en);
      mas = [];
      contacto = true;
      s = 0;
    },
    /** El golpe fuerte de una carta, con hasta tres alcanzados. No interrumpe lo que se está cargando ni un golpe reciente. */
    impacto(en: T.Vector3[], fuerza: number, acento?: T.Color) {
      if (!en.length || (paso.enabled && (contacto ? s < 0.62 : s < -0.12))) return;
      if (acento) u.acento.value.set(acento.r, acento.g, acento.b);
      paso.enabled = true;
      intensidad = fuerza;
      centro.copy(en[0]);
      mas = en.slice(1, 3).map((p) => p.clone());
      contacto = true;
      s = 0;
    },
    avanzar(dt: number) {
      if (!paso.enabled) return;
      s += dt;
      if (s >= 1.72) cancelar();
    },
    pintar(camara: T.PerspectiveCamera, escena: T.Scene, ocultar: T.Object3D[], dibujar: () => void) {
      camara.updateMatrixWorld();
      [centro, ...mas].forEach((p, i) => proyectar(camara, p, u.blancos.value[i]));
      u.cantidad.value = 1 + mas.length;
      proyectar(camara, centro.clone().setY(Math.max(0.97, centro.y)), u.origen.value);
      u.t.value = s + 2;
      u.tiempo.value = s;
      u.aspecto.value = camara.aspect;
      u.pausa.value = Number(enPausa());
      u.prepara.value = suave(-0.87, -0.22, s) * suave(0, -0.11, s) * intensidad * this.rayas;
      u.pico.value = contacto ? suave(0.33, 0.06, s) * intensidad * this.rayas : 0;
      u.eco.value = suave(0.04, 0.17, s) * suave(0.84, 0.18, s) * intensidad * this.rayas;
      imprimir(escena, ocultar, dibujar);
    },
  };
}
