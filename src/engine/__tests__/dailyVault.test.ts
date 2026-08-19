import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import {
  VAULT_COOLDOWN_MS,
  VAULT_MAX_STREAK,
  VAULT_PRIZES,
  VAULT_STREAK_WINDOW_MS,
  averagePrize,
  canClaim,
  nextStreak,
  spinVault,
  streakMultiplier,
  waitMs,
} from '@/engine/dailyVault';

const NOW = 1_800_000_000_000;

describe('boveda diaria: el reloj', () => {
  it('la primera vez esta disponible sin esperar', () => {
    expect(canClaim(0, NOW)).toBe(true);
    expect(waitMs(0, NOW)).toBe(0);
  });

  it('despues de girar hay que esperar', () => {
    expect(canClaim(NOW, NOW)).toBe(false);
    expect(waitMs(NOW, NOW)).toBe(VAULT_COOLDOWN_MS);
    expect(canClaim(NOW, NOW + VAULT_COOLDOWN_MS)).toBe(true);
  });
});

describe('boveda diaria: la racha NO castiga', () => {
  it('entrar al dia siguiente sube la racha', () => {
    const unDia = 24 * 60 * 60 * 1000;
    expect(nextStreak(NOW, 3, NOW + unDia)).toBe(4);
  });

  it('faltar un dia PAUSA la racha, no la borra', () => {
    const cuatroDias = 4 * 24 * 60 * 60 * 1000;
    // La racha se queda donde estaba en vez de volver a 1.
    expect(nextStreak(NOW, 5, NOW + cuatroDias)).toBe(5);
    expect(nextStreak(NOW, 5, NOW + cuatroDias)).toBeGreaterThan(1);
  });

  it('justo en el limite de la ventana todavia cuenta', () => {
    expect(nextStreak(NOW, 2, NOW + VAULT_STREAK_WINDOW_MS)).toBe(3);
    expect(nextStreak(NOW, 2, NOW + VAULT_STREAK_WINDOW_MS + 1)).toBe(2);
  });

  it('la racha tiene tope', () => {
    const unDia = 24 * 60 * 60 * 1000;
    expect(nextStreak(NOW, VAULT_MAX_STREAK, NOW + unDia)).toBe(VAULT_MAX_STREAK);
  });

  it('la primera vez de todas empieza en 1', () => {
    expect(nextStreak(0, 0, NOW)).toBe(1);
  });
});

describe('boveda diaria: los premios', () => {
  it('el multiplicador va de x1 el primer dia a x2 el septimo', () => {
    expect(streakMultiplier(1)).toBeCloseTo(1, 6);
    expect(streakMultiplier(VAULT_MAX_STREAK)).toBeCloseTo(2, 6);
    expect(streakMultiplier(4)).toBeGreaterThan(streakMultiplier(2));
  });

  it('siempre toca algo: no hay casilla vacia', () => {
    const rng = createRng(9);
    for (let i = 0; i < 5_000; i++) {
      const result = spinVault(1, rng);
      expect(result.amount).toBeGreaterThan(0);
      expect(VAULT_PRIZES).toContain(result.base);
    }
  });

  it('los premios gordos son raros y los pequenos comunes', () => {
    const rng = createRng(1234);
    const counts = new Array(VAULT_PRIZES.length).fill(0);
    const SPINS = 200_000;
    for (let i = 0; i < SPINS; i++) counts[spinVault(1, rng).index]++;

    // El mas pequeno sale mucho mas que el mas gordo.
    expect(counts[0]).toBeGreaterThan(counts[VAULT_PRIZES.length - 1]! * 5);
    // Y el gordo sale, aunque poco.
    expect(counts[VAULT_PRIZES.length - 1]).toBeGreaterThan(0);
  });

  it('el premio medio anunciado coincide con el que sale de verdad', () => {
    const rng = createRng(55);
    let total = 0;
    const SPINS = 100_000;
    for (let i = 0; i < SPINS; i++) total += spinVault(1, rng).amount;
    expect(Math.abs(total / SPINS - averagePrize(1))).toBeLessThan(averagePrize(1) * 0.05);
  });

  it('con racha alta se cobra el doble que el primer dia', () => {
    expect(averagePrize(VAULT_MAX_STREAK)).toBeCloseTo(averagePrize(1) * 2, -2);
  });
});
