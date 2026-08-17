import { NeonButton } from '../components/NeonButton';
import { useT } from '@/i18n/useT';
import { LOCALES, LOCALE_LABELS } from '@/i18n';
import { player } from '@/state/playerStore';
import { RTP_TARGET } from '@/engine/config';
import { Marquee } from '../components/Marquee';

/**
 * PANTALLA DE AVISO
 *
 * Es la primera cosa que ve el jugador y no se puede saltar sin leerla. No es un
 * tramite legal escondido en letra pequena: es parte del juego, con el mismo
 * cuidado visual que el resto, y dice tres cosas claras -> los creditos no valen
 * nada, la casa siempre tiene ventaja, y nunca te vas a quedar sin jugar.
 */
export function DisclaimerScreen({ locale }: { locale: string }) {
  const t = useT();
  const edge = 1 - RTP_TARGET;

  return (
    <div className="grid h-full place-items-center overflow-y-auto p-4">
      <div className="relative w-full max-w-2xl rounded-2xl p-[2px] shadow-[0_0_60px_#ff2ea655]">
        <div
          className="absolute inset-0 rounded-2xl"
          style={{ background: 'linear-gradient(140deg, #ff2ea6, #22e8ff 50%, #ffc73a)' }}
        />
        <div className="relative overflow-hidden rounded-2xl bg-void-900 px-6 py-8 sm:px-10">
          <Marquee count={16} />

          {/* Selector de idioma, arriba a la derecha */}
          <div className="absolute right-3 top-3 flex gap-1">
            {LOCALES.map((l) => (
              <NeonButton
                key={l}
                size="sm"
                tone={l === locale ? 'cyan' : 'ghost'}
                active={l === locale}
                onClick={() => player.setLocale(l)}
              >
                {LOCALE_LABELS[l]}
              </NeonButton>
            ))}
          </div>

          <h1 className="mt-4 text-center font-deco text-5xl font-black leading-none tracking-wider text-neon-magenta text-neon sm:text-7xl">
            NEON
            <span className="ml-3 text-neon-cyan">FORTUNE</span>
          </h1>
          <p className="mt-1 text-center font-body text-xs uppercase tracking-[0.4em] text-chrome-mid">
            {t('app.subtitle')}
          </p>

          <div className="mx-auto my-6 h-px w-2/3 bg-gradient-to-r from-transparent via-neon-gold to-transparent" />

          <h2 className="mb-4 text-center font-deco text-2xl uppercase tracking-wide text-neon-gold">
            {t('disclaimer.heading')}
          </h2>

          <div className="space-y-3 font-body text-sm leading-relaxed text-chrome-light/90">
            <p>{t('disclaimer.p1')}</p>
            <p>
              {t('disclaimer.p2', {
                rtp: t.pct(RTP_TARGET, 0),
                edge: t.pct(edge, 0),
              })}
            </p>
            <p>{t('disclaimer.p3')}</p>
          </div>

          {/* Los tres numeros que importan, en grande */}
          <div className="my-6 grid grid-cols-3 gap-2 text-center">
            {[
              { value: t.pct(RTP_TARGET, 0), label: t('ui.rtp'), color: 'text-neon-cyan' },
              { value: t.pct(edge, 0), label: t('disclaimer.houseEdge'), color: 'text-neon-magenta' },
              { value: '0 €', label: t('disclaimer.realValue'), color: 'text-neon-gold' },
            ].map((box) => (
              <div key={box.label} className="glass rounded-xl px-2 py-3">
                <div className={`font-mono text-xl ${box.color} text-neon-soft`}>{box.value}</div>
                <div className="mt-1 font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                  {box.label}
                </div>
              </div>
            ))}
          </div>

          <NeonButton
            tone="magenta"
            size="lg"
            active
            className="w-full text-base"
            onClick={() => player.acceptDisclaimer()}
          >
            {t('disclaimer.accept')}
          </NeonButton>

          <p className="mt-4 text-center font-body text-[11px] leading-snug text-chrome-dark">
            {t('disclaimer.age')}
          </p>
        </div>
      </div>
    </div>
  );
}
