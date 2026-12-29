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
// Atraer: la figura del enemigo avanza hacia ti.
const atrae = (x, y, w, color, crest) =>
  group(
    x,
    y,
    P('M-59 -34L-30 -17V17L-59 34L-88 17V-17ZM59 -34L88 -17V17L59 34L30 17V-17Z', 'none', color, 3.4) +
      mark(-59, 0, 33, color, crest) +
      P('M59 -19L72 0 59 19 46 0Z', color) +
      P('M27 -6H-6V-17L-26 0L-6 17V6H27Z', color),
    w / 180,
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
// Recoger: una flecha que saca la moneda del suelo.
const botin = (x, y, w, c) =>
  group(
    x,
    y,
    `<path fill-rule="evenodd" d="M-23 9A23 9.500 0 0 1 -9 .6V6.200A14 4.600 0 1 0 9 6.200V.6A23 9.500 0 1 1 -23 9Z" fill="${c}"/>` +
      P('M-23 13.500A23 9.500 0 0 0 23 13.500V16A23 9.500 0 0 1 -23 16Z', c) +
      P('M0 -26L15 -10H6V9.500H-6V-10H-15Z', c),
    w / 50,
  );
// Golpear cuerpo a cuerpo: una espada y su tajo.
const espada = (x, y, w, c) =>
  group(
    x,
    y,
    '<g transform="rotate(45)">' +
      P('M0 -31L5.500 -23V7H-5.500V-23ZM-13 8.500H13V13H-13ZM-2.800 14.500H2.800V22H-2.800ZM0 22.500L4.500 27 0 31.500 -4.500 27Z', c) +
      '</g>' +
      P('M-25 5C-25 -13 -13 -25 5 -25C-7 -20 -20 -7 -25 5ZM25 -3C24 13 13 24 -3 25C8 20 20 8 25 -3Z', c),
    w / 54,
  );
// Golpear a distancia: un arco con la flecha puesta.
// Represalia: un puño cerrado.
const puno = (x, y, w, c) =>
  group(
    x,
    y,
    [
      [-20, -20, 19],
      [-10.2, -25, 24],
      [-0.4, -24.5, 23.5],
      [9.4, -20, 19],
    ]
      .map(([px, py, h]) => `<rect x="${px}" y="${py}" width="8.4" height="${h}" rx="3.2" fill="${c}"/>`)
      .join('') +
      `<rect x="-20" y="1" width="28" height="9.400" rx="4.700" fill="${c}"/>` +
      P('M10 1H17.800V10Q17.800 16 13 20V29H-11V20L-18 12.800H4Q12 12.500 10 1Z', c),
    w / 58,
  );
const arco = (x, y, w, c) =>
  group(
    x,
    y,
    '<g transform="rotate(45)">' +
      P('M-27 4C-22 -9 -12 -15 0 -15S22 -9 27 4', 'none', c, 4.6) +
      P('M-27 4L0 17L27 4', 'none', c, 1.8) +
      P('M-2 -18H2V22H-2ZM0 -33L8 -17H-8ZM-7 19L0 14L7 19V28L0 23L-7 28Z', c) +
      '</g>',
    w / 54,
  );
// La carta se olvida: una carta tachada.
const perdida = (x, y, w, cuando) =>
  group(
    x,
    y,
    `<title>La carta se olvida ${cuando}</title>` +
      '<g transform="rotate(-7)"><rect x="-19" y="-25" width="31" height="44" rx="4" fill="#fff3dc" stroke="#0d1c27" stroke-width="2"/>' +
      '<rect x="-14.500" y="-20.500" width="22" height="35" rx="2" fill="none" stroke="#a98a5c" stroke-width="1.6"/></g>' +
      P('M-6 -4L20 24M20 -4L-6 24', 'none', '#0d1c27', 13) +
      P('M-6 -4L20 24M20 -4L-6 24', 'none', '#e2473a', 7.5),
    w / 50,
    'class="olvida"',
  );
// Experiencia: una estrella de ocho puntas con la cantidad. Sin cantidad, solo el contorno.
const estrella = (x, y, w, n, vacia = false) => {
  const p = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8,
      r = i % 2 ? 37 : 50;
    return (i ? 'L' : 'M') + (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1);
  }).join('') + 'Z';
  return group(
    x,
    y,
    P(p, vacia ? '#0d1c27' : cream, vacia ? brass : '#0d1c27', vacia ? 5 : 4) +
      (vacia ? '' : txt(0, n > 9 ? 17 : 21, n > 9 ? 50 : 62, '#0c1923', n, 800)),
    w / 100,
  );
};
// Persistente: la carta se queda en la mesa.
const persistente = (x, y, w) =>
  group(
    x,
    y,
    '<title>Persistente</title><rect x="-17" y="-24" width="34" height="48" rx="4" fill="#fff3dc" stroke="#0d1c27" stroke-width="2"/>' +
      P('M0 0C-4 -7 -12 -7 -12 0S-4 7 0 0S12 -7 12 0S4 7 0 0Z', 'none', '#0d1c27', 4),
    w / 50,
  );
// Dura esta ronda: la carta y una vuelta.
const vuelta = (x, y, w) =>
  group(
    x,
    y,
    '<rect x="-17" y="-24" width="34" height="48" rx="4" fill="#fff3dc" stroke="#0d1c27" stroke-width="2"/>' +
      P('M7.500 -5.500A9.300 9.300 0 1 0 9 3', 'none', '#0d1c27', 4) +
      P('M12.500 -12V0.500H0.500Z', '#0d1c27'),
    w / 50,
  );
