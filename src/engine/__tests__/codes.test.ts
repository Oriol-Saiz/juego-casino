import { describe, expect, it } from 'vitest';
import { SECRET_CODES, normalizeCode, redeemCode } from '@/data/codes';

describe('codigos secretos', () => {
  it('normaliza mayusculas, espacios, guiones y acentos', () => {
    expect(normalizeCode(' neon-1000 ')).toBe('NEON1000');
    expect(normalizeCode('tésteR')).toBe('TESTER');
  });

  it('un codigo valido da lo que promete', () => {
    const result = redeemCode('neon1000', []);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.credits).toBe(1_000);
  });

  it('un codigo inventado no da nada', () => {
    expect(redeemCode('ABRETESESAMO', [])).toEqual({ ok: false, reason: 'unknown' });
    expect(redeemCode('   ', [])).toEqual({ ok: false, reason: 'empty' });
  });

  it('los codigos de un solo uso no se pueden repetir', () => {
    expect(redeemCode('NEON1000', ['NEON1000'])).toEqual({ ok: false, reason: 'used' });
  });

  it('el codigo repetible se puede canjear siempre', () => {
    const result = redeemCode('TESTER', ['TESTER', 'TESTER']);
    expect(result.ok).toBe(true);
  });

  it('la llave maestra abre todo lo que se puede comprar', () => {
    const result = redeemCode('LLAVEMAESTRA', []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.unlocks).toContain('egypt');
      expect(result.unlocks).toContain('russian');
      expect(result.unlocks).toContain('theme:gold');
    }
  });

  it('no hay codigos repetidos y todos estan ya normalizados', () => {
    const codes = SECRET_CODES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(normalizeCode(code)).toBe(code);
  });

  it('todos los codigos dan algo: fichas o desbloqueos', () => {
    for (const code of SECRET_CODES) {
      expect((code.credits ?? 0) > 0 || (code.unlocks ?? []).length > 0).toBe(true);
    }
  });
});
