import { aciertos, aCsv, guardarIntentos, leerIntentos } from './registro.ts';
import { leerArchivo } from './voz/audio.ts';
import { FRECUENCIA } from './voz/constantes.ts';
import type { Recitado } from './voz/recitado.ts';

/** Lo que solo sirve para desarrollar la voz: usar una grabación, oírse, los porcentajes y el registro. */
export interface Taller { alCambiar(listo: boolean): void; anotar(r: Recitado, audio: Float32Array, segundos: number, ms: number): void }

export function abrirTaller(raiz: HTMLElement, juzgar: (audio: Float32Array) => Promise<void>): Taller {
  const caja = document.createElement('details'); caja.className = 'taller'; caja.open = true;
  caja.innerHTML = `<summary>Taller</summary>
    <label>Usar una grabación <input type="file" accept="audio/*" disabled></label>
    <p class="dato"></p>
    <button class="oir" type="button" disabled>Escuchar mi recitado</button>
    <fieldset disabled><legend>¿Cómo lo dijiste?</legend><label><input type="radio" name="intencion" value="bien"> Bien</label><label><input type="radio" name="intencion" value="mal"> Mal, a propósito</label></fieldset>
    <label>Quién recita <input class="quien" type="text" maxlength="40" autocomplete="off"></label>
    <p class="resumen"></p>
    <button class="bajar" type="button">Descargar resultados</button> <button class="borrar" type="button">Borrar registro</button>`;
  raiz.append(caja);
  const de = <T extends HTMLElement>(s: string) => caja.querySelector<T>(s)!, archivo = de<HTMLInputElement>('[type=file]'), dato = de('.dato'), radios = [...caja.querySelectorAll<HTMLInputElement>('[type=radio]')];
  let intentos = leerIntentos(), ultimo: Float32Array | null = null;
  const resumir = () => {
    const { bien, mal } = aciertos(intentos);
    de('.resumen').textContent = [`${intentos.length} recitados`, bien[1] && `Dichos bien: salieron ${bien[0]} de ${bien[1]}`, mal[1] && `Dichos mal: se quebraron ${mal[0]} de ${mal[1]}`].filter(Boolean).join('\n');
    de<HTMLButtonElement>('.bajar').disabled = de<HTMLButtonElement>('.borrar').disabled = !intentos.length;
  };
  archivo.addEventListener('change', async () => {
    const [elegido] = archivo.files ?? []; archivo.value = ''; if (!elegido) return;
    try { const audio = await leerArchivo(elegido); if (audio.length > FRECUENCIA * 20) dato.textContent = 'La grabación dura más de 20 segundos.'; else await juzgar(audio); } catch { dato.textContent = 'Ese archivo no se puede leer. Usa WAV, MP3, M4A u OGG.'; }
  });
  de('.oir').addEventListener('click', () => {
    if (!ultimo) return;
    const ctx = new AudioContext(), buffer = ctx.createBuffer(1, ultimo.length, FRECUENCIA), f = ctx.createBufferSource();
    buffer.getChannelData(0).set(ultimo); f.buffer = buffer; f.connect(ctx.destination); f.onended = () => void ctx.close(); f.start();
  });
  for (const r of radios) r.addEventListener('change', () => { const i = intentos.at(-1); if (!i) return; i.intencion = r.value as 'bien' | 'mal'; guardarIntentos(intentos); resumir(); });
  de('.bajar').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([aCsv(intentos)], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: 'prueba-de-voz.csv' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  de('.borrar').addEventListener('click', () => { if (confirm(`¿Borrar ${intentos.length} recitados? No se pueden recuperar.`)) { intentos = []; guardarIntentos(intentos); resumir(); de<HTMLFieldSetElement>('fieldset').disabled = true; } });
  resumir();
  return {
    alCambiar(listo) { archivo.disabled = !listo; },
    anotar(r, audio, segundos, ms) {
      const peor = r.versos.flat().reduce((m, s) => (s.puntaje < m.puntaje ? s : m)); ultimo = audio;
      dato.textContent = `${r.puntaje} de 100 · nivel ${r.nivel} · ${r.falla || 'sale'} · peor «${peor.texto}» ${peor.puntaje} · sobran ${r.sobran} · ${segundos.toFixed(1)} s · ${ms} ms\nSe oyó: ${r.escuchado.join(' ')}`;
      intentos.push({ fecha: new Date().toISOString(), quien: de<HTMLInputElement>('.quien').value.trim(), conjuro: 'lengua', nivel: r.nivel, falla: r.falla, puntaje: r.puntaje, peor: `${peor.texto} ${peor.puntaje}`, escuchado: r.escuchado.join(' '), segundos: +segundos.toFixed(2), ms, intencion: '' });
      guardarIntentos(intentos); resumir(); for (const x of radios) x.checked = false; de<HTMLFieldSetElement>('fieldset').disabled = false; de<HTMLButtonElement>('.oir').disabled = false;
    },
  };
}
