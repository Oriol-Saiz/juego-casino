import { describe, expect, it } from 'vitest';
import { buildStrip, EGYPT_COUNTS, EGYPT_STRIPS, NEON_COUNTS, NEON_STRIPS } from '@/data/reelStrips';
import { createRng } from '../rng';
import type { SymbolId } from '../types';
import { REELS } from '../config';

describe('buildStrip', () => {
  it('coloca exactamente las cantidades pedidas', () => {
    const strip = buildStrip({ CHERRY: 3, BELL: 2, WILD: 1 });
    expect(strip).toHaveLength(6);
    expect(strip.filter((s) => s === 'CHERRY')).toHaveLength(3);
    expect(strip.filter((s) => s === 'BELL')).toHaveLength(2);
    expect(strip.filter((s) => s === 'WILD')).toHaveLength(1);
  });

  it('es determinista: la misma entrada da siempre la misma tira', () => {
    const a = buildStrip({ CHERRY: 5, BELL: 3, SEVEN: 2 });
    const b = buildStrip({ CHERRY: 5, BELL: 3, SEVEN: 2 });
    expect(a).toEqual(b);
  });

  it('reparte los simbolos en vez de apilarlos', () => {
    const strip = buildStrip({ CHERRY: 5, BELL: 5 });
    let maxRun = 1;
    let run = 1;
    for (let i = 1; i < strip.length; i++) {
      run = strip[i] === strip[i - 1] ? run + 1 : 1;
      maxRun = Math.max(maxRun, run);
    }
    expect(maxRun).toBeLessThanOrEqual(2);
  });

  it('con un solo simbolo devuelve la tira llena de el', () => {
    expect(buildStrip({ WILD: 3 })).toEqual(['WILD', 'WILD', 'WILD']);
  });

  it('ignora los simbolos con cantidad 0', () => {
    expect(buildStrip({ CHERRY: 2, BELL: 0 })).not.toContain('BELL');
  });
});

describe('las tiras de NEON FORTUNE', () => {
  it('hay una tira por rodillo', () => {
    expect(NEON_STRIPS).toHaveLength(REELS);
    expect(EGYPT_STRIPS).toHaveLength(REELS);
  });

  it('cada tira respeta las cantidades declaradas', () => {
    NEON_STRIPS.forEach((strip, reel) => {
      for (const [sym, n] of Object.entries(NEON_COUNTS[reel]!) as [SymbolId, number][]) {
        expect(strip.filter((s) => s === sym), `rodillo ${reel + 1}, ${sym}`).toHaveLength(n);
      }
    });
  });

  it('la maquina egipcia tambien', () => {
    EGYPT_STRIPS.forEach((strip, reel) => {
      for (const [sym, n] of Object.entries(EGYPT_COUNTS[reel]!) as [SymbolId, number][]) {
        expect(strip.filter((s) => s === sym), `rodillo ${reel + 1}, ${sym}`).toHaveLength(n);
      }
    });
  });

  it('los rodillos de la derecha son mas tacanos con los simbolos premium', () => {
    const diamonds = NEON_STRIPS.map((s) => s.filter((x) => x === 'DIAMOND').length);
    expect(diamonds[0]!).toBeGreaterThan(diamonds[4]!);
  });

  it('todos los rodillos pueden dar wild y scatter (si no, el bonus seria imposible)', () => {
    for (const strip of NEON_STRIPS) {
      expect(strip).toContain('WILD');
      expect(strip).toContain('SCATTER');
    }
  });

  it('ninguna tira tiene 3 simbolos iguales seguidos: al girar se ve variado', () => {
    for (const strip of [...NEON_STRIPS, ...EGYPT_STRIPS]) {
      for (let i = 2; i < strip.length; i++) {
        const tres = strip[i] === strip[i - 1] && strip[i - 1] === strip[i - 2];
        expect(tres, `posicion ${i}: ${strip[i]}`).toBe(false);
      }
    }
  });

  it('las tiras son lo bastante largas para que las probabilidades sean finas', () => {
    for (const strip of NEON_STRIPS) expect(strip.length).toBeGreaterThanOrEqual(40);
  });
});

describe('el generador aleatorio', () => {
  it('siempre devuelve valores en [0, 1)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 100_000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('reparte de forma uniforme: cada decima recibe alrededor del 10%', () => {
    const rng = createRng(7);
    const buckets = new Array(10).fill(0);
    const N = 200_000;
    for (let i = 0; i < N; i++) buckets[Math.floor(rng() * 10)]!++;
    for (const count of buckets) {
      expect(Math.abs(count / N - 0.1)).toBeLessThan(0.005);
    }
  });

  it('la misma semilla reproduce la misma secuencia', () => {
    const a = Array.from({ length: 50 }, createRng(2024));
    const rngA = createRng(2024);
    const rngB = createRng(2024);
    expect(Array.from({ length: 50 }, rngA)).toEqual(Array.from({ length: 50 }, rngB));
    expect(a).toHaveLength(50);
  });
});
