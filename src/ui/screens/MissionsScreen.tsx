import { useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { useT } from '@/i18n/useT';
import { usePlayer } from '@/state/playerStore';
import { achievementViews, claimMission, missionViews } from '@/state/progression';
import { ACHIEVEMENTS, TIER_COLORS } from '@/data/achievements';
import { msUntilTomorrow } from '@/data/missions';
import { formatClock } from '@/i18n';

/**
 * MISIONES Y LOGROS
 *
 * Dos pestanas en la misma pantalla: lo que puedes hacer hoy y lo que ya has
 * hecho. Los logros bloqueados se ven, con su condicion: saber que hay por
 * conseguir es la mitad de la gracia.
 */

export function MissionsScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const [tab, setTab] = useState<'missions' | 'achievements'>('missions');

  const missions = missionViews(state.missions, state.locale);
  const achievements = achievementViews(state.achievements);
  const unlockedCount = achievements.filter((a) => a.unlockedAt !== null).length;
  const resetIn = msUntilTomorrow();
  const hours = Math.floor(resetIn / 3_600_000);

  return (
    <div className="mx-auto w-full max-w-2xl px-3 py-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-2">
          <NeonButton
            tone={tab === 'missions' ? 'cyan' : 'ghost'}
            active={tab === 'missions'}
            onClick={() => setTab('missions')}
          >
            {t('missions.title')}
          </NeonButton>
          <NeonButton
            tone={tab === 'achievements' ? 'gold' : 'ghost'}
            active={tab === 'achievements'}
            onClick={() => setTab('achievements')}
          >
            {t('achievements.title')}
          </NeonButton>
        </div>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      {tab === 'missions' && (
        <>
          <div className="mb-3 font-body text-xs uppercase tracking-widest text-chrome-mid">
            {t('missions.resetsIn', {
              time: hours >= 1 ? `${hours} h` : formatClock(resetIn),
            })}
          </div>

          <div className="space-y-3">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`glass rounded-xl px-4 py-3 transition-colors ${
                  m.complete && !m.claimed ? 'border-neon-cyan/60 shadow-neon-cyan' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-deco text-lg uppercase tracking-wide text-chrome-light">
                      {m.name}
                    </div>
                    <div className="font-body text-xs text-chrome-mid">{m.desc}</div>
                  </div>
                  {m.claimed ? (
                    <span className="shrink-0 font-body text-xs uppercase tracking-widest text-neon-lime">
                      ✓ {t('missions.completed')}
                    </span>
                  ) : m.complete ? (
                    <NeonButton
                      tone="cyan"
                      size="sm"
                      active
                      className="shrink-0"
                      onClick={() => claimMission(m.id)}
                    >
                      {t('missions.claim')}
                    </NeonButton>
                  ) : (
                    <span className="shrink-0 font-mono text-xs text-chrome-mid">
                      {t('missions.progress', {
                        current: t.n(m.progress),
                        target: t.n(m.target),
                      })}
                    </span>
                  )}
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-lime transition-[width] duration-500"
                    style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }}
                  />
                </div>

                <div className="mt-1.5 font-body text-[11px] text-neon-gold">
                  {t('missions.reward', { amount: t.n(m.reward) })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'achievements' && (
        <>
          <div className="mb-3 font-body text-xs uppercase tracking-widest text-chrome-mid">
            {t('achievements.unlocked', { n: unlockedCount, total: ACHIEVEMENTS.length })}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {achievements.map((a) => {
              const unlocked = a.unlockedAt !== null;
              const color = TIER_COLORS[a.tier];
              return (
                <div
                  key={a.id}
                  className={`glass flex items-center gap-3 rounded-xl px-3 py-2.5 ${
                    unlocked ? '' : 'opacity-45'
                  }`}
                  style={unlocked ? { borderColor: `${color}55` } : undefined}
                >
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg font-deco text-lg"
                    style={{
                      background: unlocked ? `${color}22` : 'rgba(255,255,255,0.05)',
                      color: unlocked ? color : '#4a5372',
                      boxShadow: unlocked ? `0 0 14px ${color}44` : undefined,
                    }}
                  >
                    {unlocked ? '🏆' : '🔒'}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-deco text-base uppercase tracking-wide text-chrome-light">
                      {a.name[state.locale]}
                    </span>
                    <span className="block font-body text-[11px] leading-snug text-chrome-mid">
                      {a.desc[state.locale]}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
