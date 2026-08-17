import type { MachineMath } from './types';
import { createRng, type Rng } from './rng';
import { spin } from './spin';
import { createFreeSpins, isFreeSpinsOver, nextMultiplier, recordFreeSpin } from './freeSpins';
import { scalarFor, winTier, type WinTier } from './config';
import { autoPlayChests, chestPrizeCredits } from './chestBonus';

/**
 * ---------------------------------------------------------------------------
 *  SIMULADOR DE RTP
 * ---------------------------------------------------------------------------
 *  Juega millones de tiradas contra el motor real (el mismo codigo que usa el
 *  jugador) y mide lo que la maquina devuelve de verdad. Esto es lo que permite
 *  ensenar el RTP en pantalla sin mentir: no es una estimacion de diseno, es una
 *  medicion.
 *
 *  Uso: npm run rtp
 * ---------------------------------------------------------------------------
 */

export interface SimStats {
  /** Retorno que aporta el bonus de cofres. */
  bonusRtp: number;
  bonusTriggers: number;
  spins: number;
  wagered: number;
  returned: number;
  /** Retorno total al jugador, base + tiradas gratis. */
  rtp: number;
  /** Retorno que aporta solo el juego base. */
  baseRtp: number;
  /** Retorno que aportan las tiradas gratis. */
  freeRtp: number;
  /** Porcentaje de tiradas que pagan algo. */
  hitFrequency: number;
  /** Una activacion de tiradas gratis cada N tiradas. */
  freeSpinsEvery: number;
  freeTriggers: number;
  freeSpinsPlayed: number;
  /** Premio mayor visto, en multiplos de la apuesta. */
  maxWinX: number;
  /** Cuantas veces ha salido cada nivel de celebracion. */
  tiers: Record<WinTier, number>;
  /** Distribucion de scatters por tirada base. */
  scatterHistogram: number[];
}

export interface SimOptions {
  spins?: number;
  bet?: number;
  seed?: number;
  rng?: Rng;
}

export function simulate(math: MachineMath, options: SimOptions = {}): SimStats {
  const { spins: totalSpins = 1_000_000, bet = 100, seed = 0xc0ffee } = options;
  const rng = options.rng ?? createRng(seed);
  const scalar = scalarFor(math.measuredRtp);

  let wagered = 0;
  let baseReturned = 0;
  let freeReturned = 0;
  let hits = 0;
  let freeTriggers = 0;
  let freeSpinsPlayed = 0;
  let bonusReturned = 0;
  let bonusTriggers = 0;
  let maxWin = 0;

  const tiers: Record<WinTier, number> = {
    none: 0,
    small: 0,
    nice: 0,
    big: 0,
    mega: 0,
    epic: 0,
  };
  const scatterHistogram = [0, 0, 0, 0, 0, 0];

  for (let i = 0; i < totalSpins; i++) {
    wagered += bet;
    const result = spin(math, { bet }, rng);
    baseReturned += result.totalWin;

    scatterHistogram[Math.min(5, result.scatterCount)]!++;

    let roundWin = result.totalWin;

    // --- Bonus de seleccion de cofres -------------------------------------
    if (result.triggeredChestBonus) {
      bonusTriggers++;
      const prize = chestPrizeCredits(autoPlayChests(rng), bet, scalar);
      bonusReturned += prize;
      roundWin += prize;
    }

    // --- Tanda de tiradas gratis -------------------------------------------
    if (result.triggeredFreeSpins) {
      freeTriggers++;
      let session = createFreeSpins();
      // Tope de seguridad: evita bucles infinitos si los retriggers se descontrolan.
      let guard = 0;
      while (!isFreeSpinsOver(session) && guard++ < 500) {
        const multiplier = nextMultiplier(session);
        const fs = spin(math, { bet, multiplier, free: true, sticky: session.sticky }, rng);
        freeSpinsPlayed++;
        freeReturned += fs.totalWin;
        roundWin += fs.totalWin;
        session = recordFreeSpin(session, fs.totalWin, fs.stickyWilds, fs.scatterCount);
      }
    }

    if (roundWin > 0) hits++;
    if (roundWin > maxWin) maxWin = roundWin;
    tiers[winTier(roundWin, bet)]!++;
  }

  const returned = baseReturned + freeReturned + bonusReturned;

  return {
    spins: totalSpins,
    wagered,
    returned,
    rtp: returned / wagered,
    baseRtp: baseReturned / wagered,
    freeRtp: freeReturned / wagered,
    bonusRtp: bonusReturned / wagered,
    bonusTriggers,
    hitFrequency: hits / totalSpins,
    freeSpinsEvery: freeTriggers > 0 ? totalSpins / freeTriggers : Infinity,
    freeTriggers,
    freeSpinsPlayed,
    maxWinX: maxWin / bet,
    tiers,
    scatterHistogram,
  };
}

/** Formatea las estadisticas para leerlas en la consola del test. */
export function formatStats(s: SimStats): string {
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  return [
    `tiradas .............. ${s.spins.toLocaleString('es-ES')}`,
    `RTP total ............ ${pct(s.rtp)}`,
    `  juego base ......... ${pct(s.baseRtp)}`,
    `  tiradas gratis ..... ${pct(s.freeRtp)}`,
    `  bonus de cofres .... ${pct(s.bonusRtp)}`,
    `bonus cada ........... ${s.bonusTriggers > 0 ? (s.spins / s.bonusTriggers).toFixed(0) : '-'} tiradas`,
    `frecuencia de premio . ${pct(s.hitFrequency)}`,
    `tiradas gratis cada .. ${s.freeSpinsEvery.toFixed(1)} tiradas`,
    `premio maximo ........ x${s.maxWinX.toFixed(1)}`,
    `celebraciones ........ nice ${s.tiers.nice} / big ${s.tiers.big} / mega ${s.tiers.mega} / epic ${s.tiers.epic}`,
    `scatters por tirada .. ${s.scatterHistogram.map((n, i) => `${i}:${pct(n / s.spins)}`).join('  ')}`,
  ].join('\n');
}
