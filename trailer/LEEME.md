# Tráiler

El video se graba con el propio juego, cuadro por cuadro, así que no depende de la velocidad del equipo. Sale en `output/Trailer/`. Los planos quedan en `tmp/trailer/`.

El orden, los tiempos, los rótulos, la música y los sonidos están en `montaje.json`. Para cambiar algo del montaje basta con editarlo y repetir los pasos 3 a 5.

1. `npx vite --config trailer/vite.config.mjs` abre el juego en el puerto 5290. Tiene que seguir abierto en los pasos 2 a 4.
2. `node trailer/grabar.mjs <escena> [planos]` graba los planos. Las escenas son `presentacion`, `taberna`, `encuentro`, `plaza` y `bosque`. Con una tarjeta de 8 GB no conviene grabar más de dos a la vez.
3. `node trailer/interfaz.mjs` y `node trailer/rotulos.mjs` dibujan la interfaz y los rótulos.
4. `node trailer/mezclar.mjs` mezcla el sonido.
5. `node trailer/montar.mjs` une todo.

Con `--borrador`, cada paso trabaja a baja resolución y tarda mucho menos.

Antes de grabar conviene congelar el juego, para poder seguir trabajando en `src` mientras tanto. Si la copia existe, el servidor lee el juego de ahí:

`mkdir -p tmp/trailer/juego && git archive HEAD src index.html bosque.html taberna.html junquera.html | tar -x -C tmp/trailer/juego`

Para usar una versión más nueva hay que repetirlo y volver a abrir el servidor. Con `VIVO=1` el servidor ignora la copia y lee `src`.

## Cámaras

`node trailer/angulos.mjs plaza p_velo:1.2,1.6,2.0` congela un conjuro en esos segundos y lo fotografía desde ocho puntos. Sirve para elegir el ángulo antes de grabar. Las cámaras de cada conjuro están en `escenas/plaza.js` y `escenas/bosque.js`.

## Criaturas de la niebla

Las que salen en `silueta` y `cruza` son las mismas sombras planas de la presentación del juego: `src/mundo/criaturas.ts`, con los contornos de `src/datos/criaturas.json`. Cuando una criatura tenga modelo, se cambia por el modelo.

## Voces y música

Se hacen con ElevenLabs y gastan créditos. Las elegidas ya están en `voces/` y `musica/`, así que no hace falta repetirlas.

- `node --use-system-ca trailer/hablar.mjs <tomas> [frases]` graba lo que dice `guion.json`.
- `node --use-system-ca trailer/componer.mjs <semilla>` compone la música según `partitura.json`. Cada versión de dos minutos gasta unos 1,475 créditos.

El tráiler usa la semilla 7 (`partida-1.mp3`) hasta el recitado y la 21 (`partida-2.mp3`) desde ahí.

## Qué hay que saber antes de publicarlo

- El plan Starter de ElevenLabs permite usar esta música en línea, también con fines comerciales. No la permite en cine, televisión ni radio, ni publicar la canción suelta en plataformas de música.
- La interfaz es «La cuerda», que todavía es una maqueta.
