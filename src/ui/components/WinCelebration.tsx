import { memo, useEffect, useRef } from 'react';
import type { WinTier } from '@/engine/config';
import { TIMING } from '@/engine/config';
import { CreditCounter } from './CreditCounter';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { audio } from '@/audio/AudioEngine';
import { useT } from '@/i18n/useT';

/**
 * ---------------------------------------------------------------------------
 *  LA CELEBRACION
 * ---------------------------------------------------------------------------
 *  Escalado en cuatro niveles. La diferencia entre ellos no es solo el texto:
 *
 *   NICE WIN  -> cartel pequeno sobre el cristal, unas monedas
 *   BIG WIN   -> se oscurece la sala, cartel grande, confeti
 *   MEGA WIN  -> zoom, doble halo, lluvia de monedas y confeti a los lados
 *   EPIC WIN  -> toma completa de pantalla, brillo recorriendo el texto,
 *                lluvia continua de monedas y fanfarria de 6 acordes
 *
 *  El contador de creditos tarda mas cuanto mas gordo es el premio: el jugador
 *  tiene que tener tiempo de disfrutarlo.
 * ---------------------------------------------------------------------------
 */

const TIER_STYLE: Record<
  Exclude<WinTier, 'none' | 'small'>,
  {
    labelKey: 'win.nice' | 'win.big' | 'win.mega' | 'win.epic';
    color: string;
    accent: string;
    titleSize: string;
    amountSize: string;
    backdrop: string;
  }
> = {
  nice: {
    labelKey: 'win.nice',
    color: '#b6ff3a',
    accent: '#eaffc0',
    titleSize: 'text-4xl sm:text-5xl',
    amountSize: 'text-3xl sm:text-4xl',
    backdrop: 'bg-black/25',
  },
  big: {
    labelKey: 'win.big',
    color: '#22e8ff',
    accent: '#ffffff',
    titleSize: 'text-5xl sm:text-7xl',
    amountSize: 'text-4xl sm:text-5xl',
    backdrop: 'bg-black/60',
  },
  mega: {
    labelKey: 'win.mega',
    color: '#ff2ea6',
    accent: '#ffc73a',
    titleSize: 'text-6xl sm:text-8xl',
    amountSize: 'text-5xl sm:text-6xl',
    backdrop: 'bg-black/88',
  },
  epic: {
    labelKey: 'win.epic',
    color: '#ffc73a',
    accent: '#ff2ea6',
    titleSize: 'text-7xl sm:text-9xl',
    amountSize: 'text-6xl sm:text-7xl',
    backdrop: 'bg-black/95',
  },
};

export interface WinCelebrationProps {
  tier: WinTier;
  amount: number;
  bet: number;
  /** Texto alternativo al del nivel (jackpot, bonus...). */
  titleOverride?: string;
  onSkip?: () => void;
}

