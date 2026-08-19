import { useEffect, useRef, useState } from 'react';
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
import { BET_LEVELS, REELS, ROWS } from '@/engine/config';
import {
  COMBO_STEPS,
  FEVER_DURATION_MS,
  FEVER_TIME_BONUS_MS,
  MAX_COMBO_LEVEL,
  applySpin,
  comboMultiplier,
  startFever,
  type FeverState,
} from '@/engine/fever';
import type { SymbolId } from '@/engine/types';

/**
 * ---------------------------------------------------------------------------
 *  FIEBRE DE NEON
 * ---------------------------------------------------------------------------
 *  La misma tragaperras de siempre, pero sin fisica de rodillos: aqui el
 *  tablero CAMBIA DE GOLPE cada pocas decimas. Se pierde el "casi lo tengo" y
 *  se gana un ritmo de metralleta, que es de lo que va el modo.
 *
 *  El reloj es el protagonista y esta arriba del todo, gordo. Cada premio le
 *  suma tiempo, asi que una racha buena se ve crecer la barra: ese es el
 *  gancho.
 * ---------------------------------------------------------------------------
 */

/** Cadencia del giro automatico. */
const AUTO_SPIN_MS = 420;
/** Cada cuanto se refresca el reloj en pantalla. */
const CLOCK_MS = 100;

const COMBO_COLORS = ['#9aa7c7', '#22e8ff', '#b6ff3a', '#ffc73a', '#ff2ea6', '#ffffff'];

