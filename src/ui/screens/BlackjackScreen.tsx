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
  canDouble,
  deal,
  double,
  handValue,
  hit,
  isBlackjack,
  isRed,
  outcomeSign,
  stand,
  type BlackjackHand,
  type Card,
} from '@/engine/blackjack';

/**
 * ---------------------------------------------------------------------------
 *  BLACKJACK
 * ---------------------------------------------------------------------------
 *  Las cartas se dibujan con HTML y entran con un pequeno giro, una detras de
 *  otra. La carta tapada de la banca se voltea al terminar la mano, que es el
 *  momento de tension de este juego.
 * ---------------------------------------------------------------------------
 */

function PlayingCard({
  card,
  hidden,
  index,
}: {
  card: Card;
  hidden?: boolean;
  index: number;
}) {
  if (hidden) {
    return (
      <div
        className="slam-in grid h-24 w-16 place-items-center rounded-lg border border-neon-cyan/40 sm:h-28 sm:w-20"
        style={{
          background:
            'repeating-linear-gradient(45deg, #1b1035, #1b1035 4px, #261748 4px, #261748 8px)',
          animationDelay: `${index * 0.09}s`,
        }}
      >
        <span className="text-2xl text-neon-cyan/50">◆</span>
      </div>
    );
  }

  const red = isRed(card);
  return (
    <div
      className="slam-in relative h-24 w-16 rounded-lg bg-gradient-to-b from-white to-slate-200 shadow-lg sm:h-28 sm:w-20"
      style={{ animationDelay: `${index * 0.09}s` }}
    >
      <span
        className={`absolute left-1.5 top-1 font-mono text-base font-bold ${
          red ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {card.rank}
      </span>
      <span
        className={`absolute inset-0 grid place-items-center text-3xl ${
          red ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {card.suit}
      </span>
      <span
        className={`absolute bottom-1 right-1.5 rotate-180 font-mono text-base font-bold ${
          red ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {card.rank}
      </span>
    </div>
  );
}

export function BlackjackScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);
  const [hand, setHand] = useState<BlackjackHand | null>(null);
  const [betIndex, setBetIndex] = useState(state.betIndex);

  const bet = BET_LEVELS[betIndex] ?? BET_LEVELS[0];
  const playing = hand?.phase === 'player';
  const finished = hand?.phase === 'done';

  const startHand = () => {
    if (!player.chargeBet(bet)) return;
    audio.cardDeal();
    const next = deal(bet, systemRng, hand?.shoe);
    setHand(next);
    if (next.phase === 'done') finish(next);
  };

  /** Cierra la mano: paga, avisa a la progresion y lanza las particulas. */
  const finish = (done: BlackjackHand) => {
    const sign = outcomeSign(done.outcome);
    if (done.returned > 0) player.addCredits(done.returned);
    player.recordTableRound(done.bet, done.returned, 'blackjack');
    recordEvent({
      kind: 'table',
      table: 'blackjack',
      wagered: done.bet,
      won: done.returned,
      detail: done.outcome ?? undefined,
    });

    if (sign > 0) {
      audio.fanfare(done.outcome === 'playerBlackjack' ? 'big' : 'nice');
      particles.current?.burstAt('coins', 0.5, 0.95, done.outcome === 'playerBlackjack' ? 30 : 18);
    } else if (sign < 0) {
      audio.noWin();
    }
  };

  const act = (action: 'hit' | 'stand' | 'double') => {
    if (!hand || hand.phase !== 'player') return;
    audio.cardDeal();

    // Doblar cobra la segunda apuesta antes de repartir la carta.
    if (action === 'double') {
      if (!canDouble(hand, state.credits)) return;
      if (!player.chargeBet(hand.bet)) return;
    }

    const next =
      action === 'hit'
        ? hit(hand, systemRng)
        : action === 'stand'
          ? stand(hand, systemRng)
          : double(hand, systemRng);

    setHand(next);
    if (next.phase === 'done') finish(next);
  };

  const playerValue = hand ? handValue(hand.player) : null;
  const dealerValue = hand ? handValue(hand.dealer) : null;
  const sign = outcomeSign(hand?.outcome ?? null);

  const outcomeLabel = () => {
    if (!hand?.outcome) return '';
    switch (hand.outcome) {
      case 'playerBlackjack':
        return t('blackjack.blackjack');
      case 'playerWin':
        return t('blackjack.win');
      case 'dealerBust':
        return t('blackjack.dealerBust');
      case 'push':
        return t('blackjack.push');
      case 'playerBust':
        return t('blackjack.bust');
      case 'dealerWin':
        return t('blackjack.lose');
      default:
        return '';
    }
  };

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-cyan text-neon-soft sm:text-3xl">
          {t('blackjack.title')}
        </h1>
        <NeonButton onClick={onBack}>{t('nav.back')}</NeonButton>
      </div>

      {/* --- El tapete ----------------------------------------------------- */}
      <div
        className="glass relative rounded-2xl px-4 py-5"
        style={{ background: 'radial-gradient(circle at 50% 0%, #12351f, #071009 70%)' }}
      >
        {/* Banca */}
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('blackjack.dealer')}
            </span>
            {hand && (
              <span className="font-mono text-sm text-chrome-light">
                {finished ? dealerValue!.total : handValue(hand.dealer.slice(0, 1)).total}
                {finished && isBlackjack(hand.dealer) && (
                  <span className="ml-1 text-neon-gold">BJ</span>
                )}
              </span>
            )}
          </div>
          <div className="flex min-h-[6rem] gap-2 sm:min-h-[7rem]">
            {hand?.dealer.map((card, i) => (
              <PlayingCard
                key={`d${i}-${card.rank}${card.suit}`}
                card={card}
                // La segunda carta de la banca no se ve hasta el final.
                hidden={!finished && i === 1}
                index={i}
              />
            ))}
          </div>
        </div>

        {/* Resultado */}
        {finished && (
          <div
            className="slam-in mb-4 text-center font-deco text-3xl font-black uppercase tracking-wider"
            style={{
              color: sign > 0 ? '#b6ff3a' : sign < 0 ? '#ff6b6b' : '#9aa7c7',
              textShadow: '0 2px 10px #000',
            }}
          >
            {outcomeLabel()}
            {hand.returned > 0 && (
              <span className="ml-2 font-mono text-2xl">+{t.n(hand.returned)}</span>
            )}
          </div>
        )}

        {/* Jugador */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="font-body text-[10px] uppercase tracking-widest text-chrome-mid">
              {t('blackjack.you')}
            </span>
            {hand && (
              <span
                className="font-mono text-sm"
                style={{ color: playerValue!.total > 21 ? '#ff6b6b' : '#e9ecff' }}
              >
                {playerValue!.total}
                {playerValue!.soft && playerValue!.total <= 21 && (
                  <span className="ml-1 text-chrome-dark">·</span>
                )}
                {hand.doubled && <span className="ml-1 text-neon-gold">x2</span>}
              </span>
            )}
          </div>
          <div className="flex min-h-[6rem] flex-wrap gap-2 sm:min-h-[7rem]">
            {hand?.player.map((card, i) => (
              <PlayingCard key={`p${i}-${card.rank}${card.suit}`} card={card} index={i} />
            ))}
          </div>
        </div>
      </div>

      {/* --- Controles ------------------------------------------------------ */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {!hand || finished ? (
          <>
            <div className="glass flex items-center gap-2 rounded-lg px-3 py-1.5">
              <NeonButton
                size="sm"
                disabled={betIndex === 0}
                onClick={() => setBetIndex((i) => Math.max(0, i - 1))}
              >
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
              tone="cyan"
              size="lg"
              active
              disabled={state.credits < bet}
              onClick={startHand}
            >
              {hand ? t('blackjack.newHand') : t('blackjack.deal')}
            </NeonButton>
          </>
        ) : (
          <>
            <NeonButton tone="cyan" size="lg" active onClick={() => act('hit')} disabled={!playing}>
              {t('blackjack.hit')}
            </NeonButton>
            <NeonButton tone="magenta" size="lg" active onClick={() => act('stand')} disabled={!playing}>
              {t('blackjack.stand')}
            </NeonButton>
            <NeonButton
              tone="gold"
              size="lg"
              onClick={() => act('double')}
              disabled={!hand || !canDouble(hand, state.credits)}
            >
              {t('blackjack.double')}
            </NeonButton>
          </>
        )}
      </div>

      <p className="mt-4 text-center font-body text-[12px] text-chrome-dark">
        {t('blackjack.rules')}
      </p>
    </div>
  );
}
