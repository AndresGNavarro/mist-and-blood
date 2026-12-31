// En qué página del juego ocurre cada escena, cuándo está lista y qué planos tiene. Los `abiertos` se graban en 16:9; los demás, en 2.39:1.
const pueblo = { lienzo: '#pueblo', listo: () => window.pueblo && document.body.classList.contains('listo') }, conNiebla = { lienzo: '#pueblo', ruta: 'index.html#niebla', listo: () => window.pueblo && document.body.classList.contains('listo') && pueblo.encuentro.cargada };
export const paginas = {
  presentacion: { ...pueblo, ruta: 'index.html', planos: ['marcha', 'manos', 'suelta', 'silueta', 'campana', 'puente', 'portada'], abiertos: ['portada'] },
  taberna: { lienzo: '#taberna', ruta: 'taberna.html', listo: () => window.taberna && document.body.classList.contains('listo'), planos: ['golpe', 'velas', 'aceros', 'capa'] },
  encuentro: { ...conNiebla, planos: ['sincampana', 'cruza', 'jefe', 'cuatro', 'tablero'], abiertos: ['tablero'] },
  plaza: { ...conNiebla, planos: ['p_recita', 'p_cosecha', 'p_erupcion', 'p_crater', 'p_alud', 'p_temblor', 'p_lengua', 'p_velo', 'p_volver', 'p_vendaval', 'p_lluvia'], todoAbierto: true },
  bosque: { lienzo: 'canvas', ruta: 'bosque.html?vista=grupo#niebla', listo: () => window.bosque && document.querySelector('#carga').hidden, planos: ['b_punta', 'b_cerco', 'b_crecida', 'b_cadena', 'b_roca', 'b_vendaval', 'cara_baluarte', 'cara_ballestera', 'cara_cronista', 'cara_velada'], todoAbierto: true },
};
