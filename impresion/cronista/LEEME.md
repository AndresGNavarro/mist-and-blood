# Cartas del Cronista

Abre [Plantilla.html](../../output/Cronista/Plantilla.html) en Chrome o Edge. Es el mismo editor del Baluarte y se usa igual: su [guía](../baluarte/LEEME.md) explica los campos, los iconos y los datos.

- [mazo.json](mazo.json): las diez cartas de nivel 1, de fuego, agua, tierra y aire. La [propuesta](../../output/Cronista/Propuesta-mazo.md) explica cómo se hicieron y lo que falta decidir.
- [textos-anteriores.json](textos-anteriores.json): textos que ya cambiaron, para poner al día las copias guardadas en el navegador.
- [cronista.jpg](cronista.jpg): la ilustración común a todas las cartas. Viene de `output/La-brecha-v2/arte/dardo-de-fuego.png`.
- [paletas.json](paletas.json): cuatro propuestas de color. La elegida es **Vísperas**, y [generar.mjs](../baluarte/generar.mjs) la toma de aquí. `node impresion/cronista/colores.mjs` las pinta todas en [Colores.html](../../output/Cronista/Colores.html) a partir de `Plantilla.html`.

Los colores, el encuadre y la carpeta de sus cartas de referencia están en `heroes`, dentro de [generar.mjs](../baluarte/generar.mjs). `node impresion/baluarte/generar.mjs` vuelve a crear las páginas de los dos héroes. La página incluye cartas de Gloomhaven: antes de compartirla, genérala con `--sin-referencias`.
