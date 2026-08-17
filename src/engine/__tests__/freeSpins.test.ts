import { describe, expect, it } from 'vitest';
import {
  createFreeSpins,
  isFreeSpinsOver,
  nextMultiplier,
  recordFreeSpin,
  remainingSpins,
} from '../freeSpins';
import {
  FREE_SPINS_AWARDED,
  FREE_SPINS_RETRIGGER,
  FREE_SPIN_MULTIPLIER_MAX,
} from '../config';

describe('la tanda de tiradas gratis', () => {
  it('empieza con los giros concedidos y nada acumulado', () => {
    const s = createFreeSpins();
    expect(s.awarded).toBe(FREE_SPINS_AWARDED);
    expect(s.played).toBe(0);
    expect(s.accumulated).toBe(0);
    expect(remainingSpins(s)).toBe(FREE_SPINS_AWARDED);
    expect(isFreeSpinsOver(s)).toBe(false);
  });

  it('el multiplicador arranca en x2 y sube por escalones', () => {
    let s = createFreeSpins();
    const serie: number[] = [];
    for (let i = 0; i < FREE_SPINS_AWARDED; i++) {
      serie.push(nextMultiplier(s));
      s = recordFreeSpin(s, 0, [], 0);
    }
    expect(serie[0]).toBe(2);
    // Nunca baja: la tension solo puede crecer.
    for (let i = 1; i < serie.length; i++) {
      expect(serie[i]!).toBeGreaterThanOrEqual(serie[i - 1]!);
    }
    expect(serie[serie.length - 1]!).toBeGreaterThan(serie[0]!);
  });

  it('el multiplicador tiene tope', () => {
    let s = createFreeSpins(200);
    for (let i = 0; i < 200; i++) s = recordFreeSpin(s, 0, [], 0);
    expect(nextMultiplier(s)).toBe(FREE_SPIN_MULTIPLIER_MAX);
  });

  it('acumula los premios de la tanda', () => {
    let s = createFreeSpins();
    s = recordFreeSpin(s, 300, [], 0);
    s = recordFreeSpin(s, 1200, [], 0);
    expect(s.accumulated).toBe(1500);
    expect(s.played).toBe(2);
  });

  it('tres scatters durante la tanda regalan giros extra', () => {
    let s = createFreeSpins();
    s = recordFreeSpin(s, 0, [], 3);
    expect(s.awarded).toBe(FREE_SPINS_AWARDED + FREE_SPINS_RETRIGGER);
    expect(s.retriggers).toBe(1);
  });

  it('dos scatters no dan giros extra', () => {
    const s = recordFreeSpin(createFreeSpins(), 0, [], 2);
    expect(s.awarded).toBe(FREE_SPINS_AWARDED);
  });

  it('termina cuando se han jugado todos los giros', () => {
    let s = createFreeSpins(3);
    for (let i = 0; i < 3; i++) {
      expect(isFreeSpinsOver(s)).toBe(false);
      s = recordFreeSpin(s, 0, [], 0);
    }
    expect(isFreeSpinsOver(s)).toBe(true);
    expect(remainingSpins(s)).toBe(0);
  });

  it('es inmutable: registrar un giro no toca la sesion anterior', () => {
    const antes = createFreeSpins();
    const despues = recordFreeSpin(antes, 500, [], 0);
    expect(antes.played).toBe(0);
    expect(antes.accumulated).toBe(0);
    expect(despues).not.toBe(antes);
  });
});
