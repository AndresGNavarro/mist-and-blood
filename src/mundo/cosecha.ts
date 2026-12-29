import * as THREE from 'three';
import heroes from '../datos/heroes.json' with { type: 'json' };
import { conjuroCosecha, curarPorBaja, pasosCosecha, resolverCosecha, type Arco } from '../reglas/cosecha.ts';
import { topeFuria, type MitadFuria } from '../reglas/furia.ts';
import { ANCHO, type Celda } from '../reglas/hexagonos.ts';
import { lugar, parejo, type Campo } from './campo.ts';
import { BRASA, BRONCE, HUESO, ORO, POLVO } from './efectos.ts';
import { arco, cinta, enviar, espiral, virote } from './estelas.ts';
import { brote, huella } from './materia.ts';
import { limitar, suave } from './ruido.ts';
import { sello } from './sellos.ts';

const destino = { x: 0, y: 0 };
const enemigos = [{ x: 1, y: 0 }, { x: 0, y: -1 }];
const botin = [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
const punto = ({ x, y }: Celda) => lugar(x, y);
const VIDA = new THREE.Color('#73eab4');
type Narrar = (mensaje: string) => void;

/** En el patio usamos un camino despejado. El escudo y la recogida parten del último hexágono. */
function preparar(c: Campo, pasos: number, pisa?: (i: number, t: number) => void) {
  c.situar({ yo: [-pasos, 0], munecos: enemigos.map(({ x, y }) => [x, y]), lejos: 1.22, mira: .4 });
  if (!pasos) return .18;
  const camino = Array.from({ length: pasos }, (_, i) => lugar(1 + i - pasos, 0));
  const dura = pasos * .67;
  c.efectos.zona(camino, dura + .35, HUESO);
  c.en(.15, () => c.yo.heroe.caminar(pasos * ANCHO / dura));
  c.mueve(c.yo.raiz, punto(destino), .15, dura, parejo);
  c.en(.15 + dura, () => c.yo.heroe.caminar(0));
  if (pisa) for (let i = 0; i < pasos; i++) { const t = .15 + dura * (i + 1) / pasos; c.en(t, () => pisa(i, t)); }
  return .35 + dura;
}

/** El relieve gira con la moneda. La estela empieza al recogerla y acaba en la campana. */
function moneda(c: Campo, casilla: Celda, desde: number) {
  const grupo = new THREE.Group(), inicio = punto(casilla).setY(.26), vuelo = .61;
  const oro = new THREE.MeshStandardMaterial({ color: '#ebad41', emissive: '#8c5016', metalness: .7, roughness: .38 });
  const brillo = new THREE.MeshBasicMaterial({ color: ORO.clone().multiplyScalar(2.1) });
  grupo.add(new THREE.Mesh(new THREE.CylinderGeometry(.136, .136, .036, 24).rotateX(Math.PI / 2), oro));
  for (const lado of [-1, 1]) {
    grupo.add(new THREE.Mesh(new THREE.TorusGeometry(.116, .009, 6, 24).translate(0, 0, lado * .019), brillo));
    grupo.add(new THREE.Mesh(new THREE.BoxGeometry(.084, .084, .012).rotateZ(Math.PI / 4).translate(0, 0, lado * .021), brillo));
  }
  c.efectos.agregar(grupo, desde + vuelo, (_, t) => {
    const k = limitar((t - desde) / vuelo);
    grupo.position.copy(inicio);
    if (k) grupo.position.lerp(c.yo.escudo, k);
    grupo.position.y += Math.sin(k * Math.PI) * .85 + Math.sin(t * 3) * .045 * (1 - k);
    grupo.rotation.set(-.33, t * 2.6 + 4 * k, .2);
    grupo.scale.setScalar(1 - suave(.76, 1, k));
  });
  c.en(desde, () => {
    c.efectos.onda(inicio, .54, .42, ORO);
    cinta(c.efectos, arco(inicio, c.yo.escudo, .85), ORO, vuelo, { ancho: .12, cola: .26 });
  });
  c.en(desde + vuelo, () => c.efectos.estallido(c.yo.escudo, ORO, .32, .23));
}

/** El elemento queda en la casilla `dura` segundos, desde que la pisa. */
function terreno(c: Campo, elemento: string, casilla: Celda, dura: number) {
  const e = c.efectos, p = punto(casilla);
  if (elemento === 'lava') {
    huella(e, p, 'brasa', 1.28, dura);
    brote(e, p, 'brasa', .85, .56, .81);
  } else if (elemento === 'tierra') {
    huella(e, p, 'tierra', 1.28, dura);
    const rocas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1),
      new THREE.MeshStandardMaterial({ color: '#71594d', flatShading: true }), 20);
    const laja = new THREE.Object3D();
    for (let i = 0; i < rocas.count; i++) {
      const a = i * 2.4, radio = .78 + .14 * Math.sin(7 * i), altura = .19 + .15 * Math.cos(i * 11);
      laja.position.set(radio * Math.cos(a), -.07, radio * Math.sin(a));
      laja.rotation.set(.32, -a, -.53 + .21 * Math.sin(i));
      laja.scale.set(.086, altura, .17);
      laja.updateMatrix();
      rocas.setMatrixAt(i, laja.matrix);
    }
    rocas.position.copy(p); rocas.frustumCulled = false;
    e.agregar(rocas, dura - .3, (_, t) => { rocas.position.y = -.36 + .36 * suave(0, .32, t) * suave(dura - .3, dura - 1.1, t); });
    e.polvo(p, 28, .85);
  }
}

