# Guía de creación de escenarios de Mist & Blood

**Referencias de calidad · La Junquera, La Barcaza y el Camino del bosque**

En La Junquera, el jugador puede seguir un camino entre los juncos, reconocer el molino desde la otra orilla y encontrar al grupo cuando la niebla cambia la luz del pueblo. Esas tres lecturas importan en cualquier escenario. Debe entenderse **adónde ir, qué distingue el lugar y qué está pasando alrededor de los héroes**.

| Para trabajar en… | Abrir |
|---|---|
| Diseñar un mapa y elegir su estilo | Esta guía y el [plano de referencia](junquera.svg) |
| Comprobar el mapa completo | [La Junquera](http://localhost:5173/index.html?vista=mapa#junquera) · [Con niebla](http://localhost:5173/index.html?vista=mapa#niebla) · [La Barcaza](http://localhost:5173/taberna.html?vista=mapa) |
| Traer un dibujo en una conversación nueva | [Cómo entregar las referencias](referencias.md) · [Plantilla en blanco](plantilla.svg) |
| Revisar el segundo exterior jugable | [Camino del bosque](bosque.md) · [Plano](bosque.svg) · [Mapa en el juego](http://localhost:5173/bosque.html?vista=mapa) |
| Consultar cómo se consiguió cada efecto | [Anatomía de La Junquera](la-junquera.md) |
| Cambiar un recurso, exportarlo y diagnosticar fallos | [Producción y revisión](produccion.md) · [Máscaras de los materiales](../materiales/LEEME.md) |
| Iniciar o revisar un escenario | [Ficha de trabajo para copiar](ficha.md) |
| Comparar las imágenes del juego | [Nueve vistas de materiales](../../output/La-Junquera.html#materiales) · [Seis vistas de la niebla](../../output/La-Junquera.html#niebla) |

Las cifras de la referencia describen la implementación actual. Para otros lugares, ajustarlas a su geografía, intención y coste de dibujo. La ficha propone un método de trabajo. El proyecto todavía contiene dependencias específicas del pueblo.

## 1. Definir la lectura del lugar

Antes de modelar, completar en la ficha una frase sobre lo que percibirá el jugador, un recorrido y un cambio que pueda reconocer desde la misma cámara. Trazar el acceso, el destino, el punto que orienta y lo que corta el paso. Reservar sitio para el grupo completo, también al girar, detenerse o pasar de una escena a otra.

![Plano de La Junquera con los caminos, los centros de casillas libres, el acceso sur y la ruta desde el muelle](junquera.svg)

En el plano, el oro sigue un camino calculado desde `inicio` hasta la primera posición de la formación. El turquesa parte de `salida[0]` y termina al entrar en el radio del jefe. **El jugador puede elegir otra ruta.** El punto 5 es el resultado de este ejemplo. La escena se activa por distancia cuando la banda está cargada. La posición 6 marca el centro de la plaza, ocupado por un pozo.

Los caminos anchos representan trazados artísticos. Los puntos representan centros transitables según las reglas. Hay casas y árboles fuera del rectángulo jugable para que desde el borde siga viéndose un mundo. La loma de portada queda más al sur, fuera del plano. El [generador](plano.mjs) lee el terreno y calcula ambas rutas sin arrancar el juego.

## 2. Mantener la identidad visual

| Decisión | Referencia en La Junquera | Cómo juzgarla en otro lugar |
|---|---|---|
| Silueta y profundidad | El arco del puente, la rueda y los techos se distinguen incluso a distancia. Belforte y la tormenta cierran el horizonte. | Reducir la vista al tamaño del tablero. El hito y la dirección de salida siguen siendo reconocibles. |
| Color y jerarquía | Sombras azuladas, vegetación verde y ocre, luces cálidas de ventanas. Los aceros conservan calor dentro de la niebla. | Localizar primero al grupo y después el destino. Reservar los acentos más intensos para lo que pide atención. |
| Dibujo | Las juntas de la piedra y la veta están pintadas. La profundidad marca las siluetas y la luz separa planos en escalones. | Acercarse a un objeto y alejarse. Evitar doble línea, ruido que parpadea y manchas blancas al mover la cámara. |
| Huellas de uso | Rodadas en tierra, madera húmeda cerca del agua, huellas en la puerta, cercos donde se apoya una jarra. | Cada desgaste debe tener causa, orientación y escala reconocibles. |
| Densidad | Camino despejado, márgenes irregulares, rodales de flores y juncos agrupados. | Recorrer las curvas. Mantener aire alrededor de pies, manos, señales y objetivos. |
| Movimiento | Corriente, rueda, lluvia y tallos siguen ritmos distintos. Las cenizas ascienden al llegar la niebla. | Observar unos segundos en reposo. El movimiento ambiental deja leer los gestos y el trayecto. |
| Transformación | El suelo cambia con la llegada de las raíces y se recupera junto al acero. | Comparar la misma toma antes, durante y después. Conservar hitos y orientación incluso en el estado más oscuro. |

### Paleta observada en el código

| Función | Valores de referencia | Fuente |
|---|---|---|
| Tinta y bruma nocturna | `#05070d` · `#143640` | [tinta.ts](../../src/mundo/tinta.ts) · [cielo.ts](../../src/mundo/cielo.ts) |
| Luz principal y contraluz del pueblo | `#7fc4d8` · `#5a6cff` | [pueblo.ts](../../src/mundo/pueblo.ts) |
| Velas, faroles y fuego | `#ff8a3c` · `#ff9a4a` · `#ff6a2a` | [pueblo.ts](../../src/mundo/pueblo.ts) |
| Espigas, hierba y flores | `#a5906a` · `#2f7f78` · `#ffe8a1` · `#9985de` | [flora.ts](../../src/mundo/flora.ts) |
| Luz bajo la niebla y acero | `#8fd6de` · `#ffe0a6` | [niebla.ts](../../src/mundo/niebla.ts) · [animo.ts](../../src/mundo/animo.ts) |

Son colores de entrada. La iluminación, las texturas y el acabado cambian el color visible. Comparar capturas con idéntica cámara y exposición antes de retocar la paleta.

## 3. Construir en pasadas

| Orden | Trabajo | Señal para avanzar |
|---|---|---|
| 1 · Volúmenes | Delimitar el mapa. Colocar terreno, obstáculo principal y volúmenes sencillos del tamaño final. Guardar vistas general, de juego y cercana. | La silueta de referencia orienta y hay espacio para el grupo. |
| 2 · Recorrido | Distinguir metros de casillas. Resolver el piso, las pendientes, la ocupación y los clics sobre pasos elevados. | Caminar de cada acceso hasta su objetivo. Quitar temporalmente del cálculo un paso obligado debe impedir el cruce si así lo pide el diseño. |
| 3 · Construcción | Elegir qué se modela en Blender, qué se construye en Three.js y qué se repite por instancias. Fijar escala, origen y semillas. | Los pies, cimientos y raíces contactan con el piso. La silueta coincide con la zona que bloquea. |
| 4 · Superficies | Pintar los materiales de base. Distribuir humedad, piedra, hierba y desgaste según relieve y uso. | La ruta se reconoce con la cuadrícula oculta y sin encender luces de ayuda. |
| 5 · Vida | Variar las masas de follaje, orientar el viento y el agua, añadir habitantes y sonidos donde correspondan. | Las rutas están despejadas. Los movimientos secundarios se leen desde las tres distancias. |
| 6 · Luz y cámara | Equilibrar luz de ambiente, focos, sombras, contornos y recortes de objetos cercanos. | Se distinguen los cuatro héroes al pasar bajo ramas y tras edificios, también en formato vertical. |
| 7 · Estados | Si el relato lo pide, coordinar el cambio de luz, materiales, personajes, sonido, interfaz y salida. | Entrada directa, secuencia completa, salto y movimiento reducido llegan al estado esperado. |
| 8 · Revisión | Ejecutar las pruebas, comparar tomas emparejadas y medir el recorrido con el equipo y la resolución anotados. | La ficha contiene pruebas, capturas, diferencias, rendimiento y pendientes. |

## 4. Vista aérea de todos los escenarios

**El último paso al alejar la cámara muestra el mapa completo.** Desde la vista del grupo o cualquier toma libre, la rueda hacia abajo o juntar dos dedos lleva al mismo encuadre que **Mapa**. La portada y las secuencias narradas conservan sus cámaras.

| Control desde el mapa | Resultado |
|---|---|
| Apuntar a una zona y girar la rueda hacia arriba | El primer movimiento centra la cámara en el terreno bajo el cursor. Los siguientes acercan la vista sobre ese punto, aunque se mueva el puntero. |
| Separar dos dedos sobre la zona | El centro inicial del gesto elige el punto que se quiere explorar. |
| Pulsar **Volver** | Recupera el encuadre local y su nivel de zoom. Si la cámara seguía a alguien, sigue acompañándolo. |
| Pulsar una casilla transitable | El personaje o el grupo camina hasta ella si hay una ruta disponible. El mapa permanece abierto durante la marcha hasta que comienza una escena. |

Explorar con la rueda deja la cámara en el lugar elegido mientras los personajes siguen su recorrido. Se pueden inspeccionar tejados, agua y otros obstáculos. Para recuperar el seguimiento, usa **Jugar** en el pueblo, **Grupo** en el bosque o elige un personaje en la taberna.

[Ver el acercamiento a la fogata del bosque en dos capturas](bosque.md#del-mapa-a-la-fogata)

### Integración y comprobaciones

1. Declara `mapa` en los datos del escenario con `x` y `z` del centro y `lado` en metros. Incluye los accesos, las salidas y los bordes jugables con margen para el relieve y los controles. El lado corto de la pantalla determina la escala del cuadrado. El norte, hacia Z negativa, queda arriba.
2. Pasa los datos a [Vista](../../src/mundo/vista.ts). Llama a `actualizar` también en el mapa. La cámara comparte sensibilidad, topes, gestos, transición y movimiento reducido. Usa `vista.mapa(true, true)` para abrir `?vista=mapa` después de preparar la cámara local. Usa `vista.alMapa` para sincronizar los mandos y limpiar la ruta bajo el puntero.
3. Pasa a `Vista` la función `piso(x, z)` del escenario con la altura de puentes y pasarelas. `puntoMapa` proyecta desde la cámara visible usando las coordenadas del lienzo en píxeles CSS y corrige la altura sobre el relieve. El destino se limita a `limites.x` y `limites.z`. En las franjas exteriores al cuadrado se conserva el centro local. El segundo argumento de `alMapa` indica si el jugador ha elegido una zona nueva.
4. Conserva las reglas de selección 3D al pulsar. Deja caminar al grupo sin salir del mapa. Usa [MarcasMapa](../../src/mundo/marcha.ts) para seguir los pies de los héroes en oro y los enemigos ya revelados en rojo. Mantén los hexágonos opcionales. Si empieza una escena, deja paso a la cámara del guion.
5. Ajusta la bruma, la vegetación, los contornos y `uMapa` con `vista.pesoMapa`. Comprueba la lectura de caminos, puertas y obstáculos durante la transición. Pasa la vista a [Captura](../../src/mundo/captura.ts) para guardar el cuadrado central sin controles.
6. Prueba dos puntos opuestos con rueda y pellizco, el cambio de orientación, la vuelta por botón y la marcha del grupo. Repite con movimiento reducido y con `?vista=mapa`. Añade el escenario a [las pruebas de cámara](../../pruebas/vista.test.ts) y guarda una captura con y sin transformación cuando corresponda.

## 5. Segundo exterior · Camino del bosque

El [bosque](bosque.md) prueba el método con un río que divide dos orillas y un puente que controla el paso. Los claros de los flancos admiten rutas independientes y puestos enemigos. La vista **Mapa** permite elegir un destino y ver cómo se desplaza la fila. **Grupo** acompaña a los héroes. Las vistas bajas permiten inspeccionar materiales, luz y siluetas.

Para otro escenario, empieza por el [dibujo](referencias.md) y elige qué elementos se deben reconocer desde las dos alturas. El [plano técnico](bosque.svg) y la [captura cenital](capturas/mapa.jpg) muestran cómo se traduce una misma distribución a reglas y a imagen. Consulta la [tabla de componentes](bosque.md#componentes-compartidos) antes de duplicar código.

El [inventario de dependencias](la-junquera.md#dependencias-del-pueblo) identifica qué adaptar antes de usar los generadores en otro escenario. Duplicar `junquera.json` por sí solo deja activos el lago, el puente, las rutas y los destinos de exportación del pueblo.

[Volver al proyecto](../../LEEME.md) · [Abrir la ficha](ficha.md)
