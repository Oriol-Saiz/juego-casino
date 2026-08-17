import { useMemo } from 'react';
import { MACHINES } from '@/data/machines';
import { player, usePlayer } from '@/state/playerStore';
import { useSlotGame } from '@/state/useSlotGame';
import { ReelFrame } from '../components/ReelFrame';
import { BetControls } from '../components/BetControls';
import { CreditCounter } from '../components/CreditCounter';
import { useT } from '@/i18n/useT';
import { countUpDuration } from '@/engine/schedule';
import { freeSpinsLeft } from '@/state/useSlotGame';
import { nextMultiplier } from '@/engine/freeSpins';

/**
 * LA PANTALLA DE LA TRAGAPERRAS
 *
 * Junta el mueble con los rodillos, el marcador de premio y los controles. La
 * presentacion de premios y las celebraciones se enganchan como capas encima del
 * cristal.
 */

export interface SlotScreenProps {
  game: ReturnType<typeof useSlotGame>;
}

export function SlotScreen({ game }: SlotScreenProps) {
  const t = useT();
  const state = usePlayer();
  const machine = MACHINES[state.machine];

  // Casillas que hay que resaltar: solo mientras se presentan los premios.
  const highlight = useMemo(() => {
    const map = new Map<number, Set<number>>();
    if (game.phase !== 'presenting' && game.phase !== 'celebrating') return map;
    const evaluation = game.result?.evaluation;
    if (!evaluation) return map;

    const add = (reel: number, row: number) => {
      if (!map.has(reel)) map.set(reel, new Set());
      map.get(reel)!.add(row);
    };
    for (const win of evaluation.lineWins) for (const p of win.positions) add(p.reel, p.row);
    for (const p of evaluation.scatter?.positions ?? []) add(p.reel, p.row);
    return map;
  }, [game.phase, game.result]);

  const inFreeSpins = game.freeSpins !== null;
  const spinning = game.phase === 'spinning';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-3 px-2 py-2 sm:px-4">
      {/* Rotulo de la maquina */}
      <div className="flex items-baseline justify-between px-1">
        <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-magenta text-neon-soft sm:text-3xl">
          {t(machine.nameKey as 'machine.neon.name')}
        </h1>
        <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
          {t(machine.taglineKey as 'machine.neon.tagline')}
        </span>
      </div>

      {/* Estado de las tiradas gratis */}
      {inFreeSpins && game.freeSpins && (
        <div className="glass flex items-center justify-between rounded-xl border-neon-gold/40 px-4 py-2">
          <span className="font-deco text-lg uppercase tracking-widest text-neon-gold text-neon-soft">
            {t('free.title')}
          </span>
          <span className="font-mono text-sm text-neon-cyan">
            {t('free.remaining', { n: freeSpinsLeft(game.freeSpins) })}
          </span>
          <span className="font-mono text-sm text-neon-gold">
            {t('free.multiplier', { n: nextMultiplier(game.freeSpins) })}
          </span>
          <CreditCounter
            value={game.freeSpinsWin}
            duration={500}
            className="text-sm text-neon-lime"
          />
        </div>
      )}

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
      />

      {/* Marcador de premio */}
      <div className="glass flex h-14 items-center justify-center rounded-xl">
        {game.win > 0 ? (
          <div className="flex items-baseline gap-3">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('ui.win')}
            </span>
            <CreditCounter
              value={game.win}
              duration={countUpDuration(game.win, game.bet)}
              className="text-3xl text-neon-lime text-neon"
            />
            {game.result && game.result.multiplier > 1 && (
              <span className="font-mono text-sm text-neon-gold">x{game.result.multiplier}</span>
            )}
          </div>
        ) : (
          <span className="font-body text-xs uppercase tracking-[0.3em] text-chrome-dark">
            {spinning ? t('ui.spinning') : `${t('ui.lines')} · ${t.n(game.bet)} ${t('common.credits')}`}
          </span>
        )}
      </div>

      <BetControls
        betIndex={state.betIndex}
        onBetIndex={player.setBetIndex}
        credits={state.credits}
        canSpin={game.canSpin}
        spinning={spinning}
        turbo={state.turbo}
        onToggleTurbo={() => player.toggle('turbo')}
        onSpin={game.doSpin}
        autoplay={game.autoplay}
        autoplayLeft={game.autoplayLeft}
        onStartAutoplay={game.startAutoplay}
        onStopAutoplay={game.stopAutoplay}
        freeSpinsMode={inFreeSpins}
        disabled={game.phase !== 'idle' && game.phase !== 'presenting'}
      />
    </div>
  );
}
