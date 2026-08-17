import type { Rng } from './rng';
import { randInt } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  BLACKJACK
 * ---------------------------------------------------------------------------
 *  Reglas de la mesa (las mismas que se muestran al jugador):
 *   - La banca pide hasta 17 y se planta en 17, incluido el 17 blando.
 *   - El blackjack (as + figura con las dos primeras cartas) paga 3:2.
 *   - Se puede doblar con dos cartas: se dobla la apuesta y se recibe una sola.
 *   - Empate: se devuelve la apuesta.
 *   - No hay separar parejas ni seguro, para que la mesa sea rapida.
 *
 *  Todo el modulo es logica pura: las cartas se sacan de una baraja que se
 *  pasa como parametro, asi que una mano se puede reproducir entera en un test.
 * ---------------------------------------------------------------------------
 */

export type Suit = '♠' | '♥' | '♦' | '♣';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** Numero de barajas del zapato. */
export const DECKS = 6;
export const DEALER_STANDS_ON = 17;
export const BLACKJACK_PAYS = 1.5;

export const isRed = (card: Card): boolean => card.suit === '♥' || card.suit === '♦';

/** Crea un zapato de 6 barajas sin mezclar. */
export function buildShoe(decks = DECKS): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) shoe.push({ rank, suit });
    }
  }
  return shoe;
}

/** Saca una carta al azar del zapato y la quita (mutando el zapato). */
export function drawCard(shoe: Card[], rng: Rng): Card {
  if (shoe.length === 0) shoe.push(...buildShoe());
  const index = randInt(rng, shoe.length);
  const [card] = shoe.splice(index, 1);
  return card!;
}

/**
 * Valor de una mano. Los ases valen 11 mientras no pasen de 21, y entonces
 * pasan a valer 1. `soft` indica que queda un as contando como 11, que es lo
 * que hace que una mano de 17 no siempre sea la misma mano de 17.
 */
export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === 'A') {
      aces++;
      total += 11;
    } else if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J' || card.rank === '10') {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }

  // Cada as que se pase, baja de 11 a 1.
  let softAces = aces;
  while (total > 21 && softAces > 0) {
    total -= 10;
    softAces--;
  }

  return { total, soft: softAces > 0 };
}

export const isBust = (cards: Card[]): boolean => handValue(cards).total > 21;

/** Blackjack: exactamente 21 con las dos primeras cartas. */
export const isBlackjack = (cards: Card[]): boolean =>
  cards.length === 2 && handValue(cards).total === 21;

export type BlackjackPhase = 'betting' | 'player' | 'dealer' | 'done';

export type BlackjackOutcome =
  | 'playerBlackjack'
  | 'playerWin'
  | 'dealerWin'
  | 'push'
  | 'playerBust'
  | 'dealerBust';

export interface BlackjackHand {
  shoe: Card[];
  player: Card[];
  dealer: Card[];
  bet: number;
  doubled: boolean;
  phase: BlackjackPhase;
  outcome: BlackjackOutcome | null;
  /** Creditos devueltos al jugador al terminar (0 si pierde). */
  returned: number;
}

/** Reparte una mano nueva: dos cartas para cada uno. */
export function deal(bet: number, rng: Rng, shoe?: Card[]): BlackjackHand {
  // El zapato se rehace cuando queda menos de un cuarto: como en una mesa real.
  const deck = shoe && shoe.length > DECKS * 52 * 0.25 ? shoe : buildShoe();

  const player = [drawCard(deck, rng), drawCard(deck, rng)];
  const dealer = [drawCard(deck, rng), drawCard(deck, rng)];

  const hand: BlackjackHand = {
    shoe: deck,
    player,
    dealer,
    bet,
    doubled: false,
    phase: 'player',
    outcome: null,
    returned: 0,
  };

  // Blackjack de salida: la mano se resuelve sin que el jugador toque nada.
  if (isBlackjack(player) || isBlackjack(dealer)) return settle(hand);
  return hand;
}

export function hit(hand: BlackjackHand, rng: Rng): BlackjackHand {
  if (hand.phase !== 'player') return hand;
  const player = [...hand.player, drawCard(hand.shoe, rng)];
  const next: BlackjackHand = { ...hand, player };
  if (isBust(player)) return settle({ ...next, phase: 'dealer' });
  return next;
}

/** Doblar: se paga otra apuesta, se recibe UNA carta y se planta. */
export function double(hand: BlackjackHand, rng: Rng): BlackjackHand {
  if (hand.phase !== 'player' || hand.player.length !== 2) return hand;
  const player = [...hand.player, drawCard(hand.shoe, rng)];
  return settle({ ...hand, player, bet: hand.bet * 2, doubled: true, phase: 'dealer' });
}

export const stand = (hand: BlackjackHand, rng: Rng): BlackjackHand =>
  hand.phase !== 'player' ? hand : settle({ ...hand, phase: 'dealer' }, rng);

/**
 * Cierra la mano: la banca roba hasta 17 y se comparan los totales.
 * Si el jugador se ha pasado, la banca ni siquiera roba (no le hace falta), que
 * es exactamente de donde sale la ventaja de la casa en el blackjack.
 */
export function settle(hand: BlackjackHand, rng?: Rng): BlackjackHand {
  const dealer = [...hand.dealer];
  const playerValue = handValue(hand.player);

  const playerHasBJ = isBlackjack(hand.player);
  const dealerHasBJ = isBlackjack(dealer);

  let outcome: BlackjackOutcome;
  let returned = 0;

  if (playerValue.total > 21) {
    outcome = 'playerBust';
  } else if (playerHasBJ && dealerHasBJ) {
    outcome = 'push';
    returned = hand.bet;
  } else if (playerHasBJ) {
    outcome = 'playerBlackjack';
    returned = Math.round(hand.bet * (1 + BLACKJACK_PAYS));
  } else if (dealerHasBJ) {
    outcome = 'dealerWin';
  } else {
    // La banca roba hasta llegar a 17.
    if (rng) {
      while (handValue(dealer).total < DEALER_STANDS_ON) {
        dealer.push(drawCard(hand.shoe, rng));
      }
    }
    const dealerValue = handValue(dealer);

    if (dealerValue.total > 21) {
      outcome = 'dealerBust';
      returned = hand.bet * 2;
    } else if (dealerValue.total > playerValue.total) {
      outcome = 'dealerWin';
    } else if (dealerValue.total < playerValue.total) {
      outcome = 'playerWin';
      returned = hand.bet * 2;
    } else {
      outcome = 'push';
      returned = hand.bet;
    }
  }

  return { ...hand, dealer, phase: 'done', outcome, returned };
}

/** Si el jugador ha ganado, perdido o empatado, para pintar el resultado. */
export function outcomeSign(outcome: BlackjackOutcome | null): -1 | 0 | 1 {
  switch (outcome) {
    case 'playerBlackjack':
    case 'playerWin':
    case 'dealerBust':
      return 1;
    case 'push':
      return 0;
    case 'playerBust':
    case 'dealerWin':
      return -1;
    default:
      return 0;
  }
}

/** Se puede doblar solo con las dos primeras cartas. */
export const canDouble = (hand: BlackjackHand, credits: number): boolean =>
  hand.phase === 'player' && hand.player.length === 2 && credits >= hand.bet;
