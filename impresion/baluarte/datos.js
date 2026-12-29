// El mazo solo aporta contenido. El emblema, los colores y la maquetación pertenecen a la plantilla.
const recursos = JSON.parse(document.querySelector('#recursos').textContent);
const { campana, emblema } = recursos;
const tonos = ['#41111d', '#842b37', '#732131', '#4a131c'];
const nivelVacio = () => ({ valor: null, texto: '', verso: '', lectura: '' });
const superiorVacia = () => ({
  tipo: 'conjuro',
  efecto: 'Escudo',
  objetivo: '',
  niveles: Array.from({ length: 3 }, nivelVacio),
  comun: '',
  soloDos: false,
});
const cartaVacia = () => ({
  nombre: '',
  iniciativa: null,
  superior: superiorVacia(),
  inferior: { icono: 'andar', titulo: '', texto: '' },
});
const iconos = ['andar', 'cambio', 'reaccion', 'ventaja', 'escudo', 'golpe', 'cura', 'ninguno'];
const esImagen = (s) => typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s);

// Reconstruir solo las claves de la plantilla evita interpretar datos importados como HTML o rutas.
function comprobarMazo(entrada) {
  if (
    entrada?.heroe !== 'baluarte' ||
    entrada.version !== 1 ||
    !Array.isArray(entrada.cartas) ||
    !entrada.cartas.length
  )
    throw Error('Elige un mazo JSON del Baluarte generado con esta plantilla.');
  const cartas = entrada.cartas.map((c, i) => {
    const falla = (campo) => {
      throw Error('Revisa ' + campo + ' de la carta ' + (i + 1) + '.');
    };
    const letra = (valor, campo) => {
      if (valor == null) return '';
      if (typeof valor !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(valor)) falla(campo);
      return valor;
    };
    const num = (valor, min, campo) => {
      if (valor == null || valor === '') return null;
      if (!Number.isInteger(valor) || valor < min || valor > 99) falla(campo);
      return valor;
    };
    const s = c?.superior,
      inf = c?.inferior;
    if (!['conjuro', 'accion'].includes(s?.tipo) || !inf || !iconos.includes(inf.icono)) falla('las acciones');
    const superior = { tipo: s.tipo };
    if (s.tipo === 'conjuro' || s.niveles !== undefined) {
      if (!['Escudo', 'Daño'].includes(s.efecto) || !Array.isArray(s.niveles) || s.niveles.length !== 3)
        falla('los tres arcos');
      if (s.soloDos != null && typeof s.soloDos !== 'boolean') falla('la condición');
      Object.assign(superior, {
        efecto: s.efecto,
        objetivo: letra(s.objetivo, 'el alcance'),
        comun: letra(s.comun, 'la condición'),
        soloDos: !!s.soloDos,
        niveles: s.niveles.map((n, j) => {
          const k = 'el arco ' + (j + 1);
          if (!n || typeof n !== 'object') falla(k);
          return {
            valor: num(n.valor, 0, k),
            texto: letra(n.texto, k),
            verso: letra(n.verso, k),
            lectura: letra(n.lectura, k),
          };
        }),
      });
    }
    for (const clave of ['titulo', 'texto', 'nota', 'referencia'])
      if (s[clave] !== undefined) superior[clave] = letra(s[clave], clave);
    const resultado = {
      nombre: letra(c.nombre, 'el nombre'),
      iniciativa: num(c.iniciativa, 1, 'la iniciativa'),
      superior,
      inferior: {
        icono: inf.icono,
        titulo: letra(inf.titulo, 'el título inferior'),
        texto: letra(inf.texto, 'la descripción inferior'),
      },
    };
    if (c.ilustracion) {
      if (!esImagen(c.ilustracion)) falla('la imagen');
      resultado.ilustracion = c.ilustracion;
    }
    return resultado;
  });
  return { heroe: 'baluarte', version: 1, cartas };
}
function presentar(ficha) {
  const s = ficha.superior,
    inf = ficha.inferior;
  return {
    id: 'baluarte',
    hero: 'Baluarte',
    nombre: ficha.nombre || 'Nombre de carta',
    ini: ficha.iniciativa ?? '–',
    arte: ficha.ilustracion || recursos.arte,
    simbolo: emblema,
    tonos,
    esConjuro: s.tipo === 'conjuro',
    tipo: s.efecto,
    resumen: s.objetivo || '',
    valores: s.niveles?.map((n) => n.valor ?? '–'),
    efectos: s.niveles?.map((n) => n.texto),
    comun: s.comun || '',
    enDos: !!s.soloDos,
    superior: s,
    icono: inf.icono,
    accion: inf.titulo || 'Acción inferior',
    detalle: inf.texto,
  };
}
function pendientes(ficha) {
  const s = ficha.superior,
    campos = [];
  if (!ficha.nombre.trim()) campos.push('nombre');
  if (ficha.iniciativa === null) campos.push('iniciativa');
  else if (!Number.isInteger(ficha.iniciativa) || ficha.iniciativa < 1 || ficha.iniciativa > 99)
    campos.push('iniciativa de 1 a 99');
  if (s.tipo === 'conjuro') {
    if (s.niveles.some((n) => n.valor == null)) campos.push('valores de los arcos');
    else if (s.niveles.some((n) => !Number.isInteger(n.valor) || n.valor > 99 || n.valor < 0))
      campos.push('valores de 0 a 99');
  } else if (!s.titulo?.trim()) campos.push('acción superior');
  if (!ficha.inferior.titulo.trim()) campos.push('acción inferior');
  return campos;
}
