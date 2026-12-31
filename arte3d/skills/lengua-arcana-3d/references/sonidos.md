# Los sonidos de un personaje

Se hacen con ElevenLabs, **al final**, cuando los movimientos ya no van a cambiar: cada sonido cae en un segundo exacto del movimiento. Los ejemplos completos son `src/mundo/sonido_farolero.ts` y `sonido_surcador.ts`.

Generar **gasta créditos de la persona**, unos 10 por segundo. Por eso el orden es: diseñar, calcular, pedir permiso y solo entonces generar.

## 1. Diseñar

1. Anota de cada movimiento los segundos en que algo se oiría: pisadas, arranque, golpe, caída. Están en `habilidades_<clave>.py` y en su guion.
2. Pregúntate **qué lo hace sonar a él y a nadie más**, y sácalo de su ficha y de lo que trae puesto. Los colmillos de El Surcador suenan casi como una carreta porque la gente confunde sus surcos con ruedas.
3. Revisa lo que ya existe en `src/datos/capas.json`. `peso`, `barrida`, `rugido` y `pisada` sirven para casi todos y no cuestan.
   Si el sonido ya está en `public/sonidos`, como `silbido` o `asta`, ponlo directo en `capas.json` con `"de": "silbido"` en vez de `pide`: `npm run capas` lo corta y no gasta.
4. Escribe la propuesta en `tmp/modelos-3d/<clave>/sonidos.json`, con la forma de `capas.json` y un prefijo propio (`surca_`):

```json
{"surca_pata": {"segundos": 1, "corte": [65, 12000], "usa": [1, 2], "pide": ["…", "…"]}}
```

- **De seis a ocho capas** alcanzan para cuatro movimientos. Una capa es una sola cosa: aliento, pisada, arma, golpe, voz. El movimiento se arma al sumarlas.
- **Dos tomas de cada una,** con textos distintos, para que no suene idéntica dos veces.
- **El texto va en inglés:** qué es, de qué material, qué tan cerca y cómo empieza (`instant start`, `one-shot`). Termina con `close, dry, no music, no human voice`; el eco lo pone el juego.
- **`corte`** son los límites grave y agudo. Deja el fondo grave (menos de 60) solo para el golpe principal.
- **`cumbre`** hace que lo más fuerte caiga en ese segundo, como en un arma que pasa; **`sube`** es para lo que crece hasta un golpe.
- No la pongas todavía en `capas.json`: el juego carga todo lo que está ahí y una prueba exige que cada toma tenga su archivo.

## 2. Calcular y pedir permiso

```
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs costo tmp/modelos-3d/surcador/sonidos.json
```

Di en una frase qué se va a oír, cuántas tomas son y cuántos créditos, y espera un sí. Si avisa que hay tomas pendientes de otra sesión, dilo también, porque se generarían juntas. `npm run capas` no pregunta: en cuanto corre, gasta.

## 3. Generar

```
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs agregar tmp/modelos-3d/surcador/sonidos.json
npm run capas
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs forma surca_
```

Tú no oyes el resultado; `forma` te lo describe. Busca esto:

| Se ve | Qué hacer, sin gastar |
| --- | --- |
| Casi todo en grave (más de 85 %) | En una bocina chica no se oirá. Sube el primer número de `corte` |
| Lo más fuerte llega tarde, o en una toma sí y en otra no | Usa `cumbre` con el mismo segundo para todas y adelanta la capa eso mismo. Las tomas se turnan: si no, unas veces el golpe caería tarde |
| Pocos segundos con sonido y mucho silencio | Es normal en un golpe. En un aliento o un arrastre, enciman dos tomas |

Después de cambiar `corte`, corre `npm run capas -- nivelar`: vuelve a cortar todo desde los originales y no cuesta. Repetir una toma (`npm run capas -- otra surca_pata-2`) sí gasta y necesita permiso.

## 4. Mezclar

Crea `src/mundo/sonido_<clave>.ts` con `SONIDO`, un movimiento por entrada, y usa `voz(c, mesa)`:

- `toca(segundo, capa, fuerza, {rapidez, valle, eco, hasta})`. `valle` es la cola lejana; `hasta` la corta.
- **Al acecho, bajo.** Entre .2 y .5. El golpe llega a 1.2. Si todo suena fuerte, nada asusta.
- **Antes del golpe, menos.** Baja la música con `mesa.agacha` en el instante del impacto, y con `mesa.tensa` mientras algo se prepara.
- **El golpe son tres capas a la vez:** la suya, `peso` para el cuerpo y su voz un instante después.
- Varía `rapidez` entre .9 y 1.2 para que una misma toma dé dos pisadas distintas.

Regístralo en `SUENAN`, de `src/habilidades.ts`. En un enemigo con cartas, como el bandido, las entradas de `SONIDO` llevan el nombre de su movimiento en `ANIMACIONES`, de `src/reglas/enemigos.ts`. Después mide:

```
node arte3d/skills/lengua-arcana-3d/scripts/sonido.mjs mezcla surcador farolero
```

Pon al lado uno ya aprobado. Al acecho quedan cerca de −25 dB; el golpe, cerca de −16 y con el pico bajo 1. Deja además un `.wav` de cada movimiento en `tmp/modelos-3d/<clave>/sonido`.

## 5. Comprobar y entregar

- Agrega su prueba en `pruebas/sonido.test.ts`, copiando la de El Surcador: todo suena dentro de su movimiento, el golpe cae en su segundo y al acecho suena mucho menos.
- Aprieta sus botones en el patio y revisa que no haya errores.
- Elige tú las tomas. La persona no quiere menús para escoger sonidos: pídele su opinión del conjunto.
- Di con claridad que no puedes oírlos y qué necesitas que ella escuche. Anota los créditos gastados en la ficha.
