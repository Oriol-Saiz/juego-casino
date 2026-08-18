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
  CHAMBERS,
  RISK_LEVELS,
  RUSSIAN_RTP,
  cashOut,
  maxPulls,
  multiplierAfter,
  nextChamberRisk,
  pullTrigger,
  startRound,
  type RiskId,
  type RussianRound,
} from '@/engine/russianRoulette';

/**
 * ---------------------------------------------------------------------------
 *  RULETA RUSA - el modo final
 * ---------------------------------------------------------------------------
 *  Un tambor de neon de 6 camaras. Lo unico que se funde aqui son fichas
 *  virtuales: no hay nadie apuntando a nada, y el juego no lo insinua.
 *
 *  El nervio esta en el timing: el tambor gira, hay una pausa larga con el
 *  latido de fondo, y solo entonces se revela la camara. Esa espera es la mitad
 *  del juego, y por eso esta escrita como una constante y no improvisada.
 * ---------------------------------------------------------------------------
 */

/** Cuanto dura el giro del tambor antes de revelar la camara. */
const SPIN_MS = 900;
/** Pausa extra de tension antes del veredicto. */
const REVEAL_MS = 520;

const RISK_COLORS: Record<RiskId, string> = {
  calm: '#22e8ff',
  tense: '#ffc73a',
  insane: '#ff2ea6',
};

