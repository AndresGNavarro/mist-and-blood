import { Campo } from './mundo/campo.ts';
import { ensayarErupcion, ensayarTemblor } from './mundo/pool/cartas.ts';
import { ensayarCronista } from './mundo/pool/cronista.ts';
import { conSonidoDelGrimorio } from './mundo/pool/cronistaSonido.ts';
import { ensayarLoseta, ensayarMesa } from './mundo/pool/losetas.ts';
import { archivos, conSonido, turnar, type Mesa } from './mundo/pool/sonido.ts';
import { preparar, PROPUESTAS, type Propuesta } from './mundo/propuestas/lista.ts';
import { padres, type Simple } from './reglas/losetas.ts';
import { Musica } from './musica.ts';

/** Banco de pruebas de los estilos de efectos: cuatro hechizos y los elementos del suelo, con los mismos tiempos y reglas, y un estilo por botón. */
const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const HECHIZOS = [['erupcion', 'Erupción', 'Baluarte'], ['temblor', 'Temblor', 'Baluarte'], ['vendaval', 'Vendaval', 'Cronista'], ['crecida', 'Crecida', 'Cronista']] as const;
const SUELOS = [['mesa', 'Los seis juntos'], ['fuego', 'Fuego'], ['agua', 'Agua'], ['tierra', 'Tierra'], ['aire', 'Aire'], ['luz', 'Luz'], ['oscuridad', 'Oscuridad']] as const;
const COMPUESTOS = [['pares', 'Los seis juntos'], ['vapor', 'Vapor', 'Fuego + Agua'], ['remolino', 'Remolino', 'Tierra + Aire'], ['incendio', 'Incendio', 'Fuego + Aire'], ['lava', 'Lava', 'Fuego + Tierra'], ['lodo', 'Lodo', 'Agua + Tierra'], ['escarcha', 'Escarcha', 'Agua + Aire']] as const;
const PENUMBRA = [['nueve', 'Los nueve juntos'], ['fulgor', 'Fulgor', 'Luz + Fuego'], ['manantial', 'Manantial', 'Luz + Agua'], ['cristal', 'Cristal', 'Luz + Tierra'], ['claridad', 'Claridad', 'Luz + Aire'], ['brasa', 'Brasa oculta', 'Oscuridad + Fuego'], ['ponzona', 'Ponzoña', 'Oscuridad + Agua'], ['fosa', 'Fosa', 'Oscuridad + Tierra'], ['silencio', 'Silencio', 'Oscuridad + Aire'], ['eclipse', 'Eclipse', 'Luz + Oscuridad']] as const;
type Suelo = (typeof SUELOS)[number][0] | (typeof COMPUESTOS)[number][0] | (typeof PENUMBRA)[number][0];
type Hechizo = (typeof HECHIZOS)[number][0] | Suelo;
const esSuelo = (h: Hechizo): h is Suelo => [...SUELOS, ...COMPUESTOS, ...PENUMBRA].some(([id]) => id === h);
const pedido = new URLSearchParams(location.search), musica = new Musica(), toma = turnar();
const mesa: Mesa = { suena: (n, como) => { void musica.capa(toma(n), como); }, agacha: (a, b) => musica.agachar(a, b), tensa: (a, b) => musica.tensar(a, b) };
const estilos = PROPUESTAS.map((p) => ({ ...p, pool: conSonido(p.pool, mesa), grimorio: conSonidoDelGrimorio(p.grimorio, mesa) }));
let hechizo: Hechizo = [...HECHIZOS, ...SUELOS, ...COMPUESTOS, ...PENUMBRA].find(([id]) => id === pedido.get('hechizo'))?.[0] ?? 'erupcion', estilo = estilos.find((e) => e.id === pedido.get('estilo')) ?? estilos[estilos.length - 1], repite = false, espera = 0, campo: Campo | undefined;

