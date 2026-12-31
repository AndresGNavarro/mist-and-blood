// Lleva los conjuros del patio a La Junquera: mismos guiones, héroes y efectos, con la plazoleta de fondo y bandidos en vez de muñecos.
import * as THREE from 'three';
import { Campo } from '/src/mundo/campo.ts';
import { estampa } from '/src/mundo/pool/estampa.ts';
import { cosechaTinta } from '/src/mundo/pool/cosechaTinta.ts';
import { magmaTinta } from '/src/mundo/pool/magmaTinta.ts';
import { mazoTinta } from '/src/mundo/pool/mazoTinta.ts';
import { grimorio } from '/src/mundo/pool/momentosCronista.ts';
import { ensayarCronista } from '/src/mundo/pool/cronista.ts';
import { conSonidoDelGrimorio } from '/src/mundo/pool/cronistaSonido.ts';
import { conSonido, turnar } from '/src/mundo/pool/sonido.ts';
import * as cartas from '/src/mundo/pool/cartas.ts';
import mazos from '/src/datos/cartas.json';
import { animacion } from '/src/reglas/acciones.ts';
import { reloj } from '/trailer/reloj.js';

const mezcla = (a, b, k) => a + (b - a) * k, limitar = (x) => Math.min(1, Math.max(0, x)), suave = (k) => k * k * (3 - 2 * k);
const toma = turnar();
export { reloj };
const { sonidos } = reloj; // lo que suena y en qué segundo del plano
const mesa = { suena: (n, como) => sonidos.push({ t: reloj.t, tipo: 'capa', n: toma(n), como }), agacha: (queda, dura) => sonidos.push({ t: reloj.t, tipo: 'agacha', queda, dura }), tensa: (queda, dura) => sonidos.push({ t: reloj.t, tipo: 'tensa', queda, dura }) };
const tinta = conSonido({ ...estampa, ...cosechaTinta, ...magmaTinta, ...mazoTinta, nombre: 'tinta', idea: '' }, mesa), libro = conSonidoDelGrimorio(grimorio, mesa);

