import * as THREE from 'three';
import { GLSL } from './base.ts';

/** Grietas encendidas en la armadura. Nacen en el pecho y se extienden con la Furia; al curarse, una onda las recorre. */
export class Ardor {
  private u = { uArdor: { value: 0 }, uLate: { value: 0 }, uCura: { value: 9 }, uT: { value: 0 }, uAlivio: { value: new THREE.Color('#7dffb4') } };
  private meta = 0;
  constructor(modelo: THREE.Object3D) {
    modelo.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.userData.ardor) return;
      const m = o.material, antes = m.onBeforeCompile.bind(m); m.userData.ardor = true;
      m.onBeforeCompile = (s, r) => {
        antes(s, r); Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vReposo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvReposo = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vReposo; uniform float uArdor, uLate, uCura, uT; uniform vec3 uAlivio;\n${GLSL}`)
          .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          float lejosPecho=length((vReposo-vec3(0.,1.36,.10))*vec3(1.,.82,1.));
          if(uArdor>.004){
            float n=capas(vReposo*9.), tela=smoothstep(.72,.84,roughnessFactor)*(1.-smoothstep(.01,.05,metalnessFactor)), llega=smoothstep(.0,.26,uArdor*1.12-lejosPecho+(n-.5)*.34)*(1.-tela*.95);
            float j=placas(vReposo*3.9+(n-.5)*.9).x, grosor=(.022+.016*uArdor+.030*uLate)*(1.15-.5*min(1.,lejosPecho));
            float v=1.-smoothstep(grosor*.55,grosor,j);
            float pulso=.62+.2*sin(uT*4.6-lejosPecho*8.)+.5*uLate;
            totalEmissiveRadiance+=lava(.40+.42*v*pulso)*v*llega*1.15;
            totalEmissiveRadiance+=vec3(.30,.028,.003)*(1.-smoothstep(grosor,grosor*1.9,j))*llega*pulso;
          }
          if(uCura<2.4){
            float d=abs(lejosPecho-uCura+.12*bruma(vReposo*8.));
            totalEmissiveRadiance+=uAlivio*(1.-smoothstep(.016,.030,d))*.15*smoothstep(.10,.3,uCura)*(1.-smoothstep(1.0,1.9,uCura));
          }`);
      };
      m.customProgramCacheKey = () => 'ardor'; m.needsUpdate = true;
    });
  }
  /** Cuánto se extienden las grietas: 0 es apagado y 1 llega a pies y manos. */
  hasta(nivel: number): void { this.meta = nivel; }
  latir(fuerza = 1): void { this.u.uLate.value = fuerza; }
  aliviar(): void { this.u.uCura.value = 0; }
  apagar(): void { this.meta = this.u.uArdor.value = this.u.uLate.value = 0; this.u.uCura.value = 9; }
  actualizar(dt: number): void {
    const u = this.u; u.uT.value += dt; u.uCura.value += dt * 2.6; u.uLate.value *= Math.exp(-dt * 5);
    u.uArdor.value += (this.meta - u.uArdor.value) * (1 - Math.exp(-dt * 6));
  }
}
