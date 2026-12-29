# Guía de creación de escenarios de Mist & Blood

**Referencias de calidad · La Junquera, La Barcaza y el Camino del bosque**

En La Junquera, el jugador puede seguir un camino entre los juncos, reconocer el molino desde la otra orilla y encontrar al grupo cuando la niebla cambia la luz del pueblo. Esas tres lecturas importan en cualquier escenario. Debe entenderse **adónde ir, qué distingue el lugar y qué está pasando alrededor de los héroes**.

| Para trabajar en… | Abrir |
|---|---|
| Diseñar un mapa y elegir su estilo | Esta guía y el [plano de referencia](junquera.svg) |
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

## 4. Segundo exterior · Camino del bosque

El [bosque](bosque.md) prueba el método con un río que divide dos orillas y un puente que controla el paso. Los claros de los flancos admiten rutas independientes y puestos enemigos. La vista **Mapa** permite elegir un destino y ver cómo se desplaza la fila. **Grupo** acompaña a los héroes. Las cuatro vistas bajas permiten inspeccionar materiales, luz y siluetas.

Para otro escenario, empieza por el [dibujo](referencias.md) y elige qué elementos se deben reconocer desde las dos alturas. El [plano técnico](bosque.svg) y la [captura cenital](capturas/mapa.jpg) muestran cómo se traduce una misma distribución a reglas y a imagen. Consulta la [tabla de componentes](bosque.md#componentes-compartidos) antes de duplicar código.

El [inventario de dependencias](la-junquera.md#dependencias-del-pueblo) identifica qué adaptar antes de usar los generadores en otro escenario. Duplicar `junquera.json` por sí solo deja activos el lago, el puente, las rutas y los destinos de exportación del pueblo.

[Volver al proyecto](../../LEEME.md) · [Abrir la ficha](ficha.md)
