import type { Rng } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  BOVEDA DIARIA
 * ---------------------------------------------------------------------------
 *  Un giro gratis al dia que crece con los dias seguidos que entras.
 *
 *  La diferencia con todos los juegos del mercado esta en una linea: si un dia
 *  no entras, la racha SE PAUSA, no se borra. Borrarla es el patron clasico
 *  para castigarte por tener vida, y funciona, pero es el tipo de gancho que
 *  este juego no quiere usar. Pausarla engancha casi igual y no da asco.
 * ---------------------------------------------------------------------------
 */

/** Hay que esperar 20 horas, no 24: asi no se va corriendo el horario cada dia. */
export const VAULT_COOLDOWN_MS = 20 * 60 * 60 * 1000;
/** Margen para que la racha siga contando como "dias seguidos". */
export const VAULT_STREAK_WINDOW_MS = 48 * 60 * 60 * 1000;
/** Tope de la racha: a partir de aqui el premio ya no crece. */
export const VAULT_MAX_STREAK = 7;

/** Los premios de la rueda, en fichas base. */
export const VAULT_PRIZES = [500, 1_000, 1_500, 2_500, 4_000, 10_000] as const;

/** Cuanto falta para el siguiente giro gratis, en ms. 0 = ya disponible. */
export function waitMs(lastAt: number, now = Date.now()): number {
  if (lastAt === 0) return 0;
  return Math.max(0, lastAt + VAULT_COOLDOWN_MS - now);
}

export const canClaim = (lastAt: number, now = Date.now()): boolean => waitMs(lastAt, now) === 0;

/**
 * Racha que tocaria despues de girar. Si has entrado dentro de la ventana,
 * sube; si has tardado mas, se queda como estaba (pausada, nunca a cero).
 */
export function nextStreak(lastAt: number, streak: number, now = Date.now()): number {
  if (lastAt === 0) return 1;
  const enRacha = now - lastAt <= VAULT_STREAK_WINDOW_MS;
  return enRacha ? Math.min(VAULT_MAX_STREAK, streak + 1) : Math.max(1, streak);
}

/**
 * Multiplicador del premio segun la racha. Del x1 del primer dia al x2 del
 * septimo, subiendo poco a poco.
 */
export const streakMultiplier = (streak: number): number =>
  1 + (Math.min(VAULT_MAX_STREAK, Math.max(1, streak)) - 1) / (VAULT_MAX_STREAK - 1);

export interface VaultResult {
  /** Indice del premio en la rueda, para pararla en el sitio. */
  index: number;
  base: number;
  streak: number;
  amount: number;
}

/**
 * Gira la boveda. Los premios gordos son mas raros: el peso de cada casilla
 * baja segun sube el premio, asi que el x10.000 sale una de cada veintitantas.
 */
export function spinVault(streak: number, rng: Rng): VaultResult {
  const weights = [30, 25, 20, 14, 8, 3];
  const total = weights.reduce((a, b) => a + b, 0);
  let ticket = rng() * total;

  let index = 0;
  for (let i = 0; i < weights.length; i++) {
    ticket -= weights[i]!;
    if (ticket <= 0) {
      index = i;
      break;
    }
  }

  const base = VAULT_PRIZES[index]!;
  const applied = nextStreakSafe(streak);
  return {
    index,
    base,
    streak: applied,
    amount: Math.round(base * streakMultiplier(applied)),
  };
}

const nextStreakSafe = (streak: number): number =>
  Math.min(VAULT_MAX_STREAK, Math.max(1, streak));

/** Premio medio de un giro, para poder ensenarlo sin mentir. */
export function averagePrize(streak = 1): number {
  const weights = [30, 25, 20, 14, 8, 3];
  const total = weights.reduce((a, b) => a + b, 0);
  const media = VAULT_PRIZES.reduce((sum, prize, i) => sum + prize * weights[i]!, 0) / total;
  return Math.round(media * streakMultiplier(streak));
}
