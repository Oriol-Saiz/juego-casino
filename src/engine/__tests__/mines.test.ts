import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import {
  BOMB_PRESETS,
  MINES_HOUSE_EDGE,
  MINES_TILES,
  cashOut,
  expectedReturn,
  multiplierAfter,
  nextTileRisk,
  reveal,
  safeTiles,
  startRound,
  survivalProbability,
} from '@/engine/mines';

describe('minas: la matematica', () => {
  it('con una bomba, la primera casilla es segura 24 de 25 veces', () => {
    expect(survivalProbability(1, 1)).toBeCloseTo(24 / 25, 10);
    expect(survivalProbability(1, 2)).toBeCloseTo((24 / 25) * (23 / 24), 10);
  });

  it('no se pueden destapar mas gemas de las que hay', () => {
    expect(survivalProbability(5, safeTiles(5))).toBeGreaterThan(0);
    expect(survivalProbability(5, safeTiles(5) + 1)).toBe(0);
  });

  it('CUALQUIER estrategia devuelve el mismo RTP', () => {
    for (const bombs of BOMB_PRESETS) {
      for (let k = 1; k <= safeTiles(bombs); k++) {
        expect(expectedReturn(bombs, k)).toBeCloseTo(1 - MINES_HOUSE_EDGE, 1);
      }
    }
  });

  it('mas bombas pagan mas por la misma gema', () => {
    expect(multiplierAfter(15, 1)).toBeGreaterThan(multiplierAfter(5, 1));
    expect(multiplierAfter(5, 1)).toBeGreaterThan(multiplierAfter(1, 1));
  });

  it('el multiplicador sube con cada gema', () => {
    for (const bombs of BOMB_PRESETS) {
      let previous = 1;
      for (let k = 1; k <= safeTiles(bombs); k++) {
        const m = multiplierAfter(bombs, k);
        expect(m).toBeGreaterThan(previous);
        previous = m;
      }
    }
  });

  it('el riesgo de la siguiente casilla sube segun se vacia el tablero', () => {
    expect(nextTileRisk(5, 0)).toBeCloseTo(5 / 25, 10);
    expect(nextTileRisk(5, 15)).toBeCloseTo(5 / 10, 10);
  });
});

describe('minas: la partida', () => {
  it('el tablero tiene exactamente las bombas pedidas y no se repiten', () => {
    for (const bombs of BOMB_PRESETS) {
      const round = startRound(100, bombs, createRng(7));
      expect(round.bombAt).toHaveLength(bombs);
      expect(new Set(round.bombAt).size).toBe(bombs);
      for (const b of round.bombAt) {
        expect(b).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThan(MINES_TILES);
      }
    }
  });

  it('una bomba cierra la partida y no paga nada', () => {
    const round = startRound(100, 3, createRng(11));
    const bomb = round.bombAt[0]!;
    const after = reveal(round, bomb);
    expect(after.phase).toBe('busted');
    expect(after.payout).toBe(0);
    expect(after.hitBomb).toBe(bomb);
    expect(reveal(after, 0)).toBe(after);
  });

  it('destapar dos veces la misma casilla no cuenta dos veces', () => {
    const round = startRound(100, 1, createRng(3));
    const safe = [...Array(MINES_TILES).keys()].find((i) => !round.bombAt.includes(i))!;
    const once = reveal(round, safe);
    expect(reveal(once, safe)).toBe(once);
    expect(once.revealed).toHaveLength(1);
  });

  it('vaciar todas las gemas cobra solo', () => {
    let round = startRound(100, 15, createRng(5));
    const safeOnes = [...Array(MINES_TILES).keys()].filter((i) => !round.bombAt.includes(i));
    for (const tile of safeOnes) round = reveal(round, tile);
    expect(round.phase).toBe('cashed');
    expect(round.payout).toBe(Math.round(100 * multiplierAfter(15, safeTiles(15))));
  });

  it('retirarse paga la apuesta por el multiplicador conseguido', () => {
    let round = startRound(500, 5, createRng(9));
    const safeOnes = [...Array(MINES_TILES).keys()].filter((i) => !round.bombAt.includes(i));
    round = reveal(round, safeOnes[0]!);
    round = reveal(round, safeOnes[1]!);
    const done = cashOut(round);
    expect(done.payout).toBe(Math.round(500 * multiplierAfter(5, 2)));
  });

  it('simulando 80.000 partidas, el retorno cuadra con el anunciado', () => {
    const rng = createRng(20260819);
    let apostado = 0;
    let devuelto = 0;

    for (let i = 0; i < 80_000; i++) {
      let round = startRound(100, 3, rng);
      apostado += 100;
      // Estrategia: 4 gemas y me voy.
      for (let k = 0; k < 4 && round.phase === 'playing'; k++) {
        const libre = [...Array(MINES_TILES).keys()].filter((t) => !round.revealed.includes(t));
        round = reveal(round, libre[Math.floor(rng() * libre.length)]!);
      }
      if (round.phase === 'playing') round = cashOut(round);
      devuelto += round.payout;
    }

    expect(devuelto / apostado).toBeCloseTo(1 - MINES_HOUSE_EDGE, 1);
  });
});
