# Producción y revisión de escenarios

[Guía](LEEME.md) · [Anatomía de La Junquera](la-junquera.md) · [Ficha de trabajo](ficha.md)

## Preparar una copia de trabajo

Los comandos se ejecutan desde la carpeta que contiene [package.json](../../package.json). Los recursos necesarios para jugar ya están procesados. En una copia nueva con [package-lock.json](../../package-lock.json), `npm ci` instala las versiones fijadas y reemplaza `node_modules`. En un entorno ya preparado, empezar por `npm run dev`. Usar el puerto 5173 de Vite o el servidor que ya esté activo.

| Herramienta | Uso en esta referencia |
|---|---|
| Node.js 22.20.0 y npm 10.9.3 | Entorno de referencia para los comandos. Los generadores del paisaje y el plano importan TypeScript y JSON directamente desde Node. |
| Three.js 0.188.0 y Vite 8.4.6 | Renderizado WebGL y servidor local. Los sombreadores amplían fragmentos de Three.js. Al actualizarlo, revisar la compilación real en navegador. |
| Blender | Para rehacer modelos y texturas de base. [exportar.mjs](../exportar.mjs) busca `BLENDER`, luego una instalación de Windows en `C:/Program Files/Blender Foundation` y finalmente `blender` en el PATH. Hay una instalación 5.3 en el equipo de referencia. |
| Material Maker 1.8 | Solo para volver a exportar los dos grafos `.ptex`. El proyecto acepta `MATERIAL_MAKER` o la ruta portátil descrita en [materiales](../materiales/LEEME.md). |
| FastNoise Lite 1.1.1 y Sharp 0.35.6 | Generan máscaras reproducibles y convierten los canales de datos a WebP sin pérdida. Se instalan junto con las demás dependencias. |

Antes de exportar, consultar `git status --short`. Una exportación escribe en las rutas del proyecto. Para experimentar con otro bioma, preparar destinos propios o una copia aislada. Guardar los cambios de autor en los archivos fuente. Los `.blend` de este flujo se reconstruyen y pueden sobrescribirse al exportar.

## Elegir el comando según el cambio

Aplicar las filas pertinentes en orden de dependencia. Un ajuste de exposición en Three.js se comprueba recargando. Un cambio en la geometría o en un grafo puede exigir varios pasos.

