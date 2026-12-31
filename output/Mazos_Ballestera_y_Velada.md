# Mazos de la Ballestera y la Velada

> **Reglas anteriores.** Estos mazos se escribieron con la versión 1.0 (débil, normal y potente). El manual vigente es el [1.39](../impresion/manual-de-reglas-1.39.pdf) y las cartas se van a reestructurar.

Aprobados el 2026-12-26. Ya están en `src/datos/cartas.json` y en el simulador. Los nombres son provisionales. Este documento ya lleva los ajustes que pidió el simulador: tres golpes de la Velada con 1 punto más (Vuelta de cadena, Amarre y Nadie se queda) y seis iniciativas movidas un número para no empatar con los enemigos.

Seguí tu condición del mazo anterior: ninguna carta se parece a otra, ni dentro de un mazo ni con las del Baluarte y el Cronista. Cada héroe tiene tres hechizos; el resto es oficio.

## Qué hace cada quien en el grupo

| Héroe | Vida | Papel |
| --- | --- | --- |
| Baluarte | 16 | Aguanta y protege |
| Cronista | 12 | Hace daño con la voz y deja elementos |
| **Ballestera** | 11 | Elige el terreno: marca, frena y remata de lejos |
| **Velada** | 13 | Mueve, esconde y levanta a los demás |

## La Ballestera

Rinde cuando nadie la alcanza. Si la rodean, pierde.

| Ini. | Carta | Mitad superior | Mitad inferior |
| --- | --- | --- | --- |
| 8 | **Tiro adelantado** | Disparar 2, alcance 3. +1 si ese enemigo aún no actúa en esta ronda | Mover 2, ahora o al final de la ronda |
| 13 | **Abrojos** | Pon una trampa en una casilla libre a 2 o menos. El primer enemigo que entre se detiene y recibe 2 | Mover 3. Cada paso debe alejarte del enemigo más cercano |
| 23 | **Virote marcado** | Disparar 1, alcance 5. El siguiente ataque de un aliado contra ese enemigo hace +2 | Avistar: mira la próxima acción de un tipo de enemigo. Puedes mandarla al fondo |
| 33 | **Punta de fuego** | *Zarka tir*, alcance 3. El enemigo que esté justo detrás recibe 1 | Mover 2. Gasta fuego: tu siguiente disparo deja una quemadura |
| 41 | **Virote con cuerda** | Disparar 1, alcance 3. Atrae a ese enemigo hasta 2 casillas | Ponte junto a una lápida a 3 o menos, aunque haya enemigos en medio |
| 53 | **Grito de alto** | *Pálem vanu*. Además, empuja 1 casilla a cada enemigo adyacente | Recargar: recupera una carta usada que tenga Disparar. Olvida esta carta |
| 63 | **Tiro asentado** | Disparar 4, alcance 4. Solo si no te has movido en este turno | Apuntar: tu siguiente disparo llega 2 casillas más lejos y no lo para el escudo |
| 76 | **Lluvia de virotes** | *Pálem tir*, alcance 3. Reparte el daño entre hasta 3 enemigos | Reacción: dispara 2 al primer enemigo que se mueva a 3 casillas o menos y puedas ver |

**Jugada de ejemplo.** *Virote con cuerda* arrastra a un Eco hasta los *Abrojos* que dejó la ronda anterior: 1 del virote y 2 de la trampa, y el Eco queda detenido.

## La Velada

Casi no hace daño. Decide dónde está cada quien y quién sigue en pie.

