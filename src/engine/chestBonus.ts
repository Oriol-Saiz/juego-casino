import type { Board, MachineMath, SymbolId } from './types';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { ROWS } from './config';

/**
 * ---------------------------------------------------------------------------
 *  BONUS DE SELECCION DE COFRES
 * ---------------------------------------------------------------------------
 *  9 cofres, 3 premios distintos repartidos en 3 cofres cada uno. El jugador
 *  abre cofres hasta encontrar 3 iguales y se lleva ese premio.
 *
 *  Dato importante para ser honestos: la eleccion del jugador NO cambia el valor
 *  esperado. Los cofres estan colocados al azar antes de la primera apertura,
 *  asi que cualquier orden de apertura es igual de bueno y los tres premios
 *  tienen exactamente la misma probabilidad de completarse primero (por
 *  simetria). El valor esperado del bonus es la media de los tres premios, y ese
 *  numero entra en la simulacion de RTP como cualquier otro pago.
 *
 *  Que haya 3 de cada garantiza que el bonus SIEMPRE termina: con 9 cofres y 3
 *  grupos de 3, a la septima apertura es imposible no tener ya un trio.
 * ---------------------------------------------------------------------------
 */

/** Premios posibles, en multiplos de la apuesta, con su peso relativo. */
export const CHEST_PRIZE_POOL: { value: number; weight: number }[] = [
  { value: 4, weight: 30 },
  { value: 6, weight: 25 },
  { value: 8, weight: 20 },
  { value: 12, weight: 13 },
  { value: 20, weight: 8 },
  { value: 40, weight: 4 },
];

export const CHEST_COUNT = 9;
export const CHESTS_PER_PRIZE = 3;

export interface ChestBoard {
  /** Premio escondido en cada cofre, en multiplos de la apuesta. */
  chests: number[];
  /** Los tres premios en juego, de menor a mayor. */
  prizes: number[];
}

/** Elige un valor del bote respetando los pesos. */
function weightedPick(rng: Rng, pool: { value: number; weight: number }[]): number {
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let roll = rng() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll <= 0) return p.value;
  }
  return pool[pool.length - 1]!.value;
}

/** Reparte los 9 cofres: 3 premios distintos, 3 cofres de cada uno. */
export function dealChests(rng: Rng): ChestBoard {
  const prizes: number[] = [];
  const remaining = [...CHEST_PRIZE_POOL];

  while (prizes.length < 3 && remaining.length > 0) {
    const value = weightedPick(rng, remaining);
    prizes.push(value);
    // Sin repetir: tres premios iguales no darian ninguna emocion.
    const index = remaining.findIndex((p) => p.value === value);
    if (index >= 0) remaining.splice(index, 1);
  }

  const chests = shuffle(
    rng,
    prizes.flatMap((value) => new Array<number>(CHESTS_PER_PRIZE).fill(value)),
  );

  return { chests, prizes: [...prizes].sort((a, b) => a - b) };
}

/**
 * Estado de una partida de cofres. `revealed` guarda los indices ya abiertos en
 * el orden en que se abrieron.
 */
export interface ChestGame {
  board: ChestBoard;
  revealed: number[];
  /** Premio ganado en multiplos de la apuesta, o null si sigue en juego. */
  won: number | null;
}

export const startChestGame = (rng: Rng): ChestGame => ({
  board: dealChests(rng),
  revealed: [],
  won: null,
});

/** Abre un cofre y comprueba si ya hay tres iguales. */
export function openChest(game: ChestGame, index: number): ChestGame {
  if (game.won !== null) return game;
  if (game.revealed.includes(index)) return game;
  if (index < 0 || index >= game.board.chests.length) return game;

  const revealed = [...game.revealed, index];
  const counts = new Map<number, number>();
  for (const i of revealed) {
    const value = game.board.chests[i]!;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  let won: number | null = null;
  for (const [value, n] of counts) {
    if (n >= CHESTS_PER_PRIZE) won = value;
  }

  return { ...game, revealed, won };
}

/**
 * Convierte un premio del bonus (en multiplos de apuesta) a creditos.
 * Lleva el MISMO factor de calibracion que el resto de los pagos: si no, el
 * bonus quedaria fuera del RTP y el numero que ensena el juego seria falso.
 */
export const chestPrizeCredits = (prizeX: number, bet: number, scalar: number): number =>
  Math.round(prizeX * bet * scalar);

/**
 * Valor esperado del bonus en multiplos de la apuesta. Como los tres premios se
 * completan con la misma probabilidad, es la media de los tres.
 */
export const chestExpectedValue = (board: ChestBoard): number =>
  board.prizes.reduce((sum, p) => sum + p, 0) / board.prizes.length;

/**
 * Resuelve el bonus completo de golpe, sin interaccion. Lo usa el simulador de
 * RTP: juega el bonus como lo jugaria una persona (abriendo al azar) para que el
 * retorno medido incluya de verdad lo que paga esta funcion.
 */
export function autoPlayChests(rng: Rng): number {
  let game = startChestGame(rng);
  const order = shuffle(
    rng,
    Array.from({ length: CHEST_COUNT }, (_, i) => i),
  );
  for (const index of order) {
    game = openChest(game, index);
    if (game.won !== null) return game.won;
  }
  // Imposible por construccion, pero nunca se devuelve un premio nulo.
  return game.board.prizes[0]!;
}

/**
 * ---------------------------------------------------------------------------
 *  ACTIVACION
 * ---------------------------------------------------------------------------
 *  El bonus salta cuando el simbolo de bonus aparece en la FILA CENTRAL de los
 *  rodillos 1, 3 y 5. Es una regla clasica, facil de explicar al jugador y con
 *  una frecuencia comoda (alrededor de una vez cada 200 tiradas).
 */
export const BONUS_REELS = [0, 2, 4];

export function triggersChestBonus(board: Board, bonusSymbol: SymbolId): boolean {
  const centerRow = Math.floor(ROWS / 2);
  return BONUS_REELS.every((reel) => board[reel]?.[centerRow] === bonusSymbol);
}

export const bonusSymbolOf = (math: MachineMath): SymbolId => math.bonusSymbol;
