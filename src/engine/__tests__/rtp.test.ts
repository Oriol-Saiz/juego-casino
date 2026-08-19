import { describe, expect, it } from 'vitest';
import { simulate, formatStats } from '../rtpSim';
import { MACHINES, MACHINE_LIST } from '@/data/machines';
import { BET_LEVELS, MEASURED, RTP_TARGET, RTP_TOLERANCE, scalarFor } from '../config';

/**
 * ---------------------------------------------------------------------------
 *  TEST DE RTP - la prueba de honestidad del juego
 * ---------------------------------------------------------------------------
 *  Simula millones de tiradas con el motor real y comprueba que el retorno
 *  medido coincide con el RTP que el juego ensena en pantalla. Si alguien toca
 *  la tabla de pagos o las tiras de rodillos y desequilibra la maquina, este
 *  test falla y dice el numero exacto que hay que poner en `measuredRtp`.
 *
 *  Mas tiradas para medir con mas precision:  SIM_SPINS=5000000 npm run rtp
 * ---------------------------------------------------------------------------
 */

/**
 * Por defecto se simula lo justo para que el test sea fiable sin bloquear el
 * proceso tanto tiempo que vitest pierda el latido con su worker. Para medir
 * `measuredRtp` de verdad se sube a mano: SIM_SPINS=3000000 npm run rtp
 */
const SPINS = Number(process.env.SIM_SPINS ?? 700_000);

describe('RTP', () => {
  for (const machine of MACHINE_LIST) {
    it(`${machine.id}: el retorno medido coincide con RTP_TARGET (${(RTP_TARGET * 100).toFixed(1)}%)`, () => {
      const stats = simulate(machine.math, { spins: SPINS, bet: 100, seed: 20240817 });
      const scalar = scalarFor(machine.math.measuredRtp);

      console.log(`\n--- ${machine.id.toUpperCase()} ---\n` + formatStats(stats));
      console.log(
        `RTP sin escalar ...... ${(stats.rtp / scalar).toFixed(4)}  <- valor para measuredRtp\n`,
      );

      expect(Math.abs(stats.rtp - RTP_TARGET)).toBeLessThan(RTP_TOLERANCE);
    });

    it(`${machine.id}: measuredRtp esta actualizado respecto a su tabla de pagos`, () => {
      const stats = simulate(machine.math, { spins: 400_000, bet: 100, seed: 777 });
      const unscaled = stats.rtp / scalarFor(machine.math.measuredRtp);
      expect(
        Math.abs(unscaled - machine.math.measuredRtp),
        `measuredRtp deberia ser ~${unscaled.toFixed(4)}`,
      ).toBeLessThan(0.05);
    });
  }

  it('el RTP se mantiene en todos los niveles de apuesta (el redondeo no lo rompe)', () => {
    for (const bet of BET_LEVELS) {
      const stats = simulate(MACHINES.neon.math, { spins: 120_000, bet, seed: 4242 });
      expect(
        Math.abs(stats.rtp - RTP_TARGET),
        `apuesta ${bet}: RTP medido ${(stats.rtp * 100).toFixed(2)}%`,
      ).toBeLessThan(0.04);
    }
  });

  it('las tiradas gratis se activan con una frecuencia razonable', () => {
    const stats = simulate(MACHINES.neon.math, { spins: 300_000, bet: 100, seed: 99 });
    expect(stats.freeSpinsEvery).toBeGreaterThan(30);
    expect(stats.freeSpinsEvery).toBeLessThan(400);
  });

  it('paga algo con suficiente frecuencia para que la sesion no se sienta muerta', () => {
    const stats = simulate(MACHINES.neon.math, { spins: 200_000, bet: 100, seed: 12345 });
    expect(stats.hitFrequency).toBeGreaterThan(0.15);
    expect(stats.hitFrequency).toBeLessThan(0.6);
  });

  it('las tiradas gratis aportan una parte importante pero no toda la diversion', () => {
    const stats = simulate(MACHINES.neon.math, { spins: 400_000, bet: 100, seed: 555 });
    const shareOfFreeSpins = stats.freeRtp / stats.rtp;
    // Ni un juego base vacio (todo el retorno en el bonus) ni un bonus decorativo.
    expect(shareOfFreeSpins).toBeGreaterThan(0.15);
    expect(shareOfFreeSpins).toBeLessThan(0.5);
  });

  it('los wilds pegajosos caducan: la maquina egipcia no se descontrola', () => {
    // Sin caducidad este test media un RTP del 13.000%.
    const stats = simulate(MACHINES.egypt.math, { spins: 200_000, bet: 100, seed: 2468 });
    expect(stats.maxWinX).toBeLessThan(20_000);
    expect(stats.freeRtp / stats.rtp).toBeLessThan(0.75);
  });
});

/**
 * Las cifras que el juego ensena en la pantalla de estadisticas tienen que ser
 * las de verdad. Si alguien cambia el equilibrio y se olvida de actualizarlas,
 * este test lo canta.
 */
describe('las cifras que se ensenan estan medidas', () => {
  it('la frecuencia de premio y la de tiradas gratis coinciden con lo anunciado', () => {
    const stats = simulate(MACHINES.neon.math, { spins: 500_000, bet: 100, seed: 31415 });
    expect(Math.abs(stats.hitFrequency - MEASURED.hitFrequency)).toBeLessThan(0.03);
    expect(Math.abs(stats.freeSpinsEvery - MEASURED.freeSpinsEvery)).toBeLessThan(8);
    const bonusEvery = stats.bonusTriggers > 0 ? 500_000 / stats.bonusTriggers : Infinity;
    expect(Math.abs(bonusEvery - MEASURED.bonusEvery)).toBeLessThan(60);
  });
});
