# Camino del bosque

**Prueba jugable independiente · Mist & Blood**

[Mapa completo](http://localhost:5173/bosque.html?vista=mapa) · [Vista del puente](http://localhost:5173/bosque.html) · [Farol](http://localhost:5173/bosque.html?vista=farol) · [Puente con niebla](http://localhost:5173/bosque.html#niebla) · [Mapa con niebla](http://localhost:5173/bosque.html?vista=mapa#niebla) · [Plano técnico](bosque.svg) · [Cómo aportar referencias](referencias.md)

Inicia el proyecto con `npm run dev` y abre **Camino del bosque** en el [menú de trabajo](http://localhost:5173/?taller). Las direcciones de esta ficha usan el puerto local 5173. El recorrido está separado del guion del pueblo y de los encuentros de la campaña.

## Luz y materiales

El sol de ocho rayos del santuario se repite sobre los cristales de los faroles. El cobre, el latón y las abrazaderas carmesí se agrupan en una sola malla de forja en [hitosBosque.ts](../../src/mundo/hitosBosque.ts). El [acabado de color](../../src/mundo/contraluz.ts) usa la dirección de la cámara y la profundidad del paisaje. El claro pasa de miel a bermellón a medida que avanza la invasión. Las vistas de grupo y mapa atenúan la viñeta y suprimen el resplandor del horizonte para conservar la lectura de las casillas.

Para comparar el mismo encuadre, añade `?vista=farol` o `?vista=grupo` antes de `#niebla`. También se admite cualquier identificador de `vistas` o `mapa`.

## Intención y recorrido

El grupo llega por el sur. La curva de la carreta conduce al único puente. Al otro lado, el sol de ocho puntas que cuelga del roble partido se repite sobre el arco del santuario. El río ocupa toda la anchura jugable. Desde cada orilla se puede explorar hacia el este o el oeste sin tener que ir al centro del puente.

La referencia aportada en la conversación sugería una franja de agua horizontal, arboleda cerrada en el perímetro y bolsas de terreno libre a los lados del camino. La versión 3D mantiene esa distribución, añade el puente como único paso y conserva los hexágonos de 2 m del juego. Las dimensiones, la colocación de los elementos y el reparto de rivales son decisiones de esta prueba. El mapa utiliza geometría y materiales del proyecto.

![Mapa al alba. La fila dorada está al sur y los seis puestos enemigos se distinguen en rojo.](capturas/mapa.jpg)

| Zona | Qué permite reconocerla | Qué comprobar |
|---|---|---|
| Suroeste | Carreta, bultos y tocón | Salir desde la fila, rodear la carga y volver al puente. |
| Sureste | Fogata, cajas y barril | Alcanzar el campamento por la ribera y rodear al guardia. |
| Noroeste | Columnas derruidas y provisiones | Dos rivales vigilan el claro. Hay salida por la orilla alta y espacio detrás de las ruinas. |
| Noreste | Roble partido, ruina y tocón | Distinguir al jefe y su acompañante y disponer de sitio a ambos lados del roble. |
| Eje central | Puente de 4,4 × 12,6 m y arco al norte | Pasar del sur al norte sin andar por el agua. Al cerrar el hexágono central se separan las dos orillas. |

**Recuento del plano.** Hay 379 casillas de terreno practicable con las estructuras ya descontadas. Cinco bandidos y un jefe ocupan seis puestos. Quedan 373 casillas para las rutas, 173 al sur, 189 al norte y 11 con centro sobre la superficie del puente. La fila puede regresar a las casillas que va dejando atrás. Cada rival tiene de cuatro a seis vecinos disponibles. Los modelos se mantienen en reposo y bloquean su casilla. La prueba no resuelve combate, turnos, detección ni patrullas. El puente funciona como paso obligado por su geometría y las reglas de movimiento. No tiene cerradura ni un evento de apertura.

## Cómo probarlo

- **Mapa** presenta las dos orillas con el norte arriba. Para abrirlo desde cualquier vista, aléjate al máximo con la rueda o junta dos dedos. Toca un destino para caminar hasta él sin salir del mapa. El dorado identifica al grupo y el rojo a los rivales.
- **Explorar** · Desde el mapa, apunta a la fogata del sureste y gira la rueda hacia arriba. En pantalla táctil, separa dos dedos con la fogata en medio. La cámara se acerca al campamento aunque el grupo esté en la otra orilla. El botón **Volver** del mapa recupera el encuadre anterior.
- **Grupo** sigue a los cuatro héroes. Arrastrar desplaza el encuadre. La rueda acerca o aleja. El botón del hexágono muestra las casillas disponibles en el mapa o sobre el grupo.
- **Recorrer** sigue el camino hasta el santuario en 23 pasos desde el inicio. **Pausar** permite cambiar de cámara y **Continuar** reanuda la marcha. Al llegar se puede **Regresar**. Desde un claro la ruta puede tomar un atajo para volver al camino.
- **El puente**, **La carreta**, **Roble partido**, **Santuario** y **Farol** permiten inspeccionar el lugar. En estas vistas puedes arrastrar, usar la rueda y girar con Q o E.
- **Invocar la niebla** activa el frente desde el santuario. Los faroles se enfrían, se apagan los rayos y las raíces invaden el suelo, la madera, la vegetación y el río. El acero de los héroes despeja el entorno inmediato. Las casillas se conservan. **Volver al alba** recarga la escena y devuelve la fila al inicio.
- **Guardar vista** descarga una imagen JPG sin la interfaz. La toma de mapa sale cuadrada e incluye las marcas de posición. Desactiva las casillas si prefieres una captura limpia.

### Del mapa a la fogata

| 1. Apunta a la fogata del claro inferior derecho | 2. Gira la rueda hacia arriba |
|---|---|
| ![Mapa del bosque con la fogata junto al enemigo al sureste del puente](capturas/bosque-mapa-fogata.jpg) | ![La cámara se centra en la fogata y deja a la vista al guardia y las provisiones](capturas/bosque-campamento.jpg) |

El grupo permanece junto a la carreta. Pulsa **Grupo** para volver a seguirlo.

[Puente al alba](capturas/bosque-alba.jpg) · [Puente con niebla](capturas/bosque-niebla.jpg) · [Mapa con niebla](capturas/mapa-niebla.jpg) · [Santuario](capturas/santuario.jpg)

## Componentes compartidos

| Función reutilizable | Qué aporta cada escenario |
|---|---|
| [Geografía](../../src/mundo/geografia.ts) y [cálculo del clima](../clima.mjs) | Definir altura real, superficie pisable, distancia a caminos y agua, extensión de la plaza, nivel del agua y semilla. El [terreno del bosque](../../src/mundo/terrenoBosque.ts) ensancha el perfil del cauce y suaviza los claros. |
| [Superficies](../../src/mundo/superficies.ts), [suelo](../../src/mundo/senderos.ts) y [agua](../../src/mundo/agua.ts) | Pasar el terreno, mapas de material, focos y reloj. El bosque usa la biblioteca de imágenes de `public/pueblo` y su propio `public/bosque/clima.bin`. Los modelos de casas y su mapa de sombras se quedan en el pueblo. |
| [Vegetación](../../src/mundo/flora.ts) | Elegir posiciones y escala de juncos, hierba y flores. En el bosque, [arboleda.ts](../../src/mundo/arboleda.ts) reserva líneas de visión y usa siluetas diferentes a ras de suelo, en el tablero y en el mapa. |
| [Dibujo exterior y personajes](../../src/mundo/exterior.ts), [tinta](../../src/mundo/pintura.ts) y [cámara](../../src/mundo/vista.ts) | Definir sol, bruma, límites, obstáculos de cámara, encuadres y distancia de desvanecimiento de los contornos. La cámara cenital separa la lectura táctica de la exploración cercana. |
| [Marcha y cuadrícula](../../src/mundo/marcha.ts), [rutas hexagonales](../../src/reglas/hexagonos.ts) | Proporcionar fila inicial, superficie pisable, casillas disponibles, cadencia y destino. La formación sigue los pasos de quien va delante. Los eventos del muelle se quedan en La Junquera. |
| [Niebla](../../src/mundo/niebla.ts) e [invasión](../../src/mundo/invasion.ts) | Elegir origen, extensión, luces, objetos que desaparecen y superficies que reaccionan. La Junquera usa su puente como origen y el bosque usa su santuario. |

La distribución se edita en [bosque.json](../../src/datos/escenarios/bosque.json). Los puntos del mundo usan X y Z en metros. Los puestos y la fila usan X e Y de casilla. [Hitos](../../src/mundo/hitosBosque.ts) construye las piezas. [Alba](../../src/mundo/alba.ts) aporta motas, rayos y luz moteada. [Escena](../../src/mundo/bosque.ts) reúne estas partes y [controles](../../src/bosque.ts) conecta la interfaz. Las coordenadas, las reservas de obstáculos y la ocupación de enemigos se usan tanto en el juego como en el plano.

## Reproducir y revisar

```powershell
npm run paisaje:bosque
node arte3d/bosque.mjs --comprobar
node arte3d/escenarios/plano.mjs --comprobar
npm test
npm run build
```

El primer comando actualiza el clima y ambos SVG del bosque. Para trabajar sobre la [plantilla](plantilla.svg), guarda una copia. La opción `--comprobar` vuelve a calcular los datos sin escribir archivos. [Las pruebas del bosque](../../pruebas/bosque.test.ts) verifican conexiones, paso obligado, flancos, puestos, clima y marcha con movimiento normal y reducido.

En desarrollo, `bosque.html?medir&vista=mapa` permite inspeccionar las mediciones en la consola. Comparar con la ventana visible y con la misma resolución. En la revisión del nuevo acabado a 1280 × 720, la marcha del grupo con niebla dio 11,6 ms de mediana y 12,9 ms en el percentil 95 del tiempo de dibujo en 60 muestras con foco. Estos datos describen una prueba breve. El ritmo sostenido depende del equipo y sigue pendiente de medir en una sesión larga. La música y la narración propias del bosque quedan fuera de esta prueba visual.

[Guía de escenarios](LEEME.md) · [Ficha para otro escenario](ficha.md)
