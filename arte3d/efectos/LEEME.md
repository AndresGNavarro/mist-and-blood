# Guía de efectos del patio

## El patio responde

**Filosofía elegida el 30 de diciembre de 2026.** Los efectos nuevos siguen esta sección. Conserva la línea, los colores y los tiempos de Corte de tinta, que se describe más abajo, y cambia de qué está hecho el hechizo.

**La idea:** el hechizo ocupa un lugar en el patio y el patio lo resiente. No es un dibujo puesto encima de la escena.

![La Erupción: hoy y las tres propuestas. La elegida es la fila de abajo](../../output/Propuestas-efectos/Erupcion.jpg)

### Principios

1. **Lo principal tiene cuerpo.** Lava, agua, viento, humo y piedra son figuras 3D con volumen, contorno negro y sombras de tinta en planos.
2. **El escenario reacciona.** Cada hechizo toca algo de alrededor: levanta el empedrado, dobla el aire, tizna o moja el suelo. Basta con una o dos reacciones, las que correspondan al elemento.
3. **Las partículas acompañan.** Effekseer pone pavesas, polvo y rocío alrededor de la figura. No la reemplaza: la ola y el torbellino hechos solo con partículas no convencieron.
4. **La fuerza está en la escena, no en la pantalla.** Las líneas de velocidad bajan a .22 (`c.corte.rayas`). Se conserva el fotograma de siluetas en los golpes fuertes.
5. **El héroe se ve siempre completo.** Las columnas y el humo nacen detrás de él, y lo de enfrente va más bajo.
6. **Lo que ensucia el suelo se borra.** El hollín y el agua se van en unos segundos, para no confundirse con un elemento que sí está en la casilla.
7. **El nivel también cambia la reacción,** no solo el tamaño de la figura.
8. **Siguen vigentes** los colores por elemento, pocas figuras y grandes, una cosa a la vez, nada con forma de flor y unos 5 milisegundos por cuadro.

### Qué hace cada elemento al patio

Sale de los cuatro hechizos de muestra. Los elementos y compuestos del suelo están más abajo.

| Elemento | Cuerpo | Reacción | Partículas |
| --- | --- | --- | --- |
| Fuego | Chorro de lava, corona de basalto, hongo de humo | El empedrado se abomba y salta, el aire hierve, quedan grietas encendidas y hollín | Pavesas |
| Tierra | Losas y piedras sueltas | Las casillas vecinas se levantan con su propio empedrado y sale una onda | Ninguna: el polvo es de bulto |
| Aire | Embudo de cintas anchas con piedras adentro | El aire se dobla y las piedras del piso se zafan | Polvareda |
| Agua | Ola con cresta, espuma y rocas | El suelo queda mojado y se seca hacia el centro | Rocío fino |

### Cómo va

