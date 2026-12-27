# Superficies de La Junquera

El juego carga los cuatro recursos procesados de `public/pueblo`. Para jugar, compilar y ejecutar las pruebas basta con las dependencias del proyecto. Material Maker solo interviene al volver a exportar los dos archivos `.ptex`.

## Comparación local

Arranca con `npm run dev`. Desde [La Junquera](http://localhost:5173/#junquera), elige **El puente del molino**, **La orilla** o **Las huertas**. La [vista original](http://localhost:5173/?paisaje=original#junquera) omite la nueva capa de paisaje. También puedes entrar en [El Plato de Más](http://localhost:5173/taberna.html) y [comparar la taberna original](http://localhost:5173/taberna.html?paisaje=original).

La opción `paisaje=original` se aplica a la página que se abre. Si falla la descarga de algún recurso de esta capa, el escenario usa los materiales anteriores.

## Regenerar recursos

- Ejecuta `npm run paisaje` desde la raíz al cambiar el trazado del arroyo, los caminos o los muebles. [FastNoise Lite](https://github.com/Auburn/FastNoiseLite) genera variaciones con semillas fijas en [paisaje.mjs](../paisaje.mjs). El navegador solo muestrea las texturas.
- Para editar las superficies, abre [ribera.ptex](ribera.ptex) o [roble.ptex](roble.ptex) en [Material Maker 1.8](https://github.com/RodZill4/material-maker/releases/tag/1.8). Conserva el nodo que combina los canales con la salida de albedo. Los colores de la vista previa del editor representan datos. La paleta final está en los sombreadores del juego.
- Guarda el grafo y ejecuta `npm run paisaje -- --materiales`. El proceso usa la [exportación por línea de comandos](https://rodzill4.github.io/material-maker/doc/command_line.html) con el perfil Blender. Toma el albedo y lo guarda como WebP sin pérdida a 512 × 512. Se incluye también la regeneración de FastNoise Lite.
- La copia portátil de este equipo está en `tmp/material-maker-1.8/material_maker_1_8_windows/material_maker.exe`, fuera del control de versiones. En otro equipo, define `MATERIAL_MAKER` con la ruta al ejecutable. En PowerShell puedes usar `$env:MATERIAL_MAKER = 'D:\Arte\material_maker.exe'`.
- Comprueba el resultado con `npm test -- pruebas/paisaje.test.ts`. Conserva los archivos fuente y los cuatro recursos generados al compartir el proyecto.

## Canales de las máscaras

| Recurso | Rojo | Verde | Azul | Alfa |
|---|---|---|---|---|
| `ribera.webp` | Interior de la laja y juntas | Liquen y ruptura de la espuma | Valor por piedra | — |
| `roble.webp` | Fibra | Nudos | Poros | — |
| `clima.bin` | Humedad | Variación entre verde y ocre | Piedra expuesta | Concentración de flores |
| `desgaste.webp` | Agua y pisadas del umbral | Madera pulida | Cercos y derrame | — |

El mapa exterior es RGBA8 lineal, con 256 × 256 muestras en un cuadrado de 128 metros centrado en el origen. Su primera fila corresponde al norte. El mapa interior se proyecta sobre la planta de la taberna y su primera fila corresponde al sur antes del volteo de la imagen al cargar. La posición de los muebles procede de `taberna.json`. Si cambia la posición local de la jarra, los tarros o la altura de las tablas en `arte3d/interior.py`, ajusta las marcas en `desgaste()` y las alturas en `calmarPiso()`.

Las huellas, el derrame y el desgaste son decorativos y fijos. El terreno jugable y las colisiones siguen definidos por el escenario original.
