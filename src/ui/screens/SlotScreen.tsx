import { useEffect, useMemo, useRef, useState } from 'react';
import { MACHINES } from '@/data/machines';
import { player, usePlayer } from '@/state/playerStore';
import { useSlotGame, freeSpinsLeft } from '@/state/useSlotGame';
import { ReelFrame } from '../components/ReelFrame';
import { BetControls } from '../components/BetControls';
import { CreditCounter } from '../components/CreditCounter';
import { WinLines } from '../components/WinLines';
import { WinCelebration } from '../components/WinCelebration';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useScreenShake } from '@/ui/effects/useScreenShake';
import { useT } from '@/i18n/useT';
import { countUpDuration } from '@/engine/schedule';
import { nextMultiplier } from '@/engine/freeSpins';
import { REELS, ROWS, TIMING } from '@/engine/config';
import { audio } from '@/audio/AudioEngine';
import { SYMBOLS } from '@/data/symbols';
import { ChestBonusScreen } from './ChestBonusScreen';
import { FreeSpinsIntro, FreeSpinsOutro } from './FreeSpinsOverlay';
import { scatterSymbolOf } from '@/engine/spin';

/**
 * ---------------------------------------------------------------------------
 *  LA PANTALLA DE LA TRAGAPERRAS
 * ---------------------------------------------------------------------------
 *  Aqui se orquesta todo el "juice": el sonido de cada rodillo al parar, la
 *  anticipacion, las lineas que se dibujan una a una, las monedas que salen de
 *  los simbolos ganadores, la sacudida de pantalla y la celebracion.
 *
 *  Los efectos se enganchan a los MISMOS tiempos que ya calculo el motor
 *  (schedule), no a temporizadores paralelos. Por eso el sonido cae siempre
 *  clavado con la imagen.
 * ---------------------------------------------------------------------------
 */

export interface SlotScreenProps {
  game: ReturnType<typeof useSlotGame>;
}

