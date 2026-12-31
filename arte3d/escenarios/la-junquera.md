# Anatomía de La Junquera

[Guía de escenarios](LEEME.md) · [Plano](junquera.svg) · [Producción y pruebas](produccion.md) · [Ficha](ficha.md)

Esta es la referencia de implementación del exterior, el interior de La Barcaza y el regreso bajo la niebla. Para localizar un ajuste, buscar el símbolo indicado en su archivo. Los valores corresponden a este mapa.

## Inspección del arte en el juego

Abre [el mapa del pueblo](http://localhost:5173/index.html?vista=mapa#junquera), [el regreso con niebla](http://localhost:5173/index.html?vista=mapa#niebla) o [el interior de La Barcaza](http://localhost:5173/taberna.html?vista=mapa). También puedes alejarte al máximo con la rueda o juntar dos dedos sobre la escena.

Apunta a las huertas del norte o al hogar de la taberna y gira la rueda hacia arriba. La cámara se centra allí mientras los personajes conservan sus posiciones o su ruta. En pantalla táctil, separa dos dedos alrededor del lugar elegido. Para recuperar el encuadre anterior desde el mapa pulsa **Volver**.

| La Junquera | Regreso desde el muelle |
|---|---|
| ![Mapa con las calles iluminadas y el grupo al sur](capturas/junquera-mapa.jpg) | ![Mapa transformado con el grupo junto a La Barcaza](capturas/junquera-mapa-niebla.jpg) |

En el mapa, elige una casilla para caminar y activa **Ver hexágonos** para consultar los pasos libres. La banda aparece en rojo una vez que se ha presentado en la plazoleta. El mapa se cierra al comenzar el encuentro y puede abrirse otra vez al terminar la escena.

Con `npm run dev`, abre [la loma](http://localhost:5173/index.html?vista=loma#junquera), [la plazoleta](http://localhost:5173/index.html?vista=plazoleta#junquera), [el muelle de La Barcaza](http://localhost:5173/index.html?vista=taberna#junquera) o [el Baluarte](http://localhost:5173/index.html?vista=baluarte#junquera). El parámetro `vista` admite el identificador de un lugar o la marca de un héroe. La cámara conserva el encuadre hasta que la muevas. El acceso habitual sigue pasando al juego automáticamente.

Compara [el salón iluminado](http://localhost:5173/taberna.html) con [el salón tras el soplo](http://localhost:5173/taberna.html#niebla). El icono de la cámara guarda el cuadro en JPG sin los controles. El color de las escenas se ajusta en [contraluz.ts](../../src/mundo/contraluz.ts). Los brillos de las siluetas de los cuatro héroes se ajustan en [tinta.ts](../../src/mundo/tinta.ts). Los faroles, los letreros y el bordado se generan con `npm run edificios` y `npm run interior`.

## Del dato al fotograma

| Etapa | Entrada y operación | Resultado |
|---|---|---|
| Diseño | [junquera.json](../../src/datos/escenarios/junquera.json) y [taberna.json](../../src/datos/escenarios/taberna.json) | Posiciones, medidas, rutas, habitantes, vistas y puntos de entrada. Cada espacio tiene su propio sistema de coordenadas. |
| Preparación | [Blender](../exportar.mjs), [pintura de tinta](../pintar.py), [generación de paisaje](../paisaje.mjs) | Modelos GLB, sombras, texturas pintadas y máscaras que se distribuyen con el juego. |
| Carga | [cargarObra](../../src/mundo/edificios.ts), [cargarPaisaje](../../src/mundo/paisaje.ts) y [Pueblo.crear](../../src/mundo/pueblo.ts) | Modelos descomprimidos con Draco, texturas, materiales compartidos, geometría, luces y personajes. |
| Juego | [junquera.ts](../../src/junquera.ts), [reglas de ocupación](../../src/reglas/escenario.ts) y [Vista](../../src/mundo/vista.ts) | Cámara, selección, pasos válidos, seguimiento, diálogos y cambio de estado. |
| Dibujo | `Pueblo.cuadro`, [tinta.ts](../../src/mundo/tinta.ts) y [pintura.ts](../../src/mundo/pintura.ts) | Movimiento, perspectiva, sombras, profundidad, resplandor y contornos. |

## Geografía y navegación

El mapa usa **metros en X y Z**. El norte queda hacia Z negativa, el este hacia X positiva y Y mide altura. La cuadrícula usa **casillas enteras X e Y**. Un par de números tiene sentido solo junto al campo que lo contiene.

| Dato | Convención y uso |
|---|---|
| `limites`, `caminos`, `arroyo` | Límites del pueblo en X de −46 a 32 y en Z de −51 a 27. Cada línea es una sucesión de pares `[x,z]` en metros. Evitar puntos consecutivos idénticos al calcular distancias a segmentos. |
| `plaza`, `puente`, `muelle`, `pasarelas` | La plaza es elíptica. El puente de 3,4 × 7,4 m está centrado en (−2, 8,2). El muelle y las dos pasarelas se pueden girar. |
| `piezas` | Centro, tipo y orientación. `giro` de las piezas está en grados. La huella usa `largo` y `ancho` o `radio`. `semilla` distingue variantes. En los árboles también interviene `escala`. |
| `inicio`, `salida` | Casillas del acceso sur y de los cuatro héroes al salir al muelle. La primera salida `{ "x": 11, "y": 0 }` corresponde a X = 22 m y Z = 0 m. |
| `gente`, `gallinas`, `luces` | Residentes con posición o ruta, animales y focos adicionales. La altura de las luces del JSON se suma a la del terreno. |
| `lugares`, `portada` | Once vistas con nombre, texto, cámara `desde` y objetivo `mira`. Portada con encuadres `ancha` y `alta`, héroes y estandarte propios. Los ángulos de la portada se usan en radianes. |

### Cuatro comprobaciones para un paso

1. **Superficie.** En [terreno.ts](../../src/mundo/terreno.ts), `altura` combina ruido, loma, cerro, depresión de caminos, explanada, cauce y lago. `NIVEL_AGUA` vale −0,45 m. `lago` es positivo dentro del agua y `enPlaza` vale 1 en el borde.
2. **Apoyo.** `piso` incorpora el lomo curvo del puente y la cota de los muelles (0,12 m), sin hundir al personaje bajo el terreno. Los pies y las marcas del trayecto deben usar esa misma superficie.
3. **Ocupación.** [libre](../../src/reglas/escenario.ts) descarta centros fuera de los límites. Da paso al puente y los muelles. En el resto exige altura superior a −0,32 m y excluye las piezas y los vecinos fijos cercanos. `ocupa` aplica por defecto un margen de 0,35 m, gira rectángulos y tiene en cuenta los anexos de `arrimo`. Mantenerlos sincronizados con [barrio.py](../barrio.py). La guirnalda queda por encima de los caminantes.
4. **Selección.** En `Pueblo.escuchar` el rayo de cámara intersecta suelo, superficies auxiliares `pisables` y volúmenes de bloqueo `bultos`. El clic se convierte a casilla y se consulta `libres`. Una pasarela visible necesita que coincidan la malla, el apoyo, la regla y el volumen para el puntero.

[hexagonos.ts](../../src/reglas/hexagonos.ts) usa hexágonos de punta arriba, 2 m entre centros vecinos y filas impares desplazadas medio ancho. `centro` y `celdaEn` convierten unidades. `camino` explora vecinos y devuelve la ruta más corta sin la casilla de partida, o `null` si no hay paso. `Pueblo` registra las columnas −24…16 y filas −30…16. El grupo sigue la huella del anterior a un segundo por paso. Se dibujan hasta 60 marcas. Es un límite visual.

**Caso de control.** El acceso sur obliga a usar el puente. Para probarlo se excluyen sus celdas del cálculo y se comprueba que se pierde la conexión con la orilla opuesta. Desde el muelle se calcula otra ruta hasta `FORMACION[0]`. En esa ruta se entra en el radio de siete casillas del jefe en (3, −2). Ver [reglas del encuentro](../../src/reglas/encuentro.ts) y [pruebas de rutas](../../pruebas/encuentro.test.ts).

## Modelos, forma y escala

| Familia | Cómo se construye | Qué conservar |
|---|---|---|
| Casas, molino y capilla | [edificios.py](../edificios.py) combina piezas de [obra.py](../obra.py). [barrio.py](../barrio.py), [mercado.py](../mercado.py) y [taberna.py](../taberna.py) reúnen oficios, puestos y barcaza. | Variar proporciones, entramado, remiendos y arrimos por semilla. Alinear la fachada con la ruta y el volumen que detiene al jugador. |
| Árboles y sauce | [arboles.py](../arboles.py) genera troncos trenzados, raíces, ramas y varas. Usa escala, semilla y casas cercanas para evitar techos. | Revisar copa y tronco desde el tablero. Al mover una casa vecina, comprobar de nuevo las ramas. |
| Utilería del exterior | [piezas.ts](../../src/mundo/piezas.ts) y [Taller](../../src/mundo/taller.ts) construyen en Three.js puentes, muelles y objetos de menor tamaño. [campanario.ts](../../src/mundo/campanario.ts) resuelve la campana. | `envejecer` oscurece la base y rompe rectas en madera, piedra y hierro. Usar irregularidades pequeñas frente al tamaño de la casilla. |
| Personas | [aldeanos.py](../aldeanos.py) y [gente.ts](../../src/mundo/gente.ts) combinan modelos, animaciones y recorridos. [grupo.ts](../../src/mundo/grupo.ts) identifica a los héroes. | Comprobar los nombres de las acciones y las pausas. Las siluetas y el arma deben leerse al pasar detrás de la arquitectura. |

**Acuerdo entre Blender y Three.js.** `nombreDe` forma identificadores por tipo, medidas en decímetros y semilla. Por ejemplo, el molino de 10 × 6 m usa `molino_100x60_4`. Las variantes con `clase` usan `tipo_clase`. Los árboles se buscan por `tipo_semilla`. Conservar los nombres de materiales, el color por vértice, las coordenadas UV y el segundo juego de UV para la sombra de contacto cuando se use.

El exportador de edificios hornea la oclusión ambiental en `sombras.webp` y guarda puntos locales en `puntos`. Los árboles llevan la sombra en el color por vértice. `levantar` transforma los puntos junto con la pieza para situar fuego, velas, humos, vapor, puertas, faroles, reflejos, campana, rueda y caída del agua. Si una chimenea cambia de sitio, corregir su anclaje en origen. La rueda queda apartada de los lotes estáticos para poder girar.

**Vida del pueblo.** En `gente`, `quien` identifica el modelo, `hace` el movimiento y `espera` el gesto de pausa. Quien tiene `ruta` va y vuelve entre sus puntos, y espera si el grupo se interpone. La posición de un vecino fijo interviene en el cálculo de casillas. Conviene revisar todo el segmento entre dos puntos de patrulla. Las gallinas picotean y se apartan cuando un héroe se acerca a menos de 1,5 m. [Frases](../../src/mundo/frases.ts) presenta los textos de diálogo y pensamiento.

## Superficies y vegetación

### Tres escalas de detalle

- **Relieve y uso.** [suelo.ts](../../src/mundo/suelo.ts) aporta las distancias a las casas y [senderos.ts](../../src/mundo/senderos.ts) genera al cargar un mapa de control de 672 × 672 sobre 84 × 84 m, desde (−52, −52). Guarda distancia al camino, hierba o empedrado, nivel de charco y sombra de contacto. Suaviza las curvas de las rodadas y reduce charcos en pendientes. `guijarros` concentra piedras cerca de caminos, orillas y muros, evitando pasos elevados y accesos.
- **Distribución por zonas.** [paisaje.mjs](../paisaje.mjs) prepara `clima.bin` con FastNoise Lite, OpenSimplex2S y ruido fractal FBm. Las semillas 143, 344 y 711 controlan manchas, bordes y flores. El mapa cubre 128 × 128 m centrados en el origen, con 256 × 256 muestras de cuatro canales. `indicePaisaje` y `uvPaisaje` deben coincidir entre CPU y sombreador. Mantener la primera fila al norte.
- **Detalle de superficie.** [superficies.py](../superficies.py) produce la base. [pintar.py](../pintar.py) dibuja juntas, veta, brochazos y variaciones de tono. El juego carga color y relieve de [tinta](../../public/pueblo/tinta/), además de alturas de suelo, brillo, sombras y otras imágenes de [pueblo](../../public/pueblo/). El color pintado usa sRGB. Máscaras, alturas, normales y sombras se leen como datos lineales.

### Qué añadió la mejora del paisaje

| Recurso | Uso visible y control visual |
|---|---|
| [ribera.ptex](../materiales/ribera.ptex) → `ribera.webp` | Las lajas emergen en márgenes y zonas erosionadas, con juntas visibles. La variación de la piedra también rompe la espuma uniforme. Comprobar que las rodadas siguen guiando la mirada. |
| [roble.ptex](../materiales/roble.ptex) → `roble.webp` | Fibra, nudos y poros siguen las tablas. Los pilotes se oscurecen cerca del agua según humedad y altura. La madera bajo techo recibe un tratamiento más suave. |
| `clima.bin` | Humedad, transición verde–ocre, piedra expuesta y rodales de flores. Parte de la información se comparte entre vegetación, suelo, madera y agua. |
| `desgaste.webp` | Huellas en la entrada de La Barcaza, brillo de las tablas usadas, cercos y bebida junto a los dados. `calmarPiso` filtra por orientación y altura. Son marcas fijas. |
| `raices.webp` | La mancha, el surco y el núcleo de luz se muestrean por separado. Permite transformar varias superficies con una sola textura adicional. |

La [guía de materiales](../materiales/LEEME.md) detalla la exportación de Material Maker, los canales y la orientación de cada máscara. Los grafos se editan fuera del juego. Las semillas fijas permiten comparar cambios sin redistribuir el paisaje al azar.

### Agua, aire y plantas

[agua.ts](../../src/mundo/agua.ts) coloca el agua a −0,45 m y calcula la profundidad restando la altura del terreno a esa cota. Dos lecturas de ondas animan el agua. La profundidad separa el verde de las aguas bajas del azul del fondo y sitúa dos hilos de espuma en la orilla. Revisar la corriente junto a la rueda, la cascada y el contacto del casco con el agua. Los reflejos luminosos se anclan a las ventanas. Comprobarlos con el edificio girado y con las luces apagadas.

La siembra usa grupos, distancias y exclusiones. La hierba baja hacia las veredas, los juncos ocupan márgenes y las flores usan el canal alfa del clima. Para los rodales del pueblo se exige más de 1,7 m desde el eje del camino, se dejan libres la plaza y los pasos y se excluyen obstáculos. En la portada se reservan 1,2 m alrededor de cada héroe. Las flores se dibujan sin escribir profundidad para que la tinta no tape los pétalos.

El viento desplaza más las puntas que la base. Las matas se reducen al acercarse mucho la cámara. La lluvia sigue el encuadre, la rueda gira y los vapores nacen en sus anclajes. En la distancia, [Belforte](../../src/mundo/belforte.ts), el [cielo](../../src/mundo/cielo.ts) y la [tormenta](../../src/mundo/tormenta.ts) sitúan el pueblo respecto a la ciudad.

## Luz, acabado y cámara

1. `dibujarConTinta` modifica una vez los programas estándar y físicos de Three.js. Usa tres transiciones de luz, sombras azules y reflejos duros. `entintar` da a los personajes un mínimo de luz, contraluz y un contorno de caras posteriores. Los objetos puramente luminosos quedan sin ese borde.
2. El exterior combina ambiente nocturno, luz direccional, contraluz y un foco que acompaña al grupo. [Luces](../../src/mundo/luces.ts) asigna nueve luces puntuales a las fuentes relevantes según distancia menos alcance y suaviza los cambios. El mapa `resplandor` conserva la huella cálida en el suelo a distancia. La sombra direccional parte de 4096 × 4096 con filtro PCF. Verificar que su cámara cubra la nueva zona jugable si cambia el tamaño del mapa.
3. La cadena usa `RenderPass`, `UnrealBloomPass` con fuerza 0,19, radio 0,44 y umbral 1,1 en el exterior (0,21, 0,44 y 1,08 en La Barcaza), `OutputPass` y `acabadoTinta`. El destino intermedio usa media precisión, cuatro muestras y profundidad. La línea final toma la profundidad del búfer de lectura de ese cuadro. El grosor se ajusta al tamaño real de dibujo.
4. El tablero usa perspectiva de 24°, distancia inicial de 25 m y límites locales de 14 a 38 m. Su ángulo se mantiene al arrastrar. La vista libre permite girar. La exposición tiende a 1,35 con un personaje seleccionado y a 1,95 en vistas del pueblo sin selección.
5. Al alejarse hasta el tope, [Vista](../../src/mundo/vista.ts) encuadra un cuadrado de 100 m centrado en (−7, −12) para el pueblo y de 22 m centrado en (0, 0) para el salón. En la vista aérea del pueblo, la exposición tiende a 2,1, la densidad de la bruma se ajusta a la altura y los bordes del manto se difuminan sobre el agua.
6. `conHueco` prepara materiales que pueden tapar al grupo. `abrirHuecos` proyecta cada cuadro las posiciones de hasta cuatro héroes y recorta partes altas interpuestas cuando se activa la vista fija. Revisar el contorno de las ramas, el techo y las marcas del piso al mover la cámara. La cámara también considera la altura de los edificios.

## Del pueblo iluminado a la niebla

**Presentación.** [portada.ts](../../src/portada.ts) enlaza el menú con [el recorrido](../../src/mundo/recorrido.ts). [presentacion.json](../../src/datos/escenas/presentacion.json) define tomas, texto, pausas y música. [encuadre.ts](../../src/mundo/encuadre.ts) coloca la cámara. El [narrador](../../src/narrador.ts) coordina voz, duración y subtítulos. Revisar que el gesto y el punto de interés sigan en cuadro si se adelanta una frase.

**Interior.** [La Barcaza](../../src/mundo/taberna.ts) tiene su propio suelo, [ocupación](../../src/reglas/taberna.ts), mobiliario, personajes y vista del lago. [apertura.json](../../src/datos/escenas/apertura.json) y [apertura.ts](../../src/mundo/apertura.ts) coordinan cámara, acciones y sonidos. `Animo` propaga el soplo, apaga las velas y enciende el acero. Las frases `tras` corresponden al estado posterior. [La salida](../../src/taberna.ts) distingue `#muelle` antes de contar la escena y `#niebla` después de completarla o saltarla.

**Exterior invadido.** [Niebla](../../src/mundo/niebla.ts) y [los materiales de la invasión](../../src/mundo/invasion.ts) comparten el alcance, el reloj y las posiciones de los aceros.

| Momento | Comportamiento implementado |
|---|---|
| Preparación | Al abrir `#niebla` se prepara la máscara en paralelo con los personajes. La promesa se reutiliza. La visita ordinaria evita esa descarga. |
| Entrada | `poner` se aplica una sola vez. Desaparecen la gente, la campana y los reflejos de ventanas. Se apaga el resplandor del suelo, se reducen las fogatas y se enfría la luz. La densidad de niebla exponencial pasa de 0,006 a 0,021. |
| Avance | El frente parte de `datos.puente`. `alcance` progresa de −7 a 89 m en 5,4 s de animación con exponente 1,55. El ruido adelanta y retrasa el borde. Tres capas de jirones a 0,12, 0,40 y 0,72 m siguen el relieve o el agua. |
| Superficies | [raices.mjs](../raices.mjs) crea una textura continua de 1024 × 1024 con semilla 805. Se repite cada 23 m en tierra. El brillo alterna azul profundo y cian. Se prolonga por paredes, deriva en el agua, desatura las copas y dobla hierba y juncos desde la base. |
| Acero | `ACERO` en [animo.ts](../../src/mundo/animo.ts) asocia escudo, arma, mano e incensario a los héroes. La protección combina el máximo de sus influencias en XZ. En los materiales se desvanece entre 1,55 y 3,95 m con borde irregular. El manto usa su propio borde. Al alejarse el grupo, el lugar vuelve a oscurecerse. |
| Partículas | Un solo `THREE.Points` agrupa 3700 motas candidatas. Suben en las zonas invadidas, se desvanecen con la distancia y evitan los claros. Se mezclan con luz aditiva sin escribir profundidad. |
| Accesibilidad y fallos | Con movimiento reducido se muestra el alcance final desde el primer cuadro y se detiene el reloj ambiental. Si falla la máscara, quedan el manto y los aceros. `?paisaje=original#niebla` omite las máscaras de paisaje y conserva el estado narrativo de niebla. |

La transformación del terreno es visual. El conjunto de casillas libres se construye antes de la invasión. Si se necesita que cambie un acceso, habrá que diseñar explícitamente la nueva regla y comprobar las rutas.

**Encuentro.** [encuentro.json](../../src/datos/escenas/encuentro.json) define salidas, destinos y formación. [Encuentro](../../src/mundo/encuentro.ts) controla la llegada de los bandidos. `junquera.ts` conecta narración por distancia, salto, repetición y panel de misión. El punto de entrega actual es el tablero preparado para la misión.

## Dependencias del pueblo

La [biblioteca compartida](bosque.md#componentes-compartidos) sirve al pueblo y al bosque. Las siguientes decisiones se mantienen dentro de cada escenario.

| Se puede aprovechar | Antes de cambiar de escenario, revisar |
|---|---|
| Conversiones hexagonales y búsqueda de rutas | `escenario.ts` importa La Junquera. Sustituir sus ocupantes, pasos y límites. Ajustar también el rango que enumera `Pueblo`. |
| Ruido, materiales, vegetación y agua | `terreno.ts` contiene la forma del lago y las lomas. `ambiente.ts` contiene zonas fijas de siembra. `suelo.ts` conoce las casas y coloca guijarros. La extensión del mapa de control está en `senderos.ts`. `paisaje.mjs` lee esta geografía y la taberna. |
| Constructores de modelos y árboles | Los exportadores usan mapas y nombres de salida concretos. Separar las rutas de entrada y destino antes de generar otro lugar para proteger `public/pueblo`. |
| Tinta, luces y cámara | Revisar los obstáculos que recortan la vista, la altura de las copas, los cuatro huecos, las tomas de portada y los planos lejanos. |
| Niebla y respuesta al acero | Cambiar el origen del frente, el rectángulo del manto y las partículas. `impregnar` espera materiales concretos del suelo, agua, obra y matas, con sus variables de sombreador. Comprobar esos contratos en un lugar sin agua o sin edificios. |
| Presentación y escenas | Separar accesos, nombres, frases, música, disparadores y destinos del guion del pueblo. Revisar la entrada HTML y la lista de páginas de [Vite](../../vite.config.ts) si se crea una pantalla independiente. |

[Ir a producción y revisión](produccion.md) · [Volver a la guía](LEEME.md)
