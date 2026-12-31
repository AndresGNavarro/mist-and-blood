---
name: lengua-arcana-3d
description: Crea o corrige personajes 3D jugables de Mist & Blood (carpeta lengua-arcana) a partir de una lámina, con Blender, Python y Three.js. Úsala siempre que la persona adjunte o mencione una imagen y pida modelar, diseñar en 3D, rediseñar o ajustar un héroe, enemigo, monstruo, criatura o una parte suya (cabeza, manos, ropa, arma), y también para su textura de tinta, sus movimientos, sus sonidos con ElevenLabs o su revisión en el patio, aunque no diga «skill» ni «Blender». No es para cartas, dibujos 2D, música, voces de diálogo, efectos o sonidos de hechizos ni escenarios, que tienen sus propias guías.
---

# De una lámina a un personaje del juego

Trabaja en la raíz del proyecto. La lámina manda: la persona ya decidió el diseño y espera reconocerlo. Lo que más tiempo cuesta no es modelar, sino modelar algo que la imagen no decía, así que el orden de abajo pone las dudas al principio, cuando corregir sale barato.

## Qué leer

| Archivo | Cuándo |
| --- | --- |
| [references/lamina.md](references/lamina.md) | Siempre, antes de modelar: cómo mirar la imagen y cómo comparar |
| [references/modelado.md](references/modelado.md) | Personas con ropa, armadura o armas, y todo lo de exportar e integrar |
| [references/criaturas.md](references/criaturas.md) | Monstruos y animales: hueso, plumas, pelo, alas, partes que cuelgan |
| [references/sonidos.md](references/sonidos.md) | Cuando el modelo y sus movimientos ya estén: diseñar, generar y mezclar sus sonidos |

## El proceso

1. **Mirar.** Amplía la cabeza, las manos, los pies y toda zona rara con `lamina.py zona`. Describe la forma antes de ponerle nombre.
2. **Separar** lo que se ve de lo que supones. Si una zona admite dos lecturas que cambian la cara o la silueta, muéstrale el recorte a la persona y pregunta solo eso.
3. **Probar la parte difícil sola,** casi siempre la cabeza, con `modelo.mjs partes`. Tarda segundos; el personaje completo tarda minutos.
4. **Comparar al mismo ángulo y del mismo tamaño** con `lamina.py comparar`. Anota las diferencias, corrige la mayor y repite. Pasa al cuerpo cuando la parte ya se reconozca.
5. **Armar el resto,** exportar y pintar en tinta.
6. **Revisar en el juego** con `tomas.mjs`. Blender engaña: la tinta borra grietas, y la luz del patio y la cámara alta cambian lo que se lee.
7. **Entregar el modelo** con fotos del juego, no de Blender, y junto con ellas la propuesta de sonidos y su costo. Generarlos gasta créditos: espera un sí.
8. **Ponerle sonido** a cada movimiento: generar, medir, mezclar y registrar.
9. **Probar y anotar:** pruebas, tipos, ficha, `GDD.md` y `LEEME.md`. Di qué no revisaste.

En una corrección, lo que la persona no mencionó se queda igual. Si dice que el cuerpo está bien, no toques el cuerpo, y avisa si algo de alrededor tuvo que cambiar.

## Herramientas

Todas están en `arte3d/skills/lengua-arcana-3d/scripts` y se corren desde la raíz. Lo que producen va a `tmp/modelos-3d/<clave>`, que no entra a Git.

```
# Ampliar una zona de la lámina: como es, con las sombras abiertas y con cuadrícula. Recorte de 0 a 1
python arte3d/skills/lengua-arcana-3d/scripts/lamina.py zona "LÁMINA.png" .54 .05 .74 .28 tmp/modelos-3d/farolero/zona.jpg

# Armar y fotografiar solo unas funciones del generador, unos 25 s. Vistas: un nombre o grados/altura. Con postura=golpe@.45 se ve a mitad de un movimiento
node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs partes farolero cabeza,farol,cuerpo foco=craneo vistas=-15/-2,frente,perfil

# Lámina y fotos al mismo alto, con las mismas guías
python arte3d/skills/lengua-arcana-3d/scripts/lamina.py comparar tmp/modelos-3d/farolero/comparar.jpg "LÁMINA.png@.545,.058,.735,.272" tmp/modelos-3d/farolero/partes/-15_-2.png

# Exportar y pintar
npm run heroe -- farolero
npm run pintar -- farolero

# Fotos dentro del juego, unos 35 s. vista[:movimiento@segundo]
node arte3d/skills/lengua-arcana-3d/scripts/tomas.mjs farolero cabeza tres perfil grupo tres:golpe@1.12

# Medir, comparar versiones y crear el visor con la lámina al lado
node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs verificar farolero
node arte3d/skills/lengua-arcana-3d/scripts/modelo.mjs visor farolero "El Farolero" reposo 0.1

# Sonidos: costo antes de generar, forma de cada toma y mezcla de cada movimiento. Ninguno gasta
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs costo tmp/modelos-3d/farolero/sonidos.json
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs forma bestia_
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs mezcla farolero surcador
```

Los bandidos comparten generador: se exportan con `npm run heroe -- bandidos bandido` o `bandidos jefe`, y en estas herramientas su clave es `bandido` o `jefe`. En las vistas, 0 es de frente, 90 mira su costado izquierdo y -90 el derecho.

Corre `tomas.mjs` de una en una. Usa su propio servidor, así que no necesita `npm run dev` ni recarga el juego que la persona tenga abierto.

## Límites

- No inventes reglas, estadísticas, nombres ni misiones para un monstruo. Eso lo decide la persona.
- No gastes créditos de ElevenLabs sin decir antes cuántos y recibir un sí. `npm run capas` gasta en cuanto corre.
- No subas sus láminas a servicios externos sin permiso. No hagas commit ni push si no lo pide.
- Puede haber otra sesión editando el proyecto. Revisa `git status`, toca solo lo tuyo y, si algo ajeno falla, dilo en vez de arreglarlo.
- Si el encargo solo pide evaluar o documentar, respeta ese alcance.
