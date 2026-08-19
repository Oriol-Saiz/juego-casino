import { useRef, useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { recordEvent } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import { BET_LEVELS } from '@/engine/config';
import {
  BOMB_PRESETS,
  MINES_RTP,
  MINES_TILES,
  cashOut,
  multiplierAfter,
  nextTileRisk,
  reveal,
  safeTiles,
  startRound,
  type MinesRound,
} from '@/engine/mines';

/**
 * ---------------------------------------------------------------------------
 *  MINAS DE NEON
 * ---------------------------------------------------------------------------
 *  Lo que engancha de este modo no es el premio: es que al retirarte se destapa
 *  el tablero entero y ves si la siguiente casilla que ibas a tocar era una
 *  bomba. Ese "uf" (o ese "jo") es el motivo de que pulses otra vez, y por eso
 *  la revelacion final esta animada casilla a casilla en vez de aparecer de
 *  golpe.
 * ---------------------------------------------------------------------------
 */

/** Retardo entre casillas al destapar el tablero al final. */
const REVEAL_STEP_MS = 45;

export function MinesScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [round, setRound] = useState<MinesRound | null>(null);
  const [betIndex, setBetIndex] = useState(state.betIndex);
  const [bombs, setBombs] = useState(3);
  /** Cuantas casillas del tablero final ya se han destapado en la animacion. */
  const [revealStep, setRevealStep] = useState(0);

  const stake = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const playing = round?.phase === 'playing';
  const finished = round !== null && round.phase !== 'playing';

  const begin = (): void => {
    if (!player.chargeBet(stake)) return;
    audio.lever();
    setRound(startRound(stake, bombs, systemRng));
    setRevealStep(0);
  };

  /** Destapa el tablero entero, casilla a casilla, cuando la ronda acaba. */
  const runFinalReveal = (): void => {
    let step = 0;
    const id = setInterval(() => {
      step++;
      setRevealStep(step);
      if (step >= MINES_TILES) clearInterval(id);
    }, REVEAL_STEP_MS);
  };

  const settle = (done: MinesRound): void => {
    setRound(done);
    runFinalReveal();

    if (done.payout > 0) player.addCredits(done.payout);
    player.recordTableRound(done.stake, done.payout, 'mines');
    recordEvent({
      kind: 'table',
      table: 'mines',
      wagered: done.stake,
      won: done.payout,
      detail: done.phase,
    });

    if (done.phase === 'cashed') {
      const x = done.payout / done.stake;
      audio.fanfare(x >= 10 ? 'epic' : x >= 4 ? 'mega' : x >= 2 ? 'big' : 'nice');
      particles.current?.burstAt('coins', 0.5, 0.94, Math.min(70, 16 + done.revealed.length * 5));
    } else {
      audio.explosion();
      particles.current?.burstAt('sparks', 0.5, 0.5, 40, ['#ff2b2b', '#ff6b6b', '#ffc73a']);
      document.getElementById('mines-grid')?.classList.add('shaking');
      setTimeout(() => document.getElementById('mines-grid')?.classList.remove('shaking'), 450);
    }
  };

  const tap = (tile: number): void => {
    if (!round || round.phase !== 'playing') return;
    const next = reveal(round, tile);
    if (next === round) return;

    if (next.phase === 'playing') {
      audio.gemPop(next.revealed.length);
      setRound(next);
      return;
    }
    settle(next);
  };

  const collect = (): void => {
    if (!round || round.phase !== 'playing' || round.revealed.length === 0) return;
    settle(cashOut(round));
  };

  const gems = round?.revealed.length ?? 0;
  const currentMultiplier = round?.multiplier ?? 1;
  const nextMultiplier = multiplierAfter(round?.bombs ?? bombs, gems + 1);
  const risk = nextTileRisk(round?.bombs ?? bombs, gems);

  return (
    <div className="relative mx-auto flex w-full max-w-xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-lime-300 text-neon-soft sm:text-3xl">
            {t('mines.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('mines.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      {/* --- Marcador -------------------------------------------------------- */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-lg text-neon-gold">
            {round?.phase === 'busted' ? '—' : `x${currentMultiplier.toFixed(2)}`}
          </div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('russian.multiplier')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-lg text-lime-300">
            {gems}
            <span className="text-chrome-dark">/{safeTiles(round?.bombs ?? bombs)}</span>
          </div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('mines.gems')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-lg text-neon-magenta">{t.pct(risk, 0)}</div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('mines.nextRisk')}
          </div>
        </div>
      </div>

      {/* --- El tablero ------------------------------------------------------ */}
      <div id="mines-grid" className="glass rounded-2xl p-3">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: MINES_TILES }, (_, tile) => {
            const isRevealed = round?.revealed.includes(tile) ?? false;
            const isBomb = round?.bombAt.includes(tile) ?? false;
            const isTheKiller = round?.hitBomb === tile;
            // Al acabar se va destapando el resto del tablero poco a poco.
            const showsSecret = finished && tile < revealStep && !isRevealed;

            return (
              <button
                key={tile}
                type="button"
                disabled={!playing || isRevealed}
                onClick={() => tap(tile)}
                className={`relative aspect-square rounded-lg border font-mono text-2xl transition-all duration-150
                  ${playing && !isRevealed ? 'hover:scale-[1.06] hover:border-lime-300/60 active:scale-95' : ''}
                  ${isRevealed || showsSecret ? 'slam-in' : ''}`}
                style={{
                  borderColor: isTheKiller
                    ? '#ff6b6b'
                    : isRevealed
                      ? '#b6ff3a66'
                      : showsSecret && isBomb
                        ? '#ff6b6b44'
                        : 'rgba(255,255,255,0.10)',
                  background: isTheKiller
                    ? 'radial-gradient(circle, #ff2b2b, #6b0000)'
                    : isRevealed
                      ? 'radial-gradient(circle at 35% 30%, #1c3a1e, #071009 75%)'
                      : showsSecret && isBomb
                        ? '#2a0d0d'
                        : showsSecret
                          ? '#0e1420'
                          : 'radial-gradient(circle at 35% 30%, #1b1430, #0a0714 78%)',
                  boxShadow: isTheKiller
                    ? '0 0 28px #ff2b2baa'
                    : isRevealed
                      ? 'inset 0 0 14px #b6ff3a22'
                      : undefined,
                  // Cada gema entra con un pelin de retraso respecto a la anterior
                  animationDelay: showsSecret ? `${(tile % 5) * 12}ms` : undefined,
                }}
              >
                <span className="absolute inset-0 grid place-items-center">
                  {isRevealed && <span className="text-lime-300">◆</span>}
                  {isTheKiller && <span className="text-white">✷</span>}
                  {showsSecret && isBomb && <span className="text-red-400/70">✷</span>}
                  {showsSecret && !isBomb && <span className="text-lime-300/25">◆</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* --- Veredicto ------------------------------------------------------- */}
      {finished && round && (
        <div className="slam-in mt-3 text-center">
          <div
            className="font-deco text-3xl font-black uppercase tracking-wider"
            style={{
              color: round.phase === 'cashed' ? '#b6ff3a' : '#ff6b6b',
              textShadow: '0 2px 12px #000',
            }}
          >
            {round.phase === 'cashed'
              ? t('mines.cashed', { amount: t.n(round.payout) })
              : t('mines.boom')}
          </div>
          <p className="font-body text-[12px] text-chrome-mid">
            {round.phase === 'cashed' ? t('mines.reveal') : t('mines.boomText')}
          </p>
        </div>
      )}

      {/* --- Controles ------------------------------------------------------- */}
      <div className="mt-4 flex flex-col items-center gap-3">
        {playing ? (
          <NeonButton
            tone="gold"
            size="lg"
            active
            disabled={gems === 0}
            onClick={collect}
          >
            {t('mines.cashOut', { amount: t.n(Math.round(stake * currentMultiplier)) })}
          </NeonButton>
        ) : (
          <>
            <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
              <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('mines.stake')}
              </span>
              <NeonButton size="sm" disabled={betIndex === 0} onClick={() => setBetIndex((i) => Math.max(0, i - 1))}>
                −
              </NeonButton>
              <span className="w-16 text-center font-mono text-neon-gold">{t.n(stake)}</span>
              <NeonButton
                size="sm"
                disabled={betIndex === BET_LEVELS.length - 1}
                onClick={() => setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1))}
              >
                +
              </NeonButton>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('mines.bombs')}
              </span>
              {BOMB_PRESETS.map((preset) => (
                <NeonButton
                  key={preset}
                  size="sm"
                  active={bombs === preset}
                  tone={bombs === preset ? 'magenta' : 'ghost'}
                  onClick={() => setBombs(preset)}
                >
                  {preset} ✷ · x{multiplierAfter(preset, 1).toFixed(2)}
                </NeonButton>
              ))}
            </div>

            <NeonButton
              tone="cyan"
              size="lg"
              active
              disabled={state.credits < stake}
              onClick={begin}
            >
              {finished ? t('mines.again') : t('mines.start')}
            </NeonButton>
          </>
        )}

        {playing && (
          <p className="font-body text-[12px] text-chrome-mid">
            {t('mines.next')}: <span className="font-mono text-neon-cyan">x{nextMultiplier.toFixed(2)}</span>
          </p>
        )}
      </div>

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('mines.rules', { rtp: t.pct(MINES_RTP, 1) })}
      </p>
    </div>
  );
}