| Si cambió… | Acción | Qué revisar al terminar |
|---|---|---|
| Posición o giro de un edificio existente | Editar [junquera.json](../../src/datos/escenarios/junquera.json) y recargar. Si cambió su vecindad con árboles, ejecutar `npm run arboles`. | Orientación de puerta, accesos, anexos, foco de luz, anclajes y copas. |
| Huella, variante, semilla o geometría de un edificio | Editar mapa y generador. Ejecutar `npm run edificios`. | `public/pueblo/edificios.glb` y `sombras.webp` deben corresponder a la misma exportación. Revisar el identificador `nombreDe`. |
| Texto del letrero de La Barcaza | Cambiar [letras.mjs](../letras.mjs), ejecutar `node arte3d/letras.mjs` y después `npm run edificios`. | Letrero legible en la fachada y nombre coherente en las escenas. |
| Árbol, sauce, tamaño, semilla o cercanía a tejados | `npm run arboles` | `public/pueblo/arboles.glb`. Revisar cruces de ramas y el pie del tronco desde ambos lados. |
| Base de piedra, barro, madera, hierba u otra superficie | `npm run edificios -- texturas` y después `npm run pintar`, o limitar la pintura a las superficies afectadas. | El primer comando genera texturas. La geometría del edificio se exporta por separado. Verificar brillo, altura y el acabado en `public/pueblo/tinta/`. |
| Paleta o trazos de [pintar.py](../pintar.py) | Por ejemplo, `npm run pintar -- piedra madera corteza`. | Color y relieve pintados. Sin nombres reconocidos el script procesa todas las superficies y los personajes. |
| Bosque · Río, camino, claros, ocupación, semilla o puestos | `npm run paisaje:bosque` | Actualiza `public/bosque/clima.bin`, `bosque.svg` y `plantilla.svg`. Verificar con `node arte3d/bosque.mjs --comprobar` y `npm test -- pruebas/bosque.test.ts`. |
| La Junquera · Caminos, cauce, distribución de manchas, raíces o uso del interior | `npm run paisaje` | `clima.bin`, `desgaste.webp` y `raices.webp`. Revisar tanto exterior como interior. |
| Grafo de roca de ribera o madera de roble | Editar [ribera.ptex](../materiales/ribera.ptex) o [roble.ptex](../materiales/roble.ptex) y ejecutar `npm run paisaje -- --materiales`. | Se actualizan también las tres salidas de la fila anterior. Confirmar que los dos WebP de 512 × 512 conservan tres canales independientes. |
| Geometría o muebles del interior | Editar [taberna.json](../../src/datos/escenarios/taberna.json) y [interior.py](../interior.py) según proceda. Ejecutar `npm run interior` y `npm run paisaje` si cambian las marcas. | `taberna.glb`, `taberna_sombras.webp`, pasos, taburetes, derrame y cercos. `npm run interior -- borrador` reduce las muestras de sombras de 80 a 12 y usa los mismos destinos. Volver a exportar a calidad final. |
| Baluarte · armadura y maza doble | Ajustar [las piezas](../armadura_baluarte.py) y [la pose](../baluarte.py). Ejecutar `npm run heroe -- baluarte` y después `npm run pintar -- baluarte`. | Conservar juntos `baluarte.glb`, `baluarte_tinta.webp` y `arte3d/texturas/zonas_baluarte.npz`. La última guarda las coordenadas de la misma malla. Verificar [el encuadre y el golpe](http://localhost:5173/index.html?vista=baluarte#junquera), la marcha en el bosque y la postura junto al fuego. |
| Habitantes y animaciones | `npm run gente` para aldeanos. `npm run parroquianos` para el interior. `npm run sentados` si cambia el esqueleto de los héroes. `npm run apertura` para los gestos de la escena. | Revisar `public/heroes/` y los nombres de las acciones. Al modificar gente o esqueletos, regenerar también las posturas y escenas que dependan de ellos. |
| Guion, voces o sonidos | Editar [las escenas](../../src/datos/escenas/). `npm run sonidos` recompone efectos. `npm run narrador` prepara las voces modificadas en el entorno descrito en el [manual del proyecto](../../LEEME.md). | Cronometría, música y subtítulos. Comprobar también la lectura sin grabación. |
| Accesos, puente, piezas o reglas de ocupación | `node arte3d/escenarios/plano.mjs` | Volver a leer el [plano](junquera.svg). Sus rótulos de referencia y encuadre están diseñados para La Junquera. |

### Dos intervenciones completas

**Desplazar una curva.** Editar los vértices de `caminos`. Recargar para ver la depresión del suelo y comprobar el paso entre obstáculos. Ejecutar `npm run paisaje` para volver a situar la piedra y la vegetación. Actualizar el plano. Revisar el recorrido a pie, desde arriba y con la cuadrícula visible. Si el jugador puede caminar pero la cámara no deja seleccionar la zona, inspeccionar los volúmenes de selección.

**Añadir un árbol.** Elegir `tipo`, `x`, `z`, `escala` y una `semilla` libre. Por ejemplo, el sauce existente está en X = 9,6 m y Z = −7,2 m, usa escala 1,45 y semilla 31. Definir una posición nueva y evitar duplicar su identificador. Ejecutar `npm run arboles`, revisar `ocupa`, comprobar el hueco de la copa al pasar por detrás y actualizar el plano. Si solo cambió el árbol, las máscaras del clima siguen siendo válidas.

## Revisión automática

Para una revisión centrada en el escenario, usar los comandos siguientes.

```powershell
node arte3d/escenarios/plano.mjs --comprobar
npm test -- pruebas/escenario.test.ts pruebas/vista.test.ts pruebas/paisaje.test.ts pruebas/invasion.test.ts
npm test -- pruebas/taberna.test.ts pruebas/apertura.test.ts pruebas/encuentro.test.ts
```

| Comprobación | Qué detecta |
|---|---|
| [Plano](plano.mjs) | Diferencias entre el SVG guardado y los datos actuales. Calcula las dos rutas, comprueba el umbral y enumera los centros libres. |
| [Escenario](../../pruebas/escenario.test.ts) | Conversión de casillas, modelos, caminos, rutas de habitantes, cruces, casco de La Barcaza, pasarela y conexión obligatoria por el puente. |
| [Vista](../../pruebas/vista.test.ts) | Portada, formatos de pantalla, rueda, gesto táctil, giro y altura ante casas. Desde el mapa, comprobar enfoque bajo el cursor, relieve, bordes, retorno por botón y seguimiento del grupo. |
| [Paisaje](../../pruebas/paisaje.test.ts) | Orientación, distribución y tamaño de las máscaras, exclusiones de flores, posición de las marcas interiores y vuelta a materiales originales. |
| [Invasión](../../pruebas/invasion.test.ts) | Canales de raíces, carga única, luces, avance, uniformes de aceros y partículas, movimiento reducido y ausencia de la máscara. |
| [Taberna](../../pruebas/taberna.test.ts), [apertura](../../pruebas/apertura.test.ts) y [encuentro](../../pruebas/encuentro.test.ts) | Asientos, rutas a la puerta, diálogos, gestos, sonidos, orden de la escena y posiciones al llegar a la misión. |

**Ejemplo de control medible.** La prueba de paisaje toma muestras de `clima.bin` entre 0 y 255. Estas medias redondeadas corresponden a la referencia de La Junquera. Para un bosque, elegir zonas que expresen su intención visual, por ejemplo la transición entre una vaguada y el lomo seco del sendero.

| Medida | Primera zona | Segunda zona | Diferencia observada | Condición de la prueba actual |
|---|---|---|---|---|
| Humedad, canal rojo | Ribera 227 | Tierra alejada del agua 34 | 193 | Mayor que 100 |
| Piedra expuesta, canal azul | Borde del camino fuera de la plaza 146 | Centro del camino 2 | 144 | Mayor que 70 |

Antes de entregar cambios del juego, ejecutar `npm test` y `npm run build`. Este último comprueba TypeScript y compila en `dist`. No publica. Al crear otro escenario, añadir pruebas de sus accesos, estados y excepciones. Las pruebas específicas de La Junquera siguen leyendo el mapa del pueblo.

## Revisión visual en el navegador

Con `npm run dev` activo, abrir los enlaces en pestañas distintas o recargar la página después de cambiar el fragmento. El estado de entrada se lee al iniciar la escena. La niebla permanece hasta volver a cargar el exterior.

| Recorrido | Qué comprobar |
|---|---|
| [Portada y presentación](http://localhost:5173/) | En vista horizontal y vertical, distinguir los cuatro héroes, el estandarte y la ciudad. Revisar la presentación completa y al saltarla. |
| [La Junquera](http://localhost:5173/index.html#junquera) y [materiales originales](http://localhost:5173/index.html?paisaje=original#junquera) | Elegir la misma vista en ambas pestañas. En el puente, seguir las rodadas. En las huertas, comprobar vegetación irregular. En la orilla, examinar espuma y madera húmeda. |
| [La Barcaza](http://localhost:5173/taberna.html) y [versión sin máscaras](http://localhost:5173/taberna.html?paisaje=original) | Revisar puerta, mesa de dados y barra. Probar levantarse, atravesar el cuarto, completar o saltar la escena y salir. |
| [Muelle en calma](http://localhost:5173/index.html#muelle) y [muelle invadido](http://localhost:5173/index.html#niebla) | Observar el avance desde el inicio. Caminar hacia la plaza. Comprobar las tablas bajo el acero, el juncal, las partículas y el regreso de la mancha tras el último héroe. |
| [Niebla con materiales originales](http://localhost:5173/index.html?paisaje=original#niebla) | Confirmar que siguen el manto, los aceros y la misión aunque no se carguen las máscaras opcionales. |
| [Regreso al interior](http://localhost:5173/taberna.html#niebla) | Revisar el estado posterior de luces y conversaciones. Volver a salir y llegar hasta la banda. Probar salto y repetición. |

El comparador local permite aislar dos preguntas diferentes. [Materiales](../../output/La-Junquera.html#materiales) compara el mismo estado con y sin las superficies opcionales. [La niebla](../../output/La-Junquera.html#niebla) compara el pueblo habitado con el invadido. Las capturas son referencias históricas y pueden incluir rótulos anteriores de La Barcaza. El juego en vivo refleja el contenido vigente.

### Registrar una comparación útil

1. Anotar versión, equipo, navegador, tamaño de ventana, escala de dibujo y preferencia de movimiento. Para cada par, fijar el mismo encuadre, lente, posición del grupo y orientación. Esperar a que concluya el fundido antes de juzgar el color.
2. Guardar una toma general, una de juego y una cercana. Para la transformación, añadir un fotograma de llegada del frente, otro del estado final y un recorrido con movimiento. Mantener el mismo tiempo de animación cuando se compare un cambio de materiales.
3. En La Junquera, `lugares` contiene `puente` y `orilla`. El muelle usa `salirDeTaberna()`. Para repetir los otros planos de la galería de niebla en una escena de prueba, usar `Pueblo.ir(lugar, true)` y los pares siguientes. Las ternas están en metros y orden X, Y, Z.

| Vista de referencia | `desde` | `mira` |
|---|---|---|
| Plazoleta | `[-0.5, 2.5, 4.5]` | `[-4.2, 0.8, -4.8]` |
| Juncal | `[10.7, 2.8, 13.7]` | `[18.6, 0.46, 7.8]` |
| Huertas | `[-7.2, 2.2, -24.8]` | `[-8.1, 0.33, -33]` |

El [comparador](../../output/La-Junquera.html) recorta hojas de dos columnas por tres filas. Para sustituir una hoja, colocar a la izquierda la referencia y a la derecha la variante. Las coordenadas se miden desde la esquina superior izquierda de la hoja. La generación de texturas y la compilación dejan las capturas intactas.

| Serie | Hoja en píxeles | Cada toma | Inicio X de cada columna | Inicio Y de cada fila |
|---|---|---|---|---|
| Materiales | 1964 × 1872 | 960 × 540 | 18 y 986 | 90, 684 y 1278 |
| Niebla | 2608 × 2488 | 1280 × 720 | 18 y 1310 | 115, 905 y 1695 |

- Materiales del [exterior](../../output/La-Junquera-Paisaje.jpg), [muelle](../../output/La-Junquera-Muelle.jpg) e [interior](../../output/La-Junquera-Taberna.jpg).
- Niebla en [puente, orilla y muelle](../../output/La-Junquera-Niebla.jpg) y [plazoleta, juncal y huertas](../../output/La-Junquera-Niebla-Detalles.jpg).
- [Recorrido de referencia de 21 segundos](../../output/Mist-and-Blood-La-niebla.mp4) con música. Es un montaje de cámaras del motor. Revisar también la ruta jugable con su interfaz y narrador.

## Rendimiento y accesibilidad

| Mecanismo de La Junquera | Comprobación en un escenario nuevo |
|---|---|
| `BatchedMesh` agrupa edificios y árboles por material. La vegetación usa `InstancedMesh` por sectores de 12 m, o 24 m para flores. | Comparar las llamadas de dibujo en una vista abierta y otra densa. Evitar un material distinto por cada árbol o mata. |
| `detallar` pasa a geometría cercana por debajo de 17 m y lejana por encima de 19 m. A más de 36 m dibuja alrededor del 60 % de las instancias de cada lote. | Recorrer el límite en ambos sentidos. Buscar saltos de densidad y aparición brusca de copas o flores. |
| Se preparan materiales con `compileAsync`. El mapa de sombras se actualiza cada dos cuadros con movimiento y cada diez en reposo normal. | Medir por separado la primera entrada y el paseo con la escena cargada. Revisar tirones al entrar la niebla y al cargar la banda. |
| `cuidarRitmo` revisa bloques de 90 cuadros válidos. Dos bloques consecutivos con media superior a 25 ms reducen la densidad de dibujo a 1 y después a 0,7. Las sombras pasan de 4096 a 2048. | Los 40 cuadros por segundo son la referencia del ajuste automático. Registrar la tasa observada junto con la densidad y la nitidez. Una grabación a 24 fps no mide el rendimiento de juego. |
| `prefers-reduced-motion: reduce` detiene el reloj ambiental, oculta la lluvia y lleva el frente al final. | Probar tanto con la preferencia activa como desactivada. Confirmar orientación, objetivo, subtítulos, controles y resultado final de las escenas. |

En desarrollo, `window.pueblo.medidas` proporciona `triangulos` y `llamadas` del cuadro completo. Para comparar, recorrer dos veces el mismo trayecto con la pestaña visible y las mismas condiciones. Registrar en la ficha una muestra en reposo y otra caminando. Usar el perfil de rendimiento del navegador para el tiempo por cuadro. Comparar también el coste de carga y las advertencias de WebGL. Los recuentos dependen de la vista y del dispositivo.

## Diagnóstico rápido

| Síntoma | Primera comprobación |
|---|---|
| Falta un edificio o árbol | Comparar `nombreDe` o `tipo_semilla` con el nodo del GLB. Revisar el generador, la semilla y la exportación correcta. |
| Hay camino dibujado pero el grupo se detiene | Probar el par `centro` y `celdaEn`, límites enumerados, `libre`, `ocupa` y habitantes quietos. Si la ruta existe, revisar `pisables` y `bultos`. |
| Un tronco tapa a los héroes | Confirmar `conHueco`, actualización de `abrirHuecos` y las dimensiones de dibujo. Revisar desde la cámara fija. |
| El color se ve lavado o la humedad aparece invertida | Separar texturas sRGB de máscaras lineales. Verificar el volteo de ImageBitmap, el origen de `clima.bin` y la proyección en planta del interior. |
| La mancha de la jarra flota o cruza otra mesa | Sincronizar las posiciones locales de [interior.py](../interior.py), `desgaste()` y las alturas de `calmarPiso()`. Volver a generar el paisaje. |
| El suelo desaparece al activar la niebla | Buscar errores del programa de fragmentos. Con un límite de 16 unidades, `SIN_LUMBRE` libera la lectura de `uResplandor` al apagar las ventanas para dejar sitio a `uRaices`. Comprobar las dos variantes en WebGL. |
| Hay niebla y acero pero faltan raíces | Revisar `paisaje=original`, la descarga de `raices.webp` y el aviso de `Niebla.preparar`. La escena conserva el manto si falla la máscara. |
| El efecto invade también la interfaz o los héroes | Comprobar las superficies registradas por `impregnar`, los materiales compartidos y la clave de caché de cada variante. Mantener el efecto en los materiales del entorno. |

## Entrega

Guardar fuentes, datos, recursos de ejecución actualizados y evidencia visual con la ficha. Revisar `git status --short` y `git diff --check`. Comprobar los archivos nuevos además de los modificados, en especial modelos, máscaras y hojas enlazadas. Las carpetas `tmp`, `dist` y los archivos `.blend` quedan fuera del control de versiones. Los enlaces a `output` requieren conservar los archivos junto al comparador. Las referencias de trabajo permanecen fuera de la compilación del juego.

[Completar la ficha](ficha.md) · [Volver a la guía](LEEME.md)