export const WinCelebration = memo(function WinCelebration({
  tier,
  amount,
  bet,
  titleOverride,
  onSkip,
}: WinCelebrationProps) {
  const t = useT();
  const particles = useRef<ParticleLayerHandle>(null);

  const level = tier === 'none' || tier === 'small' ? null : tier;
  const style = level ? TIER_STYLE[level] : null;
  const duration = level ? TIMING.celebration[level] : 0;

  useEffect(() => {
    if (!level) return;
    audio.fanfare(level);
    audio.duckMusic(0.3, duration / 1000);

    const p = particles.current;
    if (!p) return;

    // Cada nivel tiene su coreografia de particulas.
    const timers: number[] = [];
    const burst = (fn: () => void, delay: number) =>
      timers.push(setTimeout(fn, delay) as unknown as number);

    // Las monedas salen desde abajo para que no pasen por delante del importe.
    if (level === 'nice') {
      p.burstAt('coins', 0.5, 0.94, 20);
    } else if (level === 'big') {
      for (const nx of [0.3, 0.5, 0.7]) p.burstAt('confetti', nx, 0.2, 24);
      p.burstAt('coins', 0.5, 0.95, 30);
      burst(() => p.burstAt('coins', 0.25, 0.95, 20), 420);
      burst(() => p.burstAt('coins', 0.75, 0.95, 20), 700);
    } else if (level === 'mega') {
      for (const nx of [0.2, 0.4, 0.6, 0.8]) p.burstAt('confetti', nx, 0.18, 24);
      p.burstAt('stars', 0.5, 0.8, 16);
      burst(() => p.coinRain(45), 200);
      burst(() => p.burstAt('coins', 0.18, 0.96, 30), 500);
      burst(() => p.burstAt('coins', 0.82, 0.96, 30), 780);
      burst(() => p.coinRain(45), 1400);
    } else {
      // EPIC: lluvia continua durante toda la celebracion.
      for (const nx of [0.15, 0.32, 0.5, 0.68, 0.85]) p.burstAt('confetti', nx, 0.15, 26);
      p.burstAt('stars', 0.5, 0.85, 26);
      for (let i = 0; i < 9; i++) burst(() => p.coinRain(38), 150 + i * 480);
      burst(() => p.burstAt('coins', 0.12, 0.97, 34), 400);
      burst(() => p.burstAt('coins', 0.88, 0.97, 34), 650);
      burst(() => {
        for (const nx of [0.25, 0.5, 0.75]) p.burstAt('confetti', nx, 0.15, 30);
      }, 2200);
    }

    // Monedas sonando durante el recuento.
    const coinTimer = setInterval(() => audio.coin(Math.floor(Math.random() * 5)), 170);
    timers.push(coinTimer as unknown as number);
    const stopCoins = setTimeout(
      () => clearInterval(coinTimer),
      Math.min(2400, duration * 0.7),
    ) as unknown as number;
    timers.push(stopCoins);

    return () => {
      for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
      }
    };
  }, [level, duration]);

  if (!level || !style) return null;

  const isBigOrMore = tier !== 'nice';
  const multiplier = amount / Math.max(1, bet);

  return (
    <div
      className={`fixed inset-0 z-50 grid place-items-center ${style.backdrop} ${
        level === 'nice' ? 'backdrop-blur-[1px]' : level === 'big' ? 'backdrop-blur-sm' : 'backdrop-blur-md'
      }`}
      onClick={onSkip}
      role="presentation"
    >
      <ParticleLayer ref={particles} />

      {/* Rayos que salen del centro en los premios grandes */}
      {isBigOrMore && (
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[220vh] w-[220vw] -translate-x-1/2 -translate-y-1/2 opacity-25 animate-spin-slow"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${style.color} 6deg, transparent 14deg, transparent 30deg, ${style.color} 36deg, transparent 44deg, transparent 60deg, ${style.color} 66deg, transparent 74deg, transparent 90deg, ${style.color} 96deg, transparent 104deg, transparent 120deg, ${style.color} 126deg, transparent 134deg, transparent 150deg, ${style.color} 156deg, transparent 164deg, transparent 180deg, ${style.color} 186deg, transparent 194deg, transparent 210deg, ${style.color} 216deg, transparent 224deg, transparent 240deg, ${style.color} 246deg, transparent 254deg, transparent 270deg, ${style.color} 276deg, transparent 284deg, transparent 300deg, ${style.color} 306deg, transparent 314deg, transparent 330deg, ${style.color} 336deg, transparent 344deg)`,
          }}
        />
      )}

      <div className={`relative z-40 px-4 text-center ${tier === 'epic' ? 'zoom-pulse' : ''}`}>
        <h2
          className={`slam-in font-deco font-black uppercase leading-none tracking-wider ${style.titleSize}`}
          style={{
            color: style.color,
            textShadow: `0 3px 14px #000, 0 0 12px ${style.color}, 0 0 40px ${style.color}aa, 0 0 90px ${style.color}66`,
          }}
        >
          {titleOverride ?? t(style.labelKey)}
        </h2>

        {/* Brillo que recorre el rotulo en MEGA y EPIC */}
        {(tier === 'mega' || tier === 'epic') && (
          <div
            className={`sheen-text pointer-events-none absolute inset-x-0 top-0 font-deco font-black uppercase leading-none tracking-wider text-transparent ${style.titleSize}`}
            aria-hidden
          >
            {titleOverride ?? t(style.labelKey)}
          </div>
        )}

        <div
          className="mt-4 sm:mt-6"
          style={{
            color: style.accent,
            textShadow: `0 2px 10px #000, 0 0 10px ${style.accent}, 0 0 34px ${style.accent}88`,
          }}
        >
          <CreditCounter
            value={amount}
            duration={duration * 0.62}
            onTick={(p) => audio.tick(p)}
            className={`${style.amountSize} font-black`}
          />
        </div>

        {isBigOrMore && (
          <div
            className="mt-2 font-mono text-sm uppercase tracking-[0.3em]"
            style={{ color: style.accent }}
          >
            x{multiplier.toFixed(1)} {t('ui.bet').toLowerCase()}
          </div>
        )}

        <div className="mt-6 font-body text-[11px] uppercase tracking-[0.35em] text-white/35">
          {t('win.tapToSkip')}
        </div>
      </div>
    </div>
  );
});
