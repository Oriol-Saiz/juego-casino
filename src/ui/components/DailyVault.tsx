import { useEffect, useRef, useState } from 'react';
import { NeonButton } from './NeonButton';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { formatClock } from '@/i18n';
import { player, usePlayer } from '@/state/playerStore';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import {
  VAULT_PRIZES,
  canClaim,
  nextStreak,
  spinVault,
  waitMs,
  type VaultResult,
} from '@/engine/dailyVault';

/**
 * BOVEDA DIARIA
 *
 * Una rueda de 6 quesitos que gira y para en el premio. La rueda da varias
 * vueltas completas antes de frenar, con la misma curva de desaceleracion que
 * los rodillos, para que el juego entero se sienta de la misma mano.
 */

const SPIN_MS = 3200;
/** Vueltas enteras antes de empezar a frenar. */
const FULL_TURNS = 5;

const SLICE_COLORS = ['#22e8ff', '#b6ff3a', '#ffc73a', '#ff9f1c', '#ff2ea6', '#ffffff'];

export function DailyVault() {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [now, setNow] = useState(() => Date.now());
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<VaultResult | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const wait = waitMs(state.vaultLastAt, now);
  const ready = canClaim(state.vaultLastAt, now);
  const slice = 360 / VAULT_PRIZES.length;

  const spin = (): void => {
    if (!ready || spinning) return;
    setSpinning(true);
    setResult(null);

    const streak = nextStreak(state.vaultLastAt, state.vaultStreak);
    const outcome = spinVault(streak, systemRng);

    // La rueda para con el quesito ganador arriba del todo.
    const target = FULL_TURNS * 360 - outcome.index * slice - slice / 2;
    setAngle((a) => a + target);
    audio.rouletteBall(0.4);

    setTimeout(() => {
      player.addCredits(outcome.amount);
      player.claimVault(outcome.streak);
      setResult(outcome);
      setSpinning(false);
      audio.vaultOpen();
      particles.current?.coinRain(Math.min(70, 20 + Math.round(outcome.amount / 200)));
    }, SPIN_MS);
  };

  return (
    <section className="glass relative overflow-hidden rounded-xl px-4 py-3">
      <ParticleLayer ref={particles} />

      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-deco text-lg uppercase tracking-widest text-neon-violet">
          {t('vault.title')}
        </h2>
        {state.vaultStreak > 0 && (
          <span className="rounded-full bg-neon-violet/15 px-2 py-0.5 font-mono text-[11px] text-neon-violet">
            {t('vault.streak', { n: state.vaultStreak })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {/* La rueda */}
        <div className="relative h-28 w-28 shrink-0">
          {/* La aguja */}
          <span
            className="absolute left-1/2 top-0 z-10 -ml-1.5 border-x-[6px] border-t-[10px] border-x-transparent"
            style={{ borderTopColor: '#ffffff' }}
          />
          <div
            className="h-full w-full rounded-full border-2 border-white/15"
            style={{
              transform: `rotate(${angle}deg)`,
              transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.85, 0.15, 1)` : 'none',
              background: `conic-gradient(${VAULT_PRIZES.map(
                (_, i) =>
                  `${SLICE_COLORS[i]}55 ${i * slice}deg ${(i + 1) * slice}deg`,
              ).join(', ')})`,
            }}
          >
            {VAULT_PRIZES.map((prize, i) => (
              <span
                key={prize}
                className="absolute left-1/2 top-1/2 origin-left font-mono text-[9px] text-white/90"
                style={{
                  transform: `rotate(${i * slice + slice / 2 - 90}deg) translateX(22px)`,
                }}
              >
                {prize >= 1000 ? `${prize / 1000}k` : prize}
              </span>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {result ? (
            <div className="slam-in">
              <div className="font-deco text-xl font-black uppercase tracking-wide text-neon-gold">
                {t('vault.won', { amount: t.n(result.amount) })}
              </div>
              <p className="font-body text-[11px] text-chrome-mid">
                {t('vault.streak', { n: result.streak })}
              </p>
            </div>
          ) : (
            <p className="mb-2 font-body text-[11px] text-chrome-mid">{t('vault.streakNote')}</p>
          )}

          <div className="mt-2">
            {ready ? (
              <NeonButton tone="violet" active onClick={spin} disabled={spinning}>
                {t('vault.spin')}
              </NeonButton>
            ) : (
              <span className="font-body text-[12px] text-chrome-dark">
                {t('vault.wait', { time: formatClock(wait) })}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
