import { useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { useT } from '@/i18n/useT';
import {
  player,
  roundsOf,
  sessionNet,
  sessionReturn,
  usePlayer,
  xpProgress,
} from '@/state/playerStore';
import { MEASURED, RTP_TARGET } from '@/engine/config';
import { MACHINES } from '@/data/machines';

/**
 * ---------------------------------------------------------------------------
 *  ESTADISTICAS
 * ---------------------------------------------------------------------------
 *  La pantalla mas importante del juego desde el punto de vista de honestidad.
 *  Lo primero que se ve, en grande, es el BALANCE NETO de la sesion, y si es
 *  negativo se pinta en rojo y se dice con todas las letras. Nada de esconderlo
 *  detras de "has ganado X" contando solo los premios.
 * ---------------------------------------------------------------------------
 */

function StatRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-white/5 py-2">
      <span className="font-body text-xs uppercase tracking-wider text-chrome-mid">{label}</span>
      <span className="font-mono text-sm" style={{ color: accent ?? '#e9ecff' }}>
        {value}
      </span>
    </div>
  );
}

export function StatsScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const [confirmReset, setConfirmReset] = useState(false);

  const net = sessionNet(state);
  const ret = sessionReturn(state);
  const xp = xpProgress(state);
  const edge = 1 - RTP_TARGET;
  const netColor = net > 0 ? '#b6ff3a' : net < 0 ? '#ff6b6b' : '#9aa7c7';

  return (
    <div className="mx-auto w-full max-w-2xl px-3 py-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-deco text-3xl font-black uppercase tracking-wider text-neon-cyan text-neon-soft">
          {t('stats.title')}
        </h1>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      {/* --- El balance de la sesion, en grande y sin adornos --------------- */}
      <div
        className="glass mb-4 rounded-2xl border-2 px-5 py-5 text-center"
        style={{ borderColor: `${netColor}66`, boxShadow: `0 0 28px ${netColor}22` }}
      >
        <div className="font-body text-xs uppercase tracking-[0.3em] text-chrome-mid">
          {t('stats.net')} · {t('stats.session')}
        </div>
        <div className="mt-1 font-mono text-5xl font-black" style={{ color: netColor }}>
          {t.signed(net)}
        </div>
        <div className="mt-2 font-body text-sm" style={{ color: netColor }}>
          {net < 0 ? t('stats.negative') : net > 0 ? t('stats.positive') : t('stats.even')}
        </div>

        {ret !== null && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('stats.sessionReturn')}
            </div>
            <div className="font-mono text-2xl text-chrome-light">{t.pct(ret)}</div>
            <div className="mt-1 font-body text-[11px] text-chrome-dark">
              {t('ui.rtp')} {t.pct(RTP_TARGET)}
            </div>
          </div>
        )}
      </div>

      {/* --- Honestidad matematica ---------------------------------------- */}
      <div className="glass mb-4 rounded-xl border-neon-gold/30 px-4 py-3">
        <h2 className="mb-2 font-deco text-lg uppercase tracking-widest text-neon-gold">
          {t('stats.honesty')}
        </h2>
        <p className="font-body text-[13px] leading-relaxed text-chrome-light/85">
          {t('stats.rtpExplain', { rtp: t.pct(RTP_TARGET), edge: t.pct(edge) })}
        </p>
        <p className="mt-2 font-body text-[13px] leading-relaxed text-chrome-mid">
          {t('stats.varianceNote')}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: t('ui.rtp'), value: t.pct(RTP_TARGET, 1), color: '#22e8ff' },
            { label: t('disclaimer.houseEdge'), value: t.pct(edge, 1), color: '#ff2ea6' },
            { label: t('stats.hitFreq'), value: `~${t.pct(MEASURED.hitFrequency, 0)}`, color: '#b6ff3a' },
            {
              label: t('stats.freeFreq'),
              value: `~${MEASURED.freeSpinsEvery} ${t('stats.spinsUnit')}`,
              color: '#ffc73a',
            },
          ].map((box) => (
            <div key={box.label} className="rounded-lg bg-white/5 px-2 py-2 text-center">
              <div className="font-mono text-base" style={{ color: box.color }}>
                {box.value}
              </div>
              <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
                {box.label}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 font-body text-[11px] leading-snug text-chrome-dark">
          {t('stats.jackpotNote')}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* --- Sesion ------------------------------------------------------ */}
        <div className="glass rounded-xl px-4 py-3">
          <h2 className="mb-1 font-deco text-lg uppercase tracking-widest text-neon-magenta">
            {t('stats.session')}
          </h2>
          <StatRow label={t('stats.spins')} value={t.n(state.session.spins)} />
          <StatRow label={t('stats.wagered')} value={t.n(state.session.wagered)} />
          <StatRow label={t('stats.won')} value={t.n(state.session.won)} accent="#b6ff3a" />
          <StatRow label={t('stats.net')} value={t.signed(net)} accent={netColor} />
          <StatRow
            label={t('stats.hitFreq')}
            value={
              state.session.spins > 0 ? t.pct(state.session.wins / state.session.spins) : '—'
            }
          />
        </div>

        {/* --- Historico --------------------------------------------------- */}
        <div className="glass rounded-xl px-4 py-3">
          <h2 className="mb-1 font-deco text-lg uppercase tracking-widest text-neon-cyan">
            {t('stats.allTime')}
          </h2>
          <StatRow label={t('stats.spins')} value={t.n(state.stats.spins)} />
          <StatRow label={t('stats.wagered')} value={t.n(state.stats.wagered)} />
          <StatRow label={t('stats.won')} value={t.n(state.stats.won)} accent="#b6ff3a" />
          <StatRow
            label={t('stats.net')}
            value={t.signed(state.stats.won - state.stats.wagered)}
            accent={state.stats.won - state.stats.wagered >= 0 ? '#b6ff3a' : '#ff6b6b'}
          />
          <StatRow
            label={t('stats.biggestWin')}
            value={`${t.n(state.stats.biggestWin)} (x${state.stats.biggestWinX.toFixed(1)})`}
            accent="#ffc73a"
          />
        </div>

        {/* --- Rachas y bonus ---------------------------------------------- */}
        <div className="glass rounded-xl px-4 py-3">
          <h2 className="mb-1 font-deco text-lg uppercase tracking-widest text-neon-lime">
            {t('stats.streak')}
          </h2>
          <StatRow label={t('stats.streak')} value={t.n(state.stats.winStreak)} />
          <StatRow label={t('stats.bestStreak')} value={t.n(state.stats.bestWinStreak)} />
          <StatRow label={t('stats.freeRounds')} value={t.n(state.stats.freeSpinRounds)} />
          <StatRow label={t('stats.bonusRounds')} value={t.n(state.stats.bonusRounds)} />
          <StatRow
            label={t('stats.jackpots')}
            value={t.n(state.stats.jackpots)}
            accent="#a855f7"
          />
        </div>

        {/* --- Nivel y maquinas -------------------------------------------- */}
        <div className="glass rounded-xl px-4 py-3">
          <h2 className="mb-1 font-deco text-lg uppercase tracking-widest text-neon-gold">
            {t('ui.level')} {state.level}
          </h2>
          <div className="mb-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-magenta"
              style={{ width: `${xp.ratio * 100}%` }}
            />
          </div>
          <div className="mb-2 text-right font-mono text-[11px] text-chrome-mid">
            {t('level.xp', { current: t.n(xp.current), needed: t.n(xp.needed) })}
          </div>
          <StatRow label={t('nav.roulette')} value={t.n(roundsOf(state, 'roulette'))} />
          <StatRow label={t('nav.blackjack')} value={t.n(roundsOf(state, 'blackjack'))} />
          <StatRow label={t('nav.russian')} value={t.n(roundsOf(state, 'russian'))} />
          <StatRow label={t('crash.title')} value={t.n(roundsOf(state, 'crash'))} />
          <StatRow label={t('mines.title')} value={t.n(roundsOf(state, 'mines'))} />
          <StatRow label={t('fever.title')} value={t.n(roundsOf(state, 'fever'))} />
          <StatRow label={t('duel.title')} value={t.n(roundsOf(state, 'duel'))} />
          <StatRow label={t('board.title')} value={t.n(state.stats.boardLaps)} />
          <StatRow
            label={t('ui.jackpot')}
            value={t.n(state.jackpot)}
            accent="#a855f7"
          />
        </div>
      </div>

      {/* --- Ficha tecnica de la maquina actual ---------------------------- */}
      <div className="glass mt-4 rounded-xl px-4 py-3">
        <div className="font-body text-[10px] uppercase tracking-widest text-chrome-dark">
          {t(MACHINES[state.machine].nameKey as 'machine.neon.name')} ·{' '}
          {t.pct(RTP_TARGET)} RTP · {t('ui.lines')}
        </div>
      </div>

      {/* --- Borrar progreso ------------------------------------------------ */}
      <div className="mt-6 text-center">
        {!confirmReset ? (
          <NeonButton tone="danger" size="sm" onClick={() => setConfirmReset(true)}>
            {t('stats.reset')}
          </NeonButton>
        ) : (
          <div className="glass inline-flex flex-col items-center gap-2 rounded-xl px-4 py-3">
            <span className="font-body text-xs text-chrome-light">{t('stats.resetConfirm')}</span>
            <div className="flex gap-2">
              <NeonButton
                tone="danger"
                size="sm"
                onClick={() => {
                  player.reset();
                  setConfirmReset(false);
                  onBack();
                }}
              >
                {t('stats.resetYes')}
              </NeonButton>
              <NeonButton size="sm" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </NeonButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
