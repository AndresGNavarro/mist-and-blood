# De ilustración a personaje jugable en Mist & Blood

Esta guía es para personas con ropa, armadura y armas, y para exportar e integrar a cualquiera. Antes lee [cómo leer la lámina](lamina.md). Para monstruos, esculpido, plumas y pelo, sigue con [criaturas](criaturas.md).

## Lectura y plan

1. Usa la referencia que entregue el usuario. En su ausencia comprueba la lámina vigente en arte3d/referencias/heroes o enemigos y el retrato en public/arte. Abre las imágenes, contrasta las versiones y deja constancia de la elegida. Las de anteriores pueden alimentar una textura heredada. Conserva el original y registra la referencia de trabajo en la carpeta de arte.
2. Describe la línea de acción, altura en cabezas, hombros y pelvis, pies de apoyo, mano dominante y puntos de agarre. Mide en fracciones de la altura visible. Compensa la perspectiva y el escorzo del arma. Anota desde el personaje la izquierda y derecha. Ordena las telas y correas por superposición. Separa los rasgos visibles de decisiones nuevas para espalda y caras ocultas.
3. Identifica las masas legibles en miniatura, colores bajo la luz del juego y detalles que merecen relieve en primer plano. Compara la silueta a distancia del tablero antes de invertir en adornos. Guarda una captura de control con gesto, instante, cámara y luz reproducibles.

## Geometría y movimiento

Edita el generador Python en arte3d. El .blend se reconstruye al exportar. Estudia taller.exportar, la clase Persona y la biblioteca de comun.py antes de crear primitivas. En Blender se usan metros, Z arriba y frente hacia −Y. Al pasar a Three el punto (x,y,z) pasa a (x,z,−y). Confirma los nombres de huesos después de la importación.

- Para una figura nueva parte de las proporciones y movimientos de la anatomía afín. Define materiales, construir, huesos, pose y animaciones, y registra los recursos en los consumidores necesarios. Un enemigo puede usar BANDA, un guion propio y una ruta de pintura distinta. Integra solo las acciones y escenas del encargo.
- Para una revisión conserva clips, duraciones, zancada, puntos de impacto, nombres de huesos y tiempos que consumen grupo.ts, heroe.ts, ataques.ts y los guiones. Examina las escalas del juego antes de agrandar partes. La mano, la empuñadura y la punta deben coincidir también tras aplicarlas.
- Baluarte y armadura_baluarte.py ilustran construcción por placas, biseles, correas y holguras. En cronista.py se reparten los pliegues entre capas. Los bordes comparten pesos con la tela. En figura_cronista.py se modelan ojos, barba y dedos. En grimorio_cronista.py los objetos se organizan respecto a un anclaje. Adapta las técnicas a la persona y su equipo.
- Traza las manos desde el contacto con el objeto. Resuelve la muñeca antes del codo y prueba el límite de alcance. Recorre la acción a ambos lados del impacto. Vigila axilas, faldones, cara, cabello, vainas y enganches al caminar y sentarse.
- Usa volumen en la silueta, las uniones mecánicas y los elementos móviles. Reserva calcos, normales y variación de color para costuras, desgaste y grabados. Reparte densidad de atlas con detalle en taller.exportar. Ajusta las zonas de pintar.py y comprueba que no queden materiales sin paleta. Limita los cambios de tinta.ts al material que los necesita.

## Rehacer a una persona con ropa

Sale de rehacer al bandido (`figura_bandido.py` y `ropa_bandido.py`), que pasó de liso a parecerse a su lámina.

