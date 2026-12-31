import { botonCaptura } from './mundo/captura.ts';
import { crearBosque } from './mundo/bosque.ts';
import { datos } from './mundo/terrenoBosque.ts';
import { ayudaZoom } from './mapa.ts';

const elemento = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const niebla = elemento<HTMLButtonElement>('#niebla'),
  recorrer = elemento('#recorrer'),
  grupo = elemento('#grupo');
const ayuda = elemento('#ayuda'),
  hex = elemento('#hex'),
  carga = elemento('#carga');
const tactil = matchMedia('(pointer: coarse)').matches;
const alejar = tactil ? 'Junta dos dedos para ver el mapa' : 'Aléjate con la rueda hasta ver el mapa';

async function abrir() {
  const bosque = await crearBosque(elemento('canvas'), refrescar);
  function refrescar() {
    document.body.classList.toggle('en-mapa', bosque.toma === 'mapa');
    elemento('#mapa').textContent = bosque.toma === 'mapa' ? 'Volver' : 'Mapa';
    for (const boton of document.querySelectorAll('nav button, #grupo')) boton.setAttribute('aria-pressed', String(boton.id === bosque.toma));
    hex.setAttribute('aria-pressed', String(bosque.cuadricula));
    niebla.textContent = bosque.niebla ? 'Volver al alba' : 'Invocar la niebla';
    recorrer.textContent = bosque.andando ? (bosque.parada ? 'Continuar' : 'Pausar') : bosque.esMeta() ? 'Regresar' : 'Recorrer';
    if (bosque.toma === 'mapa') ayuda.textContent = 'Oro · Tu grupo     /     Rojo · Enemigos     /     Toca para caminar · ' + ayudaZoom;
    else if (bosque.toma === 'zona') ayuda.textContent = 'Arrastra para explorar · Pulsa Grupo para seguir a los héroes';
    else if (bosque.toma !== 'grupo') ayuda.textContent = 'Arrastra para explorar · Q y E para girar · ' + alejar;
    else if (bosque.andando) ayuda.textContent = bosque.parada ? 'Recorrido en pausa' : 'El grupo avanza por el sendero';
    else ayuda.textContent = (bosque.esMeta() ? 'Llegaste al santuario · ' : '') + 'Toca una casilla para caminar · ' + alejar;
  }
  for (const { id, nombre } of datos.vistas) {
    const b = document.createElement('button');
    b.id = id;
    b.textContent = nombre;
    b.onclick = () => {
      bosque.mirar(id);
      refrescar();
    };
    elemento('nav').append(b);
  }
  elemento('#mapa').onclick = () => {
    bosque.mirar('mapa');
    refrescar();
  };
  grupo.onclick = () => {
    bosque.mirar('grupo');
    refrescar();
  };
  recorrer.onclick = bosque.recorrer;
  hex.onclick = () => {
    bosque.alternar();
    refrescar();
  };
  niebla.before(botonCaptura(bosque.guardar));
  niebla.onclick = async () => {
    if (bosque.niebla) {
      history.replaceState(null, '', location.pathname + location.search);
      location.reload();
      return;
    }
    niebla.disabled = true;
    try {
      await bosque.invadir();
      history.replaceState(null, '', '#niebla');
      refrescar();
    } finally {
      niebla.disabled = false;
    }
  };
  refrescar();
  requestAnimationFrame(() => {
    carga.hidden = true;
    elemento('footer').hidden = elemento('.acciones').hidden = false;
  });
}

abrir().catch((error) => {
  carga.textContent = 'El bosque no pudo abrirse. Comprueba WebGL 2 y recarga la página.';
  console.error(error);
});