export async function armar(pueblo, origen = [-4, 0.02, -3.46]) {
  globalThis.__origen = origen;
  const lienzo = Object.assign(document.createElement('canvas'), { style: 'position:fixed;width:64px;height:27px;left:-99px' }), capa = document.createElement('div');
  document.body.append(lienzo, capa);
  const campo = await Campo.crear(lienzo, capa), { escena, compositor, camara, render } = pueblo;
  campo.render.setAnimationLoop(null); campo.efectos.corteDeTinta = true;
  const actores = [...campo.actores.values()], gente = new THREE.Group();
  // Los bandidos ocupan el lugar de los muñecos: heredan cómo se ladean y a dónde miran.
  const bandido = campo.actores.get('bandido').heroe;
  campo.munecos.forEach((m, i) => {
    const h = bandido.copia(); m.cuerpo.clear(); m.cuerpo.add(h.modelo); m.heroe = h; h.actualizar(i * 0.7, true);
    const actualiza = m.actualizar.bind(m), sacude = m.sacudir.bind(m), pone = m.poner.bind(m);
    m.poner = (p, r) => { pone(p, r); m.freno = 9; h.reposar(true); m.cae = 0; m.muere = false; };
    m.sacudir = (d, f) => { const v = m.raiz.position.clone().sub(campo.yo.raiz.position).setY(0); if (v.lengthSq() > .01 && f > 0) d = v.normalize(); sacude(d, f * .62); if (m.mortal && f > 1.5) m.muere = true; };
    m.actualizar = (dt) => { actualiza(dt); h.actualizar(dt, true); if (m.muere) { m.cae = Math.min(1, m.cae + dt / .55); const k = m.cae * m.cae; m.cuerpo.rotation.set(-1.5 * k, 0, 0); m.cuerpo.position.set(0, .16 * k, -.5 * k); } else m.cuerpo.position.set(0, 0, 0); };
  });
  gente.add(...actores.map((a) => a.raiz), ...campo.munecos.map((m) => m.raiz)); 
  const golpes = actores.flatMap((a) => [...a.golpes.values()].map((g) => g.grupo));
  escena.add(gente, ...golpes, campo.efectos.grupo);
  campo.efectos.voz = () => {}; // el medidor de los tres arcos es una ayuda del patio
  const clave = new THREE.SpotLight('#ffd2a0', 0, 16, .5, .9, 1.2), borde = new THREE.SpotLight('#7fd4ff', 0, 16, .5, .9, 1.2); escena.add(clave, clave.target, borde, borde.target);
  const fijos = () => escena.children.filter((o) => o !== gente && !o.isLight && o.visible);
  for (const f of pueblo.figuras) f.position.y = -60;
  for (const b of pueblo.encuentro?.banda ?? pueblo.rivales ?? []) b.raiz.visible = false;

  // La cámara la lleva cada plano. `c.camara(t)` devuelve de dónde mira, hacia dónde y con qué lente.
  const c = { campo, pueblo, camara: () => ({ de: [2, 4, 4], a: [-4, 1, -7], lente: 30 }), luz: 1, ritmo: () => 1, zoom: true };
  const mira = new THREE.Vector3(-4, 1, -7);
  // La tormenta solo cubre un trozo del cielo: en cada corte se gira para que quede detrás de lo que se ve.
  const nubes = pueblo.tormenta?.malla, centro = nubes?.geometry.getAttribute('position'), rumbo = centro && Math.atan2(centro.getX(20), -centro.getZ(20)), estaba = new THREE.Vector3(1e6, 0, 0);
  const girarCielo = () => { if (nubes && camara.position.distanceTo(estaba) > .5) nubes.rotation.y = rumbo - Math.atan2(mira.x - camara.position.x, camara.position.z - mira.z); estaba.copy(camara.position); };
  const { vista } = pueblo; for (const [n, v] of Object.entries({ mira, fija: false, aire: 0 })) Object.defineProperty(vista, n, { value: v, configurable: true });
  Object.assign(vista, { soltar() {}, actualizar() {
    const { de, a, lente = 30, rueda = 0 } = c.camara(reloj.t); camara.clearViewOffset(); camara.position.set(...de); mira.set(...a); camara.up.set(Math.sin(rueda), Math.cos(rueda), 0); camara.lookAt(mira); girarCielo();
    const q = campo.toma, o = campo.sombra; camara.fov = lente; camara.zoom = c.zoom ? mezcla(1, q.cerca, q.va) * (1 + .12 * campo.apagon - .03 * campo.luz) : 1; camara.updateProjectionMatrix();
    if (campo.temblor > .001 && !campo.corte.enPausa()) camara.position.add(new THREE.Vector3().randomDirection().multiplyScalar(campo.temblor * (c.tiembla ?? 1)));
  } });
  c.clave = 90; c.borde = 120;
  if (pueblo.encuentro) { pueblo.encuentro.alumbra = campo.yo.raiz.position; pueblo.cuidarRitmo = () => {}; }
  compositor.addPass(campo.corte.paso);
  const dibuja = compositor.render.bind(compositor);
  compositor.render = () => {
    const yo = campo.yo.raiz.position, haz = (l, x, y, z, f) => { l.position.set(yo.x + x, yo.y + y, yo.z + z); l.target.position.set(yo.x + .8, yo.y + 1, yo.z); l.intensity = f; };
    haz(clave, 4, 5.5, 5.5, c.clave); haz(borde, -4.5, 5, -4.5, c.borde);
    const luces = []; escena.traverse((l) => { if (l.isLight && l !== campo.efectos.luz) luces.push([l, l.intensity]); });
    const va = campo.sombra.va * .8, e = render.toneMappingExposure, amb = escena.environmentIntensity, fondo = escena.backgroundIntensity;
    for (const [l, f] of luces) l.intensity = f * (1 - .93 * va) * c.luz;
    escena.environmentIntensity = amb * (1 - .8 * va); escena.backgroundIntensity = fondo * (1 - .85 * va);
    render.toneMappingExposure = (c.expone ?? 1.4) * (1 - .55 * campo.apagon + .45 * campo.luz);
    campo.efectos.alto = render.domElement.height / (2 * Math.tan(camara.fov * Math.PI / 360) / camara.zoom);
    if (campo.corte.paso.enabled) campo.corte.pintar(camara, escena, [...fijos()], dibuja); else dibuja();
    for (const [l, f] of luces) l.intensity = f;
    render.toneMappingExposure = e; escena.environmentIntensity = amb; escena.backgroundIntensity = fondo;
  };
  // Lo mismo que hace el patio en cada cuadro, sin dibujar.
  window.__antes = (real) => {
    reloj.t += real;
    const paso0 = real * c.ritmo(reloj.t); campo.ritmo = c.ritmo(reloj.t);
    const quieto = Math.min(paso0, campo.congela); campo.congela -= quieto; campo.avanzar(paso0 - quieto);
    const { desde, dura } = campo.tensa, carga = !!dura && campo.reloj >= desde && campo.reloj < desde + dura && !!campo.fin;
    campo.apagon += (Number(carga) - campo.apagon) * (1 - Math.exp(-paso0 * (carga ? 7 : 16))); campo.luz *= Math.exp(-paso0 * 7);
    const dentro = (x) => Number(!!campo.fin && campo.reloj >= x.desde && campo.reloj < x.hasta), { sombra: o, toma: q } = campo;
    o.va += (dentro(o) * o.cuanta - o.va) * (1 - Math.exp(-paso0 * (dentro(o) ? 6 : 3))); q.va += (dentro(q) - q.va) * (1 - Math.exp(-paso0 * 3.4));
    campo.temblor *= Math.exp(-real * 11);
    // El claro de la niebla sigue a los héroes que están en escena.
    const vivos = actores.filter((a) => ['baluarte', 'ballestera', 'cronista', 'velada'].includes(a.quien.marca) && a.raiz.visible);
    pueblo.figuras.forEach((f, i) => { const a = vivos[i]; f.position.set(...(a ? a.raiz.position.toArray() : [0, -60, 0])); });
    pueblo.figuras.forEach((f) => { for (const h of f.children) h.visible = false; });
    pueblo.render.shadowMap.needsUpdate = true;
    if (pueblo.encuentro) pueblo.encuentro.alumbra = c.alumbra ?? campo.yo.raiz.position;
    c.cada?.(reloj.t, real);
  };
  const calla = () => {};
  c.lanzar = (heroe, id, mitad = 'superior', nivel = 3, extra = 2) => {
    campo.elegir(heroe); campo.camaraDramatica = true;
    if (heroe === 'cronista') return ensayarCronista(campo, libro, id, mitad, { nivel, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'], turnos: ['fuego', 'agua'], ...(typeof extra === 'object' ? extra : {}) }, calla);
    if (heroe === 'baluarte') {
      if (id === 'erupcion') return cartas.ensayarErupcion(campo, tinta, calla);
      if (id === 'cosecha') return cartas.ensayarCosechaCon(campo, tinta, mitad, nivel, extra, calla);
      if (id === 'magma') return cartas.ensayarMagmaCon(campo, tinta, mitad, extra, calla);
      return cartas['ensayar' + id[0].toUpperCase() + id.slice(1)](campo, tinta, ...(id === 'alud' ? [mitad, calla] : [mitad, nivel, calla]));
    }
    for (const k of mazos[heroe]) for (const a of [k.superior, k.inferior]) if (animacion(heroe, a) === id) { campo.efectos.corteDeTinta = false; const r = campo.probar(id, a, nivel); return r; }
    throw new Error('No existe ' + heroe + ' ' + id + ': ' + mazos[heroe].flatMap((k) => [k.superior, k.inferior]).map((a) => animacion(heroe, a)).join(' '));
  };
  c.mortales = (...i) => campo.munecos.forEach((m, j) => { m.mortal = i.includes(j); });
  campo.situar({}); campo.yo.raiz.visible = true;
  if (pueblo.compilar) await pueblo.compilar();
  return c;
}
