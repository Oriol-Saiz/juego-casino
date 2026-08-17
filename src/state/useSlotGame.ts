import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SpinResult, StickyWild } from '@/engine/types';
import { spin } from '@/engine/spin';
import { systemRng } from '@/engine/rng';
import { buildSpinSchedule, countUpDuration, type SpinSchedule } from '@/engine/schedule';
import {
  BET_LEVELS,
  JACKPOT_CHANCE_PER_1000_BET,
  JACKPOT_CONTRIBUTION,
  TIMING,
  winTier,
  type WinTier,
} from '@/engine/config';
import {
  createFreeSpins,
  isFreeSpinsOver,
  nextMultiplier,
  recordFreeSpin,
  remainingSpins,
  type FreeSpinsSession,
} from '@/engine/freeSpins';
import { MACHINES } from '@/data/machines';
import { player, usePlayer } from './playerStore';
import { recordEvent } from './progression';

/**
 * ---------------------------------------------------------------------------
 *  EL CONTROLADOR DE LA TRAGAPERRAS
 * ---------------------------------------------------------------------------
 *  Este hook es el director de orquesta: pide una tirada al motor, calcula el
 *  calendario de paradas, decide cuando se presentan los premios y cuando salta
 *  una celebracion, y encadena las tiradas gratis y el autoplay.
 *
 *  Regla que se respeta en todo el fichero: el motor decide QUE pasa, este hook
 *  decide CUANDO se ve. Nunca al reves.
 * ---------------------------------------------------------------------------
 */

export type GamePhase =
  | 'idle'
  | 'spinning'
  /** Los rodillos ya han parado y se estan mostrando las lineas ganadoras. */
  | 'presenting'
  /** Celebracion a pantalla completa (Big Win y superiores). */
  | 'celebrating'
  /** Cartel de "te han tocado N tiradas gratis". */
  | 'freeIntro'
  /** Resumen al acabar la tanda de tiradas gratis. */
  | 'freeOutro'
  /** Bonus de seleccion de cofres. */
  | 'bonus';

export interface AutoplayConfig {
  spins: number;
  stopOnBonus: boolean;
  stopOnBigWin: boolean;
}

export interface SlotGameState {
  phase: GamePhase;
  result: SpinResult | null;
  /** Cambia con cada tirada: es la senal que hace girar a los rodillos. */
  spinId: number;
  schedule: SpinSchedule | null;
  /** Premio de la tirada actual, ya visible para el jugador. */
  win: number;
  tier: WinTier;
  /** Indice de la linea que se esta resaltando, o null si se muestran todas. */
  spotlightLine: number | null;
  freeSpins: FreeSpinsSession | null;
  freeSpinsWin: number;
  sticky: StickyWild[];
  autoplay: AutoplayConfig | null;
  autoplayLeft: number;
  jackpotHit: number;
  /** Mensaje flotante ("+5 TIRADAS", "JACKPOT"). */
  flash: string | null;
}

const initialState: SlotGameState = {
  phase: 'idle',
  result: null,
  spinId: 0,
  schedule: null,
  win: 0,
  tier: 'none',
  spotlightLine: null,
  freeSpins: null,
  freeSpinsWin: 0,
  sticky: [],
  autoplay: null,
  autoplayLeft: 0,
  jackpotHit: 0,
  flash: null,
};

export interface SlotGameApi extends SlotGameState {
  bet: number;
  canSpin: boolean;
  doSpin: () => void;
  startAutoplay: (config: AutoplayConfig) => void;
  stopAutoplay: () => void;
  skipPresentation: () => void;
  startFreeSpins: () => void;
  closeFreeOutro: () => void;
  finishBonus: (prize: number) => void;
}

