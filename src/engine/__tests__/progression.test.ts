import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ACHIEVEMENT_IDS } from '@/data/achievements';
import {
  MISSIONS_PER_DAY,
  MISSION_POOL,
  missionById,
  missionsForDay,
  msUntilTomorrow,
  todayKey,
} from '@/data/missions';
import { rewardsForLevel, THEMES, themeById, creditRewardForLevel } from '@/data/themes';
import { xpForLevel } from '../config';
import { LOCALES } from '@/i18n';

describe('los 25 logros', () => {
  it('hay exactamente 25', () => {
    expect(ACHIEVEMENTS).toHaveLength(25);
  });

  it('ningun id esta repetido', () => {
    expect(new Set(ACHIEVEMENT_IDS).size).toBe(ACHIEVEMENTS.length);
  });

  it('todos tienen nombre y descripcion en los dos idiomas', () => {
    for (const a of ACHIEVEMENTS) {
      for (const locale of LOCALES) {
        expect(a.name[locale]?.trim(), `${a.id} nombre ${locale}`).toBeTruthy();
        expect(a.desc[locale]?.trim(), `${a.id} descripcion ${locale}`).toBeTruthy();
      }
    }
  });

  it('ninguno se desbloquea con una partida recien empezada', () => {
    const freshStats = {
      spins: 0,
      wagered: 0,
      won: 0,
      biggestWin: 0,
      biggestWinX: 0,
      winStreak: 0,
      bestWinStreak: 0,
      freeSpinRounds: 0,
      bonusRounds: 0,
      jackpots: 0,
      rouletteSpins: 0,
      blackjackHands: 0,
    };
    const context = {
      stats: freshStats,
      level: 1,
      credits: 10_000,
      event: { kind: 'refill' } as const,
    };
    for (const a of ACHIEVEMENTS) {
      expect(a.check(context), `${a.id} no deberia estar desbloqueado al empezar`).toBe(false);
    }
  });

  it('los umbrales van de menos a mas dentro de cada familia', () => {
    const stats = (spins: number) => ({
      spins,
      wagered: 0,
      won: 0,
      biggestWin: 0,
      biggestWinX: 0,
      winStreak: 0,
      bestWinStreak: 0,
      freeSpinRounds: 0,
      bonusRounds: 0,
      jackpots: 0,
      rouletteSpins: 0,
      blackjackHands: 0,
    });
    const ctx = (spins: number) => ({
      stats: stats(spins),
      level: 1,
      credits: 0,
      event: { kind: 'refill' } as const,
    });

    const spins100 = ACHIEVEMENTS.find((a) => a.id === 'spins-100')!;
    const spins1000 = ACHIEVEMENTS.find((a) => a.id === 'spins-1000')!;
    expect(spins100.check(ctx(100))).toBe(true);
    expect(spins1000.check(ctx(100))).toBe(false);
    expect(spins1000.check(ctx(1000))).toBe(true);
  });
});

describe('las misiones diarias', () => {
  it('reparte 3 misiones cada dia', () => {
    expect(missionsForDay('2026-08-17')).toHaveLength(MISSIONS_PER_DAY);
  });

  it('el mismo dia siempre da las mismas misiones', () => {
    const a = missionsForDay('2026-08-17').map((m) => m.id);
    const b = missionsForDay('2026-08-17').map((m) => m.id);
    expect(a).toEqual(b);
  });

  it('no repite mision dentro del mismo dia', () => {
    for (const day of ['2026-01-01', '2026-06-15', '2026-12-31', '2027-03-08']) {
      const ids = missionsForDay(day).map((m) => m.id);
      expect(new Set(ids).size, `dia ${day}`).toBe(ids.length);
    }
  });

  it('a lo largo de un ano salen misiones variadas, no siempre las mismas', () => {
    const seen = new Set<string>();
    const start = new Date(2026, 0, 1);
    for (let i = 0; i < 365; i++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      for (const m of missionsForDay(todayKey(day))) seen.add(m.id);
    }
    // Con 12 misiones en el bote, en un ano deberian salir practicamente todas.
    expect(seen.size).toBeGreaterThanOrEqual(MISSION_POOL.length - 1);
  });

  it('todas las misiones del bote tienen objetivo y recompensa positivos', () => {
    for (const m of MISSION_POOL) {
      expect(m.target, m.id).toBeGreaterThan(0);
      expect(m.reward, m.id).toBeGreaterThan(0);
      for (const locale of LOCALES) {
        expect(m.name[locale]?.trim(), `${m.id} ${locale}`).toBeTruthy();
        expect(m.desc[locale]?.trim(), `${m.id} ${locale}`).toBeTruthy();
      }
    }
  });

  it('se pueden buscar por id', () => {
    expect(missionById('spin-50')?.target).toBe(50);
    expect(missionById('no-existe')).toBeUndefined();
  });

  it('la cuenta atras hasta manana esta dentro de las 24 horas', () => {
    const ms = msUntilTomorrow();
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(24 * 3600 * 1000);
  });

  it('la mision de racha lee la racha actual en vez de acumular', () => {
    const streak = missionById('streak-5')!;
    expect(streak.currentValue).toBeDefined();
    const stats = { winStreak: 3 } as Parameters<NonNullable<typeof streak.currentValue>>[0];
    expect(streak.currentValue!(stats)).toBe(3);
  });
});

describe('la progresion de nivel', () => {
  it('cada nivel cuesta mas XP que el anterior', () => {
    for (let level = 1; level < 40; level++) {
      expect(xpForLevel(level + 1), `nivel ${level}`).toBeGreaterThan(xpForLevel(level));
    }
  });

  it('los temas se desbloquean en niveles distintos y crecientes', () => {
    const levels = THEMES.map((t) => t.unlockLevel);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(THEMES[0]!.unlockLevel).toBe(1);
  });

  it('un tema desconocido cae en el tema por defecto', () => {
    expect(themeById('no-existe').id).toBe('neon');
  });

  it('cada 5 niveles hay creditos de regalo', () => {
    expect(creditRewardForLevel(5)).toBeGreaterThan(0);
    expect(creditRewardForLevel(10)).toBeGreaterThan(creditRewardForLevel(5));
    expect(creditRewardForLevel(7)).toBe(0);
  });

  it('los niveles clave desbloquean lo que promete el juego', () => {
    expect(rewardsForLevel(3).some((r) => r.kind === 'table')).toBe(true);
    expect(rewardsForLevel(5).some((r) => r.kind === 'table')).toBe(true);
    expect(rewardsForLevel(10).some((r) => r.kind === 'machine')).toBe(true);
  });
});
