import { describe, expect, it } from 'vitest';
import {
  autoPlayChests,
  CHESTS_PER_PRIZE,
  CHEST_COUNT,
  chestExpectedValue,
  chestPrizeCredits,
  dealChests,
  openChest,
  startChestGame,
  triggersChestBonus,
} from '../chestBonus';
import { createRng } from '../rng';
import { MACHINES } from '@/data/machines';
import type { Board, SymbolId } from '../types';

describe('el reparto de los cofres', () => {
  it('reparte 9 cofres', () => {
    expect(dealChests(createRng(1)).chests).toHaveLength(CHEST_COUNT);
  });

  it('hay 3 premios distintos, 3 cofres de cada uno', () => {
    for (let seed = 0; seed < 200; seed++) {
      const board = dealChests(createRng(seed));
      expect(board.prizes).toHaveLength(3);
      expect(new Set(board.prizes).size).toBe(3);
      for (const prize of board.prizes) {
        expect(board.chests.filter((c) => c === prize)).toHaveLength(CHESTS_PER_PRIZE);
      }
    }
  });

  it('los premios salen ordenados de menor a mayor', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { prizes } = dealChests(createRng(seed));
      expect(prizes).toEqual([...prizes].sort((a, b) => a - b));
    }
  });

  it('es determinista con la misma semilla', () => {
    expect(dealChests(createRng(42))).toEqual(dealChests(createRng(42)));
  });
});

describe('abrir cofres', () => {
  it('el bonus siempre termina, y nunca mas tarde de la septima apertura', () => {
    // Con 3 grupos de 3 en 9 cofres, a la septima es imposible no tener un trio.
    for (let seed = 0; seed < 500; seed++) {
      const rng = createRng(seed);
      let game = startChestGame(rng);
      let picks = 0;
      for (let i = 0; i < CHEST_COUNT && game.won === null; i++) {
        game = openChest(game, i);
        picks++;
      }
      expect(game.won, `semilla ${seed}`).not.toBeNull();
      expect(picks).toBeLessThanOrEqual(7);
    }
  });

  it('abrir el mismo cofre dos veces no cuenta', () => {
    const game = startChestGame(createRng(3));
    const once = openChest(game, 4);
    const twice = openChest(once, 4);
    expect(twice.revealed).toEqual(once.revealed);
  });

  it('ignora indices fuera de rango', () => {
    const game = startChestGame(createRng(3));
    expect(openChest(game, -1).revealed).toHaveLength(0);
    expect(openChest(game, 99).revealed).toHaveLength(0);
  });

  it('una vez ganado, ya no se abren mas cofres', () => {
    let game = startChestGame(createRng(7));
    for (let i = 0; i < CHEST_COUNT && game.won === null; i++) game = openChest(game, i);
    const frozen = game.revealed.length;
    game = openChest(game, 8);
    expect(game.revealed).toHaveLength(frozen);
  });

  it('el premio ganado es uno de los tres en juego', () => {
    for (let seed = 0; seed < 100; seed++) {
      const prize = autoPlayChests(createRng(seed));
      const board = dealChests(createRng(seed));
      expect(board.prizes).toContain(prize);
    }
  });

  it('es inmutable: abrir no modifica el estado anterior', () => {
    const game = startChestGame(createRng(11));
    const next = openChest(game, 0);
    expect(game.revealed).toHaveLength(0);
    expect(next).not.toBe(game);
  });
});

describe('el valor esperado', () => {
  it('coincide con la media de los tres premios', () => {
    const board = dealChests(createRng(5));
    const media = (board.prizes[0]! + board.prizes[1]! + board.prizes[2]!) / 3;
    expect(chestExpectedValue(board)).toBeCloseTo(media, 10);
  });

  it('los tres premios se completan con la misma probabilidad', () => {
    // Esta es la razon por la que el valor esperado es la media: la eleccion del
    // jugador no influye. Si este test falla, el bonus estaria sesgado.
    const rng = createRng(2024);
    let low = 0;
    let mid = 0;
    let high = 0;
    const N = 60_000;
    for (let i = 0; i < N; i++) {
      const seed = Math.floor(rng() * 1e9);
      const prize = autoPlayChests(createRng(seed));
      const { prizes } = dealChests(createRng(seed));
      if (prize === prizes[0]) low++;
      else if (prize === prizes[1]) mid++;
      else high++;
    }
    for (const count of [low, mid, high]) {
      expect(Math.abs(count / N - 1 / 3)).toBeLessThan(0.01);
    }
  });

  it('el premio en creditos lleva el mismo factor de RTP que los demas pagos', () => {
    expect(chestPrizeCredits(10, 100, 1)).toBe(1000);
    expect(chestPrizeCredits(10, 100, 0.94)).toBe(940);
  });
});

describe('la activacion del bonus', () => {
  const boardWith = (centerSymbols: SymbolId[]): Board =>
    [0, 1, 2, 3, 4].map((reel) => ['CHERRY', centerSymbols[reel]!, 'CHERRY'] as SymbolId[]);

  it('salta con el simbolo de bonus en el centro de los rodillos 1, 3 y 5', () => {
    const board = boardWith(['BAR', 'CHERRY', 'BAR', 'LEMON', 'BAR']);
    expect(triggersChestBonus(board, 'BAR')).toBe(true);
  });

  it('no salta si falta uno de los tres', () => {
    expect(triggersChestBonus(boardWith(['BAR', 'BAR', 'BAR', 'BAR', 'LEMON']), 'BAR')).toBe(false);
  });

  it('no salta si el simbolo esta fuera de la fila central', () => {
    const board: Board = [
      ['BAR', 'CHERRY', 'CHERRY'],
      ['CHERRY', 'CHERRY', 'CHERRY'],
      ['BAR', 'CHERRY', 'CHERRY'],
      ['CHERRY', 'CHERRY', 'CHERRY'],
      ['BAR', 'CHERRY', 'CHERRY'],
    ];
    expect(triggersChestBonus(board, 'BAR')).toBe(false);
  });

  it('cada maquina tiene su propio simbolo de bonus', () => {
    expect(MACHINES.neon.math.bonusSymbol).toBe('BAR');
    expect(MACHINES.egypt.math.bonusSymbol).toBe('DIAMOND');
  });
});
