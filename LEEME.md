# Lengua arcana

- **Fase 0, prueba de voz:** tres hechizos que se recitan en voz alta, con puntaje de pronunciación y d20.
- **Fase 1, prueba en papel:** `impresion/prueba-en-papel.pdf`, con reglas, mapa, cartas y fichas. Imprimir en tamaño carta, al 100%.
- **La Junquera:** el primer pueblo en 3D, en http://localhost:5173/junquera.html.
- **Habilidades del Baluarte:** las 16 mitades de sus cartas animadas, en http://localhost:5173/habilidades.html.

| Comando | Qué hace |
| --- | --- |
| `npm install` | Instala las librerías (solo la primera vez) |
| `npm run modelo` | Descarga el modelo de voz, 242 MB, si falta |
| `npm run dev` | Abre el juego en http://localhost:5173 |
| `npm test` | Comprueba las reglas, el dado y el puntaje |
| `npm run imprimir` | Vuelve a crear el PDF con los datos actuales (usa Chrome o Edge) |
| `npm run simular` | Juega 300 partidas automáticas por nivel; `npm run simular practica 1000` cambia misión y cantidad |
| `npm run heroe -- ballestera` | Vuelve a crear a un personaje con Blender, en unos 20 segundos. Nombres: `baluarte`, `ballestera`, `cronista` y `velada` |
| `npm run edificios` | Vuelve a crear las casas, el molino, la capilla, la taberna y el mercado con Blender, en unos 20 segundos. `npm run edificios -- texturas` rehace los materiales de todo el pueblo, también los del suelo |
| `npm run arboles` | Vuelve a crear el sauce y los demás árboles con Blender, en unos 10 segundos |
| `npm run gente` | Vuelve a crear a los habitantes del pueblo con Blender, en unos 35 segundos |
| `npm run medir` | Califica las grabaciones de `pruebas/audio` |

## Dónde cambiar cada cosa

- `src/datos/reglas.json`: límites de débil, normal y potente, bonos del d20, daño, acciones básicas, descanso largo, cartas que cuesta resistir un golpe y alcance para gastar elementos.
- `src/datos/palabras.json`: palabras, sílabas y sonidos.
- `src/datos/hechizos.json`: hechizos disponibles.
- `src/datos/cartas.json`: las 8 cartas de cada héroe. Cambiar nombres o números basta ahí; una acción nueva también necesita su texto en `src/reglas/acciones.ts` y su regla en `pruebas/simular.ts`.
- `src/datos/enemigos.json` y `src/datos/misiones.json`: vida y acciones de los enemigos, mapa y refuerzos. `vidaElite` es la vida del enemigo cuando la misión lo marca como `elite`.
- `src/datos/escenarios/junquera.json`: casas, caminos, plazoleta, puestos, habitantes, gallinas, arroyo, vistas y textos de La Junquera. Cada habitante dice quién es (`quien`), qué hace (`hace`) y dónde está; con `ruta` va y viene por esos puntos. `npm test` avisa si algún lugar queda sin paso. Mover o girar un edificio se ve al recargar; si cambias su tamaño o agregas uno, corre `npm run edificios`. Si agregas o cambias un árbol, o mueves un edificio que tenga uno al lado, corre `npm run arboles`: las ramas esquivan los techos.
- `src/datos/simbolos.json`: el símbolo de cada héroe. De ahí lo toman las cartas, las pantallas y la ropa de los modelos; si lo cambias, corre `npm run imprimir` y `npm run heroe` con cada personaje. Nara e Ilyas ya tienen el suyo guardado, sin usar.
- `src/mundo/`: cómo se construye y se ilumina el pueblo. `suelo.ts` tiene el lodo, las rodadas, los charcos y las piedras sueltas; `ambiente.ts`, el agua, los juncos, la hierba y la lluvia; `gente.ts`, cómo se mueven los habitantes y las gallinas; `vista.ts`, la cámara: arriba están la distancia máxima, el ángulo de la vista aérea y la velocidad de la rueda y del giro.
- `arte3d/baluarte.py`, `ballestera.py`, `cronista.py` y `velada.py`: forma, materiales y animaciones de cada personaje. Después de cambiar uno, vuelve a crearlo con `npm run heroe`. Para verlo en Blender, abre su archivo `.blend`; lo que cambies ahí se pierde al volver a crearlo.
- `arte3d/habilidades_baluarte.py`: las posturas y los tiempos de cada carta del Baluarte. Después de cambiarlo, corre `npm run heroe -- baluarte`.
- `src/mundo/habilidades.ts`: lo que pasa alrededor en cada carta: a dónde camina, cuándo saltan chispas, qué hacen los muñecos. `efectos.ts` tiene el fuego, el agua, los escudos y los arcos de voz; `campo.ts`, el patio de práctica. Los segundos de contacto deben coincidir con los del archivo anterior.
- `src/reglas/acciones.ts`: el texto de cada acción, para el PDF y la pantalla de habilidades, y qué animación le toca.
- `arte3d/persona.py`: el cuerpo que comparten la Ballestera, el Cronista y la Velada. `materiales.py` tiene sus telas, cueros y metales, y `taller.py` arma y exporta a los cuatro.
- `arte3d/edificios.py`: forma de las casas, el molino y la capilla. `obra.py` tiene las piezas de construcción (vigas, piedras, techo de paja, ventanas y puertas) y `superficies.py`, las texturas de paja, piedra, yeso, madera, roca, lodo, hierba y corteza. `arboles.py` hace el sauce y los demás árboles.
- `arte3d/taberna.py`: El Plato de Más, con su pasarela, letrero, mástil y lo que hay en cubierta. Se crea con `npm run edificios`. La pasarela va pegada a la barcaza: si mueves una, revisa que siga llegando al muelle. Para cambiar el letrero, edita los textos en `arte3d/letras.mjs`, corre `node arte3d/letras.mjs` y luego `npm run edificios`.
- `arte3d/mercado.py`: los puestos, el pozo, el brasero, los faroles, la banca y la gallina. Se crean con `npm run edificios`.
- `arte3d/aldeanos.py`: los seis habitantes, lo que cargan y sus animaciones. Se crean con `npm run gente`.
- `arte3d/preparar_caras.py`: saca los rostros de las ilustraciones. Solo hace falta repetirlo si cambias una ilustración.
- `src/datos/sonidos.json`: qué sonidos se aceptan como equivalentes, de 0 a 1.

El PDF del lore, en `public/lore`, y las láminas PNG de `public/arte` no se incluyen al publicar (`npm run build`).

Las grabaciones de prueba se llaman `hechizo_caso_voz.wav`, por ejemplo `zarka-tir_bien_Ana.wav`, en 16 kHz, mono y 16 bits.

La voz se califica en el equipo y no se envía a ningún servidor. El registro guarda puntajes y nombres en el navegador, nunca el audio.

## Versiones

El proyecto se guarda con Git. La etapa base es `v0.1.0`.

| Comando | Qué hace |
| --- | --- |
| `git status` | Muestra qué cambió desde la última versión guardada |
| `git add -A` y luego `git commit -m "Qué cambié"` | Guarda los cambios |
| `git log --oneline` | Lista las versiones guardadas |
| `git diff v0.1.0 --stat` | Compara lo actual con la etapa base |

No se guardan `node_modules`, `dist`, el modelo de voz, los archivos `.blend` ni la carpeta `tmp`. En una copia nueva, corre `npm install` y `npm run modelo`; los `.blend` se crean con los comandos de Blender de arriba.
