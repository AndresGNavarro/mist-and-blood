# Cartas del Baluarte

El [Cronista](../cronista/LEEME.md) usa este mismo editor. Un héroe puede cambiar además el fondo, la letra y el metal con una `paleta`: los nombres de cada color están en `laBrecha`, al principio de [dibujo.js](dibujo.js), y los que no traiga se quedan como aquí. Para sumar otro héroe, agrega sus colores y su ilustración en `heroes` y su mazo en `ediciones`, dentro de [generar.mjs](generar.mjs).

Abre [Plantilla.html](../../output/Baluarte/Plantilla.html) en Chrome o Edge. El archivo incluye la ilustración, el mazo, los iconos y las fuentes. Funciona sin conexión.

1. Elige una carta en **Mazo**. Para conservar el original, pulsa **Duplicar**. **Nueva carta** abre una ficha en blanco.
2. Rellena el nombre y la iniciativa. En **Acción superior** y **Acción inferior** elige **Acción física** o **Conjuro**. Una carta puede llevar conjuro en una mitad, en las dos o en ninguna. Los conjuros tienen tres arcos. Si la carta de referencia tiene un solo bono, activa **Solo dos versos: base y resonante**; lo escrito en el tercero se oculta, no se borra. Puedes limitar la condición común a los dos primeros. En cada arco escribe solo lo que ese nivel suma al hechizo base, un bono por renglón («+ Mover 3»). Lo que ocurre en los tres va en la **condición común**; si empieza con «Mover 2.», ese movimiento sale antes del conjuro, y si empieza con «Recoger 1.», después. **Elemento que deja cada arco** añade la ficha del elemento o de su combinación. Al elegirlo cambian también los arcos siguientes que tenían el mismo valor. **Versos** abre la guía de recitación, con cada verso, su pronunciación y su significado en español. Si la carta lleva dos conjuros, hay una guía por mitad: **Versos de arriba** y **Versos de abajo**.
3. En una acción física escribe la acción y su descripción; abajo, elige también su icono. **Casillas afectadas** abre un mapa: marca en rojo las que alcanza el ataque. Si el área cae lejos de ti, activa **Cae a distancia** y el dibujo no incluirá tu casilla. **Elemento que deja** pone la ficha junto al título de una acción física. Cada acción tiene su **Experiencia**: no da, al usarla, desde el resonante, por enemigo o en cada uso. En la carta sale como una estrella de ocho puntas con la cantidad. **Desde el resonante** es solo para conjuros y pone la estrella bajo los arcos segundo y tercero. **Cambiar ilustración** acepta PNG, JPG o WebP. La plantilla centra la imagen en un marco horizontal de aproximadamente 16:9, y el nombre tapa su tercio inferior: deja ahí lo menos importante.
4. Pulsa **Guardar mazo** para descargar el JSON con tus cambios, incluidos los borradores y las ilustraciones personalizadas. Recupera ese archivo con **Abrir mazo**. El guardado automático depende del navegador y de la ruta del HTML.
5. **PNG** y **SVG** exportan la vista actual. **Imprimir** permite elegir una pieza, todas las cartas listas o sus guías completas. Para obtener cartas de 63 × 87,5 mm usa papel carta a escala del 100 %.

Un punto dorado junto al nombre indica que falta un dato de la carta o que el texto desborda el espacio. El editor señala el campo que debes revisar. Los versos se validan por separado; la pronunciación y el significado son opcionales. Si cambias un verso, cambia también los dos: no se traducen solos.

## Comparar con la carta de referencia

**Referencia** muestra la carta original junto a la nuestra y sigue abierta al pasar de una carta a otra. No sale en el PNG, el SVG ni la impresión.

[generar.mjs](generar.mjs) toma las imágenes de `dataGloomGames`, la carpeta que está junto a la del proyecto en Documentos, y las guarda dentro de `Plantilla.html`. Son cartas de Gloomhaven: antes de compartir o publicar ese archivo, genéralo sin ellas con `node impresion/baluarte/generar.mjs --sin-referencias`.

## Iconos en los textos

Las cartas están en latín medieval. Escribe las palabras y la carta dibuja el icono. Se reconocen en los dos idiomas; estas son las equivalencias:

