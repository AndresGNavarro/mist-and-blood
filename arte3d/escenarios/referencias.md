# De un dibujo a un escenario jugable

Abre una conversación en el proyecto **lengua-arcana** y adjunta tu dibujo. Puedes empezar con una foto de un boceto a mano, una captura de tu editor o una ilustración. Si la idea está en otra conversación, adjunta de nuevo las imágenes importantes o indica la ruta donde las guardaste. Así la implementación puede partir de las decisiones y los archivos correctos.

[Plantilla para dibujar en PNG](plantilla.png) · [Plantilla vectorial en SVG](plantilla.svg) · [Ejemplo del bosque](bosque.svg) · [Resultado en el juego](bosque.md) · [Guía del proyecto](LEEME.md)

## Qué ayuda a interpretar la imagen

| Referencia | Qué conviene señalar | Cómo se usa |
|---|---|---|
| Plano visto desde arriba | Una flecha de entrada, el destino, pasos obligados, atajos y obstáculos. Una medida conocida si la tienes. | Trazado del terreno, anchura del camino, pasos libres, agua y colisiones. |
| Vista de ambiente | Luz, color, hora, niebla y materiales. Sirve una sola vista en perspectiva. | Iluminación, contraste, tratamiento de las superficies y distribución de detalle. |
| Detalles opcionales | Un arco, una construcción, una planta característica o un símbolo. | Modelado de aquello que ayuda a reconocer el lugar. |
| Segunda versión del mismo lugar | Qué cambia con la niebla, qué se mantiene y si se abre o cierra algún paso. | Separar la transformación visual de los cambios de reglas. |

**Si solo tienes una imagen**, indica qué parte te interesa conservar. Con una perspectiva se pueden proponer las distancias, las zonas tapadas y la ruta. Con un plano se puede proponer la luz. Si incluyes varias vistas, numera los mismos lugares en todas. Para conservar la composición de una ilustración, añade una flecha desde la posición del observador hacia el punto que está mirando.

**Si dibujas sobre la plantilla**, guarda una copia con otro nombre. El generador del bosque rehace el original. Usa otra capa para las marcas y, si prefieres, oculta la cuadrícula. La escala del juego es de 2 m entre centros vecinos. La cuadrícula de la plantilla representa unos 57 × 80 m. El área de juego puede ser menor o mayor. Si usas una escala libre, basta con una referencia como «el puente mide unos 4 m de ancho».

**Archivos.** Una exportación en PNG, JPG o WebP es suficiente. Conserva el original editable. Las referencias que quieras reutilizar en otras conversaciones pueden guardarse en `arte3d/referencias/lugares/<nombre>/`, por ejemplo `plano.png`, `ambiente.jpg` y `decisiones.md`. Esa carpeta está fuera de los recursos publicados. Si aportas texturas o modelos que deban integrarse directamente, identifícalos por separado e incluye su procedencia y condiciones de uso.

## Mensaje para copiar en otra conversación

> Trabajemos en Mist & Blood dentro de este mismo proyecto. Lee `arte3d/escenarios/LEEME.md`, `arte3d/escenarios/bosque.md` y `arte3d/escenarios/referencias.md`. Implementa un escenario 3D jugable llamado [nombre]. Usa la primera imagen para la distribución y la segunda para la luz y el color. El grupo entra por [lugar], debe pasar por [hito] y llega a [destino]. Conserva [elementos imprescindibles]. Puedes adaptar [elementos flexibles]. Con la niebla [cambios o sin cambio]. Reutiliza la cámara, el movimiento y los materiales compartidos. Deja el mapa como prueba independiente con un enlace local, un plano de casillas y capturas desde el juego. Verifica el recorrido y documenta los ajustes respecto a las imágenes.

Si primero quieres aprobar la distribución, cambia «Implementa un escenario 3D jugable» por «Prepara solo un plano de casillas con la ruta y las cámaras. Espera mi revisión antes de modelar».

## Cómo se traduce al juego

1. **Situar las referencias.** Orientar el dibujo, fijar una medida y marcar los puntos que deben conservarse. Registrar qué se dedujo de la imagen. En este proyecto +X apunta al este y −Z al norte.
2. **Probar el recorrido.** Convertir los puntos a metros y casillas. Comprobar el paso de los cuatro héroes, los accesos, los bloqueos y la vuelta. Mantener el fondo más allá de la zona transitable.
3. **Construir en 3D.** Modelar los volúmenes y los elementos que se ven desde varios lados. Ajustar las cámaras al encuadre pedido. Dibujar materiales, luz y vegetación sobre esa geometría. Una ilustración por sí sola deja partes ocultas que hay que resolver al recorrer el lugar.
4. **Revisar con imágenes comparables.** Guardar una captura limpia desde la vista de referencia y otra desde el tablero. Si hay transformación, conservar el encuadre en ambos estados. Adjunta una captura marcada para pedir cambios precisos, por ejemplo «mueve el roble dos casillas al este y deja el puente donde está».
5. **Dejar constancia.** Completar la [ficha](ficha.md) con referencias, decisiones y pruebas para retomar el escenario en otra conversación. Si solo se pidió una prueba independiente, la conexión al guion queda como decisión aparte.
