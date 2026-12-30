import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { centro, distancia, RADIO, type Celda } from '../../../src/reglas/hexagonos.ts';
import { dibujarConTinta, entintar } from '../../../src/mundo/tinta.ts';
import { Heroe } from '../../../src/mundo/heroe.ts';
import { Muneco, armarMuneco } from '../../../src/mundo/muneco.ts';
import { Efectos } from '../../../src/mundo/efectos.ts';
import { poolCerco } from '../../../src/mundo/pool/cerco.ts';
import { eclipse, poolCine } from '../../../src/mundo/pool/cercoCine.ts';
import { crearPlano, relojCine } from './plano.ts';
import { estampa } from '../../../src/mundo/pool/estampa.ts';
import type { Campo } from '../../../src/mundo/campo.ts';
import { suave } from '../../../src/mundo/ruido.ts';

declare const RECURSOS: string[];
declare const CARTA: { superior: { titulo: string; area: string[] }; inferior: { titulo: string } };
const $ = (id: string) => document.getElementById(id)!;
const pista = document.querySelector('input')!,
  lienzo = document.querySelector('canvas')!;
const V = T.Vector3,
  origen = { x: 0, y: 0 };
function punto(c: Celda) {
  const [x, z] = centro(c);
  return new V(x, 0, z);
}
const estilos = {
  corte: poolCine('corte'),
  sol: poolCine('sol'),
  rubrica: poolCerco('rubrica'),
  materia: poolCerco('materia'),
  estampa,
};
const inicio = 0.87,
  golpe = 1.32,
  pasos = [0.98, 1.74],
  fin = 5.8;
const posiciones = [
  { x: -2, y: 0 },
  { x: 0, y: -2 },
  { x: 2, y: 0 },
  { x: -1, y: 1 },
];
const ruta = [{ x: -1, y: 0 }, origen, { x: 1, y: 0 }].map(punto);
const alcance = new Set(CARTA.superior.area);
// El editor usa ejes axiales y el patio usa filas alternas.
const blancos = posiciones
  .map((c, i) => ({ c, i }))
  .filter(({ c }) => distancia(origen, c) === 2 && alcance.has([c.x - (c.y - (c.y & 1)) / 2, c.y].join(',')));

