import type { Rng } from './rng';
import { shuffle } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  MINAS DE NEON
 * ---------------------------------------------------------------------------
 *  Una rejilla de 5x5. Tu decides cuantas bombas se esconden (de 1 a 15) y vas
 *  destapando casillas. Cada gema sube el multiplicador; una bomba y se acabo.
 *  Te retiras cuando quieras.
 *
 *  LA MATEMATICA
 *
 *  Con `b` bombas en 25 casillas, la probabilidad de destapar `k` gemas
 *  seguidas es la de ir eligiendo siempre casilla limpia:
 *
 *      P(k) = (25-b)/25 · (24-b)/24 · ... · (25-b-k+1)/(25-k+1)
 *
 *  El multiplicador justo seria 1/P(k). Se le resta la ventaja de la casa y ya:
 *
 *      multiplicador(k) = (1 - ventaja) / P(k)
 *
 *  Igual que en el cohete y en la ruleta rusa: da lo mismo si te plantas a la
 *  segunda gema o si vas a por las diez, el retorno a largo plazo es el mismo.
 *  Poner mas bombas no empeora tu retorno, solo hace la partida mas corta y mas
 *  bestia.
 *
 *  Detalle importante: las casillas NO dependen del orden en que las abras. El
 *  tablero se sortea entero al empezar y ya no cambia, asi que el juego no
 *  puede "castigarte" por elegir bien.
 * ---------------------------------------------------------------------------
 */

export const MINES_SIZE = 5;
export const MINES_TILES = MINES_SIZE * MINES_SIZE;
export const MINES_HOUSE_EDGE = 0.03;
export const MINES_RTP = 1 - MINES_HOUSE_EDGE;

/** Cuantas bombas se pueden poner. */
export const MIN_BOMBS = 1;
export const MAX_BOMBS = 15;

/** Opciones rapidas que se ofrecen en pantalla. */
export const BOMB_PRESETS = [1, 3, 5, 10, 15] as const;

/** Gemas que quedan por destapar con `bombs` bombas. */
export const safeTiles = (bombs: number): number => MINES_TILES - bombs;

/** Probabilidad de destapar `k` gemas seguidas sin tocar bomba. */
export function survivalProbability(bombs: number, k: number): number {
  if (k <= 0) return 1;
  if (k > safeTiles(bombs)) return 0;
  let p = 1;
  for (let i = 0; i < k; i++) {
    p *= (MINES_TILES - bombs - i) / (MINES_TILES - i);
  }
  return p;
}

/** Multiplicador que se cobra tras destapar `k` gemas. */
export function multiplierAfter(bombs: number, k: number): number {
  if (k <= 0) return 1;
  const p = survivalProbability(bombs, k);
  if (p <= 0) return 0;
  return Math.round(((1 - MINES_HOUSE_EDGE) / p) * 100) / 100;
}

/** Probabilidad de que la SIGUIENTE casilla sea bomba. */
export function nextTileRisk(bombs: number, revealed: number): number {
  const left = MINES_TILES - revealed;
  if (left <= 0) return 0;
  return bombs / left;
}

export type MinesPhase = 'playing' | 'busted' | 'cashed';

export interface MinesRound {
  stake: number;
  bombs: number;
  /** Indices de las casillas con bomba. Se sortean al empezar y no cambian. */
  bombAt: number[];
  /** Indices ya destapados por el jugador, en orden. */
  revealed: number[];
  phase: MinesPhase;
  multiplier: number;
  payout: number;
  /** La bomba que te ha reventado, para pintarla distinta. */
  hitBomb: number | null;
}

export function startRound(stake: number, bombs: number, rng: Rng): MinesRound {
  const clamped = Math.min(MAX_BOMBS, Math.max(MIN_BOMBS, Math.round(bombs)));
  const positions = shuffle(
    rng,
    Array.from({ length: MINES_TILES }, (_, i) => i),
  );

  return {
    stake,
    bombs: clamped,
    bombAt: positions.slice(0, clamped),
    revealed: [],
    phase: 'playing',
    multiplier: 1,
    payout: 0,
    hitBomb: null,
  };
}

/** Destapa una casilla. Si ya estaba destapada no pasa nada. */
export function reveal(round: MinesRound, tile: number): MinesRound {
  if (round.phase !== 'playing') return round;
  if (tile < 0 || tile >= MINES_TILES) return round;
  if (round.revealed.includes(tile)) return round;

  if (round.bombAt.includes(tile)) {
    return { ...round, phase: 'busted', multiplier: 0, payout: 0, hitBomb: tile };
  }

  const revealed = [...round.revealed, tile];
  const multiplier = multiplierAfter(round.bombs, revealed.length);
  const next: MinesRound = { ...round, revealed, multiplier };

  // No quedan gemas: se cobra solo, no tiene sentido pedir un clic mas.
  if (revealed.length >= safeTiles(round.bombs)) return cashOut(next);
  return next;
}

export function cashOut(round: MinesRound): MinesRound {
  if (round.phase !== 'playing') return round;
  return {
    ...round,
    phase: 'cashed',
    payout: Math.round(round.stake * round.multiplier),
  };
}

/** Retorno esperado de "destapar k gemas y retirarse". */
export function expectedReturn(bombs: number, k: number): number {
  if (k <= 0) return 1;
  return survivalProbability(bombs, k) * multiplierAfter(bombs, k);
}
