import { useState } from 'react';
import { WinCelebration } from './components/WinCelebration';
import { NeonButton } from './components/NeonButton';
import type { WinTier } from '@/engine/config';
import { WIN_TIERS } from '@/engine/config';

/**
 * ---------------------------------------------------------------------------
 *  PREVISUALIZADOR DE CELEBRACIONES (solo en desarrollo)
 * ---------------------------------------------------------------------------
 *  Un EPIC WIN sale una vez cada 1.000 tiradas: esperarlo para comprobar si la
 *  animacion esta bien no es forma de trabajar. Con `?dev=1` en la URL aparece
 *  este panel y se pueden lanzar las cuatro celebraciones a mano.
 *
 *  Vite elimina este componente del build de produccion (`import.meta.env.DEV`),
 *  asi que no viaja al juego final.
 * ---------------------------------------------------------------------------
 */

const TIERS: Exclude<WinTier, 'none' | 'small'>[] = ['nice', 'big', 'mega', 'epic'];

export function isDevPreviewEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('dev');
}

export function DevPreview({ bet }: { bet: number }) {
  const [tier, setTier] = useState<Exclude<WinTier, 'none' | 'small'> | null>(null);

  return (
    <>
      <div className="fixed bottom-2 left-2 z-[60] flex gap-1 rounded-lg bg-black/70 p-1.5">
        <span className="self-center px-1 font-mono text-[10px] uppercase text-chrome-dark">dev</span>
        {TIERS.map((tr) => (
          <NeonButton key={tr} size="sm" tone="gold" onClick={() => setTier(tr)}>
            {tr}
          </NeonButton>
        ))}
      </div>

      {tier && (
        <WinCelebration
          tier={tier}
          amount={Math.round(bet * WIN_TIERS[tier] * 1.4)}
          bet={bet}
          onSkip={() => setTier(null)}
        />
      )}
    </>
  );
}
