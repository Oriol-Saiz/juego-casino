import { useMemo, useRef, useState } from 'react';
import {
  CHESTS_PER_PRIZE,
  CHEST_COUNT,
  chestPrizeCredits,
  openChest,
  startChestGame,
  type ChestGame,
} from '@/engine/chestBonus';
import { systemRng } from '@/engine/rng';
import { scalarFor } from '@/engine/config';
import { NeonButton } from '../components/NeonButton';
import { CreditCounter } from '../components/CreditCounter';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { audio } from '@/audio/AudioEngine';
import { useT } from '@/i18n/useT';

/**
 * ---------------------------------------------------------------------------
 *  BONUS DE COFRES
 * ---------------------------------------------------------------------------
 *  9 cofres, 3 premios repartidos en 3 cofres cada uno. Se abren cofres hasta
 *  encontrar 3 iguales.
 *
 *  La partida se reparte UNA vez al empezar (el motor decide, la pantalla solo
 *  destapa). Asi el juego no puede "elegir" el premio segun lo que pulse el
 *  jugador, que es justo lo que haria un juego tramposo.
 * ---------------------------------------------------------------------------
 */

export interface ChestBonusScreenProps {
  bet: number;
  measuredRtp: number;
  onFinish: (prizeCredits: number) => void;
}

/** Dibujo del cofre, cerrado o abierto. */
function Chest({ open, color }: { open: boolean; color: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="chest-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a86b32" />
          <stop offset="55%" stopColor="#6b4220" />
          <stop offset="100%" stopColor="#3d2411" />
        </linearGradient>
      </defs>
      {/* Tapa: al abrirse gira sobre su bisagra izquierda, no flota */}
      <path
        d={open ? 'M16 46h68l-5-22H21z' : 'M16 46h68V30a34 12 0 0 0-68 0z'}
        fill="url(#chest-body)"
        stroke={color}
        strokeWidth="2.5"
        transform={open ? 'rotate(-38 18 46)' : undefined}
      />
      {/* Cuerpo */}
      <rect x="16" y="46" width="68" height="34" rx="4" fill="url(#chest-body)" stroke={color} strokeWidth="2.5" />
      <rect x="16" y="56" width="68" height="7" fill={color} opacity="0.7" />
      <rect x="44" y="52" width="12" height="14" rx="2" fill={color} />
      {open && <circle cx="50" cy="50" r="26" fill={color} opacity="0.22" />}
    </svg>
  );
}

export function ChestBonusScreen({ bet, measuredRtp, onFinish }: ChestBonusScreenProps) {
  const t = useT();
  const scalar = scalarFor(measuredRtp);
  const particles = useRef<ParticleLayerHandle>(null);
  // La partida se reparte una sola vez, antes de la primera apertura.
  const [game, setGame] = useState<ChestGame>(() => startChestGame(systemRng));

  const prizeCredits = useMemo(
    () => (game.won !== null ? chestPrizeCredits(game.won, bet, scalar) : 0),
    [game.won, bet, scalar],
  );

  const handleOpen = (index: number) => {
    if (game.won !== null || game.revealed.includes(index)) return;

    const next = openChest(game, index);
    const value = next.board.chests[index]!;
    const matches = next.revealed.filter((i) => next.board.chests[i] === value).length;

    audio.chestOpen(matches >= 2);
    const nx = ((index % 3) + 0.5) / 3;
    const ny = (Math.floor(index / 3) + 0.5) / 3;
    particles.current?.burstAt('sparks', nx, ny, 12, ['#ffc73a', '#ffffff']);

    if (next.won !== null) {
      audio.fanfare('big');
      particles.current?.coinRain(50);
      particles.current?.burstAt('confetti', 0.5, 0.2, 70);
    }

    setGame(next);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-void-900/96 p-4 backdrop-blur-md">
      <ParticleLayer ref={particles} />

      <div className="relative z-40 w-full max-w-xl text-center">
        <h2 className="font-deco text-4xl font-black uppercase tracking-wider text-neon-gold text-neon sm:text-5xl">
          {t('bonus.title')}
        </h2>
        <p className="mt-2 font-body text-sm text-chrome-mid">
          {game.won === null ? t('bonus.instructions') : t('bonus.found')}
        </p>

        {/* Premios en juego */}
        <div className="mt-4 flex justify-center gap-2">
          {game.board.prizes.map((prize) => {
            const found = game.revealed.filter((i) => game.board.chests[i] === prize).length;
            const isWinner = game.won === prize;
            return (
              <div
                key={prize}
                className={`glass rounded-lg px-3 py-1.5 transition-all ${
                  isWinner ? 'border-neon-gold shadow-neon-gold' : ''
                }`}
              >
                <div
                  className={`font-mono text-sm ${isWinner ? 'text-neon-gold' : 'text-chrome-light'}`}
                >
                  {t.n(chestPrizeCredits(prize, bet, scalar))}
                </div>
                <div className="mt-1 flex justify-center gap-1">
                  {Array.from({ length: CHESTS_PER_PRIZE }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-1.5 rounded-full ${
                        i < found ? 'bg-neon-gold' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Los 9 cofres */}
        <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
          {Array.from({ length: CHEST_COUNT }, (_, index) => {
            const isOpen = game.revealed.includes(index);
            const value = game.board.chests[index]!;
            const isWinnerChest = isOpen && game.won === value;

            return (
              <button
                key={index}
                type="button"
                disabled={isOpen || game.won !== null}
                onClick={() => handleOpen(index)}
                className={`no-select relative aspect-square rounded-xl border p-2 transition-all duration-200
                  ${
                    isOpen
                      ? isWinnerChest
                        ? 'border-neon-gold bg-neon-gold/15 shadow-neon-gold'
                        : 'border-white/15 bg-white/5'
                      : 'border-neon-gold/50 bg-neon-gold/5 hover:scale-105 hover:bg-neon-gold/15 active:scale-95'
                  }`}
              >
                <Chest open={isOpen} color={isOpen ? '#ffc73a' : '#9aa7c7'} />
                {isOpen && (
                  <span className="slam-in absolute inset-x-0 bottom-1 font-mono text-sm text-neon-gold text-neon-soft">
                    {t.n(chestPrizeCredits(value, bet, scalar))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 font-mono text-xs text-chrome-dark">
          {t('bonus.picks', { n: game.revealed.length })}
        </div>

        {/* Premio final */}
        {game.won !== null && (
          <div className="mt-4">
            <div className="font-body text-xs uppercase tracking-[0.3em] text-chrome-mid">
              {t('bonus.prize', { amount: '' })}
            </div>
            <div className="text-neon-gold text-neon">
              <CreditCounter
                value={prizeCredits}
                duration={1400}
                onTick={(p) => audio.tick(p)}
                className="text-5xl font-black"
              />
            </div>
            <NeonButton
              tone="gold"
              size="lg"
              active
              className="mt-4"
              onClick={() => onFinish(prizeCredits)}
            >
              {t('bonus.collect')}
            </NeonButton>
          </div>
        )}
      </div>
    </div>
  );
}