const guion = (c: Campo, h: Hechizo, e: Pick<Propuesta, 'id' | 'pool' | 'grimorio' | 'suelos'>, narra: (t: string) => void) => {
  c.efectos.suelos = e.suelos ?? null; const quien = h === 'erupcion' || h === 'temblor' ? 'baluarte' : 'cronista'; if (c.yo.marca !== quien) c.elegir(quien);
  c.efectos.corteDeTinta = true; c.camaraDramatica = true; c.corte.rayas = e.id === 'hoy' ? 1 : .22;
  if (esSuelo(h)) { if (h === 'mesa' || h === 'pares' || h === 'nueve') { ensayarMesa(c, h === 'mesa' ? 'elementos' : h === 'pares' ? 'compuestos' : 'penumbra', narra); return; } const [a, b] = padres(h) ?? [h as Simple, h as Simple]; ensayarLoseta(c, a, b, narra); return; }
  if (h === 'erupcion') ensayarErupcion(c, e.pool, narra); else if (h === 'temblor') ensayarTemblor(c, e.pool, 'inferior', 2, narra); else ensayarCronista(c, e.grimorio, h, 'superior', { nivel: 2, escribe: ['fuego', 'aire'], vientos: ['fuego', 'agua'] }, narra);
};
const IDEAS: Partial<Record<Suelo, string>> = {
  pares: 'Un elemento solo se asoma por las juntas. Un compuesto ya se quedó con la casilla.',
  vapor: 'El agua hierve bajo las losas, que saltan como tapas, y salen nubes y hebras de vaho.',
  remolino: 'Rachas de arena y nubes de polvo giran juntas y se llevan las losas arrancadas.',
  incendio: 'Las losas se vuelven carbón y las llamas giran juntas con el viento.',
  lava: 'El empedrado se funde. Quedan unas losas flotando, un borde de roca y borbotones.',
  lodo: 'El barro se traga las losas y suelta pompas gruesas que revientan.',
  escarcha: 'El hielo cubre las losas y crece en cristales por la orilla.',
  nueve: 'Cada uno conserva la idea que ya tenía, ahora con cuerpo y con el empedrado.',
  fulgor: 'Las losas flotan con grietas de oro y una aureola en llamas arde sobre la cabeza.',
  manantial: 'Las losas quedan como piedras de río y los chorros saltan de una a otra.',
  cristal: 'Las piedras se vuelven gema y crecen joyas talladas en la orilla.',
  claridad: 'Las losas suben con cada repique y la onda de las campanas se abre alrededor.',
  brasa: 'Tres montones de carbón, uno por chispa, con ceniza encima y el fuego respirando por debajo.',
  ponzona: 'Un charco espeso corroe las losas y suelta burbujas que suben y revientan.',
  fosa: 'Las losas se hunden hacia el hoyo y unos dedos de piedra se cierran encima.',
  silencio: 'Las losas flotan entre campanas vendadas que se mecen despacio, sin llegar a sonar.',
  eclipse: 'La luna tapa al sol detrás de quien esté ahí y las losas flotan sobre la sombra.',
};
const pintan: (() => void)[] = [];
function lanza(): void {
  // El suelo solo tiene dos versiones: la de hoy y la del patio que responde.
  for (const b of document.querySelectorAll<HTMLButtonElement>('#estilos button')) b.disabled = esSuelo(hechizo) && !['hoy', 'c'].includes(b.dataset.v!);
  if (esSuelo(hechizo) && !['hoy', 'c'].includes(estilo.id)) estilo = estilos.find((e) => e.id === 'c')!; pintan.forEach((p) => p());
  if (!campo) return; clearTimeout(espera); musica.callarCapas(); guion(campo, hechizo, estilo, (t) => { $('narra').textContent = t; });
  $('idea').textContent = !esSuelo(hechizo) ? estilo.idea : estilo.id === 'hoy' ? 'Cada elemento es un dibujo sobre la casilla.' : IDEAS[hechizo] ?? 'El empedrado se parte en losas y el elemento sale por las juntas.'; const u = new URL(location.href); u.searchParams.set('hechizo', hechizo); u.searchParams.set('estilo', estilo.id); history.replaceState(null, '', u);
}
function botones<V extends string>(donde: string, lista: readonly (readonly [V, string, string?])[], elegido: () => V, elige: (v: V) => void): void {
  const pinta = () => caja.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === elegido()))), caja = $(donde);
  for (const [v, nombre, nota] of lista) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = nombre; if (nota) b.append(Object.assign(document.createElement('small'), { textContent: nota })); b.addEventListener('click', () => { elige(v); lanza(); }); caja.append(b); } pintan.push(pinta); pinta();
}
botones('hechizos', HECHIZOS, () => hechizo, (v) => { hechizo = v; });
botones('suelos', SUELOS, () => hechizo, (v) => { hechizo = v; });
botones('compuestos', COMPUESTOS, () => hechizo, (v) => { hechizo = v; });
botones('penumbra', PENUMBRA, () => hechizo, (v) => { hechizo = v; });
botones('estilos', estilos.map((e) => [e.id, e.nombre, e.nota] as const), () => estilo.id, (v) => { estilo = estilos.find((e) => e.id === v)!; });
$('otra').addEventListener('click', lanza);
$<HTMLInputElement>('lenta').addEventListener('change', (e) => { if (campo) campo.ritmo = (e.target as HTMLInputElement).checked ? .35 : 1; });
$<HTMLInputElement>('repetir').addEventListener('change', (e) => { repite = (e.target as HTMLInputElement).checked; if (repite) lanza(); else clearTimeout(espera); });
musica.control($('volumen')); for (const n of archivos) musica.traerCapa(n).catch(() => {});

try {
  campo = await Campo.crear($<HTMLCanvasElement>('campo'), $('letreros')); await preparar(campo);
  const c = campo, calla = () => {}, todos = (hs: Hechizo[]) => PROPUESTAS.flatMap((e) => hs.map((h) => (x: Campo) => { guion(x, h, e, calla); return x['fin']; }));
  await c.calentar(todos(['erupcion', 'temblor'])); await c.calentar(todos(['vendaval', 'crecida']), 'cronista');
  const suelos = PROPUESTAS.filter((e) => e.suelos || e.id === 'hoy').flatMap((e) => (['mesa', 'pares', 'nueve', 'vapor'] as const).map((h) => (x: Campo) => { guion(x, h, e, calla); return x['fin']; })); await c.calentar(suelos, 'cronista');
  c.alTerminar = () => { if (repite) espera = window.setTimeout(lanza, 600); };
  document.body.classList.add('listo'); if (import.meta.env.DEV) Object.assign(window, { campo, lanza: (h: Hechizo, e: string) => { hechizo = h; estilo = estilos.find((x) => x.id === e)!; lanza(); } });
  if (!pedido.has('quieto')) lanza();
} catch (error) { console.error(error); $('cargando').textContent = 'No se pudo iniciar la escena en 3D. Activa la aceleración por hardware del navegador y recarga la página.'; }