| Español | Latín |
| --- | --- |
| Golpear 2, Alcance 3 | Percute 2, Iactus 3 |
| +2 de daño, +1 de alcance | +2 dampni, +1 iactus |
| Mover 2, Recoger 1 | Vade 2, Collige 1 |
| Atraer 2, Empujar 2 | Trahe 2, Pelle 2 |
| Objetivos 2, Ignora 2 de escudo | Hostes 2, Sperne 2 scuti |
| Represalia 1, experiencia 1 | talio 1, experientia 1 |
| Esta ronda, · en área | Hoc orbe, · in circuitu |
| Aturdir, Inmovilizar, Herir | Stupefac, Liga, Vulnera |
| Silenciar, Envenenar, Sigilo | Silentium, Intoxica, Latebra |
| Ventaja, Desventaja, Persistente | Avantagium, Disavantagium, Manens |

Las reglas del juego leen esas palabras en latín para saber cuánto pega o mueve cada carta. Si cambias una, cámbiala también en `src/reglas`. La [tabla bilingüe](../../output/Cartas_en_latin.md) tiene todos los textos.


- «Golpear 2» muestra la espada con el daño. Si no hay alcance, es a un enemigo adyacente.
- «Alcance 3» muestra el arco con el 3, en los títulos, en los textos y encima de los niveles. «Golpear 2 Alcance 3» son la espada con el 2 y el arco con el 3, aunque las dos cifras sean iguales.
- «+2 de daño» y «+1 de alcance» cambian las palabras por la espada y el arco.
- «Objetivos 2» muestra la palabra, la diana y el número: el ataque va a 2 enemigos distintos dentro del alcance. Úsalo cuando la original diga «Target»; si el ataque es en área, basta el dibujo de casillas.
- «Mover 2» muestra la bota y el número. Los conjuros de **Mover** usan la misma bota. El efecto del conjuro («Escudo», «Daño», «Curar» o «Mover») no se escribe encima de los niveles, porque el icono ya lo dice; ahí solo van el objetivo, como «Para ti», y el alcance.
- «Represalia 1» muestra el puño y el número: quien te ataque desde una casilla adyacente recibe 1 de daño.
- Un conjuro de **Daño** usa esa misma espada, porque también es un ataque. El alcance se escribe en **Objetivo o alcance**.
- «Recoger 1» muestra la moneda con su flecha, junto a la palabra.
- Los títulos «Mover 3», «Recoger 1», «Atraer 2» y «Empujar 2» llevan el icono y la palabra. En los textos, «Atraer 2» y «Empujar 2» también: la palabra, el rombo con la flecha y la cifra.
- `[fuego]`, `[agua]`, `[tierra]` y `[aire]` dibujan la ficha de ese elemento, y `[eleccion]`, la de cuatro colores. Si un renglón tiene varias opciones, sepáralas con « · »: «[fuego] +2 de daño · [aire] Empujar 3». Se alinean en columnas.
- Los estados («Aturdir», «Inmovilizar», «Silenciar», «Herir», «Envenenar», «Sigilo», «Ventaja» y «Desventaja») llevan su hexágono detrás, también conjugados: «queda herido». A Maldición (solo 1, 2 o 3 en la siguiente tirada) y Bendición (solo 18, 19 o 20) les falta pasar su dibujo del manual a `impresion/iconos.ts`; ninguna carta las usa todavía.
- «Ignora 2 de escudo» cambia las dos últimas palabras por el escudo.
- «Esta ronda, » al principio de un efecto muestra la carta con una vuelta: dura hasta cerrar la ronda.
- «en área» muestra las seis casillas adyacentes en rojo.
- «experiencia 1» muestra la estrella con su cifra. Úsalo si se gana por enemigo; en los demás casos la estrella sale sola.

Una barra «|» separa dos efectos con una línea de puntos: «Al empezar tu turno, cúrate 2. | Las próximas 3 veces…». Si el texto empieza con la barra, la línea queda debajo del título de la acción. En la condición común, «Recoger 1.» y «Mover 2.» ya llevan la suya.

La casilla **La carta se olvida al usar esta acción** dibuja una carta tachada, así que no hace falta escribirlo. Si la experiencia es «En cada uso», la mitad termina con una fila: el símbolo de persistente, una estrella por uso y la carta tachada. El título «Persistente» ya no se dibuja. **Elemento que deja cada uso** pone la ficha en el uso que quieras.

**La carta se queda en la mesa hasta completar su efecto** dibuja el símbolo de persistente antes de la carta tachada. Sirve para las que no cuentan usos.

La línea que separa las dos mitades se corre sola cuando una necesita más espacio.

