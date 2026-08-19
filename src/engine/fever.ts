/**
 * ---------------------------------------------------------------------------
 *  FIEBRE DE NEON
 * ---------------------------------------------------------------------------
 *  Sesenta segundos girando sin parar. Cada tirada premiada sube el COMBO, y el
 *  combo multiplica todo lo que ganas. Una tirada sin premio baja UN escalon,
 *  nunca lo tira todo: castigar con la vuelta a cero corta el subidon en seco y
 *  hace que sueltes el raton, que es justo lo contrario de lo que queremos.
 *
 *  El truco que sostiene el modo: cada premio SUMA TIEMPO. Ganar alarga
 *  literalmente la partida, asi que una buena racha se paga sola y no te puedes
 *  bajar del tren.
 *
 *  ESTO NO ROMPE EL RTP
 *
 *  Los premios se multiplican por el combo, asi que si no se corrigiera nada el
 *  modo pagaria de mas. Se divide por el combo MEDIO que produce la propia
 *  mecanica (medido con `simulateFever`), igual que las maquinas se dividen por
 *  su `measuredRtp`. El resultado es que la Fiebre devuelve lo mismo que
 *  cualquier otra cosa del casino.
 *
 *  Este modulo es puro: no sabe de rodillos ni de React, solo lleva la cuenta
 *  del combo y del reloj. Quien le da de comer es la pantalla.
 * ---------------------------------------------------------------------------
 */

/** Escalera de combo. El indice 0 es "sin combo". */
export const COMBO_STEPS = [1, 1.5, 2, 3, 5, 8] as const;
export const MAX_COMBO_LEVEL = COMBO_STEPS.length - 1;

/** Duracion inicial de una fiebre. */
export const FEVER_DURATION_MS = 60_000;
/** Lo que suma cada premio al reloj. */
export const FEVER_TIME_BONUS_MS = 400;
/** Tope del reloj, para que una racha infinita no eternice la partida. */
export const FEVER_MAX_TIME_MS = 90_000;

/**
 * Factor de calibracion del modo: el combo MEDIO que produce esta mecanica con
 * la frecuencia de premio real de la maquina (MEASURED.hitFrequency). Los
 * premios se DIVIDEN por el, asi que el retorno queda igual que fuera.
 *
 * Ojo: depende mucho de la frecuencia de premio. Con 45% de aciertos el combo
 * medio es 2,69 y con 60% se va a 4,99, porque las rachas se encadenan. Si
 * alguien toca el equilibrio de la tragaperras hay que recalcular este numero,
 * y un test se encarga de avisar.
 */
export const FEVER_CALIBRATION = 4.18;

export const comboMultiplier = (level: number): number =>
  COMBO_STEPS[Math.min(MAX_COMBO_LEVEL, Math.max(0, level))]!;

export interface FeverState {
  /** Escalon actual de la escalera, de 0 a MAX_COMBO_LEVEL. */
  combo: number;
  /** Milisegundos que quedan. */
  timeLeft: number;
  /** Fichas acumuladas en esta fiebre. */
  banked: number;
  spins: number;
  wins: number;
  /** Combo mas alto alcanzado, para el logro. */
  bestCombo: number;
}

export function startFever(): FeverState {
  return {
    combo: 0,
    timeLeft: FEVER_DURATION_MS,
    banked: 0,
    spins: 0,
    wins: 0,
    bestCombo: 0,
  };
}

export interface FeverSpinOutcome {
  state: FeverState;
  /** Premio ya multiplicado por el combo y calibrado. */
  payout: number;
  /** Multiplicador que se ha aplicado. */
  applied: number;
  /** Milisegundos regalados por este premio. */
  timeGained: number;
  /** True si esta tirada ha subido el combo de escalon. */
  comboUp: boolean;
}

/**
 * Aplica una tirada a la fiebre. `rawWin` es el premio que ha dado la
 * tragaperras con la apuesta interna del modo.
 */
export function applySpin(state: FeverState, rawWin: number): FeverSpinOutcome {
  const won = rawWin > 0;

  // El combo que se aplica es el que YA tenias: primero cobras, luego subes.
  const applied = comboMultiplier(state.combo);
  const payout = won ? Math.round((rawWin * applied) / FEVER_CALIBRATION) : 0;

  const combo = won
    ? Math.min(MAX_COMBO_LEVEL, state.combo + 1)
    : Math.max(0, state.combo - 1);

  const timeGained = won ? FEVER_TIME_BONUS_MS : 0;

  return {
    state: {
      combo,
      timeLeft: Math.min(FEVER_MAX_TIME_MS, state.timeLeft + timeGained),
      banked: state.banked + payout,
      spins: state.spins + 1,
      wins: state.wins + (won ? 1 : 0),
      bestCombo: Math.max(state.bestCombo, combo),
    },
    payout,
    applied,
    timeGained,
    comboUp: won && combo > state.combo,
  };
}

/** Descuenta el tiempo transcurrido. */
export function tick(state: FeverState, elapsedMs: number): FeverState {
  return { ...state, timeLeft: Math.max(0, state.timeLeft - elapsedMs) };
}

export const isOver = (state: FeverState): boolean => state.timeLeft <= 0;

/**
 * Mide el multiplicador medio que aplica la mecanica de combo dada una
 * frecuencia de premio. Es lo que justifica FEVER_CALIBRATION: se usa en el
 * test, no en el juego.
 */
export function averageCombo(hitFrequency: number, spins = 500_000, seed = 1): number {
  // Generador simple y determinista: este calculo no necesita el RNG del juego.
  let s = seed >>> 0;
  const next = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  let combo = 0;
  let sum = 0;
  let wins = 0;

  for (let i = 0; i < spins; i++) {
    const won = next() < hitFrequency;
    if (won) {
      sum += comboMultiplier(combo);
      wins++;
      combo = Math.min(MAX_COMBO_LEVEL, combo + 1);
    } else {
      combo = Math.max(0, combo - 1);
    }
  }

  return wins > 0 ? sum / wins : 1;
}
