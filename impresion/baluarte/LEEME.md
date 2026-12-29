# Cartas del Baluarte

Abre [Plantilla.html](../../output/Baluarte/Plantilla.html) en Chrome o Edge. El archivo incluye la ilustración, el mazo, los iconos y las fuentes. Funciona sin conexión.

1. Elige una carta en **Mazo**. Para conservar el original, pulsa **Duplicar**. **Nueva carta** abre una ficha en blanco.
2. Rellena el nombre y la iniciativa. En **Acción superior** elige **Acción física** o **Conjuro**. Los conjuros tienen tres arcos. Puedes limitar la condición común a los dos primeros. **Versos** abre la guía de recitación.
3. Selecciona el icono y escribe la acción inferior. **Cambiar ilustración** acepta PNG, JPG o WebP. La plantilla centra y recorta la imagen a un marco horizontal de aproximadamente 16:9.
4. Pulsa **Guardar mazo** para descargar el JSON con tus cambios, incluidos los borradores y las ilustraciones personalizadas. Recupera ese archivo con **Abrir mazo**. El guardado automático depende del navegador y de la ruta del HTML.
5. **PNG** y **SVG** exportan la vista actual. **Imprimir** permite elegir una pieza, todas las cartas listas o sus guías completas. Para obtener cartas de 63 × 87,5 mm usa papel carta a escala del 100 %.

Un punto dorado junto al nombre indica que falta un dato de la carta o que el texto desborda el espacio. El editor señala el campo que debes revisar. Los versos se validan por separado y la pronunciación es opcional.

## Datos iniciales

[mazo.json](mazo.json) contiene las ocho cartas del Baluarte. Los nombres, las iniciativas y las acciones físicas proceden del mazo 1.0, con textos adaptados al formato. «Fila de bronce» usa el conjuro del manual 1.6. «Muro de brasas» y «Remolino» quedan pendientes de definir. El campo `referencia` conserva su mecánica previa para consulta en el editor. La ilustración inicial es común a todas las cartas.

El editor trabaja con su propia copia. Para volver al punto de partida, abre **Cómo guardar y reutilizar las cartas** y pulsa **Recuperar el mazo inicial**.

## Edición directa de los datos

También puedes duplicar una entrada de `cartas` en una copia de [mazo.json](mazo.json), editarla y cargar el archivo con **Abrir mazo**. Mantén el identificador `baluarte` y la versión de formato `1`. El orden de la lista determina el orden de impresión.

- `nombre` e `iniciativa` identifican la carta. La iniciativa va de 1 a 99.
- Con `superior.tipo` igual a `accion`, rellena `titulo`, `texto` y una `nota` opcional.
- Con `superior.tipo` igual a `conjuro`, elige `Escudo` o `Daño` en `efecto`. Cada uno de los tres `niveles` admite `valor` (0 a 99), `texto`, `verso` y `lectura`. Usa `null` si falta un valor. `objetivo` y `comun` son opcionales. Activa `soloDos` para compartir la condición entre los dos primeros arcos.
- `inferior` admite `titulo`, `texto` e `icono`. Los iconos disponibles son `andar`, `cambio`, `reaccion`, `ventaja`, `escudo`, `golpe`, `cura` y `ninguno`.

Para actualizar la plantilla distribuible después de modificar sus fuentes o su mazo inicial, ejecuta `node impresion/baluarte/generar.mjs` desde la raíz del proyecto con sus dependencias instaladas. El navegador seguirá mostrando la copia local si ya había cambios guardados. Usa **Abrir mazo** para cargar los datos nuevos.

