import { useRef, useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { SymbolArt } from '../components/SymbolArt';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { recordEvent } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import { spin } from '@/engine/spin';
import { MACHINES } from '@/data/machines';
import { BET_LEVELS, ROWS } from '@/engine/config';
import {
  DUEL_PAYOUT,
  DUEL_POINTS_TO_WIN,
  DUEL_ROUNDS,
  DUEL_RTP,
  isSweep,
  rivalById,
  startDuel,
  type DuelState,
} from '@/engine/duel';
import type { SymbolId } from '@/engine/types';

/**
 * ---------------------------------------------------------------------------
 *  DUELO DE MAQUINAS
 * ---------------------------------------------------------------------------
 *  Pantalla partida: tu arriba, el rival abajo. La clave del modo es el TIMING:
 *  tus simbolos paran primero y los del rival medio segundo despues, asi que
 *  primero ves lo tuyo y LUEGO sudas lo suyo. Si parasen a la vez no habria
 *  tension ninguna.
 * ---------------------------------------------------------------------------
 */

/** Cuanto tarda en resolverse tu tirada. */
const YOUR_REVEAL_MS = 420;
/** Y cuanto despues aparece la del rival. Aqui esta toda la gracia. */
const RIVAL_DELAY_MS = 620;
/** Pausa antes de dejarte pulsar el siguiente asalto. */
const BETWEEN_ROUNDS_MS = 900;

/** Una fila de tres simbolos: el resumen visual de una tirada. */
function MiniReels({ board, dim }: { board: SymbolId[][] | null; dim?: boolean }) {
  return (
    <div className={`flex gap-1.5 ${dim ? 'opacity-30' : ''}`}>
      {Array.from({ length: 5 }, (_, reel) => (
        <span
          key={reel}
          className="grid h-11 w-11 place-items-center rounded-lg bg-black/45 sm:h-14 sm:w-14"
        >
          {board ? (
            <span key={board[reel]?.[1]} className="slam-in h-4/5 w-4/5">
              <SymbolArt id={board[reel]![Math.floor(ROWS / 2)]!} />
            </span>
          ) : (
            <span className="text-chrome-dark">?</span>
          )}
        </span>
      ))}
    </div>
  );
}

export function DuelScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [duel, setDuel] = useState<DuelState | null>(null);
  const [betIndex, setBetIndex] = useState(state.betIndex);
  const [busy, setBusy] = useState(false);
  const [yourBoard, setYourBoard] = useState<SymbolId[][] | null>(null);
  const [rivalBoard, setRivalBoard] = useState<SymbolId[][] | null>(null);
  const [yourWin, setYourWin] = useState<number | null>(null);
  const [rivalWin, setRivalWin] = useState<number | null>(null);
  const [says, setSays] = useState('');

  const machine = MACHINES[state.machine];
  const stake = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const rival = rivalById(duel?.rivalId ?? 'viper');
  const playing = duel?.phase === 'playing';
  const finished = duel !== null && duel.phase !== 'playing';

  const begin = (): void => {
    if (!player.chargeBet(stake)) return;
    audio.lever();
    setDuel(startDuel(stake, systemRng));
    setYourBoard(null);
    setRivalBoard(null);
    setYourWin(null);
    setRivalWin(null);
    setSays('');
  };

  /**
   * Juega un asalto con el escalonado a mano en vez de con `playRound`: la
   * pantalla necesita ensenar las dos tiradas por separado, y el motor las
   * resuelve de golpe. La regla de quien gana es la misma.
   */
  const playRound = (): void => {
    if (!duel || duel.phase !== 'playing' || busy) return;
    setBusy(true);
    setYourWin(null);
    setRivalWin(null);
    setSays('');

    // Se repite hasta que haya diferencia, igual que en el motor.
    let mine = spin(machine.math, { bet: stake }, systemRng);
    let theirs = spin(machine.math, { bet: stake }, systemRng);
    for (let i = 0; i < 20 && mine.totalWin === theirs.totalWin; i++) {
      mine = spin(machine.math, { bet: stake }, systemRng);
      theirs = spin(machine.math, { bet: stake }, systemRng);
    }

    setYourBoard(mine.finalBoard);
    setRivalBoard(null);
    audio.reelStop(0);

    setTimeout(() => {
      setYourWin(mine.totalWin);
      audio.reelStop(2);
    }, YOUR_REVEAL_MS);

    setTimeout(() => {
      setRivalBoard(theirs.finalBoard);
      setRivalWin(theirs.totalWin);

      const iWon = mine.totalWin >= theirs.totalWin;
      const playerPoints = duel.playerPoints + (iWon ? 1 : 0);
      const rivalPoints = duel.rivalPoints + (iWon ? 0 : 1);

      audio.duelPoint(iWon);
      setSays(iWon ? rival.cheer[state.locale] : rival.taunt[state.locale]);
      if (iWon) particles.current?.burstAt('sparks', 0.5, 0.28, 14, ['#b6ff3a', '#ffc73a']);

      const next: DuelState = {
        ...duel,
        playerPoints,
        rivalPoints,
        rounds: [
          ...duel.rounds,
          { playerWin: mine.totalWin, rivalWin: theirs.totalWin, winner: iWon ? 1 : -1 },
        ],
        phase:
          playerPoints >= DUEL_POINTS_TO_WIN
            ? 'won'
            : rivalPoints >= DUEL_POINTS_TO_WIN
              ? 'lost'
              : 'playing',
        payout:
          playerPoints >= DUEL_POINTS_TO_WIN ? Math.round(duel.stake * DUEL_PAYOUT) : 0,
      };

      setDuel(next);
      if (next.phase !== 'playing') settle(next);
      setTimeout(() => setBusy(false), BETWEEN_ROUNDS_MS);
    }, RIVAL_DELAY_MS);
  };

  const settle = (done: DuelState): void => {
    if (done.payout > 0) player.addCredits(done.payout);
    player.recordTableRound(done.stake, done.payout, 'duel');
    recordEvent({
      kind: 'table',
      table: 'duel',
      wagered: done.stake,
      won: done.payout,
      detail: isSweep(done) ? 'sweep' : done.phase,
    });

    if (done.phase === 'won') {
      audio.fanfare(isSweep(done) ? 'mega' : 'big');
      particles.current?.coinRain(isSweep(done) ? 50 : 30);
    } else {
      audio.noWin();
    }
  };

  /** Los puntitos del marcador. */
  const Pips = ({ points, color }: { points: number; color: string }) => (
    <span className="flex gap-1">
      {Array.from({ length: DUEL_POINTS_TO_WIN }, (_, i) => (
        <span
          key={i}
          className="h-2.5 w-2.5 rounded-full transition-all duration-300"
          style={{
            background: i < points ? color : 'rgba(255,255,255,0.12)',
            boxShadow: i < points ? `0 0 10px ${color}` : undefined,
            transform: i < points ? 'scale(1.15)' : 'scale(1)',
          }}
        />
      ))}
    </span>
  );

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-gold text-neon-soft sm:text-3xl">
            {t('duel.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('duel.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack} disabled={busy}>
          {t('nav.back')}
        </NeonButton>
      </div>

      {duel ? (
        <>
          {/* --- Tu lado ---------------------------------------------------- */}
          <div className="glass rounded-t-2xl border-b-0 px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-deco text-lg font-black uppercase tracking-wide text-neon-cyan">
                {t('duel.you')}
              </span>
              <div className="flex items-center gap-3">
                {yourWin !== null && (
                  <span className="slam-in font-mono text-lg text-lime-300">{t.n(yourWin)}</span>
                )}
                <Pips points={duel.playerPoints} color="#22e8ff" />
              </div>
            </div>
            <MiniReels board={yourBoard} />
          </div>

          {/* --- La linea del medio ---------------------------------------- */}
          <div className="relative z-10 -my-2 flex items-center justify-center">
            <span
              className="rounded-full px-3 py-1 font-deco text-[11px] font-black uppercase tracking-widest"
              style={{ background: '#0a0714', border: '1px solid rgba(255,255,255,0.14)', color: '#9aa7c7' }}
            >
              {t('duel.round', { n: Math.min(DUEL_ROUNDS, duel.rounds.length + (playing ? 1 : 0)) })}
            </span>
          </div>

          {/* --- El rival ---------------------------------------------------- */}
          <div className="glass rounded-b-2xl border-t-0 px-4 py-3">
            <MiniReels board={rivalBoard} dim={rivalBoard === null} />
            <div className="mt-2 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="font-mono text-lg" style={{ color: rival.color }}>
                  {rival.face}
                </span>
                <span
                  className="font-deco text-lg font-black uppercase tracking-wide"
                  style={{ color: rival.color }}
                >
                  {rival.name[state.locale]}
                </span>
              </span>
              <div className="flex items-center gap-3">
                {rivalWin !== null && (
                  <span className="slam-in font-mono text-lg text-chrome-light">{t.n(rivalWin)}</span>
                )}
                <Pips points={duel.rivalPoints} color={rival.color} />
              </div>
            </div>
          </div>

          {/* --- Bocadillo del rival ---------------------------------------- */}
          <div className="mt-2 h-6 text-center">
            {says && (
              <span
                className="slam-in inline-block rounded-full px-3 py-0.5 font-body text-[12px] italic"
                style={{ background: `${rival.color}14`, color: rival.color }}
              >
                “{says}”
              </span>
            )}
          </div>

          {/* --- Veredicto --------------------------------------------------- */}
          {finished && (
            <div className="slam-in mt-2 text-center">
              <div
                className="font-deco text-3xl font-black uppercase tracking-wider"
                style={{
                  color: duel.phase === 'won' ? '#b6ff3a' : '#ff6b6b',
                  textShadow: '0 2px 12px #000',
                }}
              >
                {isSweep(duel) ? t('duel.sweep') : duel.phase === 'won' ? t('duel.won') : t('duel.lost')}
              </div>
              {duel.payout > 0 && (
                <div className="font-mono text-2xl text-neon-gold">+{t.n(duel.payout)}</div>
              )}
            </div>
          )}

          <div className="mt-4 flex justify-center">
            {playing ? (
              <NeonButton tone="gold" size="lg" active disabled={busy} onClick={playRound}>
                {t('duel.spin')}
              </NeonButton>
            ) : (
              <NeonButton
                tone="cyan"
                size="lg"
                active
                disabled={state.credits < stake}
                onClick={begin}
              >
                {t('duel.again')}
              </NeonButton>
            )}
          </div>
        </>
      ) : (
        /* --- Antes de empezar --------------------------------------------- */
        <div className="flex flex-col items-center gap-3 py-6">
          <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('duel.pot')}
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
            <span className="font-mono text-sm text-lime-300">
              → {t.n(Math.round(stake * DUEL_PAYOUT))}
            </span>
          </div>

          <NeonButton
            tone="gold"
            size="lg"
            active
            disabled={state.credits < stake}
            onClick={begin}
          >
            {t('duel.start')}
          </NeonButton>
        </div>
      )}

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('duel.fair', { rtp: t.pct(DUEL_RTP, 1) })}
      </p>
    </div>
  );
}