| Ini. | Carta | Mitad superior | Mitad inferior |
| --- | --- | --- | --- |
| 6 | **Toque de guía** | Hasta 2 aliados a 3 casillas o menos se mueven 2 | Mover 2. Si terminas junto a un aliado, los dos ganan Escudo 1 |
| 16 | **Humo bajo** | Pon vapor en una casilla a 2 o menos | Mover 2, o 4 si empiezas en vapor |
| 24 | **Traer de vuelta** | *Nelúa oma*, alcance 3. Si eliges a un aliado caído, se levanta con esos puntos como vida. Cuenta como su única vez | Curar 1 a cada aliado adyacente. Gasta agua: 1 más |
| 31 | **Vuelta de cadena** | Golpear 3 a un enemigo a 2 casillas o menos. Gasta fuego: golpea también a otro junto a él | Avivar: deja fuego o agua en una casilla adyacente |
| 38 | **Velo de humo** | *Zarka vanu*. Deja vapor en tu casilla en lugar de fuego | Ocultarte: hasta tu siguiente turno no te eligen si pueden ver a otro héroe |
| 47 | **Amarre** | Golpear 2 a 2 casillas o menos. Ese enemigo no se mueve en su siguiente turno | Trae a un aliado a 3 casillas o menos hasta una casilla junto a ti, aunque esté caído |
| 59 | **Respiro** | *Pálem oma*, alcance 3. En lugar de escudo, ese aliado recupera cartas usadas. Olvida esta carta | Persistente: los aliados que empiecen su turno junto a ti se curan 1. Termina si te mueves |
| 71 | **Nadie se queda** | Golpear 3, y +1 por cada aliado caído o con la mitad de su vida o menos | Mover 3. Puedes llevar contigo a un aliado adyacente |

En *Respiro* la voz cambia lo que pasa, no solo la cantidad:

- **Débil:** 1 carta al azar.
- **Normal:** 1 carta, la que quiera.
- **Potente:** 2 cartas, las que quiera.

## Cómo se vería cada hechizo según la voz

Siguen lo que ya hacen el Baluarte y el Cronista: un anillo, dos o tres; gesto a medias, completo o cargado.

| Hechizo | Débil | Normal | Potente |
| --- | --- | --- | --- |
| Punta de fuego | El virote humea y cae corto | Virote encendido que atraviesa | Lanza de fuego que atraviesa a los dos y quema el rastro |
| Grito de alto | Un empujón de aire | Un anillo que los arrastra hacia atrás | Tres anillos; los enemigos salen patinando |
| Lluvia de virotes | Tres virotes sueltos | Una ráfaga en abanico | El cielo se oscurece y caen en columna |
| Traer de vuelta | Se incorpora sobre una rodilla | Se pone de pie | El agua lo levanta del suelo |
| Velo de humo | Un hilo del incensario | Humo a la cintura con brasas | Un muro que gira y tapa a los dos |
| Respiro | Una cinta de luz floja | Una cinta que lo rodea | Tres cintas y las cartas encendidas |

## Reglas nuevas que harían falta

1. **Disparar.** Como Golpear, pero a distancia. Necesita ver al objetivo. No lleva voz ni dado.
2. **Trampa.** Una ficha en el mapa, con un máximo de 2.
3. **Marca.** Una ficha sobre el enemigo. Se quita con el siguiente ataque.
4. **Avistar.** Usa el mazo de acciones de los enemigos, que ya existe.
5. **Sujeto.** Ese enemigo no se mueve en su siguiente turno, pero sí puede atacar.
6. **Oculto.** Los enemigos eligen a otro héroe si pueden verlo.
7. **Recuperar cartas** sin descansar.
8. **Mover a un aliado** en tu turno, también si está caído.

Lo demás usa reglas que ya están: vapor, quemadura, empujar, atraer, reacción, persistente, gastar elementos y olvidar.

## Lo que más me preocupa

- **Toque de guía** mueve a dos personas con media carta. Quizá deba ser solo una.
- **Traer de vuelta** compite con la segunda mitad de *Última campanada* del Baluarte, que levanta sin gastar el turno. Son distintas, pero juntas pueden volver barato caer.
- **Tiro asentado** hace 4 sin olvidarse. El freno es no moverse; hay que ver si basta.
- **Son ocho reglas nuevas.** Si te parecen muchas, empezaría por quitar Oculto y Avistar.
