import { describe, expect, it } from 'vitest';
import {
  betWins,
  colorOf,
  expectedReturn,
  PAYOUT_ODDS,
  resolveRoulette,
  ROULETTE_HOUSE_EDGE,
  ROULETTE_POCKETS,
  spinRoulette,
  WHEEL_ORDER,
  WINNING_POCKETS,
  type RouletteBetType,
} from '../roulette';
import {
  buildShoe,
  canDouble,
  deal,
  double,
  handValue,
  hit,
  isBlackjack,
  isBust,
  outcomeSign,
  settle,
  stand,
  type Card,
} from '../blackjack';
import { createRng } from '../rng';

// ---------------------------------------------------------------------------
//  RULETA
// ---------------------------------------------------------------------------

describe('la rueda de la ruleta europea', () => {
  it('tiene 37 casillas, del 0 al 36, sin repetir', () => {
    expect(WHEEL_ORDER).toHaveLength(ROULETTE_POCKETS);
    expect(new Set(WHEEL_ORDER).size).toBe(ROULETTE_POCKETS);
    expect(Math.min(...WHEEL_ORDER)).toBe(0);
    expect(Math.max(...WHEEL_ORDER)).toBe(36);
  });

  it('hay 18 rojos, 18 negros y un solo verde', () => {
    const colors = Array.from({ length: 37 }, (_, n) => colorOf(n));
    expect(colors.filter((c) => c === 'red')).toHaveLength(18);
    expect(colors.filter((c) => c === 'black')).toHaveLength(18);
    expect(colors.filter((c) => c === 'green')).toHaveLength(1);
    expect(colorOf(0)).toBe('green');
  });

  it('el cero no es ni rojo ni negro, ni par, ni docena, ni columna', () => {
    const types: RouletteBetType[] = [
      'red',
      'black',
      'even',
      'odd',
      'low',
      'high',
      'dozen1',
      'dozen2',
      'dozen3',
      'column1',
      'column2',
      'column3',
    ];
    for (const type of types) {
      expect(betWins({ type, amount: 10 }, 0), type).toBe(false);
    }
    // Solo el pleno al 0 gana con el 0.
    expect(betWins({ type: 'straight', number: 0, amount: 10 }, 0)).toBe(true);
  });

  it('cada tipo de apuesta gana en el numero de casillas que dice la tabla', () => {
    for (const [type, expected] of Object.entries(WINNING_POCKETS) as [
      RouletteBetType,
      number,
    ][]) {
      if (type === 'straight') continue;
      let count = 0;
      for (let n = 0; n < ROULETTE_POCKETS; n++) {
        if (betWins({ type, amount: 1 }, n)) count++;
      }
      expect(count, type).toBe(expected);
    }
  });

  it('las columnas reparten los 36 numeros en tres grupos de 12 sin solaparse', () => {
    for (let n = 1; n <= 36; n++) {
      const hits = (['column1', 'column2', 'column3'] as RouletteBetType[]).filter((type) =>
        betWins({ type, amount: 1 }, n),
      );
      expect(hits, `numero ${n}`).toHaveLength(1);
    }
  });
});

describe('la ventaja de la casa en la ruleta', () => {
  it('TODAS las apuestas tienen exactamente el mismo retorno: 97,3%', () => {
    for (const type of Object.keys(PAYOUT_ODDS) as RouletteBetType[]) {
      expect(expectedReturn(type), type).toBeCloseTo(36 / 37, 10);
    }
  });

  it('la ventaja de la casa es una sola casilla de 37: el 2,7%', () => {
    expect(ROULETTE_HOUSE_EDGE).toBeCloseTo(1 / 37, 10);
    expect(ROULETTE_HOUSE_EDGE).toBeLessThan(0.028);
  });

  it('midiendolo con medio millon de giros sale ese mismo 97,3%', () => {
    const rng = createRng(2024);
    let wagered = 0;
    let returned = 0;
    for (let i = 0; i < 500_000; i++) {
      const result = spinRoulette([{ type: 'red', amount: 10 }], rng);
      wagered += result.wagered;
      returned += result.returned;
    }
    expect(Math.abs(returned / wagered - 36 / 37)).toBeLessThan(0.005);
  });
});