La página 20 del [manual 1.40](../manual-de-reglas-1.40.pdf) explica todos los iconos a quien juega y el [GDD](../../GDD.md#iconos-de-las-cartas) los lista con su dibujo, guardado en `impresion/iconos-cartas`. Si cambias uno aquí, actualiza los dos.

## Datos iniciales

[mazo.json](mazo.json) contiene nueve cartas de nivel 1, de fuego y tierra, y la carta de Furia. La [propuesta](../../output/Baluarte/Propuesta-furia.md) explica cómo se hicieron y lo que falta decidir. La ilustración inicial, [baluarte.jpg](baluarte.jpg), es común a todas las cartas: es la lámina del héroe en horizontal, con niebla añadida a la izquierda para que el estandarte no tape la maza.

El editor trabaja con su propia copia. Para volver al punto de partida, abre **Cómo guardar y reutilizar las cartas** y pulsa **Recuperar el mazo inicial**.

## Mazo anterior

[mazo-1.0.json](mazo-1.0.json) guarda las ocho cartas que tenía la plantilla. Se abren en [Mazo-1.0.html](../../output/Baluarte/Mazo-1.0.html), que guarda sus cambios aparte. Los nombres, las iniciativas y las acciones físicas proceden del mazo 1.0, y «Fila de bronce» usa el conjuro del manual 1.6. «Muro de brasas» y «Remolino» quedaron sin definir. El campo `referencia` conserva su mecánica previa para consulta en el editor.

## Edición directa de los datos

También puedes duplicar una entrada de `cartas` en una copia de [mazo.json](mazo.json), editarla y cargar el archivo con **Abrir mazo**. Mantén el identificador del héroe (`baluarte` o `cronista`) y la versión de formato `1`. El orden de la lista determina el orden de impresión.

- `castellano` es el nombre en español. Por él buscan la carta las reglas del juego, así que no lo cambies.
- `nombre` e `iniciativa` identifican la carta. La iniciativa va de 1 a 99.
- `original` es opcional: el nombre del archivo de su carta de referencia, sin `toa-` o `gh-` ni extensión.
- `superior` e `inferior` llevan `tipo`. Con `accion`, rellena `titulo`, `texto` y una `nota` opcional; el título puede quedar vacío si hay texto.
- Con `conjuro`, elige `Escudo`, `Daño`, `Curar` o `Mover` en `efecto`. Cada uno de los tres `niveles` admite `valor` (0 a 99), `texto`, `elemento`, `verso`, `lectura` y `significado` (la traducción literal; las runas van con lo que nombran: Ignis es Fuego). `elemento` puede ser `fuego`, `agua`, `tierra`, `aire`, `luz`, `oscuridad`, `vapor`, `lodo`, `incendio`, `lava`, `escarcha`, `remolino` o `eleccion`, que es uno a elegir. Déjalo vacío si el arco no genera ninguno. Usa `null` si falta un valor. `objetivo` y `comun` son opcionales. Con `dosVersos` el conjuro llega hasta el resonante y `niveles` puede llevar solo dos. Activa `soloDos` para compartir la condición entre los dos primeros arcos.
- `area` es la lista de casillas afectadas, como `"1,0"`: columna y fila desde la propia, con hexágonos de punta hacia arriba, hasta dos de distancia. Con `areaLejos` el dibujo no incluye tu casilla.
- Una acción física admite `elemento`: la ficha que deja al usarla.
- `inferior` admite además `icono`. Los iconos disponibles son `andar`, `cambio`, `atraer`, `empujar`, `reaccion`, `ventaja`, `escudo`, `golpe`, `distancia`, `recoger`, `cura` y `ninguno`.

- `superior` e `inferior` admiten `experiencia`, con `tipo` (`fija`, `resonante`, `enemigo`, `usos` o vacío) y tres `valores`. Solo `usos` lee los tres; los otros tipos toman el primero. Usa 0 en el uso que no dé nada. `elementos`, opcional, dice qué deja cada uso.
- `persistente` indica que la carta se queda en la mesa hasta completar su efecto.
- `furia` es opcional y va junto a `cartas`. Añade al final de la lista una carta marcador con `nombre`, `maximo` (1 a 5), `regla`, `rasgo`, `habilidad`, `gasto`, `valor` (daño), `elemento` y `texto`. `rasgo` es lo que distingue al héroe además de la Furia y se escribe bajo la línea de puntos. No cuenta como carta del mazo.

Para actualizar las páginas de los dos héroes después de modificar sus fuentes o su mazo inicial, ejecuta `node impresion/baluarte/generar.mjs` desde la raíz del proyecto con sus dependencias instaladas. El navegador seguirá mostrando la copia local si ya había cambios guardados. Si esa copia es anterior a la experiencia, toma la del mazo inicial para las cartas que conserven su nombre. Cada mitad también recibe los textos y las casillas nuevas si conserva los textos de una versión anterior, que se guardan en [textos-anteriores.json](textos-anteriores.json). Usa **Abrir mazo** para cargar los datos nuevos.

