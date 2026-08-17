import { describe, expect, it } from 'vitest';
import { buildSpinSchedule, countUpDuration } from '../schedule';
import { REELS, TIMING } from '../config';

describe('el calendario de parada de los rodillos', () => {
  it('los rodillos paran de izquierda a derecha', () => {
    const s = buildSpinSchedule(0);
    expect(s.stopAt).toHaveLength(REELS);
    for (let i = 1; i < REELS; i++) {
      expect(s.stopAt[i]!).toBeGreaterThan(s.stopAt[i - 1]!);
    }
  });

  it('el primero no para antes del giro minimo', () => {
    const s = buildSpinSchedule(1000);
    expect(s.stopAt[0]!).toBe(1000 + TIMING.reelMinSpin);
  });

  it('todo termina despues de que pare el ultimo rodillo', () => {
    const s = buildSpinSchedule(0);
    expect(s.allStoppedAt).toBeGreaterThan(s.stopAt[REELS - 1]!);
  });

  it('el turbo lo acorta todo, pero mantiene el orden', () => {
    const normal = buildSpinSchedule(0);
    const turbo = buildSpinSchedule(0, { turbo: true });
    expect(turbo.allStoppedAt).toBeLessThan(normal.allStoppedAt);
    for (let i = 1; i < REELS; i++) {
      expect(turbo.stopAt[i]!).toBeGreaterThan(turbo.stopAt[i - 1]!);
    }
  });

  it('la anticipacion alarga el rodillo senalado y todos los siguientes', () => {
    const normal = buildSpinSchedule(0);
    const tense = buildSpinSchedule(0, { anticipationFrom: 2 });

    // Los dos primeros paran igual: la tension aun no ha empezado.
    expect(tense.stopAt[0]).toBe(normal.stopAt[0]);
    expect(tense.stopAt[1]).toBe(normal.stopAt[1]);
    // El tercero y los siguientes se hacen esperar.
    expect(tense.stopAt[2]!).toBeGreaterThan(normal.stopAt[2]!);
    expect(tense.stopAt[4]!).toBeGreaterThan(normal.stopAt[4]!);
  });

  it('la anticipacion se acorta en turbo pero no desaparece nunca', () => {
    const turboPlain = buildSpinSchedule(0, { turbo: true });
    const turboTense = buildSpinSchedule(0, { turbo: true, anticipationFrom: 3 });
    expect(turboTense.stopAt[3]!).toBeGreaterThan(turboPlain.stopAt[3]!);
  });
});

describe('la duracion del contador de creditos', () => {
  it('un premio pequeno se cuenta rapido', () => {
    expect(countUpDuration(150, 100)).toBeLessThan(TIMING.countUpMax / 2);
  });

  it('un premio gordo se saborea', () => {
    expect(countUpDuration(10_000, 100)).toBe(TIMING.countUpMax);
  });

  it('nunca baja del minimo ni sube del maximo', () => {
    for (const win of [1, 50, 500, 5000, 500_000]) {
      const d = countUpDuration(win, 100);
      expect(d).toBeGreaterThanOrEqual(TIMING.countUpMin);
      expect(d).toBeLessThanOrEqual(TIMING.countUpMax);
    }
  });

  it('crece con el premio', () => {
    expect(countUpDuration(2000, 100)).toBeGreaterThan(countUpDuration(200, 100));
  });
});
