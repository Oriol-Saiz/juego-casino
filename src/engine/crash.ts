import type { Rng } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  EL COHETE - multiplicador que sube hasta que explota
 * ---------------------------------------------------------------------------
 *  Un multiplicador arranca en x1.00 y crece solo. En algun momento explota. El
 *  jugador tiene un unico boton: RETIRAR. Si lo pulsa antes de la explosion se
 *  lleva la apuesta por el multiplicador de ese instante; si no, se queda sin
 *  nada.
 *
 *  POR QUE ES JUSTO (y esto es lo bonito del modo)
 *
 *  El punto de explosion se saca asi:
 *
 *      explosion = (1 - ventaja) / (1 - aleatorio)     con aleatorio en [0, 1)
 *
 *  De ahi sale que la probabilidad de que el cohete LLEGUE a un multiplicador m
 *  sea exactamente (1 - ventaja) / m. Y entonces, retirarse en m devuelve:
 *
 *      m x (1 - ventaja) / m = 1 - ventaja
 *
 *  ...independientemente de m. Retirarse en x1,20 o aguantar hasta x50 tiene
 *  EXACTAMENTE el mismo retorno a largo plazo: el 97%. Lo que cambia es la
 *  varianza, no la ventaja de la casa. Un test lo comprueba en 12 objetivos
 *  distintos y con una simulacion de medio millon de rondas.
 *
 *  El crecimiento es exponencial, no lineal, a proposito: el principio da
 *  tiempo a pensar y el final se te escapa de las manos. Esa aceleracion es
 *  todo el nervio del modo.
 * ---------------------------------------------------------------------------
 */

export const CRASH_HOUSE_EDGE = 0.03;
export const CRASH_RTP = 1 - CRASH_HOUSE_EDGE;

/** Multiplicador maximo que puede alcanzar una ronda. */
export const CRASH_MAX_MULTIPLIER = 1_000;

/**
 * Constante de crecimiento: el multiplicador se dobla cada 4 segundos.
 * m(t) = e^(k*t), con k = ln(2) / 4000.
 */
export const CRASH_GROWTH = Math.LN2 / 4_000;

/** Multiplicador en un instante dado de la ronda. */
export function multiplierAt(elapsedMs: number): number {
  if (elapsedMs <= 0) return 1;
  return Math.exp(CRASH_GROWTH * elapsedMs);
}

/** Cuanto tarda el cohete en llegar a un multiplicador. Inversa de la anterior. */
export function timeToReach(multiplier: number): number {
  if (multiplier <= 1) return 0;
  return Math.log(multiplier) / CRASH_GROWTH;
}

/**
 * Saca el punto de explosion de una ronda. Devuelve 1 cuando el cohete revienta
 * en la rampa de salida, que pasa exactamente el `ventaja` por ciento de las
 * veces: es donde vive toda la ventaja de la casa.
 */
export function drawCrashPoint(rng: Rng): number {
  const u = rng();
  const raw = (1 - CRASH_HOUSE_EDGE) / (1 - u);
  if (!Number.isFinite(raw) || raw > CRASH_MAX_MULTIPLIER) return CRASH_MAX_MULTIPLIER;
  return Math.max(1, raw);
}

export type CrashPhase = 'flying' | 'cashed' | 'busted';

export interface CrashRound {
  stake: number;
  /** Donde va a explotar. El jugador no lo ve hasta que pasa. */
  crashPoint: number;
  /** Retirada automatica, o null si el jugador juega a mano. */
  autoCashOut: number | null;
  phase: CrashPhase;
  /** Multiplicador con el que se cerro la ronda. */
  cashedAt: number;
  payout: number;
}

export function startRound(stake: number, autoCashOut: number | null, rng: Rng): CrashRound {
  return {
    stake,
    crashPoint: drawCrashPoint(rng),
    autoCashOut,
    phase: 'flying',
    cashedAt: 0,
    payout: 0,
  };
}

/** Cuanto dura la ronda entera, en milisegundos. */
export const roundDuration = (round: CrashRound): number => timeToReach(round.crashPoint);

/**
 * Cierra la ronda retirando en el multiplicador dado. Si ese multiplicador ya
 * pasa del punto de explosion, la ronda cuenta como perdida: no se puede cobrar
 * un cohete que ya ha reventado.
 */
export function cashOut(round: CrashRound, multiplier: number): CrashRound {
  if (round.phase !== 'flying') return round;
  if (multiplier > round.crashPoint) return bust(round);

  // Se paga con dos decimales, que es lo que ve el jugador en pantalla.
  const at = Math.floor(multiplier * 100) / 100;
  return {
    ...round,
    phase: 'cashed',
    cashedAt: at,
    payout: Math.round(round.stake * at),
  };
}

export function bust(round: CrashRound): CrashRound {
  if (round.phase !== 'flying') return round;
  return { ...round, phase: 'busted', cashedAt: 0, payout: 0 };
}

/** Retorno esperado de la estrategia "retirarse siempre en `target`". */
export function expectedReturn(target: number): number {
  if (target <= 1) return 1;
  return target * probabilityOfReaching(target);
}

/** Probabilidad de que el cohete llegue a `multiplier`. */
export function probabilityOfReaching(multiplier: number): number {
  if (multiplier <= 1) return 1;
  return (1 - CRASH_HOUSE_EDGE) / multiplier;
}

/** Color de un multiplicador, para pintar el historial y la curva. */
export function heatOf(multiplier: number): string {
  if (multiplier >= 30) return '#ffffff';
  if (multiplier >= 10) return '#ff2ea6';
  if (multiplier >= 5) return '#ffc73a';
  if (multiplier >= 2) return '#b6ff3a';
  return '#22e8ff';
}