describe('el pago de las apuestas', () => {
  it('un pleno acertado devuelve 36 veces la apuesta (35 a 1 mas la apuesta)', () => {
    const result = resolveRoulette([{ type: 'straight', number: 17, amount: 10 }], 17);
    expect(result.returned).toBe(360);
  });

  it('un color acertado devuelve el doble', () => {
    // El 3 es rojo.
    expect(resolveRoulette([{ type: 'red', amount: 50 }], 3).returned).toBe(100);
  });

  it('una docena acertada devuelve el triple', () => {
    expect(resolveRoulette([{ type: 'dozen1', amount: 30 }], 7).returned).toBe(90);
  });

  it('las apuestas fallidas no devuelven nada', () => {
    expect(resolveRoulette([{ type: 'black', amount: 100 }], 3).returned).toBe(0);
  });

  it('resuelve varias apuestas a la vez y suma solo las que aciertan', () => {
    const result = resolveRoulette(
      [
        { type: 'red', amount: 10 },
        { type: 'black', amount: 10 },
        { type: 'straight', number: 3, amount: 5 },
      ],
      3,
    );
    expect(result.wagered).toBe(25);
    // rojo (20) + pleno (180); el negro pierde.
    expect(result.returned).toBe(200);
    expect(result.wins).toHaveLength(2);
  });

  it('el numero que sale siempre esta en la rueda', () => {
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const { number, wheelIndex } = spinRoulette([], rng);
      expect(number).toBeGreaterThanOrEqual(0);
      expect(number).toBeLessThan(ROULETTE_POCKETS);
      expect(wheelIndex).toBeGreaterThanOrEqual(0);
    }
  });
});

// ---------------------------------------------------------------------------
//  BLACKJACK
// ---------------------------------------------------------------------------

const card = (rank: Card['rank']): Card => ({ rank, suit: '♠' });

describe('el valor de una mano de blackjack', () => {
  it('las figuras valen 10', () => {
    for (const rank of ['10', 'J', 'Q', 'K'] as const) {
      expect(handValue([card(rank), card('2')]).total).toBe(12);
    }
  });

  it('el as vale 11 mientras quepa', () => {
    expect(handValue([card('A'), card('9')])).toEqual({ total: 20, soft: true });
  });

  it('el as pasa a valer 1 si con 11 se pasaria', () => {
    expect(handValue([card('A'), card('9'), card('5')])).toEqual({ total: 15, soft: false });
  });

  it('con dos ases solo uno vale 11', () => {
    expect(handValue([card('A'), card('A')])).toEqual({ total: 12, soft: true });
  });

  it('as mas figura son 21', () => {
    expect(handValue([card('A'), card('K')]).total).toBe(21);
    expect(isBlackjack([card('A'), card('K')])).toBe(true);
  });

  it('21 con tres cartas NO es blackjack', () => {
    expect(isBlackjack([card('7'), card('7'), card('7')])).toBe(false);
    expect(handValue([card('7'), card('7'), card('7')]).total).toBe(21);
  });

  it('detecta cuando la mano se pasa', () => {
    expect(isBust([card('K'), card('Q'), card('5')])).toBe(true);
    expect(isBust([card('K'), card('Q')])).toBe(false);
  });
});

describe('el zapato', () => {
  it('tiene 6 barajas de 52 cartas', () => {
    expect(buildShoe()).toHaveLength(6 * 52);
  });

  it('cada baraja lleva 4 ases', () => {
    expect(buildShoe(1).filter((c) => c.rank === 'A')).toHaveLength(4);
  });

  it('las cartas se van del zapato al repartirlas', () => {
    const rng = createRng(1);
    const hand = deal(100, rng);
    expect(hand.shoe.length).toBe(6 * 52 - 4);
  });
});