export function FeverScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [fever, setFever] = useState<FeverState | null>(null);
  const [betIndex, setBetIndex] = useState(state.betIndex);
  const [board, setBoard] = useState<SymbolId[][] | null>(null);
  const [lastWin, setLastWin] = useState(0);
  const [flash, setFlash] = useState(0);
  const [auto, setAuto] = useState(true);
  const [finished, setFinished] = useState<FeverState | null>(null);

  const feverRef = useRef<FeverState | null>(null);
  const spinningRef = useRef(false);
  const lastTickRef = useRef(0);
  const machine = MACHINES[state.machine];
  const bet = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const running = fever !== null;

  useEffect(() => {
    feverRef.current = fever;
  }, [fever]);

  /** Una sola tirada de la fiebre. */
  const doSpin = (): void => {
    const current = feverRef.current;
    if (!current || current.timeLeft <= 0) return;
    if (!player.chargeBet(bet)) return;

    const result = spin(machine.math, { bet }, systemRng);
    const outcome = applySpin(current, result.totalWin);

    setBoard(result.finalBoard);
    setLastWin(outcome.payout);
    setFever(outcome.state);
    feverRef.current = outcome.state;

    if (outcome.payout > 0) {
      player.addCredits(outcome.payout);
      setFlash((f) => f + 1);
      audio.coin(Math.min(4, outcome.state.combo));
      if (outcome.comboUp) audio.comboUp(outcome.state.combo);
      const x = outcome.payout / bet;
      if (x >= 4) particles.current?.burstAt('coins', 0.5, 0.55, Math.min(40, 10 + x * 3));
      if (outcome.state.combo === MAX_COMBO_LEVEL) {
        particles.current?.burstAt('confetti', 0.5, 0.3, 22);
      }
    } else {
      audio.reelStop(0);
    }
  };

  const begin = (): void => {
    if (state.credits < bet) return;
    audio.lever();
    const fresh = startFever();
    setFever(fresh);
    feverRef.current = fresh;
    setFinished(null);
    setLastWin(0);
    setBoard(null);
    lastTickRef.current = performance.now();
  };

  /** El reloj. Corre aparte de las tiradas para que no dependa de ellas. */
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const current = feverRef.current;
      if (!current) return;

      const now = performance.now();
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;

      const left = Math.max(0, current.timeLeft - elapsed);
      const next = { ...current, timeLeft: left };
      feverRef.current = next;
      setFever(next);

      // Cuenta atras sonora en los ultimos 5 segundos.
      if (left > 0 && left < 5_000 && Math.floor(left / 1000) !== Math.floor((left + elapsed) / 1000)) {
        audio.clockTick(true);
      }

      if (left <= 0) end(next);
    }, CLOCK_MS);
    return () => clearInterval(id);
  }, [running]);

  /** El giro automatico. */
  useEffect(() => {
    if (!running || !auto) return;
    const id = setInterval(() => {
      if (!spinningRef.current) doSpin();
    }, AUTO_SPIN_MS);
    return () => clearInterval(id);
    // `bet` entra a proposito: cambiarla a mitad reinicia el intervalo.
  }, [running, auto, bet]);

  const end = (final: FeverState): void => {
    feverRef.current = null;
    setFever(null);
    setFinished(final);

    player.recordTableRound(final.spins * bet, final.banked, 'fever');
    recordEvent({
      kind: 'table',
      table: 'fever',
      wagered: final.spins * bet,
      won: final.banked,
      detail: final.bestCombo >= MAX_COMBO_LEVEL ? 'maxCombo' : 'done',
    });

    audio.fanfare(final.banked > final.spins * bet ? 'big' : 'nice');
    particles.current?.coinRain(Math.min(60, 14 + Math.round(final.banked / Math.max(1, bet))));
  };

  const combo = fever?.combo ?? 0;
  const comboColor = COMBO_COLORS[combo]!;
  const timeLeft = fever?.timeLeft ?? FEVER_DURATION_MS;
  const timeRatio = Math.min(1, timeLeft / FEVER_DURATION_MS);
  const urgent = timeLeft < 8_000;

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-magenta text-neon-soft sm:text-3xl">
            {t('fever.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('fever.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack} disabled={running}>
          {t('nav.back')}
        </NeonButton>
      </div>

      {/* --- EL RELOJ, que es lo mas importante de la pantalla -------------- */}
      <div className="glass mb-3 rounded-xl px-3 py-2">
        <div className="mb-1 flex items-baseline justify-between">
          <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
            {t('fever.timeLeft')}
          </span>
          <span
            className={`font-mono text-2xl tabular-nums ${urgent ? 'animate-pulse' : ''}`}
            style={{ color: urgent ? '#ff6b6b' : '#e9ecff' }}
          >
            {(timeLeft / 1000).toFixed(1)}s
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-100"
            style={{
              width: `${timeRatio * 100}%`,
              background: urgent
                ? 'linear-gradient(90deg, #ff2b2b, #ff6b6b)'
                : `linear-gradient(90deg, #22e8ff, ${comboColor})`,
              boxShadow: `0 0 12px ${urgent ? '#ff2b2b' : comboColor}`,
            }}
          />
        </div>
      </div>

      {/* --- Combo y acumulado ---------------------------------------------- */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="glass rounded-lg px-2 py-2">
          <div
            key={combo}
            className="slam-in font-mono text-2xl font-black"
            style={{ color: comboColor, textShadow: `0 0 14px ${comboColor}` }}
          >
            x{comboMultiplier(combo)}
          </div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('fever.combo')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-2xl text-neon-gold">{t.n(fever?.banked ?? finished?.banked ?? 0)}</div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('fever.total')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div
            key={flash}
            className={`font-mono text-2xl ${lastWin > 0 ? 'slam-in text-lime-300' : 'text-chrome-dark'}`}
          >
            {lastWin > 0 ? `+${t.n(lastWin)}` : '—'}
          </div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('ui.win')}
          </div>
        </div>
      </div>

      {/* --- Escalera de combo ---------------------------------------------- */}
      <div className="mb-3 flex justify-center gap-1">
        {COMBO_STEPS.map((step, level) => (
          <span
            key={step}
            className="rounded px-2 py-0.5 font-mono text-[11px] transition-all duration-200"
            style={{
              background: level <= combo ? `${COMBO_COLORS[level]}22` : '#ffffff08',
              color: level <= combo ? COMBO_COLORS[level] : '#4a5578',
              border: `1px solid ${level === combo ? COMBO_COLORS[level] : 'transparent'}`,
              transform: level === combo ? 'scale(1.12)' : 'scale(1)',
            }}
          >
            x{step}
          </span>
        ))}
      </div>

      {/* --- El tablero ------------------------------------------------------ */}
      <div
        className="glass relative overflow-hidden rounded-2xl p-2"
        style={{
          boxShadow: combo >= 3 ? `inset 0 0 40px ${comboColor}33, 0 0 24px ${comboColor}44` : undefined,
        }}
      >
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: REELS }, (_, reel) =>
            Array.from({ length: ROWS }, (_, row) => {
              const symbol = board?.[reel]?.[row];
              return (
                <span
                  key={`${reel}-${row}`}
                  className="grid aspect-square place-items-center rounded-lg bg-black/40"
                  style={{ gridColumn: reel + 1, gridRow: row + 1 }}
                >
                  {symbol ? (
                    <span key={`${symbol}-${flash}-${reel}-${row}`} className="slam-in h-4/5 w-4/5">
                      <SymbolArt id={symbol} />
                    </span>
                  ) : (
                    <span className="text-chrome-dark">·</span>
                  )}
                </span>
              );
            }),
          )}
        </div>

        {lastWin > 0 && (
          <div
            key={`bonus-${flash}`}
            className="float-up pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 font-mono text-sm text-lime-300"
          >
            {t('fever.timeBonus', { seconds: (FEVER_TIME_BONUS_MS / 1000).toFixed(1) })}
          </div>
        )}
      </div>

      {/* --- Controles ------------------------------------------------------- */}
      <div className="mt-4 flex flex-col items-center gap-3">
        {running ? (
          <div className="flex items-center gap-2">
            <NeonButton tone="magenta" size="lg" active onClick={doSpin}>
              {t('fever.spin')}
            </NeonButton>
            <NeonButton
              size="sm"
              active={auto}
              tone={auto ? 'cyan' : 'ghost'}
              onClick={() => setAuto((a) => !a)}
            >
              {t('ui.autoplay')}
            </NeonButton>
          </div>
        ) : (
          <>
            {finished && (
              <div className="slam-in text-center">
                <div className="font-deco text-2xl font-black uppercase tracking-widest text-chrome-light">
                  {t('fever.over')}
                </div>
                <div className="font-deco text-3xl font-black text-neon-gold">
                  {t('fever.result', { amount: t.n(finished.banked) })}
                </div>
                {finished.bestCombo >= MAX_COMBO_LEVEL && (
                  <div className="font-deco text-lg font-black uppercase tracking-widest text-neon-magenta">
                    {t('fever.maxCombo')}
                  </div>
                )}
              </div>
            )}

            <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
              <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('ui.bet')}
              </span>
              <NeonButton size="sm" disabled={betIndex === 0} onClick={() => setBetIndex((i) => Math.max(0, i - 1))}>
                −
              </NeonButton>
              <span className="w-16 text-center font-mono text-neon-gold">{t.n(bet)}</span>
              <NeonButton
                size="sm"
                disabled={betIndex === BET_LEVELS.length - 1}
                onClick={() => setBetIndex((i) => Math.min(BET_LEVELS.length - 1, i + 1))}
              >
                +
              </NeonButton>
            </div>

            <NeonButton
              tone="magenta"
              size="lg"
              active
              disabled={state.credits < bet}
              onClick={begin}
            >
              {finished ? t('fever.again') : t('fever.start')}
            </NeonButton>
          </>
        )}
      </div>

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('fever.rules', {
          bonus: (FEVER_TIME_BONUS_MS / 1000).toFixed(1),
          rtp: t.pct(0.97, 1),
        })}
      </p>
    </div>
  );
}