export function useSlotGame(): SlotGameApi {
  const playerState = usePlayer();
  const [state, setState] = useState<SlotGameState>(initialState);

  const machine = MACHINES[playerState.machine];
  const bet = BET_LEVELS[playerState.betIndex] ?? BET_LEVELS[0];

  // Los temporizadores se guardan para poder cancelarlos si el jugador salta la
  // presentacion o cambia de pantalla a media tirada.
  const timers = useRef<number[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const clearTimers = useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(fn, Math.max(0, ms)) as unknown as number;
    timers.current.push(id);
    return id;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // -------------------------------------------------------------------------
  //  Resolucion de una tirada, una vez los rodillos ya han parado
  // -------------------------------------------------------------------------
  const resolve = useCallback(
    (result: SpinResult, free: boolean, session: FreeSpinsSession | null) => {
      const tier = winTier(result.totalWin, result.bet);

      setState((s) => ({ ...s, phase: 'presenting', win: result.totalWin, tier }));

      // Los creditos se ingresan ya; el contador solo anima lo que ya es tuyo.
      // Una tirada gratis no vuelve a cobrar apuesta: solo suma el premio.
      let leveledUp: number | null = null;
      if (!free) {
        leveledUp = player.recordSpin(result.bet, result.totalWin).leveledUp;
      } else if (result.totalWin > 0) {
        player.recordExtraWin(result.totalWin, 'plain');
      }

      // Todo lo que ocurre pasa por el motor de progresion: misiones, logros y
      // avisos salen de aqui y de ningun otro sitio.
      recordEvent({
        kind: 'spin',
        bet: result.bet,
        win: result.totalWin,
        tier,
        result,
        free,
        maxBet: result.bet === BET_LEVELS[BET_LEVELS.length - 1],
      });
      if (leveledUp !== null) recordEvent({ kind: 'levelUp', level: leveledUp });

      const presentMs =
        result.totalWin > 0
          ? TIMING.beforeWinShow + countUpDuration(result.totalWin, result.bet)
          : 180;

      later(() => {
        // Celebracion a pantalla completa solo si el premio la merece.
        const celebrate = tier === 'big' || tier === 'mega' || tier === 'epic';
        if (celebrate) {
          setState((s) => ({ ...s, phase: 'celebrating' }));
          later(() => afterCelebration(result, free, session), TIMING.celebration[tier]);
        } else {
          afterCelebration(result, free, session);
        }
      }, presentMs);
    },
    // afterCelebration se define debajo con useCallback; la dependencia circular
    // se rompe con una referencia mutable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [later],
  );

  const afterCelebrationRef = useRef<
    (result: SpinResult, free: boolean, session: FreeSpinsSession | null) => void
  >(() => {});
  const afterCelebration = (
    result: SpinResult,
    free: boolean,
    session: FreeSpinsSession | null,
  ): void => afterCelebrationRef.current(result, free, session);

  // -------------------------------------------------------------------------
  //  Lanzar una tirada
  // -------------------------------------------------------------------------
  const runSpin = useCallback(
    (free: boolean, session: FreeSpinsSession | null) => {
      const multiplier = free && session ? nextMultiplier(session) : 1;
      const sticky = free ? (session?.sticky ?? []) : [];

      if (!free) {
        if (!player.chargeBet(bet)) return;
        // El jackpot se alimenta de una parte de la apuesta, pero el jugador no
        // paga nada extra por ello: es dinero de ficcion que crece con la sesion.
        player.growJackpot(bet * JACKPOT_CONTRIBUTION);
      }

      const result = spin(machine.math, { bet, multiplier, free, sticky }, systemRng);
      const schedule = buildSpinSchedule(performance.now(), {
        turbo: playerState.turbo,
        anticipationFrom: result.anticipationFrom,
      });

      setState((s) => ({
        ...s,
        phase: 'spinning',
        result,
        schedule,
        spinId: s.spinId + 1,
        win: 0,
        tier: 'none',
        spotlightLine: null,
        flash: null,
        jackpotHit: 0,
      }));

      later(
        () => resolve(result, free, session),
        schedule.allStoppedAt - performance.now() + 30,
      );
    },
    [bet, machine.math, playerState.turbo, later, resolve],
  );

  // -------------------------------------------------------------------------
  //  Que pasa cuando termina de presentarse una tirada
  // -------------------------------------------------------------------------
  afterCelebrationRef.current = (result, free, session) => {
    // 1. Tiradas gratis en curso: encadenar la siguiente o cerrar la tanda.
    if (free && session) {
      const updated = recordFreeSpin(
        session,
        result.totalWin,
        result.stickyWilds,
        result.scatterCount,
      );
      const retriggered = updated.awarded > session.awarded;

      setState((s) => ({
        ...s,
        freeSpins: updated,
        freeSpinsWin: updated.accumulated,
        sticky: updated.sticky,
        flash: retriggered ? 'retrigger' : null,
      }));

      if (isFreeSpinsOver(updated)) {
        player.recordExtraWin(0, 'free');
        recordEvent({
          kind: 'freeSpinsEnd',
          total: updated.accumulated,
          spins: updated.played,
          retriggers: updated.retriggers,
        });
        setState((s) => ({ ...s, phase: 'freeOutro' }));
      } else {
        later(() => runSpin(true, updated), retriggered ? 1200 : TIMING.autoplayGap);
      }
      return;
    }

    // 2. Tirada normal que activa las tiradas gratis.
    if (result.triggeredFreeSpins) {
      setState((s) => ({ ...s, phase: 'freeIntro', freeSpins: null, freeSpinsWin: 0 }));
      return;
    }

    // 3. Bonus de seleccion de cofres.
    if (result.triggeredChestBonus) {
      setState((s) => ({ ...s, phase: 'bonus' }));
      return;
    }

    // 4. El jackpot progresivo puede saltar en cualquier tirada.
    // Proporcional a la apuesta: quien arriesga mas tiene mas opciones, que es
    // como funciona un jackpot progresivo de verdad.
    const jackpotChance = (result.bet / 1000) * JACKPOT_CHANCE_PER_1000_BET;
    if (systemRng() < jackpotChance) {
      const amount = player.get().jackpot;
      player.recordExtraWin(amount, 'jackpot');
      player.resetJackpot();
      recordEvent({ kind: 'jackpot', amount });
      setState((s) => ({ ...s, phase: 'celebrating', jackpotHit: amount, tier: 'epic' }));
      later(() => {
        setState((s) => ({ ...s, phase: 'idle', jackpotHit: 0 }));
      }, TIMING.celebration.epic);
      return;
    }

    // 5. Fin de la tirada: vuelta a la calma (y al autoplay si esta activo).
    setState((s) => ({ ...s, phase: 'idle' }));
  };

  // -------------------------------------------------------------------------
  //  Autoplay
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (state.phase !== 'idle' || !state.autoplay) return;
    if (state.autoplayLeft <= 0) {
      setState((s) => ({ ...s, autoplay: null }));
      return;
    }
    if (player.get().credits < bet) {
      setState((s) => ({ ...s, autoplay: null, autoplayLeft: 0 }));
      return;
    }
    // Condiciones de parada configurables.
    const cfg = state.autoplay;
    if (cfg.stopOnBigWin && (state.tier === 'mega' || state.tier === 'epic')) {
      setState((s) => ({ ...s, autoplay: null, autoplayLeft: 0 }));
      return;
    }

    const id = setTimeout(() => {
      setState((s) => ({ ...s, autoplayLeft: s.autoplayLeft - 1 }));
      runSpin(false, null);
    }, TIMING.autoplayGap) as unknown as number;
    timers.current.push(id);
    return () => clearTimeout(id);
  }, [state.phase, state.autoplay, state.autoplayLeft, state.tier, bet, runSpin]);

  // El autoplay se corta solo si empieza un bonus y asi lo pidio el jugador.
  useEffect(() => {
    if (!state.autoplay?.stopOnBonus) return;
    if (state.phase === 'freeIntro' || state.phase === 'bonus') {
      setState((s) => ({ ...s, autoplay: null, autoplayLeft: 0 }));
    }
  }, [state.phase, state.autoplay]);

  // -------------------------------------------------------------------------
  //  API publica
  // -------------------------------------------------------------------------
  const doSpin = useCallback(() => {
    if (stateRef.current.phase !== 'idle') return;
    if (player.get().credits < bet) return;
    clearTimers();
    runSpin(false, null);
  }, [bet, clearTimers, runSpin]);

  const startFreeSpins = useCallback(() => {
    const session = createFreeSpins();
    setState((s) => ({ ...s, freeSpins: session, freeSpinsWin: 0, sticky: [] }));
    later(() => runSpin(true, session), 260);
  }, [later, runSpin]);

  const closeFreeOutro = useCallback(() => {
    setState((s) => ({ ...s, phase: 'idle', freeSpins: null, sticky: [] }));
  }, []);

  const finishBonus = useCallback(
    (prize: number) => {
      player.recordExtraWin(prize, 'bonus');
      recordEvent({ kind: 'chestBonus', prize, bet });
      setState((s) => ({ ...s, phase: 'idle' }));
    },
    [bet],
  );

  const skipPresentation = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'presenting' && s.phase !== 'celebrating') return;
    clearTimers();
    if (s.result) afterCelebration(s.result, s.freeSpins !== null, s.freeSpins);
  }, [clearTimers]);

  const startAutoplay = useCallback((config: AutoplayConfig) => {
    setState((s) => ({ ...s, autoplay: config, autoplayLeft: config.spins }));
  }, []);

  const stopAutoplay = useCallback(() => {
    setState((s) => ({ ...s, autoplay: null, autoplayLeft: 0 }));
  }, []);

  const canSpin = state.phase === 'idle' && playerState.credits >= bet;

  return useMemo(
    () => ({
      ...state,
      bet,
      canSpin,
      doSpin,
      startAutoplay,
      stopAutoplay,
      skipPresentation,
      startFreeSpins,
      closeFreeOutro,
      finishBonus,
    }),
    [
      state,
      bet,
      canSpin,
      doSpin,
      startAutoplay,
      stopAutoplay,
      skipPresentation,
      startFreeSpins,
      closeFreeOutro,
      finishBonus,
    ],
  );
}

/** Cuantas tiradas gratis quedan, para pintarlo en la interfaz. */
export const freeSpinsLeft = (session: FreeSpinsSession | null): number =>
  session ? remainingSpins(session) : 0;
