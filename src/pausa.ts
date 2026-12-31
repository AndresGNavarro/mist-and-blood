import './pausa.css';
import type { Musica } from './musica.ts';
import { LUGARES, partidaAbierta } from './partidas.ts';
import type { Vista } from './reglas/sala.ts';
import { lista, separar } from './sala.ts';
import { taller } from './taller.ts';

type Opciones = {
  musica: Musica;
  /** Detiene el escenario, o lo deja seguir. */
  detener: (si: boolean) => void;
  /** Cómo se juega en donde está ahora. */
  ayuda: () => string[];
  /** La sala, si se juega en línea. */
  sala?: () => Vista | null;
  /** Vuelve al panel de partidas. */
  salir: () => void;
};
const AQUI = `<h1 id="pausa-titulo">Pausa</h1>
  <p id="pausa-punto"></p><p id="pausa-sala"></p>
  <h2>Cómo se juega</h2><ul id="pausa-ayuda"></ul>
  <form method="dialog"><button class="principal" value="seguir" autofocus>Continuar</button><button value="salir">Salir a las partidas</button></form>`;

/** El botón de pausa y su menú. Se abre también con Escape, y mientras está abierto se detienen la escena, el narrador y la música. */
export function ponerPausa({ musica, detener, ayuda, sala, salir }: Opciones): void {
  const boton = Object.assign(document.createElement('button'), { type: 'button', className: 'pausar', textContent: 'Pausa' }), menu = document.createElement('dialog');
  boton.setAttribute('aria-keyshortcuts', 'Escape'); menu.className = 'pausa'; menu.setAttribute('aria-labelledby', 'pausa-titulo'); menu.innerHTML = AQUI; document.body.append(menu);
  // En el taller las opciones ocupan esa esquina: el botón va con ellas.
  if (taller) document.getElementById('opciones')!.append(boton); else document.body.append(boton);
  const abrir = () => {
    const p = partidaAbierta(), punto = menu.querySelector<HTMLElement>('#pausa-punto')!; punto.hidden = !p;
    if (p) punto.textContent = `La partida se guarda sola. Si sales ahora, la retomas aquí: ${LUGARES[p.punto].donde.replace(/^./, (l) => l.toLowerCase())}.`;
    const v = sala?.(), junto = menu.querySelector<HTMLElement>('#pausa-sala')!, otros = v?.jugadores.filter((j) => j.id !== v.yo) ?? []; junto.hidden = !v;
    if (v) junto.textContent = `Juegas en línea con ${lista(otros.map((j) => j.nombre + (j.esta ? '' : ' (sin conexión)')))}. El código de la sala es ${separar(v.codigo)}. La pausa es solo para ti.`;
    menu.querySelector('#pausa-ayuda')!.replaceChildren(...ayuda().map((textContent) => Object.assign(document.createElement('li'), { textContent })));
    menu.returnValue = ''; detener(true); musica.pausar(true); menu.showModal();
  };
  boton.addEventListener('click', abrir);
  menu.addEventListener('close', () => { detener(false); musica.pausar(false); if (menu.returnValue === 'salir') salir(); });
  document.addEventListener('keydown', (e) => {
    const c = document.body.classList; if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || menu.open || !c.contains('listo') || ['en-portada', 'pasando', 'saliendo'].some((x) => c.contains(x))) return;
    e.preventDefault(); abrir(); // sin esto, el mismo Escape lo cerraría
  });
}
