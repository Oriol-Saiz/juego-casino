# NEON FORTUNE

Juego de casino web con estética Vegas retro-futurista. Una tragaperras de 5 rodillos como
corazón del juego, más ruleta europea y blackjack como mesas secundarias.

> **Esto es ficción.** Todos los créditos son virtuales y **no tienen ningún valor**.
> No hay pagos reales, ni compras integradas, ni enlaces a casas de apuestas.
> Si te quedas a cero, el juego te regala créditos: nunca se puede perder el acceso.

## Arrancarlo

```bash
npm install
npm run dev       # abre http://localhost:5173
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Comprueba los tipos y genera la web en `dist/` |
| `npm run preview` | Sirve lo que hay en `dist/` |
| `npm test` | Los 267 tests del motor |
| `npm run rtp` | Simulación de millones de tiradas para medir el RTP real |
| `npm run shot` | Capturas del juego con Playwright (con `npm run dev` en marcha) |

Para medir el RTP con más precisión: `SIM_SPINS=6000000 npm run rtp`.

## Qué hay dentro

**Tragaperras NEON FORTUNE** — 5 rodillos × 3 filas, 20 líneas de pago, wild expansivo,
scatter, apuesta ajustable con max bet, modo turbo y autoplay con parada automática.

**Tiradas gratis** — 3 scatters dan 10 giros con multiplicador creciente (x2 → x6) y tandas
extra si vuelven a salir scatters.

**Bonus de cofres** — 9 cofres, 3 premios repartidos en 3 cofres cada uno. Se abren hasta
encontrar 3 iguales. Salta con el símbolo de bonus en la fila central de los rodillos 1, 3 y 5.

**Jackpot progresivo** — crece con cada tirada de la sesión y puede saltar en cualquier
momento, con más probabilidad cuanto mayor sea la apuesta.

**TUMBA DORADA** — segunda máquina con temática egipcia y wilds pegajosos.

**Ruleta europea** y **blackjack** como mesas secundarias.

**RULETA RUSA** — un tambor de neón de 6 cámaras: apuestas, y cada cámara vacía sube el
multiplicador. Puedes retirarte cuando quieras o seguir tentando a la suerte. Lo único que
se funde son fichas.

**EL COHETE** — un multiplicador que arranca en x1.00, crece exponencialmente y explota
cuando le da la gana. Un solo botón: RETIRAR. Con retirada automática si prefieres fijarla
y mirar.

**MINAS DE NEÓN** — rejilla de 5×5 donde tú eliges cuántas bombas hay. Destapas gemas, el
multiplicador sube, y al retirarte se revela el tablero entero para que veas de qué te
libraste.

**FIEBRE DE NEÓN** — 60 segundos girando la tragaperras a toda velocidad. El combo sube con
cada premio (x1 → x8) y **cada premio te suma 0,4 segundos al reloj**: ganar alarga la
partida.

**DUELO DE MÁQUINAS** — al mejor de 5 contra un rival de la casa que gira exactamente la
misma máquina que tú, sin ninguna ventaja escondida.

**LA RUTA DE NEÓN** — un tablero de 40 casillas. Los dados no se compran: se ganan jugando
a cualquier otra cosa del casino. Cuatro llaves abren la bóveda.

**BÓVEDA DIARIA** — un giro gratis al día que crece con los días seguidos. Si faltas un día
la racha **se pausa, no se borra**.

**Todo se compra con fichas** — nada se desbloquea "esperando a subir de nivel". Las mesas,
la segunda máquina y los temas de color tienen un precio a la vista y decides tú en qué te
gastas lo que ganas. Subir de nivel da fichas, que es justo lo que hace falta.

**Códigos secretos** — en el salón hay una caja para canjear códigos que regalan fichas o
abren cosas, para poder probar el juego sin echarle tres horas. `TESTER` se puede canjear
tantas veces como quieras.

**Progresión** — nivel con XP por tirada, 3 misiones diarias, 27 logros con trofeo
deslizante, 7 temas de color y panel de estadísticas.

## Cómo está organizado

```
src/
  engine/   Lógica pura: RNG, líneas de pago, evaluador, ruleta, blackjack. Sin React.
  data/     Contenido: símbolos, tabla de pagos, misiones, logros, temas, máquinas.
  audio/    Sonido sintetizado en código con Tone.js (cero ficheros de audio).
  state/    Estado del jugador, controlador de partida y motor de progresión.
  ui/       Componentes React, pantallas y efectos visuales.
  i18n/     Textos en español e inglés.
```

La regla que ordena todo el proyecto: **`engine/` no sabe que existe React**. Recibe números
aleatorios y devuelve resultados, así que el matemático del juego se puede verificar con
tests en lugar de prometerse. El Rng se pasa siempre como parámetro: con la misma semilla,
la misma tirada.

## Honestidad matemática

El RTP (*return to player*: el porcentaje que la máquina devuelve a largo plazo) se define en
un único sitio, `RTP_TARGET` en `src/engine/config.ts` (ahora mismo el **97%**), y se aplica
a cada máquina con un factor de calibración medido por simulación.

- **Está medido, no prometido.** `npm run rtp` juega millones de tiradas contra el mismo
  motor que usa el jugador y comprueba que el retorno coincide con lo que anuncia la pantalla.
- **El bonus entra en la cuenta.** El bonus de cofres y las tiradas gratis se simulan y
  llevan el mismo factor de calibración que los demás pagos, así que no se cuelan por fuera.
- **El jackpot está fuera del RTP a propósito**, y la pantalla de estadísticas lo dice.
- **El balance neto de la sesión se ve siempre**, en grande y en rojo si es negativo.
- **La ruleta europea devuelve el 97,3% en TODAS sus apuestas**, y un test lo demuestra
  para cada tipo. Ese 2,7% que falta es el cero, la única casilla verde de las 37.
- **La ruleta rusa, el cohete y las minas devuelven el 97% con cualquier estrategia.** En los
  tres, el multiplicador es el inverso exacto de la probabilidad menos la ventaja de la casa,
  así que retirarse pronto o apurar hasta el final da lo mismo a largo plazo: cambia el
  riesgo, no la ventaja. Hay tests que lo comprueban paso a paso y con simulaciones de
  cientos de miles de rondas.
- **En el duelo la ventaja no está en el sorteo, está en el premio.** El rival juega con el
  mismo motor y gana el 50% de las veces (un test simula 4.000 duelos); lo que hace la casa
  es pagar 1,94 veces lo apostado en vez de 2. Es la forma más transparente de cobrar
  comisión que existe.
- **La Fiebre no se salta la caja.** Los premios multiplicados por el combo se dividen por el
  combo medio que produce la propia mecánica, así que devuelve lo mismo que el resto. Un test
  recalcula ese número y falla si alguien cambia el equilibrio y se olvida.
- **Las cifras de la pantalla de estadísticas están medidas**, no escritas a ojo: viven en
  `MEASURED` (config.ts) y un test vuelve a simular para comprobar que siguen siendo ciertas.

En un casino real las probabilidades siempre favorecen a la casa: eso es exactamente lo que
significa un RTP por debajo del 100%.

## Herramientas de desarrollo

Añade `?dev=1` a la URL para que aparezca un panel que lanza a mano las celebraciones
(Nice / Big / Mega / Epic), el bonus de cofres y las pantallas de tiradas gratis, en vez de
esperar a que la suerte los saque. Vite lo elimina del build de producción.
