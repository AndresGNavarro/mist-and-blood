import * as T from 'three';
import type { Campo } from '../campo.ts';
import { BRASA } from '../efectos.ts';
import { v3 } from './base.ts';
import { estallidoLocal } from './cortes.ts';
import { barrido, cenizas, color, sanar } from './gestosTinta.ts';
import { cuerda, fauces, grietaGrabada, losas, pincel, recortes, TINTES, trazo, type Tinte, type Vida } from './grabado.ts';
import type { Elemento, Pool } from './pool.ts';
import { anicos, bloque, bombas, cadena, carbones, columna, crisol, dagas, dardos, derrumbe, devuelta, medalla, pinchos, rocaEnMaza, rodela, testigos } from './tallas.ts';
import { astillas, corriente, cresta, halo, oleaje, PALETAS, tajo, venda, type Color, type Paleta } from './trazosTinta.ts';

/** Corte de tinta para el resto del mazo de Furia y la Erupción. Los cuerpos (piedras, púas, cadenas) son los de Estampa,
 * con planos de tinta. Lo que cambia es el trazo: tajos, oleaje y un fotograma de siluetas por golpe fuerte. */

const NIVEL = ['ceniza', 'fuego', 'lava'] as const;
const PROPIAS: Partial<Record<Elemento, Color>> = { fuego: 'fuego', lava: 'lava', tierra: 'tierra' };
/** Los colores de lo que golpea. Sin elemento, ceniza. */
const de = (e: Elemento | ''): Paleta => PALETAS[(e && PROPIAS[e]) || 'ceniza'];
const tinte = (e: Elemento | ''): Tinte => e || 'ceniza';
const chispa = (c: Campo, en: T.Vector3, t: Tinte, radio: number, dura?: number) => estallidoLocal(c.efectos, en, TINTES[t], radio, dura);
const [, AZUL, PAPEL] = PALETAS.ceniza,
  [, ROJO, ORO] = PALETAS.fuego,
  [, MORADO, LILA] = PALETAS.obsidiana,
  [, VERDE] = PALETAS.vida;
const OCRE = new T.Color(0.95, 0.5, 0.1);
/** Los fotogramas usan un color plano: el violeta de las púas, más oscuro que en sus trazos. */
const VIOLETA = new T.Color(0.3, 0.16, 0.78);

