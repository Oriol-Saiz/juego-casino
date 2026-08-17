import type { Payline } from './types';
import { PAYLINE_COUNT } from './config';

/**
 * Las 20 lineas de pago. Cada linea dice, para cada uno de los 5 rodillos, en
 * que fila (0 = arriba, 1 = centro, 2 = abajo) se mira el simbolo.
 *
 * Estan ordenadas como en las maquinas clasicas: primero la central, luego las
 * horizontales, luego las zigzag, y al final las mas exoticas.
 */
export const PAYLINES: readonly Payline[] = [
  [1, 1, 1, 1, 1], // 1  - central
  [0, 0, 0, 0, 0], // 2  - superior
  [2, 2, 2, 2, 2], // 3  - inferior
  [0, 1, 2, 1, 0], // 4  - V
  [2, 1, 0, 1, 2], // 5  - V invertida
  [0, 0, 1, 2, 2], // 6  - escalera bajando
  [2, 2, 1, 0, 0], // 7  - escalera subiendo
  [1, 0, 0, 0, 1], // 8  - U invertida alta
  [1, 2, 2, 2, 1], // 9  - U baja
  [1, 0, 1, 2, 1], // 10 - zigzag descendente
  [1, 2, 1, 0, 1], // 11 - zigzag ascendente
  [0, 1, 1, 1, 0], // 12 - meseta central alta
  [2, 1, 1, 1, 2], // 13 - meseta central baja
  [0, 1, 0, 1, 0], // 14 - sierra superior
  [2, 1, 2, 1, 2], // 15 - sierra inferior
  [1, 1, 0, 1, 1], // 16 - pico
  [1, 1, 2, 1, 1], // 17 - valle
  [0, 0, 2, 0, 0], // 18 - salto abajo
  [2, 2, 0, 2, 2], // 19 - salto arriba
  [0, 2, 0, 2, 0], // 20 - sierra amplia
] as const;

if (PAYLINES.length !== PAYLINE_COUNT) {
  throw new Error(`PAYLINES tiene ${PAYLINES.length} lineas pero PAYLINE_COUNT es ${PAYLINE_COUNT}`);
}