export function SlotScreen({ game }: SlotScreenProps) {
  const t = useT();
  const state = usePlayer();
  const machine = MACHINES[state.machine];
  const particles = useRef<ParticleLayerHandle>(null);
  const { ref: shakeRef, shake } = useScreenShake<HTMLDivElement>();

  /** Linea que se esta repasando en el ciclo, o null para "todas a la vez". */
  const [spotlight, setSpotlight] = useState<number | null>(null);
  const [cycleKey, setCycleKey] = useState(0);

  const inFreeSpins = game.freeSpins !== null;
  const spinning = game.phase === 'spinning';
  /**
   * Los premios se siguen ensenando cuando la tirada ya ha terminado: una
   * maquina real no borra las lineas ganadoras hasta que vuelves a girar, y
   * verlas desaparecer de golpe deja al jugador sin saber por que ha cobrado.
   */
  const showingWins = !spinning && game.win > 0 && game.result !== null;

  // -------------------------------------------------------------------------
  //  Sonido sincronizado con el calendario de paradas
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (game.spinId === 0 || !game.schedule) return;
    const { schedule, result } = game;

    audio.lever();
    audio.spinLoop(true);

    const timers: number[] = [];
    const at = (fn: () => void, when: number) =>
      timers.push(setTimeout(fn, Math.max(0, when - performance.now())) as unknown as number);

    const settle = TIMING.reelSettle * (state.turbo ? TIMING.turboFactor : 1);

    schedule.stopAt.forEach((stopTime, reel) => {
      // El golpe suena cuando el rodillo ya ha frenado, no cuando empieza.
      at(() => {
        audio.reelStop(reel);
        if (reel === REELS - 1) audio.spinLoop(false);
      }, stopTime + settle * 0.55);
    });

    // Barrido de tension justo antes del rodillo con anticipacion.
    if (result?.anticipationFrom != null) {
      at(() => audio.anticipation(), schedule.stopAt[result.anticipationFrom]! - 900);
    }

    return () => {
      for (const id of timers) clearTimeout(id);
      audio.spinLoop(false);
    };
  }, [game.spinId, game.schedule, game.result, state.turbo]);

  // -------------------------------------------------------------------------
  //  Presentacion de premios: monedas, shake, lineas y sonido
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (game.phase !== 'presenting') return;
    const result = game.result;
    if (!result) return;

    if (result.totalWin <= 0) {
      audio.noWin();
      setSpotlight(null);
      return;
    }

    shake(game.tier);

    // Monedas saliendo de cada simbolo premiado, en coordenadas del cristal.
    const p = particles.current;
    if (p) {
      const seen = new Set<string>();
      for (const win of result.evaluation.lineWins) {
        for (const pos of win.positions) {
          const key = `${pos.reel}:${pos.row}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const nx = (pos.reel + 0.5) / REELS;
          const ny = (pos.row + 0.5) / ROWS;
          const color = SYMBOLS[win.symbol]?.color;
          p.burstAt('sparks', nx, ny, 8, color ? [color, '#ffffff'] : undefined);
        }
      }
      // Las monedas salen del centro, hacia arriba.
      p.burstAt('coins', 0.5, 0.72, Math.min(40, 10 + result.evaluation.lineWins.length * 5));
    }

    // Wild expansivo: tiene su propio sonido y su propio destello.
    if (result.expandedReels.length > 0) {
      audio.wildExpand();
      for (const reel of result.expandedReels) {
        p?.burstAt('sparks', (reel + 0.5) / REELS, 0.5, 14, ['#b6ff3a', '#ffffff']);
      }
    }

    if (result.scatterCount >= 3) audio.scatterHit(result.scatterCount);

    setSpotlight(null);
    setCycleKey((k) => k + 1);
  }, [game.phase, game.result, game.tier, shake]);

  /**
   * Repaso de lineas una a una. Primero se ven todas juntas y luego se van
   * destacando en ciclo, que es como lo hacen las maquinas de verdad: informa
   * sin aburrir. El ciclo sigue girando mientras la maquina espera.
   */
  useEffect(() => {
    if (!showingWins) return;
    const wins = game.result?.evaluation.lineWins ?? [];
    if (wins.length === 0) return;

    let index = 0;
    const step = setInterval(() => {
      const win = wins[index % wins.length]!;
      setSpotlight(win.line);
      setCycleKey((k) => k + 1);
      audio.lineWin(index);
      index++;
    }, TIMING.linePresent) as unknown as number;

    return () => clearInterval(step);
  }, [showingWins, game.result]);

  // Al volver a girar se limpia todo lo que hubiera en pantalla.
  useEffect(() => {
    if (game.phase !== 'spinning') return;
    setSpotlight(null);
    particles.current?.clear();
  }, [game.phase, game.spinId]);

  // -------------------------------------------------------------------------
  //  Casillas resaltadas
  // -------------------------------------------------------------------------
  const highlight = useMemo(() => {
    const map = new Map<number, Set<number>>();
    if (!showingWins) return map;
    const evaluation = game.result?.evaluation;
    if (!evaluation) return map;

    const add = (reel: number, row: number) => {
      if (!map.has(reel)) map.set(reel, new Set());
      map.get(reel)!.add(row);
    };

    // Si se esta destacando una linea concreta, solo brillan sus simbolos.
    const lines =
      spotlight === null
        ? evaluation.lineWins
        : evaluation.lineWins.filter((w) => w.line === spotlight);
    for (const win of lines) for (const pos of win.positions) add(pos.reel, pos.row);
    if (spotlight === null) {
      for (const pos of evaluation.scatter?.positions ?? []) add(pos.reel, pos.row);
    }
    return map;
  }, [showingWins, game.result, spotlight]);

  const winLines = showingWins ? (game.result?.evaluation.lineWins ?? []) : [];

  return (
    <div
      ref={shakeRef}
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-3 px-2 py-2 sm:px-4"
    >
      {/* Rotulo de la maquina */}
      <div className="flex items-baseline justify-between px-1">
        <h1
          className="font-deco text-2xl font-black uppercase tracking-wider text-neon-soft sm:text-3xl"
          style={{ color: machine.palette.primary }}
        >
          {t(machine.nameKey as 'machine.neon.name')}
        </h1>
        <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
          {t(machine.taglineKey as 'machine.neon.tagline')}
        </span>
      </div>

      {/* Estado de las tiradas gratis */}
      {inFreeSpins && game.freeSpins && (
        <div className="glass flex items-center justify-between gap-2 rounded-xl border-neon-gold/40 px-4 py-2">
          <span className="font-deco text-base uppercase tracking-widest text-neon-gold text-neon-soft sm:text-lg">
            {t('free.title')}
          </span>
          <span className="font-mono text-xs text-neon-cyan sm:text-sm">
            {t('free.remaining', { n: freeSpinsLeft(game.freeSpins) })}
          </span>
          <span className="font-mono text-xs text-neon-gold sm:text-sm">
            {t('free.multiplier', { n: nextMultiplier(game.freeSpins) })}
          </span>
          <CreditCounter
            value={game.freeSpinsWin}
            duration={500}
            className="text-xs text-neon-lime sm:text-sm"
          />
        </div>
      )}

      <div className="relative">
        <ReelFrame
          strips={machine.math.strips}
          result={game.result}
          schedule={game.schedule}
          spinId={game.spinId}
          turbo={state.turbo}
          highlight={highlight}
          sticky={game.sticky}
          palette={machine.palette}
          freeSpinsMode={inFreeSpins}
        >
          <WinLines wins={winLines} spotlight={spotlight} cycleKey={cycleKey} />
          <ParticleLayer ref={particles} />
        </ReelFrame>

        {/* Cartel de tiradas extra conseguidas dentro de la tanda */}
        {game.flash === 'retrigger' && (
          <div className="pointer-events-none absolute inset-0 z-40 grid place-items-center">
            <span className="slam-in font-deco text-5xl font-black uppercase tracking-wider text-neon-gold text-neon">
              {t('free.retrigger', { n: 5 })}
            </span>
          </div>
        )}
      </div>

      {/* Marcador de premio */}
      <div className="glass flex h-14 items-center justify-center rounded-xl">
        {game.win > 0 ? (
          <div className="flex items-baseline gap-3">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('ui.win')}
            </span>
            <span className="text-neon-lime text-neon">
              <CreditCounter
                value={game.win}
                duration={countUpDuration(game.win, game.bet)}
                onTick={(p) => audio.tick(p)}
                className="text-3xl"
              />
            </span>
            {game.result && game.result.multiplier > 1 && (
              <span className="font-mono text-sm text-neon-gold">x{game.result.multiplier}</span>
            )}
          </div>
        ) : (
          <span className="font-body text-xs uppercase tracking-[0.3em] text-chrome-dark">
            {spinning
              ? t('ui.spinning')
              : `${t('ui.lines')} · ${t.n(game.bet)} ${t('common.credits')}`}
          </span>
        )}
      </div>

      <BetControls
        betIndex={state.betIndex}
        onBetIndex={(index) => {
          audio.button();
          player.setBetIndex(index);
        }}
        credits={state.credits}
        canSpin={game.canSpin}
        spinning={spinning}
        turbo={state.turbo}
        onToggleTurbo={() => {
          audio.button();
          player.toggle('turbo');
        }}
        onSpin={game.doSpin}
        autoplay={game.autoplay}
        autoplayLeft={game.autoplayLeft}
        onStartAutoplay={game.startAutoplay}
        onStopAutoplay={game.stopAutoplay}
        freeSpinsMode={inFreeSpins}
        disabled={game.phase !== 'idle' && game.phase !== 'presenting'}
      />

      {/* Entrada de las tiradas gratis */}
      {game.phase === 'freeIntro' && game.result && (
        <FreeSpinsIntro
          scatterCount={game.result.scatterCount}
          scatterSymbol={scatterSymbolOf(machine.math)}
          onStart={game.startFreeSpins}
        />
      )}

      {/* Resumen al acabar la tanda */}
      {game.phase === 'freeOutro' && (
        <FreeSpinsOutro
          total={game.freeSpinsWin}
          spinsPlayed={game.freeSpins?.played ?? 0}
          bet={game.bet}
          onClose={game.closeFreeOutro}
        />
      )}

      {/* Bonus de cofres */}
      {game.phase === 'bonus' && (
        <ChestBonusScreen
          bet={game.bet}
          measuredRtp={machine.math.measuredRtp}
          onFinish={game.finishBonus}
        />
      )}

      {/* Celebracion a pantalla completa */}
      {game.phase === 'celebrating' && (
        <WinCelebration
          tier={game.tier}
          amount={game.jackpotHit > 0 ? game.jackpotHit : game.win}
          bet={game.bet}
          titleOverride={game.jackpotHit > 0 ? t('jackpot.hit') : undefined}
          onSkip={game.skipPresentation}
        />
      )}
    </div>
  );
}
