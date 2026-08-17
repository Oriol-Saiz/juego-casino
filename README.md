# NEON FORTUNE

Juego de casino web con estética Vegas retro-futurista. Tragaperras de 5 rodillos como
corazón del juego, con ruleta europea y blackjack como mesas secundarias.

> **Esto es ficción.** Todos los créditos son virtuales y **no tienen ningún valor**.
> No hay pagos reales, ni compras integradas, ni enlaces a casas de apuestas.
> Si te quedas a cero, el juego te regala créditos: nunca se puede perder el acceso.

## Arrancarlo

```bash
npm install
npm run dev       # abre http://localhost:5173
```

## Otros comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Comprueba los tipos y genera la web en `dist/` |
| `npm run preview` | Sirve lo que hay en `dist/` |
| `npm test` | Ejecuta los tests del motor (Vitest) |
| `npm run rtp` | Simulación de millones de tiradas para medir el RTP real |

## Cómo está organizado

```
src/
  engine/   Lógica pura: RNG, líneas de pago, evaluador de premios. Sin React.
  data/     Contenido: símbolos, tabla de pagos, misiones, logros, temas.
  audio/    Sonido sintetizado en código con Tone.js (sin ficheros de audio).
  state/    Estado del jugador y de la partida + persistencia en localStorage.
  ui/       Componentes React, pantallas y efectos visuales.
  i18n/     Textos en español e inglés.
```

La regla que ordena todo el proyecto: **`engine/` no sabe que existe React**. Recibe
números aleatorios y devuelve resultados, así que el matemático del juego se puede
verificar con tests en lugar de prometerse.

## Honestidad matemática

El RTP (*return to player*, el porcentaje que la máquina devuelve a largo plazo) se
define en un único sitio, `src/engine/config.ts`, se verifica con una simulación en
`npm run rtp` y se muestra en la pantalla de estadísticas del juego. El balance neto de
tu sesión también se muestra siempre, aunque sea negativo.

En un casino real las probabilidades siempre favorecen a la casa: eso es exactamente lo
que significa un RTP por debajo del 100%.
