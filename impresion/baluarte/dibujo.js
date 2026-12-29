// Plantilla La brecha. Una unidad del viewBox equivale a 0,1 mm.
const night = '#0c1a24',
  cream = '#fff3dc',
  brass = '#e4be80';
const txt = (x, y, sz, fill, s, weight = 500, anchor = 'middle', track = 0, opt = '') =>
  `<text x="${x}" y="${y}" font-size="${sz}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}"${track ? ` letter-spacing="${track}"` : ''} ${opt}>${s}</text>`;
const fell = (x, y, sz, fill, s, anchor = 'middle', opt = '') =>
  txt(x, y, sz, fill, s, 400, anchor, 0, `class="fell" ${opt}`);
const span = (s, f, w) => `<tspan${f ? ` fill="${f}"` : ''}${w ? ` font-weight="${w}"` : ''}>${s}</tspan>`;
const group = (x, y, el, scale = 1, opt = '') =>
  `<g transform="translate(${x} ${y}) scale(${scale})" ${opt}>${el}</g>`;
const rect = (x, y, w, h, fill, op = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" opacity="${op}"/>`;
const P = (d, fill = 'none', stroke = 'none', sw = 0, op = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"/>`;
const line = (a, b, c, d, color, w = 1, op = 1) => P(`M${a} ${b}L${c} ${d}`, 'none', color, w, op);
const diamond = (x, y, w, c, op = 1) =>
  P(`M${x} ${y - w * 1.35}l${w} ${w * 1.35} -${w} ${w * 1.35} -${w} -${w * 1.35}Z`, c, 'none', 0, op);
const mark = (x, y, w, f, crest) =>
  group(x - w / 2, y - w / 2, `<path d="${crest}" fill-rule="evenodd" fill="${f}"/>`, w / 100);
const grad = (id, stops, lr = false) =>
  `<linearGradient id="${id}" x1="0%" y1="0%" x2="${lr ? 100 : 0}%" y2="${lr ? 0 : 100}%">${stops.map(([pc, c, o]) => `<stop offset="${pc}%" stop-color="${c}" stop-opacity="${o ?? 1}"/>`).join('')}</linearGradient>`;
const shade = (c, sw) => `stroke="${c}" stroke-width="${sw}" paint-order="stroke fill" stroke-linejoin="round"`;
const shield = (x, y, w, c, n, inner = '#561a28', txtColor = cream, weight = 800) => {
  let a = P('M-46 -44 Q-20 -40 0 -53 Q20 -40 46 -44 C45 14 38 34 0 58 C-38 34 -45 14 -46 -44Z', inner, c, 4.4);
  a += P('M-38 -36 Q-15 -33 0 -45 Q15 -33 38 -36 C37 12 31 29 0 49 C-31 29 -37 12 -38 -36Z', 'none', c, 1.5, 0.8);
  if (n !== null) a += txt(0, n > 9 ? 16 : 24, n > 9 ? 55 : 77, txtColor, n, weight);
  return group(x, y, a, w / 100);
};
const swap = (x, y, w, color, crest, inside = false) => {
  let el = P(
    'M-59 -34L-30 -17V17L-59 34L-88 17V-17ZM59 -34L88 -17V17L59 34L30 17V-17Z',
    inside ? '#53202a' : 'none',
    color,
    3.4,
  );
  el += mark(-59, 0, 33, color, crest) + P('M59 -19L72 0 59 19 46 0Z', color);
  el += P('M-26 -9H11V-18L27 -7 11 4V-4H-26ZM26 9H-11V18L-27 7 -11 -4V4H26Z', color);
  return group(x, y, el, w / 180);
};
const mace = (x, y, w, c) =>
  group(
    x,
    y,
    P(
      'M-17 21L-22 16 -20 13 -18 14 -4 0 -1 3 -15 17 -14 19ZM-5 -5L-2 -9 7 0 4 3ZM2 -8L9 -15 16 -8 9 -1ZM6 -14L11 -20 22 -9 17 -4ZM-3 -14L2 -19 7 -17 1 -11ZM13 -20L14 -25 19 -25 18 -19ZM22 -14L25 -15 25 -10 23 -10Z',
      c,
    ),
    w / 50,
  );
const boot = (x, y, w, c) =>
  group(
    x,
    y,
    `<g transform="rotate(-14)">` +
      P(
        'M-19 -22H3L2 -16H-18ZM-16 -14H1L3 -2Q7 2 20 6L22 12H3L-5 7L-8 10H-19L-15 -1ZM-19 13H-8L-5 11L3 15H22L20 19H0L-5 15L-9 17H-19Z',
        c,
      ) +
      '</g>',
    w / 50,
  );
const flanks = (x, y, r, g, c) =>
  line(x - r, y, x - g, y, c, 1.5, 0.67) +
  line(x + g, y, x + r, y, c, 1.5, 0.67) +
  diamond(x - g, y, 3.3, c) +
  diamond(x + g, y, 3.3, c);
const banner = (x, w, y, num, color, thread, crest) =>
  group(
    x,
    0,
    P(`M50 0V${y - 24}L0 ${y} -50 ${y - 24}V0`, color, '#291116', 3) +
      P(`M-44 0V${y - 28}L0 ${y - 7} 44 ${y - 28}V0`, 'none', thread, 1.9) +
      P(`M-40 0V${y - 31}L0 ${y - 12} 40 ${y - 31}V0`, 'none', thread, 0.8, 0.8) +
      (crest ? mark(0, 40, 33, thread, crest) : '') +
      txt(0, y - 41, 72, cream, num, 800, 'middle', -1, shade('#3f111b', 2)),
    w / 100,
  );
const medir = document.createElement('canvas').getContext('2d');
function ancho(t, s, peso = 500, font = 'Alegreya') {
  medir.font = peso + ' ' + s + 'px ' + font;
  return medir.measureText(t).width;
}
function lineas(cadena, anchoMax, s, peso = 500) {
  if (!cadena?.trim()) return [];
  return cadena
    .trim()
    .split('\n')
    .flatMap((frase) => {
      const palabras = frase.trim().split(/\s+/);
      const filas = [];
      let renglon = '';
      for (const p of palabras) {
        const test = renglon ? renglon + ' ' + p : p;
        if (renglon && ancho(test, s, peso) > anchoMax) {
          filas.push(renglon);
          renglon = p;
        } else renglon = test;
      }
      filas.push(renglon);
      return filas;
    });
}
const texto = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const cifra = (s, c) => texto(s).replace(/([+]?\d+)/g, (m) => span(m, c, 800));
const estallido = (x, y, w, relleno, borde, num, c) => {
  const pico =
    'M0 -54L12 -38L29 -35L33 -20L46 0L33 20L29 35L12 38L0 54L-12 38L-29 35L-33 20L-46 0L-33 -20L-29 -35L-12 -38Z';
  const esp = P(
    'M-54 -57L-38 -50L34 25L43 16L46 20L39 30L50 41L54 41L57 47L47 57L41 54L41 50L30 39L20 46L16 43L25 34L-50 -38Z',
    borde,
  );
  return group(
    x,
    y,
    esp +
      '<g transform="scale(-1 1)">' +
      esp +
      '</g>' +
      P(pico, relleno, borde, 2) +
      group(0, 0, P(pico, 'none', '#57391c', 1.8, 0.6), 0.87) +
      txt(0, num > 9 ? 16 : 22, num > 9 ? 53 : 71, c, num, 800),
    w / 100,
  );
};
function columna(x, y, i, d, id, fallos) {
  const borde = 'url(#' + id + 'borde)',
    oro = 'url(#' + id + 'oro)';
  let a = P('M-88 110V52Q-88 17 -23 3L-5 0H5L23 3Q88 17 88 52V110', 'none', brass, 1.55, 0.56);
  a += P('M-82 87V54Q-82 22 -26 10L-5 6H5L26 10Q82 22 82 54V87', 'none', brass, 1, 0.35);
  a += rect(-9 - i * 9, -5, 18 + i * 18, 18, '#0d1c27');
  for (let j = 0; j < i + 1; j++) a += diamond((j - i / 2) * 17, 3, 5.9, '#ffda97');
  a +=
    d.tipo === 'Escudo'
      ? shield(0, 64, 65, borde, d.valores[i], oro, '#0c1923')
      : estallido(0, 65, 68, oro, borde, d.valores[i], '#0c1923');
  const lista = lineas(d.efectos[i], 174, 29, 500);
  const posicion = d.enDos && i < 2 ? 132 : d.enDos ? 154 : d.comun ? (lista.length === 3 ? 153 : 147) : 156;
  if (
    lista.length > (d.enDos && i < 2 ? 1 : 3) ||
    lista.some((t) => ancho(t, d.enDos && i < 2 ? 32 : 29, d.enDos && i < 2 ? 700 : 500) > 176)
  )
    fallos.push('efecto ' + (i + 1));
  lista.forEach((t, j) => {
    const yy = posicion + (j - (lista.length - 1) / 2) * 30 + 9;
    a += txt(0, yy, d.enDos && i < 2 ? 32 : 29, cream, cifra(t, cream), d.enDos && i < 2 ? 700 : 500);
  });
  return group(x, y, a, 1, `class="columna" data-n="${i}"`);
}
function basica(y, arriba, fondo) {
  const p = arriba ? -1 : 1,
    alto = 48;
  const etiqueta = arriba ? 'Golpear 2' : 'Mover 2';
  return group(
    0,
    y,
    `<title>${etiqueta}</title>` +
      P(`M12 0V${alto * p}H76Q83 ${alto * p} 87 ${p * 41}L113 0Z`, fondo, '#c5a36d', 1.65) +
      P(`M16 ${4 * p}V${p * 43}H75L82 ${p * 39} 104 ${p * 4}Z`, 'none', '#f7d397', 0.9, 0.4) +
      (arriba ? mace(42, -24, 35, cream) : boot(42, 23, 35, cream)) +
      txt(75, p * 24 + 11, 36, cream, '2', 800),
    1,
    `aria-label="${etiqueta}" class="alternativa"`,
  );
}
function simboloAccion(d, x, y) {
  if (d.icono === 'ventaja') return group(x, y, P('M-22 0L0 -21L22 0M-22 20L0 -1L22 20', 'none', brass, 6));
  if (d.icono === 'escudo') return shield(x, y, 46, brass, null, 'none');
  if (d.icono === 'golpe') return mace(x, y, 55, brass);
  if (d.icono === 'ninguno') return '';
  if (d.icono === 'cambio') return swap(x, y, 93, brass, d.simbolo);
  if (d.icono === 'andar') return boot(x, y, 58, brass);
  if (d.icono === 'cura')
    return group(x, y, P('M-9 -23H9V-9H23V9H9V23H-9V9H-23V-9H-9Z', brass) + diamond(0, 0, 5, night));
  return group(
    x,
    y,
    `<circle r="22" fill="none" stroke="${brass}" stroke-width="3.5"/>` +
      P('M0 -30V-14M0 14V30M-30 0H-14M14 0H30', 'none', brass, 4) +
      diamond(0, 0, 6, brass),
  );
}
function tituloConCifras(s) {
  return texto(s).replace(
    /(\d+)/g,
    '<tspan font-family="Alegreya" font-size=".94em" font-weight="700" style="font-variant-numeric:lining-nums">$1</tspan>',
  );
}
function accionSuperior(s, fallos) {
  const titulo = s.titulo?.trim() || 'Acción superior';
  const largo = ancho(titulo, 49, 400, 'Fell');
  if (largo > 467) fallos.push('título superior');
  let h = flanks(315, 399, 266, largo / 2 + 25, brass) + fell(315, 414, 49, brass, tituloConCifras(titulo));
  const descripcion = lineas(s.texto, 532, 31);
  if (descripcion.length > 4 || descripcion.some((t) => ancho(t, 31) > 532)) fallos.push('descripción superior');
  const notas = lineas(s.nota, 478, 28.5, 700);
  const y = notas.length > 1 ? 497 : notas.length ? 513 : 524;
  descripcion.forEach(
    (t, i) => (h += txt(315, y + 9 + (i - (descripcion.length - 1) / 2) * 35, 31, cream, cifra(t, cream))),
  );
  if (notas.length > 2 || notas.some((t) => ancho(t, 28.5, 700) > 478)) fallos.push('nota superior');
  notas.forEach((t, i) => (h += txt(359, 625 - 31 * (notas.length - i - 1), 28.5, brass, texto(t), 700)));
  return h;
}
function carta(ficha, prefijo = 'editor', arte = true) {
  const d = presentar(ficha);
  if (!arte) d.arte = '';
  const id = prefijo + d.id + '-',
    f = (tipo) => 'url(#' + id + tipo + ')',
    fondo = '#0d1c27',
    textColor = '#dce7e7';
  const cambio = 656,
    sola = d.accion.trim().toLowerCase() === 'mover 2' && !d.detalle.trim(),
    fallos = [];
  let c =
    '<defs>' +
    grad(id + 'niebla', [
      [0, fondo, 0],
      [22, fondo, 0.25],
      [62, fondo, 0.89],
      [94, fondo, 1],
      [100, fondo, 1],
    ]) +
    grad(id + 'liso', [
      [0, '#142c37'],
      [56, fondo],
      [100, '#112833'],
    ]) +
    grad(
      id + 'seda',
      d.tonos.map((v, i) => [[0, 28, 70, 100][i], v]),
      true,
    ) +
    grad(
      id + 'borde',
      [
        [0, '#c5924e'],
        [44, '#fff0b6'],
        [72, '#f9d890'],
        [100, '#b7803b'],
      ],
      true,
    ) +
    grad(id + 'oro', [
      [0, '#ffdc9b'],
      [36, '#fff1c3'],
      [100, '#cc9351'],
    ]) +
    '</defs>';
  c +=
    rect(0, 0, 630, 875, f('liso')) +
    `<image x="0" y="0" width="630" height="355" preserveAspectRatio="xMidYMid slice" href="${d.arte}"/>` +
    rect(0, 202, 630, 167, f('niebla')) +
    rect(0, 369, 630, cambio - 369, fondo);
  c += banner(77, 104, 154, d.ini, f('seda'), '#fbd593', d.simbolo);
  c += P('M25 14H12V863H618V14H130', 'none', '#dab674', 1.6, 0.64);
  let fsTitle = 66;
  while (ancho(d.nombre, fsTitle, 400, 'Fell') > 558 && fsTitle > 51) fsTitle--;
  if (ancho(d.nombre, fsTitle, 400, 'Fell') > 560) fallos.push('nombre');
  c += fell(315, 333, fsTitle, cream, texto(d.nombre), 'middle', shade('#08151f', 3.1));
  if (!d.esConjuro) {
    c += accionSuperior(d.superior, fallos);
  } else {
    const cabecera = (d.tipo + (d.resumen ? '  ·  ' + d.resumen : '')).toUpperCase().replace(/\s+/g, ' ');
    const espacio = ancho(cabecera, 25.5, 800) + 2.4 * cabecera.length;
    if (espacio > 492) fallos.push('alcance');
    c +=
      flanks(315, 367, 270, espacio / 2 + 20, '#d5b87d') +
      txt(315, 376, 25.5, brass, texto(cabecera), 800, 'middle', 2.4);
    [120, 315, 510].forEach((x, i) => (c += columna(x, 401, i, d, id, fallos)));
    if (d.enDos) {
      c += P('M43 556V564H393V556', 'none', brass, 1.7, 0.8) + diamond(218, 564, 4, brass);
      if (ancho(d.comun, 28.5) > 367) fallos.push('condición común');
      c += txt(218, 597, 28.5, textColor, texto(d.comun), 500) + line(414, 516, 414, 600, brass, 1.25, 0.5);
    } else if (d.comun) {
      const extra = lineas(d.comun, 473, 28.5, 500);
      if (extra.length > 1 || extra.some((s) => ancho(s, 28.5) > 473)) fallos.push('condición común');
      extra.forEach(
        (s, j) => (c += txt(360, 623 + (j - (extra.length - 1) / 2) * 31, 28.5, textColor, texto(s), 500)),
      );
    }
  }
  const golpePlano =
    !d.esConjuro &&
    d.superior.titulo?.trim().toLowerCase() === 'golpear 2' &&
    !d.superior.texto?.trim() &&
    !d.superior.nota?.trim();
  c += (golpePlano ? '' : basica(cambio, true, f('seda'))) + (sola ? '' : basica(cambio, false, f('seda')));
  c +=
    line(13, cambio, 285, cambio, '#deb676', 2.4) +
    line(345, cambio, 617, cambio, '#deb676', 2.4) +
    diamond(285, cambio, 3.5, '#deb676') +
    diamond(345, cambio, 3.5, '#deb676') +
    group(298, cambio - 17, campana, 0.34);
  const tituloAcc = d.accion,
    detalleAcc = lineas(d.detalle, 548, 31, 500),
    tipoLetra = sola ? 56 : 45;
  const distancia = d.icono === 'ninguno' ? 0 : d.icono === 'cambio' ? 64 : 42,
    anchoAcc = ancho(tituloAcc, tipoLetra, 400, 'Fell');
  if (anchoAcc + distancia * 2 > 495) fallos.push('acción inferior');
  if (detalleAcc.length > 3 || detalleAcc.some((s) => ancho(s, 31) > 548)) fallos.push('detalle inferior');
  const yTit = sola ? 777 : detalleAcc.length >= 3 ? 721 : detalleAcc.length === 2 ? 735 : 753;
  const izq = 315 - (anchoAcc + distancia * 2) / 2 + distancia * 0.34;
  c +=
    simboloAccion(d, izq + distancia * 0.68, yTit - 15) +
    fell(izq + distancia * 1.74, yTit, tipoLetra, cream, tituloConCifras(tituloAcc), 'start');
  detalleAcc.forEach(
    (s, j) =>
      (c += txt(315, yTit + (detalleAcc.length === 1 ? 48 : 42) + j * 35, 31, textColor, cifra(s, cream), 500)),
  );
  const desc = texto(d.nombre + ' · ' + d.hero + ' · Iniciativa ' + d.ini);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" class="carta" viewBox="0 0 630 875" role="img" aria-label="${desc}"><title>${desc}</title>${c}</svg>`,
    fallos,
  };
}
function guiaDeLectura(ficha) {
  if (ficha.superior.tipo !== 'conjuro') return null;
  const d = presentar(ficha),
    guia = ficha.superior.niveles.map((n) => [n.verso, n.lectura]);
  const renglones = (oracion, w, s, peso, fuente) => {
    const r = [];
    let f = '';
    for (const p of oracion.split(/\s+/)) {
      const test = (f ? f + ' ' : '') + p;
      if (ancho(test, s, peso, fuente) > w) {
        r.push(f);
        f = p;
      } else f = test;
    }
    if (f) r.push(f);
    if (r.length === 2) {
      const palabras = oracion.split(/\s+/);
      let mejor = r,
        costo = Infinity;
      for (let i = 1; i < palabras.length; i++) {
        const a = palabras.slice(0, i).join(' '),
          b = palabras.slice(i).join(' ');
        const u = ancho(a, s, peso, fuente),
          v = ancho(b, s, peso, fuente);
        if (Math.max(u, v) > w) continue;
        const coste = Math.abs(u - v) - (/[;,!]$/.test(a) ? 100 : 0);
        if (coste < costo) {
          mejor = [a, b];
          costo = coste;
        }
      }
      return mejor;
    }
    return r;
  };
  const tinta = '#192831',
    vino = '#762333',
    laton = '#9c7136';
  let x =
    rect(0, 0, 630, 875, '#fbf3e3') + P('M1 1H629V874H1Z', 'none', '#ab9b7b', 2) + rect(0, 0, 630, 9, d.tonos[1]);
  x +=
    mark(66, 65, 54, d.tonos[2], d.simbolo) +
    fell(122, 80, 42, tinta, texto(d.nombre), 'start') +
    line(28, 115, 602, 115, laton, 1.6);
  const filas = guia.map(([a, b]) => {
    const texto = renglones(a, 513, 33, 400, 'Fell'),
      fono = renglones(b, 513, 28.8, 500, 'Alegreya');
    return { texto, fono, alto: texto.length * 35 + fono.length * 31 + 8 };
  });
  const espacios = (728 - filas.reduce((a, b) => a + b.alto, 0)) / 3;
  if (
    espacios < 16 ||
    ancho(d.nombre, 42, 400, 'Fell') > 475 ||
    filas.some(
      (f) => f.texto.some((t) => ancho(t, 33, 400, 'Fell') > 513) || f.fono.some((t) => ancho(t, 28.8) > 513),
    )
  )
    return null;
  let y = 119;
  filas.forEach(({ texto: latinas, fono, alto }, i) => {
    const superior = y + espacios / 2;
    for (let k = 0; k <= i; k++) x += diamond(49 + (k - i / 2) * 16, superior + 16, 5.6, vino);
    const runas = (s) =>
      s.replace(/\b(Ignar|Múrem|Néxum|Ságor|Lúpar|Kórvex|Klángor|Térrum|Undal)\b/g, (m) => span(m, vino));
    latinas.forEach((t, j) => (x += fell(88, superior + 25 + j * 35, 33, tinta, runas(texto(t)), 'start')));
    fono.forEach(
      (t, j) =>
        (x += txt(88, superior + latinas.length * 35 + 29 + j * 31, 28.8, '#605242', texto(t), 500, 'start')),
    );
    y += alto + espacios;
    if (i < 2) x += line(88, y, 600, y, laton, 1, 0.65);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="carta" viewBox="0 0 630 875">${x}</svg>`;
}