export const mazoTinta: Omit<Pool, 'nombre' | 'idea' | 'tardaArea' | 'conjura' | 'brota' | 'rastro' | 'terreno' | 'huella' | 'escudo' | 'area' | 'carga' | 'lanza' | 'impacto' | 'baja' | 'corazon'> = {
  // ---------- golpes de maza ----------
  barre(c, dura, elemento, fuerza) {
    const { yo, efectos: e } = c;
    pincel(e, () => yo.maza, dura, 0.42 + 0.12 * fuerza, 0.24, tinte(elemento));
    // El filo claro es del elemento; un golpe sin elemento va solo en ceniza.
    if (elemento) pincel(e, () => yo.maza.add(v3(0, 0.07, 0)), dura, 0.1 + 0.03 * fuerza, 0.32, 'luz');
  },
  golpea(c, en, elemento, fuerza) {
    const p = de(elemento);
    tajo(c, en.clone(), p, { radio: 0.72 + 0.24 * fuerza, giros: fuerza > 1 ? [0.44, -1.1] : [0.44], ancho: 0.8 + 0.12 * fuerza });
    chispa(c, en, tinte(elemento), 0.62 + 0.2 * fuerza, 0.3);
    if (fuerza < 2) return;
    astillas(c, en, 0.5 + 0.14 * fuerza, p, 10 + 5 * fuerza);
    c.efectos.alumbrar(en, elemento ? BRASA : AZUL, 5 + 3 * fuerza, 0.4);
    c.corte.impacto([en], 0.46 + 0.13 * fuerza, elemento ? ROJO : color(1));
  },
  cae(c, m) {
    const pie = m.raiz.position.clone(), en = pie.clone().setY(1);
    tajo(c, en, PALETAS.ceniza, { radio: 1.25, giros: [-0.5], dura: 0.5 });
    c.despues(0.12, () => {
      m.raiz.visible = false;
      cenizas(c, en, 2, 0.95, false, AZUL);
      astillas(c, en, 0.78, PALETAS.hollin, 18);
      barrido(c, pie, 1, 0.6, 0.95);
    });
  },
  acumula(c, sale) {
    const { yo } = c;
    corriente(c, sale.clone(), () => yo.pecho, 0.5, ROJO, ORO, { cintas: 2, copos: 14 });
    c.despues(0.44, () => {
      yo.ardor?.latir(1.2);
      chispa(c, yo.pecho, 'fuego', 0.5, 0.26);
    });
  },
  estado(c, sigue, cual, dura, puesto = 0) {
    medalla(c, sigue, cual, dura, puesto);
  },
  // ---------- Temblor ----------
  grieta(c, a, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone().setY(0), va = grietaGrabada(e, pie, a, dura), medio = pie.clone().lerp(a, 0.5);
    return {
      sacude(i, furia) {
        va.abre = i + 1;
        va.brasa = furia / 3;
        const p = i ? PALETAS.fuego : PALETAS.ceniza;
        cresta(c, pie, a, p, 0.62 + 0.2 * i);
        for (const q of [pie, a]) barrido(c, q, Math.min(3, i + 1), 0.46, 0.92 + 0.1 * i);
        astillas(c, medio.clone().setY(0.12), 0.62 + 0.09 * i, p, 14 + 4 * i);
        e.alumbrar(medio.clone().setY(0.6), i ? BRASA : AZUL, 5 + 3 * i, 0.36);
        // Solo el primero corta la escena: las réplicas van demasiado seguidas.
        if (!i) c.corte.impacto([medio.clone().setY(0.3)], 0.72, OCRE);
      },
      sube() {
        corriente(c, medio.clone().setY(0.15), () => yo.pecho, 0.46, ROJO, ORO, { cintas: 3, copos: 18, grueso: 1.15 });
        yo.ardor?.latir(1.2);
      },
      fin() {
        halo(c, () => yo.raiz.position, PALETAS.fuego, 1.75, 1.35);
        barrido(c, pie, 3, 0.7, 1.7, false, BRASA);
        cenizas(c, pie, 2, 0.9, false, BRASA);
        c.corte.impacto([yo.pecho], 0.7, ROJO);
        e.alumbrar(yo.pecho, BRASA, 16, 0.7);
      },
    };
  },
  tiembla(c, celdas, nivel, sube) {
    const pie = c.yo.raiz.position.clone().setY(0), p = nivel === 1 ? PALETAS.ceniza : PALETAS.tierra, en = pie.clone().setY(0.35);
    losas(c, pie, celdas, nivel, sube);
    oleaje(c, pie, celdas, p, 0.5 + 0.24 * nivel, 0.56);
    barrido(c, pie, nivel, 0.62, 1.5 + 0.55 * nivel);
    cenizas(c, en, nivel, 0.9, false, nivel === 1 ? color(1) : OCRE);
    if (nivel > 1) for (const q of celdas) c.despues(0.1, () => astillas(c, q.clone().setY(0.1), 0.42 + 0.08 * nivel, p, 8));
    c.efectos.alumbrar(en, nivel === 1 ? AZUL : OCRE, 6 + 5 * nivel, 0.55);
    c.corte.impacto([en], 0.46 + 0.18 * nivel);
  },
  ventaja(c) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    halo(c, () => yo.raiz.position, PALETAS.tierra, 1.62, 1.5);
    barrido(c, pie, 2, 0.7, 1.35);
    chispa(c, yo.maza, 'luz', 0.85, 0.42);
    e.alumbrar(yo.pecho, OCRE, 9, 0.7);
  },
  // ---------- Boca del cráter ----------
  boca(c, nivel, dura) {
    const pie = c.yo.raiz.position.clone();
    fauces(c, () => pie, 'ceniza', { radio: 0.94 + 0.05 * nivel, alto: 0.74 + 0.15 * nivel, n: 7 + nivel, sombra: 0.24, de: -0.35, a: 0.42, cierra: 0.16, tarda: 0.3, dura, seco: true });
    barrido(c, pie, nivel, 0.55, 1.15 + 0.12 * nivel);
  },
  muerde(c, pie, elemento, nivel) {
    const en = pie.clone().setY(1.05), p = de(elemento);
    fauces(c, () => pie, elemento, { alto: 1.35 + 0.15 * nivel, n: 8, dura: 0.95, cierra: 0.16, seco: true });
    barrido(c, pie, nivel, 0.3, 1.35, true);
    c.despues(0.24, () => {
      // Una media luna por mandíbula: se cierran una contra la otra.
      tajo(c, en.clone().setY(1.25), p, { radio: 1.05 + 0.08 * nivel, giros: [0.18], dura: 0.4 });
      tajo(c, en.clone().setY(0.8), p, { radio: 1.05 + 0.08 * nivel, giros: [Math.PI + 0.18], dura: 0.4 });
      chispa(c, en, tinte(elemento), 1.1, 0.32);
      astillas(c, en, 0.72, p, 20);
      c.efectos.alumbrar(en, BRASA, 8 + 4 * nivel, 0.45);
      c.corte.impacto([en], 0.5 + 0.17 * nivel);
    });
  },
  cura(c, origenes, nivel, dura) {
    const { yo } = c, pie = yo.raiz.position.clone();
    const salen = origenes.length ? origenes.map((p) => p.clone().setY(0.95)) : [0, 1, 2].map((i) => pie.clone().add(v3(Math.cos(i * 2.1 + 0.6) * 1.35, 0.12, Math.sin(i * 2.1 + 0.6) * 1.35)));
    salen.forEach((p, i) => c.despues(i * 0.07, () => corriente(c, p, () => yo.pecho, dura - i * 0.07, PAPEL, VERDE, origenes.length ? { cintas: 3, copos: 24 + 8 * nivel, grueso: 0.85 + 0.12 * nivel } : { cintas: 1, copos: 12 })));
    c.despues(dura, () => {
      sanar(c);
      yo.ardor?.aliviar();
    });
  },
  traga(c, m, camino, llega, dura) {
    const { yo, efectos: e } = c, sitio = () => m.raiz.position.clone(), agarre = () => sitio().setY(0.85);
    cuerda(e, () => yo.maza, agarre, llega, dura, 0.24);
    c.despues(llega, () => {
      const en = agarre();
      fauces(c, sitio, 'ceniza', { radio: 0.72, alto: 0.85, n: 8, sombra: 0.2, cierra: 0.12, a: -0.5, dura: dura - llega, seco: true });
      tajo(c, en, PALETAS.ceniza, { radio: 1.05, giros: [0.3, -1.2] });
      chispa(c, en, 'ceniza', 0.9, 0.3);
      c.corte.impacto([en], 0.62, color(1));
    });
    // Cada casilla del arrastre se marca cuando lo tiene encima. Va a jalar en la última parte.
    const jala = 0.78 / Math.max(1, camino.length);
    camino.forEach((p, i) => c.despues(dura - 0.1 - 0.78 + jala * (i + 0.4), () => {
      barrido(c, p, 1, 0.5, 1.02);
      cenizas(c, p, 1, 0.6, false);
    }));
  },
  // ---------- persistentes ----------
  persistente(c, cual, dura) {
    const { yo, efectos: e } = c, va = testigos(c, cual, dura), { aqui } = va, tono = cual === 'alud' ? AZUL : BRASA;
    barrido(c, yo.raiz.position.clone(), 2, 0.6, 1.2, false, tono);
    cenizas(c, yo.raiz.position.clone(), 1, 0.7, true, tono);
    const encendidas = [false, false, false], llama: Vida = { mengua: 0, late: 0, fuera: 0 };
    if (cual === 'brasas') e.arder(() => yo.raiz.position.clone().setY(0.4), BRASA, () => 2.4 * encendidas.filter(Boolean).length, dura);
    return {
      usa(i, a) {
        va.usa(i, a);
        const sale = aqui[i].clone();
        if (cual === 'alud') {
          if (a) c.despues(0.16, () => astillas(c, a.clone(), 0.8, PALETAS.ceniza, 16));
          return;
        }
        if (cual === 'brasas') {
          encendidas[i] = true;
          chispa(c, sale.setY(0.35), 'fuego', 0.72, 0.34);
          barrido(c, yo.raiz.position.clone(), 2, 0.5, 0.95 + 0.12 * i, false, BRASA);
          // La brasa usada queda prendida: así se cuentan sin leer.
          recortes(e, aqui[i], 'llama', [{ x: 0, z: 0, alto: 0.78, ancho: 0.36, pleno: true }], 'fuego', Math.max(0.3, dura - va.ahora), 0.3, () => aqui[i], llama);
          return;
        }
        chispa(c, sale, 'fuego', 0.75, 0.32);
        corriente(c, sale, () => yo.pecho, 0.42, ROJO, ORO, { cintas: 2, copos: 14 });
      },
      fin() {
        va.apaga();
        llama.fuera = 1;
        const pie = yo.raiz.position.clone();
        halo(c, () => yo.raiz.position, cual === 'alud' ? PALETAS.tierra : PALETAS.fuego, 1.75, 1.3);
        barrido(c, pie, 3, 0.68, 1.6, false, BRASA);
        cenizas(c, pie, 2, 0.95, false, BRASA);
        e.alumbrar(yo.pecho, BRASA, 15, 0.7);
      },
    };
  },
  // ---------- Alud de piedra ----------
  alud(c, celdas, dura) {
    const { yo, efectos: e } = c;
    const ultimo = celdas.reduce((k, x, i) => (x.peso ? i : k), 0);
    celdas.forEach(({ pie, peso }, i) => c.despues(i * 0.09, () => {
      const queda = dura - i * 0.09, desde = yo.raiz.position.clone().sub(pie).setY(0).multiplyScalar(0.55);
      derrumbe(c, pie, 15, 0.27, 'ceniza', queda, { semilla: 3 + i, desde });
      if (peso) bloque(c, pie, desde, queda);
      // El trazo cae con las piedras y marca de dónde vienen.
      const cima = pie.clone().add(desde).setY(4.4);
      trazo(e, (k) => cima.clone().lerp(pie, k * k), 0.3, peso ? 0.7 : 0.4, 0.2, 'ceniza');
      c.despues(0.3, () => {
        const en = pie.clone().setY(0.6);
        tajo(c, en, PALETAS.ceniza, { radio: peso ? 1.5 : 1, giros: peso ? [0.44, -1.1] : [-0.4], ancho: peso ? 1.2 : 0.9 });
        chispa(c, en, 'ceniza', peso ? 1.15 : 0.8, 0.34);
        barrido(c, pie, 1, 0.6, peso ? 1.6 : 1.15);
        cenizas(c, pie, peso ? 3 : 1, 0.95, false, color(1));
        astillas(c, en, peso ? 1.15 : 0.7, PALETAS.ceniza, peso ? 30 : 16);
        e.alumbrar(en, AZUL, peso ? 8 : 4, 0.45);
        if (i === ultimo) c.corte.impacto([en], peso ? 0.92 : 0.6, color(1));
      });
    }));
  },
  // ---------- Paso de brasas ----------
  represalia(c, dura) {
    const { yo, efectos: e } = c, sigue = () => yo.raiz.position;
    dagas(c, sigue, dura);
    barrido(c, sigue().clone(), 2, 0.55, 1.35);
    chispa(c, yo.pecho, 'fuego', 1, 0.34);
    e.arder(() => yo.pecho, BRASA, 5, dura);
    medalla(c, sigue, 'represalia', dura);
    return {
      responde(a) {
        const sale = yo.pecho;
        for (const l of [-1, 1]) {
          trazo(e, (k) => sale.clone().lerp(a, k).add(v3(0, 0.28 * l * Math.sin(Math.PI * k), 0.4 * l * Math.sin(Math.PI * k))), 0.2, 0.42, 0.2, 'fuego');
        }
        c.despues(0.18, () => {
          tajo(c, a.clone(), PALETAS.fuego, { radio: 1.15 });
          chispa(c, a, 'fuego', 1, 0.32);
          astillas(c, a, 0.7, PALETAS.fuego, 18);
          e.alumbrar(a, BRASA, 11, 0.4);
          c.corte.impacto([a], 0.68, ROJO);
        });
      },
    };
  },
  // ---------- Púas de obsidiana ----------
  empala(c, m, dura) {
    const { yo, efectos: e } = c, sigue = () => m.raiz.position, puas = pinchos(c, sigue, dura);
    c.despues(0.06, () => {
      const pie = sigue().clone(), en = pie.clone().setY(1.05);
      tajo(c, en, PALETAS.obsidiana, { radio: 1.45, giros: [1.15, -1.25, 0.1], dura: 0.5 });
      chispa(c, en, 'obsidiana', 1.4, 0.36);
      barrido(c, pie, 3, 0.6, 1.35, false, MORADO);
      astillas(c, pie.setY(0.15), 0.95, PALETAS.obsidiana, 24);
      e.alumbrar(en, MORADO, 18, 0.6);
      c.corte.impacto([en], 0.95, VIOLETA);
    });
    return {
      rompe() {
        puas.rompe();
        const en = sigue().clone().setY(0.9);
        anicos(c, en, 'punta', 12, 0.2, 'obsidiana', 3, 0.8);
        astillas(c, en, 1, PALETAS.obsidiana, 24);
        tajo(c, en, PALETAS.obsidiana, { radio: 1.3, giros: [0.9, -0.7] });
        c.despues(0.14, () => corriente(c, en, () => yo.pecho, 0.55, LILA, ORO, { cintas: 3, copos: 24 }));
        c.corte.impacto([en], 0.7, VIOLETA);
      },
    };
  },
  esquirlas(c, blancos, carga, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), centro = pie.clone().setY(1.15), n = blancos.length;
    dardos(c, blancos, carga, vuela);
    barrido(c, pie, Math.min(3, n), carga, 1.5, true, MORADO);
    cenizas(c, pie, 1, carga, true, MORADO);
    e.arder(() => centro, MORADO, 3 + 1.5 * n, carga);
    c.despues(carga, () => {
      barrido(c, pie, Math.min(3, n), 0.5, 1.7, false, MORADO);
      blancos.forEach((b) => {
        const llega = b.clone().setY(1.05);
        trazo(e, (k) => centro.clone().lerp(llega, k * k), vuela, 0.36, 0.18, 'obsidiana');
      });
    });
    c.despues(carga + vuela, () => {
      const dan = blancos.map((b) => b.clone().setY(1.05));
      dan.forEach((en) => {
        tajo(c, en, PALETAS.obsidiana, { radio: 0.92, giros: [0.44, -1.1] });
        chispa(c, en, 'obsidiana', 0.85, 0.32);
        astillas(c, en, 0.62, PALETAS.obsidiana, 12);
      });
      c.corte.impacto(dan, 0.54 + 0.1 * n, VIOLETA);
    });
  },
  // ---------- Carbón y piedra ----------
  abanico(c, celdas, nivel, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), t = NIVEL[nivel - 1], p = PALETAS[t];
    carbones(c, celdas, nivel, vuela);
    // Una pincelada por nivel barre las tres casillas.
    const g = celdas.map((q) => Math.atan2(q.z - pie.z, q.x - pie.x)), a0 = g[0] - 0.45, a1 = g[g.length - 1] + 0.45;
    for (let i = 0; i < nivel; i++) c.despues(i * 0.05, () => {
      trazo(e, (k) => { const a = a0 + (a1 - a0) * k, r = 1.25 + 0.42 * i; return v3(pie.x + Math.cos(a) * r, 0.75 + 0.22 * i, pie.z + Math.sin(a) * r); }, 0.24, 0.38 + 0.13 * nivel, 0.3, t);
    });
    c.despues(vuela, () => {
      const dan = celdas.map((q) => q.clone().setY(0.95));
      oleaje(c, pie, celdas, p, 0.55 + 0.25 * nivel);
      dan.forEach((en) => {
        tajo(c, en, p, { radio: 0.8 + 0.16 * nivel, giros: nivel > 1 ? [0.44, -1.1] : [0.44] });
        chispa(c, en, t, 0.7 + 0.18 * nivel, 0.34);
        astillas(c, en, 0.5 + 0.13 * nivel, p, 8 + 5 * nivel);
      });
      e.alumbrar(pie.clone().setY(1.3), nivel > 1 ? BRASA : AZUL, 7 * nivel, 0.6);
      c.corte.impacto(dan, 0.46 + 0.18 * nivel, color(nivel));
    });
  },
  rodela(c, m, dura) {
    const r = rodela(c, () => m.raiz.position, c.yo.raiz.position, dura), frente = () => m.raiz.position.clone().lerp(c.yo.raiz.position, 0.32).setY(1);
    return {
      para() {
        r.golpea();
        chispa(c, frente(), 'ceniza', 0.62, 0.28);
      },
      atraviesa(cuanto) {
        r.golpea();
        r.pasa = cuanto;
        astillas(c, frente(), 0.4 + 0.35 * cuanto, PALETAS.tierra, Math.round(8 + 12 * cuanto));
      },
    };
  },
  humo(c, m, llega, dura) {
    const { yo } = c, cabeza = () => m.raiz.position.clone().setY(1.62);
    corriente(c, yo.maza, cabeza, llega + 0.12, PALETAS.hollin[1], PALETAS.hollin[2], { cintas: 4, copos: 26, grueso: 1.7 });
    c.despues(llega, () => {
      venda(c, cabeza, PALETAS.hollin, dura - llega);
      tajo(c, cabeza(), PALETAS.hollin, { radio: 0.95, giros: [0.2], dura: 0.4 });
    });
  },
  sujeta(c, m, elemento, dura) {
    const sigue = () => m.raiz.position, p = de(elemento);
    cadena(c, sigue, elemento, dura, elemento === 'lava' ? 0.9 : 0);
    barrido(c, sigue().clone(), elemento === 'lava' ? 3 : 2, 0.3, 1.45, true);
    c.despues(0.24, () => {
      const en = sigue().clone().setY(0.85);
      tajo(c, en, p, { radio: 1.1, giros: [0.1, Math.PI - 0.25] });
      chispa(c, en, elemento, 0.95, 0.32);
      astillas(c, en, 0.55, p, 14);
      c.efectos.alumbrar(en, elemento === 'lava' ? BRASA : OCRE, 9, 0.45);
      c.corte.impacto([en], elemento === 'lava' ? 0.86 : 0.7, elemento === 'lava' ? color(3) : OCRE);
    });
  },
  // ---------- Roca fundida ----------
  rocaEnMaza,
  vierte(c, pie, nivel, dura) {
    const t = NIVEL[nivel - 1], p = PALETAS[t], e = c.efectos;
    crisol(c, pie, nivel, dura);
    c.despues(0.36, () => {
      const en = pie.clone().setY(0.8);
      tajo(c, en, p, { radio: 0.9 + 0.2 * nivel, giros: nivel > 1 ? [0.44, -1.1] : [0.44] });
      chispa(c, en, t, 0.85 + 0.22 * nivel, 0.36);
      barrido(c, pie, nivel, 0.62, 1.1 + 0.2 * nivel);
      cenizas(c, pie, nivel, 0.9, false);
      astillas(c, en, 0.62 + 0.18 * nivel, p, 12 + 7 * nivel);
      e.alumbrar(en, nivel > 1 ? BRASA : AZUL, 7 * nivel, 0.65);
      c.corte.impacto([en], 0.46 + 0.17 * nivel, color(nivel));
    });
  },
  recupera(c, i, dura) {
    const { yo } = c, sale = yo.escudo;
    devuelta(c, i, dura);
    tajo(c, sale, PALETAS.fuego, { radio: 0.7, giros: [i ? -0.6 : 0.6], dura: 0.36 });
    chispa(c, sale, 'fuego', 0.72, 0.3);
    c.despues(dura - 0.06, () => barrido(c, yo.raiz.position.clone(), 1, 0.45, 1.05));
  },
  // ---------- Erupción ----------
  comprime(c, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    c.corte.preparar(3, dura, pie);
    cenizas(c, pie, 3, dura, true, BRASA);
    barrido(c, pie, 3, dura, 2.3, true, BRASA);
    c.despues(dura * 0.42, () => barrido(c, pie, 3, dura * 0.58, 1.5, true));
    e.arder(() => yo.pecho, BRASA, 14, dura + 0.1, dura * 0.8, 0.05);
  },
  erupcion(c, blancos, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), alto = pie.clone().setY(3.3);
    c.corte.golpear(pie.clone().setY(1.1));
    columna(c, pie, 'fuego', 1.75, 4.3, 2.8);
    oleaje(c, pie, blancos, PALETAS.lava, 1.2, 0.6);
    barrido(c, pie, 3, 0.75, 3.3);
    barrido(c, pie, 2, 0.6, 1.9);
    cenizas(c, pie, 3, 1.1, false);
    astillas(c, pie.clone().setY(2.3), 1.7);
    e.alumbrar(pie.clone().setY(2), BRASA, 32, 1.3);
    const va = bombas(c, alto, blancos, vuela);
    blancos.forEach((b) => {
      trazo(e, va(b), vuela, 0.52, 0.22, 'lava');
      c.despues(vuela, () => {
        const en = b.clone().setY(0.85);
        tajo(c, en, PALETAS.fuego, { radio: 1.15 });
        chispa(c, en, 'lava', 1.25, 0.36);
        barrido(c, b, 3, 0.55, 1.1);
        astillas(c, en, 0.85, undefined, 18);
      });
    });
  },
};
