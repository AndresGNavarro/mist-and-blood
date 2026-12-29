/** El acabado se aplica al color de pantalla después de OutputPass. Cada escena
 * compila solo su paleta y usa la misma profundidad que el contorno de tinta. */
const bosque = /* glsl */ `
  // El sol se queda al norte, detrás del arco. La profundidad tapa el disco tras el follaje.
  float radio = length(dir - uClaro);
  float distancia = smoothstep(8., 49., z) * (1. - uAlta);
  float cielo = smoothstep(-.22, .15, dir.y);
  float sol = exp(-radio * 4.5);
  float orbe = (1. - smoothstep(.042, .044, radio)) * smoothstep(36., 39., z);
  float frio = smoothstep(-.09, .21, base.g - base.r);
  vec3 sobria = mix(vec3(l), base, .75 - .33 * frio);
  vec3 color = mix(sobria * vec3(.65, 1.02, 1.13), sobria * vec3(1.1, .96, .84), ambar);
  color += vec3(.014, .008, .031) * (1. - l);
  color = mix(color, color * color * (3. - 2. * color), .32);
  color = mix(color, vec3(.47, .73, .74) * (.75 + .47 * l), distancia * .37);
  float capa = (1. - uAlta) * smoothstep(7., 51., z);
  float incide = (1. - uAlta) * smoothstep(9., 42., z) * sol;
  vec3 miel = vec3(1., .83, .56);
  vec3 alba = mix(color, mix(vec3(.75, .905, .84), miel, smoothstep(.12, .8, sol)), capa * (.21 + .40 * sol));
  alba += incide * vec3(.35, .16, .073) + orbe * vec3(.38, .36, .25) * (1. - uAlta);
  // Durante la invasión, la luz rojiza queda tras las siluetas y los destellos conservan el cian.
  float rojo = smoothstep(15., 56., z) * (1. - uAlta);
  vec3 noche = base * vec3(.77, .94, .97) + vec3(.033, .013, .037);
  float magia = smoothstep(.15, .41, base.b - base.r) * smoothstep(.26, .68, base.b);
  noche = mix(noche, vec3(.014, .024, .078) + base.b * vec3(.045, .65, .78), magia * .66);
  noche += vec3(.32, .85, 1.) * magia * magia * .12;
  vec3 horizonte = mix(vec3(.38, .028, .10), vec3(1., .201, .071), clamp(1.1 * sol + .04 + .27 * cielo, 0., 1.));
  horizonte += vec3(.61, .49, .268) * sol + vec3(.54, .90, .74) * orbe;
  noche = mix(noche, horizonte, rojo * (.8 + .20 * cielo));
  noche += (vec3(.22, .092, .024) * incide + vec3(.15, .028, .009) * capa);
  c = mix(alba, noche, uPeligro);
  // Filo cálido únicamente en los cortes de profundidad orientados al claro.
  vec2 bordeLuz = vec2(sign(dot(uClaro - dir, uCamara[0].xyz)), 1.) * uPaso * 1.55;
  float opuesto = 1. / cerca(vUv + bordeLuz);
  float filo = smoothstep(5., 23., opuesto - z) * smoothstep(10., 39., opuesto) * (1. - uAlta);
  c += filo * (.09 + .41 * sol) * mix(vec3(1., .84, .48), vec3(1., .38, .14), uPeligro);
  c = mix(c, base, .21 * uAlta);`;

const junquera = /* glsl */ `
  // El resplandor de Belforte sigue el rumbo de la tormenta, también al girar en la loma.
  float claro = exp(-4.2 * length(dir - uClaro));
  float lejosPueblo = smoothstep(16., 85., z) * (1. - uAlta);
  float bruma = (1. - smoothstep(.04, .34, abs(dir.y))) * lejosPueblo;
  vec3 petrol = mix(vec3(l), base, .72) * vec3(.69, 1.055, 1.10);
  vec3 cobre = base * vec3(1.14, .995, .84);
  vec3 color = mix(petrol, cobre, ambar);
  color += vec3(.012, .024, .045) * (1. - l);
  color = mix(color, color * color * (3. - 2. * color), .26);
  // La ciudad conserva las siluetas oscuras incluso cuando cae el rayo.
  vec3 reflejo = mix(vec3(1., .47, .21), vec3(1., .18, .08), uPeligro);
  color += bruma * claro * reflejo * (.17 + .23 * uPeligro) * (.24 + l);
  // Mezcla más aire entre planos de tejados que sobre la ciudad distante.
  float orilla = smoothstep(9., 56., z) * (1. - smoothstep(83., 240., z)) * (1. - uAlta);
  vec3 aire = mix(vec3(.23, .48, .54), vec3(.34, .56, .57), claro);
  float iluminado = ambar * smoothstep(.14, .44, base.r);
  color = mix(color, aire * (.64 + .74 * l), (orilla * .42 + bruma * .08) * (1. - .78 * iluminado));
  c = mix(color, base, .24 * uAlta);`;

const barcaza = /* glsl */ `
  // El azul entra con el soplo. La luz local de las velas y el apagón los gobierna Animo.
  float fuego = smoothstep(.04, .30, base.r - base.b);
  vec3 sombra = mix(vec3(.59, .91, 1.11), vec3(.46, .94, 1.13), uPeligro);
  vec3 reflejo = mix(vec3(1.09, .99, .86), vec3(1.04, .94, .85), uPeligro);
  vec3 color = mix(vec3(l), base, .76 + .24 * fuego) * mix(sombra, reflejo, ambar);
  color = mix(color, color * vec3(.75, .88, 1.06) + vec3(.012, .01, .03), (1. - fuego) * (1. - uPeligro) * .55);
  // Las tablas en penumbra conservan un reflejo del lago. El fuego mantiene su tono de miel.
  float penumbra = (1. - smoothstep(.12, .38, l)) * (1. - uPeligro);
  color = mix(color, color * vec3(.68, .95, 1.23) + vec3(.008, .025, .06), penumbra * .66);
  color += vec3(.018, .021, .046) * (1. - l) * (1. - .72 * uPeligro);
  c = mix(color, color * color * (3. - 2. * color), .24);`;

const paletas = { bosque, junquera, barcaza };
export type Escenario = keyof typeof paletas;

export function contraluz(lugar: Escenario): string {
  return /* glsl */ `
    vec3 base = max(vec3(0.), c);
    float l = dot(base, vec3(.28, .61, .11));
    float ambar = smoothstep(-.06, .23, base.r - base.b);
    vec3 dir = normalize(mat3(uCamara) * vec3((vUv * 2. - 1.) * uCampo, -1.));
    ${paletas[lugar]}
    vec2 u = (vUv - vec2(.5, .52)) * vec2(1.22, 1.36);
    c *= 1. - smoothstep(.39, 1.02, length(u)) * mix(.34, .12, uAlta);
    float grano = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00583))));
    c += (grano - .5) * .013;`;
}
