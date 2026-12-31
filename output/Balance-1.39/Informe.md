# Fulgor y Eclipse · Balance del manual 1.39

**Recomendación.** Conservar los tres resultados de cada estado. En encuentros con Cronista y Ballestera, evitar que un héroe empiece sobre Eclipse mientras un enemigo empieza sobre Fulgor, salvo que se busque subir la dificultad.

## Comparación principal

Cada fila compara las mismas 1.000 semillas, con dos héroes y misión de nivel 1. Al introducir los terrenos, 41 derrotas pasaron a victorias y 42 victorias pasaron a derrotas. En 917 pares se mantuvo el desenlace. La diferencia fue de −0,1 puntos porcentuales. El intervalo aproximado del 95 % para la media de las diferencias emparejadas va de −1,9 a +1,7 puntos. El promedio es compatible con cambios pequeños en ambas direcciones.

| Indicador | Sin terrenos | Con Fulgor y Eclipse |
|---|---:|---:|
| Victorias | 763 de 1.000 | 762 de 1.000 |
| Rondas por partida | 6,463 | 6,423 |
| Daño recibido por los héroes por partida | 10,925 | 10,824 |
| Caídas totales de héroes | 69 | 74 |
| Críticos totales de ambos bandos | 854 | 1.092 |
| Ataques fallidos totales de ambos bandos | 957 | 1.184 |

La regla aumentó los críticos un 27,9 % y los fallos un 23,7 % en el total de las partidas. Son recuentos, no tasas por ataque. En 997 partidas con terrenos se resolvió al menos una tirada modificada. Las 900 tiradas con Bendición dieron 18, 19 o 20 (286, 305 y 309 veces). Las 787 con Maldición dieron 1, 2 o 3 (254, 270 y 263 veces).

## Victorias por ubicación y misión

| Grupo | Pares | Sin terrenos | Con ambos | Cambio en puntos |
|---|---:|---:|---:|---:|
| Eclipse en héroe y Fulgor en enemigo | 500 | 76,8 % | 74,4 % | -2,4 |
| Fulgor en héroe y Eclipse en enemigo | 500 | 75,8 % | 78,0 % | +2,2 |

| Grupo | Pares | Sin terrenos | Con ambos | Cambio en puntos |
|---|---:|---:|---:|---:|
| El altar | 332 | 31,6 % | 31,6 % | 0,0 |
| Los bandidos | 334 | 97,0 % | 96,7 % | -0,3 |
| Los Ecos | 334 | 100,0 % | 100,0 % | 0,0 |

## Victorias por pareja y perfil de voz

| Grupo | Pares | Sin terrenos | Con ambos | Cambio en puntos |
|---|---:|---:|---:|---:|
| Ballestera y Velada | 166 | 77,7 % | 75,9 % | -1,8 |
| Baluarte y Ballestera | 168 | 78,6 % | 79,8 % | +1,2 |
| Baluarte y Cronista | 168 | 72,0 % | 75,0 % | +3,0 |
| Baluarte y Velada | 166 | 79,5 % | 82,5 % | +3,0 |
| Cronista y Ballestera | 166 | 78,3 % | 73,5 % | -4,8 |
| Cronista y Velada | 166 | 71,7 % | 70,5 % | -1,2 |

| Grupo | Pares | Sin terrenos | Con ambos | Cambio en puntos |
|---|---:|---:|---:|---:|
| Experto | 334 | 82,9 % | 81,7 % | -1,2 |
| Medio | 334 | 75,1 % | 74,6 % | -0,6 |
| Novato | 332 | 70,8 % | 72,3 % | +1,5 |

## Comprobación independiente de Cronista y Ballestera

En 1.000 pares con nuevas semillas, las victorias de esta pareja pasaron de 778 a 755. Hubo 34 derrotas que se convirtieron en victorias y 57 cambios en sentido contrario. En El altar, la tasa pasó del 38,3 % al 33,1 %.

| Grupo | Pares | Sin terrenos | Con ambos | Cambio en puntos |
|---|---:|---:|---:|---:|
| Eclipse en héroe y Fulgor en enemigo | 500 | 77,0 % | 71,8 % | -5,2 |
| Fulgor en héroe y Eclipse en enemigo | 500 | 78,6 % | 79,2 % | +0,6 |

También se repitieron las mismas semillas con el terreno disponible como recurso, desactivando únicamente la aplicación de los estados en una copia temporal del simulador. Así se distingue el efecto del dado del que tiene gastar el terreno en una habilidad.

| Distribución | Sin terrenos | Terrenos sin estados | Terrenos con estados |
|---|---:|---:|---:|
| Bajo un héroe y un enemigo al inicio | 77,8 % | 78,2 % | 75,5 % |
| En las casillas de paso (1,4) y (1,5) | 77,8 % | 79,6 % | 79,7 % |

En las casillas de paso solo 23 partidas produjeron una tirada modificada. La baja exposición impide extrapolar ese resultado a mapas de uso frecuente. Con ambos efectos iniciales a favor del enemigo, los estados redujeron las victorias del 77,2 % al 71,8 % frente al mismo terreno sin estados.

## Diseño de la prueba

- Se ejecutaron 7.000 partidas. Las 2.000 principales cubren seis parejas, tres misiones y tres perfiles de voz. Las 5.000 de diagnóstico comparten 1.000 semillas nuevas entre cinco variantes de Cronista y Ballestera. El grupo sin terrenos se reutiliza para las dos distribuciones.
- En cada par se reinició el generador seudoaleatorio de la partida con la misma semilla. Las decisiones posteriores pueden consumir números distintos. Se alternó quién recibía Fulgor y quién Eclipse y se repartieron ambas posiciones iniciales del grupo. Los terrenos se formaron en la primera ronda, en (0,4) y (6,2) o en (0,5) y (6,6). Se respetaron el consumo y la caducidad normales.
- Las misiones actuales carecen de luz y oscuridad de forma natural. Se usó la preparación opcional del simulador sin modificar las misiones originales. La comparación mide añadir ambos terrenos y sus estados. No compara con los antiguos límites 5 y 16.
- El simulador automatiza la selección de cartas y conserva reglas anteriores para otros terrenos. Faltan pruebas con jugadores, grupos de tres o cuatro y mapas del capítulo que introduzca luz y oscuridad.
- El [registro de partidas](partidas.csv) incluye la semilla, misión, perfil, equipo, coordenadas y resultados de cada ejecución. La muestra de paso comparte su referencia sin terrenos con la de Cronista y Ballestera.
