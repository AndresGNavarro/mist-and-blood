import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { sembrar } from './ruido.ts';

const ANCHO = 40, ABAJO = -2, ARRIBA = 36; // grados que cubre a cada lado, hacia abajo y hacia arriba
const RUIDO = /* glsl */ `
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
float capas(vec2 p){ float v = 0., a = .5; for(int i=0;i<6;i++){ v += a*ruido(p); p = mat2(.8,.6,-.6,.8)*p*2.03 + vec2(17.1, 9.2); a *= .5; } return v; }
/** Nubes en bultos: cada vuelta se cierra en un pliegue oscuro. */
float bultos(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*abs(ruido(p)*2.-1.); p = mat2(.8,.6,-.6,.8)*p*2.07 + vec2(5.3, 11.9); a *= .52; } return v; }`;

/** El cielo detrás de Belforte: bancos de nubes con orilla de tinta, alumbrados desde abajo por una franja roja, que se abren alrededor de la campana.
 *  Se pinta una sola vez en dos hojas, para que las nubes cercanas pasen sobre las de atrás: la primera es el fondo; la segunda, las nubes de arriba y las montañas. */
function pintar(render: THREE.WebGLRenderer): THREE.Texture[] {
  const material = new THREE.ShaderMaterial({
    uniforms: { uHoja: { value: 0 } }, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uHoja; ${RUIDO}
    /** Orilla de una nube: bultos redondos puestos en fila. Devuelve cuánto cuelgan. */
    float globos(float x, float s, float n){
      float v = -9.; for (int o = 0; o < 3; o++) { float c = floor(x / s); for (float k = -1.; k <= 1.; k++) { float h = azar(vec2(c + k, n + float(o) * 7.)), r = s * (.52 + .30 * h), d = x - (c + k + .5 + (h - .5) * .7) * s; v = max(v, sqrt(max(r * r - d * d, 0.)) - s * .35 * (1. - h) - float(o) * s * .10 + (abs(d) < r ? 0. : -9.)); } s *= .46; }
      return max(v, 0.);
    }
    void main(){
      vec2 g = vec2(mix(-${ANCHO}., ${ANCHO}., vUv.x), mix(${ABAJO}., ${ARRIBA}., vUv.y)); vec4 c = vec4(0.); // grados
      float bx = g.x + 1., r = length(vec2(bx, (g.y - 12.) * 1.2));
      if (uHoja < .5) {
        float barra = ruido(vec2(g.x * .16 + 3., g.y * 1.5 + ruido(g * .3) * 1.4)) * .6 + ruido(vec2(g.x * .45, g.y * 4.2)) * .4;
        c.rgb = mix(vec3(.40, .040, .028), vec3(.13, .014, .020), smoothstep(2., 12., g.y)); c.rgb = mix(c.rgb, vec3(.62, .17, .055), smoothstep(13., 3., r + barra * 6.)); c.rgb *= mix(1., .42, step(.52, barra)) * mix(1., .72, step(.62, barra)); c.a = 1.;
      }
      for (int i = 0; i < 8; i++) {
        float k = float(i) / 7.; if ((k > .5) != (uHoja > .5)) continue;
        float s = mix(1.7, 7.0, pow(k, 1.3)), e = mix(5.2, 25., pow(k, 1.25)), sem = float(i) * 13.7 + 2.;
        float boca = exp(-bx * bx / mix(60., 330., k)) * mix(1.5, 8.5, k), tx = (ruido(vec2(g.x * 1.3, g.y * 1.6) / s * 2.2 + sem) - .5) * s * .55 + (ruido(g * 2.6 + sem) - .5) * .30, cae = globos(g.x + tx + sem * 9., s, sem) * .85 + tx * .55 + (ruido(vec2(g.x * .10 + sem, sem)) - .5) * s * 1.1;
        float y = e + boca - cae, d = g.y - y; if (d < -.12) continue;
        // Cada bulto se alumbra por abajo y se apaga hacia arriba, en tonos planos.
        float bola = bultos(vec2(g.x, g.y * 1.35) / s * .85 + sem), t = 1.05 - d / s * .62 + (.42 - bola) * 1.25, frio = clamp(k * 1.15 + abs(bx) / 60. - .12, 0., 1.);
        vec3 n = mix(vec3(.030, .010, .018), vec3(.0045, .013, .022), smoothstep(0., .45, frio)), m = mix(vec3(.105, .016, .024), vec3(.010, .036, .050), smoothstep(.12, .60, frio)), l = mix(vec3(.30, .034, .030), vec3(.021, .078, .094), smoothstep(.18, .70, frio)), v = mix(vec3(.58, .13, .055), vec3(.060, .180, .190), smoothstep(.20, .75, frio));
        vec3 q = mix(n, m, smoothstep(.40, .43, t)); q = mix(q, l, smoothstep(.80, .83, t)); q = mix(q, v, smoothstep(1.16, 1.19, t) * mix(.9, .55, k));
        q = mix(q, vec3(.002, .005, .010), smoothstep(.07, .02, abs(bola - .05)) * .5 * step(.4, t)); // los pliegues
        q = mix(q, vec3(.0015, .004, .008), smoothstep(.13 + .07 * k, .05 + .05 * k, abs(d)) * .95);
        float a = smoothstep(-.10, -.04, d); c = vec4(mix(c.rgb, q, a), max(c.a, a));
      }
      if (uHoja > .5) for (int i = 0; i < 3; i++) { // montañas en tres filas, la última más clara
        float k = float(i), cresta = 0., amp = .55; vec2 o = vec2(g.x * (.085 + .03 * k) + k * 21.3, k * 7.7);
        for (int j = 0; j < 6; j++) { cresta += amp * (1. - abs(ruido(o) * 2. - 1.)); o = o * 2.07 + 5.7; amp *= .5; }
        float alto = (7.4 - 2.3 * k) * pow(cresta * .95, 2.4) * (.55 + .6 * smoothstep(4., 22., abs(g.x + 2.))) + .2, sube = g.y / alto, a = smoothstep(alto + .035, alto - .035, g.y); if (a <= 0.) continue;
        float veta = capas(vec2(g.x * 1.4 + g.y * (1.6 + k), g.y * .5 - g.x * .5) + k * 9.);
        vec3 roca = mix(vec3(.005, .015, .024), vec3(.013, .042, .056), step(.50, veta)) * (1.5 - .40 * k); roca = mix(roca, vec3(.058, .105, .118), step(.62, veta + .24 * sube) * step(.45, sube) * (1. - .33 * k));
        roca = mix(vec3(.018, .054, .066), roca, smoothstep(-.1, .75, sube)); roca = mix(roca, vec3(.002, .006, .010), smoothstep(.16, .06, abs(alto - g.y)) * .9);
        c = vec4(mix(c.rgb, roca, a), max(c.a, a));
      }
      if (uHoja > .5) c.rgb = mix(c.rgb, vec3(.012, .042, .054), smoothstep(1.2, -.4, g.y));
      gl_FragColor = vec4(pow(c.rgb, vec3(1. / 2.2)), c.a);
    }`,
  });
  const cuadro = new FullScreenQuad(material), hojas = [0, 1].map((n) => {
    const lienzo = new THREE.WebGLRenderTarget(3584, 1728, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); lienzo.texture.anisotropy = 4;
    material.uniforms.uHoja.value = n; render.setRenderTarget(lienzo); cuadro.render(render); return lienzo.texture;
  });
  render.setRenderTarget(null); cuadro.dispose(); material.dispose();
  return hojas;
}

/** La tormenta sobre la capital: las nubes se arrastran despacio y, de vez en cuando, cae un rayo. */
export class Tormenta {
  readonly malla: THREE.Mesh;
  private rayo = { value: 0 }; private forma = { value: 0 }; private donde = { value: new THREE.Vector2(-9, 13) };
  private azar = sembrar(404); private falta = 5; private edad = 9;

  /** `rumbo` es hacia dónde queda la ciudad, en radianes a la derecha del norte. */
  constructor(render: THREE.WebGLRenderer, tiempo: { value: number }, rumbo: number, private luz: { value: number }) {
    const g = new THREE.PlaneGeometry(1, 1, 40, 20), p = g.getAttribute('position'), rad = Math.PI / 180;
    for (let i = 0; i < p.count; i++) { const a = rumbo + p.getX(i) * 2 * ANCHO * rad, e = (ABAJO + (p.getY(i) + 0.5) * (ARRIBA - ABAJO)) * rad; p.setXYZ(i, Math.sin(a) * Math.cos(e) * 700, Math.sin(e) * 700, -Math.cos(a) * Math.cos(e) * 700); }
    const [lejos, cerca] = pintar(render);
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uLejos: { value: lejos }, uCerca: { value: cerca }, uTiempo: tiempo, uRayo: this.rayo, uForma: this.forma, uDonde: this.donde, uFuerza: { value: 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uLejos, uCerca; uniform float uTiempo, uRayo, uForma, uFuerza; uniform vec2 uDonde;
      float azar(float n){ return fract(sin(n * 12.9898 + uForma) * 43758.5453); }
      float quiebra(float y, float s){ float v = 0., a = 1.; for (int i = 0; i < 4; i++) { float k = floor(y), f = fract(y); v += a * (mix(azar(k + s), azar(k + 1. + s), f) - .5); y = y * 2.3 + 7.1; a *= .52; } return v; }
      void main(){
        vec2 g = vec2(mix(-${ANCHO}., ${ANCHO}., vUv.x), mix(${ABAJO}., ${ARRIBA}., vUv.y));
        float va = 1.6 * sin(uTiempo * .028) + .5 * sin(uTiempo * .071); // las nubes van y vienen despacio; las cercanas, más
        vec4 q = texture2D(uCerca, vUv + vec2(va * smoothstep(9., 11.5, g.y) / ${2 * ANCHO}., 0.)); vec3 c = pow(texture2D(uLejos, vUv + vec2(va * .35 / ${2 * ANCHO}., 0.)).rgb, vec3(2.2));
        if (uRayo > .002) {
          vec2 d = g - uDonde; float baja = uDonde.y - 2., x = quiebra(g.y * .9, 3.) * 1.9 - d.y * .12, l = abs(d.x - x), hilo = 0.;
          if (d.y < 0. && g.y > 2.5) { float fin = clamp(-d.y / baja, 0., 1.); hilo = 1. - smoothstep(.012, .05 + .09 * (1. - fin), l); float y2 = -d.y - 3.2; if (y2 > 0. && y2 < 4.5) hilo = max(hilo, (1. - smoothstep(.008, .05, abs(d.x - x - y2 * .55 - quiebra(g.y * 1.6, 40.) * .8))) * (1. - y2 / 4.5)); }
          c += vec3(.55, .95, 1.1) * uRayo * (hilo * 2.6 + .30 * exp(-l * 1.1) * step(d.y, 0.) * step(2.5, g.y)) ; c += c * vec3(1.6, 2.2, 2.4) * uRayo * exp(-dot(d, d) / 130.);
        }
        c = mix(c, pow(q.rgb, vec3(2.2)) * (1. + uRayo * 1.6), q.a);
        vec2 u = abs(vUv - .5) * 2.; gl_FragColor = vec4(c * uFuerza, smoothstep(1., .82, u.x) * smoothstep(1., .72, vUv.y));
      }`,
    }));
    this.malla.renderOrder = -5; this.malla.frustumCulled = false;
  }

  /** Deja caer un rayo ahora mismo, a esos grados de la ciudad y a esa altura. */
  caer(lado: number, alto: number): void { this.falta = 11 + this.azar() * 14; this.edad = 0; this.forma.value = this.azar() * 60; this.donde.value.set(lado, alto); }

  /** `calma`: sin rayos, para quien pide menos movimiento. */
  actualizar(dt: number, camara: THREE.Vector3, calma: boolean): void {
    this.malla.position.set(camara.x, 0, camara.z); this.edad += dt;
    if (!calma && (this.falta -= dt) < 0) { this.falta = 11 + this.azar() * 14; this.edad = 0; this.forma.value = this.azar() * 60; const lado = this.azar(); this.donde.value.set(lado < 0.65 ? -12.5 + this.azar() * 4 : 11 + this.azar() * 5, 12 + this.azar() * 3); }
    this.rayo.value = calma ? 0 : Math.min(1, this.edad / 0.05) * Math.exp(-this.edad * 4.2); this.luz.value = this.rayo.value * 0.55; // un solo destello que se apaga despacio, sin parpadeo
  }
}