async function abrir() {
  dibujarConTinta();
  const render = new T.WebGLRenderer({ canvas: lienzo, antialias: false });
  render.toneMapping = T.NeutralToneMapping;
  render.toneMappingExposure = 1.28;
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFShadowMap;
  const escena = new T.Scene(),
    camara = new T.PerspectiveCamera(36, 1, 0.1, 80);
  const control = new OrbitControls(camara, lienzo);
  control.enablePan = false;
  control.minDistance = 4;
  control.maxDistance = 24;
  control.maxPolarAngle = 1.32;
  const comp = new EffectComposer(render, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
  comp.addPass(new RenderPass(escena, camara));
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.125, 0.21, 1.08);
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  const cine = crearPlano(),
    halo = eclipse(false);
  escena.add(halo);
  comp.addPass(cine.paso);
  const loader = new T.TextureLoader();
  const [yo, pintura, map, normalMap] = await Promise.all([
    Heroe.cargar(RECURSOS[0], { cabeza: 1.025 }),
    ...RECURSOS.slice(1).map((url) => loader.loadAsync(url)),
  ]);
  pintura.flipY = false;
  pintura.colorSpace = map.colorSpace = T.SRGBColorSpace;
  entintar(yo.modelo, pintura, true);
  for (const tex of [map, normalMap]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.setScalar(16);
    tex.anisotropy = 8;
  }
  const suelo = new T.Mesh(
    new T.PlaneGeometry(56, 56).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map, normalMap, normalScale: new T.Vector2(0.52, 0.52), color: 0x696782, roughness: 0.93 }),
  );
  suelo.receiveShadow = true;
  const lineas = [];
  for (let y = -8; y <= 8; y++)
    for (let x = -11; x <= 11; x++) {
      const p = punto({ x, y });
      for (let i = 0; i < 3; i++)
        for (const j of [i, i + 1]) {
          const a = ((j + 0.5) * Math.PI) / 3;
          lineas.push(p.x + RADIO * Math.cos(a), 0.018, p.z + RADIO * Math.sin(a));
        }
    }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(lineas, 3));
  const rejilla = new T.LineSegments(
    geom,
    new T.LineBasicMaterial({ color: 0xcaccf6, transparent: true, opacity: 0.17, depthWrite: false }),
  );
  const efectos = new Efectos();
  // Estos dos métodos de Pool únicamente usan la cámara y Efectos del patio.
  const campo = { efectos, camara } as Campo;
  const sol = new T.DirectionalLight(0xffead4, 1.85);
  sol.position.set(-5, 10, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1536, 1536);
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 0.1, far: 30 });
  sol.shadow.normalBias = 0.017;
  sol.shadow.bias = -0.0004;
  const frio = new T.DirectionalLight(0x9daeff, 1.28);
  frio.position.set(1, 2, -5);
  escena.background = new T.Color('#151324');
  escena.fog = new T.FogExp2(0x171427, 0.022);
  const foco = new T.SpotLight(0xffedc7, 46, 9, 0.48, 0.88, 1.65);
  escena.add(
    suelo,
    rejilla,
    sol,
    frio,
    foco,
    foco.target,
    new T.HemisphereLight(0xc0daff, 0x614040, 0.57),
    efectos.grupo,
    yo.modelo,
  );
  const liso = (color = 0xffffff) => new T.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.86 });
  const modelo = armarMuneco({ madera: liso(0xc89c71), lona: liso(), junco: liso(), rojo: liso(), hierro: liso(0x464751) });
  const rivales = posiciones.map(() => {
    const m = new Muneco(modelo);
    escena.add(m.raiz);
    return m;
  });
  const luces = blancos.map(() => {
    const l = new T.PointLight(0xff6526, 0, 3.1, 1.75);
    escena.add(l);
    return l;
  });
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let estilo: keyof typeof estilos = 'corte',
    superior = true,
    t = 0,
    marcha = !reducido,
    montaje = !reducido,
    lento = false;
  let redibujar = true;
  const nuevo = () => estilo === 'sol' || estilo === 'corte';
  const activo = () => nuevo() && montaje;
  const reloj = (s: number) => (activo() && superior ? relojCine(s, estilo === 'sol') : s);
  control.addEventListener('change', () => {
    redibujar = true;
  });
  function centrar() {
    const d = superior ? 0.98 : 0.59;
    control.target.set(superior ? 0 : 0.52, 0.48, superior ? -0.54 : 0);
    camara.position.set(1.45, 8.35, 10.45).multiplyScalar(d).add(control.target);
    control.update();
    redibujar = true;
  }
  function ajustar() {
    const w = lienzo.clientWidth,
      h = lienzo.clientHeight,
      d = Math.min(devicePixelRatio * 1.22, 1.65, 1900 / w);
    render.setPixelRatio(d);
    render.setSize(w, h, false);
    comp.setPixelRatio(d);
    comp.setSize(w, h);
    camara.aspect = w / h;
    camara.fov = 2 * T.MathUtils.radToDeg(Math.atan(0.318 * Math.max(1, 1.39 / camara.aspect)));
    camara.updateProjectionMatrix();
    redibujar = true;
  }
  new ResizeObserver(ajustar).observe(lienzo);
  ajustar();
  centrar();
  function reiniciar() {
    t = 0;
    efectos.limpiar();
    yo.reposar(true);
    yo.mirar(superior ? 0.63 : Math.PI / 2, true);
    yo.modelo.position.copy(superior ? new V() : ruta[0]);
    if (superior) yo.hacer('circulo');
    rivales.forEach((m, i) => {
      const v = punto(posiciones[i]);
      m.poner(v, Math.atan2(-v.x, -v.z));
      m.raiz.visible = superior;
    });
    luces.forEach((l) => (l.intensity = 0));
    yo.actualizar(0);
    redibujar = true;
  }
  // Dos pinceladas efímeras se encuentran. Tras el golpe solo permanece Incendio.
  function mezcla(p: T.Vector3) {
    const g = new T.Group();
    g.position.copy(p);
    for (const [i, color] of [0xff5108, 0x92ffe6].entries()) {
      const arco = new T.Mesh(
        new T.TorusGeometry(0.82, 0.055, 8, 44, 2.3),
        new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(2) }),
      );
      arco.rotation.set(Math.PI / 2, 0, i * Math.PI);
      g.add(arco);
    }
    efectos.agregar(g, golpe - inicio, (k) => {
      g.rotation.y = -k * 5;
      g.position.y = 0.08 + 0.66 * (1 - k);
      g.scale.setScalar(1 - 0.8 * k * k);
    });
  }
  function actualizar(dt: number) {
    const anterior = reloj(t);
    t += dt;
    const ahora = reloj(t);
    dt = ahora - anterior;
    const pasa = (s: number) => anterior < s && ahora >= s;
    const pool = estilos[estilo];
    if (superior) {
      for (const [j, { i }] of blancos.entries()) {
        const l = luces[j];
        const m = rivales[i],
          p = m.raiz.position;
        if (pasa(inicio)) mezcla(p);
        if (pasa(golpe)) {
          m.sacudir(p.clone().normalize(), nuevo() ? 7.3 : 4.6);
          pool.terreno(campo, p, 'incendio', fin - golpe);
          l.position.copy(p).setY(0.56);
        }
        const s = ahora - golpe;
        l.intensity =
          (estilo === 'estampa' ? 0 : 1) *
          (1.6 + (nuevo() ? 9 : 4) * suave(0.54, 0, s) + 0.29 * Math.sin(16 * s)) *
          suave(0, 0.14, s) *
          suave(fin, fin - 0.32, t);
      }
      rivales.forEach((m) => m.actualizar(dt));
    } else {
      if (pasa(0.22)) yo.caminar(2 / 0.76);
      const k = T.MathUtils.clamp((t - 0.22) / 0.76, 0, 2);
      yo.modelo.position.lerpVectors(ruta[0], ruta[2], k / 2);
      pasos.forEach((s, i) => {
        if (pasa(s)) pool.rastro(campo, ruta[i + 1], 'agua', fin - s);
      });
      if (pasa(pasos[1])) yo.caminar(0);
    }
    yo.actualizar(dt);
    efectos.actualizar(dt);
    redibujar = true;
  }
  function buscar(destino: number) {
    reiniciar();
    while (t < destino - 1e-6) actualizar(Math.min(1 / 45, destino - t));
  }
  function estado() {
    $('play').textContent = marcha ? 'Pausar' : 'Reproducir';
    $('lenta').setAttribute('aria-pressed', String(lento));
    $('cine').setAttribute('aria-pressed', String(montaje));
    ($('cine') as HTMLButtonElement).disabled = !nuevo();
    $('cine').textContent = montaje ? 'Cine activado' : 'Cine apagado';
    $('impacto').textContent = superior ? 'Ver impacto' : 'Ver pisada';
    $('idea').textContent =
      nuevo() && !montaje
        ? 'Vista del campo sin cambios de cámara ni fotogramas de impacto.'
        : $(estilo).querySelector('p')!.textContent;
    for (const id of Object.keys(estilos)) $(id).setAttribute('aria-pressed', String(id === estilo));
    $('sup').setAttribute('aria-pressed', String(superior));
    $('inf').setAttribute('aria-pressed', String(!superior));
    $('accion').textContent = superior ? CARTA.superior.titulo : CARTA.inferior.titulo;
    $('texto').textContent = superior
      ? 'Fuego y Aire forman Incendio bajo los tres enemigos a distancia 2. El más cercano queda fuera del ataque.'
      : 'El Agua queda en las dos casillas que pisa el Cronista, incluida la de llegada. La salida queda seca.';
  }
  for (const id of Object.keys(estilos) as (keyof typeof estilos)[])
    $(id).onclick = () => {
      estilo = id;
      buscar(marcha ? 0 : t);
      estado();
    };
  function mitad(arriba: boolean) {
    superior = arriba;
    centrar();
    buscar(marcha ? 0 : 2.5);
    estado();
  }
  $('sup').onclick = () => mitad(true);
  $('inf').onclick = () => mitad(false);
  $('vista').onclick = centrar;
  $('cine').onclick = () => {
    montaje = !montaje;
    buscar(t);
    estado();
  };
  function detenerEn(s: number) {
    marcha = false;
    buscar(T.MathUtils.clamp(s, 0, fin));
    estado();
  }
  $('impacto').onclick = () => detenerEn(superior ? golpe + 0.08 : pasos[1] + 0.08);
  $('prev').onclick = () => detenerEn(t - 1 / 30);
  $('next').onclick = () => detenerEn(t + 1 / 30);
  $('play').onclick = () => {
    marcha = !marcha;
    estado();
  };
  $('lenta').onclick = () => {
    lento = !lento;
    estado();
  };
  $('otra').onclick = () => {
    reiniciar();
    marcha = true;
    estado();
  };
  pista.oninput = () => {
    marcha = false;
    buscar(+pista.value);
    estado();
  };
  let antes = performance.now();
  function cuadro(ahora: number) {
    const dt = Math.min(0.08, (ahora - antes) / 1000);
    antes = ahora;
    if (marcha) {
      if (t >= fin) reiniciar();
      let resto = dt * (lento ? 0.5 : 1);
      while (resto > 1e-7) {
        const paso = Math.min(resto, 1 / 60);
        actualizar(paso);
        resto -= paso;
      }
    }
    if (redibujar) {
      const fase = superior
        ? t < inicio
          ? 'Gesto'
          : t < golpe
            ? 'Fuego + Aire'
            : t < golpe + 0.6
              ? 'Golpear 4'
              : 'Incendio'
        : t < pasos[0]
          ? 'Salida'
          : t < pasos[1]
            ? 'Primer paso'
            : 'Agua';
      const instante = superior ? golpe : pasos[1],
        s = t - instante;
      const cuadroClave = activo() && s >= 0.02 && s < 0.14;
      $('paso').textContent = estilos[estilo].nombre + '  ·  ' + (cuadroClave ? 'Impacto' : fase);
      pista.value = String(t);
      $('reloj').textContent = t.toFixed(2) + ' s';
      foco.target.position.copy(yo.modelo.position);
      foco.position.copy(foco.target.position).add(new V(1.2, 4, 1.2));
      const solNegro = estilo === 'sol';
      const carga = activo() ? suave(-1, -0.44, s) * suave(0.62, -0.12, s) * (superior ? 1 : 0.48) : 0;
      sol.intensity = 1.85 * (1 - carga * 0.84);
      frio.intensity = 1.28 * (1 - carga * 0.76);
      foco.intensity = 46 * (1 - carga * 0.54);
      bloom.strength = activo() && solNegro ? 0.118 - 0.067 * carga : nuevo() ? 0.108 : 0.125;
      const sitios = superior ? blancos.map(({ i }) => rivales[i].raiz.position) : [ruta[2]];
      cine.rodar(
        camara,
        escena,
        yo.modelo.position,
        sitios,
        t,
        instante,
        solNegro,
        !superior,
        activo(),
        halo,
        [suelo, rejilla, efectos.grupo],
        () => comp.render(),
      );
      redibujar = false;
    }
    requestAnimationFrame(cuadro);
  }
  buscar(marcha ? 0 : 1.55);
  estado();
  cuadro(antes);
  $('carga').hidden = true;
}
abrir().catch((error) => {
  console.error(error);
  $('carga').textContent = 'No se pudo abrir la vista 3D. Revisa que el navegador tenga WebGL 2 y aceleración gráfica.';
});
