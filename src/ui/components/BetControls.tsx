import { memo, useState } from 'react';
import { BET_LEVELS } from '@/engine/config';
import { NeonButton } from './NeonButton';
import { useT } from '@/i18n/useT';
import type { AutoplayConfig } from '@/state/useSlotGame';

/**
 * LOS CONTROLES
 *
 * La palanca (el boton de girar) es el elemento mas grande de la pantalla, como
 * en una maquina de verdad. Todo lo demas se ordena a su alrededor.
 */

export interface BetControlsProps {
  betIndex: number;
  onBetIndex: (index: number) => void;
  credits: number;
  canSpin: boolean;
  spinning: boolean;
  turbo: boolean;
  onToggleTurbo: () => void;
  onSpin: () => void;
  autoplay: AutoplayConfig | null;
  autoplayLeft: number;
  onStartAutoplay: (config: AutoplayConfig) => void;
  onStopAutoplay: () => void;
  freeSpinsMode: boolean;
  disabled?: boolean;
}

const AUTOPLAY_OPTIONS = [10, 25, 50, 100];

export const BetControls = memo(function BetControls({
  betIndex,
  onBetIndex,
  credits,
  canSpin,
  spinning,
  turbo,
  onToggleTurbo,
  onSpin,
  autoplay,
  autoplayLeft,
  onStartAutoplay,
  onStopAutoplay,
  freeSpinsMode,
  disabled = false,
}: BetControlsProps) {
  const t = useT();
  const [autoOpen, setAutoOpen] = useState(false);
  const [stopOnBonus, setStopOnBonus] = useState(true);
  const [stopOnBigWin, setStopOnBigWin] = useState(false);

  const bet = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const maxIndex = BET_LEVELS.length - 1;
  const lockedByFreeSpins = freeSpinsMode || disabled;

  return (
    <div className="relative">
      {/* Panel de autoplay */}
      {autoOpen && !autoplay && (
        <div className="glass absolute bottom-full left-0 right-0 z-30 mb-2 rounded-xl p-4">
          <div className="mb-3 font-deco text-sm uppercase tracking-widest text-neon-cyan">
            {t('ui.autoplay')}
          </div>
          <div className="mb-3 grid grid-cols-4 gap-2">
            {AUTOPLAY_OPTIONS.map((n) => (
              <NeonButton
                key={n}
                tone="cyan"
                size="sm"
                onClick={() => {
                  onStartAutoplay({ spins: n, stopOnBonus, stopOnBigWin });
                  setAutoOpen(false);
                }}
              >
                {n}
              </NeonButton>
            ))}
          </div>
          <label className="mb-2 flex items-center justify-between text-xs text-chrome-mid">
            {t('ui.autoplayUntilBonus')}
            <input
              type="checkbox"
              checked={stopOnBonus}
              onChange={(e) => setStopOnBonus(e.target.checked)}
              className="h-4 w-4 accent-neon-cyan"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-chrome-mid">
            {t('ui.autoplayWinLimit')} (MEGA WIN)
            <input
              type="checkbox"
              checked={stopOnBigWin}
              onChange={(e) => setStopOnBigWin(e.target.checked)}
              className="h-4 w-4 accent-neon-cyan"
            />
          </label>
          <NeonButton size="sm" className="mt-3 w-full" onClick={() => setAutoOpen(false)}>
            {t('nav.close')}
          </NeonButton>
        </div>
      )}

      <div className="flex items-end gap-2 sm:gap-3">
        {/* Apuesta */}
        <div className="glass flex-1 rounded-xl px-3 py-2">
          <div className="mb-1 font-body text-[10px] uppercase tracking-widest text-chrome-mid">
            {t('ui.bet')} · {t('ui.lines')}
          </div>
          <div className="flex items-center gap-2">
            <NeonButton
              size="sm"
              tone="ghost"
              disabled={betIndex === 0 || lockedByFreeSpins}
              onClick={() => onBetIndex(Math.max(0, betIndex - 1))}
              aria-label="menos"
            >
              −
            </NeonButton>
            <div className="flex-1 text-center font-mono text-lg text-neon-gold text-neon-soft">
              {t.n(bet)}
            </div>
            <NeonButton
              size="sm"
              tone="ghost"
              disabled={betIndex === maxIndex || lockedByFreeSpins}
              onClick={() => onBetIndex(Math.min(maxIndex, betIndex + 1))}
              aria-label="mas"
            >
              +
            </NeonButton>
          </div>
          <NeonButton
            size="sm"
            tone="gold"
            active
            className="mt-2 w-full"
            disabled={betIndex === maxIndex || lockedByFreeSpins}
            onClick={() => onBetIndex(maxIndex)}
          >
            {t('ui.maxBet')}
          </NeonButton>
        </div>

        {/* La palanca */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={autoplay ? onStopAutoplay : onSpin}
            disabled={!autoplay && (!canSpin || lockedByFreeSpins)}
            className={`no-select relative grid h-24 w-24 place-items-center rounded-full border-4 transition-all
              duration-150 active:scale-95 disabled:opacity-40 sm:h-28 sm:w-28
              ${
                autoplay
                  ? 'border-red-400 bg-red-500/20 shadow-[0_0_30px_#ef4444aa]'
                  : 'border-neon-magenta bg-neon-magenta/15 shadow-[0_0_30px_#ff2ea6aa,inset_0_0_25px_#ff2ea644]'
              }`}
          >
            <span className="absolute inset-1.5 rounded-full border border-white/20" />
            <span
              className={`font-deco text-lg font-black uppercase tracking-wider ${
                autoplay ? 'text-red-200' : 'text-white'
              } text-neon`}
            >
              {autoplay ? t('ui.autoplayStop') : spinning ? t('ui.spinning') : t('ui.spin')}
            </span>
            {autoplay && (
              <span className="absolute -bottom-1 rounded-full bg-void-900 px-2 font-mono text-[10px] text-red-200">
                {autoplayLeft}
              </span>
            )}
          </button>
          {credits < bet && !freeSpinsMode && (
            <span className="font-body text-[10px] uppercase tracking-widest text-red-300">
              {t('ui.noCredits')}
            </span>
          )}
        </div>

        {/* Turbo y autoplay */}
        <div className="flex w-20 flex-col gap-2 sm:w-24">
          <NeonButton
            tone="cyan"
            size="sm"
            active={turbo}
            onClick={onToggleTurbo}
            className="w-full"
          >
            ⚡ {t('ui.turbo')}
          </NeonButton>
          <NeonButton
            tone="cyan"
            size="sm"
            active={autoplay !== null}
            disabled={lockedByFreeSpins}
            onClick={() => (autoplay ? onStopAutoplay() : setAutoOpen((v) => !v))}
            className="w-full"
          >
            ↻ {autoplay ? t('ui.autoplayRemaining', { n: autoplayLeft }) : t('ui.autoplay')}
          </NeonButton>
        </div>
      </div>
    </div>
  );
});