describe('el desarrollo de una mano', () => {
  it('reparte dos cartas a cada uno', () => {
    const hand = deal(100, createRng(5));
    expect(hand.player).toHaveLength(2);
    expect(hand.dealer).toHaveLength(2);
  });

  it('el blackjack paga 3:2', () => {
    const hand = settle({
      shoe: buildShoe(),
      player: [card('A'), card('K')],
      dealer: [card('9'), card('7')],
      bet: 100,
      doubled: false,
      phase: 'dealer',
      outcome: null,
      returned: 0,
    });
    expect(hand.outcome).toBe('playerBlackjack');
    expect(hand.returned).toBe(250); // 100 de vuelta + 150 de premio
  });

  it('blackjack contra blackjack es empate y se devuelve la apuesta', () => {
    const hand = settle({
      shoe: buildShoe(),
      player: [card('A'), card('K')],
      dealer: [card('A'), card('Q')],
      bet: 100,
      doubled: false,
      phase: 'dealer',
      outcome: null,
      returned: 0,
    });
    expect(hand.outcome).toBe('push');
    expect(hand.returned).toBe(100);
  });

  it('si el jugador se pasa, pierde aunque la banca fuera a pasarse tambien', () => {
    const hand = settle({
      shoe: buildShoe(),
      player: [card('K'), card('Q'), card('5')],
      dealer: [card('K'), card('Q')],
      bet: 100,
      doubled: false,
      phase: 'dealer',
      outcome: null,
      returned: 0,
    });
    expect(hand.outcome).toBe('playerBust');
    expect(hand.returned).toBe(0);
  });

  it('la banca roba hasta 17 y se planta', () => {
    const rng = createRng(99);
    for (let i = 0; i < 300; i++) {
      const start = deal(100, rng);
      if (start.phase !== 'player') continue;
      const done = stand(start, rng);
      const dealerTotal = handValue(done.dealer).total;
      // O llega a 17 o se pasa: nunca se planta por debajo.
      expect(dealerTotal).toBeGreaterThanOrEqual(17);
    }
  });

  it('doblar duplica la apuesta y da una sola carta', () => {
    const rng = createRng(11);
    let hand = deal(100, rng);
    while (hand.phase !== 'player' || hand.player.length !== 2) hand = deal(100, rng);

    const doubled = double(hand, rng);
    expect(doubled.bet).toBe(200);
    expect(doubled.player).toHaveLength(3);
    expect(doubled.phase).toBe('done');
  });

  it('no se puede doblar despues de pedir carta', () => {
    const rng = createRng(3);
    let hand = deal(100, rng);
    while (hand.phase !== 'player') hand = deal(100, rng);
    const afterHit = hit(hand, rng);
    if (afterHit.phase === 'player') {
      expect(canDouble(afterHit, 100_000)).toBe(false);
      expect(double(afterHit, rng).bet).toBe(hand.bet);
    }
  });

  it('no se puede doblar sin creditos para cubrirlo', () => {
    const hand = deal(100, createRng(21));
    expect(canDouble(hand, 50)).toBe(false);
  });

  it('una mano terminada ya no acepta mas cartas', () => {
    const rng = createRng(8);
    let hand = deal(100, rng);
    while (hand.phase !== 'player') hand = deal(100, rng);
    const done = stand(hand, rng);
    expect(hit(done, rng)).toEqual(done);
  });

  it('el signo del resultado dice si se gana, se pierde o se empata', () => {
    expect(outcomeSign('playerBlackjack')).toBe(1);
    expect(outcomeSign('dealerBust')).toBe(1);
    expect(outcomeSign('push')).toBe(0);
    expect(outcomeSign('playerBust')).toBe(-1);
    expect(outcomeSign('dealerWin')).toBe(-1);
  });

  it('nunca devuelve mas de lo que puede pagar una mano', () => {
    const rng = createRng(1234);
    for (let i = 0; i < 2000; i++) {
      let hand = deal(100, rng);
      if (hand.phase === 'player') hand = stand(hand, rng);
      expect(hand.returned).toBeGreaterThanOrEqual(0);
      // El maximo posible es un blackjack: 2,5 veces la apuesta.
      expect(hand.returned).toBeLessThanOrEqual(hand.bet * 2.5);
    }
  });

  it('a la larga la banca gana: el retorno queda por debajo del 100%', () => {
    // Estrategia sencilla: pedir hasta 17, que es lo que hace un jugador normal.
    const rng = createRng(4242);
    let wagered = 0;
    let returned = 0;

    for (let i = 0; i < 40_000; i++) {
      let hand = deal(100, rng);
      while (hand.phase === 'player' && handValue(hand.player).total < 17) {
        hand = hit(hand, rng);
      }
      if (hand.phase === 'player') hand = stand(hand, rng);
      wagered += hand.bet;
      returned += hand.returned;
    }

    const rtp = returned / wagered;
    expect(rtp).toBeLessThan(1);
    // Con esta estrategia tan basica el retorno ronda el 92-97%.
    expect(rtp).toBeGreaterThan(0.85);
  });
});
