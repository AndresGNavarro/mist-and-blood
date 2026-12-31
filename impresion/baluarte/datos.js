// El mazo solo aporta contenido. La maquetación es de la plantilla; el emblema, los colores y la lámina, de cada héroe.
const recursos = JSON.parse(document.querySelector('#recursos').textContent);
const { campana, emblema, heroe } = recursos;
const efectos = ['Escudo', 'Daño', 'Curar', 'Mover'];
// Los trazos salen de los iconos del manual. El nombre es el que se lee en la ficha del mapa.
const elementos = {
  fuego: { nombre: 'Fuego', color: '#b8480f' },
  agua: { nombre: 'Agua', color: '#22609c' },
  tierra: { nombre: 'Tierra', color: '#6b5124' },
  aire: { nombre: 'Aire', color: '#4d7f86' },
  luz: { nombre: 'Luz', color: '#b98a12' },
  oscuridad: { nombre: 'Oscuridad', color: '#4a4170' },
  vapor: { nombre: 'Vapor', color: '#69747d', de: 'fuego y agua' },
  lodo: { nombre: 'Lodo', color: '#54452f', de: 'agua y tierra' },
  incendio: { nombre: 'Incendio', color: '#c25f00', de: 'fuego y aire' },
  lava: { nombre: 'Lava', color: '#8e1f12', de: 'fuego y tierra' },
  escarcha: { nombre: 'Escarcha', color: '#3f7fae', de: 'agua y aire' },
  remolino: { nombre: 'Remolino', color: '#85724d', de: 'tierra y aire' },
  // Lo decide quien lanza el hechizo: uno de los cuatro o, si la carta lo dice, una combinación.
  eleccion: { nombre: 'A elegir', color: '#14252f' },
};
// Las 18 casillas a una o dos de distancia, en columnas y filas de hexágonos.
const casillasPosibles = [];
for (let f = -2; f <= 2; f++)
  for (let q = -2; q <= 2; q++) if ((q || f) && Math.abs(q + f) <= 2) casillasPosibles.push(q + ',' + f);
const nivelVacio = () => ({ valor: null, texto: '', elemento: '', verso: '', lectura: '', significado: '' });
// La experiencia se da al usar la acción, desde el segundo verso, por cada enemigo elegido o en cada uso de una persistente.
const modosExperiencia = ['', 'fija', 'resonante', 'enemigo', 'usos'];
// En una persistente, cada uso puede dejar además un elemento.
const experienciaVacia = () => ({ tipo: '', valores: [null, null, null], elementos: ['', '', ''] });
// Un conjuro con un solo bono llega hasta el resonante: `dosVersos` oculta el tercer nivel sin borrarlo.
const nivelesDe = (s) => (s.niveles ?? []).slice(0, s.dosVersos ? 2 : 3);
const superiorVacia = () => ({
  tipo: 'conjuro',
  efecto: 'Escudo',
  objetivo: '',
  niveles: Array.from({ length: 3 }, nivelVacio),
  comun: '',
  soloDos: false,
  dosVersos: false,
});
const cartaVacia = () => ({
  nombre: '',
  iniciativa: null,
  superior: { ...superiorVacia(), experiencia: experienciaVacia(), olvida: false, area: [] },
  inferior: { tipo: 'accion', icono: 'andar', titulo: '', texto: '', experiencia: experienciaVacia(), olvida: false, area: [] },
});
const iconos = ['andar', 'recoger', 'cambio', 'atraer', 'empujar', 'reaccion', 'ventaja', 'escudo', 'golpe', 'distancia', 'cura', 'ninguno'];
const esImagen = (s) => typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s);

