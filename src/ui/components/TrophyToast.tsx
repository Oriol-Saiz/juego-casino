import { memo } from 'react';
import { dismissToast, useToasts, type Toast } from '@/state/progression';
import { useT } from '@/i18n/useT';

/**
 * TROFEOS DESLIZANTES
 *
 * Entran por la derecha, se quedan un momento y se van solos. Se apilan sin
 * empujar nada de la interfaz porque van en una capa fija: un aviso no debe
 * mover los botones justo cuando el jugador va a pulsarlos.
 */

const ICONS: Record<Toast['kind'], string> = {
  achievement: '🏆',
  mission: '◎',
  levelUp: '★',
  unlock: '✦',
};

function ToastCard({ toast }: { toast: Toast }) {
  const t = useT();

  const heading =
    toast.kind === 'achievement'
      ? t('achievements.new')
      : toast.kind === 'mission'
        ? t('missions.completed')
        : toast.kind === 'levelUp'
          ? t('level.up', { level: toast.title })
          : t('level.reward', { reward: '' });

  return (
    <button
      type="button"
      onClick={() => dismissToast(toast.id)}
      className="glass slide-in-right pointer-events-auto flex w-72 items-center gap-3 rounded-xl border-l-4 px-3 py-2.5 text-left animate-slide-in-right"
      style={{ borderLeftColor: toast.color, boxShadow: `0 0 22px ${toast.color}44` }}
    >
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg"
        style={{ background: `${toast.color}22`, color: toast.color }}
      >
        {ICONS[toast.kind]}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className="block font-body text-[10px] uppercase tracking-widest"
          style={{ color: toast.color }}
        >
          {heading}
        </span>
        <span className="block truncate font-deco text-base uppercase tracking-wide text-chrome-light">
          {toast.kind === 'levelUp' ? t('ui.level') : toast.title}
        </span>
        {toast.subtitle && (
          <span className="block truncate font-body text-[11px] text-chrome-mid">
            {toast.subtitle}
          </span>
        )}
      </span>
    </button>
  );
}

export const TrophyToasts = memo(function TrophyToasts() {
  const { queue } = useToasts();
  if (queue.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-2 top-16 z-[70] flex flex-col gap-2 sm:right-4">
      {queue.slice(0, 4).map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </div>
  );
});
