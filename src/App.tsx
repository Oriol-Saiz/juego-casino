import { useEffect, useState } from 'react';
import { claimRefill, usePlayer } from './state/playerStore';
import { useSlotGame } from './state/useSlotGame';
import { DisclaimerScreen } from './ui/screens/DisclaimerScreen';
import { SlotScreen } from './ui/screens/SlotScreen';
import { SymbolDefs } from './ui/components/SymbolArt';
import { CasinoBackdrop } from './ui/components/Marquee';
import { TopBar } from './ui/components/TopBar';
import { MACHINES } from './data/machines';
import { useAudioSetup } from './audio/useAudio';
import { DevPreview, isDevPreviewEnabled } from './ui/DevPreview';
import { BET_LEVELS } from './engine/config';

export type Screen = 'slots' | 'lobby' | 'stats' | 'paytable' | 'missions' | 'achievements';

export default function App() {
  const state = usePlayer();
  const game = useSlotGame();
  useAudioSetup();
  const [screen, setScreen] = useState<Screen>('slots');

  // Un reloj lento, solo para la cuenta atras de la recarga gratuita.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const machine = MACHINES[state.machine];

  if (!state.seenDisclaimer) {
    return (
      <>
        <CasinoBackdrop />
        <SymbolDefs />
        <DisclaimerScreen locale={state.locale} />
      </>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <CasinoBackdrop primary={machine.palette.primary} secondary={machine.palette.secondary} />
      <SymbolDefs />

      <TopBar
        state={state}
        onNavigate={setScreen}
        jackpot={state.jackpot}
        refillNow={now}
        onRefill={claimRefill}
      />

      <main className="flex flex-1 flex-col overflow-y-auto">
        {screen === 'slots' && <SlotScreen game={game} />}
        {screen !== 'slots' && (
          <div className="grid flex-1 place-items-center">
            <button
              type="button"
              onClick={() => setScreen('slots')}
              className="font-deco text-xl uppercase tracking-widest text-neon-cyan"
            >
              {screen} — en construccion. Toca para volver.
            </button>
          </div>
        )}
      </main>

      {isDevPreviewEnabled() && <DevPreview bet={BET_LEVELS[state.betIndex] ?? 100} />}
    </div>
  );
}
