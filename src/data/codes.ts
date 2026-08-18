import { THEMES } from './themes';

/**
 * ---------------------------------------------------------------------------
 *  CODIGOS SECRETOS
 * ---------------------------------------------------------------------------
 *  Fichas de regalo para probar el juego sin tener que jugar tres horas. No
 *  hay dinero real por ningun lado: esto es exactamente igual de ficticio que
 *  el resto de las fichas, solo que llega mas rapido.
 *
 *  Este modulo es PURO: recibe el texto que escribe el jugador y la lista de
 *  codigos ya canjeados, y devuelve que habria que darle. No toca el estado ni
 *  sabe que existe React, asi que se puede comprobar con tests.
 * ---------------------------------------------------------------------------
 */

export interface SecretCode {
  /** Siempre en mayusculas y sin espacios: asi se compara. */
  code: string;
  credits?: number;
  /** Ids de desbloqueo que regala (mesas, maquinas, 'theme:oro'...). */
  unlocks?: string[];
  /** Un codigo repetible se puede canjear tantas veces como quieras. */
  repeatable?: boolean;
  /** Pista que se muestra en la lista de ayuda del panel. */
  hint: { es: string; en: string };
}

const ALL_THEME_IDS = THEMES.map((t) => `theme:${t.id}`);
const ALL_UNLOCKS = ['roulette', 'blackjack', 'russian', 'egypt', ...ALL_THEME_IDS];

export const SECRET_CODES: SecretCode[] = [
  {
    code: 'NEON1000',
    credits: 1_000,
    hint: { es: 'Un empujon pequeno', en: 'A small top-up' },
  },
  {
    code: 'VEGAS5000',
    credits: 5_000,
    hint: { es: 'Fichas para la mesa', en: 'Chips for the table' },
  },
  {
    code: 'FORTUNA25000',
    credits: 25_000,
    hint: { es: 'Para abrir la TUMBA DORADA', en: 'Enough for the GOLDEN TOMB' },
  },
  {
    code: 'JACKPOT777',
    credits: 100_000,
    hint: { es: 'El bolsillo lleno', en: 'Pockets full' },
  },
  {
    code: 'TESTER',
    credits: 2_500,
    repeatable: true,
    hint: { es: 'Repetible: usalo las veces que quieras', en: 'Repeatable: use it as often as you like' },
  },
  {
    code: 'RULETARUSA',
    unlocks: ['russian'],
    hint: { es: 'Abre el modo final', en: 'Opens the final mode' },
  },
  {
    code: 'ARCOIRIS',
    unlocks: ALL_THEME_IDS,
    hint: { es: 'Todos los temas de color', en: 'Every colour theme' },
  },
  {
    code: 'LLAVEMAESTRA',
    credits: 50_000,
    unlocks: ALL_UNLOCKS,
    hint: { es: 'Lo abre TODO', en: 'Opens EVERYTHING' },
  },
];

const BY_CODE = new Map(SECRET_CODES.map((c) => [c.code, c]));

/** Normaliza lo que escribe el jugador: mayusculas, sin espacios ni guiones. */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

export type RedeemResult =
  | { ok: true; code: SecretCode; credits: number; unlocks: string[] }
  | { ok: false; reason: 'empty' | 'unknown' | 'used' };

/**
 * Comprueba un codigo contra la lista de canjeados. No cambia nada: quien
 * llama decide si aplica el resultado.
 */
export function redeemCode(input: string, redeemed: readonly string[]): RedeemResult {
  const code = normalizeCode(input);
  if (!code) return { ok: false, reason: 'empty' };

  const found = BY_CODE.get(code);
  if (!found) return { ok: false, reason: 'unknown' };
  if (!found.repeatable && redeemed.includes(code)) return { ok: false, reason: 'used' };

  return {
    ok: true,
    code: found,
    credits: found.credits ?? 0,
    unlocks: found.unlocks ?? [],
  };
}
