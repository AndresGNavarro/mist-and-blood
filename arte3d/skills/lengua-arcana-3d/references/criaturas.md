# Criaturas: hueso, plumas, pelo y partes que cuelgan

El ejemplo completo es `arte3d/farolero.py`, con sus movimientos en `habilidades_farolero.py`. Las herramientas para esculpir están en `arte3d/esculpir.py`. Una criatura no usa la clase `Persona`: define su propio esqueleto y su `pose`. Para una bestia de cuatro patas o más, con melena, colmillos y cola, parte de `arte3d/surcador.py` y `habilidades_surcador.py`.

## Esculpir con masas

`Masa(lo, hi, paso)` es un bloque de aire donde se suman y restan volúmenes; de ahí sale una sola piel.

- **Coordenadas propias.** Define una función como `cara(x, f, u)` que mida desde el centro de la cabeza: a su izquierda, al frente y arriba. Los números se entienden y se puede inclinar o agrandar todo sin rehacerlo.
- **Primero las masas grandes** con `pon(huevo(…))` y `pon(cordon(…, liso=4))`. El segundo dato de `pon` es qué tan suave se funde: alrededor de .04 para que se pierda en lo demás y de .01 para que se note la unión.
- **Los huecos** con `quita(…, .010)`. Un valor bajo deja la orilla viva, que es lo que da el aspecto de alero o de hueso roto. Después pasa un `cordon` delgado por la orilla para darle grosor.
- **Las líneas sobre la piel,** como una boca, tienen que asentarse en la superficie: busca el punto con `asienta` y no lo calcules a ojo.
- `modela(c, nombre, masa, caras, material, pesos)` agrega la piel. Unas 7000 caras bastan para una cabeza y 900 para una quijada. Un `paso` de .008 conserva orillas de un centímetro y medio.

## Plumas y pelo

- Junta todas las piezas de un tipo en un `Manojo`. `pluma` las hace rotas, con los dientes hacia la punta; `mechon` hace pelo de tres caras.
- El pelo **sale de la orilla del hueso** y cuelga por fuera. Si nace lejos, el hueso parece una careta y sus puntas, cuernos.
- Peina con una dirección para cada zona y algo de azar. Si todos salen hacia afuera del centro, se ve un remolino.
- **Una melena mojada** no se peina a mano: `guedeja`, de `surcador.py`, suelta cada mecha sobre una masa y la deja resbalar y colgar. Mezcla muchas finas con pocas gruesas; si todas son anchas, parecen hojas.
- **Miles de mechas se comen la imagen** y el cuerpo queda borroso. Pasa `tiras={'crin': 48}` a `exportar`: las mechas comparten unas franjas y lo demás queda para la piel y el hueso.
- Revisa la nuca y la vista alta, que son las que más se ven en el juego: ahí aparecen los huecos.

## Movimiento

- Los pesos de cada parte van en una función propia. Lo que cuelga reparte los suyos a lo largo de una cadena de huesos.
- Un farol, una cola o una antena pesan. El péndulo de `habilidades_farolero.py` los deja atrasarse y mecerse. En golpes bruscos usa `tope`, o la cadena da la vuelta entera y se quiebra.
- **Una bestia larga** no cabe centrada si su origen está en el pecho. `atras`, en `exportar`, la recorre ya terminada; `ataque.punta` se recorre lo mismo.
- **Lo que arrastra por el suelo** (colmillos, dedos) se ajusta en la `pose`, no a ojo en cada movimiento. Mide con un script corto la altura de las puntas y las patas que no alcanzan en todos los cuadros: es más rápido que verlo en fotos.
- **Si cambia la parte que ataca, cambia el ataque.** Mide de nuevo hasta dónde llega la punta en la postura del golpe, ajusta el cuello o la mirada, y actualiza `ataque.punta` en `src/mundo/grupo.ts`. Va en ejes de Three, (x, z, −y) de Blender, con el modelo sin posar.
- Comprueba el segundo del impacto, uno antes y uno después, junto a un héroe.

## Pintura en tinta

Cada material necesita sus cuatro tonos en `ROPA`, de `arte3d/pintar.py`. Lo que suele salir mal:

- **Una sombra grande cambia de tono.** La pintura reparte los tonos por cantidad: si media pieza está negra, una parte se pinta clara. Oscurece solo lo hondo, con `n.hueco` angosto, y deja que la luz del juego haga el resto.
- **Manchas de camuflaje.** Salen de ruidos redondos con mucho contraste en el material. Usa vetas a lo largo de la pieza, con dos tonos cercanos, y en `pinta` deja que mande la sombra (`ao`).
- **Las grietas se pierden.** Dependen de cuántos puntos le tocan a la pieza en la imagen. Súbele `detalle` a ese material en `exportar`, ensancha la grieta en el material y, si hace falta, entíntala como se hace con `hueso` en `vestida`. Si quedan como manchas de vaca, adelgázalas. En una cabeza sin ojos, quítalas de la punta y de las esquinas: una que cierra en óvalo se lee como ojo.
- **Un color se lee como otra cosa.** Las plumas con mucho verde parecen hojas.
- El dorado vivo es solo de la voz. Una luz propia va en otro tono, como el ámbar del farol, con el material `luz`, que no se hornea.
- Una luz pegada a la piel la pinta toda de su color. Sepárala un poco, como hace `src/mundo/farol.ts`.

## Meterla al patio

1. `src/mundo/grupo.ts`: su nombre en `Criatura` y sus datos en `NIEBLA`.
2. `src/mundo/guion_<clave>.ts`: sus movimientos y lo que pasa con cada uno, y su línea en `src/mundo/movimientos.ts`. Los segundos son los de Blender.
3. `TRAZOS`, en `src/mundo/campo.ts`, y `CRIATURAS`, en `src/habilidades.ts`: una línea en cada uno. Los botones salen solos. `tomas.mjs` y el patio esperan los movimientos `reposo`, `caminar` y `golpe`.
4. `pruebas/habilidades.test.ts`: agrega lo que corresponda.
5. Sus sonidos, con [su guía](sonidos.md).
6. Ficha en `output/<Nombre>.md` con sus fotos, y una línea en `GDD.md` y `LEEME.md`. Lo que falte por decidir va en la ficha como pregunta, no como invento.

El Farolero mide 78 000 triángulos y 8.9 MB. Es una referencia, no un límite.
