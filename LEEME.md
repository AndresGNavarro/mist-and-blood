# Mist & Blood

**Creación de escenarios** · [Guía de arte y construcción](arte3d/escenarios/LEEME.md) · [Plano de La Junquera](arte3d/escenarios/junquera.svg) · [Producción y pruebas](arte3d/escenarios/produccion.md) · [Ficha para un mapa nuevo](arte3d/escenarios/ficha.md)

**Mapa completo** · Aléjate con la rueda hasta el tope o junta dos dedos sobre el escenario. Para explorar, sitúa el cursor donde quieras mirar y gira la rueda hacia arriba. En pantalla táctil, separa dos dedos alrededor del punto elegido. Los héroes conservan su ruta. Pulsa **Volver** desde el mapa para recuperar la vista anterior. Abre directamente [La Junquera](http://localhost:5173/index.html?vista=mapa#junquera), [el pueblo con niebla](http://localhost:5173/index.html?vista=mapa#niebla), [La Barcaza](http://localhost:5173/taberna.html?vista=mapa) o [el bosque](http://localhost:5173/bosque.html?vista=mapa).

- **[Camino del bosque](http://localhost:5173/bosque.html?vista=mapa)** · Prueba 3D independiente con dos orillas, claros, seis rivales de muestra y un único puente. [Ficha y controles](arte3d/escenarios/bosque.md) · [Cómo traer un dibujo de otro mapa](arte3d/escenarios/referencias.md) · [Plantilla](arte3d/escenarios/plantilla.svg)
- **Pantalla inicial:** http://localhost:5173, con el pueblo en vivo detrás y dos opciones: «Iniciar» y «Prueba de voz». Con http://localhost:5173/?taller el menú suma las pantallas de trabajo (La Junquera, Camino del bosque y Habilidades), y la taberna y el pueblo muestran sus herramientas: mapa, hexágonos, lugares, personajes, capturas y barras de volumen. Se quedan mientras dure la pestaña; `?taller=no` las quita. Las direcciones con `?vista=` también las muestran. Nada de eso llega a la versión publicada.
- **Pausa:** el botón de la esquina, o Escape, detiene la escena, el narrador y la música. Desde ahí se vuelve al panel de partidas.
- **Partidas:** «Iniciar» abre las partidas guardadas en este navegador. Al crear una se elige su nombre y de dos a cuatro héroes. Se guarda sola en cuatro puntos: al crearla, al llegar a la taberna, al terminar la escena de la taberna y frente a los bandidos. Lo que se abre con una dirección directa, sin pasar por ahí, no guarda nada. Las escenas muestran siempre a los cuatro; en la plazoleta, al terminar el encuentro, quedan solo los elegidos y los bandidos que les tocan.
- **Jugar en línea:** en «Partida nueva» elige «En línea» y comparte el código; los demás entran por «Unirse con un código». Se enciende solo con `npm run dev` y por ahora funciona nada más en este equipo. Para probar con varios jugadores, abre una ventana por cada uno en http://localhost:5173. Las salas de prueba se guardan en `.wrangler/salas`.
- **Prueba de voz:** http://localhost:5173/voz.html. Se elige el micrófono, se ve que la voz llega y se recita «Lengua de fuego»; el Cronista la lanza o se le quiebra. Con `?taller` suma grabaciones, porcentajes y registro; eso no llega a la versión publicada.
- **Documento de diseño:** [GDD](GDD.md), con la visión, el estado de cada parte y las decisiones pendientes. Contiene los secretos de la historia.
- **Reglas vigentes:** [manual 1.41](impresion/manual-de-reglas-1.41.pdf), con conjuros de dos o tres versos y resolución de todo o nada. El [manual 1.6](impresion/manual-de-reglas-1.6.pdf) se conserva como histórico. **La migración desde la versión 1.0 es parcial.** El simulador ya incluye [Fulgor y Eclipse](#probar-fulgor-y-eclipse). `npm run manual` genera el manual 1.0.
- **Fase 1, prueba en papel:** `impresion/prueba-en-papel.pdf`, con reglas, mapa, cartas y fichas de la versión 1.0. Imprimir en tamaño carta, al 100%.
- **La presentación:** al empezar una partida nueva, el narrador cuenta dónde estamos mientras la cámara recorre el pueblo, y termina en la puerta de la taberna. Corre sola; con «Seguir» o un clic se pasa al siguiente texto y con «Saltar la escena» se va directo a la taberna.
- **La Barcaza:** la taberna por dentro, donde empieza la aventura. Se entra al terminar la presentación, o directo en http://localhost:5173/taberna.html. Con «Empezar la historia» se ve la escena de apertura, que dura lo que tardes en leerla y se puede saltar. Al terminar, con «Salir al muelle» se pasa al pueblo.
- **La Junquera:** el primer pueblo en 3D. Se llega al salir de la taberna, o directo en http://localhost:5173/#junquera. Con clic en la barcaza se vuelve a la taberna.
- **Los bandidos:** después de la escena de la taberna, sal al muelle: el pueblo está cubierto de niebla y sin gente. Camina hasta la plazoleta y la banda les sale al paso; al final todos quedan en sus casillas, listos para la primera misión. Para verlo directo: http://localhost:5173/index.html#niebla. El combate todavía no se juega en el navegador.
- **El narrador:** una voz grave y oscura cuenta, con voz y subtítulos, la presentación y lo que pasa en la taberna, al salir al pueblo con niebla y en el encuentro con los bandidos. La escena de la taberna corre sola; con «Avance automático» se cambia a pasarla con clics. En la taberna también tienen voz Mencía y el jefe de los bandidos, que habla detrás de la puerta; los héroes solo se leen.
- En el [patio de habilidades](http://localhost:5173/habilidades.html) puedes probar las dos mitades de cada carta de los cuatro héroes, 64 acciones en total. Usa **Ver hechizos** para recorrer los 14 conjuros desde el héroe elegido. Durante la muestra puedes cambiar la voz, activar la cámara lenta o elegir una carta para detener el recorrido. [Iniciar con voz potente](http://localhost:5173/habilidades.html?muestra=potente#cronista).
- [Probar Effekseer con voz potente](http://localhost:5173/habilidades.html?muestra=piloto#cronista) reproduce Dardo de fuego, Remolino y Traer de vuelta. En **Prueba de efectos**, elige una carta o usa **Ver los 3**. Cambia entre **Original** y **Effekseer** para repetir el hechizo con la misma cámara y voz. Si el motor no carga, el patio conserva los efectos originales.
- En ese mismo patio están los enemigos de la primera misión: el [bandido](http://localhost:5173/habilidades.html#bandido) y su [jefe](http://localhost:5173/habilidades.html#jefe), que usan sus siete habilidades contra los héroes. Su ficha está en `output/Bandidos_mision_1.md`.
- También está [El Farolero](http://localhost:5173/habilidades.html#farolero), el primer monstruo de la niebla. Todavía no tiene reglas: se ven y se oyen sus cinco movimientos. Su ficha está en `output/El_Farolero.md`.
- Y [El Surcador](http://localhost:5173/habilidades.html#surcador), el segundo, con sus cuatro movimientos y sus sonidos. Su ficha está en `output/El_Surcador.md`.
- **Efectos del mazo de Furia:** las nueve cartas del Baluarte y su Erupción ya usan el estilo Estampa. [Pruébalas en el patio](http://localhost:5173/habilidades.html?carta=cosecha#baluarte) y lee la [guía para hacer los de otros héroes](arte3d/efectos/LEEME.md). El estilo que sigue es **El patio responde**: se ve en la [página de propuestas](http://localhost:5173/propuestas.html), estilo C, con cuatro hechizos.
- **Losetas con elementos:** en ese mismo patio, la sección **Losetas** muestra los 6 elementos, los 15 compuestos y cómo se forman. Con los botones de elementos apilas hasta seis compuestos en una casilla, pasas la ronda y gastas el que elijas; «Llenar» pone los seis de una vez. Con seis está llena: lo que cae rebota hasta que baje a cinco.
- Los mazos de la **Ballestera** y la **Velada** ya tienen sus efectos por carta en el patio. Falta incorporarlos a la prueba en papel. Los detalles están en `output/Mazos_Ballestera_y_Velada.md`.

| Comando | Qué hace |
| --- | --- |
| `npm install` | Instala las librerías (solo la primera vez) |
| `npm run modelo` | Descarga el modelo de voz, 242 MB, si falta |
| `npm run dev` | Abre el juego en http://localhost:5173 |
| `npm test` | Comprueba reglas, voz, rutas, cámara, materiales, niebla y escenas, entre otros sistemas |
| `node arte3d/escenarios/plano.mjs` | Regenera el plano de referencia de La Junquera. Con `--comprobar` verifica si coincide con los datos actuales sin modificarlo |
| `npm run web` | Compila la versión para amigos: el juego en `dist-web`, sin las pantallas de trabajo, y en `dist-r2` el modelo de voz y su motor |
| `npm run entrar` | Conecta este equipo con tu cuenta de Cloudflare (solo la primera vez) |
| `npm run publicar` | Compila esa versión y la sube a Cloudflare: **queda a la vista de cualquiera que tenga la dirección** |
| `npm run imprimir` | Vuelve a crear el PDF con los datos actuales (usa Chrome o Edge) |
| `npm run manual` | Regenera el [manual legado 1.0](impresion/manual-de-reglas.pdf) con los datos actuales. No genera ni modifica el manual vigente 1.41 |
| `npm run simular` | Juega 300 partidas automáticas por nivel; `npm run simular bandidos 1000` cambia misión y cantidad (`bandidos`, `practica` o `altar`), y `npm run simular altar 300 baluarte,velada`, la pareja |
| `npm run heroe -- ballestera` | Vuelve a crear a un personaje con Blender, en unos 20 segundos; la Velada tarda poco más de un minuto. Nombres: `baluarte`, `ballestera`, `cronista` y `velada`. Para los enemigos, `npm run heroe -- bandidos bandido` y `npm run heroe -- bandidos jefe`; después corre `npm run pintar -- bandido jefe`. Para El Farolero, `npm run heroe -- farolero`, que tarda unos 45 segundos, y `npm run pintar -- farolero`; para El Surcador es igual, con `surcador` |
| `npm run edificios` | Vuelve a crear las casas, el molino, la capilla, la taberna, el mercado y los barrios nuevos con Blender, en unos 30 segundos. `npm run edificios -- texturas` rehace los materiales de todo el pueblo, también los del suelo |
| `npm run arboles` | Vuelve a crear el sauce y los demás árboles con Blender, en unos 10 segundos |
| `npm run paisaje` | Regenera la humedad, las zonas de vegetación, las lajas, las raíces de la niebla y el desgaste de la taberna con FastNoise Lite. Con `npm run paisaje -- --materiales` exporta también los [materiales de piedra y roble](arte3d/materiales/LEEME.md) desde Material Maker |
| `npm run gente` | Vuelve a crear a los habitantes del pueblo con Blender, en unos 35 segundos |
| `npm run interior` | Vuelve a crear el interior de la taberna con Blender, en unos 20 segundos. `npm run interior -- borrador` lo hace más rápido, con sombras menos finas |
| `npm run parroquianos` | Vuelve a crear a la gente de la taberna y lo que hace, en unos 40 segundos |
| `npm run sentados` | Vuelve a crear la postura sentada de los cuatro héroes, en unos 5 segundos. Córrelo si cambias el esqueleto de un héroe |
| `npm run apertura` | Vuelve a crear los gestos de la escena de apertura, en unos 10 segundos. Córrelo si cambias el esqueleto de un héroe o a la gente de la taberna |
| `npm run sonidos` | Vuelve a crear por código los sonidos de las escenas: el mazo, la campana que se rompe, la ventana, el aire, el acero, los toquidos, el asta y el silbido del jefe |
| `npm run narrador` | Graba con ElevenLabs la voz de los textos del narrador que cambiaron o son nuevos. Necesita internet y la clave en `.env`, y gasta créditos: todos los textos juntos, unos 850. Mientras un texto no tenga voz, sale solo como subtítulo |
| `npm run capas` | Hace con ElevenLabs las tomas que falten de los sonidos de las habilidades. Necesita internet y la clave en `.env`, y gasta créditos. Con `-- nivelar` solo vuelve a cortarlas y emparejarlas, sin gastar |
| `npm run narrador -- otra "parte del texto"` | Vuelve a grabar una frase, si no te convence cómo quedó |
| `npm run narrador -- todo` | Vuelve a grabar todos los textos, por ejemplo al cambiar de voz |
| `npm run narrador -- local` | Lo mismo con la voz anterior, el anciano, sin internet ni créditos. Acepta `otra "parte del texto"` y `muestras` |
| `npm run pintar` | Vuelve a pintar las texturas de tinta del pueblo y las de los personajes, en alrededor de un minuto. `npm run pintar -- piedra baluarte` hace solo esas. Córrelo después de cambiar las texturas de los edificios o de volver a crear a un héroe |
| `npm run cancion -- portada musica/suno/portada.mp3` | Prepara una canción de Suno para el juego: la recorta para que se repita sin corte e iguala su volumen. También con `pueblo` y `patio` |
| `npm run musica` | Vuelve a componer por código las piezas que todavía no tienen canción de Suno |
| `npm run cartas` | Abre la wiki de cartas de Gloomhaven, nuestra [referencia para los números](GDD.md#wiki-de-cartas-y-números-de-referencia). Necesita Python y la carpeta `dataGloomGames` junto a la de este proyecto |
| `npm run medir` | Califica las grabaciones de `pruebas/recitados`. Las de `pruebas/audio` son del léxico anterior |
| `node pruebas/grabar_latin.ts` y `node pruebas/medir_latin.ts` | Recitan los conjuros con las voces de Windows, bien y con errores, y miden si el juego los distingue |

## Probar Fulgor y Eclipse

En las primeras misiones todavía no hay luz ni oscuridad. Para probar ambos terrenos en PowerShell, este ejemplo coloca Fulgor bajo el Baluarte y Eclipse bajo un Eco al empezar la primera ronda. Las coordenadas son `[x, y]` y empiezan en cero.

```powershell
$anterior = $env:CAMBIOS
try {
  $env:CAMBIOS = '{"terrenos":[{"casilla":[0,4],"elementos":["luz","fuego"]},{"casilla":[6,2],"elementos":["luz","oscuridad"]}]}'
  node pruebas/simular.ts practica 10 -v
} finally {
  $env:CAMBIOS = $anterior
}
```

Con `-v` se ven los estados recibidos al formarse el terreno o al entrar y los resultados del d20 por partida. Fulgor da Bendición (18, 19 o 20) y Eclipse da Maldición (1, 2 o 3). Cada estado dura hasta la siguiente tirada. Si coinciden, se anulan. Renovar un terreno no vuelve a dar el estado. Las reglas del simulador están en `pruebas/terrenosSimulador.ts` y usan las combinaciones de `src/datos/vigente` para estos dos terrenos.

## Dónde cambiar cada cosa

El manual vigente es 1.41. Los datos de la versión 1.0 siguen en uso junto con las reglas que ya se han migrado. Sincronizarlos requiere adaptar las reglas del juego, la recitación y sus pruebas; cambiar solo los datos o el número de versión no basta.

- `src/datos/reglas.json`: límites de débil, normal y potente, resultados del d20, bono de voz, daño, acciones básicas, descansos, herida, veneno, cartas que cuesta resistir un golpe y alcance para gastar elementos.
- `src/datos/palabras.json`: palabras, sílabas y sonidos. Al cambiar una, graba ejemplos en `pruebas/recitados` y corre `npm run medir` para ver si el juego la distingue.
- `src/voz/latin.ts`: separa en sílabas la guía de lectura de los conjuros. `src/voz/recitado.ts`: decide hasta qué verso se llegó o dónde se quebró; ahí están los límites.
- `src/datos/combinaciones.json` y `src/datos/estados.json`: qué forman los elementos al juntarse y qué hace cada estado. Las reglas están en `src/reglas/elementos.ts` y `src/reglas/estados.ts`.
- `src/datos/vigente`: reglas del manual que se incorporan al juego por etapas. `combinaciones.json` tiene las 15 mezclas, con su texto y sus números, y `pila`: cuántos compuestos caben en una casilla y en qué orden actúan (las reglas están en `src/reglas/losetas.ts`); `conjuros.json`, el daño y el escudo por verso; `estados.json`, Bendición (solo 18, 19 o 20) y Maldición (solo 1, 2 o 3) para la siguiente tirada del d20 en `src/reglas/estados.ts`, y `botin.json`, cómo se toman las monedas y los cofres (`contenido` está vacío porque falta decidirlo). Al cambiar una regla, edita también el GDD: `npm test` avisa si las combinaciones, los números por verso o los resultados permitidos del d20 no coinciden.
- `src/datos/hechizos.json`: hechizos disponibles.
- `src/datos/cartas.json`: las 8 cartas de cada héroe. Cambiar nombres o números basta ahí; una acción nueva también necesita su texto en `src/reglas/acciones.ts` y su regla en `pruebas/simular.ts`.
- `src/datos/enemigos.json` y `src/datos/misiones.json`: vida y acciones de los enemigos, mapa y refuerzos. `niveles` guarda los números de cada enemigo, normal y élite, en los niveles de misión 0 a 7. Sus acciones están escritas para el normal en nivel 1. `vida`, `vidaElite` y `vidaPorHeroe` repiten la vida de nivel 1; si cambias una, cambia también la tabla. En cada misión, `con` dice qué sale en esa casilla con 2, 3 o 4 héroes: `normal`, `elite` o nada si falta el número. `src/reglas/misiones.ts` hace las cuentas. `src/reglas/enemigos.ts` escribe el texto de cada acción y dice qué animación le toca.
- `src/datos/heroes.json`: nombre y vida de cada héroe. `inmune` lista los terrenos que no le hacen daño; hoy solo la tiene el Baluarte, con la Lava.
- `src/datos/niveles.json`: experiencia para cada nivel, ajuste por dificultad y, por nivel de la misión, oro, daño de las trampas y experiencia al ganar. La vida de cada héroe por nivel está en `vidaPorNivel`, dentro de `src/datos/heroes.json`. Los cálculos están en `src/reglas/niveles.ts`; el juego todavía no los usa.
- `src/datos/escenarios/junquera.json`: casas, caminos, plazoleta, puestos, huertas, habitantes, gallinas, arroyo, vistas y textos de La Junquera. `pasarelas` son los muelles que se pueden pisar y `guirnalda`, una cuerda de farolitos entre dos puntos. Cada habitante dice quién es (`quien`), qué hace (`hace`) y dónde está; con `ruta` va y viene por esos puntos. `npm test` avisa si algún lugar queda sin paso. Mover o girar un edificio se ve al recargar; si cambias su tamaño o agregas uno, corre `npm run edificios`. Si agregas o cambias un árbol, o mueves un edificio que tenga uno al lado, corre `npm run arboles`: las ramas esquivan los techos.
- `src/datos/escenarios/taberna.json`: el cuarto, los muebles, dónde se sienta cada héroe, la gente, el gato y las luces de la taberna. Si mueves un mueble, un asiento o a alguien sentado, corre `npm run interior`; los demás cambios se ven al recargar.
- `src/datos/escenas/presentacion.json`: la presentación. Cada momento tiene su `texto` y una o más `tomas`: la cámara va de `de` a `a` en lo que tarda la voz. Con dos tomas, `corte` es en qué parte del texto se cambia (0.5 es a la mitad); con más, es una lista. `puesta` es lo que ocurre en la toma: todas están en `src/mundo/puestas.ts`. `pareja` hace que la cámara avance sin frenar y `ambiente` elige el sonido de fondo; `pausa`, los segundos de silencio al final; `tope`, cuánto se aleja la cámara en un celular; `despeja`, a cuántos metros de la cámara no puede haber nadie, y `musica`, qué canción empieza ahí. Si cambias un texto, corre `npm run narrador`.
- `src/datos/escenas/apertura.json`: la escena que arranca la historia, momento por momento. `texto` es lo que se lee; con `quien`, sale sobre su cabeza. `toma` coloca la cámara: hacia dónde mira, giro, altura en grados y distancia en metros; `entra` es lo que avanza mientras se lee. `pasa` dice qué ocurre. Los textos se cambian ahí y se ven al recargar.
- `src/datos/escenas/encuentro.json`: el encuentro con los bandidos. `cerca` es a cuántas casillas del jefe empieza; `heroes`, `jefe` y `bandidos`, de qué casilla sale cada quien y en cuál queda; `tomas`, las cuatro cámaras. Cuántos enemigos hay sale de `misiones.json`.
- `camino` y `narracion`, en `encuentro.json`: lo que cuenta el narrador. En `camino`, `faltan` es a cuántas casillas de la plazoleta sale cada texto; en `narracion` hay uno por toma, y la toma dura lo que tarde en leerse.
- `frases`, en `taberna.json` y en `junquera.json`: lo que se lee al poner el puntero sobre alguien. `dice` es en voz alta y `piensa`, un pensamiento. Cada quien necesita `nombre` y al menos dos frases de hasta 76 letras. La ventanita está en `src/mundo/frases.ts` y `src/frases.css`.
- `tras`, en `taberna.json`: lo que dice o piensa cada quien después de la escena, cuando ya entró la niebla.
- `portada`, dentro de `junquera.json`: dónde se para cada héroe y desde dónde se ve. `ancha` es para computadora y `alta`, para celular. El estandarte solo aparece ahí. El menú está en `index.html`; lo que hace, en `src/portada.ts`, y cómo se ve, en `src/portada.css`.
- **Campanario negro (3A)**. El juego y la entrada usan `public/titulo.webp`. Se regenera con `node arte3d/titulo/titulo.mjs` desde el [original transparente de impresión](output/Logotipos/Belforte/3A-campanario-negro.png). El icono de pestaña y el separador de las cartas usan el campanario simplificado de `public/logo.svg`. Para actualizar las cabeceras de los mazos vuelve a ejecutar `node impresion/baluarte/generar.mjs`.
- `src/mundo/belforte.ts`: Belforte, la ciudad de la campana rota: muralla, casas, catedral, viaductos, grieta, niebla y cuervos. El cielo rojo con sus rayos está en `src/mundo/tormenta.ts`. Los dos se ven en la portada y desde el pueblo. Qué tan lejos queda la ciudad se cambia en `src/mundo/pueblo.ts` (`lejos.position`); cuánta niebla la rodea, en `neblina` y `vapor`, dentro de `belforte.ts`.
- `musica/suno/`: las canciones originales, hechas en Suno; de dónde salió cada una está en `musica/prompts_suno.md`. **Se generaron con el plan gratuito, que no incluye derechos comerciales:** antes de vender el juego hay que resolverlo.
- `musica/componer.py`: la primera versión de la música, hecha por código. Hoy solo se usa en el patio. Tiene las melodías, los acordes y el volumen de cada instrumento. Las notas se escriben como «D4 1.5» (re, tiempo y medio). `instrumentos.py` tiene cómo suena cada uno. Después de cambiar algo, corre `npm run musica`. No usa grabaciones de nadie.
- `src/reglas/sala.ts`: las reglas de una sala (quién entra, qué héroe toma, a quién se espera). `src/sala.ts` es la conexión desde el juego y el letrero del grupo.
- `servidor/salas.ts`: las salas en Cloudflare, detrás del candado. `servidor/enchufar.ts` y `servidor/local.jsonc` las encienden al desarrollar.
- `src/musica.ts`: cómo se repite y se funde la música, y la mezcla fija del juego (`MEZCLA`). Las barras de volumen solo salen en las pantallas de trabajo, y lo que se elija ahí no cambia el juego. La prueba de voz no lleva música, para que no entre por el micrófono.
- `src/datos/simbolos.json`: el símbolo de cada héroe. De ahí lo toman las cartas, las pantallas y la ropa de los modelos; si lo cambias, corre `npm run imprimir` y `npm run heroe` con cada personaje. Nara e Ilyas ya tienen el suyo guardado, sin usar. `banda` es la marca de los bandidos; en su ropa se dibuja aparte, en `arte3d/bandidos.py`.
- `src/mundo/`: cómo se construye y se ilumina el pueblo. `suelo.ts` tiene el lodo, las rodadas, los charcos y las piedras sueltas; `ambiente.ts`, el agua, los juncos, la hierba y la lluvia; `gente.ts`, cómo se mueven los habitantes y las gallinas; `vista.ts`, la cámara: arriba están la distancia máxima, el ángulo de la vista aérea y la velocidad de la rueda y del giro.
- `src/mundo/taberna.ts`: la escena de la taberna: luz del hogar, velas, lago, y cómo se levantan, caminan y se sientan los héroes. `src/reglas/taberna.ts` dice qué casillas están libres.
- `src/mundo/apertura.ts`: lleva la escena: la cámara, quién habla y lo que hace cada persona. `src/mundo/animo.ts` cambia la luz: apaga las velas, cierra la niebla y enciende el acero, que la aparta a su alrededor.
- `src/mundo/niebla.ts` cubre el pueblo de niebla, apaga las velas y abre un claro alrededor del acero de cada héroe. `src/mundo/invasion.ts` hace avanzar las raíces desde el puente, marchita los juncos y oscurece el agua. Puedes [comparar seis vistas de la aldea](output/La-Junquera.html#niebla). `src/mundo/encuentro.ts` lleva la escena de los bandidos, `src/mundo/recorrido.ts` se ocupa de la presentación y `src/mundo/encuadre.ts` coloca la cámara de todas las escenas.
- `src/mundo/campanario.ts`: la campana de la capilla: forma, bronce pintado y yugo.
- `src/narrador.ts`: escribe los subtítulos, calcula cuánto dura cada uno y, si hay grabación en `public/voces`, la dice mientras baja la música. `src/datos/voces.json` lista las grabaciones y sus segundos; lo escribe `npm run narrador`.
- `narrador/grabar.mjs`: graba con ElevenLabs. Ahí se eligen el modelo, la voz del narrador y, en `PERSONAJES`, la de cada personaje. Con `puerta: true` una voz suena detrás de una puerta, y su original se guarda en `narrador/originales`. `tonos.json` dice cómo se actúa cada frase (susurro, tensión, pausas) sin cambiar el subtítulo; si cambias un texto, cámbialo también ahí. `acabar.py` quita los silencios y empareja el volumen con el programa de voz de `Documentos/lengua-arcana-voz`.
- `src/mundo/puestas.ts`: lo que pasa en cada toma de la presentación y en qué segundo suena cada cosa. `src/mundo/paraje.ts` es el camino de la cuerda, con su niebla y las criaturas que acechan al fondo (`ACECHAN`: dónde están y cuándo salen); queda lejos del pueblo y solo se dibuja en sus tomas. `src/mundo/viajeros.ts` mueve a quienes caminan con farol. `src/mundo/criaturas.ts` dibuja las criaturas de la niebla como sombras planas, sin modelo: mueve las piezas del contorno de cada lámina, que están en `src/datos/criaturas.json`.
- `src/datos/efectos.json`: los efectos y los ambientes de la presentación. `pide` es lo que se le pide a ElevenLabs, en inglés; `segundos`, cuánto dura; `desde`, cuánto se salta al empezar, y `fuerza`, el volumen de un ambiente. `npm run efectos` hace los que faltan y `npm run efectos -- otra campana` repite uno. **Cada segundo cuesta 40 créditos.** Los termina `narrador/nivelar.py`.
- `src/datos/capas.json`: los sonidos de las habilidades. `pide` es lo que se le pide a ElevenLabs para cada toma y `usa`, las que suenan: el juego las turna para que un golpe no se oiga igual dos veces. `corte` son sus límites grave y agudo, en hercios. Con `de` en vez de `pide`, la capa sale de un sonido que ya está en `public/sonidos` y no cuesta. Los originales quedan en `tmp/capas`. `src/mundo/pool/sonido.ts` dice qué suena en cada momento de cada carta y cuánto suman el nivel y la Furia. Un golpe grande siempre lleva carga, un instante de silencio, ataque, caída del grave y cola larga; lo pequeño suena bajo a propósito, para que haya contraste. El eco, la mezcla y el volumen de **Efectos** están en `src/musica.ts`. Un momento nuevo del pool necesita su sonido: `pruebas/sonido.test.ts` avisa si falta.
- `narrador/grabar.py`: la voz anterior. Graba copiando la de `narrador/anciano.flac`, el final de la muestra elegida. Usa Qwen3-TTS (gratis, licencia Apache 2.0) en tu tarjeta de video y sin internet; el programa y sus dos modelos están en `Documentos/lengua-arcana-voz`, fuera del juego. `VOCES` describe a los tres narradores que se compararon.
- `src/mundo/tinta.ts`: el estilo ilustrado del pueblo (luz por escalones, contornos y huecos en los techos). `luces.ts` lleva las lámparas; `grupo.ts`, los colores, las proporciones y el ataque de cada héroe; `ataques.ts`, el rastro de sus golpes; `vista.ts`, la cámara de juego. Las luces de color se colocan en `luces`, dentro de `junquera.json`.
- `arte3d/baluarte.py`, `ballestera.py`, `cronista.py` y `velada.py`: forma, materiales y animaciones de cada personaje. Después de cambiar uno, vuelve a crearlo con `npm run heroe`. Para verlo en Blender, abre su archivo `.blend`; lo que cambies ahí se pierde al volver a crearlo. Las medidas del cuerpo, las placas, la capa y la maza del Baluarte están en `arte3d/armadura_baluarte.py`; su lámina es `arte3d/referencias/heroes/baluarte.webp`. Si cambias sus articulaciones, corre también `npm run sentados` y `npm run apertura`.
- Para crear o corregir un personaje o un monstruo desde una lámina, usa la skill `lengua-arcana-3d`: en Claude Code, `/lengua-arcana-3d`; en Codex, `$lengua-arcana-3d`. Todo está en [arte3d/skills/lengua-arcana-3d](arte3d/skills/lengua-arcana-3d/SKILL.md), con guías para [leer la lámina](arte3d/skills/lengua-arcana-3d/references/lamina.md), [modelar personas](arte3d/skills/lengua-arcana-3d/references/modelado.md), [modelar criaturas](arte3d/skills/lengua-arcana-3d/references/criaturas.md) y [hacer sus sonidos](arte3d/skills/lengua-arcana-3d/references/sonidos.md). Sus herramientas amplían la lámina, arman solo una parte del modelo, la comparan con la imagen, toman fotos dentro del juego, calculan los créditos de los sonidos antes de gastarlos y crean un visor sin conexión.
- La Ballestera se basa en `arte3d/referencias/heroes/ballestera.webp`. La cara, el pelo y la capucha están en `arte3d/figura_ballestera.py`. En `arte3d/equipo_ballestera.py` se modelan las manos sobre la ballesta y los cuatro diapasones del carcaj. La cuerda y el virote se animan en `arte3d/ballestera.py`.
- El rostro y las manos del Cronista se modelan en `arte3d/figura_cronista.py`. El libro, la cadena, los sellos y los aros están en `arte3d/grimorio_cronista.py`. La lámina está en `arte3d/referencias/heroes/cronista.webp`. Para regenerar el modelo y su textura, corre `npm run heroe -- cronista` y luego `npm run pintar -- cronista`. Si cambias las articulaciones o cómo se recoge la ropa al sentarse, corre también `npm run sentados` y `npm run apertura`.
- El rostro, el cabello y las manos de la Velada están en `arte3d/figura_velada.py`; el velo, el vestido, la faja y las mangas, en `arte3d/telas_velada.py`, y el incensario, en `arte3d/incensario_velada.py`. Su lámina es `arte3d/referencias/heroes/velada.webp`. `arte3d/inercia.py` calcula el peso del velo y de la cadena al exportar, y el resultado queda guardado en cada animación: el juego no simula nada. En las posturas, `cuelga` es hacia dónde lleva la mano al incensario; casi a plomo, cae solo. Para regenerarla, corre `npm run heroe -- velada`, que tarda poco más de un minuto, y luego `npm run pintar -- velada`. Si cambias sus articulaciones, corre también `npm run sentados` y `npm run apertura`.
- `arte3d/habilidades_<héroe>.py` define las posturas y los tiempos de cada carta. Después de cambiar uno, corre `npm run heroe -- <héroe>`. En `posturas.py`, la función `voces` crea las tres versiones de cada hechizo según la voz (débil, normal y potente).
- En `src/mundo/`, los guiones del Baluarte están en `habilidades.ts`, los del Cronista en `habilidades_cronista.ts` y los de la Ballestera y la Velada en `guiones.ts`. Sincroniza los contactos con el gesto de Blender. `campo.ts` coordina el patio y `fuerza.ts` ajusta la carga y el impacto según la voz.
- Los cinco proyectos de partículas se editan directamente con [Effekseer 1.80.8](https://github.com/effekseer/Effekseer/releases/tag/1808) en `public/effekseer/`. El Dardo usa `cometa.efkefc` para el vuelo y `pira.efkefc` para el impacto. Remolino usa `marea.efkefc` para la corriente y `rocio.efkefc` en cada blanco. Traer de vuelta usa `anima.efkefc` junto con las alas. Conserva la carpeta relativa `texturas/` al guardarlos. `src/mundo/piloto.ts` carga la distribución WebGL local de `runtime/` (licencia MIT) y comparte la cámara, la profundidad y el tiempo del patio.
- `sellos.ts` dibuja cada forma arcana (tir, oma y vanu) con el emblema del héroe y levanta las runas hacia la mano o el arma. `estelas.ts` traza vuelos y corrientes en 3D. `utileria.ts` anima cuerdas, cadenas, abrojos y naipes.
- `efectos.ts` gestiona las partículas, las luces, el fuego, el agua, el humo y los escudos. En `materia.ts`, `huella` deja una marca en el punto de contacto, `brote` levanta el frente del impacto y `alas` y `polillas` animan los efectos de la Velada. Todas estas marcas son temporales y se limpian al cambiar de carta.
- `src/reglas/acciones.ts`: el texto de cada acción, para el PDF y la pantalla de habilidades, y qué animación le toca.
- `arte3d/bandidos.py`: el bandido y su jefe. La cabeza y las manos del bandido están en `figura_bandido.py`; su ropa, su equipo y su podón, en `ropa_bandido.py`. Los del jefe, en `figura_jefe.py` y `ropa_jefe.py`. Sus posturas y tiempos están en `habilidades_bandidos.py`; lo que pasa en el patio con cada habilidad, en `src/mundo/guiones_bandidos.ts`.
- `arte3d/farolero.py`: El Farolero. Sus posturas y tiempos están en `habilidades_farolero.py`; lo que hace en el patio, en `src/mundo/guion_farolero.ts`, la luz de su farol, en `src/mundo/farol.ts`, y cómo suena, en `src/mundo/sonido_farolero.ts`, con las capas `bestia_` de `capas.json`. El bandido suena desde `src/mundo/sonido_bandido.ts`, con las capas `ladron_`, y su jefe, desde `src/mundo/sonido_jefe.ts`, con las `jefe_`. El Surcador está hecho igual que El Farolero: `arte3d/surcador.py`, `habilidades_surcador.py`, `src/mundo/guion_surcador.ts`, donde también se dibujan sus surcos, y `src/mundo/sonido_surcador.ts`, con las capas `surca_`. `src/mundo/movimientos.ts` junta los movimientos de todas las criaturas. `arte3d/esculpir.py` tiene lo que sirve para cualquier criatura: hueso y piel de una sola pieza, plumas y mechones.
- `arte3d/persona.py`: el cuerpo que comparten la Ballestera, el Cronista, la Velada y los bandidos. `materiales.py` tiene sus telas, cueros y metales, y `taller.py` arma y exporta a todos.
- `arte3d/edificios.py`: forma de las casas, el molino y la capilla. `obra.py` tiene las piezas de construcción (vigas, piedras, techo de paja, ventanas y puertas) y `superficies.py`, las texturas de paja, piedra, yeso, madera, roca, lodo, hierba y corteza. `arboles.py` hace el sauce y los demás árboles.
- `arte3d/pintar.py`: los colores y las líneas de tinta de cada textura. Los colores de cada material están en su lista de tonos, del más oscuro al más claro.
- `arte3d/taberna.py`: La Barcaza, con su pasarela, letrero, mástil y lo que hay en cubierta. Se crea con `npm run edificios`. La pasarela va pegada a la barcaza: si mueves una, revisa que siga llegando al muelle. Para cambiar el letrero, edita los textos en `arte3d/letras.mjs`, corre `node arte3d/letras.mjs` y luego `npm run edificios`.
- `arte3d/barrio.py`: las casonas de piso alto, la cordelería, los palafitos, el ahumadero y la atalaya; también el horno, los huertos, el espantapájaros, los cuervos y lo que cada casa guarda contra sus muros. Se crean con `npm run edificios`.
- `arte3d/mercado.py`: los puestos, el pozo, el brasero, los faroles, la banca y la gallina. Se crean con `npm run edificios`.
- `arte3d/aldeanos.py`: los seis habitantes, lo que cargan y sus animaciones. Se crean con `npm run gente`.
- `arte3d/interior.py`: la taberna por dentro, abierta por el lado de la cámara. Toma las medidas de `taberna.json`.
- `arte3d/parroquianos.py`: Mencía (diseño provisional), el músico, la cordelera y el marinero, más los vecinos de `aldeanos.py`, y lo que hace cada quien en la taberna. `sentados.py` sienta a los héroes y `sentarse.py` acomoda la ropa sobre las piernas.
- `arte3d/apertura.py`: los gestos de la escena, como asustarse, asomarse a la ventana, tapar el acero o acercarse a Mencía en la puerta. `musica/sonidos.py` crea los sonidos.
- Las láminas de los modelos van en `arte3d/referencias`, dentro de `heroes`, `enemigos` o `lugares`. En `anteriores` están las que ya no son vigentes. De ahí sale todavía el casco del Baluarte. `public/arte` es solo para las imágenes que muestran el juego y los PDF.
- `arte3d/preparar_caras.py`: saca los rostros de las ilustraciones anteriores. Solo hace falta repetirlo si cambias una ilustración.
- `arte3d/rectificar_escudo.py`: saca el relieve del escudo de `referencias/heroes/heroes(2).png`. Necesita SciPy, que ya viene en el entorno del narrador. Después corre `npm run heroe -- baluarte` y `npm run pintar -- baluarte`.
- `src/datos/sonidos.json`: qué sonidos se aceptan como equivalentes, de 0 a 1.

El PDF del lore, en `public/lore`, y cualquier PNG de `public/arte` no se incluyen al compilar (`npm run build` y `npm run web`).

Al compilar, `arte3d/comprimir.ts` reduce los personajes con meshoptimizer: de 65 a 38 MB, con los mismos triángulos, texturas y animaciones. Los originales de `public/heroes` no cambian, porque `npm run pintar`, Blender y los visores los leen tal cual; tampoco hace falta un paso más al volver a exportar. Quien cargue un personaje en el juego debe usar `cargarModelo`, de `src/mundo/modelo.ts`, que lee las dos versiones. No cuantices las posiciones: los efectos de manos y armas saldrían a un metro de su lugar.

Las grabaciones de prueba se llaman `hechizo_caso_voz.wav`, por ejemplo `zarka-tir_bien_Ana.wav`, en 16 kHz, mono y 16 bits.

La voz se califica en el equipo y no se envía a ningún servidor. El registro guarda puntajes y nombres en el navegador, nunca el audio.

## Publicar en la web

**En pausa desde el 27 de diciembre de 2026:** la dirección pública está apagada y nada se borró. Para reactivarla: `npm run entrar`, `npm run invitar Nombre` por cada persona, cambia `"workers_dev"` a `true` en `wrangler.jsonc` y corre `npm run publicar`. Mientras siga en pausa, ese comando sube los archivos, pero nadie puede verlos.

La dirección del juego es https://mist-and-blood.mist-and-blood.workers.dev. Se publica en Cloudflare desde este equipo, sin GitHub. Todo pedido pasa primero por `servidor/juego.ts`, que pide el código de invitación. El modelo de voz (230 MiB) y su motor (25.6 MiB) pasan del límite de 25 MiB por archivo, así que se guardan en R2, el almacén de Cloudflare, y los entrega `servidor/voz.ts`. La configuración está en `wrangler.jsonc` y las cabeceras, en `servidor/juego.ts`.

1. `npm run entrar` abre el navegador para autorizar la cuenta. Solo hace falta la primera vez.
2. También una sola vez: activa R2 en el panel de Cloudflare y crea el almacén con `node --use-system-ca node_modules/wrangler/bin/wrangler.js r2 bucket create mist-and-blood-voz`.
3. `npm run invitar:local Prueba`, `npm run web`, `node servidor/subir.mjs --local` y `npx wrangler dev` muestran en http://localhost:8787 lo mismo que se va a publicar, con un R2 de prueba en este equipo.
4. `npm run publicar` lo sube y muestra la dirección. A R2 solo sube lo que falte o haya cambiado.

### Qué se incluye

Solo `index.html`, `taberna.html`, `junquera.html` y `voz.html`. Quedan fuera el patio de habilidades, el camino del bosque, los modelos del Farolero y del Surcador, la música del patio y Effekseer. La lista está al inicio de `vite.config.ts` (`PAGINAS` y `SOLO_TALLER`). Si una pantalla pública empieza a usar algo de ahí, sácalo de la lista o esa pantalla fallará solo al publicarla. `npm run build` sí compila todo.

### Mensaje para invitar

> Te invito a probar Mist & Blood: https://mist-and-blood.mist-and-blood.workers.dev
> Tu código personal es ______. No lo compartas, es solo tuyo.
> Entra desde una computadora, con Chrome o Edge y audífonos. Para la prueba de voz necesitas micrófono; la primera vez descarga unos 260 MB.
> Para jugar juntos, uno crea la partida «En línea» y comparte el código de la sala. Los demás entran por «Unirse con un código».
> Todavía no hay combate: la historia llega hasta el encuentro con los bandidos.

### Invitaciones

Solo entra quien tiene un código. Cada persona recibe el suyo, y su navegador la recuerda 30 días.

| Comando | Qué hace |
| --- | --- |
| `npm run invitar Ana` | Crea el código de Ana y lo muestra una sola vez. Si ya tenía uno, lo cambia y el anterior deja de servir |
| `npm run invitar:quitar Ana` | Le quita el acceso de inmediato |
| `npm run invitar` | Muestra a quién se invitó |
| `npm run invitar:subir` | Vuelve a enviar las invitaciones a Cloudflare, si falló el envío |

- Sin código no se entrega ningún archivo, solo la entrada con el nombre y el icono. Si faltan las invitaciones en Cloudflare, no entra nadie.
- La lista vive en `.dev.vars`, en este equipo, y en Cloudflare como el secreto `CANDADO`. Guarda huellas, no los códigos. Git no la incluye: si cambias de equipo, copia ese archivo.
- Quitar a alguien corta sus visitas nuevas, pero no borra lo que su navegador ya descargó. Tampoco impide que comparta su código: si pasa, cámbiaselo.
- `"run_worker_first": true` en `wrangler.jsonc` es lo que hace pasar todo por la puerta. No lo quites.

### Costos y topes

- **Costos:** todo cabe en la capa gratuita. El plan gratuito de Workers se detiene al llegar a 100,000 pedidos al día, unos 3 millones al mes, sin cobrar. Con el candado cuenta cada archivo: una visita nueva hasta la taberna gasta unos 170, así que alcanza para cientos al día. Al llegar al tope el juego deja de abrir hasta el día siguiente. Por ahí pasan todas las lecturas de R2, que regala 10 millones y 10 GB; aquí se usan 0.27 GB.
- **Candados:** R2 no tiene un tope propio, solo alertas por correo, en **Billing > Billable usage > Budget alerts**. Para que el tope de Workers siga protegiendo, no contrates su plan de pago sin poner antes un límite en **Billing > Spend limits**, y no abras el acceso público del almacén.
- `npm run web` se detiene con un aviso si algún otro archivo pasa de 25 MiB.
- `npm run entrar` y `npm run publicar` usan los certificados de Windows (`--use-system-ca`), porque Norton revisa las conexiones seguras con uno propio y Node lo rechaza con `UNABLE_TO_VERIFY_LEAF_SIGNATURE`.

## Referencias de diseño

- **Gloomhaven**, *Rule Book_2P V9* (manual oficial; PDF `Rule Book_2P V9 (1) (1).pdf`, guardado fuera del repositorio). Es una referencia para estudiar y adaptar mecánicas a Mist & Blood; no sustituye al [manual vigente 1.41](impresion/manual-de-reglas-1.41.pdf). Documenta las adaptaciones con reglas y redacción propias; no copies al repositorio el PDF, sus textos, ilustraciones ni diagramas.

## Versiones

El proyecto se guarda con Git. La etapa base es `v0.1.0`.

| Comando | Qué hace |
| --- | --- |
| `git status` | Muestra qué cambió desde la última versión guardada |
| `git add -A` y luego `git commit -m "Qué cambié"` | Guarda los cambios |
| `git log --oneline` | Lista las versiones guardadas |
| `git diff v0.1.0 --stat` | Compara lo actual con la etapa base |

No se guardan `node_modules`, `dist`, `dist-web`, `dist-r2`, el modelo de voz, los archivos `.blend` ni la carpeta `tmp`. En una copia nueva, corre `npm install` y `npm run modelo`; los `.blend` se crean con los comandos de Blender de arriba.
