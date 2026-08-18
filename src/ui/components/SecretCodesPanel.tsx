import { useState } from 'react';
import { NeonButton } from './NeonButton';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { audio } from '@/audio/AudioEngine';
import { SECRET_CODES, normalizeCode, redeemCode } from '@/data/codes';

/**
 * CODIGOS SECRETOS
 *
 * Una caja de texto para canjear fichas de regalo y abrir cosas sin jugar tres
 * horas. La lista esta a la vista a proposito: no es un secreto de verdad, es
 * un atajo para probar el juego.
 *
 * Toda la logica de si un codigo vale o no vive en data/codes.ts, que es puro y
 * tiene tests. Aqui solo se pinta el resultado.
 */

type Feedback = { ok: boolean; text: string } | null;

export function SecretCodesPanel() {
  const t = useT();
  const state = usePlayer();
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [listOpen, setListOpen] = useState(false);

  const submit = (): void => {
    const result = redeemCode(value, state.redeemedCodes);

    if (!result.ok) {
      audio.noWin();
      setFeedback({
        ok: false,
        text:
          result.reason === 'used'
            ? t('codes.used')
            : result.reason === 'empty'
              ? t('codes.empty')
              : t('codes.unknown'),
      });
      return;
    }

    if (result.credits > 0) player.addCredits(result.credits);
    for (const id of result.unlocks) player.grantUnlock(id);
    player.markCodeRedeemed(result.code.code);

    audio.fanfare('big');
    setFeedback({
      ok: true,
      text:
        result.credits > 0
          ? t('codes.okCredits', { amount: t.n(result.credits) })
          : t('codes.okUnlock'),
    });
    setValue('');
  };

  return (
    <section className="glass rounded-xl px-4 py-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="font-deco text-lg uppercase tracking-widest text-neon-gold">
          {t('codes.title')}
        </h2>
        <NeonButton size="sm" onClick={() => setListOpen((open) => !open)}>
          {listOpen ? t('codes.hide') : t('codes.show')}
        </NeonButton>
      </div>
      <p className="mb-3 font-body text-[11px] text-chrome-mid">{t('codes.subtitle')}</p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setFeedback(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submit();
          }}
          placeholder={t('codes.placeholder')}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2
            font-mono text-sm uppercase tracking-widest text-neon-gold outline-none
            placeholder:normal-case placeholder:tracking-normal placeholder:text-chrome-dark
            focus:border-neon-gold/60"
        />
        <NeonButton tone="gold" active onClick={submit}>
          {t('codes.redeem')}
        </NeonButton>
      </div>

      {feedback && (
        <p
          className="slam-in mt-2 font-body text-[13px]"
          style={{ color: feedback.ok ? '#b6ff3a' : '#ff6b6b' }}
        >
          {feedback.text}
        </p>
      )}

      {listOpen && (
        <ul className="mt-3 grid gap-1.5">
          {SECRET_CODES.map((code) => {
            const used = !code.repeatable && state.redeemedCodes.includes(code.code);
            return (
              <li
                key={code.code}
                className="flex flex-wrap items-center gap-2 rounded-lg bg-white/5 px-2 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setValue(code.code);
                    setFeedback(null);
                  }}
                  className={`font-mono text-xs tracking-widest ${
                    used ? 'text-chrome-dark line-through' : 'text-neon-cyan'
                  }`}
                >
                  {code.code}
                </button>
                <span className="flex-1 font-body text-[11px] text-chrome-mid">
                  {code.hint[state.locale]}
                </span>
                {code.repeatable && (
                  <span className="rounded-full bg-neon-cyan/10 px-2 py-0.5 font-body text-[9px] uppercase tracking-wider text-neon-cyan">
                    {t('codes.repeatable')}
                  </span>
                )}
                {used && (
                  <span className="rounded-full bg-white/5 px-2 py-0.5 font-body text-[9px] uppercase tracking-wider text-chrome-dark">
                    {t('codes.usedTag')}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Pista para quien escribe el codigo sin acordarse del formato exacto. */}
      {value && normalizeCode(value) !== value.toUpperCase() && (
        <p className="mt-1 font-mono text-[10px] text-chrome-dark">→ {normalizeCode(value)}</p>
      )}
    </section>
  );
}
