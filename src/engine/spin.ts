import type { Board, MachineMath, SpinOptions, SpinResult, StickyWild, SymbolId } from './types';
import type { Rng } from './rng';
import { randInt } from './rng';
import { REELS, ROWS, STICKY_WILD_LIFE, scalarFor } from './config';
import { evaluate } from './evaluate';
import { scatterPaysFor } from '@/data/paytable';
import { triggersChestBonus } from './chestBonus';

/**
 * ---------------------------------------------------------------------------
 *  UNA TIRADA COMPLETA
 * ---------------------------------------------------------------------------
 *  Pasos, en este orden:
 *   1. Elegir una posicion de parada aleatoria en cada tira de rodillo.
 *   2. Leer la ventana de 3 simbolos de cada rodillo -> tablero visible.
 *   3. Pegar los wilds heredados (maquina egipcia en tiradas gratis).
 *   4. Decidir que wilds se expanden a todo su rodillo.
 *   5. Evaluar el tablero final y aplicar el multiplicador.
 *
 *  La funcion recibe el Rng como parametro: con la misma semilla, la misma
 *  tirada. Nada de aleatoriedad escondida.
 * ---------------------------------------------------------------------------
 */

/** Lee los 3 simbolos visibles de un rodillo a partir de su posicion de parada. */
export function windowAt(strip: SymbolId[], stop: number): SymbolId[] {
  const out: SymbolId[] = [];
  for (let row = 0; row < ROWS; row++) {
    out.push(strip[(stop + row) % strip.length]!);
  }
  return out;
}

/** Construye el tablero visible completo desde las posiciones de parada. */
export function boardFromStops(strips: SymbolId[][], stops: number[]): Board {
  return strips.map((strip, reel) => windowAt(strip, stops[reel]!));
}

/** El simbolo que activa las tiradas gratis en cada maquina. */
export const scatterSymbolOf = (math: MachineMath): SymbolId =>
  math.id === 'egypt' ? 'BOOK' : 'SCATTER';

export function spin(math: MachineMath, options: SpinOptions, rng: Rng): SpinResult {
  const { bet, multiplier = 1, free = false, sticky = [] } = options;
  const scalar = scalarFor(math.measuredRtp);

  // 1 + 2. Paradas y tablero visible.
  const stops = math.strips.map((strip) => randInt(rng, strip.length));
  const board = boardFromStops(math.strips, stops);

  // 3. Wilds pegajosos heredados: siguen ocupando su casilla.
  const inherited = sticky.filter((s) => s.life > 0);
  const withSticky: Board = board.map((reel) => reel.slice());
  for (const w of inherited) {
    if (withSticky[w.reel]?.[w.row] !== undefined) withSticky[w.reel]![w.row] = 'WILD';
  }

  // 4. Expansion de wilds: un wild puede crecer hasta ocupar su rodillo entero.
  const expandChance = free ? math.expandingWildChanceFree : math.expandingWildChance;
  const expandedReels: number[] = [];
  const finalBoard: Board = withSticky.map((reel) => reel.slice());

  for (let r = 0; r < REELS; r++) {
    const reel = withSticky[r]!;
    const hasWild = reel.some((s) => s === 'WILD');
    const allWild = reel.every((s) => s === 'WILD');
    if (hasWild && !allWild && rng() < expandChance) {
      finalBoard[r] = new Array<SymbolId>(ROWS).fill('WILD');
      expandedReels.push(r);
    }
  }

  // 5. Evaluacion.
  const scatterSymbol = scatterSymbolOf(math);
  const evaluation = evaluate({
    board: finalBoard,
    totalBet: bet,
    paytable: math.paytable,
    scatterPays: scatterPaysFor(math.id),
    scatterSymbol,
    scalar,
  });

  // Los scatters se cuentan en el tablero SIN expandir: un wild expansivo no
  // debe tapar un scatter que ya habia caido.
  let scatterCount = 0;
  for (let r = 0; r < REELS; r++) {
    for (let c = 0; c < ROWS; c++) {
      if (board[r]![c] === scatterSymbol) scatterCount++;
    }
  }

  const totalWin = Math.round(evaluation.total * multiplier);

  return {
    stops,
    board,
    finalBoard,
    expandedReels,
    stickyWilds: nextStickyWilds(math, free, board, inherited),
    inheritedSticky: inherited,
    evaluation,
    totalWin,
    multiplier,
    scatterCount,
    triggeredFreeSpins: scatterCount >= math.scatterTrigger,
    // El bonus se mira en el tablero natural: un wild expandido no debe crear
    // ni destruir una activacion de bonus.
    triggeredChestBonus: triggersChestBonus(board, math.bonusSymbol),
    anticipationFrom: anticipationReel(board, scatterSymbol, math.scatterTrigger),
    bet,
  };
}

/**
 * Calcula los wilds que quedan pegados para la siguiente tirada.
 *
 * Dos reglas importantes, ambas descubiertas midiendo el RTP:
 *  - Solo se pegan los wilds que han caido de forma NATURAL. Si se pegaran los
 *    de un rodillo expandido, cada expansion clavaria 3 wilds de golpe.
 *  - Cada wild caduca (STICKY_WILD_LIFE tiradas). Sin caducidad el tablero se
 *    llena de wilds y la maquina paga infinito.
 */
export function nextStickyWilds(
  math: MachineMath,
  free: boolean,
  naturalBoard: Board,
  inherited: StickyWild[],
): StickyWild[] {
  if (!math.stickyWilds || !free) return [];

  const out = new Map<string, StickyWild>();

  // Los heredados envejecen un turno y desaparecen al llegar a 0.
  for (const w of inherited) {
    if (w.life - 1 > 0) out.set(`${w.reel}:${w.row}`, { ...w, life: w.life - 1 });
  }
  // Los wilds nuevos entran con vida completa.
  for (let r = 0; r < REELS; r++) {
    for (let c = 0; c < ROWS; c++) {
      if (naturalBoard[r]![c] === 'WILD') {
        out.set(`${r}:${c}`, { reel: r, row: c, life: STICKY_WILD_LIFE });
      }
    }
  }

  return [...out.values()];
}

/**
 * Anticipacion: si en los primeros rodillos ya han caido justo los scatters
 * necesarios menos uno, los rodillos restantes deben girar mas tiempo para
 * generar tension. Devuelve el indice del primer rodillo que debe alargarse.
 */
export function anticipationReel(
  board: Board,
  scatterSymbol: SymbolId,
  trigger: number,
): number | null {
  let seen = 0;
  for (let r = 0; r < REELS; r++) {
    if (board[r]!.some((s) => s === scatterSymbol)) seen++;
    if (seen === trigger - 1 && r + 1 < REELS) return r + 1;
  }
  return null;
}

/** Cuenta los scatters de un tablero, util para tests y para el simulador. */
export function countScatters(board: Board, scatterSymbol: SymbolId = 'SCATTER'): number {
  let n = 0;
  for (const reel of board) for (const s of reel) if (s === scatterSymbol) n++;
  return n;
}
