# Mist & Blood · Documento de diseño (GDD)

**Borrador 0.5 · 29 de diciembre de 2026 · Contiene los secretos de la historia**

Resume qué es el juego, qué ya está resuelto y qué falta. El detalle vive en otros documentos, enlazados en cada sección. Si este documento y el [manual 1.41](impresion/manual-de-reglas-1.41.pdf) no coinciden en una regla, manda el manual.

| Marca | Significa |
| --- | --- |
| **Decidido** | Aprobado, o parte del manual vigente |
| **En prueba** | Existe como borrador o prototipo, y puede cambiar |
| **Por decidir** | Nadie lo ha definido. Las sugerencias se señalan como tales |

[1. Visión](#1-visión) · [2. Ciclo de juego](#2-ciclo-de-juego) · [3. Reglas](#3-reglas-de-combate) · [4. Recitar](#4-recitar) · [5. Héroes](#5-héroes) · [6. Enemigos](#6-enemigos) · [7. Mundo](#7-mundo-e-historia) · [8. Misiones](#8-campaña-y-misiones) · [9. Progresión](#9-progresión) · [10. Arte](#10-arte) · [11. Sonido](#11-sonido) · [12. Pantallas](#12-pantallas) · [13. Técnica](#13-técnica) · [14. Estado y etapas](#14-estado-y-etapas) · [15. Contradicciones](#15-contradicciones-por-resolver) · [16. Decisiones](#16-decisiones-pendientes)

---

## 1. Visión

> Un RPG táctico cooperativo de fantasía oscura en el que los hechizos se recitan en voz alta. Cuanto más te atreves a recitar, más fuerte sale el hechizo. Si te equivocas, no sale nada.

| | | Estado |
| --- | --- | --- |
| Nombre | Mist & Blood, con la interfaz en español | Decidido |
| Género | Táctico por turnos, con cartas, en hexágonos | Decidido |
| Jugadores | Cooperativo en línea, hasta 4 | Decidido |
| Plataforma | Escritorio, Windows y Mac, con demo web | Decidido |
| Presupuesto | Cero: herramientas gratuitas | Decidido |
| Público | — | Por decidir |
| Duración de una misión | — | Por decidir; se mide con la prueba en papel |
| Precio y modelo de venta | — | Por decidir |

**Pilares**

1. **La voz es una apuesta.** Decides hasta dónde recitar y lo arriesgas todo en cada verso.
2. **Tus cartas son tu aguante.** Las usas para actuar, las pierdes al descansar y las sacrificas para no recibir daño.
3. **El suelo recuerda.** Cada hechizo deja un elemento, y dos juntos cambian el terreno para todos.
4. **Nadie cruza solo la niebla.** Los héroes se complementan, y las misiones castigan al que juega por su cuenta.

**Qué no es** (sugerencia, por confirmar): no es competitivo, no premia la rapidez de reflejos y no explica todo su misterio al principio.

## 2. Ciclo de juego

| Escala | Qué se hace | Estado |
| --- | --- | --- |
| **Turno** | Usar la mitad superior de una carta y la inferior de otra | Decidido |
| **Ronda** | Elegir dos cartas, revelar, actuar por iniciativa y cerrar | Decidido |
| **Misión** | Cumplir el objetivo antes de quedarse sin vida o sin cartas | Decidido |
| **Entre misiones** | Volver al pueblo, sumar experiencia y oro, subir de nivel y elegir a dónde ir | Decidido en parte |
| **Campaña** | Avanzar por capítulos y descubrir qué hay detrás de la niebla | En prueba |

Ya está decidido qué se gana: [experiencia y oro](#9-progresión). Falta decidir qué se compra con el oro y qué ventaja da cada nivel.

## 3. Reglas de combate

**Decidido.** Están completas en el [manual 1.41](impresion/manual-de-reglas-1.41.pdf). En resumen:

- **Cartas.** Cada héroe tiene 8 y usa 2 por ronda. Cualquier mitad se puede cambiar por una acción básica: Golpear 2 o Mover 2.
- **Ataque.** Número de la carta, más bonos, más d20, menos escudo. Un 1 falla y un 20 duplica.
- **Escudo.** Resta su número a cada ataque que recibas, sin gastarse, hasta cerrar la ronda. Varios se suman. Solo frena ataques: no detiene heridas, trampas, Lava, represalia ni el rebote de un conjuro. Es la regla de Gloomhaven.
- **Represalia.** Quien ataque desde una casilla adyacente recibe ese daño después de su ataque, si el atacado sigue en pie. No tira dado. Es la regla de Gloomhaven.
- **Aguantar.** Se puede anular un golpe perdiendo 1 carta de la mano o 2 usadas.
- **Descansar.** Recupera las cartas usadas, menos una. En el descanso corto sale al azar; el largo deja elegir y cura 2, pero ocupa un turno.
- **Quedar fuera.** Al llegar a 0 de vida o al no poder juntar dos cartas. Cada héroe puede ser levantado una sola vez, y solo por una carta que lo diga.
- **Estados.** Aturdir, Inmovilizar, Silenciar, Herir, Envenenar, Curar, Sigilo, Ventaja, Desventaja, Maldición y Bendición.

**Elementos.** Duran hasta el final de la ronda siguiente y afectan por igual a héroes y enemigos. Caen donde ocurre el hechizo: en la casilla del enemigo, en la de quien recibe el escudo, en la tuya si es de área y en cada casilla recorrida si es de movimiento.

| Mezcla | Da | Efecto |
| --- | --- | --- |
| Fuego + agua | Vapor | Desventaja al atacar desde ahí o a quien esté ahí |
| Agua + tierra | Lodo | Entrar cuesta 2 |
| Fuego + aire | Incendio | Se extiende y hiere a quien termine ahí |
| Fuego + tierra | Lava | 1 de daño al formarse o al entrar. El Baluarte es inmune |
| Agua + aire | Escarcha | Actúa al final de la ronda |
| Tierra + aire | Remolino | Lanza hasta 3 casillas al azar |

La luz y la oscuridad, con sus nueve combinaciones, aparecen a partir del tercer capítulo.

| Mezcla | Da | Efecto |
| --- | --- | --- |
| Luz + fuego | Fulgor | Da Bendición al formarse o al entrar |
| Luz + agua | Manantial | Cura 1 a quien termine ahí |
| Luz + tierra | Cristal | Escudo 1 mientras siga ahí |
| Luz + aire | Claridad | 1 segundo más de brecha por verso |
| Oscuridad + fuego | Brasa oculta | Al entrar alguien, 3 chispas de 1 de daño |
| Oscuridad + agua | Ponzoña | Envenena al formarse o al entrar |
| Oscuridad + tierra | Fosa | Inmoviliza al formarse |
| Oscuridad + aire | Silencio | Ahí no se recita |
| Luz + oscuridad | Eclipse | Da Maldición al formarse o al entrar |

**Si cae otro elemento donde ya hay uno** (manual, página 10): el mismo elemento renueva su duración; uno distinto forma el compuesto de los dos.

**Varios compuestos en una casilla** (decidido el 29 de diciembre de 2026). Caben **seis**, que es lo que se puede dibujar. Con seis, la casilla está **llena** y no recibe nada más.

1. Un compuesto ya no se mezcla. El elemento que le cae encima **espera a su lado**, aunque sea uno de los que lo formaron.
2. Si después cae otro distinto, los dos sueltos forman un compuesto más.
3. Todos cuentan a la vez, y cada ficha lleva su propia duración.
4. Si se repite un compuesto que ya está ahí, solo se renueva: no vuelve a hacer su efecto de «al formarse».
5. Al formarse uno, solo actúa el nuevo. Al entrar o al terminar el turno ahí, actúan todos en este orden: **daño, estados, curación y, al final, el Remolino**.
6. Si una carta deja dos elementos a la vez, se combinan entre sí. Un compuesto que ya viene hecho, como la Lava de un conjuro, entra aparte: el elemento en espera sigue esperando.
7. Al gastar, se elige una sola ficha; las demás se quedan.
8. **Casilla llena.** Con seis compuestos, el elemento o compuesto que caiga ahí se pierde. Vuelve a recibir cuando baja a cinco, porque alguien gasta uno o porque se acaba. Si ya había un elemento en espera, se queda esperando.

| Si coinciden | Qué pasa |
| --- | --- |
| Varios que dan desventaja | Sigue siendo una sola |
| Escudo o segundos de brecha | Se suman |
| Silencio y Claridad | Gana el Silencio: ahí no se recita |
| Fulgor y Eclipse | Bendición y Maldición se anulan. La siguiente tirada usa las 20 caras del d20. |
| Brasa oculta con otros | Al entrar alguien, se apaga ella; los demás siguen |
| Lava, Incendio o Ponzoña con otros | Los enemigos rodean la casilla |
| Lava con otros y entra el Baluarte | No le afecta la Lava; los demás, sí |

**En prueba:** en una casilla llena tampoco se renueva un compuesto repetido, para que no se quede llena para siempre. También hay que vigilar dos parejas fuertes: Fosa con Ponzoña, y Cristal con Manantial.

**Eclipse** (luz + oscuridad) da **Maldición** a quien esté en la casilla al formarse o entre después. En su siguiente tirada del d20 solo puede sacar **1, 2 o 3**. El 1 falla y el 2 o el 3 dan +0.

**Fulgor** (luz + fuego) da **Bendición** a quien esté en la casilla al formarse o entre después. En su siguiente tirada del d20 solo puede sacar **18, 19 o 20**. El 18 y el 19 dan +2 y el 20 duplica el ataque.

Ambos estados afectan por igual a héroes y enemigos. En mesa, repite el d20 hasta obtener uno de los tres números válidos. Con Ventaja o Desventaja, aplica la regla a cada dado antes de elegir el mejor o el peor. El estado se consume al resolver esa tirada, aunque el ataque tenga más objetivos.

**Cristal** (luz + tierra): quien esté ahí tiene **Escudo 1** mientras no salga de la casilla, sea héroe o enemigo. Se suma a cualquier otro escudo. Ya no rebota proyectiles.

**En prueba.** Sin Ventaja ni Desventaja, cada resultado válido tiene la misma probabilidad. Conviene comprobar en mesa el efecto de un crítico en una de cada tres tiradas con Bendición y de un fallo en una de cada tres con Maldición.

### Iconos de las cartas

**Decidido.** En los niveles y en los textos, el icono sustituye a la palabra. Los títulos de mover, recoger, atraer y empujar llevan el icono y la palabra, como «Mover 3». Atraer, Empujar y Objetivos la llevan también en los textos, como en Gloomhaven.

- **Un símbolo por idea.** El mismo dibujo sirve para acciones físicas y conjuros.
- **La cifra es su valor,** junto al icono o dentro de él.
- **Encima de los niveles** solo va a quién afecta, como «Para ti», y el alcance, con su arco. Lo común a todos se escribe una vez, debajo.
- **Los estados llevan su nombre y, detrás, su icono,** el mismo hexágono de la página 13 del manual. Vale también conjugados, como «queda herido».

**Acciones**

| Icono | Nombre | Significado |
| --- | --- | --- |
| <img src="impresion/iconos-cartas/espada.png" width="60" alt="Golpear"> | Golpear | Ataque. La cifra es el daño. Sin alcance, solo a un enemigo adyacente |
| <img src="impresion/iconos-cartas/arco.png" width="60" alt="Alcance"> | Alcance | Hasta cuántas casillas llega. Va junto a Golpear o encima de los niveles |
| <img src="impresion/iconos-cartas/objetivo.png" width="60" alt="Objetivos"> | Objetivos | A cuántos enemigos distintos ataca, siempre dentro del alcance. Sin este icono, a uno solo |
| <img src="impresion/iconos-cartas/mover.png" width="60" alt="Mover"> | Mover | Hasta esas casillas |
| <img src="impresion/iconos-cartas/recoger.png" width="60" alt="Recoger"> | Recoger | Las monedas a esas casillas o menos |
| <img src="impresion/iconos-cartas/escudo.png" width="60" alt="Escudo"> | Escudo | Resta ese número a cada ataque de la ronda |
| <img src="impresion/iconos-cartas/cura.png" width="60" alt="Curar"> | Curar | Da vida |
| <img src="impresion/iconos-cartas/ventaja.png" width="60" alt="Dar ventaja"> | Dar ventaja | Dos d20 y cuenta el mejor |
| <img src="impresion/iconos-cartas/estado.png" width="60" alt="Aturdir"> | Estado | Aquí, Aturdir. Cada uno tiene su dibujo y su color, y va detrás de su nombre |
| <img src="impresion/iconos-cartas/reaccion.png" width="60" alt="Reacción"> | Reacción | Ocurre en el turno de otro |
| <img src="impresion/iconos-cartas/cambio.png" width="60" alt="Cambiar de lugar"> | Cambiar de lugar | Con otra figura |
| <img src="impresion/iconos-cartas/atraer.png" width="60" alt="Atraer"> | Atraer | Acerca a un enemigo hasta esas casillas |
| <img src="impresion/iconos-cartas/empujar.png" width="60" alt="Empujar"> | Empujar | Aleja a un enemigo hasta esas casillas |

**Conjuros**

| Icono | Nombre | Significado |
| --- | --- | --- |
| <img src="impresion/iconos-cartas/niveles.png" width="60" alt="Nivel"> | Nivel | Uno, dos o tres rombos: base, resonante y arcano |
| <img src="impresion/iconos-cartas/danio.png" width="60" alt="Ataque del conjuro"> | Ataque del conjuro | El mismo símbolo que Golpear, porque también tira el d20 |
| <img src="impresion/iconos-cartas/vescudo.png" width="60" alt="Escudo del conjuro"> | Escudo del conjuro | La cifra va dentro |
| <img src="impresion/iconos-cartas/vcurar.png" width="60" alt="Vida que cura"> | Vida que cura | La cifra va dentro |
| <img src="impresion/iconos-cartas/vmover.png" width="60" alt="Casillas que mueve"> | Casillas que mueve | La misma bota que Mover |
| <img src="impresion/iconos-cartas/elemento.png" width="60" alt="Elemento"> | Elemento | El que deja en el mapa ese nivel, o esa acción física. Hay una ficha por elemento y por combinación, y caben varias en una casilla |
| <img src="impresion/iconos-cartas/elegir.png" width="60" alt="Elemento a elegir"> | Elemento a elegir | Lo decide quien lanza el conjuro: fuego, agua, tierra o aire |
| <img src="impresion/iconos-cartas/mas.png" width="60" alt="Bono"> | Bono | Lo que ese nivel suma al hechizo base |
| <img src="impresion/iconos-cartas/ignora.png" width="60" alt="Ignora escudo"> | Ignora escudo | Esos puntos de escudo no frenan el ataque |
| <img src="impresion/iconos-cartas/represalia.png" width="60" alt="Represalia"> | Represalia | Quien ataque desde una casilla adyacente recibe ese daño |

**Duración, experiencia y pérdida**

| Icono | Nombre | Significado |
| --- | --- | --- |
| <img src="impresion/iconos-cartas/ronda.png" width="60" alt="Esta ronda"> | Esta ronda | El efecto dura hasta cerrarla |
| <img src="impresion/iconos-cartas/persistente.png" width="60" alt="Persistente"> | Persistente | La carta se queda en la mesa |
| <img src="impresion/iconos-cartas/usos.png" width="60" alt="Usos de una persistente"> | Usos de una persistente | En orden. Al completar el último, la carta se pierde |
| <img src="impresion/iconos-cartas/usoel.png" width="60" alt="Uso con elemento"> | Uso con elemento | Deja ese elemento en lugar de dar experiencia |
| <img src="impresion/iconos-cartas/exp.png" width="60" alt="Experiencia"> | Experiencia | La que se gana al usar esa mitad. Bajo un arco, pide llegar a ese verso |
| <img src="impresion/iconos-cartas/olvida.png" width="60" alt="La carta se pierde"> | La carta se pierde | Al usar esa mitad |

**En toda la carta**

| Icono | Nombre | Significado |
| --- | --- | --- |
| <img src="impresion/iconos-cartas/ini.png" width="60" alt="Iniciativa"> | Iniciativa | El número más bajo actúa primero |
| <img src="impresion/iconos-cartas/basicas.png" width="60" alt="Acciones básicas"> | Acciones básicas | Golpear 2 arriba y Mover 2 abajo |
| <img src="impresion/iconos-cartas/area.png" width="60" alt="Casillas afectadas"> | Casillas afectadas | En rojo. Tú eres el centro y el dibujo se puede girar |
| <img src="impresion/iconos-cartas/lejos.png" width="60" alt="Casillas a distancia"> | Casillas a distancia | En rojo y sin ti en el dibujo. Basta con que una esté dentro del alcance |
| <img src="impresion/iconos-cartas/puntos.png" width="60" alt="Línea de puntos"> | Línea de puntos | Separa dos efectos de la misma mitad |
| <img src="impresion/iconos-cartas/furia.png" width="60" alt="Furia"> | Furia | Reserva del Baluarte. Su carta tiene un espacio por punto |

La página 20 del [manual 1.41](impresion/manual-de-reglas-1.41.pdf) los explica a quien juega; la 10 muestra las fichas de elementos. Cualquier icono nuevo se agrega en los dos sitios.

## 4. Recitar

**Decidido.** Cada conjuro tiene dos o tres versos en latín medieval con runas intercaladas. Se empieza por el primero y se decide en cuál parar. Lleva dos, base y resonante, cuando su carta de referencia tiene un solo bono: así son *Vendaval*, *Granizo*, *Crecida*, *Fuego fatuo* y, del Baluarte, *Temblor*.

| Nivel | Se recita | Proyectil | Escudo | Área |
| --- | --- | --- | --- | --- |
| Base | Un verso | 2 | 1 | 1 |
| Resonante | Dos versos | 4 | 2 | 2 |
| Arcano | Los tres | 8 | 3 | 4 |

La tabla es la guía general. En una carta con referencia mandan [los números de esa referencia](#wiki-de-cartas-y-números-de-referencia).

- **Todo o nada.** Una sílaba mal dicha, una pausa a medio verso o quedarse sin tiempo quiebra el conjuro.
- **El conjuro quebrado rebota.** Quien lo recitó recibe 1 de daño y se queda sin esa mitad; la carta pasa a sus usadas. El escudo no lo frena, porque no es un ataque; se puede anular con cartas.
- **Solo las runas y los versos van en latín medieval (decidido el 31 de diciembre de 2026).** Las runas son palabras reales: Ignis, Unda, Terra, Aer. El nombre y los textos de cada carta siguen en español. La [tabla de runas y versos](output/Runas_y_versos_en_latin.md) da el significado de cada uno. Falta que lo revise alguien que sepa latín medieval.
- **Las runas dan significado.** No agregan un efecto al recitarlas. El verso debe tener sentido con sus runas, y la carta marca el elemento.
- **Cada nivel se distingue a simple vista.** El gesto y el efecto cambian, no solo el tamaño.
- **La voz se califica en el equipo de quien recita.** Hoy el audio no se envía ni se guarda. A los demás les bastaría recibir el resultado.
- **Sin micrófono,** en la mesa, otra persona escucha y lleva el cronómetro.

**Por decidir**

- Si el daño de proyectil (2, 4 y 8) y de área (1, 2 y 4) se queda. Los inventamos nosotros; no salen de Gloomhaven.
- Con cuánta vida levanta *Traer de vuelta*. Usa los puntos de su escudo, así que ahora son 1, 2 o 3. Se verá al rediseñar a la Velada.
- Si los demás te oyen recitar. Es parte de la gracia de hacerlo en grupo, pero exige transmitir la voz.
- Cómo juega quien no puede o no quiere hablar.
- Qué premia quedarse en el nivel base, además de ser más seguro.
- Si un arcano con un 20 debe hacer 16 de daño o llevar un tope.
- Si el reconocimiento distingue bien los versos en latín. La prueba de voz ya usa los versos de «Lengua de fuego». Con voces sintéticas salen 49 de los 50 recitados bien dichos (falla uno de *Vendaval*, en «Aer») y se quiebran los errores probados, salvo cambiar «b» por «m» (bóla, móla). Falta medirlo con personas.
- Si los tiempos de la brecha alcanzan. Con los del ejemplo (3, 5,5 y 8,5 s), una voz sintética rápida tarda 2,7, 6,5 y 11,6 s en «Lengua de fuego»: solo llega al primer verso.

## 5. Héroes

| Héroe | Vida | Papel | Por qué va a la capital | Mazo con las reglas actuales |
| --- | --- | --- | --- | --- |
| **Baluarte** | 10 | Aguanta y controla el espacio, con tierra y fuego | Fue soldado de la Corona, rompió campanas y desertó | En prueba |
| **Cronista** | 6 | Hace daño con la voz y deja elementos | Dibuja mapas de los pueblos perdidos | En prueba |
| **Ballestera** | 11 | Marca, frena y remata de lejos | Rompieron la campana de su pueblo y no sabe volver | Pendiente |
| **Velada** | 13 | Mueve, esconde y levanta a los demás | Busca a quienes se pierden en la niebla | Pendiente |

- Los cuatro tienen modelo, animaciones y un mazo de 8 cartas hecho con las reglas 1.0. Ese mazo debe rehacerse. **Regla de diseño:** ninguna carta se parece a otra.
- El manual ya trae un conjuro de ejemplo por héroe: Dardo de fuego, Fila de bronce, Lluvia de virotes y Traer de vuelta.
- **Baluarte con Furia (en prueba).** Nueve cartas que acumulan hasta 3 de Furia, que se conserva entre rondas. La Erupción gasta los 3, hace 2 de daño a cada enemigo adyacente y deja fuego en su casilla, no Lava. Ver la [propuesta](output/Baluarte/Propuesta-furia.md). **Decidido:** lleva sus 9 cartas a la misión, como su referencia; una carta puede llevar conjuro en las dos mitades; todo bono se gana recitando. Su identidad es la de un volcán y gastar la Furia es su erupción; los nombres de las cartas ya siguen esa idea y la [personalidad](output/Baluarte/Propuesta-personaje.md) está propuesta, sin aprobar.
- **Baluarte, inmune a la Lava (decidido el 29 de diciembre de 2026).** Es su segundo rasgo, junto a la Furia. No recibe daño al formarse Lava en su casilla, al entrar en ella ni si lo empujan, sea suya o de otro. Como no es daño recibido, tampoco le da Furia. El fuego, el Incendio y las heridas sí le afectan. Está escrito en su carta de Furia, y sobre las cartas el manual dice que mandan ellas.
- **Cronista de los cuatro elementos (en prueba).** Diez cartas de nivel 1 a partir del Elementalist, con agua en lugar de hielo y tierra en lugar de planta. Diez de sus veinte mitades son conjuros. Otras cuatro son ataques sin versos que dejan una combinación entera, lista para que otra persona la aproveche. **Decidido el 29 de diciembre de 2026:** tiene la vida de su referencia, 6, y lleva 10 cartas a la misión. Las cartas y los puntos que lista la [propuesta](output/Cronista/Propuesta-mazo.md) siguen por confirmar. Sus veinte mitades ya se ven en el [patio](http://localhost:5173/habilidades.html#cronista), en Corte de tinta y pendientes de revisión; el combate todavía usa el mazo anterior.
- **Quinto y sexto héroe (por decidir).** Nara e Ilyas solo tienen un símbolo guardado. Con un máximo de 4 jugadores no hacen falta; servirían para dar más de dónde elegir.

> **Origen del mazo de prueba.** Se adaptó de un personaje de Gloomhaven. Los nombres, textos y versos son nuevos, pero la estructura de las cartas sigue de cerca al original. Conviene alejarla antes de publicar o vender.

Más detalle: [mazos de la Ballestera y la Velada](output/Mazos_Ballestera_y_Velada.md), escritos con las reglas anteriores.

## 6. Enemigos

**Decidido.** Cada tipo tiene un mazo de acciones. Van por el héroe más cercano y se mueven lo justo para atacarlo.

| Enemigo | Vida en nivel 1 | Qué obliga a hacer | Estado |
| --- | --- | --- | --- |
| **Bandido** | 6 | No quedarse solo | Reglas, modelo y animaciones |
| **Jefe de los bandidos** | 10 por héroe | No amontonarse; callar su llamado con un hechizo | Reglas, modelo y animaciones |
| **Eco** | 3 | Evitar que te rodeen | Reglas |
| **Guardián** | 10 y Escudo 1; élite, 11 y Escudo 2 | Esperar el momento y romper su escudo | Reglas |
| **Silenciador** | — | Jugar cuando la magia falla | Solo la idea |
| **El Farolero** | 7 (en prueba) | Medir la distancia | Diseño aprobado; reglas en prueba |
| **El Surcador** | — | Por decidir | Diseño aprobado; sin reglas |

**Decidido:** todos sueltan oro al morir. La regla está en [Progresión](#9-progresión).

### Enemigos por nivel

Cada casilla lleva **vida · mover · golpear**. Los marcados con * añaden al final su escudo.

| Nivel de la misión | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Eco | 2 · 3 · 1 | 3 · 3 · 1 | 3 · 3 · 2 | 5 · 3 · 2 | 6 · 3 · 3 | 8 · 3 · 3 | 9 · 4 · 3 | 11 · 4 · 3 |
| Eco élite | 4 · 3 · 2 | 5 · 3 · 2 | 5 · 4 · 3 | 7 · 4 · 3 | 8 · 4 · 4 | 11 · 4 · 4 | 12 · 5 · 4 | 15 · 5 · 4 |
| Bandido | 5 · 2 · 2 | 6 · 3 · 2 | 6 · 3 · 3 | 9 · 3 · 3 | 10 · 4 · 3 | 11 · 4 · 4 | 14 · 4 · 4 | 16 · 5 · 4 |
| Bandido élite * | 9 · 2 · 3 · 0 | 9 · 2 · 3 · 1 | 10 · 2 · 4 · 1 | 10 · 3 · 4 · 2 | 11 · 3 · 4 · 2 | 12 · 3 · 5 · 2 | 14 · 3 · 5 · 2 | 14 · 3 · 5 · 3 |
| Guardián * | 10 · 1 · 3 · 0 | 10 · 1 · 3 · 1 | 11 · 1 · 4 · 1 | 11 · 1 · 4 · 2 | 12 · 2 · 4 · 2 | 13 · 2 · 5 · 2 | 16 · 2 · 5 · 2 | 16 · 2 · 5 · 3 |
| Guardián élite * | 10 · 2 · 4 · 1 | 11 · 2 · 4 · 2 | 14 · 2 · 5 · 2 | 15 · 2 · 5 · 3 | 17 · 2 · 6 · 3 | 19 · 3 · 6 · 3 | 20 · 3 · 7 · 3 | 21 · 3 · 7 · 4 |
| Jefe (vida por héroe) | 8 · 3 · 3 | 10 · 3 · 3 | 12 · 4 · 3 | 13 · 4 · 4 | 15 · 4 · 4 | 16 · 5 · 5 | 19 · 5 · 5 | 23 · 5 · 5 |

- **De dónde salen.** Son las tablas de cuatro monstruos de Gloomhaven parecidos a los nuestros: el bandido, de *Bandit Guard*, que en nivel 1 ya era idéntico; el jefe, de *Bandit Commander*; el Guardián, de *Stone Golem*, y el Eco, de *Vermling Scout*.
- **Qué cambió en nivel 1.** El Eco pasó de 4 a 3 de vida; el jefe, de 11 a 10 por héroe; el Guardián, de 9 a 10 con Escudo 1, y su élite, de 18 a 11 con Escudo 2.
- **Acciones.** Están escritas para el enemigo normal en nivel 1. En los demás casos se suma o se resta a Mover y a Golpear lo que cambie en la tabla. Quien no se mueve sigue sin moverse, y los bonos, como el +2 de *A traición*, no cambian.
- **Escudo propio.** Funciona como el de los héroes, pero no se acaba al cerrar la ronda. Se suma al de las acciones.
- **Bandido élite.** Desde el nivel 4, sus golpes dejan con desventaja.
- **Enemigos nuevos.** Cada uno se crea con su tabla de los ocho niveles, tomada de un monstruo de referencia.

**Por decidir:** el jefe de referencia no puede ser aturdido ni inmovilizado. El nuestro sí.

**El Farolero (en diseño desde el 29 de diciembre de 2026).** Es el primer monstruo de la niebla: un depredador de emboscada de 2.8 metros que atrae a los viajeros con su luz. Ya se puede ver en el patio de habilidades. **Decidido el 31 de diciembre de 2026:** es la primera criatura que se conoce, en el prólogo. **En prueba:** sus reglas y su tabla por nivel, tomadas de *Living Corpse*, en el [prólogo](output/Prologo_tres_fases.md#el-farolero-primeras-reglas). Ver la [ficha](output/El_Farolero.md).

**El Surcador (diseño aprobado el 30 de diciembre de 2026).** Es el segundo monstruo de la niebla: una bestia ciega de seis patas, de 1.90 metros de alto que siente las pisadas con los filamentos de la boca. Sus colmillos dejan surcos que los viajeros confunden con los de un carruaje. Le cuesta encontrar presas sobre roca. Ya se puede ver en el patio de habilidades. Faltan sus reglas, su tabla por nivel, cuántas casillas ocupa y en qué misión aparece. Ver la [ficha](output/El_Surcador.md).

**Ideas sin aprobar:** el Humanoide espinoso y La Mortaja. Hay láminas en `arte3d/referencias/enemigos`, pero no forman parte del juego ni de la historia.

## 7. Mundo e historia

**Decidido.** La versión vigente es [El reino de las campanas rotas](output/Vespera_Lore_nuevo.md).

> La niebla separa a los pueblos. Quien tiene acero la cruza por donde quiere. Los demás solo llegan hasta donde alcanza su cuerda.

- **La niebla** cubre todo entre un pueblo y otro, y no está vacía.
- **El acero** la aparta y potencia la magia. Sale de tres objetos gigantes y solo lo llevan los guerreros magos y la nobleza.
- **Las cuerdas** unen a los pueblos, pero no apartan la niebla ni protegen. Ninguna llega a las grandes ciudades.
- **Las ciudades** son Belforte (La Campana), Salvedra (El Arpa) y Nivaria (El Cuerno).
- **La Junquera** es el pueblo de cordeleros donde empieza todo.

**Cómo se cuenta**

- La trama se suelta poco a poco: cada misión da una pista, no la explicación.
- La magia no cuesta recuerdos. Recitar es una mecánica y no necesita justificación.
- La historia la decide su autor. Los nombres del mundo que no se han confirmado son provisionales.

**Secretos reservados** (no van en textos del juego hasta que toque)

- Los tres objetos son tapas que contienen la niebla. Se descubre al final del Libro I.
- Salvedra y Nivaria buscan más poder, y eso lleva a una gran guerra.
- Qué son las criaturas de la niebla está por desarrollar. Hay una [idea a futuro](output/Vespera_Lore_nuevo.md#las-criaturas-de-la-niebla), sin cerrar, que también explica por qué los Faroleros van con los bandidos en el prólogo. No se dan pistas todavía.

## 8. Campaña y misiones

**Libro I: Nueve cuencos.** Los héroes van a la capital por nueve vecinos que no volvieron de la mina y por la campana robada de La Junquera.

| Misión | Lugar | Objetivo | Historia | Reglas | Mapa 3D |
| --- | --- | --- | --- | --- | --- |
| **1. Prólogo: los bandidos y la niebla** | La Junquera | Vencer a todos, en tres fases | Sí | En prueba | Sí, sin combate |
| **2. Los Ecos** | Era La Junquera; por decidir | Vencer a todos | Por ajustar | Sí | El pueblo ya existe |
| **3. El altar** | Camino de las tumbas | Vencer al Guardián y llegar al altar | Sí | Sí | No |
| **4. El Silenciador** | Bajo la Campana | Vencerlo y liberar a los ocho | Sí | No | No |

**Enemigos según el grupo**

| Misión | 2 héroes | 3 héroes | 4 héroes | Refuerzos |
| --- | --- | --- | --- | --- |
| **1. Prólogo, fase 1** | 2 bandidos y 1 élite | 6 bandidos | 4 bandidos y 2 élite | No |
| **1. Prólogo, fase 2** | 1 Farolero y 1 élite | 2 Faroleros y 1 élite | 2 Faroleros y 2 élite | No |
| **1. Prólogo, fase 3** | 2 bandidos y 1 Farolero | 2 bandidos y 2 Faroleros | 4 bandidos, 1 Farolero y 1 élite | No |
| **2. Los Ecos** | 3 Ecos | 3 Ecos | 3 Ecos | No |
| **3. El altar** | Guardián élite y 2 Ecos | Guardián élite y 2 Ecos | Guardián élite y 2 Ecos | 1 Eco por ronda, hasta 4 |

**El prólogo, en tres fases (decidido el 31 de diciembre de 2026).** Primero los bandidos. Al caer el último, una cinemática: un Farolero lo mata, y empieza la pelea contra las criaturas. Después, bandidos y Faroleros llegan juntos para que nadie recupere la campana. Por qué van juntos es un misterio, y el prólogo no da pistas. Al vencerlos, el resto de la banda ya huyó en la carreta con la campana. El jefe no pelea. Las cantidades, los números y los textos están **en prueba**: ver el [guion](output/Prologo_tres_fases.md). Los datos del juego conservan la versión anterior, que termina al vencer al jefe.

**Después del prólogo (decidido el 31 de diciembre de 2026):** el camino sigue por el bosque, y el pueblo espera en la taberna, protegido por el acero de Mencía. **Por decidir:** si los Ecos se mudan al bosque y cuándo se pelea contra el jefe.

**Por decidir:** las misiones 2 y 3 todavía no crecen con el grupo. Se ajustarán al trabajar cada mapa, con más enemigos o con élites.

- **Final:** la campana vuelve a su sitio y, desde la loma, se ven once hogueras donde los mapas marcan pueblos perdidos.
- **Camino del bosque** es un mapa 3D que ya se recorre. Será el escenario que sigue al prólogo; su misión está por definir. Ver su [ficha](arte3d/escenarios/bosque.md).
- **Por qué empieza la primera pelea:** el jefe ve brillar el acero de los héroes, lo exige en la plazoleta y amenaza con cortar las cuerdas que unen a La Junquera con otros pueblos. Ya se cuenta en la escena de apertura.
- **En prueba:** que el jefe lleve un pago sin nombre.
- **Por decidir:** cuántos libros habrá, si un capítulo equivale a una misión, si hay rutas opcionales y qué pasa al perder.

Ficha de los bandidos y su jefe: [Los bandidos](output/Bandidos_mision_1.md). Sus valores de vida son anteriores al manual.

## 9. Progresión

**Decidido:** las reglas de Gloomhaven son la base, porque ya están probadas. La experiencia y los niveles conservan sus cantidades, y los enemigos sueltan oro al morir. Las reglas están en el manual y la experiencia, en las cartas del Baluarte. En el programa ya están las tablas y sus cálculos, con pruebas, pero ninguna pantalla los usa todavía.

### Experiencia

- **La dan las acciones, no las muertes.** Cada carta marca cuánta da y cuándo. Vencer a un enemigo no da nada por sí solo.
- **Hay que usar la acción.** No se puede jugar una carta solo por su experiencia.
- **Es de cada héroe.** No se reparte.
- **Se conserva siempre,** aunque el héroe quede fuera o el grupo pierda. Al ganar, cada quien recibe además el bono de la misión.

**Al recitar.** Si la estrella está bajo un arco, el conjuro da esa experiencia solo al llegar a ese verso. Si está en la esquina, la da en cualquiera. Si se quiebra, la acción no ocurre, no da nada y rebota 1 de daño.

### Niveles

| Nivel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Experiencia total | 0 | 45 | 95 | 150 | 210 | 275 | 345 | 420 | 500 |

Solo se sube de nivel en el pueblo. La experiencia no se gasta ni vuelve a cero.

**Qué da cada nivel**

- **Más vida,** según la tabla del héroe.
- **Una carta nueva a elegir,** de su nivel o de uno menor. Se suma a las que ya tiene.
- **La mano no crece.** Antes de cada misión se eligen las cartas que se llevan, siempre la misma cantidad: el Baluarte, 9; el Cronista, 10. La Ballestera y la Velada llevan 8 mientras no tengan referencia.
- **Por decidir: una mejora.** En Gloomhaven cambia el mazo de modificadores. Aquí se usa el d20, así que necesita un reemplazo.

**Vida por nivel**

| Nivel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baluarte | 10 | 12 | 14 | 16 | 18 | 20 | 22 | 24 | 26 |
| Cronista | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
| Ballestera y Velada | 11 y 13 | – | – | – | – | – | – | – | – |

El Baluarte y el Cronista usan la vida de su personaje de referencia. La Ballestera y la Velada conservan la de antes, que ya no guarda proporción: tienen más que el Baluarte, aunque él es quien aguanta. Tendrán su tabla cuando se elija su referencia.

**Por probar:** un conjuro quebrado cuesta 1 de vida y el Cronista tiene 6. Es quien más recita, así que equivocarse le pesa más que a nadie.

**Cartas del Baluarte por nivel.** Lleva 9 cartas a la misión, como su referencia. Tiene 9 de nivel 1, que ya están adaptadas, 3 de nivel X, disponibles desde el principio, y 2 por cada nivel del 2 al 9. Faltan por adaptar las 3 de nivel X y esas 16.

**Cartas del Cronista por nivel.** Lleva 10 cartas a la misión, como su referencia. Están adaptadas las 10 de nivel 1; faltan las 3 de nivel X y las 16 de los niveles 2 a 9.

> **Ojo con el ritmo.** Con 10 a 20 de experiencia por misión, el nivel 2 llega entre la tercera y la quinta, y el 9 pide de 25 a 50 misiones. El Libro I tiene cuatro. O la campaña crece, o hay misiones opcionales, o se acelera la tabla.

### Oro

- **Cae una moneda** en la casilla donde muere el enemigo.
- **No la sueltan los refuerzos:** ni los bandidos que llama el jefe ni los Ecos que salen de las tumbas. Así nadie alarga una misión para juntar oro. Los enemigos de una fase no son refuerzos: su número es fijo y todos sueltan moneda.
- **Se recoge al terminar el turno** sobre la casilla, sin gastar nada.
- **Recoger X** es la acción que adapta *loot*: toma todas las monedas y los cofres a X casillas o menos que se puedan ver, aunque haya enemigos u obstáculos en medio.
- **Es de quien la recoge.** No se reparte ni se regala, y lo que quede en el suelo al terminar se pierde.

**Cofres**

- **Se abren al entrar.** Basta con que un héroe entre en la casilla, aunque siga moviéndose. No gasta nada. En Gloomhaven hay que terminar ahí el turno o usar *loot*.
- **También con Recoger X,** como en Gloomhaven.
- **Lo que guarda es de quien lo abre.** Los enemigos no los abren.
- **La ficha del escenario** dice dónde están y qué contienen.

**Por decidir:** qué puede haber en un cofre y si, como en Gloomhaven, cada uno se abre una sola vez en toda la campaña.

**Por decidir:** qué se compra con el oro, cómo se relaciona con las mejoras de acero y qué dejan los Ecos y los Guardianes, que no son personas.

### Nivel de la misión

**Decidido como parte de esa base:** de esta tabla salen el valor de cada moneda, el bono al ganar y el daño de las trampas del mapa.

| Nivel de la misión | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Oro por moneda | 2 | 2 | 3 | 3 | 4 | 4 | 5 | 6 |
| Experiencia al ganar | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 |
| Daño de las trampas | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |

El nivel normal es el promedio del grupo entre 2, redondeado hacia arriba. Fácil resta 1, difícil suma 1 y muy difícil suma 2. Un grupo que empieza juega en nivel 1. Se elige antes de empezar y no cambia durante la misión.

También fija los números de los enemigos, que están en [Enemigos por nivel](#enemigos-por-nivel).

### Al terminar la misión

**Decidido:** la experiencia y el oro se entregan según el nivel de la misión.

1. **Se cumple la condición.** La ronda se juega hasta el final, así que todavía se pueden recoger monedas.
2. **Oro.** Cada héroe cambia las monedas que recogió por el valor de la tabla. Las que quedan en el suelo se pierden.
3. **Experiencia.** Suma la que ganó con sus cartas y, solo si ganaron, la de la tabla.
4. **Si pierden,** conserva el oro y la experiencia de sus cartas, pero no recibe el bono. Vale lo mismo para quien quedó fuera.
5. **Descanso.** Recupera toda su vida y todas sus cartas, también las perdidas.
6. **En el pueblo,** sube de nivel si le alcanza.

**Ejemplo.** Un héroe recoge 3 monedas y gana 5 de experiencia con sus cartas:

| Nivel de la misión | Si ganan | Si pierden |
| --- | --- | --- |
| 1 | 6 de oro y 11 de experiencia | 6 de oro y 5 de experiencia |
| 4 | 12 de oro y 17 de experiencia | 12 de oro y 5 de experiencia |
| 7 | 18 de oro y 23 de experiencia | 18 de oro y 5 de experiencia |

### Preparar un escenario con niveles

Cada escenario nuevo debe servir para cualquier nivel, del 0 al 7. Su ficha anota:

| Dato | Cómo se escribe |
| --- | --- |
| Enemigos | Casilla por casilla, qué sale con 2, 3 y 4 héroes: nada, uno normal o uno élite. Sus números no van en la ficha: salen de su tabla |
| Monedas y experiencia al ganar | No se anotan: salen del nivel de la misión |
| Cofres | Dónde están y qué guardan |
| Trampas del mapa | Dónde están y si además dan un estado. El daño sale del nivel: 2 + N |
| Objetos con vida o metas con cantidad | Una cuenta con **N** (nivel de la misión) y **H** (número de héroes), como «vida: 4 + N × H» |
| Refuerzos | Cuándo salen, cuántos según H y el tope. No dejan monedas |

La cuenta de la tabla es solo un ejemplo de cómo se escribe.

**Por decidir:** en Gloomhaven, quien juega solo lleva dos héroes o más y sube 1 el nivel de los enemigos y de las trampas, sin más premio. Falta ver si se adopta.

**Dónde está en el proyecto**

| Qué | Archivo |
| --- | --- |
| Experiencia, dificultad, oro y trampas por nivel | `src/datos/niveles.json` |
| Vida de cada héroe por nivel | `src/datos/heroes.json`, en `vidaPorNivel` |
| Números de cada enemigo por nivel | `src/datos/enemigos.json`, en `niveles` |
| Enemigos de cada misión con 2, 3 o 4 héroes | `src/datos/misiones.json`, en `con` |
| Cálculos | `src/reglas/niveles.ts` y `src/reglas/misiones.ts` |
| Combinaciones, daño y escudo por verso, Maldición, Bendición, monedas y cofres | `src/datos/vigente` |

La carpeta `vigente` guarda las reglas del manual. El simulador aplica Bendición y Maldición al formarse Fulgor y Eclipse o al entrar en sus casillas. Los demás terrenos conservan las reglas 1.0. El [ejemplo de simulación](LEEME.md#probar-fulgor-y-eclipse) permite probar ambos estados antes del tercer capítulo. `pruebas/vigente.test.ts` avisa si las combinaciones, los números por verso o los resultados permitidos del d20 no coinciden con este documento.

`prepararMision` reúne todo: recibe la misión, los niveles del grupo y la dificultad, y devuelve el nivel, el pago y cada enemigo con sus números. `pagoDeMision` calcula lo que se lleva cada héroe al terminar.

### En las cartas

Cada carta adaptada conserva la cantidad de la original. Las nueve del Baluarte ya la llevan: siete dan experiencia, y siempre en acciones que terminan perdiendo la carta. En todo el mazo hay entre 16 y 18 puntos por misión, si se usa todo. Los valores están en la [propuesta del mazo](output/Baluarte/Propuesta-furia.md#experiencia). La Ballestera y la Velada seguirán el mismo criterio.

Las del Cronista dan 1 en cada uno de sus 10 conjuros y de sus 4 ataques sin versos, y *Página en blanco* da 2 al quedarse en la mesa. **Decidido:** nueve de los conjuros la dan solo desde el resonante, porque en la original pide gastar un elemento. *Rosa de los vientos* la da en cualquier verso, como la suya. Con ningún conjuro se pierde la carta, así que puede cobrarlos cada vez que la recupere: conviene medirlo en la mesa. Ver la [propuesta](output/Cronista/Propuesta-mazo.md#experiencia).

*Cosecha de ceniza* recoge monedas a 1 casilla y da escudo 1, 2 o 3 según el verso. En Resonante deja Tierra en cada casilla que pisa. En Arcano deja Lava en el recorrido y en las seis casillas adyacentes al destino donde inflige 1 de daño.

### Wiki de cartas y números de referencia

**Decidido:** nuestros hechizos se basan en los de los personajes de Gloomhaven, adaptados a este mundo, y conservan sus números. Así parten de un sistema ya probado.

**Decidido:** solo se recita la mitad cuya referencia gasta un elemento (el icono con X), y ese bono pasa a los versos. Si la referencia genera el elemento (el icono sin X), la mitad no lleva versos y lo deja al usarse.

La fuente es nuestra [wiki de cartas](../dataGloomGames/viewer/index.html), que está en `dataGloomGames`, junto a la carpeta de este proyecto. `npm run cartas` la abre con su servidor. Tiene personajes, enemigos, escenarios, objetos y eventos. Se enlaza y no se copia, porque las cartas son de Gloomhaven y pesan 1,7 GB.

| Lo nuestro | Referencia en la wiki |
| --- | --- |
| Baluarte | [Vanquisher](../dataGloomGames/viewer/index.html#/personaje/toa-vq) |
| Cronista | [Elementalist](../dataGloomGames/viewer/index.html#/personaje/gh-el) |
| Ballestera y Velada | Por elegir, al rediseñar a cada una |
| Bandido | [Bandit Guard](../dataGloomGames/viewer/index.html#/enemigo/gh-e-bandit-guard) |
| Jefe de los bandidos | [Bandit Commander](../dataGloomGames/viewer/index.html#/enemigo/gh-e-bandit-commander) |
| Guardián | [Stone Golem](../dataGloomGames/viewer/index.html#/enemigo/gh-e-stone-golem) |
| Eco | [Vermling Scout](../dataGloomGames/viewer/index.html#/enemigo/gh-e-vermling-scout) |
| Farolero (en prueba) | [Living Corpse](../dataGloomGames/viewer/index.html#/enemigo/gh-e-living-corpse) |

**Para una carta nueva:** elegir la original, copiar sus números, repartir sus bonos entre resonante y arcano, o dejar solo el resonante si tiene uno, y anotar aquí lo que se aparte de ella.

**Lo que hoy se aparta de las cartas originales del Baluarte**

| Carta | Original | Nuestra |
| --- | --- | --- |
| Cosecha de ceniza | Sin escudo | Escudo 1, 2 y 3 |
| Temblor, abajo | Daña también a los aliados adyacentes | Solo a ti y a los enemigos |
| Alud de piedra | +2 si al objetivo le quedan 4 de vida o menos | +2 con 3 o menos |
| Paso de brasas, abajo | El ataque sustituye al segundo movimiento | Se suman |
| Erupción de Furia | No existe | 2 de daño alrededor |

*Temblor* y *Roca fundida* ya tienen el daño de su original en todos sus niveles: 1 y 3.

**Decidido:** *Temblor* tiene dos versos. Su original da un solo bono, la Ventaja, así que el resonante la da y deja tierra.

**Lo que hoy se aparta de las cartas originales del Cronista**

| Carta | Original | Nuestra |
| --- | --- | --- |
| Todas | Hielo y planta | Agua y tierra |
| Todos los conjuros, salvo la experiencia de Rosa de los vientos | El bono y la experiencia piden gastar un elemento | El bono se gana recitando, y la experiencia, desde el resonante |
| Cerco de llamas, Tierra quemada, y las mitades de abajo de Crecida y Fuego fatuo | Generan dos elementos | Los dos caen bajo cada enemigo y se combinan |
| Rosa de los vientos | Cada elemento gastado suma su efecto | El resonante elige uno y el arcano, dos |
| Rosa de los vientos, abajo | Genera un elemento, sin lugar en el mapa | Lo deja a 6 casillas o menos |

### Qué se ha tomado del reglamento de Gloomhaven

Las reglas adaptadas están escritas con palabras propias. El reglamento original se guarda fuera del proyecto.

| Tema | Estado |
| --- | --- |
| Rondas, dos cartas, iniciativa y acciones básicas | En el manual |
| Descansos, cartas perdidas y anular golpes | En el manual |
| Movimiento, vista, empujar, atraer y trampas | En el manual |
| Estados, ventaja y desventaja | En el manual, con cambios |
| Elementos | En el manual, rehechos: caen en el mapa y se combinan |
| Enemigos con mazo de acciones, normales y élite | En el manual y en los datos |
| Mazo de modificadores | Reemplazado por el d20 |
| Experiencia, niveles y oro | En el manual; tablas y cálculos, en el programa. Falta la mejora que reemplaza al mazo de modificadores |
| Nivel de la misión y dificultad | En el manual; tablas y cálculos, en el programa |
| Escudo | En el manual, igual que en Gloomhaven |
| Recoger monedas al final del turno y con una acción | En el manual |
| Cofres | En el manual, con un cambio: se abren al entrar. Falta su contenido |
| Objetos y tienda | Sin integrar |
| Objetivos secretos y misión personal | Sin integrar |
| Eventos, reputación y crecimiento de la ciudad | Sin integrar |
| Mejoras de cartas | Sin integrar |
| Invocaciones y salas con puertas | Sin integrar |

### Mejoras de acero

**Decidido, solo como idea:** el acero en armas y ropa mejorará a los héroes y llegará después de la voz. Con más acero se ve más lejos y se alcanza más del mapa.

## 10. Arte

**Decidido:** ilustración de tinta y color, no realismo.

- Niebla verdeazulada, acero frío y dorado vivo solo para la voz y los hechizos.
- Personajes modelados en 3D, con su propio símbolo y fieles a su lámina.
- Imagen nítida: ningún filtro que borre el detalle.
- Cámara que se aleja hasta 28 m, para distinguir siempre a los personajes.
- **Decidido el 30 de diciembre de 2026:** los efectos siguen la filosofía **«El patio responde»**. Los hechizos son figuras 3D con línea de tinta, las partículas los acompañan y el escenario reacciona: el empedrado salta, el aire tiembla y el suelo queda con hollín o mojado. Hay muestra de *Erupción*, *Temblor*, *Vendaval* y *Crecida*; las demás cartas siguen en Corte de tinta y falta pasarlas. Ver la [guía](arte3d/efectos/LEEME.md).
- **Por hacer:** pasar las demás cartas a ese estilo. Los efectos del suelo, 6 elementos y 15 compuestos, se aprobaron el 31 de diciembre de 2026 y ya están en el patio y en la prueba de voz. Al combate llegarán cuando use las losetas.
- **Decidido:** cada elemento y cada compuesto tiene su propia loseta, con colores, suelo y figura distintos. De un compuesto se ve solo el compuesto, sin los colores de los dos elementos que lo formaron. En su última ronda se ve más bajo, oscuro y con el marco roto. Si hay varios, se reparten la casilla en partes iguales, con los altos atrás y el elemento en espera al frente: [de uno a seis](arte3d/efectos/pilas.jpg). Los dibujos de Lodo, Luz, Fulgor, Eclipse y Remolino están **en prueba**.
- **Decidido:** las cartas de cada héroe tienen sus propios colores, y comparten plantilla, iconos y acomodo. Baluarte: noche, oro y estandarte vino. Cronista: ciruela y cobre («Vísperas»). Faltan la Ballestera y la Velada.
- Belforte se ve a lo lejos, entre niebla.

El modelo esbelto del Baluarte está **en prueba**. Guías: [escenarios](arte3d/escenarios/LEEME.md), [La Junquera](arte3d/escenarios/la-junquera.md) y [producción](arte3d/escenarios/produccion.md).

## 11. Sonido

| Pieza | Estado |
| --- | --- |
| Narrador anciano, con voz y subtítulos | Decidido |
| Diálogos de los personajes, solo en texto | Decidido por ahora |
| Música de la portada y de La Junquera | Decidido, sin derechos comerciales |
| Música del patio de habilidades | Provisional |
| Música de combate | Por decidir |
| Efectos de las escenas, hechos por código | En prueba |

La música se generó con el plan gratuito de Suno. **No se puede vender el juego con ella sin resolver antes los derechos.** También hay que bajarla o callarla al recitar, para que no entre por el micrófono.

## 12. Pantallas

Recorrido actual: **portada → presentación narrada → taberna → escena de apertura → pueblo con niebla → encuentro con los bandidos**. Ahí termina, con todos en sus casillas. La cinemática en la que llega el Farolero ya está armada y aprobada, y por ahora solo se ve al trabajar (`#farolero`): la disparará el combate.

| Pantalla | Estado |
| --- | --- |
| Portada, con solo dos opciones: Iniciar y Prueba de voz | Decidido; funciona |
| Panel de partidas y elección de héroes, en un solo equipo | Decidido; funciona |
| Presentación, taberna y pueblo, con menú de pausa | Funcionan |
| Prueba de voz, con los versos en latín de «Lengua de fuego» | Funciona; falta probarla con personas |
| Patio de habilidades | Funciona |
| Combate: mano, iniciativa, turnos y recitar | Falta |
| Sala en línea: crear, invitar, elegir héroe y reconectar | Funciona en el equipo de desarrollo; sin publicar |
| Tutorial | Falta |
| Entre misiones: grupo, mejoras y mapa del mundo | Falta |
| Guardar la partida y opciones de accesibilidad | Falta |

**Orden de trabajo de las pantallas** (aprobado el 30 de diciembre de 2026):

1. **Portada.** Hecha el 30 de diciembre de 2026.
2. **Prueba de voz para jugadores.** Elegir micrófono, ver que llega la voz y recitar un conjuro del manual vigente. Hecha el 30 de diciembre de 2026: se recita «Lengua de fuego» y el Cronista la lanza, o se le quiebra. Los segundos de la brecha solo avisan. El registro, las grabaciones y los porcentajes quedan solo para desarrollo, con `?taller`.
3. **Panel de partidas.** Hecho el 30 de diciembre de 2026, según la [maqueta](output/Interfaz/Partidas.html) aprobada. «Iniciar» abre las partidas guardadas, con el lugar donde quedó cada una de fondo. Desde ahí se continúa, se borra o se crea otra. Una partida nueva pide un nombre y de dos a cuatro héroes, y empieza con la presentación narrada. «Continuar» lleva directo al lugar guardado: la pantalla del grupo hará falta ahí cuando haya que esperar a otros jugadores. «Unirse con un código» avisa que todavía no se puede jugar en línea; el código, los nombres de los jugadores y el aviso de que su voz está lista llegan con la sala (paso 6). **Grupos de dos o tres (decidido):** la historia es siempre de los cuatro forasteros, así que las escenas muestran a los cuatro. Al tablero entran solo los elegidos, con los bandidos y la vida del jefe que tocan a ese número.
4. **Guardado.** En el equipo de quien crea la partida: nombre, héroes, progreso y punto de la historia. Lo básico ya funciona, en cuatro puntos: al crearla, en la taberna, al salir a la niebla y frente a los bandidos. Falta guardar el progreso de los héroes (experiencia, oro y cartas), que espera al combate jugable.
5. **Juego sin herramientas a la vista.** Hecho el 31 de diciembre de 2026. La taberna y el pueblo solo muestran lo que necesita quien juega. El menú de pausa, con botón o con Escape, detiene la escena, el narrador y la música; dice cómo se juega y en qué punto quedó la partida, y lleva al panel. El mapa completo sigue saliendo al alejarse del todo. La mezcla de música, efectos y narrador quedó fija. Las herramientas de trabajo se ven con `?taller`, solo al desarrollar.
6. **Sala en línea.** Hecha el 31 de diciembre de 2026, solo en el equipo de desarrollo; sin publicar. Al crear una partida se elige «En línea» o «Juntos». En línea, la sala da un código de seis letras; cada quien entra con su nombre y toma un héroe, y todos ven quién eligió a quién. Empieza quien la creó, cuando hay dos o más y todos eligieron. El grupo pasa junto de la presentación a la taberna y de la taberna al pueblo. Si alguien se desconecta, a los 15 segundos deja de esperársele, y al volver alcanza al grupo. Todavía no se ven los pasos de los demás ni sus escenas a la vez: cada equipo muestra las suyas. Los turnos compartidos esperan al combate jugable.
7. **Versión para amigos.** Lista y probada completa en el equipo de desarrollo el 31 de diciembre de 2026; falta publicarla, que necesita permiso. Pide código de invitación y trae la portada, las partidas, la sala en línea, la historia hasta los bandidos y la prueba de voz. No incluye el patio de habilidades, el camino del bosque ni los monstruos de la niebla.

## 13. Técnica

- **Motor:** Three.js y TypeScript, en el navegador.
- **Voz:** modelo de reconocimiento de sonidos (wav2vec2) de unos 240 MB, que corre en el equipo del jugador.
- **Arte:** Blender manejado por código. **Partículas:** Effekseer.
- **Versión web:** Cloudflare, solo capa gratuita. En pausa desde el 27 de diciembre de 2026.
- **Datos:** cartas, enemigos, misiones y textos en `src/datos`, separados del programa.

**Juego en línea.** Decidido que habrá. Ya hay salas: un servidor lleva quién está, su héroe y hasta dónde llegó el grupo. Falta el combate compartido.

- **Lo que pide el manual:** las cartas se eligen en secreto y se revelan a la vez, y todos deben ver los mismos dados, iniciativas y mapa.
- **Sugerencia:** que un servidor lleve la partida, tire los dados y reparta el resultado. Cada equipo solo muestra lo que pasa y califica su propia voz. Al ser cooperativo, se puede confiar en esa calificación.
- **Quién entra (decidido para la demo):** solo gente de confianza, con un código de invitación por persona. La puerta ya está hecha en el servidor. Aparte, cada sala tiene su propio código.
- **Quién guarda la campaña:** la sala, en el servidor, durante 60 días desde la última vez que se usó. Cada equipo apunta cómo volver. Quien cambia de equipo entra con el código y su mismo nombre.
- **Por decidir:** qué pasa en combate con el héroe de quien se desconecta, y si hay chat de voz o de texto.
- **Costo:** el presupuesto es cero. Las salas usan los Durable Objects de Cloudflare, que entran en su capa gratuita: 100,000 solicitudes y 13,000 GB-s al día. Una sala dormida no gasta tiempo. Al pasarse del límite dejan de responder hasta el día siguiente, sin cobrar. Falta medir el gasto con turnos reales.

**Por decidir:** cómo se empaqueta para Windows y Mac, y qué equipo mínimo se necesita. Falta medir el rendimiento en una laptop común. Los comandos y archivos están en el [LEEME](LEEME.md).

## 14. Estado y etapas

**El programa todavía usa las reglas 1.0.** La migración al manual 1.41 es parcial. El simulador ya aplica Fulgor y Eclipse. Quedan por actualizar las demás reglas, los datos, la voz, las cartas y la prueba en papel.

Orden sugerido, por confirmar:

| Etapa | Qué incluye | Termina cuando |
| --- | --- | --- |
| **1. Cerrar reglas** | Mazos de los cuatro héroes con las reglas 1.41 y prueba en papel nueva | Se juegan 5 partidas con personas y las notas no piden cambios de fondo |
| **2. Probar la voz** | Los conjuros en latín con el reconocimiento | Lo prueban 5 voces distintas y los errores que marca son reales |
| **3. Un combate jugable** | La misión 1 completa, para una persona, con las reglas separadas de la pantalla para poder pasarlas a un servidor | Se gana o se pierde de principio a fin sin ayuda |
| **4. En línea** | Sala, turnos compartidos y reconexión en la misión 1 | Cuatro personas la terminan desde cuatro lugares distintos |
| **5. Entre misiones** | Experiencia, niveles, oro y misión 2 | Una decisión tomada en la primera cambia la segunda |
| **6. Libro I** | Misiones 3 y 4, tutorial y guardado | Se termina el libro completo |

**Primera versión mostrable** (sugerencia): hasta la etapa 4. Demuestra lo que hace distinto al juego sin necesitar la progresión.

**Riesgos principales**

| Riesgo | Cómo se reduce |
| --- | --- |
| La voz falla con acentos, ruido o micrófonos malos y frustra | Probarla con personas antes de rehacer todos los conjuros |
| Recitar cansa o da pena | Observarlo en las partidas en papel; definir la alternativa sin voz |
| Todo o nada castiga demasiado | Medir cuántos conjuros se quiebran por partida y cuánta vida cuesta el rebote |
| El arte avanza más que el juego | Dar prioridad al combate jugable |
| El juego en línea alarga el desarrollo y puede costar dinero | Terminar antes un combate para una persona; probar pronto una sala mínima |
| Derechos de la música y parecido con Gloomhaven | Resolver ambos antes de vender |

## 15. Contradicciones por resolver

| Tema | Una fuente dice | Otra dice | Sugerencia |
| --- | --- | --- | --- |
| Mapa de El altar | Lore: Camino de las tumbas | Manual: el mismo mapa que las dos primeras | Un mapa propio en el juego; el compartido, en papel |
| Vida de los héroes | Baluarte, 10, y Cronista, 6: como sus referencias | Ballestera, 11, y Velada, 13: de la escala anterior | Elegir la referencia de las dos y usar su tabla |
| Vida de los bandidos | Ficha: 5, y 9 por héroe el jefe | Manual y datos: 6, y 10 por héroe | Lo del manual |
| Silenciador | Lore: anula una raíz | Manual: ya no hay raíces, hay runas | Rediseñarlo con runas o con la casilla de Silencio |

## 16. Decisiones pendientes

En orden de cuánto detienen lo demás:

1. **Voz en línea:** ¿los demás te oyen recitar, o solo ven el resultado?
2. **Sin voz:** ¿cómo juega quien no puede o no quiere hablar?
3. **Mazo del Baluarte:** ¿se queda la Furia?
4. **Progresión:** ¿qué mejora da cada nivel además de vida y carta, y qué se compra con el oro?
5. **Primera versión:** ¿basta con la misión 1 jugable en línea?
6. **Público y venta:** ¿para quién es, y será gratis o de pago?
7. **Campaña:** ¿cuántos libros y misiones?
8. **Salas:** en la demo, solo entre conocidos (decidido). ¿Y en la versión final?
9. **Nombres:** la banda de bandidos y los nombres nuevos de los héroes que trae la lámina.