function superior(c: Campo, nivel: Arco, cantidad: number, narrar: Narrar) {
  const monedas = botin.slice(0, cantidad).map((p) => ({ ...p, visible: true }));
  const pasos = conjuroCosecha(nivel).pasos, recorrido = pasos ? Array.from({ length: pasos }, (_, i) => ({ x: 1 + i - pasos, y: 0 })) : [destino];
  const r = resolverCosecha(nivel, destino, monedas, enemigos, 0, recorrido);
  const { yo, efectos: e } = c, pie = punto(destino), color = r.dano ? BRASA : ORO;
  const gesto = preparar(c, r.pasos, (i, t) => { if (r.rastro[i]) terreno(c, r.elemento, r.rastro[i], fin + 1.84 - t); }), golpe = gesto + .88, escudo = gesto + 2.1;
  const recoger = escudo + .28, fin = recoger + .67 + .18 * Math.max(0, r.recogidas.length - 1);
  r.recogidas.forEach((m, i) => moneda(c, m, recoger + i * .18));
  if (r.pasos) narrar(`Mover ${r.pasos} · Deja ${r.elemento} en cada casilla que pisa.`);
  c.en(gesto, () => {
    narrar(r.versos[r.versos.length - 1].verso);
    yo.heroe.hacer('cosecha');
    e.voz(() => yo.maza, nivel, c.camara, .92);
    sello(e, pie, 'oma', 'baluarte', color, 1.04, .88, { dura: 1.14 });
  });
  if (r.dano) c.tension(gesto + .19, .69);
  c.en(golpe, () => {
    const impacto = yo.maza.setY(.06);
    e.chispas(impacto, new THREE.Vector3(0, 1, 0), 22 + nivel * 9);
    e.onda(impacto, r.dano ? 3.1 : 1.56, .74, color);
    e.alumbrar(impacto.clone().setY(.7), color, 5 * nivel, .7);
    c.temblar(.012 * nivel);
    // La ceniza asciende en espiral y se condensa al frente del escudo.
    espiral(e, pie, BRONCE, 1.28, 1.12, .52, 1.35, nivel + 1, .94, .12);
    e.soltar({ n: 80 + nivel * 25, en: () => pie.clone().add(new THREE.Vector3().randomDirection().setY(.05)),
      color: POLVO, hacia: new THREE.Vector3(0, 1, 0), rapidez: [1, 3], cae: .75, tam: .045, dura: [.95, 1.43], a: () => yo.escudo });
    if (r.dano) {
      c.destello();
      e.zona(r.area.map(punto), 1.17, BRASA);
      for (const celda of r.area) {
        huella(e, punto(celda), 'brasa', .92, 1.12);
        brote(e, punto(celda), 'brasa', .52, .92, .84);
      }
    }
  });
  c.en(golpe + .32, () => {
    for (const rival of r.alcanzados) {
      const m = c.munecos[enemigos.indexOf(rival)];
      m.sacudir(punto(rival).normalize(), 5);
      c.decir(`−${r.dano}`, m.raiz, 1.65, 'golpe-2');
    }
  });
  const resultado = [`Escudo ${r.escudo}`, r.elemento && `Deja ${r.elemento}`,
    r.dano ? `${r.alcanzados.length} enemigos reciben ${r.dano} de daño` : ''].filter(Boolean).join(' · ');
  c.en(escudo, () => {
    e.placa(pie, Math.PI / 2, 1.86, 1.12);
    e.alumbrar(yo.escudo, ORO, 8, .72);
    c.decir(`Escudo ${r.escudo}`, yo.raiz, 2.12, 'voz-2');
    narrar(`${resultado} · Recoger 1`);
  });
  c.en(fin, () => {
    const n = r.recogidas.length;
    if (r.furia) {
      e.onda(pie, 1.14, .76, BRASA);
      c.decir('+1 Furia', yo.raiz, 2.04, 'voz-3');
    }
    narrar(`${resultado} · ${n} ${n === 1 ? 'moneda' : 'monedas'} · Furia ${r.furia}/${topeFuria}`);
  });
  return fin + 1.84;
}

function inferior(c: Campo, narrar: Narrar) {
  const { yo, efectos: e } = c, llegada = preparar(c, pasosCosecha);
  const maxima = heroes.baluarte.vida;
  let vida = maxima - enemigos.length;
  narrar(`Mover ${pasosCosecha} · Vida ${vida}/${maxima}`);
  c.en(llegada, () => {
    e.zona([punto(destino)], 3.7, VIDA);
    narrar('Un aliado derriba a dos enemigos junto al Baluarte en la misma ronda.');
  });
  // Las bajas son parte de la demostración. Mover no inflige daño.
  enemigos.forEach((baja, i) => {
    const t = llegada + .92 + 1.32 * i, m = c.munecos[i], blanco = punto(baja).setY(1.1);
    c.en(t - .42, () => virote(e, new THREE.Vector3(-5, 1.65, -3), blanco, HUESO, .42, { alto: .42 }));
    c.en(t, () => {
      e.estallido(blanco, BRONCE, .56);
      e.polvo(m.raiz.position);
      m.raiz.visible = false;
      enviar(e, blanco, yo.pecho, VIDA, .51, .7);
    });
    c.en(t + .51, () => {
      vida = curarPorBaja(destino, baja, true, vida, maxima);
      espiral(e, punto(destino), VIDA, .78, .61, .29, 1.78);
      c.decir('+1 vida', yo.raiz, 2.08, 'curacion');
      narrar(`${i + 1} ${i ? 'bajas adyacentes' : 'baja adyacente'} · Vida ${vida}/${maxima}`);
    });
  });
  return llegada + 4.62;
}

export function ensayarCosecha(c: Campo, mitad: MitadFuria, nivel: Arco, monedas: number, narrar: Narrar) {
  c.ensayar((patio) => mitad === 'superior' ? superior(patio, nivel, monedas, narrar) : inferior(patio, narrar));
}
