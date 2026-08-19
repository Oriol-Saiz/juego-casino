import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import {
  CRASH_HOUSE_EDGE,
  CRASH_MAX_MULTIPLIER,
  cashOut,
  drawCrashPoint,
  expectedReturn,
  multiplierAt,
  probabilityOfReaching,
  startRound,
  timeToReach,
} from '@/engine/crash';

describe('el cohete: la curva', () => {
  it('empieza en x1 y se dobla cada 4 segundos', () => {
    expect(multiplierAt(0)).toBe(1);
    expect(multiplierAt(4_000)).toBeCloseTo(2, 6);
    expect(multiplierAt(8_000)).toBeCloseTo(4, 6);
    expect(multiplierAt(12_000)).toBeCloseTo(8, 6);
  });

  it('el tiempo hasta un multiplicador es la inversa exacta de la curva', () => {
    for (const m of [1.5, 2, 3.7, 10, 100]) {
      expect(multiplierAt(timeToReach(m))).toBeCloseTo(m, 6);
    }
  });

  it('la curva acelera: cada tramo tarda menos en subir lo mismo', () => {
    // De x1 a x2 tarda lo mismo que de x2 a x4, pero el salto es el doble.
    const primero = timeToReach(2) - timeToReach(1);
    const segundo = timeToReach(4) - timeToReach(2);
    expect(segundo).toBeCloseTo(primero, 6);
    expect(multiplierAt(timeToReach(4)) - 2).toBeGreaterThan(2 - 1);
  });
});

describe('el cohete: el punto de explosion', () => {
  it('nunca baja de x1 ni pasa del tope', () => {
    const rng = createRng(99);
    for (let i = 0; i < 20_000; i++) {
      const point = drawCrashPoint(rng);
      expect(point).toBeGreaterThanOrEqual(1);
      expect(point).toBeLessThanOrEqual(CRASH_MAX_MULTIPLIER);
    }
  });

  it('la probabilidad de llegar a un multiplicador es (1 - ventaja) / m', () => {
    const rng = createRng(4242);
    const targets = [1.2, 1.5, 2, 3, 5, 10];
    const reached = new Map(targets.map((t) => [t, 0]));
    const ROUNDS = 300_000;

    for (let i = 0; i < ROUNDS; i++) {
      const point = drawCrashPoint(rng);
      for (const t of targets) if (point >= t) reached.set(t, reached.get(t)! + 1);
    }

    for (const t of targets) {
      const medida = reached.get(t)! / ROUNDS;
      expect(Math.abs(medida - probabilityOfReaching(t))).toBeLessThan(0.01);
    }
  });

  it('revienta en la rampa de salida justo la ventaja de la casa de las veces', () => {
    const rng = createRng(777);
    let inmediatos = 0;
    const ROUNDS = 200_000;
    // Explotar "en la rampa" es salir exactamente en x1: no da tiempo a nada.
    for (let i = 0; i < ROUNDS; i++) if (drawCrashPoint(rng) === 1) inmediatos++;
    expect(Math.abs(inmediatos / ROUNDS - CRASH_HOUSE_EDGE)).toBeLessThan(0.005);
  });
});

describe('el cohete: retirarse pronto o tarde da lo mismo', () => {
  it('el retorno esperado es el mismo para CUALQUIER objetivo', () => {
    for (const target of [1.1, 1.25, 1.5, 2, 2.5, 3, 5, 7.5, 10, 25, 50, 100]) {
      expect(expectedReturn(target)).toBeCloseTo(1 - CRASH_HOUSE_EDGE, 10);
    }
  });

  it('simulando de verdad, las tres estrategias convergen al mismo retorno', () => {
    const estrategias = [1.3, 2, 8];
    for (const target of estrategias) {
      const rng = createRng(20260819);
      let apostado = 0;
      let devuelto = 0;
      for (let i = 0; i < 200_000; i++) {
        const round = startRound(100, target, rng);
        apostado += 100;
        devuelto += cashOut(round, target).payout;
      }
      expect(devuelto / apostado).toBeCloseTo(1 - CRASH_HOUSE_EDGE, 1);
    }
  });
});

describe('el cohete: la ronda', () => {
  it('no se puede cobrar un cohete que ya ha explotado', () => {
    const round = { ...startRound(100, null, createRng(1)), crashPoint: 2 };
    expect(cashOut(round, 2.5).phase).toBe('busted');
    expect(cashOut(round, 2.5).payout).toBe(0);
  });

  it('retirarse a tiempo paga la apuesta por el multiplicador', () => {
    const round = { ...startRound(200, null, createRng(1)), crashPoint: 5 };
    const done = cashOut(round, 3.33);
    expect(done.phase).toBe('cashed');
    expect(done.cashedAt).toBe(3.33);
    expect(done.payout).toBe(666);
  });

  it('una ronda cerrada ya no responde', () => {
    const round = { ...startRound(100, null, createRng(1)), crashPoint: 5 };
    const done = cashOut(round, 2);
    expect(cashOut(done, 4)).toBe(done);
  });
});
