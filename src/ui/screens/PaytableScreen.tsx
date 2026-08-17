import { NeonButton } from '../components/NeonButton';
import { SymbolArt } from '../components/SymbolArt';
import { useT } from '@/i18n/useT';
import { usePlayer } from '@/state/playerStore';
import { MACHINES } from '@/data/machines';
import { SYMBOLS } from '@/data/symbols';
import { PAYLINES } from '@/engine/paylines';
import { BET_LEVELS, PAYLINE_COUNT, REELS, ROWS, scalarFor } from '@/engine/config';
import type { SymbolId } from '@/engine/types';

/**
 * ---------------------------------------------------------------------------
 *  TABLA DE PAGOS
 * ---------------------------------------------------------------------------
 *  Muestra los premios YA CONVERTIDOS a creditos con la apuesta que el jugador
 *  tiene puesta, incluido el factor de calibracion del RTP. Ensenar "fichas
 *  base" que luego no coinciden con lo que cobras seria justo el tipo de
 *  letra pequena que este juego no quiere tener.
 * ---------------------------------------------------------------------------
 */

export function PaytableScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const machine = MACHINES[state.machine];
  const bet = BET_LEVELS[state.betIndex] ?? BET_LEVELS[0];
  const betPerLine = bet / PAYLINE_COUNT;
  const scalar = scalarFor(machine.math.measuredRtp);

  const scatterSymbol: SymbolId = machine.id === 'egypt' ? 'BOOK' : 'SCATTER';

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-deco text-3xl font-black uppercase tracking-wider text-neon-gold text-neon-soft">
          {t('paytable.title')}
        </h1>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      <div className="mb-3 font-body text-xs uppercase tracking-widest text-chrome-mid">
        {t('paytable.perLine', { bet: t.n(bet) })}
      </div>

      {/* --- Los simbolos y sus premios ------------------------------------ */}
      <div className="glass mb-4 overflow-hidden rounded-xl">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/10 bg-white/5">
              <th className="px-3 py-2 text-left font-body text-[10px] uppercase tracking-widest text-chrome-mid">
                {t('nav.paytable')}
              </th>
              {[3, 4, 5].map((n) => (
                <th
                  key={n}
                  className="px-2 py-2 text-right font-body text-[10px] uppercase tracking-widest text-chrome-mid"
                >
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {machine.paytableOrder.map((id) => {
              const def = SYMBOLS[id];
              const isScatter = id === scatterSymbol;
              const row = machine.math.paytable[id];

              return (
                <tr key={id} className="border-b border-white/5 last:border-0">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="h-8 w-8 shrink-0">
                        <SymbolArt id={id} />
                      </span>
                      <span
                        className="font-body text-xs uppercase tracking-wider"
                        style={{ color: def.color }}
                      >
                        {t(def.nameKey as 'sym.cherry')}
                      </span>
                    </div>
                  </td>

                  {([3, 4, 5] as const).map((n) => {
                    // El scatter paga sobre la apuesta total, no por linea.
                    const value = isScatter
                      ? Math.round((machine.scatterPays[n] ?? 0) * bet * scalar)
                      : Math.round((row?.[n] ?? 0) * betPerLine * scalar);
                    return (
                      <td
                        key={n}
                        className="px-2 py-2 text-right font-mono text-sm"
                        style={{ color: value > 0 ? '#e9ecff' : '#3a4360' }}
                      >
                        {value > 0 ? t.n(value) : '—'}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* --- Reglas especiales --------------------------------------------- */}
      <div className="glass mb-4 space-y-2 rounded-xl px-4 py-3">
        <p className="font-body text-[13px] leading-relaxed text-chrome-light/85">
          <span className="text-neon-lime">WILD</span> · {t('paytable.wildNote')}
        </p>
        <p className="font-body text-[13px] leading-relaxed text-chrome-light/85">
          <span className="text-neon-violet">SCATTER</span> · {t('paytable.scatterNote')}
        </p>
        <p className="font-body text-[13px] leading-relaxed text-chrome-light/85">
          <span className="text-neon-gold">BONUS</span> · {t('paytable.bonusNote')}
        </p>
        {machine.math.stickyWilds && (
          <p className="font-body text-[13px] leading-relaxed text-chrome-light/85">
            <span className="text-neon-cyan">STICKY</span> · {t('paytable.stickyNote')}
          </p>
        )}
      </div>

      {/* --- Las 20 lineas -------------------------------------------------- */}
      <h2 className="mb-2 font-deco text-xl uppercase tracking-widest text-neon-cyan">
        {t('paytable.linesTitle')}
      </h2>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {PAYLINES.map((line, index) => (
          <div key={index} className="glass rounded-lg p-2">
            <svg viewBox="0 0 50 30" className="w-full" aria-hidden>
              {/* La rejilla de 5x3 */}
              {Array.from({ length: REELS }, (_, reel) =>
                Array.from({ length: ROWS }, (_, row) => (
                  <rect
                    key={`${reel}-${row}`}
                    x={reel * 10 + 0.6}
                    y={row * 10 + 0.6}
                    width={8.8}
                    height={8.8}
                    rx={1.2}
                    fill="rgba(255,255,255,0.06)"
                  />
                )),
              )}
              {/* La linea */}
              <polyline
                points={line.map((row, reel) => `${reel * 10 + 5},${row * 10 + 5}`).join(' ')}
                fill="none"
                stroke="#ff2ea6"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: 'drop-shadow(0 0 2px #ff2ea6)' }}
              />
            </svg>
            <div className="mt-1 text-center font-mono text-[10px] text-chrome-dark">
              {index + 1}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
