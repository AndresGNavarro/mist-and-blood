/** ¿Se ven las herramientas de trabajo? Solo al desarrollar: con `?taller` se quedan mientras dure la pestaña, y `?taller=no` las quita. Las direcciones con `?vista=` también las muestran. */
export const taller: boolean = (() => {
  if (!import.meta.env.DEV) return false;
  const CLAVE = 'lengua-arcana:taller', pide = new URLSearchParams(location.search), dice = pide.get('taller');
  if (dice === 'no') sessionStorage.removeItem(CLAVE); else if (dice !== null) sessionStorage.setItem(CLAVE, 'si');
  return pide.has('vista') || sessionStorage.getItem(CLAVE) !== null;
})();
document.body.classList.toggle('en-taller', taller);
