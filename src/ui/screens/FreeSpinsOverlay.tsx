import { useEffect, useRef } from 'react';
import { NeonButton } from '../components/NeonButton';
import { CreditCounter } from '../components/CreditCounter';
import { SymbolArt } from '../components/SymbolArt';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { audio } from '@/audio/AudioEngine';
import { useT } from '@/i18n/useT';
import { FREE_SPINS_AWARDED } from '@/engine/config';
import type { SymbolId } from '@/engine/types';

/**
 * ENTRADA Y SALIDA DE LAS TIRADAS GRATIS
 *
 * La entrada es un momento importante: hay que pararlo todo, decir cuantas
 * tiradas te han caido y dejar que el jugador pulse para empezar. Si empezara
 * solo, el mejor momento del juego pasaria desapercibido.
 */

export interface FreeSpinsIntroProps {
  scatterCount: number;
  scatterSymbol: SymbolId;
  onStart: () => void;
}

export function FreeSpinsIntro({ scatterCount, scatterSymbol, onStart }: FreeSpinsIntroProps) {
  const t = useT();
  const particles = useRef<ParticleLayerHandle>(null);

  useEffect(() => {
    audio.scatterHit(scatterCount);
    audio.fanfare('big');
    const p = particles.current;
    if (!p) return;
    for (const nx of [0.25, 0.5, 0.75]) p.burstAt('confetti', nx, 0.18, 28);
    // Las estrellas suben desde abajo: si salen del centro tapan el texto.
    p.burstAt('stars', 0.5, 0.9, 18);
    const id = setTimeout(() => p.coinRain(30), 500);
    return () => clearTimeout(id);
  }, [scatterCount]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-void-900/95 p-4 backdrop-blur-md">
      <ParticleLayer ref={particles} />

      <div className="relative z-40 text-center">
        <div className="mx-auto mb-4 flex justify-center gap-2">
          {Array.from({ length: scatterCount }, (_, i) => (
            <div
              key={i}
              className="h-14 w-14 animate-symbol-pop sm:h-20 sm:w-20"
              style={{ animationDelay: `${i * 0.12}s` }}
            >
              <SymbolArt id={scatterSymbol} />
            </div>
          ))}
        </div>

        <h2
          className="slam-in font-deco text-5xl font-black uppercase leading-none tracking-wider text-neon-gold sm:text-7xl"
          style={{ textShadow: '0 3px 14px #000, 0 0 14px #ffc73a, 0 0 50px #ffc73aaa' }}
        >
          {t('free.title')}
        </h2>

        <div className="mt-3 font-mono text-2xl text-neon-cyan text-neon-soft sm:text-3xl">
          {t('free.awarded', { n: FREE_SPINS_AWARDED })}
        </div>
        <div className="mt-1 font-body text-xs uppercase tracking-[0.3em] text-chrome-mid">
          {t('free.scatters', { n: scatterCount })}
        </div>

        <NeonButton tone="gold" size="lg" active className="mt-7 text-lg" onClick={onStart}>
          {t('free.start')}
        </NeonButton>
      </div>
    </div>
  );
}

export interface FreeSpinsOutroProps {
  total: number;
  spinsPlayed: number;
  bet: number;
  onClose: () => void;
}

export function FreeSpinsOutro({ total, spinsPlayed, onClose }: FreeSpinsOutroProps) {
  const t = useT();
  const particles = useRef<ParticleLayerHandle>(null);

  useEffect(() => {
    audio.fanfare(total > 0 ? 'mega' : 'nice');
    const p = particles.current;
    if (!p || total <= 0) return;
    p.coinRain(50);
    for (const nx of [0.3, 0.7]) p.burstAt('confetti', nx, 0.2, 30);
  }, [total]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-void-900/95 p-4 backdrop-blur-md"
      onClick={onClose}
      role="presentation"
    >
      <ParticleLayer ref={particles} />

      <div className="relative z-40 text-center">
        <div className="font-body text-xs uppercase tracking-[0.4em] text-chrome-mid">
          {t('free.title')}
        </div>
        <h2
          className="slam-in mt-2 font-deco text-4xl font-black uppercase tracking-wider text-neon-lime sm:text-6xl"
          style={{ textShadow: '0 3px 14px #000, 0 0 14px #b6ff3a' }}
        >
          {t('win.total')}
        </h2>
        <div className="mt-3 text-neon-gold text-neon">
          <CreditCounter
            value={total}
            duration={1800}
            onTick={(p) => audio.tick(p)}
            className="text-5xl font-black sm:text-7xl"
          />
        </div>
        <div className="mt-3 font-body text-sm text-chrome-mid">
          {t('free.total', { amount: t.n(total), n: spinsPlayed })}
        </div>
        <NeonButton tone="cyan" size="lg" active className="mt-7" onClick={onClose}>
          {t('nav.close')}
        </NeonButton>
      </div>
    </div>
  );
}
