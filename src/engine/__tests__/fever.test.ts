import { describe, expect, it } from 'vitest';
import {
  COMBO_STEPS,
  FEVER_CALIBRATION,
  FEVER_DURATION_MS,
  FEVER_MAX_TIME_MS,
  FEVER_TIME_BONUS_MS,
  MAX_COMBO_LEVEL,
  applySpin,
  averageCombo,
  comboMultiplier,
  isOver,
  startFever,
  tick,
} from '@/engine/fever';
import { MEASURED } from '@/engine/config';

describe('fiebre: la escalera de combo', () => {
  it('empieza sin combo y sube de uno en uno al ganar', () => {
    let state = startFever();
    expect(state.combo).toBe(0);
    for (let i = 1; i <= MAX_COMBO_LEVEL; i++) {
      state = applySpin(state, 100).state;
      expect(state.combo).toBe(i);
    }
    // Y ahi se queda: es el tope.
    state = applySpin(state, 100).state;
    expect(state.combo).toBe(MAX_COMBO_LEVEL);
  });

  it('perder baja UN escalon, no lo tira todo', () => {
    let state = startFever();
    for (let i = 0; i < 4; i++) state = applySpin(state, 100).state;
    expect(state.combo).toBe(4);
    state = applySpin(state, 0).state;
    expect(state.combo).toBe(3);
    state = applySpin(state, 0).state;
    expect(state.combo).toBe(2);
  });

  it('el combo nunca baja de cero', () => {
    let state = startFever();
    for (let i = 0; i < 10; i++) state = applySpin(state, 0).state;
    expect(state.combo).toBe(0);
  });

  it('la escalera de multiplicadores es creciente', () => {
    for (let i = 1; i < COMBO_STEPS.length; i++) {
      expect(COMBO_STEPS[i]!).toBeGreaterThan(COMBO_STEPS[i - 1]!);
    }
  });

  it('primero cobras con el combo que tenias y despues subes', () => {
    let state = startFever();
    // Primera tirada premiada: se cobra a x1, aunque deje el combo en 1.
    const first = applySpin(state, 100);
    expect(first.applied).toBe(1);
    expect(first.state.combo).toBe(1);
    state = first.state;
    const second = applySpin(state, 100);
    expect(second.applied).toBe(comboMultiplier(1));
  });
});

describe('fiebre: el reloj', () => {
  it('cada premio suma tiempo y las tiradas secas no', () => {
    const state = startFever();
    const win = applySpin(state, 50);
    expect(win.timeGained).toBe(FEVER_TIME_BONUS_MS);
    expect(win.state.timeLeft).toBe(FEVER_DURATION_MS + FEVER_TIME_BONUS_MS);

    const miss = applySpin(state, 0);
    expect(miss.timeGained).toBe(0);
    expect(miss.state.timeLeft).toBe(FEVER_DURATION_MS);
  });

  it('el reloj tiene tope: una racha infinita no eterniza la partida', () => {
    let state = startFever();
    for (let i = 0; i < 500; i++) state = applySpin(state, 100).state;
    expect(state.timeLeft).toBe(FEVER_MAX_TIME_MS);
  });

  it('el tiempo se agota y la fiebre termina', () => {
    let state = startFever();
    expect(isOver(state)).toBe(false);
    state = tick(state, FEVER_DURATION_MS + 1);
    expect(state.timeLeft).toBe(0);
    expect(isOver(state)).toBe(true);
  });
});

describe('fiebre: no rompe el RTP', () => {
  it('la calibracion coincide con el combo medio real de la mecanica', () => {
    const medido = averageCombo(MEASURED.hitFrequency);
    expect(Math.abs(medido - FEVER_CALIBRATION)).toBeLessThan(0.12);
  });

  it('con la calibracion puesta, lo pagado es lo mismo que fuera del modo', () => {
    // Simula una fiebre larga: la suma de premios calibrados tiene que
    // parecerse a la suma de premios crudos.
    let state = startFever();
    let crudo = 0;
    let pagado = 0;
    let s = 12345;
    const next = (): number => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < 400_000; i++) {
      const win = next() < MEASURED.hitFrequency ? 100 : 0;
      crudo += win;
      const outcome = applySpin(state, win);
      pagado += outcome.payout;
      state = { ...outcome.state, timeLeft: 60_000 };
    }

    expect(pagado / crudo).toBeCloseTo(1, 1);
  });
});
