# Ficha de escenario · [Nombre]

Copiar este archivo junto a la [guía](LEEME.md) como `ficha-nombre-del-lugar.md`. Sustituir los campos entre corchetes. Dejar como pendiente lo que aún no se haya revisado e indicar el motivo cuando una prueba no corresponda.

**Versión o revisión** [identificador] · **Fecha** [día] · **Responsable** [nombre] · **Estado** [boceto, jugable, revisión o aprobado]

## Imágenes de referencia

- [Archivos o rutas del plano, ambiente y detalles](referencias.md). Guardar la copia de trabajo con un nombre propio.
- **Conservar** — [hitos, orientación, recorridos y encuadres imprescindibles].
- **Adaptar** — [zonas libres para interpretar, escala conocida o deducida y decisiones sobre formas ocultas].
- **Comparar** — [enlaces a las capturas y explicación de cualquier cambio de distribución].

## Intención y recorrido

- **Primera impresión** — [qué percibe el jugador en los primeros segundos].
- **Objetivo visible** — [qué debe encontrar y cómo lo identifica].
- **Entrada, paso y destino** — [hitos en orden y rutas alternativas].
- **Cambio de estado** — [desencadenante, qué cambia, qué conserva su silueta y qué ocurre al volver].
- **Referencia de La Junquera** — [toma comparable y motivo de la elección].
- **Diferencia propia del lugar** — [qué lo hace reconocible].

| Punto | X y Z en metros | Casilla X e Y | Qué se debe ver o poder hacer |
|---|---|---|---|
| Acceso y grupo | [ ] | [ ] | [ ] |
| Paso obligado | [ ] | [ ] | [ ] |
| Punto de interés | [ ] | [ ] | [ ] |
| Cambio de estado | [ ] | [ ] | [ ] |
| Destino y salida | [ ] | [ ] | [ ] |

**Plano y límites** [enlace y extensión]. **Cruce que debe fallar** [trayecto bloqueado y motivo]. **Ocupación** [objetos, márgenes, excepciones y posiciones de espera].

**[Mapa completo](LEEME.md#4-vista-aérea-de-todos-los-escenarios)** · Centro X y Z [ ] · Lado en metros [ ] · Enlace con `?vista=mapa` [ ] · Qué enemigos se pueden ver y cuándo [ ].

## Combate y nivel

Completar si el escenario tiene combate, según el [sistema de niveles](../../GDD.md#preparar-un-escenario-con-niveles). **N** es el nivel de la misión, de 0 a 7, y **H**, el número de héroes. El oro, la experiencia al ganar, el daño de las trampas y los números de los enemigos salen de N y no se anotan. Escribir en cada casilla «no», «normal» o «élite».

| Enemigo | Casilla X e Y | 2 héroes | 3 héroes | 4 héroes |
|---|---|---|---|---|
| [ ] | [ ] | [ ] | [ ] | [ ] |
| Refuerzos: cuándo, cuántos y tope | [ ] | [ ] | [ ] | [ ] |

**Se gana cuando** [ ]. **Trampas** [casillas y estado que dan, si lo hay]. **Cofres** [casillas y qué guarda cada uno]. **Objetos con vida o metas con cantidad** [cuenta con N y H].

## Arte y construcción

| Decisión | Elección del escenario | Archivo o parámetro que la controla |
|---|---|---|
| Primer plano, hito y horizonte | [ ] | [ ] |
| Paleta, sombras y acentos | [ ] | [ ] |
| Geometría, alturas y colisiones | [ ] | [ ] |
| Materiales, escala, máscaras y canales | [ ] | [ ] |
| Semillas, especies y zonas libres | [ ] | [ ] |
| Viento, agua, partículas y sonido | [ ] | [ ] |
| Luz, profundidad, cámara y oclusiones | [ ] | [ ] |
| Transformación y respuesta del grupo | [ ] | [ ] |
| Narración, acciones y transiciones | [ ] | [ ] |

**Componentes reutilizados** [archivos]. **Dependencias adaptadas** [mapa, alturas, rutas de recursos, materiales, vistas y guion]. **Generación** [herramientas, versiones, comandos en orden y archivos resultantes].

## Evidencia de juego

Anotar cámara como `desde → mira` en X, Y, Z. Usar la misma lente, exposición, resolución y posición del grupo al comparar. Identificar el instante si hay animación.

| Toma | Cámara y estado | Evidencias antes y después | Observación y decisión |
|---|---|---|---|
| Vista general | [ ] | [ ] | [ ] |
| Mapa al alejarse al máximo, zoom sobre el cursor o entre dos dedos y retorno por botón | [Dos zonas opuestas y un obstáculo] | [Horizontal y vertical] | [Comprobar que se conserva la ruta del grupo] |
| Tablero con los cuatro héroes | [ ] | [ ] | [ ] |
| Detalle de material o vegetación | [ ] | [ ] | [ ] |
| Obstáculo entre cámara y grupo | [ ] | [ ] | [ ] |
| Transición o encuentro | [ ] | [ ] | [ ] |

**Equipo, navegador y versión** [ ]. **Resolución, escala de dibujo y ajuste de calidad** [ ]. **Trayecto y duración de la medición** [ ].

| Muestra | Tiempo por cuadro o fps | Llamadas y triángulos | Diferencia frente a la referencia en el mismo equipo |
|---|---|---|---|
| Reposo | [ ] | [ ] | [ ] |
| Paseo por el sector más denso | [ ] | [ ] | [ ] |
| Transformación o efecto más costoso | [ ] | [ ] | [ ] |

## Revisión de entrega

- [ ] Los cuatro héroes caben al entrar, salir y reagruparse. Las rutas esperadas funcionan y las barreras bloquean el paso previsto.
- [ ] El terreno, los clics, las marcas, el agua y los pies coinciden. La cuadrícula se lee tanto en luz como en sombra.
- [ ] La silueta del hito guía el recorrido. Las copas y los techos dejan ver al grupo al seguirlo.
- [ ] El detalle cercano conserva la escala. La vegetación lejana se simplifica sin saltos molestos.
- [ ] La entrada directa, la secuencia completa, el salto y el retorno producen el estado previsto. Se revisaron audio y subtítulos.
- [ ] Se probaron vistas horizontal y vertical, movimiento reducido y los controles aplicables de ratón y pantalla táctil.
- [ ] Se comprobó la carga con y sin las máscaras opcionales. Se registraron avisos de WebGL y fallos de recursos.
- [ ] Las pruebas y la compilación tienen un resultado anotado. Se conservaron fuentes, salidas y referencias visuales reproducibles.

**Pruebas ejecutadas y resultados** [comandos, fecha y resultado].

**Pendientes, excepciones y riesgo visible** [qué falta y en qué situación aparece].

**Decisión de revisión** [qué se conserva, qué se ajusta y quién lo validó].

[Consultar métodos de comprobación](produccion.md) · [Ver la referencia técnica](la-junquera.md)
