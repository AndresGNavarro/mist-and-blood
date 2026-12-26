import * as THREE from 'three';
import type { Efectos } from './efectos.ts';
import { limitar, mezcla, suave } from './ruido.ts';
import { TINTA } from './tinta.ts';

const TAU = 2 * Math.PI;
type Camino = (k: number) => THREE.Vector3;
type Pincel = { ancho: number; cola?: number; sostener?: number; suave?: boolean; corriente?: 'agua' | 'brasa' };

/** La línea central está en el mundo. El ancho se proyecta perpendicular a la tangente desde la cámara actual. */
export function cinta(e: Efectos, camino: Camino, color: THREE.Color, vuelo: number,
  { ancho, cola = 0.25, sostener = 0, suave: tenue = false, corriente }: Pincel): void {
  const pasos = 56, g = new THREE.PlaneGeometry(1, 1, pasos, 1);
  const pos = g.getAttribute('position'), tangente = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const puntos = Array.from({ length: pasos + 1 }, (_, i) => camino(i / pasos));
  for (let i = 0; i <= pasos; i++) {
    const p = puntos[i], d = puntos[Math.min(i + 1, pasos)].clone().sub(puntos[Math.max(i - 1, 0)]).normalize();
    for (const j of [i, i + pasos + 1]) { pos.setXYZ(j, p.x, p.y, p.z); tangente.setXYZ(j, d.x, d.y, d.z); }
  }
  g.setAttribute('rumbo', tangente);
  const u = { frente: { value: 0 }, fin: { value: 0 }, edad: { value: 0 }, ancho: { value: ancho },
    tono: { value: color }, tinta: { value: TINTA }, opacidad: { value: tenue ? 0.63 : 1 },
    corriente: { value: corriente === 'agua' ? 1 : corriente === 'brasa' ? 2 : 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      uniform float ancho; attribute vec3 rumbo; varying vec2 v;
      void main(){
        v=uv; vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 lado = cross(mat3(modelViewMatrix)*rumbo, normalize(p.xyz));
        p.xyz+=lado/max(length(lado),.001)*(uv.y-.5)*ancho;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tono, tinta; uniform float frente,fin,edad,opacidad,corriente; varying vec2 v;
      void main(){
        float x=(v.x-fin)/max(.001,frente-fin);
        if (x<=0. || x>=1.) discard;
        float y=v.y*2.-1., h=6.28*v.x-edad*9.;
        float cresta = sin(h*3.+y*1.7)*.095 + sin(h*7.-y*2.1)*.048;
        float cuerpo = pow(x,.62)*(1.-smoothstep(.82,1.,x))*(.84+cresta);
        float d=abs(y-.28*sin(h*2.)*(1.-x));
        if (corriente>.5) {
          float q=6.283185*(v.x-edad*2.04);
          float vortice=sin(q*2.1+y*1.35)+.45*sin(q*5.3-y*4.7);
          float r=y-.21*vortice*(1.-x);
          float llama=sin(36.*r+q*1.23+.98*sin(q*4.));
          float forma=max(.001,cuerpo*(.92+.13*vortice)+.1*llama*(1.-x));
          float franja=abs(r)/forma;
          float hebra=abs(r-.38*forma*sin(2.*q+r));
          float borde=1.-smoothstep(.02,.085,abs(abs(r)-forma*1.22));
          float fondo=1.-smoothstep(.88,1.,franja);
          float arde=1.-smoothstep(.01,.25,hebra);
          vec3 c;
          if(corriente<1.5){
            float espuma=smoothstep(.6,.79,franja)*(.54+.46*cos(q*3.+r*11.));
            c=mix(vec3(.006,.048,.27),tono,smoothstep(-.4,.6,vortice-.45*r));
            c=mix(c,vec3(.63,1.36,1.78),max(espuma,.73*arde));
          }else{
            c=mix(vec3(.62,.016,.004),tono*1.37,smoothstep(.82,.91,1.-.24*franja+.17*llama));
            c=mix(c,vec3(2.3,1.26,.18),arde*smoothstep(.0,.53,x));
          }
          float op=fondo*opacidad*smoothstep(.0,.16,x);
          float filo=borde*smoothstep(.15,.65,x)*(1.-smoothstep(.73,.94,x));
          gl_FragColor=vec4(c*op+tono*opacidad*(.38*filo+.29*cuerpo*exp(-3.*d)),op);
          return;
        }
        float borde = max(.001, cuerpo);
        float linea = abs(d-cuerpo*1.26-.06*sin(h*5.));
        float hilo = (1.-smoothstep(.014,.057,linea))*smoothstep(.08,.5,x)*(1.-smoothstep(.71,.93,x));
        float alfa = (1.-smoothstep(.91,1.,d/borde))*opacidad;
        float nucleo = (1.-smoothstep(.14,.52,d/borde))*smoothstep(.02,.72,x);
        vec3 luz=mix(tono*(.74+.38*sin(h*3.)), mix(tono,vec3(1.69,1.46,1.24),.7),nucleo);
        luz=mix(luz,tinta,smoothstep(.69,.89,d/borde));
        gl_FragColor=vec4(luz*alfa+tono*(hilo+exp(-4.*d)*cuerpo*.26)*opacidad,alfa);
      }`,
  }));
  m.renderOrder = 4; m.frustumCulled = false;
  e.agregar(m, vuelo + sostener + cola, (_, s) => {
    u.edad.value = s; u.frente.value = limitar(s / vuelo);
    u.fin.value = limitar((s - cola - sostener) / vuelo);
  });
}

/** Curva balística. La altura y la desviación lateral se anulan en los dos extremos. */
export function arco(de: THREE.Vector3, a: THREE.Vector3, alto: number, lado = 0): Camino {
  const lateral = new THREE.Vector3(a.z - de.z, 0, de.x - a.x).normalize();
  return (k) => {
    const f = 4 * k * (1 - k), p = de.clone().lerp(a, k); p.y += alto * f;
    return p.addScaledVector(lateral, lado * f);
  };
}

/** Un virote de cuatro filos, con astil y plumas, orientado según la trayectoria. */
export function virote(e: Efectos, de: THREE.Vector3, a: THREE.Vector3, color: THREE.Color, vuelo: number,
  { alto = 0.09, lado = 0, tam = 1 }: { alto?: number; lado?: number; tam?: number } = {}): void {
  const va = arco(de, a, alto, lado), g = new THREE.Group(), arriba = new THREE.Vector3(0, 1, 0);
  const filo = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.9) });
  const asta = new THREE.Mesh(new THREE.CylinderGeometry(.024, .021, .65, 6), new THREE.MeshBasicMaterial({ color: '#513339' }));
  asta.position.y = -.43; g.add(asta);
  const punta = new THREE.Mesh(new THREE.ConeGeometry(.095, .29, 4), filo);
  punta.position.y = -.145; g.add(punta);
  for (let i = 0; i < 3; i++) {
    const pluma = new THREE.Mesh(new THREE.BoxGeometry(.014, .19, .066).translate(0, -.65, .047), filo);
    pluma.rotation.y = i * TAU / 3; g.add(pluma);
  }
  cinta(e, va, color, vuelo, { ancho: .25 * tam, cola: .14 });
  e.agregar(g, vuelo + .12, (_, s) => {
    const k = limitar(s / vuelo);
    g.position.copy(va(k)); g.quaternion.setFromUnitVectors(arriba, va(k + .002).sub(va(k - .002)).normalize());
    g.scale.setScalar(tam * suave(0, .14, k) * (1 - suave(vuelo, vuelo + .12, s)));
  });
}

/** Dos o más pinceladas recorren una hélice. Los radios se pueden invertir para atraer o recoger. */
export function espiral(e: Efectos, p: THREE.Vector3, color: THREE.Color, tiempo: number,
  r0: number, r1: number, alto: number, n = 2, vueltas = .86, ancho = .21): void {
  for (let i = 0; i < n; i++) cinta(e, (k) => {
    const g = TAU * (i / n + k * vueltas), r = mezcla(r0, r1, k);
    return new THREE.Vector3(p.x + r * Math.cos(g), p.y + .07 + k * alto, p.z + r * Math.sin(g));
  }, color, tiempo, { ancho, cola: tiempo * .37, suave: true });
}

/** Recuperación o aliento. Las dos corrientes se cruzan, se separan y confluyen en el destinatario. */
export function enviar(e: Efectos, de: THREE.Vector3, a: THREE.Vector3, color: THREE.Color, vuelo: number, tam = 1): void {
  for (const lado of [-1, 1]) cinta(e, (k) => {
    const p = de.clone().lerp(a, k), radio = Math.sin(k * Math.PI) * tam;
    p.y += radio * (.36 + .33 * lado * Math.cos(k * TAU)); p.z += lado * radio * .39 * Math.sin(k * TAU);
    return p;
  }, color, vuelo, { ancho: .28 * tam, cola: .23 });
}

/** Esquirlas con caras de luz y sombra. Un lote para toda la descarga. */
export function esquirlas(e: Efectos, en: THREE.Vector3, color: THREE.Color, radio: number, n = 12): void {
  const geo = new THREE.OctahedronGeometry(1), pos = geo.getAttribute('position'), tintes: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const f = pos.getY(i) > 0 ? 2.1 : pos.getY(i) < 0 ? .18 : .86;
    tintes.push(f, f, f);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tintes, 3));
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, color }), n);
  const o = new THREE.Object3D(), arriba = new THREE.Vector3(0, 1, 0);
  const rayos = Array.from({ length: n }, (_, i) => {
    const a = i * 2.4, d = new THREE.Vector3(Math.cos(a), .92 * Math.sin(2.2 * a) + .29, Math.sin(a)).normalize();
    return { d, largo: radio * (.62 + .38 * Math.cos(i * 8.2)), giro: new THREE.Quaternion().setFromUnitVectors(arriba, d) };
  });
  m.frustumCulled = false; m.position.copy(en);
  e.agregar(m, .47, (k) => {
    rayos.forEach(({ d, largo, giro }, i) => {
      o.position.copy(d).multiplyScalar(largo * (1 - (1 - k) ** 3)); o.position.y -= .26 * k * k;
      o.quaternion.copy(giro);
      const s = largo * suave(0, .14, k) * (1 - suave(.17, 1, k));
      o.scale.set(.032 * s, .205 * s, .032 * s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}
