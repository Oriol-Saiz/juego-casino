import type { Rng } from './rng';
import { shuffle } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  RULETA RUSA - el modo final
 * ---------------------------------------------------------------------------
 *  Un tambor de neon con 6 camaras. Algunas llevan una DESCARGA que funde las
 *  fichas apostadas; el resto estan vacias. Cada vez que giras el tambor sin
 *  descarga, el multiplicador sube. Puedes retirarte cuando quieras... o seguir.
 *
 *  Aqui no hay nadie apuntando a nada: lo unico que esta en juego son fichas
 *  virtuales, igual que en el resto del juego.
 *
 *  LA MATEMATICA, QUE ES LO INTERESANTE
 *
 *  El tambor se baraja UNA vez al empezar y las camaras se van gastando en
 *  orden, sin volver a girar. Con `b` camaras cargadas de 6, la probabilidad de
 *  aguantar los primeros k intentos es:
 *
 *      P(k) = (6-b)/6 · (5-b)/5 · ... · (6-b-k+1)/(6-k+1)
 *
 *  El multiplicador justo seria 1/P(k) (asi el retorno seria exactamente lo
 *  apostado). Se le quita la ventaja de la casa y ya esta:
 *
 *      multiplicador(k) = (1 - HOUSE_EDGE) / P(k)
 *
 *  Con eso, TODAS las estrategias devuelven lo mismo a largo plazo: retirarse
 *  al primer intento o apurar hasta el final tienen el mismo retorno, el
 *  97%. Cambia el riesgo, no la ventaja. Un test lo comprueba camara a camara.
 * ---------------------------------------------------------------------------
 */

export const CHAMBERS = 6;

/** Ventaja de la casa: 3%, el mismo retorno que la tragaperras y la ruleta. */
export const RUSSIAN_HOUSE_EDGE = 0.03;
export const RUSSIAN_RTP = 1 - RUSSIAN_HOUSE_EDGE;

export type RiskId = 'calm' | 'tense' | 'insane';

export interface RiskLevel {
  id: RiskId;
  /** Camaras cargadas de las 6. */
  loaded: number;
}

export const RISK_LEVELS: RiskLevel[] = [
  { id: 'calm', loaded: 1 },
  { id: 'tense', loaded: 2 },
  { id: 'insane', loaded: 3 },
];

export const riskById = (id: RiskId): RiskLevel =>
  RISK_LEVELS.find((r) => r.id === id) ?? RISK_LEVELS[0]!;

/** Intentos posibles como maximo: cuando se acaban las camaras vacias, se cobra. */
export const maxPulls = (loaded: number): number => CHAMBERS - loaded;

/**
 * Probabilidad de aguantar los primeros `k` intentos con `loaded` camaras
 * cargadas. P(0) = 1, y si k pasa de las camaras vacias que hay, P = 0.
 */
export function survivalProbability(loaded: number, k: number): number {
  if (k <= 0) return 1;
  if (k > maxPulls(loaded)) return 0;
  let p = 1;
  for (let i = 0; i < k; i++) {
    p *= (CHAMBERS - loaded - i) / (CHAMBERS - i);
  }
  return p;
}

/** Multiplicador que se cobra tras aguantar `k` intentos. */
export function multiplierAfter(loaded: number, k: number): number {
  if (k <= 0) return 1;
  const p = survivalProbability(loaded, k);
  if (p <= 0) return 0;
  // Dos decimales: se muestra en pantalla y tiene que cuadrar con lo que paga.
  return Math.round(((1 - RUSSIAN_HOUSE_EDGE) / p) * 100) / 100;
}

/** Probabilidad de que la SIGUIENTE camara este cargada, sabiendo las gastadas. */
export function nextChamberRisk(loaded: number, pulls: number): number {
  const remaining = CHAMBERS - pulls;
  if (remaining <= 0) return 0;
  return loaded / remaining;
}

export type RussianPhase = 'alive' | 'busted' | 'cashed';

export interface RussianRound {
  stake: number;
  loaded: number;
  /** El tambor ya barajado. true = camara cargada. */
  cylinder: boolean[];
  /** Camaras gastadas hasta ahora. */
  pulls: number;
  phase: RussianPhase;
  /** Multiplicador conseguido (el que se cobraria al retirarse ahora). */
  multiplier: number;
  /** Fichas devueltas. Solo tiene valor cuando la ronda ha terminado. */
  payout: number;
  /** Camara que acaba de salir, para animarla. null antes del primer intento. */
  lastChamber: number | null;
}

/** Prepara el tambor. El orden se decide AQUI y ya no cambia. */
export function startRound(stake: number, loaded: number, rng: Rng): RussianRound {
  const chambers = Array.from({ length: CHAMBERS }, (_, i) => i < loaded);
  return {
    stake,
    loaded,
    cylinder: shuffle(rng, chambers),
    pulls: 0,
    phase: 'alive',
    multiplier: 1,
    payout: 0,
    lastChamber: null,
  };
}

/**
 * Gasta la siguiente camara. Si estaba cargada se pierde la apuesta; si no,
 * sube el multiplicador. Al vaciar todas las camaras seguras se cobra solo.
 */
export function pullTrigger(round: RussianRound): RussianRound {
  if (round.phase !== 'alive') return round;

  const index = round.pulls;
  const loadedChamber = round.cylinder[index] === true;
  const pulls = index + 1;

  if (loadedChamber) {
    return { ...round, pulls, phase: 'busted', multiplier: 0, payout: 0, lastChamber: index };
  }

  const multiplier = multiplierAfter(round.loaded, pulls);
  const next: RussianRound = { ...round, pulls, multiplier, lastChamber: index };

  // Ya no quedan camaras vacias: se cobra automaticamente el maximo.
  if (pulls >= maxPulls(round.loaded)) return cashOut(next);
  return next;
}

/** Se retira con lo conseguido. Sin intentos aguantados, recupera la apuesta. */
export function cashOut(round: RussianRound): RussianRound {
  if (round.phase !== 'alive') return round;
  return {
    ...round,
    phase: 'cashed',
    payout: Math.round(round.stake * round.multiplier),
  };
}

/**
 * Retorno esperado de la estrategia "aguantar k intentos y retirarse", en
 * tantos por uno de lo apostado. Es 1 - HOUSE_EDGE para cualquier k valido: la
 * demostracion de que el riesgo que elijas no cambia la ventaja de la casa.
 */
export function expectedReturn(loaded: number, k: number): number {
  if (k <= 0) return 1;
  return survivalProbability(loaded, k) * multiplierAfter(loaded, k);
}
