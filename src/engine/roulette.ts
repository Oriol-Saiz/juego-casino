import type { Rng } from './rng';
import { randInt } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  RULETA EUROPEA
 * ---------------------------------------------------------------------------
 *  37 casillas: del 0 al 36. UNA sola casilla verde, el cero, y ahi esta toda
 *  la ventaja de la casa.
 *
 *  La cuenta es facil de comprobar: una apuesta a rojo cobra 1:1 y gana 18 de
 *  37 veces, asi que el retorno es 2 x 18/37 = 97,3%. El 2,7% que falta es el
 *  cero. Esa cuenta la verifica un test para cada tipo de apuesta, y es la
 *  razon de que la ruleta europea sea mejor para el jugador que la americana
 *  (que tiene dos ceros y se queda con el 5,26%).
 * ---------------------------------------------------------------------------
 */

export const ROULETTE_POCKETS = 37;

/** Orden real de los numeros en la rueda europea, para animar el giro bien. */
export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export type PocketColor = 'red' | 'black' | 'green';

export function colorOf(n: number): PocketColor {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

export type RouletteBetType =
  | 'straight'
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'column1'
  | 'column2'
  | 'column3';

export interface RouletteBet {
  type: RouletteBetType;
  /** Solo para 'straight': el numero elegido. */
  number?: number;
  amount: number;
}

/** Cuanto paga cada apuesta, en formato "X a 1". */
export const PAYOUT_ODDS: Record<RouletteBetType, number> = {
  straight: 35,
  red: 1,
  black: 1,
  even: 1,
  odd: 1,
  low: 1,
  high: 1,
  dozen1: 2,
  dozen2: 2,
  dozen3: 2,
  column1: 2,
  column2: 2,
  column3: 2,
};

/** Cuantas casillas hacen ganar a cada tipo de apuesta. */
export const WINNING_POCKETS: Record<RouletteBetType, number> = {
  straight: 1,
  red: 18,
  black: 18,
  even: 18,
  odd: 18,
  low: 18,
  high: 18,
  dozen1: 12,
  dozen2: 12,
  dozen3: 12,
  column1: 12,
  column2: 12,
  column3: 12,
};

/** ¿Gana esta apuesta con el numero que ha salido? */
export function betWins(bet: RouletteBet, result: number): boolean {
  // El cero no es ni rojo ni negro, ni par ni impar, ni docena ni columna.
  if (result === 0) return bet.type === 'straight' && bet.number === 0;

  switch (bet.type) {
    case 'straight':
      return bet.number === result;
    case 'red':
      return colorOf(result) === 'red';
    case 'black':
      return colorOf(result) === 'black';
    case 'even':
      return result % 2 === 0;
    case 'odd':
      return result % 2 === 1;
    case 'low':
      return result >= 1 && result <= 18;
    case 'high':
      return result >= 19 && result <= 36;
    case 'dozen1':
      return result >= 1 && result <= 12;
    case 'dozen2':
      return result >= 13 && result <= 24;
    case 'dozen3':
      return result >= 25 && result <= 36;
    // Las columnas van de 3 en 3: la 1 son 1,4,7... y asi.
    case 'column1':
      return result % 3 === 1;
    case 'column2':
      return result % 3 === 2;
    case 'column3':
      return result % 3 === 0;
    default:
      return false;
  }
}

export interface RouletteResult {
  number: number;
  color: PocketColor;
  /** Total devuelto al jugador: apuesta + ganancia en las que aciertan. */
  returned: number;
  /** Total apostado en la jugada. */
  wagered: number;
  /** Apuestas ganadoras con lo que paga cada una. */
  wins: { bet: RouletteBet; payout: number }[];
  /** Posicion del numero en la rueda, para animar la bola. */
  wheelIndex: number;
}

/** Gira la ruleta y resuelve todas las apuestas de la mesa. */
export function spinRoulette(bets: RouletteBet[], rng: Rng): RouletteResult {
  const number = randInt(rng, ROULETTE_POCKETS);
  return resolveRoulette(bets, number);
}

/** Resuelve las apuestas contra un numero ya conocido (util para tests). */
export function resolveRoulette(bets: RouletteBet[], number: number): RouletteResult {
  const wins: { bet: RouletteBet; payout: number }[] = [];
  let returned = 0;
  let wagered = 0;

  for (const bet of bets) {
    wagered += bet.amount;
    if (!betWins(bet, number)) continue;
    // Se devuelve la apuesta MAS la ganancia: 1:1 significa recuperar el doble.
    const payout = bet.amount * (PAYOUT_ODDS[bet.type] + 1);
    returned += payout;
    wins.push({ bet, payout });
  }

  return {
    number,
    color: colorOf(number),
    returned,
    wagered,
    wins,
    wheelIndex: WHEEL_ORDER.indexOf(number as (typeof WHEEL_ORDER)[number]),
  };
}

/**
 * Retorno esperado de un tipo de apuesta. Sale igual para todas: 97,3%.
 * Que todas las apuestas de la ruleta europea tengan exactamente la misma
 * ventaja de casa es un hecho bonito y el juego lo ensena en pantalla.
 */
export const expectedReturn = (type: RouletteBetType): number =>
  ((PAYOUT_ODDS[type] + 1) * WINNING_POCKETS[type]) / ROULETTE_POCKETS;

export const ROULETTE_HOUSE_EDGE = 1 - expectedReturn('red');
