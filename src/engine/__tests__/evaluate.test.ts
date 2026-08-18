import { describe, expect, it } from 'vitest';
import type { Board, SymbolId } from '../types';
import { evaluate, payoutCredits } from '../evaluate';
import { PAYLINES } from '../paylines';
import { NEON_PAYTABLE, SCATTER_PAYS } from '@/data/paytable';
import { PAYLINE_COUNT } from '../config';

/**
 * Tests del evaluador. Se usa scalar = 1 para que los numeros esperados sean
 * exactamente los de la tabla de pagos y el test siga siendo legible aunque
 * alguien recalibre el RTP.
 */
const SCALAR = 1;
const BET = 100;
const PER_LINE = BET / PAYLINE_COUNT; // 5

const run = (board: Board) =>
  evaluate({
    board,
    totalBet: BET,
    paytable: NEON_PAYTABLE,
    scatterPays: SCATTER_PAYS,
    scalar: SCALAR,
  });

/** Construye un tablero rellenando todo con `fill` y aplicando parches. */
function board(fill: SymbolId, patches: Record<string, SymbolId> = {}): Board {
  const b: Board = [0, 1, 2, 3, 4].map(() => [fill, fill, fill]);
  for (const [pos, sym] of Object.entries(patches)) {
    const [r, c] = pos.split(':').map(Number);
    b[r!]![c!] = sym;
  }
  return b;
}

/** Coloca simbolos a lo largo de una linea de pago concreta. */
function onLine(lineIndex: number, symbols: SymbolId[], filler: SymbolId = 'LEMON'): Board {
  const line = PAYLINES[lineIndex]!;
  const b = board(filler);
  // El relleno debe romper cualquier combinacion: se alterna para que no haya
  // 3 iguales seguidos por accidente en otras lineas.
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) {
      b[r]![c] = (r + c) % 2 === 0 ? 'LEMON' : 'BAR';
    }
  }
  symbols.forEach((sym, reel) => {
    b[reel]![line[reel]!] = sym;
  });
  return b;
}

describe('payoutCredits', () => {
  it('multiplica fichas base por la apuesta por linea y por el factor de RTP', () => {
    expect(payoutCredits(10, 5, 1)).toBe(50);
    expect(payoutCredits(10, 5, 0.94)).toBe(47);
  });

  it('redondea al credito mas cercano: no existen medios creditos', () => {
    expect(payoutCredits(1, 1, 0.94)).toBe(1);
    expect(payoutCredits(3, 1, 0.4)).toBe(1);
    expect(Number.isInteger(payoutCredits(7, 3, 0.9367))).toBe(true);
  });
});

describe('combinaciones basicas', () => {
  it('tres campanas en la linea central pagan lo que dice la tabla', () => {
    const result = run(onLine(0, ['BELL', 'BELL', 'BELL']));
    const win = result.lineWins.find((w) => w.symbol === 'BELL');
    expect(win).toBeDefined();
    expect(win!.count).toBe(3);
    expect(win!.win).toBe(NEON_PAYTABLE.BELL![3]! * PER_LINE);
  });

  it('cinco diamantes pagan el premio maximo de su fila', () => {
    const result = run(onLine(0, ['DIAMOND', 'DIAMOND', 'DIAMOND', 'DIAMOND', 'DIAMOND']));
    const win = result.lineWins.find((w) => w.symbol === 'DIAMOND');
    expect(win!.count).toBe(5);
    expect(win!.win).toBe(NEON_PAYTABLE.DIAMOND![5]! * PER_LINE);
  });

  it('dos simbolos no pagan si la tabla no tiene premio de 2', () => {
    const result = run(onLine(0, ['BELL', 'BELL', 'CHERRY']));
    expect(result.lineWins.some((w) => w.symbol === 'BELL')).toBe(false);
  });

  it('la cereza si paga con solo dos, porque su tabla lo contempla', () => {
    const result = run(onLine(0, ['CHERRY', 'CHERRY', 'SEVEN']));
    const win = result.lineWins.find((w) => w.symbol === 'CHERRY');
    expect(win!.count).toBe(2);
    expect(win!.win).toBe(NEON_PAYTABLE.CHERRY![2]! * PER_LINE);
  });

  it('las combinaciones cuentan de izquierda a derecha: empezar en el rodillo 2 no paga', () => {
    const result = run(onLine(0, ['SEVEN', 'BELL', 'BELL', 'BELL', 'SEVEN']));
    expect(result.lineWins.some((w) => w.symbol === 'BELL')).toBe(false);
  });

  it('una racha mas larga rompe la combinacion corta: 4 iguales pagan como 4, no como 3', () => {
    const result = run(onLine(0, ['SEVEN', 'SEVEN', 'SEVEN', 'SEVEN', 'CHERRY']));
    const win = result.lineWins.find((w) => w.symbol === 'SEVEN')!;
    expect(win.count).toBe(4);
    expect(win.win).toBe(NEON_PAYTABLE.SEVEN![4]! * PER_LINE);
  });
});