// La Furia pertenece al héroe, no a una carta. Un mazo sin ella sigue siendo válido.
function comprobarFuria(f) {
  if (f == null) return null;
  const falla = () => {
    throw Error('Revisa los datos de la Furia.');
  };
  const letra = (v) => (v == null ? '' : typeof v === 'string' && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v) ? v : falla());
  const num = (v, min, max) => (v == null || v === '' ? null : Number.isInteger(v) && v >= min && v <= max ? v : falla());
  if (typeof f !== 'object' || (f.elemento && !Object.hasOwn(elementos, f.elemento))) falla();
  return {
    nombre: letra(f.nombre),
    maximo: num(f.maximo, 1, 5),
    regla: letra(f.regla),
    rasgo: letra(f.rasgo),
    habilidad: letra(f.habilidad),
    gasto: num(f.gasto, 1, 5),
    valor: num(f.valor, 0, 99),
    elemento: f.elemento || '',
    texto: letra(f.texto),
  };
}
// Reconstruir solo las claves de la plantilla evita interpretar datos importados como HTML o rutas.
function comprobarMazo(entrada) {
  if (
    entrada?.heroe !== heroe.id ||
    entrada.version !== 1 ||
    !Array.isArray(entrada.cartas) ||
    !entrada.cartas.length
  )
    throw Error(`Elige un mazo JSON ${heroe.de} generado con esta plantilla.`);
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
    const experiencia = (e) => {
      if (e == null) return experienciaVacia();
      if (!modosExperiencia.includes(e.tipo) || !Array.isArray(e.valores) || e.valores.length !== 3)
        falla('la experiencia');
      const deja = e.elementos ?? ['', '', ''];
      if (!Array.isArray(deja) || deja.length !== 3 || deja.some((k) => k && !Object.hasOwn(elementos, k)))
        falla('el elemento de cada uso');
      return {
        tipo: e.tipo,
        valores: e.valores.map((v) => num(v, 0, 'la experiencia')),
        elementos: deja.map((k) => k || ''),
      };
    };
    const marca = (v) => (v == null || typeof v === 'boolean' ? !!v : falla('las casillas de verificación'));
    // Casillas afectadas, como «columna,fila» desde la propia: hasta dos de distancia y sin repetir.
    const area = (v) => {
      if (v == null) return [];
      if (!Array.isArray(v) || v.some((k) => !casillasPosibles.includes(k)) || new Set(v).size !== v.length)
        falla('las casillas afectadas');
      return [...v];
    };
    // Las dos mitades aceptan un conjuro o una acción física. Los mazos anteriores solo lo decían en la de arriba.
    const mitad = (s, cual) => {
      const arriba = cual === 'superior',
        tipo = s?.tipo ?? (arriba ? undefined : 'accion');
      if (!['conjuro', 'accion'].includes(tipo) || (!arriba && !iconos.includes(s.icono))) falla('las acciones');
      const h = { tipo, experiencia: experiencia(s.experiencia), olvida: marca(s.olvida), persistente: marca(s.persistente), area: area(s.area), areaLejos: marca(s.areaLejos) };
      if (!arriba) h.icono = s.icono;
      // Una acción física también puede dejar un elemento.
      if (s.elemento && !Object.hasOwn(elementos, s.elemento)) falla('el elemento de la acción ' + cual);
      h.elemento = s.elemento || '';
      if (tipo === 'conjuro' || s.niveles !== undefined) {
        if (!efectos.includes(s.efecto) || !Array.isArray(s.niveles) || s.niveles.length !== 3 && !(s.dosVersos && s.niveles.length === 2))
          falla('los arcos');
        if (s.soloDos != null && typeof s.soloDos !== 'boolean') falla('la condición');
        Object.assign(h, {
          efecto: s.efecto,
          objetivo: letra(s.objetivo, 'el alcance'),
          comun: letra(s.comun, 'la condición'),
          soloDos: !!s.soloDos,
          dosVersos: marca(s.dosVersos),
          niveles: [...s.niveles, nivelVacio()].slice(0, 3).map((n, j) => {
            const k = 'el arco ' + (j + 1);
            if (!n || typeof n !== 'object') falla(k);
            if (n.elemento && !Object.hasOwn(elementos, n.elemento)) falla('el elemento, en ' + k + ',');
            return {
              valor: num(n.valor, 0, k),
              texto: letra(n.texto, k),
              elemento: n.elemento || '',
              verso: letra(n.verso, k),
              lectura: letra(n.lectura, k),
              significado: letra(n.significado, k),
            };
          }),
        });
      }
      for (const clave of ['titulo', 'texto', 'nota', 'referencia'])
        if (s[clave] !== undefined || (!arriba && ['titulo', 'texto'].includes(clave)))
          h[clave] = letra(s[clave], 'la acción ' + cual);
      return h;
    };
    const superior = mitad(c?.superior, 'superior'),
      inferior = mitad(c?.inferior, 'inferior');
    const resultado = {
      nombre: letra(c.nombre, 'el nombre'),
      // El nombre en español: por él buscan la carta las reglas del juego.
      ...(c.castellano && { castellano: letra(c.castellano, 'el nombre en español') }),
      iniciativa: num(c.iniciativa, 1, 'la iniciativa'),
      superior,
      inferior,
    };
    // Carta de referencia: solo el nombre del archivo, sin carpeta ni extensión.
    if (c.original) {
      if (!/^[a-z0-9-]{1,60}$/.test(c.original)) falla('la carta de referencia');
      resultado.original = c.original;
    }
    if (c.ilustracion) {
      if (!esImagen(c.ilustracion)) falla('la imagen');
      resultado.ilustracion = c.ilustracion;
    }
    return resultado;
  });
  const furia = comprobarFuria(entrada.furia);
  return { heroe: heroe.id, version: 1, cartas, ...(furia && { furia }) };
}
// Las mitades que llevan conjuro: ninguna, una o las dos.
const mitadesConjuro = (ficha) => ['superior', 'inferior'].filter((m) => ficha[m]?.tipo === 'conjuro');
function presentar(ficha) {
  return {
    id: heroe.id,
    hero: heroe.nombre,
    nombre: ficha.nombre || 'Nombre de carta',
    castellano: ficha.castellano || '',
    ini: ficha.iniciativa ?? '–',
    arte: ficha.ilustracion || recursos.arte,
    simbolo: emblema,
    superior: ficha.superior,
    inferior: ficha.inferior,
  };
}
function pendientes(ficha) {
  if (!ficha.superior) {
    const faltan = [];
    if (!ficha.nombre.trim()) faltan.push('nombre');
    if (!(ficha.maximo >= 1 && ficha.maximo <= 5)) faltan.push('máximo de 1 a 5');
    if (!(ficha.gasto >= 1 && ficha.gasto <= ficha.maximo)) faltan.push('gasto entre 1 y el máximo');
    if (!ficha.habilidad.trim()) faltan.push('habilidad');
    if (!Number.isInteger(ficha.valor) || ficha.valor < 0 || ficha.valor > 99) faltan.push('daño');
    return faltan;
  }
  const s = ficha.superior,
    campos = [];
  if (!ficha.nombre.trim()) campos.push('nombre');
  if (ficha.iniciativa === null) campos.push('iniciativa');
  else if (!Number.isInteger(ficha.iniciativa) || ficha.iniciativa < 1 || ficha.iniciativa > 99)
    campos.push('iniciativa de 1 a 99');
  for (const [cual, h] of [
    ['superior', s],
    ['inferior', ficha.inferior],
  ]) {
    if (h.tipo === 'conjuro') {
      if (nivelesDe(h).some((n) => n.valor == null)) campos.push('valores de los arcos de la mitad ' + cual);
      else if (nivelesDe(h).some((n) => !Number.isInteger(n.valor) || n.valor > 99 || n.valor < 0))
        campos.push('valores de 0 a 99 en la mitad ' + cual);
    } else if (!h.titulo?.trim() && !h.texto?.trim()) campos.push('acción ' + cual);
    const e = h.experiencia;
    if (e?.tipo && !(e.tipo === 'usos' ? e.valores : e.valores.slice(0, 1)).some((v) => v > 0))
      campos.push('puntos de experiencia de la acción ' + cual);
  }
  return campos;
}
