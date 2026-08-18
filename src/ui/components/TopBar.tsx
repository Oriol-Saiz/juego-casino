import { memo } from 'react';
import { CreditCounter } from './CreditCounter';
import { NeonButton } from './NeonButton';
import { useT } from '@/i18n/useT';
import { LOCALES, LOCALE_LABELS } from '@/i18n';
import { player, refillWaitMs, xpProgress, type PlayerState } from '@/state/playerStore';
import { formatClock } from '@/i18n';
import { BET_LEVELS, REFILL_AMOUNT, RTP_TARGET } from '@/engine/config';

/**
 * LA BARRA SUPERIOR
 *
 * Creditos, nivel y jackpot siempre visibles. El RTP tambien: no esta escondido
 * en un submenu, esta en la barra principal del juego.
 */

export interface TopBarProps {
  state: PlayerState;
  onNavigate: (screen: 'lobby' | 'stats' | 'paytable' | 'missions' | 'achievements') => void;
  jackpot: number;
  refillNow: number;
  onRefill: () => void;
}

export const TopBar = memo(function TopBar({
  state,
  onNavigate,
  jackpot,
  refillNow,
  onRefill,
}: TopBarProps) {
  const t = useT();
  const xp = xpProgress(state);
  const wait = refillWaitMs(state, refillNow);
  const needsRefill = state.credits < BET_LEVELS[0];

  return (
    <header className="relative z-20 flex flex-wrap items-center gap-2 px-2 pt-2 sm:gap-3 sm:px-4">
      {/* Creditos */}
      <div className="glass flex items-center gap-2 rounded-xl px-3 py-1.5">
        <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
          {t('ui.credits')}
        </span>
        <CreditCounter
          value={state.credits}
          duration={520}
          className="text-lg text-neon-gold text-neon-soft"
        />
      </div>

      {/* Nivel y XP */}
      <button
        type="button"
        onClick={() => onNavigate('achievements')}
        className="glass group flex items-center gap-2 rounded-xl px-3 py-1.5 text-left"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full border border-neon-cyan/60 bg-neon-cyan/10 font-mono text-xs text-neon-cyan">
          {state.level}
        </span>
        <span className="hidden sm:block">
          <span className="block font-body text-[10px] uppercase tracking-widest text-chrome-mid">
            {t('ui.level')}
          </span>
          <span className="block h-1 w-20 overflow-hidden rounded-full bg-white/10">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-magenta transition-[width] duration-500"
              style={{ width: `${xp.ratio * 100}%` }}
            />
          </span>
        </span>
      </button>

      {/* Jackpot */}
      <div className="glass hidden items-center gap-2 rounded-xl px-3 py-1.5 sm:flex">
        <span className="font-body text-[10px] uppercase tracking-widest text-neon-violet">
          {t('ui.jackpot')}
        </span>
        <CreditCounter value={jackpot} duration={400} className="text-sm text-neon-violet" />
      </div>

      <div className="flex-1" />

      {/* Recarga de rescate */}
      {needsRefill && (
        <NeonButton
          tone={wait === 0 ? 'gold' : 'ghost'}
          size="sm"
          active={wait === 0}
          disabled={wait > 0}
          onClick={onRefill}
        >
          {wait === 0
            ? t('ui.refill', { amount: t.n(REFILL_AMOUNT) })
            : t('ui.refillWait', { time: formatClock(wait) })}
        </NeonButton>
      )}

      {/* Accesos */}
      <div className="flex items-center gap-1.5">
        <NeonButton size="sm" onClick={() => onNavigate('missions')} title={t('nav.missions')}>
          ◎
        </NeonButton>
        <NeonButton size="sm" onClick={() => onNavigate('paytable')} title={t('nav.paytable')}>
          ☰
        </NeonButton>
        <NeonButton size="sm" onClick={() => onNavigate('stats')} title={t('nav.stats')}>
          {t.pct(RTP_TARGET, 0)}
        </NeonButton>
        {/* Dos botones distintos: la musica y los efectos se silencian aparte.
            Antes habia uno solo y solo apagaba los efectos: la musica seguia
            sonando por mucho que lo pulsaras. */}
        <NeonButton
          size="sm"
          active={state.music}
          tone={state.music ? 'violet' : 'ghost'}
          onClick={() => player.toggle('music')}
          title={state.music ? t('ui.musicOff') : t('ui.musicOn')}
        >
          <span className={state.music ? '' : 'opacity-50 line-through'}>♫</span>
        </NeonButton>
        <NeonButton
          size="sm"
          active={state.sound}
          tone={state.sound ? 'cyan' : 'ghost'}
          onClick={() => player.toggle('sound')}
          title={state.sound ? t('ui.soundOff') : t('ui.soundOn')}
        >
          <span className={state.sound ? '' : 'opacity-50 line-through'}>♪</span>
        </NeonButton>
        <NeonButton
          size="sm"
          onClick={() => {
            const next = LOCALES[(LOCALES.indexOf(state.locale) + 1) % LOCALES.length]!;
            player.setLocale(next);
          }}
          title={t('ui.language')}
        >
          {LOCALE_LABELS[state.locale]}
        </NeonButton>
        <NeonButton size="sm" onClick={() => onNavigate('lobby')} title={t('nav.lobby')}>
          ⌂
        </NeonButton>
      </div>
    </header>
  );
});
