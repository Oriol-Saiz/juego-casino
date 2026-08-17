import { NeonButton } from '../components/NeonButton';
import { SymbolArt } from '../components/SymbolArt';
import { useT } from '@/i18n/useT';
import { isUnlocked, player, usePlayer } from '@/state/playerStore';
import { MACHINE_LIST } from '@/data/machines';
import { THEMES } from '@/data/themes';
import {
  UNLOCK_LEVEL_BLACKJACK,
  UNLOCK_LEVEL_EGYPT,
  UNLOCK_LEVEL_ROULETTE,
} from '@/engine/config';
import type { Screen } from '@/App';

/**
 * EL SALON
 *
 * Desde aqui se elige maquina, mesa y tema de color. Lo bloqueado se ve, con el
 * nivel que hace falta: enseñar la recompensa es lo que hace que subir de nivel
 * signifique algo.
 */

export function LobbyScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const t = useT();
  const state = usePlayer();

  const tables = [
    {
      id: 'roulette' as const,
      screen: 'roulette' as Screen,
      name: t('roulette.title'),
      level: UNLOCK_LEVEL_ROULETTE,
      unlocked: isUnlocked(state, 'roulette'),
      color: '#ff2ea6',
    },
    {
      id: 'blackjack' as const,
      screen: 'blackjack' as Screen,
      name: t('blackjack.title'),
      level: UNLOCK_LEVEL_BLACKJACK,
      unlocked: isUnlocked(state, 'blackjack'),
      color: '#22e8ff',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4">
      <h1 className="mb-4 font-deco text-3xl font-black uppercase tracking-wider text-neon-magenta text-neon-soft">
        {t('nav.lobby')}
      </h1>

      {/* --- Tragaperras ---------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.slots')}
      </h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {MACHINE_LIST.map((machine) => {
          const unlocked = machine.id === 'neon' || isUnlocked(state, 'egypt');
          const active = state.machine === machine.id;

          return (
            <button
              key={machine.id}
              type="button"
              disabled={!unlocked}
              onClick={() => {
                player.setMachine(machine.id);
                onNavigate('slots');
              }}
              className={`glass relative overflow-hidden rounded-xl p-4 text-left transition-all
                ${unlocked ? 'hover:scale-[1.02] active:scale-[0.99]' : 'opacity-50'}
                ${active ? 'border-2' : 'border'}`}
              style={{
                borderColor: active ? machine.palette.primary : 'rgba(255,255,255,0.1)',
                boxShadow: active ? `0 0 24px ${machine.palette.primary}44` : undefined,
              }}
            >
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  background: `radial-gradient(circle at 80% 20%, ${machine.palette.primary}, transparent 60%)`,
                }}
              />
              <div className="relative flex items-center gap-3">
                <div className="flex gap-1">
                  {(machine.id === 'egypt'
                    ? (['PHARAOH', 'EYE'] as const)
                    : (['SEVEN', 'DIAMOND'] as const)
                  ).map((sym) => (
                    <span key={sym} className="h-10 w-10">
                      <SymbolArt id={sym} />
                    </span>
                  ))}
                </div>
                <div className="min-w-0">
                  <div
                    className="font-deco text-xl font-black uppercase tracking-wide"
                    style={{ color: machine.palette.primary }}
                  >
                    {t(machine.nameKey as 'machine.neon.name')}
                  </div>
                  <div className="font-body text-[11px] text-chrome-mid">
                    {unlocked
                      ? t(machine.taglineKey as 'machine.neon.tagline')
                      : t('machine.locked', { level: UNLOCK_LEVEL_EGYPT })}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* --- Mesas ---------------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.roulette')} · {t('nav.blackjack')}
      </h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {tables.map((table) => (
          <button
            key={table.id}
            type="button"
            disabled={!table.unlocked}
            onClick={() => onNavigate(table.screen)}
            className={`glass rounded-xl px-4 py-4 text-left transition-all ${
              table.unlocked ? 'hover:scale-[1.02] active:scale-[0.99]' : 'opacity-50'
            }`}
            style={{ borderColor: table.unlocked ? `${table.color}55` : undefined }}
          >
            <div
              className="font-deco text-xl font-black uppercase tracking-wide"
              style={{ color: table.color }}
            >
              {table.name}
            </div>
            <div className="font-body text-[11px] text-chrome-mid">
              {table.unlocked ? t('common.play') : t('machine.locked', { level: table.level })}
            </div>
          </button>
        ))}
      </div>

      {/* --- Temas de color -------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.themes')}
      </h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {THEMES.map((theme) => {
          const unlocked = state.unlockedThemes.includes(theme.id) || state.level >= theme.unlockLevel;
          const active = state.themeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              disabled={!unlocked}
              onClick={() => player.setTheme(theme.id)}
              className={`glass rounded-lg px-2 py-2 text-center transition-all ${
                unlocked ? 'hover:scale-105' : 'opacity-40'
              } ${active ? 'border-2' : 'border'}`}
              style={{ borderColor: active ? theme.primary : 'rgba(255,255,255,0.1)' }}
            >
              <div className="mx-auto mb-1 flex justify-center gap-1">
                {[theme.primary, theme.secondary, theme.accent].map((c) => (
                  <span
                    key={c}
                    className="h-3 w-3 rounded-full"
                    style={{ background: c, boxShadow: `0 0 6px ${c}` }}
                  />
                ))}
              </div>
              <div className="font-body text-[10px] uppercase tracking-wider text-chrome-mid">
                {unlocked
                  ? theme.name[state.locale]
                  : t('common.levelShort', { n: theme.unlockLevel })}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 text-center">
        <NeonButton tone="magenta" size="lg" active onClick={() => onNavigate('slots')}>
          {t('common.play')}
        </NeonButton>
      </div>
    </div>
  );
}
