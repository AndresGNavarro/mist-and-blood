import type { Campo } from '../campo.ts';
import { cosechaTinta } from '../pool/cosechaTinta.ts';
import { estampa } from '../pool/estampa.ts';
import { magmaTinta } from '../pool/magmaTinta.ts';
import { mazoTinta } from '../pool/mazoTinta.ts';
import { grimorio, type Grimorio } from '../pool/momentosCronista.ts';
import type { Pool } from '../pool/pool.ts';
import { bultoGrimorio, bultoPool, casillaDeTierra } from './bulto.ts';
import type { Suelos } from '../pool/grabado.ts';
import { suelosVivos } from '../pool/suelos/casillas.ts';
import { patioGrimorio, patioPool, prepararAire } from './patio.ts';
import { prepararViva, viva, vivaGrimorio, vivaPool } from './viva.ts';

export type Propuesta = { id: string; nombre: string; nota: string; idea: string; pool: Pool; grimorio: Grimorio; /** los seis elementos del suelo con cuerpo */ suelos?: Suelos };
const hoy: Pool = { ...estampa, ...cosechaTinta, ...magmaTinta, ...mazoTinta, nombre: 'Corte de tinta', idea: '' };
const conTierra = (p: Pool): Pool => ({ ...p, terreno: (c, pie, e, dura) => (e === 'tierra' ? casillaDeTierra(c, pie, dura) : hoy.terreno(c, pie, e, dura)) });
export const PROPUESTAS: Propuesta[] = [
  { id: 'hoy', nombre: 'Hoy', nota: 'Corte de tinta', idea: 'Recortes planos con línea de tinta, como están ahora en el patio.', pool: hoy, grimorio },
  { id: 'a', nombre: 'A · Tinta con cuerpo', nota: 'Esculturas 3D', idea: 'Lava, olas, viento y humo son cuerpos con volumen, sombra y línea de tinta.', pool: conTierra({ ...hoy, ...bultoPool }), grimorio: bultoGrimorio(grimorio) },
  { id: 'b', nombre: 'B · Tinta viva', nota: 'Effekseer', idea: 'Cientos de dibujos animados a tinta: fuego que se vuelve humo, polvo, espuma y ráfagas que se mueven solos.', pool: { ...hoy, ...vivaPool, terreno: (c, pie, e, dura) => { hoy.terreno(c, pie, e, dura); if (e === 'tierra') viva(c, 'asienta', pie); } }, grimorio: vivaGrimorio(grimorio) },
  { id: 'c', nombre: 'C · El patio responde', nota: 'Esculturas, Effekseer y escenario', idea: 'Todo lo de A, con partículas de B, y además el patio reacciona: el empedrado salta, el aire tiembla y quedan brasas, hollín o agua.', pool: { ...hoy, ...patioPool, terreno: hoy.terreno }, grimorio: patioGrimorio(grimorio), suelos: suelosVivos },
];
export const preparar = (c: Campo): Promise<void> => { prepararAire(c); return prepararViva(c); };
