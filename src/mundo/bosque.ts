import * as THREE from 'three';
import { camino, celdaEn, centro, clave, type Celda } from '../reglas/hexagonos.ts';
import { agua } from './agua.ts';
import { alba } from './alba.ts';
import { ACERO } from './animo.ts';
import { arboleda, doselDelMapa, sotobosque } from './arboleda.ts';
import { Captura } from './captura.ts';
import { pintarCielo } from './cielo.ts';
import { ajustarExterior, componerExterior, modeloDelGrupo, modeloRival, renderExterior } from './exterior.ts';
import { detallar } from './flora.ts';
import { BANDA, GRUPO } from './grupo.ts';
import { hitos } from './hitosBosque.ts';
import { Luces, type Lampara } from './luces.ts';
import { cuadricula, Marcha } from './marcha.ts';
import { Niebla } from './niebla.ts';
import { acabadoTinta } from './pintura.ts';
import { crearSuelo } from './senderos.ts';
import { cargarSuperficies, materiales } from './superficies.ts';
import { casillas, datos, geografia, paseo, piso, tablero } from './terrenoBosque.ts';
import { abrirHuecos } from './tinta.ts';
import { Vista } from './vista.ts';

export async function crearBosque(lienzo: HTMLCanvasElement, cambio: () => void) {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)'),
    reloj = { value: 0 },
    lumbre = { value: 1 };
  const render = renderExterior(lienzo),
    escena = new THREE.Scene(),
    camara = new THREE.PerspectiveCamera(43, 1, 0.18, 440);
  const acabado = acabadoTinta(camara, 'bosque'),
    compositor = componerExterior(render, escena, camara, acabado);
  const vista = new Vista(camara, lienzo, datos.limites, quieto, undefined, piso);
  const [fotos, grupo, bandido, jefe] = await Promise.all([
    cargarSuperficies('bosque', false),
    Promise.all(GRUPO.map(modeloDelGrupo)),
    modeloRival(BANDA.bandido),
    modeloRival(BANDA.jefe),
  ]);
  const { ambiente } = pintarCielo(render);
  escena.background = new THREE.Color('#59949d');
  escena.fog = new THREE.FogExp2(escena.background, 0.038);
  escena.environment = ambiente;
  escena.environmentIntensity = 0.24;
  const sol = new THREE.DirectionalLight('#ffcd82', 3.45),
    cielo = new THREE.HemisphereLight('#8fb9ff', '#415773', 0.53);
  // El rumbo lo marca el eje visual del puente al arco. Se alza la luz para que
  // las sombras crucen las tablas, aunque el disco se vea bajo en el horizonte.
  const [x, , z] = datos.vistas.find((v) => v.id === 'puente')!.desde;
  const rumbo = new THREE.Vector3(datos.santuario.x - x, 0, datos.santuario.z - z).normalize();
  sol.target.position.set(0, 0, -4);
  sol.position.copy(sol.target.position).addScaledVector(rumbo, 44).setY(35);
  acabado.uniforms.uClaro.value.copy(rumbo).setY(0.004).normalize();
  sol.castShadow = true;
  sol.shadow.mapSize.set(3072, 3072);
  sol.shadow.bias = -0.00046;
  sol.shadow.normalBias = 0.045;
  Object.assign(sol.shadow.camera, { left: -35, right: 35, top: 33, bottom: -33, near: 4, far: 120 });
  escena.add(sol, sol.target, cielo);

  const paleta = materiales({ fotos }, reloj);
  for (const m of Object.values(paleta)) m.aoMap = null;
  paleta.hoja.color.set('#7cacaf');
  paleta.brasa.emissive.set('#ffa042');
  paleta.brasa.defines = { ...paleta.brasa.defines, VIDRIO: 1, USE_UV: 1 };
  paleta.brasa.emissiveIntensity = 2.2;
  const { obra, luces: faroles } = hitos(paleta),
    { altos, bajos } = arboleda(paleta);
  const lamparas: Lampara[] = faroles.map((en) => ({ en, color: '#ff812f', fuerza: 14, alcance: 8.4, tiembla: true }));
  const luces = new Luces(lamparas, 6);
  luces.foco.intensity = 125;
  const suelo = crearSuelo(geografia, fotos, faroles, reloj, lumbre),
    arroyo = agua(geografia, reloj, ambiente, fotos);
  const matas = sotobosque(reloj, fotos.get('clima')),
    rayos = alba(reloj, faroles, suelo);
  const dosel = doselDelMapa();
  escena.add(suelo, arroyo, ...obra, altos, bajos, dosel, ...matas, rayos, luces.grupo);
  const niebla = new Niebla({
    region: { terreno: geografia, origen: datos.santuario, lumbre, manto: { x: [-45, 45], z: [-55, 40], paso: 1 }, polvo: { x: [-25, 25], z: [-41, 25] } },
    escena,
    sol,
    foco: luces.foco,
    lamparas,
    ventana: paleta.ventana,
    ausentes: [rayos, cielo],
    reloj,
    cuantos: grupo.length,
    fogatas: [],
    superficies: { suelo, agua: arroyo, matas, obra: paleta },
  });
  const figuras = grupo.map((h, i) => {
    const f = new THREE.Group(),
      [x, z] = centro(datos.inicio[i]);
    f.add(h.modelo);
    f.name = GRUPO[i].nombre;
    f.position.set(x, piso(x, z), z);
    h.mirar(Math.PI, true);
    return f;
  });
  const celdas = casillas(datos.enemigos),
    lineas = cuadricula(celdas.values(), piso, piso);
  const rivales = datos.enemigos.map((c, i) => {
    const h = c.tipo === 'jefe' ? jefe.copia() : bandido.copia();
    const [x, z] = centro(c),
      raiz = new THREE.Group();
    raiz.add(h.modelo);
    raiz.position.set(x, piso(x, z), z);
    h.mirar(Math.atan2(-x, -z * 0.6), true);
    h.actualizar(i * 0.31, true);
    escena.add(raiz);
    return { raiz, h };
  });
  // En el mapa se pueden localizar ambos bandos sin cambiar la escala de los modelos.
  const marcas: THREE.Mesh[] = [],
    aro = new THREE.RingGeometry(0.83, 1.09, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
  const rojo = new THREE.MeshBasicMaterial({ color: '#ff4933', toneMapped: false }),
    oro = new THREE.MeshBasicMaterial({ color: '#ffdf76', toneMapped: false });
  for (const [i, raiz] of [...figuras, ...rivales.map((r) => r.raiz)].entries()) {
    const anillo = new THREE.Mesh(aro, i < figuras.length ? oro : rojo);
    anillo.position.y = 0.12;
    raiz.add(anillo);
    marcas.push(anillo);
  }
  const marcha = new Marcha(figuras, new Map(grupo.entries()), piso, 0.65);
  marcha.situar(datos.inicio);
  escena.add(...figuras, niebla.grupo, marcha.marcas, lineas);

  let rejilla = false,
    parada = false,
    toma = '';
  const captura = new Captura();
  const focoGrupo = figuras[0].position.clone();
  const esMeta = () => clave(marcha.actual) === clave(datos.destino);
  const tableroGlobal = () => vista.plano(65, 67, 0, 0.5);
  const mirar = (id: string) => {
    const t = datos.vistas.find((v) => v.id === id);
    if (id === 'mapa') tableroGlobal();
    else if (t) vista.volar(new THREE.Vector3().fromArray(t.desde), new THREE.Vector3().fromArray(t.mira), true);
    else vista.jugar(focoGrupo, true, camara.aspect < 1 ? 37 : 29);
    toma = id;
    marcha.marcas.visible = vista.fija || toma === 'mapa';
    lineas.visible = marcha.marcas.visible && rejilla;
    for (const m of marcas) m.visible = toma === 'mapa' || lineas.visible;
  };
  const invadir = async () => {
    await niebla.preparar();
    niebla.poner();
    paleta.brasa.emissive.set('#61d6de');
    paleta.brasa.emissiveIntensity = 1.19;
    paleta.forja.color.set('#99b0dc');
    dosel.material.color.set('#7e72b5');
    render.shadowMap.needsUpdate = true;
  };
  const disponible = (c: Celda) => celdas.has(clave(c));
  function andar(pasos: Celda[], seguir = true) {
    if (seguir) mirar('grupo');
    parada = false;
    marcha.caminar(pasos);
    cambio();
  }
  const recorrer = () => {
    if (marcha.andando) {
      parada = !parada;
      if (parada) grupo.forEach((h) => h.caminar(0));
      else mirar('grupo');
      cambio();
    } else {
      const pasos = paseo(marcha.actual, esMeta() ? datos.inicio[0] : datos.destino, disponible);
      if (pasos?.length) andar(pasos);
    }
  };

  // La puntería sigue el lomo del puente, incluso sobre el cauce hundido.
  const { puente } = datos;
  const plano = new THREE.PlaneGeometry(puente.ancho, puente.largo, 1, 12).rotateX(-Math.PI / 2).translate(puente.x, 0, puente.z);
  const v = plano.getAttribute('position');
  for (let i = 0; i < v.count; i++) v.setY(i, tablero(v.getZ(i)));
  const paso = new THREE.Mesh(plano),
    rayo = new THREE.Raycaster(),
    punto = new THREE.Vector2();
  function buscar(e: PointerEvent) {
    const r = lienzo.getBoundingClientRect();
    punto.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    rayo.setFromCamera(punto, camara);
    const [p] = rayo.intersectObjects([paso, suelo]);
    if (!p) return null;
    const c = celdaEn(p.point.x, p.point.z);
    return disponible(c) ? camino(marcha.actual, c, disponible) : null;
  }
  let inicio: PointerEvent | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    inicio = e.isPrimary && e.button === 0 ? e : null;
    vista.soltar();
  });
  lienzo.addEventListener('pointercancel', () => {
    inicio = null;
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (marcha.andando || e.buttons || !marcha.marcas.visible) return;
    const r = buscar(e);
    marcha.marcar(r);
    lienzo.style.cursor = r?.length ? 'pointer' : '';
  });
  lienzo.addEventListener('pointerleave', () => {
    if (!marcha.andando) marcha.marcar(null);
  });
  lienzo.addEventListener('pointerup', (e) => {
    const pulsado = inicio;
    inicio = null;
    if (marcha.andando || !marcha.marcas.visible || !pulsado || Math.hypot(pulsado.clientX - e.clientX, pulsado.clientY - e.clientY) > 6) return;
    const pasos = buscar(e);
    if (pasos?.length) andar(pasos, toma !== 'mapa');
  });

  let densidad = Math.min(1.5, Math.max(1, devicePixelRatio), Math.max(0.75, 1800 / Math.max(1, lienzo.clientWidth))),
    previo = 0,
    cuadros = 0,
    suma = 0,
    fotograma = 0;
  const medir = import.meta.env.DEV && new URLSearchParams(location.search).has('medir');
  const muestra = new Uint8Array(4);
  document.addEventListener('visibilitychange', () => {
    previo = 0;
    cuadros = 0;
    suma = 0;
  });
  const ajustar = () => {
    ajustarExterior(render, compositor, camara, acabado, densidad);
    if (toma === 'mapa') tableroGlobal();
  };
  new ResizeObserver(ajustar).observe(lienzo);
  ajustar();
  const inicial = new URLSearchParams(location.search).get('vista');
  mirar(inicial && (inicial === 'mapa' || inicial === 'grupo' || datos.vistas.some((v) => v.id === inicial)) ? inicial : 'puente');
  if (toma !== 'mapa') vista.actualizar(0, 7);
  if (location.hash === '#niebla') await invadir();
  render.setRenderTarget(compositor.readBuffer);
  const compila = render.compileAsync(escena, camara);
  render.setRenderTarget(null);
  await compila;
  render.shadowMap.needsUpdate = true;
  render.setAnimationLoop((ahora) => {
    const inicioCuadro = medir ? performance.now() : 0;
    const real = previo ? Math.max(0, ahora - previo) / 1000 : 0;
    const dt = Math.min(0.3, real);
    previo = ahora;
    if (!quieto.matches) reloj.value += dt;
    const mueve = marcha.andando && !parada;
    if (mueve) {
      marcha.actualizar(dt, quieto.matches);
      if (!marcha.andando) cambio();
    }
    fotograma++;
    if ((mueve && fotograma % 2 === 0) || (!quieto.matches && fotograma % 14 === 0)) render.shadowMap.needsUpdate = true;
    focoGrupo.copy(figuras[0].position).lerp(figuras[figuras.length - 1].position, 0.34);
    if (toma !== 'mapa') vista.actualizar(dt, 7, focoGrupo);
    camara.updateMatrixWorld();
    const alta = toma === 'mapa' || vista.fija || vista.aire > 0.15;
    if (altos.visible === alta) render.shadowMap.needsUpdate = true;
    altos.visible = !alta;
    bajos.visible = alta;
    dosel.visible = toma === 'mapa';
    const cenital = toma === 'mapa' || vista.fija ? 1 : THREE.MathUtils.smoothstep(vista.aire, 0, 0.25);
    acabado.uniforms.uAlta.value = cenital;
    acabado.uniforms.uMapa.value = dosel.visible ? 1 : 0;
    const distancia = camara.position.distanceTo(vista.mira);
    if (escena.fog instanceof THREE.FogExp2) {
      const cerca = niebla.puesta ? 0.021 : 0.0215;
      const lejos = (niebla.puesta ? 0.42 : 0.17) / distancia;
      escena.fog.density = THREE.MathUtils.lerp(cerca, lejos, cenital);
    }
    if (toma === 'mapa') acabado.uniforms.uTrazo.value.set(0.58, distancia + 4, distancia + 22);
    else acabado.uniforms.uTrazo.value.set(0.72 - 0.07 * cenital, 4 + distancia * cenital, 23 + (distancia - 1) * cenital);
    for (const { h } of rivales) h.actualizar(dt, !quieto.matches);
    grupo.forEach((h, i) => {
      h.actualizar(dt, !quieto.matches);
      if (niebla.puesta) h.lugar(ACERO[GRUPO[i].marca], niebla.aceros[i].en);
    });
    abrirHuecos(
      camara,
      figuras.map((f) => f.position),
      alta ? 1 : 0,
      compositor.readBuffer.width,
      compositor.readBuffer.height
    );
    niebla.actualizar(dt, camara, quieto.matches);
    acabado.uniforms.uPeligro.value = niebla.avance;
    luces.actualizar(dt, vista.mira, figuras[0].position, reloj.value);
    detallar(matas, camara.position);
    render.info.reset();
    acabado.uniforms.tFondo.value = compositor.readBuffer.depthTexture;
    compositor.render();
    captura.tomar(lienzo, toma === 'mapa');
    if (!real || document.hidden) return;
    // En desarrollo, una lectura puntual espera a que termine la GPU. No se usa para controlar la calidad.
    if (medir && fotograma % 12 === 6) {
      const gl = render.getContext(),
        enviado = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, muestra);
      console.info(
        `Dibujo · ${toma} · ${document.hasFocus() ? 'con foco' : 'sin foco'} · envío ${(enviado - inicioCuadro).toFixed(1)} ms · cuadro completo ${(performance.now() - inicioCuadro).toFixed(1)} ms · intervalo ${Math.round(real * 1000)} ms`
      );
    }
    if (real >= 0.25) return;
    suma += real;
    if (++cuadros >= 120 || (suma >= 3 && cuadros >= 12)) {
      if (medir)
        console.info(
          `Bosque · ${toma} · ${lienzo.width}×${lienzo.height} · ${(cuadros / suma).toFixed(1)} fps · ${render.info.render.triangles} triángulos · ${render.info.render.calls} llamadas`
        );
      if (suma / cuadros > 0.033 && densidad > 0.75) {
        densidad = densidad > 1 ? 1 : 0.75;
        sol.shadow.mapSize.set(2048, 2048);
        sol.shadow.map?.dispose();
        sol.shadow.map = null;
        render.shadowMap.needsUpdate = true;
        ajustar();
      }
      cuadros = 0;
      suma = 0;
    }
  });
  return {
    mirar,
    recorrer,
    invadir,
    esMeta,
    get toma() {
      return toma;
    },
    get andando() {
      return marcha.andando;
    },
    get parada() {
      return parada;
    },
    get niebla() {
      return niebla.puesta;
    },
    guardar() {
      captura.pedir(`Bosque-${toma}-${niebla.puesta ? 'niebla' : 'alba'}`);
    },
    get cuadricula() {
      return lineas.visible;
    },
    alternar() {
      rejilla = !lineas.visible;
      mirar(toma === 'mapa' ? 'mapa' : 'grupo');
    },
  };
}
