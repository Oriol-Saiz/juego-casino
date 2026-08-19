import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { MACHINES } from '@/data/machines';
import {
  DUEL_HOUSE_EDGE,
  DUEL_PAYOUT,
  DUEL_POINTS_TO_WIN,
  DUEL_ROUNDS,
  RIVALS,
  expectedReturn,
  isSweep,
  playRound,
  rivalById,
  startDuel,
} from '@/engine/duel';

const math = MACHINES.neon.math;

describe('duelo: los rivales', () => {
  it('todos tienen nombre y frases en los dos idiomas', () => {
    for (const rival of RIVALS) {
      for (const locale of ['es', 'en'] as const) {
        expect(rival.name[locale].length).toBeGreaterThan(0);
        expect(rival.taunt[locale].length).toBeGreaterThan(0);
        expect(rival.cheer[locale].length).toBeGreaterThan(0);
      }
    }
  });

  it('ningun id esta repetido y uno desconocido cae en el primero', () => {
    const ids = RIVALS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(rivalById('no-existe').id).toBe(RIVALS[0]!.id);
  });
});

describe('duelo: el rival no hace trampa', () => {
  it('el jugador gana la mitad de los duelos', () => {
    const rng = createRng(20260819);
    let ganados = 0;
    const DUELS = 4_000;

    for (let i = 0; i < DUELS; i++) {
      let duel = startDuel(100, rng);
      while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
      if (duel.phase === 'won') ganados++;
    }

    expect(Math.abs(ganados / DUELS - 0.5)).toBeLessThan(0.03);
  });

  it('el retorno sale del premio, no del sorteo', () => {
    // Ganar la mitad de las veces cobrando 2 x (1 - ventaja) da justo el RTP.
    expect(expectedReturn(0.5)).toBeCloseTo(1 - DUEL_HOUSE_EDGE, 10);
    expect(DUEL_PAYOUT).toBeLessThan(2);
  });

  it('simulando de verdad, el retorno cuadra con el anunciado', () => {
    const rng = createRng(31337);
    let apostado = 0;
    let devuelto = 0;

    for (let i = 0; i < 3_000; i++) {
      let duel = startDuel(100, rng);
      apostado += 100;
      while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
      devuelto += duel.payout;
    }

    expect(devuelto / apostado).toBeCloseTo(1 - DUEL_HOUSE_EDGE, 1);
  });
});

describe('duelo: el formato', () => {
  it('se acaba en cuanto alguien llega a 3 puntos', () => {
    const rng = createRng(5);
    for (let i = 0; i < 200; i++) {
      let duel = startDuel(100, rng);
      while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
      expect(Math.max(duel.playerPoints, duel.rivalPoints)).toBe(DUEL_POINTS_TO_WIN);
      expect(duel.rounds.length).toBeLessThanOrEqual(DUEL_ROUNDS);
      expect(duel.rounds.length).toBeGreaterThanOrEqual(DUEL_POINTS_TO_WIN);
    }
  });

  it('nunca hay asaltos en tablas: los empates se repiten', () => {
    const rng = createRng(17);
    for (let i = 0; i < 300; i++) {
      let duel = startDuel(100, rng);
      while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
      for (const round of duel.rounds) {
        // Si quedasen tablas el punto se lo llevaria el jugador por la regla
        // del >=, y eso seria una ventaja escondida. No debe pasar nunca.
        expect(round.playerWin).not.toBe(round.rivalWin);
      }
    }
  });

  it('un duelo cerrado ya no juega mas asaltos', () => {
    const rng = createRng(21);
    let duel = startDuel(100, rng);
    while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
    expect(playRound(duel, math, 100, rng)).toBe(duel);
  });

  it('la paliza es ganar sin ceder ni un punto', () => {
    const rng = createRng(88);
    let sweeps = 0;
    for (let i = 0; i < 500; i++) {
      let duel = startDuel(100, rng);
      while (duel.phase === 'playing') duel = playRound(duel, math, 100, rng);
      if (isSweep(duel)) {
        expect(duel.rivalPoints).toBe(0);
        expect(duel.playerPoints).toBe(DUEL_POINTS_TO_WIN);
        sweeps++;
      }
    }
    // 3-0 sale una de cada ocho veces mas o menos: tiene que pasar.
    expect(sweeps).toBeGreaterThan(20);
  });
});
