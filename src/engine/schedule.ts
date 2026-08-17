import { REELS, TIMING } from './config';

/**
 * CALENDARIO DE PARADA DE LOS RODILLOS
 *
 * Los rodillos paran de izquierda a derecha con un retardo entre ellos, y si hay
 * anticipacion (2 scatters ya visibles) los rodillos que quedan giran mucho mas
 * para estirar la tension.
 *
 * Es logica pura y testeable: la animacion y el controlador del juego calculan el
 * MISMO calendario a partir de los mismos numeros, asi que van sincronizados sin
 * necesidad de que se manden mensajes.
 */

export interface SpinSchedule {
  startAt: number;
  /** Momento en que cada rodillo empieza a frenar. */
  stopAt: number[];
  /** Momento en que el ultimo rodillo ya esta quieto. */
  allStoppedAt: number;
}

export interface ScheduleOptions {
  turbo?: boolean;
  /** Primer rodillo con anticipacion, o null si no hay. */
  anticipationFrom?: number | null;
}

export function buildSpinSchedule(now: number, options: ScheduleOptions = {}): SpinSchedule {
  const { turbo = false, anticipationFrom = null } = options;
  const factor = turbo ? TIMING.turboFactor : 1;

  const minSpin = TIMING.reelMinSpin * factor;
  const stagger = TIMING.reelStagger * factor;
  const settle = TIMING.reelSettle * factor;
  // La anticipacion se acorta en turbo, pero no desaparece: es el momento mas
  // emocionante de la tirada y merece verse siempre.
  const extra = TIMING.anticipationExtra * (turbo ? 0.55 : 1);

  const stopAt: number[] = [];
  let accumulated = 0;

  for (let reel = 0; reel < REELS; reel++) {
    if (anticipationFrom !== null && reel >= anticipationFrom) accumulated += extra;
    stopAt.push(now + minSpin + reel * stagger + accumulated);
  }

  return {
    startAt: now,
    stopAt,
    allStoppedAt: stopAt[REELS - 1]! + settle,
  };
}

/** Cuanto dura el contador de creditos segun lo gordo que sea el premio. */
export function countUpDuration(win: number, bet: number): number {
  const x = win / Math.max(1, bet);
  const t = Math.min(1, x / 40);
  return TIMING.countUpMin + (TIMING.countUpMax - TIMING.countUpMin) * t;
}
