import type { Rng } from './rng';
import type { MachineMath } from './types';
import { spin } from './spin';

/**
 * ---------------------------------------------------------------------------
 *  DUELO DE MAQUINAS
 * ---------------------------------------------------------------------------
 *  Al mejor de 5 contra un rival de la casa. Los dos giran LA MISMA maquina,
 *  con el mismo motor y el mismo generador de numeros aleatorios. El rival no
 *  tiene ninguna ventaja escondida: es literalmente el mismo `spin()` que juega
 *  el jugador.
 *
 *  Eso significa que cada asalto es una moneda al aire (con empates, que se
 *  repiten), y el duelo entero se decide al mejor de 5. Un test lo comprueba
 *  simulando duelos: el jugador gana el 50% de las veces.
 *
 *  De donde sale la ventaja de la casa entonces? Del PREMIO, no del sorteo. El
 *  bote paga menos del doble de lo que pones: ganas 2 x (1 - ventaja) veces tu
 *  entrada. Es la forma mas transparente de cobrar comision que existe, y es lo
 *  que hace la casa en cualquier apuesta entre dos.
 * ---------------------------------------------------------------------------
 */

export const DUEL_HOUSE_EDGE = 0.03;
export const DUEL_RTP = 1 - DUEL_HOUSE_EDGE;

/** Asaltos de un duelo y puntos para ganarlo. */
export const DUEL_ROUNDS = 5;
export const DUEL_POINTS_TO_WIN = 3;

/** Lo que cobra el ganador por cada ficha apostada. */
export const DUEL_PAYOUT = 2 * DUEL_RTP;

export interface Rival {
  id: string;
  name: { es: string; en: string };
  /** Frase al ganar un punto y al perderlo. */
  taunt: { es: string; en: string };
  cheer: { es: string; en: string };
  color: string;
  face: string;
}

/**
 * Los rivales solo cambian la cara y lo que dicen. NINGUNO juega distinto: eso
 * seria hacer trampa, y el juego promete que no la hace.
 */
export const RIVALS: Rival[] = [
  {
    id: 'viper',
    name: { es: 'La Vibora', en: 'The Viper' },
    taunt: { es: 'Demasiado lento.', en: 'Too slow.' },
    cheer: { es: 'Suerte de principiante.', en: 'Beginner luck.' },
    color: '#b6ff3a',
    face: '◣◢',
  },
  {
    id: 'zero',
    name: { es: 'Don Cero', en: 'Mister Zero' },
    taunt: { es: 'Previsible.', en: 'Predictable.' },
    cheer: { es: 'Ha sido el azar, no tu.', en: 'That was luck, not you.' },
    color: '#22e8ff',
    face: '◎◎',
  },
  {
    id: 'sparks',
    name: { es: 'Chispas', en: 'Sparks' },
    taunt: { es: 'Ese es mio!', en: 'That one is mine!' },
    cheer: { es: 'Vale, vale, uno para ti.', en: 'Fine, fine, one for you.' },
    color: '#ffc73a',
    face: '⚡⚡',
  },
  {
    id: 'duchess',
    name: { es: 'La Duquesa', en: 'The Duchess' },
    taunt: { es: 'Encantada de ganarte.', en: 'Delighted to beat you.' },
    cheer: { es: 'Que grosero.', en: 'How rude.' },
    color: '#ff2ea6',
    face: '♛♛',
  },
  {
    id: 'ghost',
    name: { es: 'El Fantasma', en: 'The Ghost' },
    taunt: { es: '...', en: '...' },
    cheer: { es: '.......', en: '.......' },
    color: '#a855f7',
    face: '☾☾',
  },
];

export const rivalById = (id: string): Rival => RIVALS.find((r) => r.id === id) ?? RIVALS[0]!;

export function pickRival(rng: Rng): Rival {
  return RIVALS[Math.floor(rng() * RIVALS.length)] ?? RIVALS[0]!;
}

export type DuelPhase = 'playing' | 'won' | 'lost';

export interface DuelRoundResult {
  /** Premio bruto de cada uno en el asalto, para pintarlo. */
  playerWin: number;
  rivalWin: number;
  /** 1 si el punto es del jugador, -1 si es del rival. */
  winner: 1 | -1;
}

export interface DuelState {
  stake: number;
  rivalId: string;
  playerPoints: number;
  rivalPoints: number;
  rounds: DuelRoundResult[];
  phase: DuelPhase;
  payout: number;
}

export function startDuel(stake: number, rng: Rng): DuelState {
  return {
    stake,
    rivalId: pickRival(rng).id,
    playerPoints: 0,
    rivalPoints: 0,
    rounds: [],
    phase: 'playing',
    payout: 0,
  };
}

/**
 * Juega un asalto. Los empates se repiten hasta que haya diferencia: un punto
 * repartido no decide nada y el duelo se quedaria colgado.
 */
export function playRound(duel: DuelState, math: MachineMath, bet: number, rng: Rng): DuelState {
  if (duel.phase !== 'playing') return duel;

  let playerWin = 0;
  let rivalWin = 0;

  // Como mucho 20 desempates: con premios continuos es practicamente imposible
  // llegar ahi, pero un bucle sin tope en produccion no se pone nunca.
  for (let attempt = 0; attempt < 20; attempt++) {
    playerWin = spin(math, { bet }, rng).totalWin;
    rivalWin = spin(math, { bet }, rng).totalWin;
    if (playerWin !== rivalWin) break;
  }

  const winner: 1 | -1 = playerWin >= rivalWin ? 1 : -1;
  const playerPoints = duel.playerPoints + (winner === 1 ? 1 : 0);
  const rivalPoints = duel.rivalPoints + (winner === -1 ? 1 : 0);

  const next: DuelState = {
    ...duel,
    playerPoints,
    rivalPoints,
    rounds: [...duel.rounds, { playerWin, rivalWin, winner }],
  };

  if (playerPoints >= DUEL_POINTS_TO_WIN) {
    return { ...next, phase: 'won', payout: Math.round(duel.stake * DUEL_PAYOUT) };
  }
  if (rivalPoints >= DUEL_POINTS_TO_WIN) {
    return { ...next, phase: 'lost', payout: 0 };
  }
  return next;
}

/** True si el duelo se gano sin ceder ni un punto. */
export const isSweep = (duel: DuelState): boolean =>
  duel.phase === 'won' && duel.rivalPoints === 0;

/** Retorno esperado del duelo, sabiendo que se gana la mitad de las veces. */
export const expectedReturn = (winRate = 0.5): number => winRate * DUEL_PAYOUT;
