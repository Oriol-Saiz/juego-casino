import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import {
  CHAMBERS,
  RISK_LEVELS,
  RUSSIAN_HOUSE_EDGE,
  cashOut,
  expectedReturn,
  maxPulls,
  multiplierAfter,
  nextChamberRisk,
  pullTrigger,
  startRound,
  survivalProbability,
} from '@/engine/russianRoulette';

describe('ruleta rusa: la matematica', () => {
  it('con una camara cargada, aguantar k intentos tiene probabilidad (6-k)/6', () => {
    expect(survivalProbability(1, 0)).toBe(1);
    expect(survivalProbability(1, 1)).toBeCloseTo(5 / 6, 10);
    expect(survivalProbability(1, 3)).toBeCloseTo(3 / 6, 10);
    expect(survivalProbability(1, 5)).toBeCloseTo(1 / 6, 10);
  });

  it('no se puede aguantar mas intentos que camaras vacias', () => {
    expect(survivalProbability(1, 6)).toBe(0);
    expect(survivalProbability(3, 4)).toBe(0);
    expect(maxPulls(1)).toBe(5);
    expect(maxPulls(3)).toBe(3);
  });

  it('CUALQUIER estrategia devuelve el mismo RTP: el riesgo no cambia la ventaja', () => {
    for (const risk of RISK_LEVELS) {
      for (let k = 1; k <= maxPulls(risk.loaded); k++) {
        // Dos decimales de redondeo en el multiplicador: margen de 1%.
        expect(expectedReturn(risk.loaded, k)).toBeCloseTo(1 - RUSSIAN_HOUSE_EDGE, 2);
      }
    }
  });

  it('el multiplicador sube con cada intento aguantado', () => {
    for (const risk of RISK_LEVELS) {
      let previous = 1;
      for (let k = 1; k <= maxPulls(risk.loaded); k++) {
        const m = multiplierAfter(risk.loaded, k);
        expect(m).toBeGreaterThan(previous);
        previous = m;
      }
    }
  });

  it('mas camaras cargadas pagan mas por el mismo numero de intentos', () => {
    expect(multiplierAfter(3, 1)).toBeGreaterThan(multiplierAfter(2, 1));
    expect(multiplierAfter(2, 1)).toBeGreaterThan(multiplierAfter(1, 1));
  });

  it('el riesgo del siguiente intento crece segun se gastan camaras', () => {
    expect(nextChamberRisk(1, 0)).toBeCloseTo(1 / 6, 10);
    expect(nextChamberRisk(1, 5)).toBeCloseTo(1 / 1, 10);
  });
});

describe('ruleta rusa: la ronda', () => {
  it('el tambor lleva exactamente las camaras cargadas que toca', () => {
    for (const risk of RISK_LEVELS) {
      const round = startRound(100, risk.loaded, createRng(7));
      expect(round.cylinder).toHaveLength(CHAMBERS);
      expect(round.cylinder.filter(Boolean)).toHaveLength(risk.loaded);
    }
  });

  it('una camara cargada funde la apuesta y cierra la ronda', () => {
    let round = startRound(100, 1, createRng(1));
    // Fuerza la primera camara para que el test no dependa del barajado.
    round = { ...round, cylinder: [true, false, false, false, false, false] };
    const after = pullTrigger(round);
    expect(after.phase).toBe('busted');
    expect(after.payout).toBe(0);
    // Una ronda terminada ya no responde.
    expect(pullTrigger(after)).toBe(after);
  });

  it('vaciar todas las camaras seguras cobra solo, al maximo multiplicador', () => {
    let round = startRound(100, 1, createRng(3));
    round = { ...round, cylinder: [false, false, false, false, false, true] };
    for (let i = 0; i < maxPulls(1); i++) round = pullTrigger(round);
    expect(round.phase).toBe('cashed');
    expect(round.multiplier).toBeCloseTo(multiplierAfter(1, 5), 10);
    expect(round.payout).toBe(Math.round(100 * multiplierAfter(1, 5)));
  });

  it('retirarse paga la apuesta por el multiplicador conseguido', () => {
    let round = startRound(200, 2, createRng(11));
    round = { ...round, cylinder: [false, false, false, false, true, true] };
    round = pullTrigger(round);
    round = pullTrigger(round);
    const done = cashOut(round);
    expect(done.phase).toBe('cashed');
    expect(done.payout).toBe(Math.round(200 * multiplierAfter(2, 2)));
  });

  it('retirarse sin haber girado devuelve la apuesta, ni mas ni menos', () => {
    const round = startRound(500, 1, createRng(5));
    expect(cashOut(round).payout).toBe(500);
  });

  it('simulando muchas rondas, el retorno se acerca al RTP anunciado', () => {
    const rng = createRng(20260818);
    const stake = 100;
    let wagered = 0;
    let returned = 0;

    for (let i = 0; i < 60_000; i++) {
      // Estrategia: aguantar 2 intentos y retirarse.
      let round = startRound(stake, 1, rng);
      wagered += stake;
      round = pullTrigger(round);
      if (round.phase === 'alive') round = pullTrigger(round);
      if (round.phase === 'alive') round = cashOut(round);
      returned += round.payout;
    }

    expect(returned / wagered).toBeCloseTo(1 - RUSSIAN_HOUSE_EDGE, 1);
  });
});