describe('el WILD como comodin', () => {
  it('sustituye a un simbolo normal para completar un trio', () => {
    const result = run(onLine(0, ['BELL', 'WILD', 'BELL']));
    const win = result.lineWins.find((w) => w.symbol === 'BELL')!;
    expect(win.count).toBe(3);
    expect(win.withWild).toBe(true);
  });

  it('paga como simbolo propio cuando hay tres wilds', () => {
    const result = run(onLine(0, ['WILD', 'WILD', 'WILD', 'CHERRY']));
    const win = result.lineWins.find((w) => w.symbol === 'WILD')!;
    expect(win.count).toBe(3);
    expect(win.win).toBe(NEON_PAYTABLE.WILD![3]! * PER_LINE);
  });

  it('con wilds al principio elige la opcion mas favorable para el jugador', () => {
    // WILD WILD DIAMOND DIAMOND DIAMOND
    //   como wild -> 2 wilds, no paga
    //   como diamante -> 5 diamantes = 400 fichas. Debe elegir esta.
    const result = run(onLine(0, ['WILD', 'WILD', 'DIAMOND', 'DIAMOND', 'DIAMOND']));
    const win = result.lineWins.find((w) => w.positions.length === 5)!;
    expect(win.symbol).toBe('DIAMOND');
    expect(win.win).toBe(NEON_PAYTABLE.DIAMOND![5]! * PER_LINE);
  });

  it('elige el wild cuando pagar como wild da mas: 3 wilds valen mas que 3 cerezas', () => {
    const result = run(onLine(0, ['WILD', 'WILD', 'WILD', 'CHERRY', 'CHERRY']));
    const best = result.lineWins.reduce((a, b) => (b.win > a.win ? b : a));
    expect(best.symbol).toBe('WILD');
  });

  it('NO sustituye al scatter', () => {
    const b = board('BAR');
    b[0]![1] = 'WILD';
    b[1]![1] = 'WILD';
    b[2]![1] = 'SCATTER';
    const result = run(b);
    expect(result.scatter).toBeNull();
  });
});

describe('el SCATTER', () => {
  it('paga en cualquier posicion, sin necesidad de estar en linea', () => {
    const b = board('BAR', { '0:0': 'SCATTER', '2:2': 'SCATTER', '4:1': 'SCATTER' });
    const result = run(b);
    expect(result.scatter).not.toBeNull();
    expect(result.scatter!.count).toBe(3);
    // El scatter multiplica la apuesta TOTAL, no la apuesta por linea.
    expect(result.scatter!.win).toBe(SCATTER_PAYS[3]! * BET);
  });

  it('con dos scatters paga poco pero paga: el "casi" tambien cuenta', () => {
    const b = board('BAR', { '0:0': 'SCATTER', '3:2': 'SCATTER' });
    const result = run(b);
    expect(result.scatter).not.toBeNull();
    expect(result.scatter!.count).toBe(2);
    expect(result.scatter!.win).toBe(Math.round(SCATTER_PAYS[2]! * BET));
    // Y sigue sin activar las tiradas gratis, que necesitan tres.
    expect(result.scatter!.win).toBeLessThan(BET);
  });

  it('con un solo scatter no hay nada', () => {
    const b = board('BAR', { '0:0': 'SCATTER' });
    expect(run(b).scatter).toBeNull();
  });

  it('cinco scatters pagan el premio gordo del scatter', () => {
    const b = board('BAR', {
      '0:0': 'SCATTER',
      '1:1': 'SCATTER',
      '2:2': 'SCATTER',
      '3:0': 'SCATTER',
      '4:1': 'SCATTER',
    });
    expect(run(b).scatter!.win).toBe(SCATTER_PAYS[5]! * BET);
  });

  it('no forma combinaciones de linea aunque salgan tres seguidos', () => {
    const result = run(onLine(0, ['SCATTER', 'SCATTER', 'SCATTER']));
    expect(result.lineWins.some((w) => w.symbol === 'SCATTER')).toBe(false);
  });
});

describe('el tablero completo', () => {
  it('un tablero lleno de wilds paga las 20 lineas', () => {
    const result = run(board('WILD'));
    expect(result.lineWins).toHaveLength(PAYLINE_COUNT);
    expect(result.total).toBe(PAYLINE_COUNT * NEON_PAYTABLE.WILD![5]! * PER_LINE);
  });

  it('un tablero sin ninguna combinacion no paga nada', () => {
    // Patron a rayas: nunca hay 2 iguales seguidos en ninguna linea de pago.
    const b: Board = [
      ['BELL', 'SEVEN', 'BELL'],
      ['DIAMOND', 'BAR', 'DIAMOND'],
      ['BELL', 'SEVEN', 'BELL'],
      ['DIAMOND', 'BAR', 'DIAMOND'],
      ['BELL', 'SEVEN', 'BELL'],
    ];
    const result = run(b);
    expect(result.lineWins).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('el total es la suma exacta de las lineas mas el scatter', () => {
    const b = board('BAR', {
      '0:1': 'BELL',
      '1:1': 'BELL',
      '2:1': 'BELL',
      '0:0': 'SCATTER',
      '2:0': 'SCATTER',
      '4:0': 'SCATTER',
    });
    const result = run(b);
    const sumLines = result.lineWins.reduce((s, w) => s + w.win, 0);
    expect(result.total).toBe(sumLines + result.scatter!.win);
  });

  it('las lineas ganadoras salen ordenadas de mayor a menor premio', () => {
    const result = run(board('WILD', { '4:0': 'CHERRY', '4:2': 'CHERRY' }));
    const wins = result.lineWins.map((w) => w.win);
    expect(wins).toEqual([...wins].sort((a, b) => b - a));
  });

  it('es una funcion pura: el mismo tablero da el mismo resultado', () => {
    const b = onLine(3, ['SEVEN', 'SEVEN', 'WILD', 'SEVEN']);
    expect(run(b)).toEqual(run(b));
  });

  it('no modifica el tablero que recibe', () => {
    const b = onLine(0, ['BELL', 'BELL', 'BELL']);
    const copy = JSON.parse(JSON.stringify(b));
    run(b);
    expect(b).toEqual(copy);
  });
});