/** El tambor: 6 camaras en circulo, las gastadas se apagan. */
function Cylinder({
  round,
  spinning,
  angle,
}: {
  round: RussianRound | null;
  spinning: boolean;
  angle: number;
}) {
  const radius = 74;
  const busted = round?.phase === 'busted';

  return (
    <div className="relative mx-auto h-56 w-56 sm:h-64 sm:w-64">
      {/* Halo del tambor */}
      <div
        className="absolute inset-0 rounded-full transition-all duration-500"
        style={{
          background: busted
            ? 'radial-gradient(circle, #ff2b2b33, transparent 70%)'
            : 'radial-gradient(circle, #a855f722, transparent 70%)',
          boxShadow: busted ? '0 0 60px #ff2b2b55' : '0 0 40px #a855f733',
        }}
      />

      <div
        className="absolute inset-3 rounded-full border-2"
        style={{
          borderColor: busted ? '#ff6b6b88' : '#a855f766',
          background: 'radial-gradient(circle at 40% 30%, #1a1230, #05030c 70%)',
          transform: `rotate(${angle}deg)`,
          transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.16, 1, 0.3, 1)` : 'none',
        }}
      >
        {Array.from({ length: CHAMBERS }, (_, i) => {
          const a = (i / CHAMBERS) * Math.PI * 2 - Math.PI / 2;
          const spent = round !== null && i < round.pulls;
          const isTheBad = busted && round !== null && i === round.pulls - 1;

          return (
            <span
              key={i}
              className="absolute grid h-11 w-11 place-items-center rounded-full border transition-all duration-300 sm:h-12 sm:w-12"
              style={{
                left: `calc(50% + ${Math.cos(a) * radius}px - 1.4rem)`,
                top: `calc(50% + ${Math.sin(a) * radius}px - 1.4rem)`,
                borderColor: isTheBad ? '#ff6b6b' : spent ? '#3ddc9766' : '#a855f755',
                background: isTheBad
                  ? 'radial-gradient(circle, #ff2b2b, #6b0000)'
                  : spent
                    ? '#0d2418'
                    : 'radial-gradient(circle at 35% 30%, #2a1d4a, #0a0714 75%)',
                boxShadow: isTheBad
                  ? '0 0 24px #ff2b2baa'
                  : spent
                    ? 'inset 0 0 10px #3ddc9722'
                    : 'inset 0 0 12px #000000cc, 0 0 10px #a855f722',
                transform: `rotate(${-angle}deg)`,
              }}
            >
              {spent && (
                <span className="font-mono text-sm" style={{ color: isTheBad ? '#fff' : '#3ddc97' }}>
                  {isTheBad ? '✷' : '·'}
                </span>
              )}
            </span>
          );
        })}
      </div>

      {/* Eje central */}
      <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/60" />
    </div>
  );
}

export function RussianRouletteScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);

  const [round, setRound] = useState<RussianRound | null>(null);
  const [betIndex, setBetIndex] = useState(state.betIndex);
  const [riskId, setRiskId] = useState<RiskId>('calm');
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);

  const risk = RISK_LEVELS.find((r) => r.id === riskId)!;
  const stake = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const alive = round?.phase === 'alive';
  const finished = round !== null && round.phase !== 'alive';
  const idle = round === null || finished;

  const begin = (): void => {
    if (!player.chargeBet(stake)) return;
    audio.lever();
    setRound(startRound(stake, risk.loaded, systemRng));
    setAngle((a) => a + 360);
  };

  /** Gira el tambor, espera, y solo entonces revela la camara. */
  const pull = (): void => {
    if (!round || round.phase !== 'alive' || spinning) return;
    setSpinning(true);
    setAngle((a) => a + 360 + Math.round(systemRng() * 300));
    audio.rouletteBall(0.6);

    setTimeout(() => {
      audio.anticipation();
      setTimeout(() => {
        const next = pullTrigger(round);
        setRound(next);
        setSpinning(false);
        resolve(next);
      }, REVEAL_MS);
    }, SPIN_MS);
  };

  const collect = (): void => {
    if (!round || round.phase !== 'alive') return;
    const done = cashOut(round);
    setRound(done);
    resolve(done);
  };

  /** Paga, avisa a la progresion y lanza el efecto que toque. */
  const resolve = (next: RussianRound): void => {
    if (next.phase === 'alive') {
      audio.coin(Math.min(4, next.pulls));
      return;
    }

    if (next.payout > 0) player.addCredits(next.payout);
    player.recordTableRound(next.stake, next.payout, 'russian');
    recordEvent({
      kind: 'table',
      table: 'russian',
      wagered: next.stake,
      won: next.payout,
      detail: next.phase,
    });

    if (next.phase === 'cashed') {
      const x = next.payout / next.stake;
      audio.fanfare(x >= 5 ? 'mega' : x >= 2.5 ? 'big' : 'nice');
      particles.current?.burstAt('coins', 0.5, 0.95, Math.min(60, 14 + next.pulls * 10));
    } else {
      audio.noWin();
    }
  };

  // Con la ronda cerrada se ensena el riesgo de la proxima, no el de una
  // partida que ya no existe.
  const nextRisk =
    round && round.phase === 'alive'
      ? nextChamberRisk(round.loaded, round.pulls)
      : nextChamberRisk(risk.loaded, 0);
  const nextMultiplier =
    round && round.phase === 'alive'
      ? multiplierAfter(round.loaded, round.pulls + 1)
      : multiplierAfter(risk.loaded, 1);

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-violet text-neon-soft sm:text-3xl">
            {t('russian.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('russian.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      <div className="glass rounded-2xl px-4 py-5">
        <Cylinder round={round} spinning={spinning} angle={angle} />

        {/* --- Marcador ---------------------------------------------------- */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-white/5 px-2 py-2">
            <div className="font-mono text-lg text-neon-gold">
              x{(round?.multiplier ?? 1).toFixed(2)}
            </div>
            <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
              {t('russian.multiplier')}
            </div>
          </div>
          <div className="rounded-lg bg-white/5 px-2 py-2">
            <div className="font-mono text-lg" style={{ color: RISK_COLORS[riskId] }}>
              {t.pct(nextRisk, 0)}
            </div>
            <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
              {t('russian.nextRisk')}
            </div>
          </div>
          <div className="rounded-lg bg-white/5 px-2 py-2">
            <div className="font-mono text-lg text-neon-cyan">
              {round ? CHAMBERS - round.pulls : CHAMBERS}
            </div>
            <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
              {t('russian.chambersLeft')}
            </div>
          </div>
        </div>

        {/* --- Veredicto ---------------------------------------------------- */}
        {finished && round && (
          <div className="slam-in mt-4 text-center">
            <div
              className="font-deco text-3xl font-black uppercase tracking-wider"
              style={{
                color: round.phase === 'cashed' ? '#b6ff3a' : '#ff6b6b',
                textShadow: '0 2px 12px #000',
              }}
            >
              {round.phase === 'cashed'
                ? t('russian.cashed', { amount: t.n(round.payout) })
                : t('russian.busted')}
            </div>
            <p className="mt-1 font-body text-[12px] text-chrome-mid">
              {round.phase === 'cashed'
                ? round.pulls >= maxPulls(round.loaded)
                  ? t('russian.maxed')
                  : ''
                : t('russian.bustedText', { amount: t.n(round.stake) })}
            </p>
          </div>
        )}

        {alive && !spinning && round.pulls > 0 && (
          <p className="mt-3 text-center font-body text-sm text-neon-cyan/80">
            {t('russian.survived')}
          </p>
        )}
      </div>

      {/* --- Controles ------------------------------------------------------ */}
      {idle ? (
        <div className="mt-4 flex flex-col items-center gap-3">
          <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('russian.stake')}
            </span>
            <NeonButton
              size="sm"
              disabled={betIndex === 0}
              onClick={() => setBetIndex((i) => Math.max(0, i - 1))}
            >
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

          {/* Nivel de riesgo: cuantas camaras van cargadas */}
          <div className="flex flex-wrap justify-center gap-2">
            {RISK_LEVELS.map((level) => (
              <NeonButton
                key={level.id}
                size="sm"
                active={riskId === level.id}
                tone={riskId === level.id ? 'violet' : 'ghost'}
                onClick={() => setRiskId(level.id)}
              >
                {t(`russian.risk.${level.id}` as 'russian.risk.calm')} ·{' '}
                {t('russian.loadedCount', { n: level.loaded })} · x
                {multiplierAfter(level.loaded, 1).toFixed(2)}
              </NeonButton>
            ))}
          </div>

          <NeonButton
            tone="violet"
            size="lg"
            active
            disabled={state.credits < stake}
            onClick={begin}
          >
            {finished ? t('russian.again') : t('russian.start')}
          </NeonButton>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <NeonButton tone="magenta" size="lg" active disabled={spinning} onClick={pull}>
            {t('russian.pull')} → x{nextMultiplier.toFixed(2)}
          </NeonButton>
          <NeonButton
            tone="gold"
            size="lg"
            disabled={spinning || round.pulls === 0}
            onClick={collect}
          >
            {t('russian.cashOut', { amount: t.n(Math.round(round.stake * round.multiplier)) })}
          </NeonButton>
        </div>
      )}

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('russian.intro')}
      </p>
      <p className="mt-2 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('russian.fairness', { rtp: t.pct(RUSSIAN_RTP, 1) })}
      </p>
    </div>
  );
}
