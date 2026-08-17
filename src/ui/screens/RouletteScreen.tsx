import { useCallback, useEffect, useRef, useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { CreditCounter } from '../components/CreditCounter';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { recordEvent } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import {
  colorOf,
  ROULETTE_HOUSE_EDGE,
  spinRoulette,
  WHEEL_ORDER,
  type RouletteBet,
  type RouletteBetType,
  type RouletteResult,
} from '@/engine/roulette';
import { easeOutQuint } from '@/ui/effects/easing';

/**
 * ---------------------------------------------------------------------------
 *  RULETA EUROPEA
 * ---------------------------------------------------------------------------
 *  Rueda de 37 casillas dibujada en SVG y una bola que da vueltas y frena con
 *  la misma curva que los rodillos de la tragaperras, para que las dos mesas se
 *  sientan del mismo juego.
 *
 *  El aviso del 2,7% no esta escondido en ningun menu: esta debajo del tapete.
 * ---------------------------------------------------------------------------
 */

const CHIP_VALUES = [10, 50, 100, 500];
const SPIN_MS = 4200;

const CHIP_COLORS: Record<number, string> = {
  10: '#22e8ff',
  50: '#b6ff3a',
  100: '#ff2ea6',
  500: '#ffc73a',
};

/** La rueda: 37 sectores con su color y su numero. */
function Wheel({ angle, result }: { angle: number; result: number | null }) {
  const step = 360 / WHEEL_ORDER.length;

  return (
    <svg viewBox="-52 -52 104 104" className="h-full w-full" aria-hidden>
      <circle r="50" fill="#0a0416" stroke="#9aa7c7" strokeWidth="1.5" />
      <g transform={`rotate(${angle})`}>
        {WHEEL_ORDER.map((n, i) => {
          const start = (i * step - 90) * (Math.PI / 180);
          const end = ((i + 1) * step - 90) * (Math.PI / 180);
          const color = colorOf(n);
          const fill = color === 'green' ? '#16a34a' : color === 'red' ? '#dc2626' : '#171727';
          const mid = (start + end) / 2;

          return (
            <g key={n}>
              <path
                d={`M0,0 L${Math.cos(start) * 48},${Math.sin(start) * 48} A48,48 0 0,1 ${
                  Math.cos(end) * 48
                },${Math.sin(end) * 48} Z`}
                fill={fill}
                stroke="#00000055"
                strokeWidth="0.3"
              />
              <text
                x={Math.cos(mid) * 40}
                y={Math.sin(mid) * 40}
                fontSize="5"
                fill="#ffffff"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${i * step + step / 2},${Math.cos(mid) * 40},${
                  Math.sin(mid) * 40
                })`}
                fontFamily="'Share Tech Mono', monospace"
              >
                {n}
              </text>
            </g>
          );
        })}
      </g>

      {/* Buje central */}
      <circle r="14" fill="#120a24" stroke="#9aa7c7" strokeWidth="1" />
      <circle r="5" fill="#9aa7c7" />

      {/* Marca fija donde cae la bola */}
      <polygon points="0,-52 -3.5,-44 3.5,-44" fill="#ffc73a" />
      {result !== null && (
        <text
          y="2"
          fontSize="9"
          textAnchor="middle"
          fill={colorOf(result) === 'red' ? '#ff6b6b' : colorOf(result) === 'green' ? '#4ade80' : '#e9ecff'}
          fontFamily="'Share Tech Mono', monospace"
        >
          {result}
        </text>
      )}
    </svg>
  );
}

export function RouletteScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [bets, setBets] = useState<RouletteBet[]>([]);
  const [chip, setChip] = useState(CHIP_VALUES[1]!);
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [result, setResult] = useState<RouletteResult | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const frame = useRef(0);

  const totalBet = bets.reduce((sum, b) => sum + b.amount, 0);

  const addBet = (type: RouletteBetType, number?: number) => {
    if (spinning) return;
    if (state.credits < totalBet + chip) return;
    audio.button();
    setBets((current) => {
      const key = (b: RouletteBet) => `${b.type}:${b.number ?? ''}`;
      const target = key({ type, number, amount: 0 });
      const existing = current.find((b) => key(b) === target);
      if (existing) {
        return current.map((b) => (key(b) === target ? { ...b, amount: b.amount + chip } : b));
      }
      return [...current, { type, number, amount: chip }];
    });
  };

  const clearBets = () => {
    if (spinning) return;
    audio.button();
    setBets([]);
  };

  const undoBet = () => {
    if (spinning) return;
    audio.button();
    setBets((current) => current.slice(0, -1));
  };

  const spin = useCallback(() => {
    if (spinning || bets.length === 0) return;
    if (!player.chargeBet(totalBet)) return;

    setSpinning(true);
    setResult(null);
    audio.lever();

    const outcome = spinRoulette(bets, systemRng);
    const step = 360 / WHEEL_ORDER.length;
    // La rueda gira varias vueltas y frena justo en la casilla que ha salido.
    const target = 360 * 5 - (outcome.wheelIndex * step + step / 2);
    const from = angle % 360;
    const start = performance.now();
    let lastTick = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / SPIN_MS);
      const eased = easeOutQuint(p);
      setAngle(from + (target - from) * eased);

      // El sonido de la bola se espacia igual que se frena la rueda.
      const tickIndex = Math.floor(eased * 42);
      if (tickIndex !== lastTick) {
        lastTick = tickIndex;
        audio.rouletteBall(1 - p);
      }

      if (p < 1) {
        frame.current = requestAnimationFrame(tick);
        return;
      }

      // --- Resultado ---
      setResult(outcome);
      setHistory((h) => [outcome.number, ...h].slice(0, 12));
      setSpinning(false);

      player.recordTableRound(outcome.wagered, outcome.returned, 'roulette');
      if (outcome.returned > 0) {
        player.addCredits(outcome.returned);
        audio.fanfare(outcome.returned >= outcome.wagered * 10 ? 'big' : 'nice');
        particles.current?.burstAt('coins', 0.5, 0.9, 26);
      } else {
        audio.noWin();
      }
      recordEvent({
        kind: 'table',
        table: 'roulette',
        wagered: outcome.wagered,
        won: outcome.returned,
      });
    };

    frame.current = requestAnimationFrame(tick);
  }, [spinning, bets, totalBet, angle]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const outsideBets: { type: RouletteBetType; label: string; color?: string }[] = [
    { type: 'red', label: t('roulette.red'), color: '#dc2626' },
    { type: 'black', label: t('roulette.black'), color: '#171727' },
    { type: 'even', label: t('roulette.even') },
    { type: 'odd', label: t('roulette.odd') },
    { type: 'low', label: t('roulette.low') },
    { type: 'high', label: t('roulette.high') },
    { type: 'dozen1', label: t('roulette.dozen1') },
    { type: 'dozen2', label: t('roulette.dozen2') },
    { type: 'dozen3', label: t('roulette.dozen3') },
  ];

  const betOn = (type: RouletteBetType, number?: number) =>
    bets.find((b) => b.type === type && b.number === number)?.amount ?? 0;

  return (
    <div className="relative mx-auto w-full max-w-3xl px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-magenta text-neon-soft sm:text-3xl">
          {t('roulette.title')}
        </h1>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,260px)_1fr]">
        {/* --- La rueda ---------------------------------------------------- */}
        <div>
          <div className="mx-auto aspect-square w-full max-w-[260px]">
            <Wheel angle={angle} result={result?.number ?? null} />
          </div>

          {result && !spinning && (
            <div className="mt-2 text-center font-deco text-xl uppercase tracking-widest text-neon-gold">
              {t('roulette.wins', { n: result.number })}
              {result.returned > 0 && (
                <span className="ml-2 text-neon-lime">+{t.n(result.returned)}</span>
              )}
            </div>
          )}

          {/* Ultimos numeros */}
          {history.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 font-body text-[10px] uppercase tracking-widest text-chrome-dark">
                {t('roulette.lastNumbers')}
              </div>
              <div className="flex flex-wrap gap-1">
                {history.map((n, i) => (
                  <span
                    key={`${n}-${i}`}
                    className="grid h-6 w-6 place-items-center rounded font-mono text-[11px]"
                    style={{
                      background:
                        colorOf(n) === 'red'
                          ? '#dc262633'
                          : colorOf(n) === 'green'
                            ? '#16a34a33'
                            : '#17172799',
                      color:
                        colorOf(n) === 'red'
                          ? '#ff8f8f'
                          : colorOf(n) === 'green'
                            ? '#4ade80'
                            : '#c7d2e8',
                    }}
                  >
                    {n}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* --- El tapete ---------------------------------------------------- */}
        <div>
          {/* Numeros del 0 al 36 */}
          <div className="mb-2 grid grid-cols-[repeat(13,minmax(0,1fr))] gap-[3px]">
            <button
              type="button"
              onClick={() => addBet('straight', 0)}
              className="row-span-3 grid place-items-center rounded bg-green-700/40 font-mono text-sm text-green-200 transition-colors hover:bg-green-600/60"
            >
              0{betOn('straight', 0) > 0 && <span className="text-[9px]">·{betOn('straight', 0)}</span>}
            </button>
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
              const amount = betOn('straight', n);
              const red = colorOf(n) === 'red';
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => addBet('straight', n)}
                  className={`relative grid aspect-square place-items-center rounded font-mono text-[11px] transition-colors ${
                    red
                      ? 'bg-red-700/40 text-red-100 hover:bg-red-600/60'
                      : 'bg-white/10 text-chrome-light hover:bg-white/20'
                  }`}
                >
                  {n}
                  {amount > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-neon-gold font-mono text-[7px] text-black">
                      ●
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Apuestas de fuera */}
          <div className="mb-3 grid grid-cols-3 gap-1.5">
            {outsideBets.map((b) => {
              const amount = betOn(b.type);
              return (
                <button
                  key={b.type}
                  type="button"
                  onClick={() => addBet(b.type)}
                  className="glass relative rounded-lg px-2 py-2 font-body text-[11px] uppercase tracking-wider text-chrome-light transition-colors hover:bg-white/10"
                  style={b.color ? { borderColor: `${b.color}88` } : undefined}
                >
                  {b.label}
                  {amount > 0 && (
                    <span className="ml-1 font-mono text-[10px] text-neon-gold">
                      {t.n(amount)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Fichas */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-dark">
              {t('roulette.chip')}
            </span>
            {CHIP_VALUES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setChip(value)}
                className={`grid h-10 w-10 place-items-center rounded-full border-2 font-mono text-[11px] transition-transform ${
                  chip === value ? 'scale-110' : 'opacity-60'
                }`}
                style={{
                  borderColor: CHIP_COLORS[value],
                  color: CHIP_COLORS[value],
                  background: `${CHIP_COLORS[value]}22`,
                  boxShadow: chip === value ? `0 0 14px ${CHIP_COLORS[value]}88` : undefined,
                }}
              >
                {value}
              </button>
            ))}
          </div>

          {/* Controles */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="glass rounded-lg px-3 py-1.5">
              <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('roulette.totalBet')}
              </span>{' '}
              <CreditCounter value={totalBet} duration={200} className="text-neon-gold" />
            </div>
            <NeonButton size="sm" onClick={undoBet} disabled={bets.length === 0 || spinning}>
              {t('roulette.undo')}
            </NeonButton>
            <NeonButton size="sm" onClick={clearBets} disabled={bets.length === 0 || spinning}>
              {t('roulette.clear')}
            </NeonButton>
            <NeonButton
              tone="magenta"
              size="lg"
              active
              onClick={spin}
              disabled={spinning || bets.length === 0}
              className="flex-1"
            >
              {spinning ? t('ui.spinning') : t('roulette.spin')}
            </NeonButton>
          </div>

          {bets.length === 0 && !spinning && (
            <div className="mt-2 font-body text-xs text-chrome-dark">{t('roulette.placeBet')}</div>
          )}
        </div>
      </div>

      {/* --- La ventaja de la casa, a la vista ---------------------------- */}
      <p className="mt-4 rounded-xl border border-neon-gold/25 bg-neon-gold/5 px-4 py-2 font-body text-[12px] leading-relaxed text-chrome-mid">
        {t('roulette.zeroNote')}{' '}
        <span className="text-neon-gold">
          {t('ui.rtp')} {t.pct(1 - ROULETTE_HOUSE_EDGE)}
        </span>
      </p>
    </div>
  );
}
