import type { Board, Evaluation, LineWin, Paytable, Position, ScatterWin, SymbolId } from './types';
import { PAYLINES } from './paylines';
import { PAYLINE_COUNT, REELS, ROWS } from './config';
import { isScatter, isWild } from '@/data/symbols';

/**
 * ---------------------------------------------------------------------------
 *  EVALUADOR DE PREMIOS - el corazon matematico del juego
 * ---------------------------------------------------------------------------
 *  Funcion PURA: mismo tablero + misma apuesta = mismo resultado, siempre.
 *  No toca el DOM, no usa Math.random, no sabe que existe React. Por eso se
 *  puede simular 20 millones de veces en unos segundos y verificar el RTP.
 *
 *  Reglas implementadas:
 *   - Las combinaciones cuentan de IZQUIERDA A DERECHA desde el rodillo 1.
 *   - El WILD sustituye a cualquier simbolo excepto al SCATTER.
 *   - Si una linea empieza con wilds, se paga la opcion mas favorable entre
 *     "wilds como wilds" y "wilds sustituyendo al siguiente simbolo".
 *   - El SCATTER paga en cualquier posicion y sobre la apuesta TOTAL.
 * ---------------------------------------------------------------------------
 */

/** Convierte fichas base de la tabla en creditos reales, aplicando el RTP objetivo. */
export function payoutCredits(baseCoins: number, betPerLine: number, scalar: number): number {
  return Math.round(baseCoins * betPerLine * scalar);
}

/** Fichas base de un premio, o 0 si esa combinacion no paga. */
function basePay(paytable: Paytable, symbol: SymbolId, count: number): number {
  const row = paytable[symbol];
  if (!row) return 0;
  return row[count as 2 | 3 | 4 | 5] ?? 0;
}

/**
 * Cuantos simbolos consecutivos desde el rodillo 1 encajan con `candidate`,
 * contando los wilds como comodin.
 */
function runLength(symbols: SymbolId[], candidate: SymbolId): number {
  let n = 0;
  for (const s of symbols) {
    const matches = s === candidate || (isWild(s) && !isScatter(candidate));
    if (!matches) break;
    n++;
  }
  return n;
}

/** Evalua una sola linea de pago y devuelve el premio, o null si no paga nada. */
function evaluateLine(
  board: Board,
  lineIndex: number,
  betPerLine: number,
  paytable: Paytable,
  scalar: number,
): LineWin | null {
  const line = PAYLINES[lineIndex]!;
  const symbols: SymbolId[] = line.map((row, reel) => board[reel]![row]!);

  // Candidatos posibles: el wild como simbolo propio, y el primer simbolo real
  // de la linea (que es a quien los wilds iniciales podrian estar sustituyendo).
  const candidates: SymbolId[] = [];
  if (isWild(symbols[0]!)) candidates.push('WILD');
  const firstReal = symbols.find((s) => !isWild(s));
  if (firstReal && !isScatter(firstReal)) candidates.push(firstReal);

  let best: LineWin | null = null;

  for (const candidate of candidates) {
    const count = runLength(symbols, candidate);
    if (count < 2) continue;
    const coins = basePay(paytable, candidate, count);
    if (coins <= 0) continue;

    const win = payoutCredits(coins, betPerLine, scalar);
    // Un premio que se redondea a 0 credito no es un premio: no se enseña.
    if (win <= 0) continue;
    if (best && win <= best.win) continue;

    const positions: Position[] = [];
    for (let reel = 0; reel < count; reel++) {
      positions.push({ reel, row: line[reel]! });
    }

    best = {
      line: lineIndex,
      symbol: candidate,
      count,
      positions,
      win,
      withWild: symbols.slice(0, count).some((s) => isWild(s) && s !== candidate),
    };
  }

  return best;
}

/** Busca los scatters por todo el tablero (no dependen de las lineas). */
export function evaluateScatter(
  board: Board,
  totalBet: number,
  scatterPays: Partial<Record<2 | 3 | 4 | 5, number>>,
  scatterSymbol: SymbolId,
  scalar: number,
): ScatterWin | null {
  const positions: Position[] = [];
  for (let reel = 0; reel < REELS; reel++) {
    for (let row = 0; row < ROWS; row++) {
      if (board[reel]![row] === scatterSymbol) positions.push({ reel, row });
    }
  }
  if (positions.length < 2) return null;

  const coins = scatterPays[positions.length as 2 | 3 | 4 | 5] ?? 0;
  // El scatter multiplica la apuesta total, no la apuesta por linea.
  const win = coins > 0 ? Math.round(coins * totalBet * scalar) : 0;
  if (win <= 0 && positions.length < 3) return null;

  return { count: positions.length, positions, win };
}

export interface EvaluateArgs {
  board: Board;
  totalBet: number;
  paytable: Paytable;
  scatterPays: Partial<Record<2 | 3 | 4 | 5, number>>;
  scatterSymbol?: SymbolId;
  /** Factor de calibracion del RTP de esta maquina (ver config.scalarFor). */
  scalar: number;
}

/** Evalua el tablero completo: las 20 lineas + los scatters. */
export function evaluate({
  board,
  totalBet,
  paytable,
  scatterPays,
  scatterSymbol = 'SCATTER',
  scalar,
}: EvaluateArgs): Evaluation {
  const betPerLine = totalBet / PAYLINE_COUNT;
  const lineWins: LineWin[] = [];

  for (let i = 0; i < PAYLINES.length; i++) {
    const win = evaluateLine(board, i, betPerLine, paytable, scalar);
    if (win) lineWins.push(win);
  }

  // Se presentan de mayor a menor: el jugador ve primero lo que le importa.
  lineWins.sort((a, b) => b.win - a.win || a.line - b.line);

  const scatter = evaluateScatter(board, totalBet, scatterPays, scatterSymbol, scalar);
  const total = lineWins.reduce((sum, w) => sum + w.win, 0) + (scatter?.win ?? 0);

  return { lineWins, scatter, total };
}
