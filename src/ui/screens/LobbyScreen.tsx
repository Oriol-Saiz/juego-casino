import { useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { SymbolArt } from '../components/SymbolArt';
import { SecretCodesPanel } from '../components/SecretCodesPanel';
import { DailyVault } from '../components/DailyVault';
import { useT } from '@/i18n/useT';
import { isUnlocked, player, usePlayer } from '@/state/playerStore';
import { pushToast } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { MACHINE_LIST } from '@/data/machines';
import { THEMES } from '@/data/themes';
import { unlockCost } from '@/engine/config';
import type { Screen } from '@/App';

/**
 * EL SALON
 *
 * Desde aqui se elige maquina, mesa y tema de color, y se COMPRA lo que aun
 * esta cerrado. Nada depende del nivel: el precio esta a la vista y decides tu
 * en que gastarte las fichas. Lo bloqueado se ve igual, con lo que cuesta:
 * ensenar la recompensa es lo que hace que apetezca ir a por ella.
 */

/** Etiqueta del precio o "tuyo" si ya esta comprado. */
function PriceTag({ id }: { id: string }) {
  const t = useT();
  const state = usePlayer();
  const cost = unlockCost(id);
  const owned = isUnlocked(state, id);

  if (owned) return null;
  const affordable = state.credits >= cost;

  return (
    <span
      className="rounded-full px-2 py-0.5 font-mono text-[11px]"
      style={{
        background: affordable ? '#ffc73a22' : '#ffffff0d',
        color: affordable ? '#ffc73a' : '#6b7699',
        border: `1px solid ${affordable ? '#ffc73a55' : '#ffffff14'}`,
      }}
    >
      {t.n(cost)} ♦
    </span>
  );
}

export function LobbyScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const t = useT();
  const state = usePlayer();
  const [denied, setDenied] = useState<string | null>(null);

  /**
   * Un solo camino para todo lo que se compra: si esta abierto, entra; si no,
   * cobra y avisa. Asi maquinas, mesas y temas se comportan igual.
   */
  const openOrBuy = (id: string, name: string, onOpen: () => void): void => {
    if (isUnlocked(state, id)) {
      onOpen();
      return;
    }
    const cost = unlockCost(id);
    if (!player.purchase(id)) {
      audio.noWin();
      setDenied(id);
      setTimeout(() => setDenied((current) => (current === id ? null : current)), 1800);
      return;
    }
    audio.levelUp();
    pushToast({ kind: 'unlock', title: name, subtitle: `−${t.n(cost)}`, color: '#ffc73a' });
    // Recien comprado se entra directamente: pedir un segundo clic para usar lo
    // que acabas de pagar se siente a castigo.
    onOpen();
  };

  const tables: { id: string; screen: Screen; name: string; color: string }[] = [
    { id: 'roulette', screen: 'roulette', name: t('roulette.title'), color: '#ff2ea6' },
    { id: 'blackjack', screen: 'blackjack', name: t('blackjack.title'), color: '#22e8ff' },
    { id: 'russian', screen: 'russian', name: t('russian.title'), color: '#a855f7' },
    { id: 'crash', screen: 'crash', name: t('crash.title'), color: '#22e8ff' },
    { id: 'mines', screen: 'mines', name: t('mines.title'), color: '#b6ff3a' },
    { id: 'fever', screen: 'fever', name: t('fever.title'), color: '#ff2ea6' },
    { id: 'duel', screen: 'duel', name: t('duel.title'), color: '#ffc73a' },
  ];

  const missingFor = (id: string): number => Math.max(0, unlockCost(id) - state.credits);

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4">
      <h1 className="mb-1 font-deco text-3xl font-black uppercase tracking-wider text-neon-magenta text-neon-soft">
        {t('nav.lobby')}
      </h1>
      <p className="mb-4 font-body text-[12px] text-chrome-mid">{t('shop.subtitle')}</p>

      {/* --- Tragaperras ---------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.slots')}
      </h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {MACHINE_LIST.map((machine) => {
          const unlocked = isUnlocked(state, machine.id);
          const active = state.machine === machine.id;
          const name = t(machine.nameKey as 'machine.neon.name');

          return (
            <button
              key={machine.id}
              type="button"
              onClick={() =>
                openOrBuy(machine.id, name, () => {
                  player.setMachine(machine.id);
                  onNavigate('slots');
                })
              }
              className={`glass relative overflow-hidden rounded-xl p-4 text-left transition-all
                hover:scale-[1.02] active:scale-[0.99]
                ${unlocked ? '' : 'opacity-80'}
                ${active ? 'border-2' : 'border'}
                ${denied === machine.id ? 'deny' : ''}`}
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
                <div className={`flex gap-1 ${unlocked ? '' : 'grayscale'}`}>
                  {(machine.id === 'egypt'
                    ? (['PHARAOH', 'EYE'] as const)
                    : (['SEVEN', 'DIAMOND'] as const)
                  ).map((sym) => (
                    <span key={sym} className="h-10 w-10">
                      <SymbolArt id={sym} />
                    </span>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-deco text-xl font-black uppercase tracking-wide"
                      style={{ color: machine.palette.primary }}
                    >
                      {name}
                    </span>
                    <PriceTag id={machine.id} />
                  </div>
                  <div className="font-body text-[11px] text-chrome-mid">
                    {unlocked
                      ? t(machine.taglineKey as 'machine.neon.tagline')
                      : denied === machine.id
                        ? t('shop.notEnough', { missing: t.n(missingFor(machine.id)) })
                        : t('machine.locked', { cost: t.n(machine.cost) })}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* --- Mesas ---------------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.tables')}
      </h2>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {tables.map((table) => {
          const unlocked = isUnlocked(state, table.id);
          return (
            <button
              key={table.id}
              type="button"
              onClick={() => openOrBuy(table.id, table.name, () => onNavigate(table.screen))}
              className={`glass rounded-xl px-4 py-4 text-left transition-all hover:scale-[1.02]
                active:scale-[0.99] ${unlocked ? '' : 'opacity-80'}
                ${denied === table.id ? 'deny' : ''}`}
              style={{ borderColor: unlocked ? `${table.color}55` : undefined }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-deco text-lg font-black uppercase tracking-wide"
                  style={{ color: unlocked ? table.color : '#8b95b5' }}
                >
                  {table.name}
                </span>
                <PriceTag id={table.id} />
              </div>
              <div className="font-body text-[11px] text-chrome-mid">
                {unlocked
                  ? t('common.play')
                  : denied === table.id
                    ? t('shop.notEnough', { missing: t.n(missingFor(table.id)) })
                    : t('machine.locked', { cost: t.n(unlockCost(table.id)) })}
              </div>
            </button>
          );
        })}
      </div>

      {/* --- Temas de color -------------------------------------------------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('nav.themes')}
      </h2>
      <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {THEMES.map((theme) => {
          const id = `theme:${theme.id}`;
          const unlocked = isUnlocked(state, id);
          const active = state.themeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() =>
                openOrBuy(id, theme.name[state.locale], () => player.setTheme(theme.id))
              }
              className={`glass rounded-lg px-2 py-2 text-center transition-all hover:scale-105
                ${unlocked ? '' : 'opacity-70'} ${active ? 'border-2' : 'border'}
                ${denied === id ? 'deny' : ''}`}
              style={{ borderColor: active ? theme.primary : 'rgba(255,255,255,0.1)' }}
            >
              <div className={`mx-auto mb-1 flex justify-center gap-1 ${unlocked ? '' : 'grayscale'}`}>
                {[theme.primary, theme.secondary, theme.accent].map((c) => (
                  <span
                    key={c}
                    className="h-3 w-3 rounded-full"
                    style={{ background: c, boxShadow: `0 0 6px ${c}` }}
                  />
                ))}
              </div>
              <div className="font-body text-[10px] uppercase tracking-wider text-chrome-mid">
                {theme.name[state.locale]}
              </div>
              {!unlocked && (
                <div className="font-mono text-[10px] text-neon-gold/80">{t.n(theme.cost)} ♦</div>
              )}
            </button>
          );
        })}
      </div>

      {/* --- LA RUTA y la boveda: no se apuesta, se regala por jugar -------- */}
      <h2 className="mb-2 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('board.title')} · {t('vault.title')}
      </h2>
      <div className="mb-6 grid gap-3">
        <button
          type="button"
          onClick={() => openOrBuy('board', t('board.title'), () => onNavigate('board'))}
          className={`glass relative overflow-hidden rounded-xl px-4 py-4 text-left transition-all
            hover:scale-[1.01] active:scale-[0.99] ${denied === 'board' ? 'deny' : ''}`}
          style={{ borderColor: isUnlocked(state, 'board') ? '#a855f755' : undefined }}
        >
          <div
            className="absolute inset-0 opacity-20"
            style={{ background: 'radial-gradient(circle at 85% 20%, #a855f7, transparent 60%)' }}
          />
          <div className="relative flex items-center justify-between gap-2">
            <div>
              <div className="font-deco text-xl font-black uppercase tracking-wide text-neon-violet">
                {t('board.title')}
              </div>
              <div className="font-body text-[11px] text-chrome-mid">
                {isUnlocked(state, 'board')
                  ? `${t('board.tagline')} · ${t('board.dice')}: ${state.board.dice}`
                  : denied === 'board'
                    ? t('shop.notEnough', { missing: t.n(missingFor('board')) })
                    : t('machine.locked', { cost: t.n(unlockCost('board')) })}
              </div>
            </div>
            <PriceTag id="board" />
          </div>
        </button>

        <DailyVault />
      </div>

      {/* --- Codigos secretos ------------------------------------------------ */}
      <SecretCodesPanel />

      <div className="mt-6 text-center">
        <NeonButton tone="magenta" size="lg" active onClick={() => onNavigate('slots')}>
          {t('common.play')}
        </NeonButton>
      </div>
    </div>
  );
}