| Parte | Estado |
| --- | --- |
| *Erupción*, *Temblor*, *Vendaval* y *Crecida* | Muestra hecha en la [página de propuestas](http://localhost:5173/propuestas.html), estilo C. Las tres cartas se muestran en una sola mitad y en Resonante; faltan sus otras versiones |
| Las demás cartas del Baluarte y del Cronista | En Corte de tinta. Falta pasarlas |
| Efectos del suelo: los 6 elementos | **Aprobados** el 31-dic-2026. Muestra en la página de propuestas |
| Efectos del suelo: los 6 compuestos básicos | **Aprobados** el 31-dic-2026. Ver abajo |
| Efectos del suelo: los 9 con Luz u Oscuridad | **Aprobados** el 31-dic-2026. Ver abajo |
| Patio de práctica y prueba de voz | Ya usan los 21 suelos, con Corte de tinta. Estampa conserva su dibujo plano |
| Combate de las misiones | Todavía no pone elementos en las casillas: sigue con las reglas 1.0. Cuando los tenga, usará estos suelos |

### Efectos del suelo: los seis elementos (aprobados)

Se trabajan por separado porque se quedan en la casilla durante rondas, conviven hasta seis y alguien se para encima. Un hechizo dura segundos.

![Los seis elementos: hoy y nuevo](../../output/Propuestas-efectos/Suelo-seis-elementos.jpg)

La idea: **el empedrado de esa casilla se parte en losas y el elemento sale por las juntas.** Son las mismas piedras del patio, no una placa puesta encima. En el centro queda una losa quieta para quien esté parado ahí.

| Elemento | Qué le pasa al empedrado | Qué sale |
| --- | --- | --- |
| Fuego | Las losas se chamuscan | Lava por debajo y llamas en las juntas |
| Agua | Las losas se hunden y asoman | Agua con espuma en la orilla y olas chicas que dan la vuelta |
| Tierra | Las losas se levantan y se ladean | Un borde de tierra con cantos rodados |
| Aire | Una ráfaga da la vuelta y levanta las losas a su paso | Tres cintas anchas que suben y terminan en voluta, verde pálido para no confundirse con el Agua, y piedritas |
| Luz | Las losas flotan | Cortinas de luz que suben por las grietas, un contraluz de rayos detrás de quien esté parado y pocas estrellas de cuatro puntas |
| Oscuridad | Las losas se hunden hacia el centro | Un pozo hondo con estrellas y jirones que se curvan |

Conservan lo ya decidido: caen, se reparten la casilla en dos mitades antes de combinarse, esperan junto a los compuestos, se renuevan, quedan más bajos, oscuros y con el marco roto en su última ronda, y se gastan. Lo que queda entre la cámara y quien está parado va más bajo.

La primera versión de Luz y Aire se quedaba corta ([antes y ahora](../../output/Propuestas-efectos/Suelo-luz-y-aire.jpg)). La luz fuerte va detrás o a los lados, nunca delante: de frente lava los colores del héroe.

Los seis juntos toman unos 5 ms por cuadro a 1080p, contra 4.4 de los de hoy, y no se traban al caer.

Criterios de trabajo: tranquilo en reposo, se reconoce sin leer y se mide con varias casillas a la vez. **Orden:** los seis elementos, luego los seis compuestos básicos y al final los nueve con Luz u Oscuridad.

### Efectos del suelo: los seis compuestos básicos (aprobados)

![Los seis compuestos básicos: hoy y nuevo](../../output/Propuestas-efectos/Suelo-seis-compuestos.jpg)

La idea: **un elemento solo se asoma por las juntas; un compuesto ya se quedó con la casilla.** Por eso transforma las losas, no solo las mueve.

| Compuesto | Qué le pasa al empedrado | Qué sale |
| --- | --- | --- |
| Vapor | Las losas saltan como tapas sobre agua que hierve | Nubes que suben por las juntas y hebras de vaho que se enroscan hacia afuera |
| Remolino | El viento arranca las losas y se las lleva dando vueltas | Un solo embudo de rachas sueltas, como pinceladas, con nubes de polvo y piedras que giran con él |
| Incendio | Las losas se vuelven carbón con grietas encendidas | Llamas altas y amarillas que se inclinan y giran juntas |
| Lava | Se funde; quedan unas losas oscuras flotando | Un borde de roca, borbotones y gotas |
| Lodo | El barro se traga las losas, que asoman ladeadas | Pompas gruesas que se hinchan y revientan por arriba |
| Escarcha | El hielo cubre las losas | Cristales de caras planas en la orilla y pocos copos |

- **Incendio amarillo, Lava roja y naranja, Brasa casi negra.** El Incendio era naranja y se confundía con la Lava.
- **Remolino:** es el segundo modelo; el primero, de cintas gruesas, no convenció. Por detrás sube entero y por delante solo pasa por los pies, para que siempre se vea a quien está adentro. Si comparte casilla con otro compuesto es un embudo chico y cerrado en su gajo.
- **Los altos, con hueco al frente.** Se comprobaron solos, de dos a seis por casilla, con un elemento en espera, en su última ronda y al gastarse.
- Los seis juntos toman unos 4.5 ms por cuadro a 1080p, contra 4.0 de los de hoy, y no se traban al formarse.

### Efectos del suelo: los nueve con Luz u Oscuridad (aprobados)

![Los nueve con Luz u Oscuridad: hoy y nuevo](../../output/Propuestas-efectos/Suelo-nueve-luz-y-oscuridad.jpg)

Cada uno conserva la idea de su dibujo plano. **Con Luz, las losas suben o brillan; con Oscuridad, se hunden, se apagan o flotan despacio.**

| Compuesto | Qué le pasa al empedrado | Qué sale |
| --- | --- | --- |
| Fulgor (Luz + Fuego) | Las losas flotan con grietas de oro | Cortinas de luz detrás y una aureola en llamas sobre la cabeza |
| Manantial (Luz + Agua) | Quedan como piedras de río, con la red de luz del agua encima | Chorros claros que saltan por la orilla, contraluz pálido detrás y destellos |
| Cristal (Luz + Tierra) | Se vuelven gema tallada | Joyas rosas en la orilla, las grandes atrás |
| Claridad (Luz + Aire) | Suben con cada repique | Campanas que suenan y una onda que se abre |
| Brasa oculta (Oscuridad + Fuego) | Negras de tizne, con rescoldo en las juntas | Tres montones de carbón de leña, uno por chispa: trozos de caras planas, con ceniza en los cantos y el fuego respirando por debajo |
| Ponzoña (Oscuridad + Agua) | Un charco veteado las corroe: hoyos y baba que escurre | Burbujas con reflejos, espuma en la orilla, salpicaduras y un vaho verde |
| Fosa (Oscuridad + Tierra) | Se hunden hacia el hoyo | Dedos romos de piedra que se cierran encima |
| Silencio (Oscuridad + Aire) | Flotan muy despacio | Campanas vendadas que se mecen lentas y pesadas, sin sonar, con las puntas de la venda sueltas |
| Eclipse (Luz + Oscuridad) | Flotan sobre la sombra | La luna tapa al sol, detrás de quien esté ahí |

- **Brasa oculta: carbones, no burbujas.** La primera versión usaba piedras redondas con grietas en red y parecía burbujear. Aquí van caras planas, cantos vivos y negro; el fuego solo abajo y en las rajas.
- **La Fosa gustó como está.** No tocarla.
- **La luna y las cortinas van siempre detrás**, según dónde esté la cámara. Nunca tapan la cabeza.
- **Mismo programa entera o compartida.** Si una figura cambia de código al apretarse en su gajo, el juego se traba al compilarla. Lo cuida `pruebas/suelo.test.ts`.
- Los nueve juntos toman unos 4.4 ms por cuadro a 1080p, contra 4.0 de los de hoy.

### Piezas

Los suelos ya están en `src/mundo/pool/suelos/` y sus figuras, en `src/mundo/pool/cuerpo.ts`. Lo demás sigue en `src/mundo/propuestas/` y se moverá cuando sus cartas pasen al patio.

| Archivo | Qué tiene |
| --- | --- |
| `cuerpo.ts` | Las figuras: `nubes`, `chorro`, `gotas`, `corona`, `olaViva`, `embudo`, `piedras`, `prisma`, `brocal`, `terrones`, `venas` y `golpeDeAire` |
| `suelo.ts` | Los suelos de los seis elementos y lo que comparten todos: `losas`, `cuerpos`, `reparte` y `armar`. Cada suelo es una `Casilla`: colores, lo que asoma por las juntas y sus figuras |
| `compuestos.ts` | Los seis compuestos básicos |
| `penumbra.ts` | Los nueve con Luz u Oscuridad |
| `casillas.ts` | `suelosVivos`, la lista completa. Se activa con `campo.efectos.suelos = suelosVivos` y Corte de tinta; con `null` queda el dibujo plano. Las losas salen de `campo.piso` |
| `bulto.ts` | Los momentos armados con esas figuras: `hongo`, `rodada`, `penascos`, `casillaDeTierra` y `recitar` |
| `patio.ts` | La reacción del escenario: `onda` y `calor` doblan la imagen, `mancha` tizna o moja, y `terrones` con `piso` levanta el empedrado real |
| `viva.ts` | `viva` lanza un efecto de Effekseer |
| `tinta-viva/` (junto a esta guía) | `dibujos.py` pinta las texturas y `efectos.py` compila los efectos por consola |

**Cuidados al hacer uno nuevo:**

- **Los tonos van oscuros en el código.** La luz del patio los aclara mucho.
- **Todo se prepara al cargar.** Un material o un pase que se compila en su primer uso traba el juego hasta un cuarto de segundo.
- **Se revisa cuadro por cuadro** que nada tape la cabeza del héroe.

**Lo que se probó y no se eligió:** A, solo las figuras 3D, y B, solo Effekseer. Siguen en la página de propuestas para comparar. También hay [videos](../../output/Propuestas-efectos/) de los cuatro hechizos.

## Corte de tinta

El patio abre con **Corte de tinta**. Se puede volver a **Estampa** en Efectos y comparar la misma pila sin reiniciar las rondas de sus componentes. Cubre los rastros, las losetas, las nueve cartas del mazo de Furia y la Erupción. Los tiempos, las reglas y los sonidos son los mismos en los dos estilos. La revisión técnica cubre 41 casos del Baluarte. Queda pendiente el visto bueno artístico.

La [galería de revisión](../../output/Revision-Corte-de-tinta.html) incluye capturas y mediciones de las 77 versiones de los dos mazos. Para repetir una escena, arrancar el patio con `npm run dev` y pulsar **Probar en el patio**. Las capturas se pueden consultar sin servidor. Los enlaces del patio guardan la mitad, el nivel y, cuando corresponda, las monedas, la Furia, la vida o los elementos elegidos.

Ver cada carta: [Cosecha de ceniza](http://localhost:5173/habilidades.html?efectos=corte&carta=cosecha#baluarte), [Corazón de magma](http://localhost:5173/habilidades.html?efectos=corte&carta=magma#baluarte), [Temblor](http://localhost:5173/habilidades.html?efectos=corte&carta=temblor#baluarte), [Boca del cráter](http://localhost:5173/habilidades.html?efectos=corte&carta=crater#baluarte), [Alud de piedra](http://localhost:5173/habilidades.html?efectos=corte&carta=alud#baluarte), [Paso de brasas](http://localhost:5173/habilidades.html?efectos=corte&carta=brasas#baluarte), [Púas de obsidiana](http://localhost:5173/habilidades.html?efectos=corte&carta=puas#baluarte), [Carbón y piedra](http://localhost:5173/habilidades.html?efectos=corte&carta=carbon#baluarte), [Roca fundida](http://localhost:5173/habilidades.html?efectos=corte&carta=roca#baluarte). La Erupción tiene su botón en el patio.

Probar [los seis elementos](http://localhost:5173/habilidades.html?efectos=corte&losetas=elementos#baluarte), [los seis compuestos básicos](http://localhost:5173/habilidades.html?efectos=corte&losetas=compuestos#baluarte) y [los nueve con Luz u Oscuridad](http://localhost:5173/habilidades.html?efectos=corte&losetas=penumbra#baluarte). También hay una [demostración en video](../../output/Baluarte/Losetas-Corte-de-tinta.mp4).

- Los cortes, las chispas y el destello nacen en la casilla. Al compartir espacio, cada trazo ocupa el sector que le corresponde. Se conservan las figuras que distinguen los compuestos.
- La cámara dramática del mazo de Furia se reserva para una mitad de tipo conjuro de nivel Resonante o Arcano. Una acción, la Furia acumulada y la cantidad de daño no habilitan los acercamientos ni las sacudidas. Se mantiene el seguimiento al caminar y la órbita manual.
- Un golpe fuerte congela un instante la escena en siluetas (`c.corte.impacto`), con hasta tres alcanzados. No interrumpe una carga ni aparece dos veces en 0.62 segundos: el segundo golpe se dibuja sin congelar. También se usa en acciones, porque no mueve la cámara. Con «reducir movimiento» no sale.
- Los trazos que comparten las cartas están en `src/mundo/pool/trazosTinta.ts`: `tajo`, `oleaje`, `astillas`, `corriente`, `halo`, `cresta` y `venda`. Cada uno recibe una de las `PALETAS`. Los momentos de cada carta están en `mazoTinta.ts`, `cosechaTinta.ts` y `magmaTinta.ts`.
- Las piedras, púas, cadenas y demás piezas de bulto son las de Estampa. En Corte usan planos de tinta en vez de líneas de buril (`seco` en `grabado.ts`).
- Sin elemento, el golpe va en ceniza. El filo dorado se reserva para los golpes con elemento.
- Para ajustar el movimiento de cada elemento, editar `CORTES` en `src/mundo/pool/cortes.ts`. El color y el motivo proceden de `elementos.ts`. La mezcla, la renovación y el gasto de la pila siguen las reglas de `src/reglas/losetas.ts`.

## El Cronista en Corte de tinta

Sus diez cartas, en las dos mitades y en todos los niveles, están en el [patio](http://localhost:5173/habilidades.html#cronista). **Ver todas** las recorre en orden: 36 versiones. La precarga usa el mismo recorrido y las 36 versiones pasaron la revisión técnica. Queda pendiente el visto bueno artístico. Su mazo anterior sigue en **Mazo anterior**.

En *Página en blanco* y *Rosa de los vientos* se pueden elegir los dos elementos de la demostración inferior por separado. La primera muestra dos ataques y la segunda dos finales de turno. Para probar la combinación de Luz y Oscuridad, abrir [Rosa de los vientos con Eclipse](http://localhost:5173/habilidades.html?efectos=corte&carta=rosa&mitad=inferior&elementos=luz%2Coscuridad#cronista). Al subir la mitad superior de Resonante a Arcano, la segunda elección siempre es distinta de la primera.

Donde el Baluarte es piedra, él es papel y tinta: las hojas se arrancan del libro y giran hasta su mano, más con cada verso. Sin elemento, el trazo va en tinta índigo; con elemento, en los colores de su loseta. Al caminar, una hoja cae en cada casilla y se vuelve el signo del elemento.

| Carta | Arriba | Abajo |
|---|---|---|
| *Cerco de llamas* | Un aro de fuego y aire se abre hasta las casillas que están justo a dos | Mover, agua |
| *Tierra quemada* | Grietas encendidas hasta cada enemigo y un géiser | Mover, aire |
| *Vendaval* | Medias lunas de viento; con dos versos, un torbellino que empuja | Mover, tierra |
| *Granizo* | Una nube de tinta y piedras; con dos versos, una enorme que aturde | Mover, fuego |
| *Crecida* | Una ola; con dos versos trae rocas y rompe el escudo | La resaca los trae y los congela |
| *Fuego fatuo* | Llamas que no vuelan derecho; con dos versos, otra pega por la espalda | Raíces de lodo que sujetan |
| *Página en blanco* | La página se escribe sola, se dobla y vuela | Una hoja flota a su lado, bebe un elemento y suma 1 |
| *Tablilla de barro* | De la mano, cocida y grande, o una losa que cae y se deshace en lodo | Pasos de tinta, viento o fuego |
| *Lengua de fuego* | Una lengua de tinta, una de fuego o tres | Un pergamino, una ola o una ola de lodo |
| *Rosa de los vientos* | Una rosa en el suelo; las agujas señalan los vientos elegidos y vuelan | Una rosa pequeña dispara un elemento al final del turno |

| Archivo | Qué tiene |
|---|---|
| `src/reglas/cronista.ts` | Lo que hace cada carta, leído de `impresion/cronista/mazo.json` |
| `src/mundo/pool/cronista.ts` | Las escenas: tiempos, cámara y textos |
| `src/mundo/pool/momentosCronista.ts` | Lo que se ve en cada momento (`grimorio`) |
| `src/mundo/pool/grimorio.ts` | Las piezas: `hojas`, `pagina`, `dardo`, `cintas`, `brote`, `grietas`, `ola`, `lenguas`, `tablilla`, `zarcillos`, `rosa`, `mareo` y `senda` |
| `src/mundo/pool/cronistaSonido.ts` | Los sonidos, con las capas que ya había |
| `src/patioCronista.ts` | Su panel en el patio |

Los gestos `escribe`, `rosa`, `desata`, `tira` y `aferra` están en `arte3d/habilidades_cronista.py`. Si cambia el segundo en que sueltan el conjuro, hay que cambiarlo también en `SUELTA`, en `cronista.ts`.

- **Una franja ancha con brillo parejo parece un tubo.** Para una llama que viaja, cabeza grande y cola delgada.
- **Rayas parejas parecen tela.** Las vetas de una ola se cortan y cambian de ancho.
- **El papel y el barro van oscuros en el código.** La exposición del patio los aclara; con su color real se ven blancos y se pierde la letra.

## Estampa

**Estilo aprobado el 29 de diciembre de 2026.** Desde el 30, los efectos nuevos siguen [El patio responde](#el-patio-responde); Estampa se conserva para comparar. Ya la siguen las nueve cartas del mazo de Furia y la Erupción. Solo *Cosecha de ceniza* y *Corazón de magma* están aprobadas; las demás esperan revisión.

![Los nueve momentos de Estampa](estampa.jpg)

**La idea:** el elemento es un grabado que cobra vida. Tinta, líneas de buril y recortes de papel que se levantan del suelo.

![Temblor y Boca del cráter](temblor-y-crater.jpg)

![Las otras cinco cartas y la Erupción](mazo-de-furia.jpg)

Verlo en el patio: [Cosecha de ceniza](http://localhost:5173/habilidades.html?carta=cosecha#baluarte), [Corazón de magma](http://localhost:5173/habilidades.html?carta=magma#baluarte), [Temblor](http://localhost:5173/habilidades.html?carta=temblor#baluarte), [Boca del cráter](http://localhost:5173/habilidades.html?carta=crater#baluarte), [Alud de piedra](http://localhost:5173/habilidades.html?carta=alud#baluarte), [Paso de brasas](http://localhost:5173/habilidades.html?carta=brasas#baluarte), [Púas de obsidiana](http://localhost:5173/habilidades.html?carta=puas#baluarte), [Carbón y piedra](http://localhost:5173/habilidades.html?carta=carbon#baluarte) y [Roca fundida](http://localhost:5173/habilidades.html?carta=roca#baluarte). La Erupción está en el botón **Ver Erupción**. El código está en `src/mundo/pool/`.

## Reglas del estilo

Son las de Estampa y Corte de tinta. Si alguna choca con [El patio responde](#el-patio-responde), manda la segunda.

1. **Tres colores por elemento, más tinta.** Uno hondo, uno vivo y uno claro, sin degradados. Las sombras se hacen con líneas.
2. **Contorno negro en todo lo que se levanta.** Así pertenece al mismo dibujo que los personajes.
3. **Doce dibujos por segundo.** El movimiento va a saltos, como animado a mano. La cámara y los personajes no.
4. **Pocas figuras y grandes.** De cinco a ocho por casilla. Si parece ruido, sobra algo.
5. **Una cosa a la vez.** Golpe, luego nube, luego daño. Cada capa deja ver la siguiente.
6. **El héroe siempre se distingue.** Conserva sus colores, tiene un disco claro detrás y las figuras de enfrente van más bajas.
7. **El elemento llena su casilla y se queda.** Loseta con marco y figuras encima, hasta que termina la demostración.
8. **Cada nivel cambia el gesto y el efecto,** no solo el tamaño.
9. **El suelo muestra lo que pasa en las reglas.** Si una casilla no recibe el elemento o el daño, no se pinta.

## Colores y figuras

| Elemento | Hondo | Vivo | Claro | Loseta | Figura |
| --- | --- | --- | --- | --- | --- |
| Fuego | `#8d0f0b` | `#ee5a12` | `#ffd27a` | Coronas de llamas que giran | Llamas |
| Agua | `#0b3174` | `#2f86de` | `#def4fc` | Franjas de oleaje | Olas que rompen |
| Tierra | `#26180f` | `#7a5230` | `#c9a873` | Placas partidas | Cantos rodados |
| Aire | `#4f8f86` | `#bfe8d8` | `#ffffff` | Espirales de viento | Ráfagas enroscadas |
| Luz | `#d79a12` | `#ffe25e` | `#fffef2` | Rayos rectos hasta la orilla y una estrella de cuatro puntas | Destellos |
| Oscuridad | `#120b26` | `#33226b` | `#9d89e6` | Luna y estrellas | Jirones negros |
| Vapor | `#4c6486` | `#a6bad2` | `#f4f8ff` | Nubes en escamas | Bocanadas que suben |
| Lodo | `#2a130a` | `#5d3219` | `#c08a5c` | Vetas de barro café con brillos | Pompas gruesas que revientan |
| Incendio | `#c22a08` | `#ff9320` | `#fff3a8` | Llamas en remolino | Llamas altas y claras |
| Lava | `#5b0610` | `#e02a0c` | `#ffab2e` | Olas en escamas | Salpicones |
| Escarcha | `#2468ad` | `#8fd2f4` | `#f8feff` | Copo de nieve | Agujas de hielo |
| Remolino | `#7a4c20` | `#d9a75c` | `#fbecc6` | Espiral de arena | Un solo remolino, del tamaño de la casilla, con polvareda baja |
| Fulgor | `#d2480e` | `#ffb833` | `#fff6cc` | Charco de luz con rayos rectos en la orilla | Una aureola en llamas que flota por encima, y los rayos que deja caer por detrás |
| Manantial | `#0a7d78` | `#3fd3bd` | `#ffeea0` | Ondas que se abren | Surtidores |
| Cristal | `#8d2f82` | `#f08fcb` | `#fff2fb` | Facetas de gema | Prismas |
| Claridad | `#e2814e` | `#ffd2a6` | `#ffffff` | Ondas de voz | Campanas que suenan |
| Brasa oculta | `#150d12` | `#43262c` | `#ff6a1f` | Carbón con pocas grietas encendidas | Tres carbones, uno por chispa |
| Ponzoña | `#18350f` | `#62ab1c` | `#e3f86c` | Charco con burbujas | Burbujas que suben |
| Fosa | `#1a1220` | `#5a4562` | `#b8a0b4` | Pozo de piedra | Colmillos hacia adentro |
| Silencio | `#161d31` | `#4d5f8e` | `#c3d0ea` | Boca cosida | Campanas vendadas, quietas |
| Eclipse | `#1c0a1e` | `#8c1f3f` | `#ffd24a` | La luna tapa al sol: queda un filo de luz | El mismo eclipse, grande y sin rayos, detrás de quien esté ahí |
| Ceniza | `#3a3442` | `#8d8790` | `#eee4d4` | Remolino | Nubes con espirales |

La ceniza no es un elemento del juego: es el color neutro del Baluarte para conjurar, golpear y protegerse. Hay otros tres tintes que tampoco son elementos: **obsidiana** (morado, para las púas), **carbón** (casi negro, con grietas de brasa) y **hollín** (gris oscuro, para el humo). Los colores, el dibujo del suelo y la figura de cada uno están en `src/mundo/pool/elementos.ts`; `pruebas/losetas.test.ts` avisa si dos se parecen demasiado.

## Losetas con elementos

**Decidido:** de un compuesto se ve solo el compuesto, sin los colores de los dos elementos que lo formaron. Los ajustes de Lodo, Luz, Fulgor, Eclipse y Remolino están **en prueba**.

![Elementos, compuestos y cómo se forma y se gasta uno](losetas.jpg)

En una casilla caben **hasta seis compuestos**, y un elemento puede esperar pareja a su lado (página 10 del manual). Cada compuesto ocupa un gajo del mismo tamaño. Con seis está llena y no entra nada más:

![De uno a seis compuestos en una casilla](pilas.jpg)

| Momento | Qué se ve |
| --- | --- |
| Cae un elemento | La loseta se abre desde el centro y sus figuras se levantan |
| Cae otro distinto | Entra por su mitad, los dos chocan en la junta y de ahí brota el compuesto |
| Cae un elemento sobre un compuesto | Una onda con la forma de la casilla y un gajo angosto al frente: ahí espera |
| Se forma otro compuesto | El que esperaba y el nuevo chocan en su gajo, y los demás se aprietan para hacerle lugar |
| Cae algo en una casilla llena | Una pincelada de su color llega de lado, pega enfrente y sale por el otro. Los seis laten. Va baja, para no tapar a quien está ahí |
| Cae algo que solo renueva | Las figuras crecen un instante y un anillo claro recorre la loseta |
| Le queda la última ronda | Figuras más bajas, colores un tono más oscuros y marco roto. Sin rayas: de lejos serían ruido |
| Se acaba | Las figuras se hunden y la loseta se cierra |
| Alguien lo gasta | Tres pinceladas van a su pecho, del color del elemento que usó |

**Al dibujar uno nuevo:**

- **Nada con forma de flor.** Los rayos que se angostan hacia afuera, alrededor de un disco, parecen pétalos. Los rayos rectos se ensanchan hasta la orilla.
- **Una figura grande puede ir sola.** Si rodea a quien está en la casilla, es hueca y por delante deja ver (`hueca`). Si no, va detrás (`ronda` de 1).
- **Colores de familias distintas.** Lodo y Ponzoña eran verdes y se confundían.
- **Que quepa en un gajo.** Con varios, cada uno muestra su emblema completo y de una a tres figuras. Los bajos van al frente y los altos (Remolino, Fulgor, Eclipse, llamas) atrás, para que siempre se vea quién está ahí.
- **El golpe al caer es una onda con la forma de la casilla** (`oleada`). La estrella de picos parecía una flor.

**En código.** `siembra` pone una loseta fija. `imbuir`, en `src/mundo/pool/losetas.ts`, da una que cambia: `cae`, `pasaRonda` y `gasta`. `repartir` decide el gajo de cada uno y `apretadas`, en `grabado.ts`, sus figuras cuando comparten casilla; un compuesto nuevo necesita las dos versiones. `abrirPila` abre la casilla del patio. Las reglas están en `src/reglas/losetas.ts` y el tope y el orden, en `src/datos/vigente/combinaciones.json`.

## Momentos de una carta

| Momento | Función | Qué se ve |
| --- | --- | --- |
| Caminar | `rastro` | El elemento brota bajo sus pies en cada casilla que pisa |
| Recitar | `conjura` | Sol grabado con su emblema, anillo de ceniza y una pincelada alrededor |
| Golpear el suelo | `brota` | Estrella, agujas y nubes. En base no hay agujas |
| Dañar alrededor | `area` | La lava salta a las casillas alcanzadas, una tras otra |
| Protegerse | `escudo` | Un broquel con su emblema por nivel |
| Cargar un ataque | `carga` | Sol y loseta de lava. Crecen con la Furia |
| Lanzar | `lanza` | Un corazón en llamas con un clavo por punto de Furia |
| Impactar | `impacto` | Estrella y llamas. Con 2 de Furia o más, un sol detrás del enemigo |
| Vencer a alguien | `baja` | Se vuelve ceniza y tres pinceladas van al pecho del héroe |
| Persistente | `corazon` | El corazón late sobre él, enciende un clavo por uso y estalla en el último |
| Compartir el dolor | `grieta` | Una grieta de tinta une a los dos. Se abre y se enciende un poco más con cada punto de vida |
| Sacudir alrededor | `tiembla` | Las seis casillas vecinas saltan como losas, con los enemigos encima. En base son de ceniza y apenas se alzan; en arcano forman una meseta |
| Ganar Ventaja | `ventaja` | Un sol de tierra detrás de él |
| Abrir el cráter | `boca` | Una corona de colmillos de ceniza a su alrededor |
| Morder | `muerde` | Colmillos del elemento se cierran sobre el enemigo |
| Curarse | `cura` | Pinceladas que van del enemigo a su pecho. Si no hay enemigo, suben del suelo |
| Atraer | `traga` | Una cuerda de ceniza lo sujeta y los remolinos marcan las casillas por las que pasa |
| Golpear con la maza | `barre` y `golpea` | Una pincelada que sigue el golpe y una estrella donde pega |
| Vencer sin curarse | `cae` | El enemigo se vuelve ceniza |
| Ganar Furia | `acumula` | Una pincelada de brasa entra a su pecho |
| Poner un estado | `estado` | Una medalla junto al enemigo: herido, inmovilizado, desventaja, sin curación o represalia |
| Persistente de tres usos | `persistente` | Tres piezas, una por uso: piedras que giran, brasas a los pies o lingotes sobre él |
| Derrumbar piedras | `alud` | Las piedras caen en cada casilla. A quien ya estaba débil le cae además un bloque |
| Caminar sin elemento | `huella` | Una pisada de ceniza que se borra |
| Represalia | `represalia` | Un anillo de dagas de fuego con la punta hacia afuera |
| Empalar | `empala` | Púas de obsidiana que se quedan clavadas y estallan cuando muere |
| Lanzar púas | `esquirlas` | Una púa por enemigo, primero alrededor de él y luego en vuelo |
| Dañar tres casillas | `abanico` | Carbones en abanico: ceniza, brasa o roca con Lava |
| Escudo enemigo | `rodela` | Una rodela de madera. Aguanta, se raja o se parte según lo que se ignore |
| Cegar con humo | `humo` | Nubes alrededor de la cabeza del enemigo |
| Inmovilizar | `sujeta` | Una cadena del elemento lo aprieta |
| Roca fundida Base y Resonante | `armarRoca` | En Base la piedra se quiebra al golpear. En Resonante el primer golpe la enciende y el segundo deja Fuego bajo el enemigo |
| Roca fundida arcana | `rocaEnMaza` | Las piedras se juntan en la maza durante el salto, se agrietan y se funden al impactar. La Lava aparece bajo el enemigo en ese mismo instante |
| Tomar cartas usadas | `recupera` | La carta sale del escudo y vuelve a su mano |
| Erupción | `comprime` y `erupcion` | Todo se junta bajo él y luego estalla: columna de fuego, nube y una bomba por enemigo |
| Elemento suelto | `terreno` | La loseta y sus figuras, sin carta |

**Rastro.** Si el conjuro mueve, el elemento queda en cada casilla que pisa, incluida la de llegada. La de salida no. Aparece mientras camina y nunca de golpe al final. Vale para *Cosecha de ceniza*, *Paso de brasas* y *Carbón y piedra*. En *Temblor* no hay rastro: primero se mueve y la tierra queda solo en su casilla.

**Sin elemento.** Lo que no deja elemento se dibuja con ceniza, y la Furia con tinta y brasa. La grieta lleva poco color para no confundirse con Lava.

## Piezas para armar un efecto nuevo

El grabado plano está en `grabado.ts`, y lo que tiene volumen, en `tallas.ts`. `rafaga` está en `base.ts`. En `estampa.ts` solo se arman los momentos.

| Pieza | Para qué |
| --- | --- |
| `siembra` | Loseta y figuras de un elemento o un compuesto. Es lo primero que hay que reutilizar |
| `imbuir` | Una casilla que recibe elementos, los combina, se desgasta y se gasta |
| `loseta` | Dibujo del suelo, en hexágono o en círculo |
| `recortes` y `ronda` | Figuras que se levantan, repartidas en círculo |
| `sol` | Disco con rayos detrás de quien lanza o de quien recibe |
| `estrella` | El golpe |
| `rafaga` | Agujas de velocidad alrededor de un golpe |
| `trazo`, `pincel` y `circulo` | Pinceladas |
| `broquel` y `corazonGrabado` | Escudo y corazón del Baluarte |
| `losas` | Casillas que saltan. Las de enfrente se alzan menos para no tapar al héroe |
| `grietaGrabada` | Grieta entre dos casillas |
| `torbellino` y `aureola` | Remolino y Fulgor: una sola figura del tamaño de la casilla |
| `fauces` | Anillo de colmillos, como corona o como mordida |
| `cuerda` | Cuerda trenzada entre dos puntos |
| `tallas` | Cuerpos labrados con tinta en los cantos: roca, púa, lingote y eslabón. Pueden llevar grietas de brasa |
| `derrumbe`, `anicos` y `vuelo` | Tallas que caen, que saltan en pedazos o que van de un punto a otro |
| `pinchos` | Púas que salen del suelo alrededor de alguien |
| `cadena` | Eslabones que se cierran |
| `medalla` | Un estado, con su dibujo |
| `rodela` y `naipe` | Escudo de un enemigo y carta en el aire |
| `columna` | La columna de la Erupción |

## Hacer los de otra carta

1. **Reglas.** Leer la carta en `impresion/baluarte/mazo.json` y escribir su cálculo en `src/reglas`, con pruebas.
2. **Guion.** Escribirlo en un archivo propio, como `temblor.ts`, y sumarlo a `cartas.ts`: ahí van los tiempos, la cámara y los textos. Las piezas comunes, como caminar (`andar`, `pasear`) o voltear (`encarar`), están en `guion.ts`. El dibujo se le pide al pool.
3. **Gesto.** Si hace falta uno nuevo, va en `arte3d/habilidades_baluarte.py`. Luego se corre `npm run heroe -- baluarte`.
4. **Dibujo.** Usar primero las piezas que hay. Si el momento es nuevo, agregarlo a la lista de `pool.ts` y a `estampa.ts`.
5. **Precarga.** Sumarla a `repertorio`, para que no se trabe la primera vez.
6. **Patio.** Agregarla a `fichas` y a `NUEVAS` en `src/habilidades.ts`. Los textos salen solos de la carta.
7. **Revisión.** Ver los tres niveles y las dos mitades, de cerca y de lejos, y con el tamaño real del patio, que es más angosto que una lámina. Correr `npm test`.

Cada cuadro debe tardar alrededor de 5 milisegundos o menos en su momento más cargado. Las cinco cartas nuevas y la Erupción tardan entre 3 y 6 en el equipo donde se hicieron, igual que *Temblor*.

## Lo que se aprendió con el mazo completo

- **El sol se pone antes del golpe** si hay enemigos detrás del héroe. Si no, los tapa.
- **Un enemigo no va entre la cámara y el héroe** al terminar. Se cambia su casilla o se gira el área.
- **Lo que se queda no se confunde con un elemento.** Las dagas de la represalia van a la altura del pecho para distinguirse del Fuego del suelo.
- **Las persistentes usan una pieza por uso,** y la pieza se gasta a la vista. Así se cuentan sin leer.

## Lo que se descartó

- **Volcán y Coloso,** las otras dos propuestas. Se ven en [esta lámina](../../output/Baluarte/Propuestas-efectos.jpg).
- **La versión cartel,** con colores planos y figuras de portada de disco. Pulir es quitar ruido, no cambiar el estilo. Ver el [antes y después](../../output/Baluarte/Estampa-pulida.jpg).
- **Teñir al héroe** del color del efecto, y el disco oscuro detrás de él: dejaba de distinguirse.
- **Líneas finas por todas partes.** De lejos se vuelven ruido; por eso el buril pasa a color liso.

Los efectos anteriores de *Cosecha de ceniza* y *Corazón de magma* siguen en el patio, en **Los de antes**, para comparar.
