# Guía de efectos: Estampa

**Estilo aprobado el 29 de diciembre de 2026.** Los efectos de las demás cartas se hacen con esta guía. Ya la siguen cuatro del Baluarte: *Cosecha de ceniza*, *Corazón de magma*, *Temblor* y *Boca del cráter*. Las dos últimas están por aprobar.

![Los nueve momentos de Estampa](estampa.jpg)

**La idea:** el elemento es un grabado que cobra vida. Tinta, líneas de buril y recortes de papel que se levantan del suelo.

![Temblor y Boca del cráter](temblor-y-crater.jpg)

Verlo en el patio: [Cosecha de ceniza](http://localhost:5173/habilidades.html?carta=cosecha#baluarte), [Corazón de magma](http://localhost:5173/habilidades.html?carta=magma#baluarte), [Temblor](http://localhost:5173/habilidades.html?carta=temblor#baluarte) y [Boca del cráter](http://localhost:5173/habilidades.html?carta=crater#baluarte) · Código en `src/mundo/pool/`

## Reglas del estilo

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
| Tierra | `#26180f` | `#7a5230` | `#c9a873` | Placas partidas | Peñas |
| Lava | `#5b0610` | `#e02a0c` | `#ffab2e` | Olas en escamas | Salpicones |
| Ceniza | `#3a3442` | `#8d8790` | `#eee4d4` | Remolino | Nubes con espirales |

La ceniza no es un elemento del juego: es el color neutro del Baluarte para conjurar, golpear y protegerse. Un elemento nuevo necesita sus tres colores, una loseta y una figura propias, distinguibles de las demás sin leer nada.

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
| Elemento suelto | `terreno` | La loseta y sus figuras, sin carta |

**Rastro.** Si el conjuro mueve, el elemento queda en cada casilla que pisa, incluida la de llegada. La de salida no. Aparece mientras camina y nunca de golpe al final. Vale para *Cosecha de ceniza*, *Paso de brasas* y *Carbón y piedra*. En *Temblor* no hay rastro: primero se mueve y la tierra queda solo en su casilla.

**Sin elemento.** Lo que no deja elemento se dibuja con ceniza, y la Furia con tinta y brasa. La grieta lleva poco color para no confundirse con Lava.

## Piezas para armar un efecto nuevo

Están en `estampa.ts`, salvo `rafaga`, que está en `base.ts`.

| Pieza | Para qué |
| --- | --- |
| `siembra` | Loseta y figuras de un elemento. Es lo primero que hay que reutilizar |
| `loseta` | Dibujo del suelo, en hexágono o en círculo |
| `recortes` y `ronda` | Figuras que se levantan, repartidas en círculo |
| `sol` | Disco con rayos detrás de quien lanza o de quien recibe |
| `estrella` | El golpe |
| `rafaga` | Agujas de velocidad alrededor de un golpe |
| `trazo`, `pincel` y `circulo` | Pinceladas |
| `broquel` y `corazonGrabado` | Escudo y corazón del Baluarte |
| `losas` | Casillas que saltan. Las de enfrente se alzan menos para no tapar al héroe |
| `grietaGrabada` | Grieta entre dos casillas |
| `fauces` | Anillo de colmillos, como corona o como mordida |
| `cuerda` | Cuerda trenzada entre dos puntos |

## Hacer los de otra carta

1. **Reglas.** Leer la carta en `impresion/baluarte/mazo.json` y escribir su cálculo en `src/reglas`, con pruebas.
2. **Guion.** Escribirlo en un archivo propio, como `temblor.ts`, y sumarlo a `cartas.ts`: ahí van los tiempos, la cámara y los textos. Las piezas comunes, como caminar, están en `guion.ts`. El dibujo se le pide al pool.
3. **Gesto.** Si hace falta uno nuevo, va en `arte3d/habilidades_baluarte.py`. Luego se corre `npm run heroe -- baluarte`.
4. **Dibujo.** Usar primero las piezas que hay. Si el momento es nuevo, agregarlo a la lista de `pool.ts` y a `estampa.ts`.
5. **Precarga.** Sumarla a `repertorio`, para que no se trabe la primera vez.
6. **Patio.** Agregarla a `fichas` en `src/habilidades.ts`. Los textos salen solos de la carta.
7. **Revisión.** Ver los tres niveles y las dos mitades, de cerca y de lejos. Correr `npm test`.

Cada cuadro debe tardar menos de 5 milisegundos. *Cosecha de ceniza* en arcano, *Temblor* y *Boca del cráter* tardan entre 2.1 y 2.5 en promedio en el equipo donde se hicieron.

## Lo que se descartó

- **Volcán y Coloso,** las otras dos propuestas. Se ven en [esta lámina](../../output/Baluarte/Propuestas-efectos.jpg).
- **La versión cartel,** con colores planos y figuras de portada de disco. Pulir es quitar ruido, no cambiar el estilo. Ver el [antes y después](../../output/Baluarte/Estampa-pulida.jpg).
- **Teñir al héroe** del color del efecto, y el disco oscuro detrás de él: dejaba de distinguirse.
- **Líneas finas por todas partes.** De lejos se vuelven ruido; por eso el buril pasa a color liso.

Los efectos anteriores de *Cosecha de ceniza* y *Corazón de magma* siguen en el patio, en **Los de antes**, para comparar.
