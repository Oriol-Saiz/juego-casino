import { useEffect, useRef, useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { recordEvent } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import { BET_LEVELS } from '@/engine/config';
import {
  CRASH_RTP,
  cashOut,
  heatOf,
  multiplierAt,
  startRound,
  type CrashRound,
} from '@/engine/crash';

/**
 * ---------------------------------------------------------------------------
 *  EL COHETE
 * ---------------------------------------------------------------------------
 *  Todo el nervio de este modo esta en que el numero sube DELANTE DE TI y tu
 *  decides cuando parar. Por eso nada de esto pasa por el estado de React: un
 *  unico bucle de rAF escribe directamente en el DOM (el texto del
 *  multiplicador, la curva, el tinte de la pantalla). React solo se entera
 *  cuando la ronda empieza o termina, que es cuando cambia la interfaz de
 *  verdad.
 *
 *  El truco visual: la curva se redibuja entera cada fotograma pero con los
 *  ejes re-escalados, asi que el cohete siempre esta cerca del borde y da la
 *  sensacion de que se escapa por mucho que suba.
 * ---------------------------------------------------------------------------
 */

/** Cuantas rondas se recuerdan en la tira del historial. */
const HISTORY_SIZE = 14;
/** Objetivos rapidos para la retirada automatica. */
const AUTO_TARGETS = [0, 1.5, 2, 3, 5, 10];
/** Pausa entre que revienta (o cobras) y puedes volver a jugar. */
const AFTERMATH_MS = 1600;

type Phase = 'idle' | 'flying' | 'cashed' | 'busted';

/** Estrellas del fondo, generadas una vez. */
const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 37.5) % 100,
  y: (i * 61.3) % 100,
  r: 0.25 + ((i * 7) % 5) * 0.14,
  speed: 0.35 + ((i * 13) % 7) * 0.12,
}));

