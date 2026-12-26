# BRUNO PROVIPS

Juego incremental de acción en 2D para navegador. Entrena a Bruno, rompe 24 muros en ocho mundos y mejora tus mancuernas y puños. El protagonista usa el modelo GLB personalizado en Three.js y el escenario funciona con Phaser 3.

![BRUNO PROVIPS en escritorio](docs/juego.png)

[Ver la versión vertical](docs/movil.png) · [Ver el combate en El infinito](docs/impacto.png)

## Iniciar la partida

Abre una terminal en la carpeta del proyecto. Se ha probado con Node.js 22.16 y npm 10.

```sh
npm install
npm run dev
```

Abre la dirección que muestra Vite, normalmente [localhost en el puerto 5173](http://localhost:5173/). Para probar desde un móvil en la misma red de confianza, ejecuta `npm run dev -- --host` y abre la dirección de red que imprime Vite. En PowerShell también puedes usar `npm.cmd run dev -- --host`.

## Jugar

| Acción | Teclado | Ratón o pantalla táctil |
| --- | --- | --- |
| Entrenar | A o flecha izquierda | Botón azul o estante de pesas |
| Golpear | D o flecha derecha | Botón naranja o muro |
| Comprar | T | Tienda o indicador de kg |
| Beber una poción | 1, 2, 3 | Frasco rojo, verde o violeta |
| Pausar y ver la ayuda | Esc o P | Engranaje |
| Cerrar un menú | Esc | Cruz o botón inferior |
| Activar o silenciar los efectos | M | Altavoz |

**Prueba a hacer cuatro repeticiones y a golpear el cartón.** Los dos primeros muros dan 80 monedas. Puedes gastar 45 para subir a 15 kg y 35 en los guantes que pide el ladrillo.

Mantén pulsado para repetir una acción. Para conseguir un perfecto, pulsa cuando la marca blanca esté en el tramo verde. Las repeticiones automáticas son normales. Cada repetición perfecta duplica la ganancia de fuerza y experiencia. Cada golpe perfecto inflige un 50 % más de daño y puede ser también crítico. Los críticos duplican el daño.

La barra bajo la fuerza indica la experiencia. Cada 12 puntos subes un nivel y recibes fuerza adicional equivalente a tres repeticiones normales. Las pesas de 5, 15 y 30 kg dan 2, 5 y 12 puntos de fuerza por repetición, respectivamente.

| Poción | Efecto | Duración | Precio |
| --- | --- | ---: | ---: |
| Coloso | El personaje crece y su fuerza de ataque se duplica | 15 s | 65 |
| Turbo | Reduce a la mitad la recuperación entre golpes | 12 s | 50 |
| Crítica | Sube la probabilidad de crítico del 8 % al 65 % | 15 s | 45 |

Empiezas con un frasco de cada tipo. Se pueden combinar efectos distintos. Un segundo toque en una poción activa conserva el frasco. Si está agotada, el toque abre la tienda.

Cada mundo tiene tres muros. Los muros exigen fuerza base y un nivel de puños. El entrenamiento da monedas adicionales si te faltan para comprar el equipo que exige el muro. Los precios de pociones de la tabla corresponden al primer mundo. La tienda permite recorrer 15 niveles de mancuernas y 15 de puños con vistas previas. Algunas mejoras se desbloquean al romper muros. Tras la victoria puedes continuar con los mismos materiales y más resistencia, conservando el progreso. El menú de pausa muestra el total de muros destruidos y permite reiniciar la partida con confirmación.

## Guardado

La clave `wallbreaker.v1` de `localStorage` guarda la fuerza, experiencia, monedas, equipo, muros destruidos, resistencia pendiente, inventario, tiempo de efecto y preferencias. Se escribe tras cada acción, periódicamente durante los efectos y al ocultar o abandonar la página.

La tienda, la pausa y las pestañas ocultas congelan las duraciones. La partida está vinculada al perfil del navegador y al origen web. Cambiar entre localhost y una IP, cambiar de puerto o usar otro dispositivo abre otro guardado. Si el almacenamiento está bloqueado, se puede jugar durante la sesión y aparece un aviso.

## Compilar y comprobar

```sh
npm run build
npm run preview
```

Publica el contenido de `dist/` en un sitio estático, en la raíz o en una subcarpeta. Configura `index.html` como página de entrada y sirve por HTTPS. La carpeta incluye los recursos del juego y las licencias de Phaser, Three.js y Jersey 10. Los ZIP fuente quedan en el proyecto.

El guardado y la selección se conservan en el navegador para el mismo origen. Los récords corresponden a la partida actual y se reinician al confirmar una partida nueva. La pantalla completa y la vibración dependen del navegador y del dispositivo.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Las pruebas de lógica simulan una vuelta desde cero, comprueban las ventanas de precisión, las compras, los temporizadores y la validación del guardado. Playwright arranca Vite en el puerto 4179 y usa perfiles aislados. Prueba teclado, ratón, pantalla táctil emulada, rotación, recargas, almacenamiento bloqueado y transiciones. El ensayo de victoria en navegador parte de fuerza elevada para recorrer los 24 materiales rápidamente.

## Modificar el juego

- [Balance](src/game/balance.ts) reúne tiempos, multiplicadores, resistencia, premios y precios.
- [Modelo](src/game/progress.ts) calcula acciones y progresión sin depender de Phaser. [Guardado](src/game/save.ts) valida y persiste el estado.
- [Escena](src/view/arena.ts) coordina animación, impacto y cambio de muro. [Efectos](src/view/effects.ts) y [sonido](src/view/sound.ts) generan partículas, grietas y efectos de audio.
- [Controles](src/view/controls.ts), [interfaz](src/view/hud.ts) y [disposición](src/view/layout.ts) separan la entrada, los menús y la geometría adaptable.
- [Recursos y prompts](docs/arte.md) documenta las imágenes y el modelo personalizado.

El juego utiliza la fuente Jersey 10 incluida localmente mediante Fontsource. Los efectos de audio se sintetizan con Web Audio tras la primera interacción.
