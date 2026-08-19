import { useEffect, useState } from 'react';
import { claimRefill, usePlayer } from './state/playerStore';
import { useSlotGame } from './state/useSlotGame';
import { ensureDailyMissions, recordEvent } from './state/progression';
import { DisclaimerScreen } from './ui/screens/DisclaimerScreen';
import { SlotScreen } from './ui/screens/SlotScreen';
import { StatsScreen } from './ui/screens/StatsScreen';
import { MissionsScreen } from './ui/screens/MissionsScreen';
import { PaytableScreen } from './ui/screens/PaytableScreen';
import { LobbyScreen } from './ui/screens/LobbyScreen';
import { RouletteScreen } from './ui/screens/RouletteScreen';
import { BlackjackScreen } from './ui/screens/BlackjackScreen';
import { RussianRouletteScreen } from './ui/screens/RussianRouletteScreen';
import { CrashScreen } from './ui/screens/CrashScreen';
import { MinesScreen } from './ui/screens/MinesScreen';
import { FeverScreen } from './ui/screens/FeverScreen';
import { DuelScreen } from './ui/screens/DuelScreen';
import { BoardScreen } from './ui/screens/BoardScreen';
import { SymbolDefs } from './ui/components/SymbolArt';
import { CasinoBackdrop } from './ui/components/Marquee';
import { TopBar } from './ui/components/TopBar';
import { TrophyToasts } from './ui/components/TrophyToast';
import { MACHINES } from './data/machines';
import { applyTheme, themeById } from './data/themes';
import { useAudioSetup } from './audio/useAudio';
import { DevPreview, isDevPreviewEnabled } from './ui/DevPreview';
import { BET_LEVELS } from './engine/config';

export type Screen =
  | 'slots'
  | 'lobby'
  | 'stats'
  | 'paytable'
  | 'missions'
  | 'achievements'
  | 'roulette'
  | 'blackjack'
  | 'russian'
  | 'crash'
  | 'mines'
  | 'fever'
  | 'duel'
  | 'board';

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

  // Las misiones del dia se reparten al entrar y al cruzar la medianoche.
  useEffect(() => {
    ensureDailyMissions();
    const id = setInterval(() => ensureDailyMissions(), 60_000);
    return () => clearInterval(id);
  }, []);

  // El tema pinta las variables CSS de toda la aplicacion.
  useEffect(() => {
    applyTheme(themeById(state.themeId));
  }, [state.themeId]);

  const machine = MACHINES[state.machine];
  const theme = themeById(state.themeId);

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
      <CasinoBackdrop primary={theme.primary} secondary={theme.secondary} />
      <SymbolDefs />
      <TrophyToasts />

      <TopBar
        state={state}
        onNavigate={setScreen}
        jackpot={state.jackpot}
        refillNow={now}
        onRefill={() => {
          if (claimRefill()) recordEvent({ kind: 'refill' });
        }}
      />

      <main className="flex flex-1 flex-col overflow-y-auto">
        {screen === 'slots' && <SlotScreen game={game} />}
        {screen === 'lobby' && <LobbyScreen onNavigate={setScreen} />}
        {screen === 'stats' && <StatsScreen onBack={() => setScreen('slots')} />}
        {screen === 'paytable' && <PaytableScreen onBack={() => setScreen('slots')} />}
        {(screen === 'missions' || screen === 'achievements') && (
          <MissionsScreen onBack={() => setScreen('slots')} />
        )}
        {screen === 'roulette' && <RouletteScreen onBack={() => setScreen('lobby')} />}
        {screen === 'blackjack' && <BlackjackScreen onBack={() => setScreen('lobby')} />}
        {screen === 'russian' && <RussianRouletteScreen onBack={() => setScreen('lobby')} />}
        {screen === 'crash' && <CrashScreen onBack={() => setScreen('lobby')} />}
        {screen === 'mines' && <MinesScreen onBack={() => setScreen('lobby')} />}
        {screen === 'fever' && <FeverScreen onBack={() => setScreen('lobby')} />}
        {screen === 'duel' && <DuelScreen onBack={() => setScreen('lobby')} />}
        {screen === 'board' && <BoardScreen onBack={() => setScreen('lobby')} />}
      </main>

      {isDevPreviewEnabled() && <DevPreview bet={BET_LEVELS[state.betIndex] ?? 100} />}
      {/* La maquina activa tiñe el fondo cuando se juega a los rodillos */}
      {screen === 'slots' && machine.id === 'egypt' && (
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background: `radial-gradient(circle at 50% 100%, ${machine.palette.primary}18, transparent 60%)`,
          }}
        />
      )}
    </div>
  );
}
