import { useState } from 'react';
import { WinCelebration } from './components/WinCelebration';
import { NeonButton } from './components/NeonButton';
import { ChestBonusScreen } from './screens/ChestBonusScreen';
import { FreeSpinsIntro, FreeSpinsOutro } from './screens/FreeSpinsOverlay';
import type { WinTier } from '@/engine/config';
import { WIN_TIERS } from '@/engine/config';
import { MACHINES } from '@/data/machines';

/**
 * ---------------------------------------------------------------------------
 *  PREVISUALIZADOR (solo en desarrollo)
 * ---------------------------------------------------------------------------
 *  Un EPIC WIN sale una vez cada 1.000 tiradas y el bonus de cofres una cada
 *  235: esperarlos para comprobar si la animacion esta bien no es forma de
 *  trabajar. Con `?dev=1` en la URL aparece este panel y se lanzan a mano.
 *
 *  Vite lo elimina del build de produccion (`import.meta.env.DEV`), asi que no
 *  viaja al juego final.
 * ---------------------------------------------------------------------------
 */

const TIERS: Exclude<WinTier, 'none' | 'small'>[] = ['nice', 'big', 'mega', 'epic'];

type Overlay = Exclude<WinTier, 'none' | 'small'> | 'chests' | 'freeIntro' | 'freeOutro';

export function isDevPreviewEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('dev');
}

export function DevPreview({ bet }: { bet: number }) {
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const close = () => setOverlay(null);

  return (
    <>
      <div className="fixed bottom-2 left-2 z-[60] flex flex-wrap gap-1 rounded-lg bg-black/70 p-1.5">
        <span className="self-center px-1 font-mono text-[10px] uppercase text-chrome-dark">dev</span>
        {TIERS.map((tier) => (
          <NeonButton key={tier} size="sm" tone="gold" onClick={() => setOverlay(tier)}>
            {tier}
          </NeonButton>
        ))}
        <NeonButton size="sm" tone="cyan" onClick={() => setOverlay('chests')}>
          cofres
        </NeonButton>
        <NeonButton size="sm" tone="cyan" onClick={() => setOverlay('freeIntro')}>
          gratis
        </NeonButton>
        <NeonButton size="sm" tone="cyan" onClick={() => setOverlay('freeOutro')}>
          resumen
        </NeonButton>
      </div>

      {overlay && TIERS.includes(overlay as (typeof TIERS)[number]) && (
        <WinCelebration
          tier={overlay as WinTier}
          amount={Math.round(bet * WIN_TIERS[overlay as (typeof TIERS)[number]] * 1.4)}
          bet={bet}
          onSkip={close}
        />
      )}

      {overlay === 'chests' && (
        <ChestBonusScreen
          bet={bet}
          measuredRtp={MACHINES.neon.math.measuredRtp}
          onFinish={close}
        />
      )}

      {overlay === 'freeIntro' && (
        <FreeSpinsIntro scatterCount={3} scatterSymbol="SCATTER" onStart={close} />
      )}

      {overlay === 'freeOutro' && (
        <FreeSpinsOutro total={bet * 27} spinsPlayed={10} bet={bet} onClose={close} />
      )}
    </>
  );
}
