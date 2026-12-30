import { BRASA, HUESO } from '../efectos.ts';
import { arco } from '../estelas.ts';
import { limitar, suave } from '../ruido.ts';
import { TAU, rafaga, v3 } from './base.ts';
import { broquel, circulo, corazonGrabado, cuerda, estrella, fauces, grietaGrabada, losas, loseta, paso, pincel, recortes, ronda, siembra, sol, trazo } from './grabado.ts';
import type { Pool } from './pool.ts';
import { anicos, bloque, bombas, cadena, carbones, columna, crisol, dagas, dardos, derrumbe, devuelta, medalla, pinchos, rocaEnMaza, rodela, testigos } from './tallas.ts';

/** Tinta, papel y fuego: el elemento es un grabado que cobra vida. */
export const estampa: Pool = {
  nombre: 'Estampa', idea: 'El elemento es un grabado que cobra vida: tinta, buril y recortes que se levantan.', tardaArea: .3, encuadre: .94,
  conjura(c, nivel, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    sol(c, 'ceniza', 1.25 + .42 * nivel, dura + .35 + .25 * nivel, { sube: dura * .7, rayos: 8 + 4 * nivel }); loseta(e, pie, 'ceniza', dura + 1.3, .75 + .32 * nivel, false, dura * .8);
    circulo(e, pie, .8 + .34 * nivel, dura * .9, .22 + .08 * nivel, nivel === 3 ? 'lava' : 'ceniza'); e.arder(() => pie.clone().setY(1.4), HUESO, 2 * nivel, dura + .3);
  },
  brota(c, nivel) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), golpe = yo.maza.setY(.35);
    // Una cosa a la vez: golpe y luego nube. Cada capa deja ver la siguiente.
    estrella(c, golpe, .55 + .36 * nivel, nivel === 3 ? 'lava' : 'ceniza'); if (nivel > 1) rafaga(e, golpe, HUESO, 2.1 + .35 * nivel, .3, .44);
    recortes(e, pie, 'nube', ronda(3 + nivel, 1.0 + .12 * nivel, .52 + .12 * nivel, .46 + .10 * nivel, 3, { va: .3 + .22 * nivel }), 'ceniza', nivel === 3 ? .8 : 1.0);
    if (nivel < 3) c.despues(.1, () => trazo(e, (k) => { const a = 2.1 + k * TAU * .95; return v3(pie.x + Math.cos(a) * 1.3, .12 + .2 * nivel * k, pie.z + Math.sin(a) * 1.3); }, .7, .24, .45, 'ceniza'));
  },
  rastro(c, pie, elemento, dura) { siembra(c, pie, elemento, dura); },
  escudo(c, piezas, dura) { [[0], [-.56, .56], [-1.08, 0, 1.08]][piezas - 1].forEach((giro, i) => c.despues(i * .1, () => broquel(c, giro, dura - i * .1, i + piezas))); circulo(c.efectos, c.yo.raiz.position.clone(), 1.3, .4, .2, 'fuego', .5); },
  area(c, pie, celdas, lavaAdicional, dura) {
    const { efectos: e } = c; rafaga(e, pie.clone().setY(1), BRASA, 4.4, .32, .5); e.alumbrar(pie.clone().setY(1.2), BRASA, 24, .8);
    for (const p of lavaAdicional) loseta(e, p, 'lava', dura, 1, true, .2);
    celdas.forEach((p, i) => c.despues(.03 + i * .05, () => recortes(e, p, 'colada', ronda(3, .48, 1.1, .46, i + 9), 'lava', 1.3)));
  },
  terreno(c, pie, elemento, dura) { siembra(c, pie, elemento, dura); if (!c.efectos.corteDeTinta) estrella(c, pie.clone().setY(.3), .9, elemento, .3, 9); },
  carga(c, furia, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone();
    sol(c, 'lava', 1.5 + .24 * furia, dura + .5, { sube: dura * .55, rayos: 12 + 4 * furia }); loseta(e, pie, 'lava', dura + .45, .95 + .14 * furia, false, .5);
    circulo(e, pie, 1.15 + .12 * furia, .5, .3, 'fuego'); for (let i = 0; i < Math.max(1, furia); i++) c.despues(.35 + i * .13, () => trazo(e, (k) => { const a = i * 2.2 + k * 3.4, r = 1.35 * (1 - k); return yo.maza.add(v3(Math.cos(a) * r, .8 * r * Math.sin(a * 1.3), Math.sin(a) * r)); }, .45, .2, .3, 'fuego'));
    c.despues(dura - .24, () => pincel(e, () => yo.maza, .34, .50 + .10 * furia, .32, 'fuego')); e.arder(() => yo.maza, BRASA, 7 + 3 * furia, dura + .1, dura * .6, .1);
  },
  lanza(c, blanco, vuelo, furia) {
    const { yo, efectos: e } = c, va = arco(yo.maza, blanco, .55), tam = .42 + .09 * furia; let k = 0;
    corazonGrabado(c, vuelo, (m, u, s) => { k = limitar(s / vuelo); m.position.copy(va(k)); m.scale.setScalar(tam); m.rotateZ(-.5 + .9 * k); u.late.value = .6; u.clavos.value = furia; u.arde.value = 1.2; });
    pincel(e, () => va(k), vuelo, tam * 1.5, .24, 'lava'); e.arder(() => va(k), BRASA, 11, vuelo, .02, .02);
  },
  impacto(c, pie, en, furia) {
    const { efectos: e } = c; estrella(c, en, 1.2 + .24 * furia, 'fuego', .46, 11 + 2 * furia); rafaga(e, en, BRASA, 2.5 + .1 * furia, .32, .46); loseta(e, pie, 'lava', 1.9, 1.02 + .12 * furia, false, .2);
    c.despues(.12, () => recortes(e, pie, 'llama', ronda(5 + furia, .95 + .05 * furia, 1.1 + .30 * furia, .38 + .05 * furia, 21, { va: .12 }), 'fuego', 1.55));
    if (furia > 1) sol(c, 'fuego', 1.25 + .3 * furia, 1.2, { alto: 1.7, sube: .22, rayos: 20, atras: 2.1, sigue: () => pie }); e.alumbrar(en, BRASA, 14 + 6 * furia, .7);
  },
  baja(c, m, dura) {
    const { yo, efectos: e } = c, pie = m.raiz.position.clone(); estrella(c, pie.clone().setY(1.1), 1.15, 'ceniza', .4); recortes(e, pie, 'nube', ronda(4, .5, .95, .56, 11, { va: .3 }), 'ceniza', dura * .7); loseta(e, pie, 'ceniza', dura, .8, false, .2);
    c.despues(.12, () => { m.raiz.visible = false; });
    for (let i = 0; i < 3; i++) c.despues(.25 + i * .22, () => { const de = pie.clone().setY(.5 + .5 * i); trazo(e, (k) => { const q = de.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), a = i * 2.1 + k * 7, r = .55 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(a) * r, .5 * r + r * Math.sin(a), Math.sin(a) * r)); }, dura * .52, .26, .5, i === 1 ? 'fuego' : 'ceniza'); });
  },
  corazon(c, dura) {
    const { yo, efectos: e } = c; let late = 0, antes = 0, clavos = 0, vive = 1; const sitio = v3();
    corazonGrabado(c, dura, (m, u, s) => { const dt = s - antes; antes = s; late = late * Math.exp(-dt * 6); const k = suave(0, .5, paso(s)) * vive; sitio.copy(yo.raiz.position).setY(1.5 + 1.28 * k); m.position.copy(sitio); m.scale.setScalar(.72 * k + .0001); u.late.value = .5 * Math.max(0, Math.sin(paso(s) * 5.2)) ** 4 + late; u.clavos.value = clavos; u.arde.value = .5 + .3 * clavos; });
    e.arder(() => sitio, BRASA, 6, dura, .6, .3); circulo(e, yo.raiz.position.clone(), 1.05, .5, .22, 'lava');
    return {
      cura() { late = 1; yo.ardor?.aliviar(); circulo(e, yo.raiz.position.clone(), .95, .5, .24, 'ceniza', .3); trazo(e, (k) => { const a = k * 9; return sitio.clone().lerp(yo.pecho, k).add(v3(Math.cos(a) * .5 * (1 - k), 0, Math.sin(a) * .5 * (1 - k))); }, .5, .2, .3, 'fuego'); },
      hiere(uso) {
        late = 1.6; clavos = uso + 1; yo.ardor?.latir(); yo.ardor?.hasta((uso + 1) / 3); const pie = yo.raiz.position.clone();
        estrella(c, yo.pecho.add(v3(.35, 0, .2)), .7 + .15 * uso, 'fuego', .32, 11); rafaga(e, yo.pecho, BRASA, 2.3 + .2 * uso, .3, .54); loseta(e, pie, 'lava', 1.3, .95 + .12 * uso, false, .2); recortes(e, pie, 'llama', ronda(4 + uso, .98, .7 + .28 * uso, .32, 30 + uso), 'fuego', 1.05);
      },
      fin() { vive = 0; estrella(c, sitio.clone(), 1.45, 'lava', .5, 15); rafaga(e, sitio.clone(), BRASA, 2.6, .32, .5); sol(c, 'fuego', 2.1, 1.3, { sube: .2, rayos: 24 }); recortes(e, yo.raiz.position.clone(), 'nube', ronda(5, 1.05, .8, .54, 41, { va: .4 }), 'ceniza', 1.2); e.alumbrar(sitio, BRASA, 22, .8); },
    };
  },
  grieta(c, a, dura) {
    const { yo, efectos: e } = c, de = yo.raiz.position.clone(), va = grietaGrabada(e, de, a, dura), medio = de.clone().lerp(a, .5);
    return {
      sacude(i, furia) {
        va.abre = i + 1; va.brasa = furia / 3; estrella(c, medio.clone().setY(.35), .8 + .12 * i, i ? 'fuego' : 'ceniza', .34, 11);
        for (const p of [de, a]) circulo(e, p, .95 + .10 * i, .34, .22, 'ceniza');
        if (i === 0) recortes(e, medio, 'nube', ronda(4, .8, .5, .42, 17, { va: .35 }), 'ceniza', .8);
      },
      // Cada punto de vida perdido vuelve como Furia: sale de la grieta y entra al pecho.
      sube() { trazo(e, (k) => { const q = medio.clone().setY(.1).lerp(yo.pecho, k * k * (3 - 2 * k)), r = .5 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(k * 7) * r, .5 * r, Math.sin(k * 7) * r)); }, .42, .26, .4, 'fuego'); yo.ardor?.latir(1.2); },
      fin() { sol(c, 'fuego', 1.9, 1.5, { sube: .24, rayos: 20 }); rafaga(e, yo.pecho, BRASA, 2.5, .32, .52); circulo(e, de, 1.25, .5, .3, 'fuego'); },
    };
  },
  tiembla(c, celdas, nivel, sube) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), tinte = nivel === 1 ? 'ceniza' : 'tierra';
    estrella(c, pie.clone().setY(.75), .8 + .42 * nivel, tinte, .42, 11 + 2 * nivel); if (nivel > 1) rafaga(e, pie.clone().setY(.6), HUESO, 3.2 + .4 * nivel, .32, .5);
    losas(c, pie, celdas, nivel, sube); circulo(e, pie, 1.05 + .12 * nivel, .45, .2 + .07 * nivel, tinte);
    // Las nubes salen por fuera, cuando las losas ya cayeron.
    c.despues(nivel === 3 ? .55 : .34, () => recortes(e, pie, 'nube', ronda(4 + 2 * nivel, 2.5, .34 + .16 * nivel, .40 + .10 * nivel, 13, { va: .12 + .05 * nivel }), 'ceniza', .95));
  },
  ventaja(c) { sol(c, 'tierra', 1.75, 1.5, { sube: .25, rayos: 16 }); circulo(c.efectos, c.yo.raiz.position.clone(), 1.2, .5, .26, 'tierra', .3); },
  boca(c, nivel, dura) { const pie = c.yo.raiz.position.clone(); fauces(c, () => pie, 'ceniza', { radio: .94 + .05 * nivel, alto: .74 + .15 * nivel, n: 7 + nivel, sombra: .30, de: -.35, a: .42, cierra: .16, tarda: .3, dura }); },
  muerde(c, pie, elemento, nivel) {
    const { efectos: e } = c; loseta(e, pie, elemento, 1.15, 1, true, .14); fauces(c, () => pie, elemento, { alto: 1.35 + .15 * nivel, n: 8, dura: .95, cierra: .16 });
    c.despues(.24, () => { estrella(c, pie.clone().setY(1.05), 1.05, elemento, .36, 11); rafaga(e, pie.clone().setY(1.05), BRASA, 1.6, .3, .6); });
  },
  cura(c, de, nivel, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), n = 2 + nivel;
    for (let i = 0; i < n; i++) c.despues(i * dura * .11, () => {
      const b = i * 2.4 + .8, sale = de.length ? de[i % de.length].clone().setY(.6 + .35 * (i % 3)) : pie.clone().add(v3(Math.cos(b) * 1.25, .05, Math.sin(b) * 1.25));
      trazo(e, (k) => { const q = sale.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), g = b + k * 5, r = .5 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(g) * r, .45 * r, Math.sin(g) * r)); }, dura * .58, .22 + .02 * nivel, .45, i % 2 ? 'fuego' : 'ceniza');
    });
    c.despues(dura, () => { sol(c, 'ceniza', 1.2 + .22 * nivel, 1.35, { sube: .2, rayos: 8 + 4 * nivel }); circulo(e, pie, 1.0, .5, .24, 'ceniza', .3); yo.ardor?.aliviar(); });
  },
  traga(c, m, camino, llega, dura) {
    const { yo, efectos: e } = c, sitio = () => m.raiz.position.clone(), agarre = () => sitio().setY(.85);
    cuerda(e, () => yo.maza, agarre, llega, dura, .20); c.despues(llega, () => { estrella(c, agarre(), .85, 'ceniza', .34, 11); fauces(c, sitio, 'ceniza', { radio: .72, alto: .85, n: 8, cierra: .12, a: -.5, dura: dura - llega }); });
    // El suelo gira en cada casilla por la que lo arrastra.
    [sitio(), ...camino].forEach((p, i) => c.despues(llega + i * .16, () => loseta(e, p, 'ceniza', dura - llega - .1 * (camino.length - i), .98, true, .25)));
  },
  barre(c, dura, elemento, fuerza) { const { yo, efectos: e } = c; pincel(e, () => yo.maza, dura, .30 + .10 * fuerza, .26, elemento || 'ceniza'); },
  golpea(c, en, elemento, fuerza) { estrella(c, en, .7 + .20 * fuerza, elemento || 'ceniza', .38, 11); if (fuerza > 1) rafaga(c.efectos, en, elemento ? BRASA : HUESO, 1.5 + .25 * fuerza, .28, .5); },
  cae(c, m) { const pie = m.raiz.position.clone(); estrella(c, pie.clone().setY(1), 1.1, 'ceniza', .4); recortes(c.efectos, pie, 'nube', ronda(5, .55, .9, .54, 11, { va: .4 }), 'ceniza', 1.0); c.despues(.12, () => { m.raiz.visible = false; }); },
  acumula(c, de) { const { yo, efectos: e } = c; trazo(e, (k) => { const q = de.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), r = .5 * Math.sin(Math.PI * k); return q.add(v3(Math.cos(k * 7) * r, .6 * r, Math.sin(k * 7) * r)); }, .46, .26, .4, 'fuego'); c.despues(.44, () => yo.ardor?.latir(1.2)); },
  estado(c, sigue, cual, dura, puesto = 0) { medalla(c, sigue, cual, dura, puesto); },
  persistente(c, cual, dura) {
    const { yo, efectos: e } = c, va = testigos(c, cual, dura), { aqui } = va;
    circulo(e, yo.raiz.position.clone(), 1.05, .5, .22, cual === 'alud' ? 'ceniza' : 'fuego');
    return {
      usa(i, a) {
        va.usa(i, a); const pie = yo.raiz.position.clone();
        if (cual === 'alud') { if (a) c.despues(.16, () => anicos(c, a.clone(), 'roca', 9, .15, 'ceniza')); return; }
        if (cual === 'brasas') { recortes(e, aqui[i].clone(), 'llama', [{ x: 0, z: 0, alto: .78, ancho: .30 }], 'fuego', Math.max(.3, dura - va.ahora), .3, () => aqui[i]); estrella(c, aqui[i].clone().setY(.4), .55, 'fuego', .3, 9); return; }
        const de = aqui[i].clone(); estrella(c, de, .60, 'fuego', .3, 9); trazo(e, (k) => de.clone().lerp(yo.pecho, k * k), .34, .24, .3, 'fuego'); c.despues(.3, () => circulo(e, pie, 1.0, .4, .22, 'fuego', .3));
      },
      fin() { va.apaga(); const pie = yo.raiz.position.clone(); sol(c, 'fuego', 1.95, 1.3, { sube: .2, rayos: 20 }); rafaga(e, yo.pecho, BRASA, 2.5, .32, .52); recortes(e, pie, 'nube', ronda(5, 1.05, .7, .5, 41, { va: .4 }), 'ceniza', 1.1); },
    };
  },
  alud(c, celdas, dura) {
    const { yo, efectos: e } = c;
    celdas.forEach(({ pie, peso }, i) => c.despues(i * .09, () => {
      const queda = dura - i * .09, desde = yo.raiz.position.clone().sub(pie).setY(0).multiplyScalar(.55);
      derrumbe(c, pie, 15, .27, 'ceniza', queda, { semilla: 3 + i, desde });
      if (peso) bloque(c, pie, desde, queda);
      c.despues(.30, () => { estrella(c, pie.clone().setY(.55), peso ? 1.45 : .95, 'ceniza', .4, peso ? 15 : 11); recortes(e, pie, 'nube', ronda(peso ? 6 : 4, 1.0, peso ? .80 : .55, .48, 13 + i, { va: .30 }), 'ceniza', 1.0); if (peso) rafaga(e, pie.clone().setY(.8), HUESO, 2.4, .3, .5); });
    }));
  },
  huella(c, pie) { loseta(c.efectos, pie, 'ceniza', .75, .62, false, .14); recortes(c.efectos, pie, 'nube', ronda(3, .55, .34, .30, 5, { va: .5 }), 'ceniza', .6); },
  represalia(c, dura) {
    // Dagas de fuego a la altura del pecho, con la punta hacia afuera: se distinguen del fuego del suelo.
    const { yo, efectos: e } = c, sigue = () => yo.raiz.position;
    dagas(c, sigue, dura);
    circulo(e, sigue().clone(), 1.0, .45, .28, 'fuego', 1.0); medalla(c, sigue, 'represalia', dura);
    return { responde(a) { const de = yo.pecho; for (const l of [-1, 1]) trazo(e, (k) => { const r = .55 * l * Math.sin(Math.PI * k); return de.clone().lerp(a, k).add(v3(-r * .3, .5 * Math.abs(r), r)); }, .20, .30, .26, 'fuego'); c.despues(.18, () => { estrella(c, a.clone(), 1.0, 'fuego', .36, 11); recortes(e, a.clone().setY(0), 'llama', ronda(4, .5, .8, .26, 12), 'fuego', .6); }); } };
  },
  empala(c, m, dura) {
    const { yo, efectos: e } = c, sigue = () => m.raiz.position, p = pinchos(c, sigue, dura), en = sigue().clone().setY(1.05); c.despues(.08, () => { estrella(c, en, 1.35, 'obsidiana', .42, 15); rafaga(e, en, HUESO, 2.5, .32, .5); circulo(e, sigue().clone(), 1.05, .4, .26, 'obsidiana'); anicos(c, sigue().clone().setY(.2), 'punta', 7, .13, 'obsidiana', 2.6, .7); });
    return { rompe() { p.rompe(); const de = sigue().clone().setY(.9); anicos(c, de, 'punta', 12, .20, 'obsidiana', 3.0, .8); estrella(c, de, 1.2, 'obsidiana', .4, 13); for (let i = 0; i < 2; i++) c.despues(.16 + i * .1, () => trazo(e, (k) => { const q = de.clone().lerp(yo.pecho, k * k * (3 - 2 * k)), r = .5 * Math.sin(Math.PI * k), a = i * 3 + k * 6; return q.add(v3(Math.cos(a) * r, .5 * r, Math.sin(a) * r)); }, .5, .24, .4, i ? 'obsidiana' : 'fuego')); } };
  },
  esquirlas(c, blancos, carga, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), n = blancos.length, centro = pie.clone().setY(1.15);
    dardos(c, blancos, carga, vuela);
    circulo(e, pie, 1.2, carga * .8, .22, 'obsidiana'); c.despues(carga, () => { estrella(c, centro, 1.25, 'obsidiana', .34, 6 + 3 * n); rafaga(e, centro, HUESO, 2.2 + .25 * n, .3, .5); });
    c.despues(carga + vuela, () => blancos.forEach((b) => { estrella(c, b.clone().setY(1.0), .85, 'obsidiana', .36, 9); anicos(c, b.clone().setY(1.0), 'punta', 5, .12, 'obsidiana', 2.0, .6); }));
  },
  abanico(c, celdas, nivel, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), tinte = (['ceniza', 'fuego', 'lava'] as const)[nivel - 1];
    carbones(c, celdas, nivel, vuela);
    const g = celdas.map((p) => Math.atan2(p.z - pie.z, p.x - pie.x)), a0 = g[0] - .45, a1 = g[g.length - 1] + .45; // una pincelada barre las tres casillas
    for (let i = 0; i < nivel; i++) c.despues(i * .05, () => trazo(e, (k) => { const a = a0 + (a1 - a0) * k, r = 1.25 + .42 * i; return v3(pie.x + Math.cos(a) * r, .75 + .22 * i, pie.z + Math.sin(a) * r); }, .24, .34 + .12 * nivel, .34, tinte));
    if (nivel > 1) rafaga(e, pie.clone().setY(1.2), BRASA, 3.0 + .5 * nivel, .3, .52);
    celdas.forEach((p, i) => c.despues(vuela + i * .05, () => {
      estrella(c, p.clone().setY(.85), .72 + .22 * nivel, tinte, .38, 9 + 2 * nivel);
      if (nivel === 1) recortes(e, p, 'nube', ronda(4, .6, .5, .42, 14 + i, { va: .4 }), 'ceniza', .8); else recortes(e, p, nivel === 2 ? 'llama' : 'colada', ronda(4 + nivel, .62, nivel === 2 ? .95 : 1.05, .36, 24 + i), tinte, .95);
    }));
    if (nivel === 3) e.alumbrar(pie.clone().setY(1.4), BRASA, 22, .8);
  },
  rodela(c, m, dura) { const r = rodela(c, () => m.raiz.position, c.yo.raiz.position, dura); return { para() { r.golpea(); estrella(c, m.raiz.position.clone().lerp(c.yo.raiz.position, .32).setY(1), .55, 'ceniza', .3, 9); }, atraviesa(cuanto) { r.golpea(); r.pasa = cuanto; } }; },
  humo(c, m, llega, dura) {
    const { yo, efectos: e } = c, sigue = () => m.raiz.position.clone().setY(1.22), de = yo.maza; for (let i = 0; i < 2; i++) c.despues(i * .07, () => trazo(e, (k) => { const r = .5 * Math.sin(Math.PI * k), a = i * 3.1 + k * 5; return de.clone().lerp(sigue().setY(1.55), k).add(v3(Math.cos(a) * r, .4 * r, Math.sin(a) * r)); }, llega, .46, .4, 'hollin'));
    c.despues(llega, () => { recortes(e, sigue(), 'nube', [...ronda(5, .40, .74, .44, 6), ...ronda(3, .62, .46, .34, 9)], 'hollin', dura - llega, .4, sigue); estrella(c, sigue().setY(1.6), .75, 'hollin', .3, 9); });
  },
  sujeta(c, m, elemento, dura) { const sigue = () => m.raiz.position; cadena(c, sigue, elemento, dura, elemento === 'lava' ? .9 : 0); c.despues(.24, () => { estrella(c, sigue().clone().setY(.8), .95, elemento, .34, 11); circulo(c.efectos, sigue().clone(), .95, .35, .22, elemento); }); },
  rocaEnMaza,
  vierte(c, pie, nivel, dura) {
    const { efectos: e } = c, tinte = (['ceniza', 'fuego', 'lava'] as const)[nivel - 1]; crisol(c, pie, nivel, dura);
    c.despues(.36, () => { estrella(c, pie.clone().setY(nivel === 1 ? .9 : .5), .85 + .22 * nivel, tinte, .4, 9 + 2 * nivel); if (nivel > 1) { rafaga(e, pie.clone().setY(1), BRASA, 1.9 + .3 * nivel, .3, .5); e.alumbrar(pie.clone().setY(1.2), BRASA, 10 * nivel, .8); } else recortes(e, pie, 'nube', ronda(4, .9, .5, .42, 15, { va: .35 }), 'ceniza', .8); if (nivel === 3) recortes(e, pie, 'colada', ronda(7, 1.0, 1.0, .40, 26, { va: .18 }), 'lava', .8); });
  },
  recupera(c, i, dura) {
    const { yo, efectos: e } = c, de = yo.escudo; devuelta(c, i, dura);
    estrella(c, de, .75, 'fuego', .3, 11); recortes(e, de.clone(), 'nube', ronda(3, .25, .3, .26, 4, { va: 1.2 }), 'ceniza', .5); c.despues(dura - .04, () => circulo(e, yo.raiz.position.clone(), 1.0, .4, .2, 'ceniza', .4));
  },
  comprime(c, dura) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(); sol(c, 'fuego', 1.55, dura + .1, { sube: dura * .8, rayos: 14 }); loseta(e, pie, 'ceniza', dura + .15, 1.35, false, dura * .7);
    for (let i = 0; i < 4; i++) c.despues(i * dura * .16, () => trazo(e, (k) => { const a = i * 1.6 + k * 4.2, r = 2.3 * (1 - k) + .35; return v3(pie.x + Math.cos(a) * r, .12 + .7 * k * k, pie.z + Math.sin(a) * r); }, dura * .48, .30, .34, i % 2 ? 'ceniza' : 'fuego')); e.arder(() => yo.pecho, BRASA, 12, dura + .1, dura * .8, .05);
  },
  erupcion(c, blancos, vuela) {
    const { yo, efectos: e } = c, pie = yo.raiz.position.clone(), alto = pie.clone().setY(3.3); columna(c, pie, 'fuego', 1.75, 4.3, 2.8); estrella(c, c.camara.position.clone().sub(pie).normalize().multiplyScalar(-1.0).add(pie).setY(1.1), 2.3, 'fuego', .46, 19); // detrás de él: su silueta queda limpia
    rafaga(e, pie.clone().setY(1.6), BRASA, 4.8, .36, .5); e.alumbrar(pie.clone().setY(2), BRASA, 34, 1.4);
    recortes(e, pie, 'colada', ronda(9, 1.15, 1.05, .42, 31, { va: .25 }), 'fuego', 1.2); recortes(e, pie.clone().setY(2.95), 'nube', ronda(7, 1.0, .95, .74, 33, { va: .5 }), 'hollin', 1.7, .5); circulo(e, pie, 1.5, .4, .4, 'fuego'); anicos(c, pie.clone().setY(2.5), 'roca', 14, .17, 'carbon', 4.2, 1.1, .8);
    const vaA = bombas(c, alto, blancos, vuela);
    blancos.forEach((b, i) => { trazo(e, vaA(b), vuela, .42, .22, 'fuego'); c.despues(vuela, () => { estrella(c, b.clone().setY(.8), 1.2, 'fuego', .42, 13); recortes(e, b, 'llama', ronda(5, .55, 1.05, .34, 40 + i), 'fuego', .9); anicos(c, b.clone().setY(.6), 'roca', 5, .13, 'carbon', 2.2, .7, .8); }); });
  },
};