- **Primero el ángulo.** Mira qué hombro y qué lado de la nariz se ven más: una lámina que enseña su hombro izquierdo se compara con una vista positiva (`vistas=30/5`), no negativa.
- **Archivos propios.** Si comparte piezas con otro personaje, pon la cabeza y la ropa nuevas en archivos suyos y deja intactas las compartidas. Así el otro no cambia sin que nadie lo pida.
- **La tela rota son tiras,** no un cono con la orilla recortada. Dos capas de tiras de largo distinto, con huecos donde la lámina enseña la pierna.
- **Las costuras caen sobre vértices.** En un acolchado, haz que la rejilla tenga cuatro vértices por rombo y hunde justo los de la línea. En la malla, los anillos grandes se modelan; si solo se pintan, parecen un parche.
- **Los dobleces van con tinta.** El acabado del juego alisa los pliegues suaves: dibuja los principales con `calco` y `linea` (punta fina, de 2 mm), saliendo de donde la tela se tensa.
- **Lo que cubre el hombro también pesa en el brazo** (cerca de .7 en la punta). Si solo sigue al pecho, la manga lo atraviesa en reposo.
- **Su paleta, no la del grupo.** En `pintar.py`, dale entrada propia en `ROPA` y agrégalo a los tratos de `fino`, `tez` y trama. El tono debe salir sobre todo de `ao`; con el horneado solo aparecen manchas de camuflaje.
- **La cota de anillos va sin forro** donde cruza un brazo: al adelantarlo, la tela de abajo se asoma por delante. Revísala con `postura=golpe@.42`, no solo en reposo.
- **Las telas y hojas grandes y lisas** (capa, hoja del asta) necesitan todavía menos horneado que el resto: mira `amplia` en `pintar.py`.
- **Aligera al final.** `modelo.mjs partes bandido todo` dice cuántos triángulos lleva cada pieza. Quien sale repetido en un combate debe quedar cerca de los héroes, entre 55 y 80 mil.

## Compilación y control

Mientras corriges una parte, no exportes: `modelo.mjs partes cronista rostro,cuello vistas=tres,perfil` la arma sola en segundos. Exporta cuando ya coincida con la lámina.

Desde la raíz, sustituye cronista por la clave del personaje. Para un héroe existente puedes guardar una copia y medirlo con el asistente de la skill.

    node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs antes cronista
    npm run heroe -- cronista
    npm run pintar -- cronista
    node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs verificar cronista
    node arte3d/skills/lengua-arcana-3d/scripts/tomas.mjs cronista
    node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs visor cronista "El Cronista" golpe 0.43
    npm test -- --reporter=dot
    node node_modules/typescript/bin/tsc --noEmit

El asistente usa la primera copia de tmp/modelos-3d/<clave>/antes para cotejar versiones. Si ya existe, comprueba su vigencia y elige otra carpeta con la variable LA_SESION antes de empezar otra revisión. Para un modelo nuevo omite antes. El visor acepta láminas WebP, PNG o JPG: usa la que se llame como el personaje, la que nombre su generador o la que pongas al final del comando. Necesita la estructura de héroe de Three con sus clips. Es una instantánea que se regenera tras cada cambio. Usa el nombre del clip y una fracción de su duración. La comprobación estructural no detecta penetraciones.

Al cambiar el esqueleto, los contactos o la postura revisa sentados.py y apertura.py. Los comandos npm run sentados y npm run apertura regeneran varios personajes. Con la copia previa guardada, usa `node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs posturas cronista` para un héroe ya registrado en ambas escenas. Este comando aísla la exportación en tmp y solo reemplaza sus dos GLB de postura. Conserva cambios ajenos. Comprueba el GLB, tinta WebP, zonas NPZ, Blender y las posturas que correspondan.

## Criterios de entrega

Compara frontal, tres cuartos, perfil, espalda y vista elevada. Reproduce las acciones significativas, comprueba agarres, suelo, piezas móviles y luz. Verifica la escena real del juego además del visor: `tomas.mjs` repite siempre el mismo encuadre, así que sirve para el antes y el después. Mantén el encuadre entre antes y después. Documenta qué se midió y qué queda por comprobar. Cuenta triángulos y bytes antes de optimizar. Una cifra de otro personaje es una referencia, nunca un presupuesto universal. Entrega enlaces al modelo, al visor o capturas y a la fuente editable.