// Casillas de un ataque: tú al centro, en rojo las afectadas y en hueco las vecinas que no lo están.
// Cada casilla se guarda como «columna,fila» desde la tuya, con hexágonos de punta hacia arriba.
const vecinas = ['0,-1', '1,-1', '1,0', '0,1', '-1,1', '-1,0'];
const centro = (clave, r) => {
  const [q, f] = clave.split(',').map(Number);
  return [Math.sqrt(3) * r * (q + f / 2), 1.5 * r * f];
};
const hexagono = (x, y, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return (i ? 'L' : 'M') + (x + r * Math.sin(a)).toFixed(2) + ' ' + (y - r * Math.cos(a)).toFixed(2);
  }).join('') + 'Z';
function medidaArea(area, r) {
  const c = [...vecinas, ...area].map((k) => centro(k, r)),
    lado = (Math.sqrt(3) / 2) * r;
  const x0 = Math.min(...c.map((p) => p[0])) - lado,
    x1 = Math.max(...c.map((p) => p[0])) + lado,
    y0 = Math.min(...c.map((p) => p[1])) - r,
    y1 = Math.max(...c.map((p) => p[1])) + r;
  return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
function casillas(x, y, r, area) {
  const m = medidaArea(area, r),
    k = r * 0.3;
  let a = '';
  for (const c of vecinas)
    if (!area.includes(c)) a += P(hexagono(...centro(c, r), r * 0.9), 'none', brass, r * 0.075, 0.5);
  for (const c of area) {
    const [px, py] = centro(c, r);
    a +=
      P(hexagono(px, py, r * 0.9), '#a3281c', '#f0b99a', r * 0.075) +
      P(`M${px - k} ${py - k}L${px + k} ${py + k}M${px + k} ${py - k}L${px - k} ${py + k}`, 'none', cream, r * 0.16);
  }
  a += P(hexagono(0, 0, r * 0.9), brass, brass, r * 0.075) + (r > 11 ? mark(0, 0, r * 1.05, night, emblema) : diamond(0, 0, r * 0.35, night));
  const afectadas = area.length === 6 && vecinas.every((v) => area.includes(v)) ? 'las 6 casillas adyacentes' : area.length + ' casillas';
  return group(x - m.cx, y - m.cy, `<title>Área: ${afectadas}</title>` + a, 1, 'class="area"');
}
// Separa dos efectos de la misma mitad.
const divisor = (x, y) =>
  `<path class="divisor" d="M${x - 63} ${y}h126.500" fill="none" stroke="${brass}" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 10.500"/>`;
const HUECO = 20;
// Una barra «|» en el texto separa dos efectos. Cada parte se reparte en renglones por su cuenta.
function bloque(cadena, w, s, paso, peso = 500) {
  const partes = (cadena ?? '').split('|').map((t) => lineas(t, w, s, peso)),
    filas = partes.flatMap((p, i) => [...(i ? [null] : []), ...p]),
    alto = filas.reduce((a, t) => a + (t === null ? HUECO : paso), 0);
  return { filas, alto, textos: filas.filter((t) => t !== null) };
}
// `y` es el borde de arriba del bloque.
function pintaBloque(b, x, y, s, paso, fill, c) {
  return b.filas
    .map((t) => {
      const alto = t === null ? HUECO : paso,
        el = t === null ? divisor(x, y + HUECO / 2) : renglon(x, y + paso / 2 + s * 0.32, s, fill, t, c);
      y += alto;
      return el;
    })
    .join('');
}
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
// En los textos, «Golpear 2», «Mover 2» y «Recoger 1» se escriben con palabras y se dibujan con su icono.
// Golpear es cuerpo a cuerpo, salvo que el mismo texto lleve un Alcance. El arco ya significa alcance: su cifra vale para el daño y el alcance, y «Alcance» solo se escribe si es otro número.
const glifos = {
  '\uE001': [espada, 'Golpear cuerpo a cuerpo'],
  '\uE002': [arco, 'Golpear a distancia'],
  '\uE003': [(x, y, w, c) => boot(x, y, w * 0.92, c), 'Mover'],
  '\uE004': [botin, ''],
  '\uE007': [(x, y, w) => vuelta(x, y, w * 1.05), 'Esta ronda', 0.98],
  '\uE008': [puno, 'Represalia', 1.05],
  '\uE006': [(x, y, w, c) => shield(x, y, w * 0.92, c, null, 'none'), 'de escudo', 1.1],
  '\uE005': [(x, y, w) => casillas(x + w * 0.1, y, w * 0.25, vecinas), '', 1.7],
};
// La experiencia escrita «experiencia 1» lleva la cifra dentro de la estrella.
for (let n = 0; n < 10; n++)
  glifos[String.fromCharCode(0xe010 + n)] = [(x, y, w) => estrella(x, y, w * 1.12, n), 'Experiencia ' + n, 1.3];
// En un título, «Mover 3» ya lleva la bota delante.
const simbolos = (t, titulo) =>
  (titulo ? t : t.replace(/\bMover (?=\d)/g, '\uE003'))
    .replace(/\bGolpear (?=\+?\d)/g, /\bAlcance \d/.test(t) ? '\uE002' : '\uE001')
    .replace(/(\uE002(\d+)),? Alcance \2(?!\d)/g, '$1')
    .replace(/(\uE002\+?\d+),? Alcance (?=\d)/g, '$1\u2003Alcance ')
    .replace(/\bRecoger (?=\d)/g, '\uE004Recoger ')
    .replace(/\ben área\b/gi, '\uE005')
    .replace(/(^|\n|\+ )\s*Esta ronda, (\p{L})/gu, (_, antes, l) => antes + '\uE007 ' + l.toUpperCase())
    .replace(/\brepresalia (?=\d)/gi, '\uE008')
    .replace(/\bIgnora (\d+) de escudo/g, 'Ignora $1 \uE006')
    .replace(/\bexperiencia (\d)(?!\d)/gi, (_, n) => String.fromCharCode(0xe010 + Number(n)));
const hueco = 1.22;
const anchoTexto = (t, s, peso = 500, fuente = 'Alegreya') =>
  t.split(/([\uE001-\uE01F]|\+?\d+)/).reduce((a, v) => {
    if (!v) return a;
    if (glifos[v]) return a + s * (glifos[v][2] ?? hueco);
    const num = /\d/.test(v);
    return a + (num && fuente === 'Fell' ? ancho(v, s * 0.94, 700) : ancho(v, s, num ? Math.max(peso, 800) : peso, fuente));
  }, 0);
// Reparte las palabras para que el último renglón no quede con una sola.
function lineas(cadena, anchoMax, s, peso = 500) {
  const filas = partir(cadena, anchoMax, s, peso);
  let mejor = filas;
  for (let w = anchoMax - 8; filas.length > 1 && w > anchoMax * 0.55; w -= 8) {
    const otra = partir(cadena, w, s, peso);
    if (otra.length > filas.length || otra.some((t) => anchoTexto(t, s, peso) > w)) break;
    mejor = otra;
  }
  return mejor;
}
function partir(cadena, anchoMax, s, peso) {
  if (!cadena?.trim()) return [];
  return simbolos(cadena)
    .trim()
    .split('\n')
    .flatMap((frase) => {
      const palabras = frase.trim().split(/[ \t]+/);
      const filas = [];
      let renglon = '';
      for (const p of palabras) {
        const test = renglon ? renglon + ' ' + p : p;
        if (renglon && anchoTexto(test, s, peso) > anchoMax) {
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
const ascua = '#ffab6e';
// La Furia va en su propio color para reconocerla en cualquier carta.
const cifra = (s, c) =>
  texto(s)
    .replace(/(?<!\p{L})([+]?\d+)/gu, (m) => span(m, c, 800))
    .replace(/furia/gi, (m) => span(m, ascua));
// Un renglón centrado, o desde `x` si `ancla` es start. Cada icono ocupa su sitio entre las palabras.
function renglon(x, y, s, fill, t, c, peso = 500, fuente = 'Alegreya', ancla = 'middle', tono = brass) {
  const pinta = (u) => (fuente === 'Fell' ? tituloConCifras(u) : cifra(u, c)),
    clase = fuente === 'Fell' ? 'class="fell" ' : '';
  if (!/[\uE001-\uE01F]/.test(t)) return txt(x, y, s, fill, pinta(t), peso, ancla, 0, clase);
  let px = ancla === 'middle' ? x - anchoTexto(t, s, peso, fuente) / 2 : x,
    a = '';
  for (const v of t.split(/([\uE001-\uE01F])/)) {
    if (!v) continue;
    if (glifos[v]) {
      const [dibuja, nombre, sitio = hueco] = glifos[v];
      a += `<g>${nombre ? `<title>${nombre}</title>` : ''}${dibuja(px + (s * (sitio - 0.12)) / 2, y - s * 0.33, s * 1.12, tono)}</g>`;
      px += s * sitio;
    } else {
      a += txt(px, y, s, fill, pinta(v), peso, 'start', 0, clase + 'xml:space="preserve"');
      px += anchoTexto(v, s, peso, fuente);
    }
  }
  return a;
}
// Atacar y mover con un conjuro usan el mismo dibujo que en las acciones, con la cifra al lado:
// espada de cerca, arco si tiene alcance y bota para mover.
const conCifra = (dibujo, x, y, w, tono, num) =>
  group(
    x,
    y,
    dibujo(num > 9 ? -34 : -28, 0, 74, tono) + txt(num > 9 ? 36 : 34, num > 9 ? 22 : 26, num > 9 ? 66 : 80, tono, num, 800),
    w / 100,
    'class="cifra"',
  );
// Curar usa una cruz con la cifra encima, como el escudo.
const cruz = (x, y, w, relleno, borde, num, c) =>
  group(
    x,
    y,
    P('M-25 -52H25V-25H52V25H25V52H-25V25H-52V-25H-25Z', relleno, borde, 3) +
      P('M-20 -47H20V-20H47V20H20V47H-20V20H-47V-20H-20Z', 'none', '#57391c', 1.8, 0.6) +
      txt(0, num > 9 ? 17 : 23, num > 9 ? 52 : 71, c, num, 800),
    w / 100,
  );
const fichaElemento = (x, y, r, clave) => {
  const e = elementos[clave];
  return group(
    x,
    y,
    `<title>Deja ${e.nombre}</title><circle r="${r}" fill="${e.color}" stroke="${brass}" stroke-width="2.2"/>` +
      group(
        -r * 0.7,
        -r * 0.7,
        `<path d="${recursos.trazos[clave]}" fill="none" stroke="${cream}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
        (r * 1.4) / 24,
      ),
    1,
    `class="elemento" data-elemento="${clave}"`,
  );
};
const sello = (x, y, r, opacidad = 1) =>
  group(
    x,
    y,
    `<circle r="${r}" fill="#a3281c" stroke="${brass}" stroke-width="2.2"/>` +
      group(
        0,
        0,
        P('M0 -17L4 -7L12 -12L9 -3L18 0L9 4L12 13L4 8L0 17L-4 8L-12 13L-9 4L-18 0L-9 -3L-12 -12L-4 -7Z', cream) +
          diamond(0, 0, 4.4, '#a3281c'),
        r / 25,
      ),
    1,
    `opacity="${opacidad}"`,
  );
// Lo que se gana y lo que cuesta usar una mitad, en su esquina: la estrella de experiencia y la carta tachada.
function esquina(s, y) {
  const e = s.experiencia,
    escrita = /experiencia \d/i.test((s.comun || '') + (s.texto || ''));
  if (e?.tipo === 'usos') return { izq: 630, svg: '' };
  const puntos = e?.tipo && !(e.tipo === 'enemigo' && escrita) ? (e.valores[0] ?? 0) : null;
  // Si la carta se queda en la mesa y al final se olvida, los dos dibujos van en ese orden.
  const queda = s.persistente ? (s.olvida ? 76 : 56) : 0;
  let svg = s.olvida ? perdida(584, y, 50, 'al usar esta acción') : '',
    x = s.olvida ? 528 : 584;
  if (queda) {
    svg += persistente(s.olvida ? 512 : 584, y, 46) + (s.olvida ? P(`M541 ${y - 7}l8 7 -8 7Z`, brass) : '');
    x = s.olvida ? 456 : 528;
  }
  if (puntos !== null)
    svg += `<g class="experiencia" data-tipo="${e.tipo}"><title>Experiencia: ${puntos} ${e.tipo === 'enemigo' ? 'por cada enemigo elegido' : 'al usar esta acción'}</title>${estrella(x, y, 50, puntos)}</g>`;
  else x += 56;
  return { izq: x - 32, svg };
}
// Una persistente se lee de izquierda a derecha: se queda en la mesa, un hueco por uso y, al final, se olvida.
const FILA = 54;
function filaUsos(s, y) {
  const n = s.olvida ? 5 : 4,
    x = (i) => 315 + (i - (n - 1) / 2) * 84,
    v = s.experiencia.valores;
  const deja = (s.experiencia.elementos ?? []).map((k, i) => (k ? `; el uso ${i + 1} deja ${elementos[k].nombre}` : '')).join('');
  let a = `<title>Experiencia en cada uso: ${v.map((p) => p ?? 0).join(', ')}${deja}</title>` + persistente(x(0), y, 46);
  for (let i = 1; i < n; i++) a += P(`M${x(i) - 47} ${y - 7}l8 7 -8 7Z`, brass);
  // Un uso sin puntos que deja un elemento muestra solo su ficha.
  v.forEach((p, i) => {
    const k = s.experiencia.elementos?.[i];
    if (p || !k) a += estrella(x(i + 1), y, 50, p, !p);
    if (k) a += p ? fichaElemento(x(i + 1) + 21, y + 15, 12, k) : fichaElemento(x(i + 1), y, 23, k);
  });
  if (s.olvida) a += perdida(x(4), y, 46, 'al completar los usos');
  return group(0, 0, a, 1, 'class="experiencia" data-tipo="usos"');
}
// `tope` es la línea base del nombre. `cambio` separa las dos mitades: es su sitio normal, y se corre si una necesita más.
const tope = 262,
  cambio = 644,
  inicioSup = tope + 14,
  finInf = 863;
function columna(x, y, i, d, id, fallos) {
  const borde = 'url(#' + id + 'borde)',
    oro = 'url(#' + id + 'oro)';
  let a = P('M-88 110V52Q-88 17 -23 3L-5 0H5L23 3Q88 17 88 52V110', 'none', brass, 1.55, 0.56);
  a += P('M-82 87V54Q-82 22 -26 10L-5 6H5L26 10Q82 22 82 54V87', 'none', brass, 1, 0.35);
  a += rect(-9 - i * 9, -5, 18 + i * 18, 18, '#0d1c27');
  for (let j = 0; j < i + 1; j++) a += diamond((j - i / 2) * 17, 3, 5.9, '#ffda97');
  // El emblema cede sitio a la ficha para que ambos queden centrados bajo el arco.
  const elemento = d.elementos[i],
    ex = elemento ? -21 : 0;
  a +=
    d.tipo === 'Escudo'
      ? shield(ex, 64, 65, borde, d.valores[i], oro, '#0c1923')
      : d.tipo === 'Curar'
        ? cruz(ex, 64, 62, oro, borde, d.valores[i], '#0c1923')
        : conCifra(d.tipo === 'Mover' ? boot : d.lejos ? arco : espada, elemento ? -24 : 0, 64, elemento ? 66 : 78, oro, d.valores[i]);
  if (elemento) a += fichaElemento(44, 64, 22, elemento);
  const lista = lineas(d.efectos[i]?.replaceAll('|', '\n'), 184, 29, 500);
  // Los efectos empiezan a la misma altura bajo los tres arcos.
  const posicion = d.enDos && i < 2 ? 132 : (d.apretado ? 122 : 128) + (Math.max(1, lista.length) - 1) * 15.5;
  if (
    lista.length > (d.enDos && i < 2 ? 1 : d.comun ? 4 : 5) ||
    lista.some((t) => anchoTexto(t, d.enDos && i < 2 ? 32 : 29, d.enDos && i < 2 ? 700 : 500) > 186)
  )
    fallos.push('efecto ' + (i + 1));
  lista.forEach((t, j) => {
    const yy = posicion + (j - (lista.length - 1) / 2) * 31 + 9;
    a += renglon(0, yy, d.enDos && i < 2 ? 32 : 29, cream, t, cream, d.enDos && i < 2 ? 700 : 500);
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
      (arriba ? espada(42, -24, 34, cream) : boot(42, 23, 35, cream)) +
      txt(75, p * 24 + 11, 36, cream, '2', 800),
    1,
    `aria-label="${etiqueta}" class="alternativa"`,
  );
}
function simboloAccion(d, x, y) {
  if (d.icono === 'ventaja') return group(x, y, P('M-22 0L0 -21L22 0M-22 20L0 -1L22 20', 'none', brass, 6));
  if (d.icono === 'escudo') return shield(x, y, 46, brass, null, 'none');
  if (d.icono === 'golpe') return espada(x, y, 52, brass);
  if (d.icono === 'distancia') return arco(x, y, 52, brass);
  if (d.icono === 'ninguno') return '';
  if (d.icono === 'cambio') return swap(x, y, 93, brass, d.simbolo);
  if (d.icono === 'atraer') return atrae(x, y, 93, brass, d.simbolo);
  if (d.icono === 'andar') return boot(x, y, 58, brass);
  if (d.icono === 'recoger') return botin(x, y, 54, brass);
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
// Cada mitad se mide primero y se dibuja después, entre las alturas `a` y `b` que le toquen.
const suave = '#dce7e7';
function mitadAccion(s, arriba, d, fallos) {
  const cual = arriba ? 'superior' : 'inferior',
    usos = s.experiencia?.tipo === 'usos',
    area = s.area ?? [],
    // La fila de usos ya dice que la carta es persistente.
    // Sin título, la mitad empieza con su texto.
    sinTitulo = (usos && /^persistente$/i.test(s.titulo?.trim() ?? '')) || (!s.titulo?.trim() && !!s.texto?.trim()),
    titulo = simbolos(s.titulo?.trim() || 'Acción ' + cual, true),
    sola = !arriba && titulo.toLowerCase() === 'mover 2' && !s.texto?.trim(),
    cuerpo = arriba ? (/[\uE001\uE002]/.test(titulo) ? 56 : 49) : sola ? 56 : 45,
    icono = arriba || s.icono === 'ninguno' ? 0 : ['cambio', 'atraer'].includes(s.icono) ? 64 : 42,
    largo = anchoTexto(titulo, cuerpo, 400, 'Fell') + icono * 2;
  if (!sinTitulo && largo > (arriba ? 467 : 495)) fallos.push('acción ' + cual);
  const r = arriba ? 27 : 20,
    m = area.length ? medidaArea(area, r) : null,
    w = (m ? 500 - m.w : arriba ? 532 : 548) - (!arriba && s.olvida && !usos ? 48 : 0),
    grande = arriba && !sinTitulo && bloque(s.texto, w, 34, 39).textos.length <= 3,
    letra = grande ? 34 : 31,
    paso = grande ? 39 : 35,
    b = bloque(s.texto, w, letra, paso),
    notas = lineas(s.nota, 478, 28.5, 700),
    anchos = b.textos.map((t) => anchoTexto(t, letra));
  if (anchos.some((l) => l > w)) fallos.push('descripción ' + cual);
  if (notas.length > 2 || notas.some((t) => ancho(t, 28.5, 700) > 478)) fallos.push('nota ' + cual);
  const cabecera = sinTitulo ? (arriba ? 18 : 21) : arriba ? 92 : 60,
    contenido = Math.max(b.alto, m?.h ?? 0),
    pie = (usos ? FILA : 0) + (notas.length ? 14 + 31 * notas.length : 0),
    // El texto ancho no puede bajar hasta la esquina donde van la experiencia y la carta tachada.
    choca = !m && 315 + Math.max(0, ...anchos) / 2 > esquina(s, 0).izq - 6 ? 42 : 0;
  return {
    min: sola ? 170 : cabecera + contenido + pie + choca + 14,
    pinta(a, z) {
      let h = '';
      const libre = z - a - cabecera - contenido - pie - choca - 14;
      let y = a + cabecera + (arriba && !sinTitulo ? 0 : libre / 2);
      if (!sinTitulo) {
        if (arriba) {
          h += flanks(315, a + 57, 266, largo / 2 + 25, brass) + renglon(315, a + 57 + cuerpo * 0.31, cuerpo, brass, titulo, brass, 400, 'Fell');
        } else {
          const yt = sola ? a + 125 : y - 14,
            izq = 315 - largo / 2 + icono * 0.34;
          h +=
            simboloAccion({ icono: s.icono, simbolo: d.simbolo }, izq + icono * 0.68, yt - 15) +
            renglon(izq + icono * 1.74, yt, cuerpo, cream, titulo, cream, 400, 'Fell', 'start');
        }
      }
      if (arriba && !sinTitulo) y += libre / 2;
      const xt = m ? 315 - (m.w + 26) / 2 : 315;
      h += pintaBloque(b, b.filas.length ? xt : 315, y + (contenido - b.alto) / 2, letra, paso, arriba ? cream : suave, cream);
      if (m) h += casillas(b.filas.length ? xt + Math.max(0, ...anchos) / 2 + 26 + m.w / 2 : 315, y + contenido / 2, r, area);
      if (usos) h += filaUsos(s, z - 14 - FILA / 2 + (libre > 20 ? -6 : 4) - (notas.length ? 14 + 31 * notas.length : 0));
      notas.forEach((t, i) => (h += txt(359, z - 29 - 31 * (notas.length - i - 1), 28.5, brass, texto(t), 700)));
      return h + esquina(s, z - 36).svg;
    },
  };
}
function mitadConjuro(s, arriba, d, id, fallos) {
  const cual = arriba ? 'superior' : 'inferior',
    v = {
      tipo: s.efecto,
      valores: s.niveles.map((n) => n.valor ?? '–'),
      efectos: s.niveles.map((n) => n.texto),
      elementos: s.niveles.map((n) => n.elemento),
      comun: s.comun || '',
      enDos: !!s.soloDos,
      apretado: d.apretada,
      lejos: /\balcance \d/i.test([s.objetivo, s.comun, ...s.niveles.map((n) => n.texto)].join(' ')),
    },
    r = d.apretada ? 15 : 18,
    area = s.area ?? [],
    usos = s.experiencia?.tipo === 'usos',
    // El icono de cada nivel ya dice qué hace el conjuro: encima solo va a quién afecta.
    cabecera = (s.objetivo ?? '').trim().toUpperCase(),
    rotulo = cabecera ? 49 : 22,
    espacio = ancho(cabecera, 25.5, 800) + 2.4 * cabecera.length;
  if (espacio > (arriba ? 492 : 380)) fallos.push('alcance');
  // «Mover 2.» o «Recoger 1.» al principio es otra acción de los tres niveles, con su propia línea.
  // Mover va antes del conjuro; Recoger, después.
  const accion = v.enDos ? null : v.comun.match(/^(Recoger|Mover) (\d+)\.\s*/),
    antes = accion?.[1] === 'Mover',
    m = area.length ? medidaArea(area, r) : null,
    corta = esquina(s, 0).svg ? 420 : 484,
    w = m ? corta - m.w - 24 : corta,
    b = bloque(v.enDos ? '' : accion ? v.comun.slice(accion[0].length) : v.comun, w, 29, 31),
    raya = m && b.filas[0] === null;
  if (raya) {
    b.filas.shift();
    b.alto -= HUECO;
  }
  const largos = b.textos.map((t) => anchoTexto(t, 29)),
    mayor = Math.max(0, ...largos),
    renglones = Math.max(0, ...v.efectos.map((t) => lineas(t?.replaceAll('|', '\n'), 184, 29).length));
  if (mayor > w || (v.enDos && ancho(v.comun, 28.5) > 367)) fallos.push('condición común');
  const alRas = arriba ? (antes ? 9 : 0) : 24,
    previa = antes ? 60 : 0,
    arcos = rotulo + previa + alRas,
    finArcos = arcos + (v.enDos ? 214 : renglones ? (d.apretada ? 136 : 142) + (renglones - 1) * 31 : 118),
    despues = accion && !antes ? HUECO + 37 : 0,
    resto = Math.max(b.alto, m?.h ?? 0) + (raya ? HUECO : 0),
    alto = despues + resto,
    fila = usos ? FILA : 0;
  const rotula = (x, y) => {
    const rotulo = accion[1] + ' ' + accion[2],
      mitad = (ancho(rotulo, 40, 400, 'Fell') + 52) / 2;
    return (
      (antes ? boot : botin)(x - mitad + 21, y - 13, 42, brass) +
      fell(x - mitad + 52, y, 40, cream, tituloConCifras(rotulo), 'start')
    );
  };
  return {
    min: finArcos + alto + fila + 14,
    pinta(a, z) {
      // El espacio que sobra se reparte: un poco arriba y el resto alrededor de lo común.
      const sobra = Math.max(0, z - a - finArcos - alto - fila - 14),
        baja = Math.min(sobra * 0.25, 14),
        y0 = a + alRas + previa + baja,
        ala = arriba ? 270 : 190;
      let h = antes ? rotula(315, a + alRas + 34 + baja / 2) + divisor(315, a + alRas + 52 + baja / 2) : '';
      if (cabecera)
        h += flanks(315, y0 + 18, ala, espacio / 2 + 20, '#d5b87d') + txt(315, y0 + 27, 25.5, brass, texto(cabecera), 800, 'middle', 2.4);
      const ya = y0 + rotulo;
      [120, 315, 510].forEach((x, i) => (h += columna(x, ya, i, v, id, fallos)));
      if (v.enDos)
        h +=
          P(`M43 ${ya + 159}v8h350v-8`, 'none', brass, 1.7, 0.8) +
          diamond(218, ya + 167, 4, brass) +
          txt(218, ya + 204, 28.5, suave, texto(v.comun), 500) +
          line(414, ya + 115, 414, ya + 210, brass, 1.25, 0.5);
      let y = a + finArcos + baja + (sobra - baja) / 2;
      const total = mayor + (m ? m.w + (mayor ? 24 : 0) : 0),
        // Se centra en la carta y solo se corre si la acción básica o la esquina estorban abajo.
        bajo = arriba && y + alto > z - 50,
        x = Math.max(315, Math.min(corta < 484 ? 340 : 360, bajo ? 124 + total / 2 : 0));
      if (despues) {
        h += divisor(x, y + 5) + rotula(x, y + 47);
        y += despues;
      }
      if (raya) {
        h += divisor(x, y + HUECO / 2 - 3);
        y += HUECO;
      }
      const altoResto = resto - (raya ? HUECO : 0);
      if (m) h += casillas(x - total / 2 + m.w / 2, y + altoResto / 2, r, area);
      h += pintaBloque(b, m ? x + total / 2 - mayor / 2 : x, y + (altoResto - b.alto) / 2, 29, 31, suave, suave);
      if (usos) h += filaUsos(s, z - 14 - FILA / 2);
      return h + esquina(s, z - 36).svg;
    },
  };
}
// Fondo, ilustración, estandarte y nombre. Los comparten las cartas y la Furia.
function cabeza(d, id, f, fallos) {
  const fondo = '#0d1c27',
    corte = d.cambio ?? cambio;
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
    // La lámina del Baluarte se acerca al casco y al torso. Una imagen propia llena el ancho.
    `<image ${d.arte === recursos.arte ? 'x="-44" y="-9" width="704" height="397"' : 'x="0" y="0" width="630" height="355"'} preserveAspectRatio="xMidYMid slice" href="${d.arte}"/>` +
    rect(0, tope - 104, 630, 141, f('niebla')) +
    rect(0, tope + 36, 630, corte - tope - 36, fondo);
  c += banner(77, 104, 154, d.ini, f('seda'), '#fbd593', d.simbolo);
  c += P('M25 14H12V863H618V14H130', 'none', '#dab674', 1.6, 0.64);
  let fsTitle = 66;
  while (ancho(d.nombre, fsTitle, 400, 'Fell') > 558 && fsTitle > 51) fsTitle--;
  if (ancho(d.nombre, fsTitle, 400, 'Fell') > 560) fallos.push('nombre');
  return c + fell(315, tope, fsTitle, cream, texto(d.nombre), 'middle', shade('#08151f', 3.1));
}
const separador = (cambio) =>
  line(13, cambio, 285, cambio, '#deb676', 2.4) +
  line(345, cambio, 617, cambio, '#deb676', 2.4) +
  diamond(285, cambio, 3.5, '#deb676') +
  diamond(345, cambio, 3.5, '#deb676') +
  group(298, cambio - 17, campana, 0.34);
function carta(ficha, prefijo = 'editor', arte = true) {
  if (!ficha.superior) return cartaFuria(ficha, prefijo, arte);
  const d = presentar(ficha);
  if (!arte) d.arte = '';
  const id = prefijo + d.id + '-',
    f = (tipo) => 'url(#' + id + tipo + ')';
  let fallos, sup, inf, sobra;
  const mide = (s, arriba) => (s.tipo === 'conjuro' ? mitadConjuro(s, arriba, d, id, fallos) : mitadAccion(s, arriba, d, fallos));
  // Si no caben, se vuelven a medir con los arcos y las casillas un poco más juntos.
  for (d.apretada of [false, true]) {
    fallos = [];
    sup = mide(d.superior, true);
    inf = mide(d.inferior, false);
    sobra = finInf - inicioSup - sup.min - inf.min;
    if (sobra >= 0) break;
  }
  if (sobra < 0) fallos.push('las dos mitades');
  // El separador se queda en su sitio si las dos mitades caben. Si no, le da más espacio a la que lo necesita.
  let corte = cambio;
  if (inicioSup + sup.min > cambio) corte = inicioSup + sup.min + Math.min(8, sobra / 2);
  else if (finInf - inf.min < cambio) corte = finInf - inf.min - Math.min(8, sobra / 2);
  d.cambio = corte;
  let c = cabeza(d, id, f, fallos) + sup.pinta(inicioSup, corte);
  const s = d.superior,
    golpePlano =
      s.tipo !== 'conjuro' && s.titulo?.trim().toLowerCase() === 'golpear 2' && !s.texto?.trim() && !s.nota?.trim() && !s.area?.length,
    moverPlano = d.inferior.tipo !== 'conjuro' && d.inferior.titulo?.trim().toLowerCase() === 'mover 2' && !d.inferior.texto?.trim();
  c += (golpePlano ? '' : basica(corte, true, f('seda'))) + (moverPlano ? '' : basica(corte, false, f('seda')));
  c += separador(corte) + inf.pinta(corte, finInf);
  const desc = texto(d.nombre + ' · ' + d.hero + ' · Iniciativa ' + d.ini);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" class="carta" viewBox="0 0 630 875" role="img" aria-label="${desc}"><title>${desc}</title>${c}</svg>`,
    fallos,
  };
}
// La carta de Furia sirve de marcador: una casilla por punto y, abajo, la habilidad que los gasta.
function cartaFuria(ficha, prefijo, arte) {
  const d = {
    nombre: ficha.nombre || 'Furia',
    ini: '',
    arte: arte ? recursos.arte : '',
    simbolo: emblema,
    tonos,
  };
  const id = prefijo + 'furia-',
    f = (tipo) => 'url(#' + id + tipo + ')',
    fallos = [],
    maximo = Math.min(5, Math.max(1, ficha.maximo ?? 3)),
    gasto = ficha.gasto ?? 0;
  let c = cabeza(d, id, f, fallos) + sello(77, 95, 29);
  const rotulo = 'MÁXIMO ' + maximo,
    medio = (ancho(rotulo, 25.5, 800) + 2.4 * rotulo.length) / 2;
  c += flanks(315, tope + 34, 270, medio + 20, '#d5b87d') + txt(315, tope + 43, 25.5, brass, rotulo, 800, 'middle', 2.4);
  const paso = Math.min(150, 540 / maximo),
    r = Math.min(56, paso / 2 - 8),
    fila = tope + 136;
  for (let i = 0; i < maximo; i++) {
    const x = 315 + (i - (maximo - 1) / 2) * paso;
    c +=
      `<circle cx="${x}" cy="${fila}" r="${r}" fill="#0a151e" stroke="${brass}" stroke-width="2.4"/>` +
      `<circle cx="${x}" cy="${fila}" r="${r - 6}" fill="none" stroke="${brass}" stroke-width="1" opacity=".45"/>` +
      sello(x, fila, r * 0.56, 0.38);
  }
  // El rasgo es del héroe, no de la Furia: va aparte, bajo la línea de puntos.
  const regla = bloque([ficha.regla, ficha.rasgo].filter(Boolean).join('|'), 540, 29, 31);
  if (regla.alto > 146 || regla.textos.some((t) => anchoTexto(t, 29) > 540)) fallos.push('regla');
  c += pintaBloque(regla, 315, tope + 279 - regla.alto / 2, 29, 31, '#dce7e7', cream);
  c += separador(cambio);
  const titulo = ficha.habilidad || 'Habilidad',
    costo = 'GASTA ' + gasto,
    largo = ancho(titulo, 45, 400, 'Fell');
  if (largo > 330) fallos.push('habilidad');
  c +=
    conCifra(espada, 80, cambio + 60, 78, f('oro'), ficha.valor ?? '–') +
    (ficha.elemento ? fichaElemento(554, cambio + 60, 26, ficha.elemento) : '') +
    txt(315, cambio + 50, 23, ascua, costo, 800, 'middle', 2.2) +
    fell(315, cambio + 93, 45, cream, tituloConCifras(titulo));
  const texto2 = lineas(ficha.texto, 410, 27);
  if (texto2.length > 4 || texto2.some((t) => ancho(t, 27) > 410)) fallos.push('descripción');
  // La habilidad de la Furia siempre golpea alrededor.
  c += casillas(94, cambio + 158, 19, vecinas);
  texto2.forEach((t, j) => (c += txt(376, cambio + 135 + j * 30 + (texto2.length > 3 ? -10 : 8), 27, '#dce7e7', cifra(t, cream))));
  const desc = texto(d.nombre + ' · Baluarte');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" class="carta" viewBox="0 0 630 875" role="img" aria-label="${desc}"><title>${desc}</title>${c}</svg>`,
    fallos,
  };
}
// Cada conjuro tiene su propia guía. Si la carta lleva dos, la guía dice de qué mitad es.
function guiaDeLectura(ficha, cual) {
  const mitades = mitadesConjuro(ficha);
  if (!mitades.includes(cual)) return null;
  const conjuro = ficha[cual],
    rotulo = mitades.length > 1 ? 'Mitad ' + cual : '',
    sitio = 475 - (rotulo ? ancho(rotulo, 25, 700) + 16 : 0);
  let cuerpo = 42;
  while (ancho(ficha.nombre, cuerpo, 400, 'Fell') > sitio && cuerpo > 30) cuerpo--;
  const d = presentar(ficha),
    guia = conjuro.niveles.map((n) => [n.verso, n.lectura]);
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
    fell(122, 80, cuerpo, tinta, texto(d.nombre), 'start') +
    (rotulo ? txt(602, 78, 25, vino, rotulo, 700, 'end') : '') +
    line(28, 115, 602, 115, laton, 1.6);
  const filas = guia.map(([a, b]) => {
    const texto = renglones(a, 513, 33, 400, 'Fell'),
      fono = renglones(b, 513, 28.8, 500, 'Alegreya');
    return { texto, fono, alto: texto.length * 35 + fono.length * 31 + 8 };
  });
  const espacios = (728 - filas.reduce((a, b) => a + b.alto, 0)) / 3;
  if (
    espacios < 16 ||
    ancho(d.nombre, cuerpo, 400, 'Fell') > sitio ||
    filas.some(
      (f) => f.texto.some((t) => ancho(t, 33, 400, 'Fell') > 513) || f.fono.some((t) => ancho(t, 28.8) > 513),
    )
  )
    return null;
  let y = 119;
  filas.forEach(({ texto: latinas, fono, alto }, i) => {
    const superior = y + espacios / 2;
    for (let k = 0; k <= i; k++) x += diamond(49 + (k - i / 2) * 16, superior + 16, 5.6, vino);
    // Múrem es el nombre anterior de Múrox. Se conserva para los mazos ya guardados.
    const runas = (s) =>
      s.replace(
        /(?<!\p{L})(Ignar|Undal|Térrum|Áurex|Lúmor|Úmbrak|Ságor|Múrox|Múrem|Klángor|Néxum|Kórvex|Lúpar)(?!\p{L})/gu,
        (m) => span(m, vino),
      );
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
