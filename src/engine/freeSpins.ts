import type { StickyWild } from './types';
import {
  FREE_SPINS_AWARDED,
  FREE_SPINS_RETRIGGER,
  FREE_SPIN_MULTIPLIER_MAX,
  FREE_SPIN_MULTIPLIER_STEP,
} from './config';

/**
 * TIRADAS GRATIS
 *
 * 3 scatters dan 10 giros gratis. El multiplicador arranca en x2 y sube un punto
 * cada FREE_SPIN_MULTIPLIER_STEP giros, asi que las ultimas tiradas de la tanda
 * son las mas emocionantes: la tension crece sola sin trucos.
 *
 * Modulo puro: no guarda estado global, cada funcion devuelve una sesion nueva.
 */

export interface FreeSpinsSession {
  /** Giros concedidos en total (incluye los ganados por retrigger). */
  awarded: number;
  /** Giros ya jugados. */
  played: number;
  /** Creditos acumulados en la tanda. */
  accumulated: number;
  /** Wilds pegajosos que pasan al siguiente giro (maquina egipcia). */
  sticky: StickyWild[];
  /** Cuantas veces se ha vuelto a activar durante la tanda. */
  retriggers: number;
}

export function createFreeSpins(awarded: number = FREE_SPINS_AWARDED): FreeSpinsSession {
  return { awarded, played: 0, accumulated: 0, sticky: [], retriggers: 0 };
}

export const remainingSpins = (s: FreeSpinsSession): number => Math.max(0, s.awarded - s.played);

/**
 * Multiplicador del PROXIMO giro de la tanda (el giro numero played + 1).
 * x2 x2 x3 x3 x4 x4 x5 x5 x6 x6 con los valores por defecto.
 */
export function nextMultiplier(s: FreeSpinsSession): number {
  const step = Math.floor(s.played / FREE_SPIN_MULTIPLIER_STEP);
  return Math.min(FREE_SPIN_MULTIPLIER_MAX, 2 + step);
}

/** Registra el resultado de un giro gratis. */
export function recordFreeSpin(
  s: FreeSpinsSession,
  win: number,
  sticky: StickyWild[],
  scatterCount: number,
): FreeSpinsSession {
  const retriggered = scatterCount >= 3;
  return {
    awarded: s.awarded + (retriggered ? FREE_SPINS_RETRIGGER : 0),
    played: s.played + 1,
    accumulated: s.accumulated + win,
    sticky,
    retriggers: s.retriggers + (retriggered ? 1 : 0),
  };
}

export const isFreeSpinsOver = (s: FreeSpinsSession): boolean => remainingSpins(s) <= 0;