export function CrashScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [phase, setPhase] = useState<Phase>('idle');
  const [betIndex, setBetIndex] = useState(state.betIndex);
  const [autoTarget, setAutoTarget] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const [result, setResult] = useState<CrashRound | null>(null);
  const [best, setBest] = useState(0);

  // Todo lo que cambia 60 veces por segundo vive en refs, no en el estado.
  const roundRef = useRef<CrashRound | null>(null);
  const startedAtRef = useRef(0);
  const rafRef = useRef<number>();
  const labelRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const rocketRef = useRef<HTMLDivElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<SVGGElement>(null);
  const cashRef = useRef<HTMLButtonElement>(null);
  const lastWholeRef = useRef(1);

  const stake = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const flying = phase === 'flying';

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    audio.rocketStop();
  }, []);

  /** Redibuja la curva con los ejes ajustados al momento actual. */
  const paint = (elapsed: number, multiplier: number): void => {
    // Los ejes crecen con el cohete: siempre queda cerca de la esquina.
    const maxX = Math.max(5_000, elapsed * 1.12);
    const maxY = Math.max(2, multiplier * 1.12);

    let d = 'M 0 100';
    const STEPS = 46;
    for (let i = 1; i <= STEPS; i++) {
      const time = (elapsed * i) / STEPS;
      const x = (time / maxX) * 100;
      const y = 100 - ((multiplierAt(time) - 1) / (maxY - 1)) * 100;
      d += ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
    }

    pathRef.current?.setAttribute('d', d);
    glowRef.current?.setAttribute('d', d);

    const tipX = (elapsed / maxX) * 100;
    const tipY = 100 - ((multiplier - 1) / (maxY - 1)) * 100;
    if (rocketRef.current) {
      // Se coloca en porcentaje sobre el contenedor, no dentro del SVG: ese
      // SVG va con preserveAspectRatio="none" y deformaria el cohete.
      rocketRef.current.style.left = `${tipX}%`;
      rocketRef.current.style.top = `${tipY}%`;
    }

    // El campo de estrellas corre hacia abajo cada vez mas rapido.
    starsRef.current?.setAttribute('transform', `translate(0 ${(elapsed * 0.004) % 100})`);
  };

  const stopLoop = (): void => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = undefined;
  };

  /** Cierra la ronda: paga, celebra y deja el sitio listo para la siguiente. */
  const settle = (round: CrashRound, crashedAt: number): void => {
    stopLoop();
    roundRef.current = null;
    audio.rocketStop();
    setResult(round);
    setPhase(round.phase === 'cashed' ? 'cashed' : 'busted');
    setHistory((h) => [crashedAt, ...h].slice(0, HISTORY_SIZE));

    if (round.payout > 0) player.addCredits(round.payout);
    player.recordTableRound(round.stake, round.payout, 'crash');
    recordEvent({
      kind: 'table',
      table: 'crash',
      wagered: round.stake,
      won: round.payout,
      detail: round.phase,
    });

    if (round.phase === 'cashed') {
      setBest((b) => Math.max(b, round.cashedAt));
      const x = round.cashedAt;
      audio.fanfare(x >= 10 ? 'epic' : x >= 5 ? 'mega' : x >= 2 ? 'big' : 'nice');
      particles.current?.burstAt('coins', 0.5, 0.9, Math.min(80, 18 + Math.round(x * 6)));
      if (x >= 5) particles.current?.burstAt('confetti', 0.5, 0.35, 40);
      if (tintRef.current) tintRef.current.style.background = 'radial-gradient(circle, #b6ff3a22, transparent 70%)';
    } else {
      audio.explosion();
      particles.current?.burstAt('sparks', 0.72, 0.3, 46, ['#ff2b2b', '#ff6b6b', '#ffc73a']);
      document.getElementById('crash-stage')?.classList.add('shaking');
      if (tintRef.current) tintRef.current.style.background = 'radial-gradient(circle, #ff2b2b33, transparent 70%)';
      setTimeout(() => document.getElementById('crash-stage')?.classList.remove('shaking'), 450);
    }

    setTimeout(() => setPhase('idle'), AFTERMATH_MS);
  };

  const begin = (): void => {
    if (phase === 'flying') return;
    if (!player.chargeBet(stake)) return;

    const round = startRound(stake, autoTarget > 0 ? autoTarget : null, systemRng);
    roundRef.current = round;
    startedAtRef.current = performance.now();
    lastWholeRef.current = 1;
    setResult(null);
    setPhase('flying');
    audio.rocketStart();
    if (tintRef.current) tintRef.current.style.background = 'transparent';

    const frame = (): void => {
      const current = roundRef.current;
      if (!current) return;

      const elapsed = performance.now() - startedAtRef.current;
      const m = multiplierAt(elapsed);

      // 1. Ha reventado.
      if (m >= current.crashPoint) {
        paint(elapsed, current.crashPoint);
        if (labelRef.current) labelRef.current.textContent = `x${current.crashPoint.toFixed(2)}`;
        settle({ ...current, phase: 'busted', cashedAt: 0, payout: 0 }, current.crashPoint);
        return;
      }

      // 2. Retirada automatica.
      if (current.autoCashOut !== null && m >= current.autoCashOut) {
        const done = cashOut(current, current.autoCashOut);
        paint(elapsed, current.autoCashOut);
        if (labelRef.current) labelRef.current.textContent = `x${done.cashedAt.toFixed(2)}`;
        settle(done, current.crashPoint);
        return;
      }

      // 3. Sigue volando: pintar y modular el sonido.
      paint(elapsed, m);
      if (labelRef.current) {
        labelRef.current.textContent = `x${m.toFixed(2)}`;
        labelRef.current.style.color = heatOf(m);
        labelRef.current.style.textShadow = `0 0 ${12 + Math.min(40, m * 3)}px ${heatOf(m)}`;
      }
      if (cashRef.current) {
        cashRef.current.textContent = `${t('crash.cashOut')} ${Math.round(current.stake * m)}`;
      }
      if (tintRef.current && m >= 2) {
        const strength = Math.min(0.3, (m - 2) * 0.012);
        tintRef.current.style.background = `radial-gradient(circle, ${heatOf(m)}${Math.round(strength * 255)
          .toString(16)
          .padStart(2, '0')}, transparent 70%)`;
      }

      // Un golpe seco cada vez que se cruza un entero: marca el ritmo.
      const whole = Math.floor(m);
      if (whole > lastWholeRef.current) {
        lastWholeRef.current = whole;
        audio.gemPop(whole);
        labelRef.current?.animate(
          [{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
          { duration: 220, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
        );
      }
      audio.rocketThrust(Math.min(1, (m - 1) / 12));

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  const collect = (): void => {
    const current = roundRef.current;
    if (!current) return;
    const elapsed = performance.now() - startedAtRef.current;
    const done = cashOut(current, multiplierAt(elapsed));
    settle(done, current.crashPoint);
  };

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-cyan text-neon-soft sm:text-3xl">
            {t('crash.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('crash.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      {/* --- Historial: la tira que te hace creer que ves patrones ---------- */}
      <div className="mb-2 flex flex-wrap gap-1">
        {history.length === 0 && (
          <span className="font-body text-[10px] uppercase tracking-widest text-chrome-dark">
            {t('crash.noHistory')}
          </span>
        )}
        {history.map((h, i) => (
          <span
            key={`${i}-${h}`}
            className="slam-in rounded-full px-2 py-0.5 font-mono text-[11px]"
            style={{
              color: heatOf(h),
              background: `${heatOf(h)}18`,
              border: `1px solid ${heatOf(h)}44`,
            }}
          >
            {h.toFixed(2)}
          </span>
        ))}
      </div>

      {/* --- El cielo -------------------------------------------------------- */}
      <div
        id="crash-stage"
        className="glass relative overflow-hidden rounded-2xl"
        style={{ background: 'linear-gradient(180deg, #05030f 0%, #0a0518 60%, #100722 100%)' }}
      >
        <div ref={tintRef} className="pointer-events-none absolute inset-0 transition-[background] duration-200" />

        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-72 w-full sm:h-[26rem]">
          <defs>
            <linearGradient id="crashLine" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#22e8ff" />
              <stop offset="55%" stopColor="#ff2ea6" />
              <stop offset="100%" stopColor="#ffc73a" />
            </linearGradient>
          </defs>

          {/* Estrellas que caen: la sensacion de velocidad sin coste */}
          <g ref={starsRef}>
            {[0, -100].map((offset) =>
              STARS.map((s, i) => (
                <circle
                  key={`${offset}-${i}`}
                  cx={s.x}
                  cy={s.y + offset}
                  r={s.r}
                  fill="#ffffff"
                  opacity={0.15 + s.speed * 0.25}
                />
              )),
            )}
          </g>

          {/* Rejilla de fondo */}
          {[20, 40, 60, 80].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#ffffff" strokeOpacity="0.05" strokeWidth="0.3" />
          ))}

          <path ref={glowRef} d="M 0 100" fill="none" stroke="url(#crashLine)" strokeWidth="3.5" strokeOpacity="0.28" strokeLinecap="round" />
          <path ref={pathRef} d="M 0 100" fill="none" stroke="url(#crashLine)" strokeWidth="1.1" strokeLinecap="round" />

        </svg>

        {/* El cohete, fuera del SVG para que no se deforme */}
        <div
          ref={rocketRef}
          className="pointer-events-none absolute -ml-3 -mt-3 h-6 w-6"
          style={{ left: '0%', top: '100%' }}
        >
          <div
            className={`h-full w-full transition-opacity duration-200 ${
              flying ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              clipPath: 'polygon(50% 0%, 100% 100%, 50% 78%, 0% 100%)',
              background: 'linear-gradient(180deg, #ffffff, #ffc73a)',
              transform: 'rotate(38deg)',
              filter: 'drop-shadow(0 0 8px #ffc73a)',
            }}
          />
        </div>

        {/* El numero, que es el protagonista absoluto */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <div
              ref={labelRef}
              className={`font-mono font-black tabular-nums transition-[font-size] duration-200 ${
                phase === 'idle' || flying ? 'text-5xl sm:text-7xl' : 'text-4xl sm:text-5xl'
              }`}
              style={{
                color: '#22e8ff',
                textShadow: '0 0 12px #22e8ff, 0 2px 14px #000',
              }}
            >
              x1.00
            </div>
            {phase === 'busted' && (
              <div
                className="slam-in mt-2 font-deco text-3xl font-black uppercase tracking-widest text-red-400 sm:text-4xl"
                style={{ textShadow: '0 2px 16px #000' }}
              >
                {t('crash.busted')}
              </div>
            )}
            {phase === 'cashed' && result && (
              <div
                className="slam-in mt-2 font-deco text-3xl font-black uppercase tracking-widest text-lime-300 sm:text-4xl"
                style={{ textShadow: '0 2px 16px #000' }}
              >
                +{t.n(result.payout)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- Controles ------------------------------------------------------- */}
      <div className="mt-4 flex flex-col items-center gap-3">
        {flying ? (
          <button
            ref={cashRef}
            type="button"
            onClick={collect}
            className="no-select w-full max-w-sm rounded-xl border-2 border-neon-gold bg-neon-gold/20 px-6 py-4
              font-deco text-xl font-black uppercase tracking-widest text-neon-gold
              shadow-[0_0_30px_#ffc73a66] transition-transform active:scale-[0.97]"
          >
            {t('crash.cashOut')}
          </button>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
                <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                  {t('crash.stake')}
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
            </div>

            {/* Retirada automatica: la fijas y solo miras */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('crash.auto')}
              </span>
              {AUTO_TARGETS.map((target) => (
                <NeonButton
                  key={target}
                  size="sm"
                  active={autoTarget === target}
                  tone={autoTarget === target ? 'cyan' : 'ghost'}
                  onClick={() => setAutoTarget(target)}
                >
                  {target === 0 ? t('crash.manual') : `x${target}`}
                </NeonButton>
              ))}
            </div>

            <NeonButton
              tone="cyan"
              size="lg"
              active
              disabled={state.credits < stake || phase !== 'idle'}
              onClick={begin}
            >
              {t('crash.launch')}
            </NeonButton>
          </>
        )}

        {best > 0 && (
          <p className="font-body text-[11px] text-chrome-mid">
            {t('crash.best', { multiplier: best.toFixed(2) })}
          </p>
        )}
      </div>

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('crash.fairness', { rtp: t.pct(CRASH_RTP, 1) })}
      </p>
    </div>
  );
}
