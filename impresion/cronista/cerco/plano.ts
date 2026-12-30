import * as T from 'three';
import { crearFotograma } from '../../../src/mundo/fotograma.ts';
import { suave } from '../../../src/mundo/ruido.ts';

// El reloj de la escena se detiene durante el dibujo de impacto y recupera el desfase al salir.
export function relojCine(t: number, sol: boolean) {
  const s = t - 1.34;
  if (s <= 0) return t;
  const duracion = sol ? 0.47 : 0.12;
  const retraso = sol ? 0.64 : 1;
  return t - Math.min(s, duracion) * retraso * (1 - suave(duracion, 1.46, s));
}

export function crearPlano() {
  const { paso, u, proyectar, imprimir } = crearFotograma();

  function rodar(
    camara: T.PerspectiveCamera,
    escena: T.Scene,
    actor: T.Vector3,
    sitios: T.Vector3[],
    t: number,
    impacto: number,
    sol: boolean,
    agua: boolean,
    activo: boolean,
    halo: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>,
    ocultar: T.Object3D[],
    dibujar: () => void,
    nivelConjuro = 0,
  ) {
    const s = t - impacto,
      e = agua ? 0.55 : 1;
    const prepara = suave(-1, -0.41, s) * suave(-0.03, -0.22, s) * e;
    const pausa = !sol && s >= 0.02 && s < 0.14;
    const eco = suave(0, 0.16, s) * suave(sol ? 1.24 : 0.73, 0.16, s) * e;
    const pico = suave(-0.055, 0.02, s) * suave(sol ? 0.58 : 0.41, 0.075, s) * e;
    const golpe = suave(0, 0.034, s) * suave(0.41, 0.045, s);
    const barrido = suave(-0.28, -0.13, s) * suave(0.02, -0.11, s);
    paso.enabled = activo && s < 1.72;
    halo.visible = false;
    if (!paso.enabled) {
      dibujar();
      return;
    }
    const pos = camara.position.clone(),
      q = camara.quaternion.clone();
    const objetivo = actor.clone().setY(agua ? 0.7 : 1.14);
    const radio = pos.distanceTo(objetivo),
      angulo = Math.atan2(pos.x - objetivo.x, pos.z - objetivo.z);
    const mover = nivelConjuro === 2 || nivelConjuro === 3;
    if (mover && prepara > 0) {
      const theta = angulo + (sol ? 1.03 - 0.6 * t : 0.7 - 0.77 * t);
      const r = Math.min(radio, sol ? 5.25 : 4.29) * Math.max(1, 1.25 / camara.aspect);
      const cerca = objetivo.clone().add(new T.Vector3(Math.sin(theta) * r, sol ? 1.1 : 0.69, Math.cos(theta) * r));
      camara.position.lerp(cerca, prepara);
      camara.lookAt(objetivo);
      camara.quaternion.slerp(q, 1 - prepara);
      camara.rotateZ((sol ? -0.051 : 0.14) * prepara);
    }
    const impulso = sol ? eco * 0.044 : pausa ? 0.06 : golpe * 0.062;
    if (mover) camara.translateZ(-radio * impulso);
    if (mover && !pausa) {
      camara.rotateZ(Math.sin(64 * s) * golpe * (sol ? 0.009 : 0.024) * e);
      camara.translateY(Math.sin(86 * s) * golpe * 0.077 * e);
    }
    camara.updateMatrixWorld();
    if (sol && prepara > 0.001) {
      halo.visible = true;
      const detras = camara.getWorldDirection(new T.Vector3());
      halo.position
        .copy(objetivo)
        .addScaledVector(detras, 1.47)
        .add(new T.Vector3(0, 0.26, 0));
      halo.scale.setScalar(2.96 * (0.38 + 0.62 * prepara));
      const h = halo.material.uniforms;
      h.fuerza.value = prepara;
      h.tiempo.value = t;
      h.agua.value = +agua;
    }
    u.cantidad.value = sitios.length;
    if (agua) u.acento.value.set(.015, .65, .99);
    else u.acento.value.set(.94, .096, .038);
    proyectar(camara, objetivo, u.origen.value);
    sitios.forEach((v, i) => proyectar(camara, v.clone().setY(agua ? 0.12 : 0.83), u.blancos.value[i]));
    u.sol.value = +sol;
    u.agua.value = +agua;
    u.t.value = t;
    u.tiempo.value = s;
    u.aspecto.value = camara.aspect;
    u.pausa.value = +pausa;
    u.prepara.value = prepara;
    u.pico.value = pico;
    u.eco.value = eco;
    u.movimiento.value = mover ? Math.max(barrido, impulso * 8) * e : 0;
    try {
      imprimir(escena, ocultar, dibujar);
    } finally {
      camara.position.copy(pos);
      camara.quaternion.copy(q);
      camara.updateMatrixWorld();
      halo.visible = false;
    }
  }
  return { paso, rodar };
}
