# Cómo leer la lámina

## Antes de modelar

1. **Elige la lámina.** Usa la que adjuntó la persona. Si no hay, busca la vigente en `arte3d/referencias/heroes` o `enemigos`. Guarda ahí la nueva sin cambiar el original y nómbrala en la primera nota del generador (`Su lámina: referencias/enemigos/….png`): así el visor la encuentra solo.
2. **Mírala entera** y anota la línea de acción, la altura en cabezas, dónde apoya el peso y qué se reconoce si la reduces al tamaño del tablero.
3. **Amplía por zonas** con `lamina.py zona`: cabeza, manos, pies, uniones y todo lo que no se entienda a la primera. El recuadro de sombras abiertas es el importante: en estas láminas, tan oscuras, lo que parece un agujero suele tener algo dentro.
4. **Mide** con la cuadrícula: dónde empieza y termina cada forma, en fracciones del recorte.

## Describe la forma antes de ponerle nombre

En cuanto uno escribe «cráneo de ave» modela el cráneo que conoce, con sus cuencas, y deja de mirar. Por cada zona rara contesta primero, sin nombres de anatomía:

- ¿Qué contorno tiene y qué pieza está delante de cuál?
- Lo oscuro, ¿es un hueco o un bulto a la sombra? Es bulto si dentro siguen la textura, las grietas o un brillo.
- ¿Dónde nace, dónde termina y con qué se funde? ¿La orilla es filosa, gruesa o se pierde en pelo o tela?
- ¿Qué línea es una abertura, como la boca, y cuál es solo una grieta o una arruga?

> **Lo que pasó con El Farolero.** Se leyó «calavera con cuencas vacías» y se modeló completa así. La persona lo corrigió: no tiene ojos ni cuencas. Descrito sin nombres era claro: una frente que baja en cuña y se abre en dos arcos; bajo cada arco, un bulto agrietado que se va afilando hasta ser el pico; y una sola raya oscura, la boca, por el costado. Ampliar la zona y abrir las sombras lo enseña en un minuto.

Al terminar, separa en dos listas lo que se ve y lo que supones, como la espalda o el lado oculto. Cuenta las suposiciones importantes al entregar. Pregunta solo cuando dos lecturas den caras o siluetas distintas.

## Comparar

- Pon la cámara en el ángulo de la lámina antes de juzgar proporciones. Busca primero los grados con dos o tres vistas (`vistas=-25/0,-15/-2,-5/3`).
- Usa `foco=` para que el encuadre se ciña a la pieza y recorta la lámina a esa misma pieza, con el mismo poco de aire. Así las guías caen a la misma altura y se puede medir: «el arco termina en .5 y debe llegar a .6».
- Escribe las diferencias en orden: silueta, proporciones, qué tapa a qué, orillas y, al final, detalles. Corrige las primeras; un detalle bueno sobre una proporción mala se tira.
- Revisa también frente y perfil. Una forma puede coincidir en el ángulo de la lámina y ser absurda de lado, como una quijada que asoma detrás del pico.
- Una sola comparación no basta: la cabeza de El Farolero necesitó cinco vueltas cortas.

La meta es que se reconozca el diseño en el estilo del juego, con tonos planos y línea de tinta, no copiar el detalle realista de la lámina.
