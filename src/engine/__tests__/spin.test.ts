import { describe, expect, it } from 'vitest';
import { anticipationReel, boardFromStops, nextStickyWilds, spin, windowAt } from '../spin';
import { createRng } from '../rng';
import { MACHINES } from '@/data/machines';
import { PAYLINES } from '../paylines';
import { REELS, ROWS, STICKY_WILD_LIFE } from '../config';
import type { Board, MachineMath, SymbolId } from '../types';

const neon = MACHINES.neon.math;

describe('lectura de los rodillos', () => {
  it('la ventana lee 3 simbolos consecutivos de la tira', () => {
    const strip: SymbolId[] = ['CHERRY', 'LEMON', 'BAR', 'BELL', 'SEVEN'];
    expect(windowAt(strip, 1)).toEqual(['LEMON', 'BAR', 'BELL']);
  });

  it('la tira es circular: al final vuelve al principio', () => {
    const strip: SymbolId[] = ['CHERRY', 'LEMON', 'BAR'];
    expect(windowAt(strip, 2)).toEqual(['BAR', 'CHERRY', 'LEMON']);
  });

  it('el tablero tiene siempre 5 rodillos de 3 filas', () => {
    const board = boardFromStops(neon.strips, [0, 5, 10, 15, 20]);
    expect(board).toHaveLength(REELS);
    for (const reel of board) expect(reel).toHaveLength(ROWS);
  });
});

describe('una tirada', () => {
  it('con la misma semilla produce exactamente la misma tirada', () => {
    const a = spin(neon, { bet: 100 }, createRng(1234));
    const b = spin(neon, { bet: 100 }, createRng(1234));
    expect(a).toEqual(b);
  });

  it('con semillas distintas produce tiradas distintas', () => {
    const a = spin(neon, { bet: 100 }, createRng(1));
    const b = spin(neon, { bet: 100 }, createRng(2));
    expect(a.stops).not.toEqual(b.stops);
  });

  it('las paradas caen dentro de la longitud de cada tira', () => {
    const rng = createRng(99);
    for (let i = 0; i < 500; i++) {
      const result = spin(neon, { bet: 100 }, rng);
      result.stops.forEach((stop, reel) => {
        expect(stop).toBeGreaterThanOrEqual(0);
        expect(stop).toBeLessThan(neon.strips[reel]!.length);
      });
    }
  });

  it('el multiplicador multiplica el premio final', () => {
    const rng = createRng(7);
    const single = spin(neon, { bet: 100 }, createRng(7));
    const tripled = spin(neon, { bet: 100, multiplier: 3 }, createRng(7));
    // Mismo tablero (misma semilla), pero el premio va por 3.
    expect(tripled.evaluation.total).toBe(single.evaluation.total);
    expect(tripled.totalWin).toBe(single.evaluation.total * 3);
    expect(rng).toBeTypeOf('function');
  });

  it('nunca devuelve un premio negativo ni NaN', () => {
    const rng = createRng(555);
    for (let i = 0; i < 2000; i++) {
      const { totalWin } = spin(neon, { bet: 100 }, rng);
      expect(Number.isFinite(totalWin)).toBe(true);
      expect(totalWin).toBeGreaterThanOrEqual(0);
    }
  });

  it('activa las tiradas gratis exactamente con 3 scatters o mas', () => {
    const rng = createRng(31415);
    for (let i = 0; i < 5000; i++) {
      const r = spin(neon, { bet: 100 }, rng);
      expect(r.triggeredFreeSpins).toBe(r.scatterCount >= neon.scatterTrigger);
    }
  });

  it('cuenta los scatters antes de expandir los wilds, para no taparlos', () => {
    const rng = createRng(2024);
    for (let i = 0; i < 3000; i++) {
      const r = spin(neon, { bet: 100 }, rng);
      let visibleAfterExpansion = 0;
      for (let reel = 0; reel < REELS; reel++) {
        for (let row = 0; row < ROWS; row++) {
          if (r.finalBoard[reel]![row] === 'SCATTER') visibleAfterExpansion++;
        }
      }
      // Si un rodillo expandido tapo un scatter, el recuento oficial es mayor:
      // eso es exactamente lo que queremos (el jugador no pierde su bonus).
      expect(r.scatterCount).toBeGreaterThanOrEqual(visibleAfterExpansion);
    }
  });
});

describe('el wild expansivo', () => {
  /**
   * Maquina de prueba: el rodillo 1 tiene una tira de 3 posiciones con un solo
   * wild, asi que CUALQUIER parada deja exactamente un wild visible (y hay algo
   * que expandir). La expansion esta garantizada al 100%.
   */
  const wildReel: SymbolId[] = ['WILD', 'BELL', 'BELL'];
  const plainReel: SymbolId[] = ['BELL', 'CHERRY', 'BELL'];
  const alwaysExpands: MachineMath = {
    ...neon,
    expandingWildChance: 1,
    strips: [wildReel, plainReel, plainReel, plainReel, plainReel],
  };

  it('convierte todo su rodillo en wild', () => {
    const r = spin(alwaysExpands, { bet: 100 }, createRng(1));
    expect(r.expandedReels).toContain(0);
    expect(r.finalBoard[0]).toEqual(['WILD', 'WILD', 'WILD']);
  });

  it('no expande nada si el rodillo ya era todo wild (no tiene sentido)', () => {
    const allWild: MachineMath = {
      ...alwaysExpands,
      strips: [['WILD', 'WILD', 'WILD'], ...alwaysExpands.strips.slice(1)],
    };
    const r = spin(allWild, { bet: 100 }, createRng(1));
    expect(r.expandedReels).not.toContain(0);
  });

  it('no expande nunca si la probabilidad es 0', () => {
    const never: MachineMath = { ...alwaysExpands, expandingWildChance: 0 };
    const rng = createRng(4);
    for (let i = 0; i < 200; i++) {
      expect(spin(never, { bet: 100 }, rng).expandedReels).toHaveLength(0);
    }
  });

  it('deja el tablero original intacto para poder animar la expansion', () => {
    const r = spin(alwaysExpands, { bet: 100 }, createRng(1));
    expect(r.board[0]!.filter((s) => s === 'WILD').length).toBe(1);
    expect(r.finalBoard[0]!.every((s) => s === 'WILD')).toBe(true);
  });
});

describe('los wilds pegajosos', () => {
  const egypt = MACHINES.egypt.math;

  it('solo existen en tiradas gratis y en la maquina que los tiene', () => {
    expect(spin(egypt, { bet: 100, free: false }, createRng(3)).stickyWilds).toHaveLength(0);
    expect(spin(neon, { bet: 100, free: true }, createRng(3)).stickyWilds).toHaveLength(0);
  });

  it('un wild heredado ocupa su casilla en la tirada siguiente', () => {
    const r = spin(egypt, { bet: 100, free: true, sticky: [{ reel: 2, row: 1, life: 2 }] }, createRng(8));
    expect(r.finalBoard[2]![1]).toBe('WILD');
    expect(r.inheritedSticky).toHaveLength(1);
  });

  it('caducan: la vida baja en cada tirada y al llegar a 0 desaparecen', () => {
    const board: Board = [0, 1, 2, 3, 4].map(() => ['BELL', 'BELL', 'BELL'] as SymbolId[]);
    const sobrevive = nextStickyWilds(egypt, true, board, [{ reel: 0, row: 0, life: 2 }]);
    expect(sobrevive).toEqual([{ reel: 0, row: 0, life: 1 }]);

    const caduca = nextStickyWilds(egypt, true, board, [{ reel: 0, row: 0, life: 1 }]);
    expect(caduca).toHaveLength(0);
  });

  it('solo se pegan los wilds naturales, no los de un rodillo expandido', () => {
    // El tablero natural tiene UN wild; si se pegaran los expandidos serian 3.
    const board: Board = [
      ['WILD', 'BELL', 'BELL'],
      ['BELL', 'BELL', 'BELL'],
      ['BELL', 'BELL', 'BELL'],
      ['BELL', 'BELL', 'BELL'],
      ['BELL', 'BELL', 'BELL'],
    ];
    const sticky = nextStickyWilds(egypt, true, board, []);
    expect(sticky).toEqual([{ reel: 0, row: 0, life: STICKY_WILD_LIFE }]);
  });

  it('no se acumulan sin limite: el tablero nunca se llena de wilds', () => {
    // Este es el test que protege del bug que media un RTP del 13.000%.
    const rng = createRng(1010);
    let sticky = spin(egypt, { bet: 100, free: true }, rng).stickyWilds;
    for (let i = 0; i < 200; i++) {
      const r = spin(egypt, { bet: 100, free: true, sticky }, rng);
      sticky = r.stickyWilds;
      expect(sticky.length).toBeLessThanOrEqual(REELS * ROWS);
      const wilds = r.finalBoard.flat().filter((s) => s === 'WILD').length;
      expect(wilds).toBeLessThan(REELS * ROWS);
    }
  });
});

describe('la anticipacion de scatters', () => {
  const scatterAt = (reels: number[]): Board => {
    const b: Board = [0, 1, 2, 3, 4].map(() => ['BELL', 'BELL', 'BELL'] as SymbolId[]);
    for (const r of reels) b[r]![1] = 'SCATTER';
    return b;
  };

  it('con scatters en los rodillos 1 y 2, el rodillo 3 lleva anticipacion', () => {
    expect(anticipationReel(scatterAt([0, 1]), 'SCATTER', 3)).toBe(2);
  });

  it('con un solo scatter todavia no hay tension que estirar', () => {
    expect(anticipationReel(scatterAt([0]), 'SCATTER', 3)).toBeNull();
  });

  it('sin scatters no hay anticipacion', () => {
    expect(anticipationReel(scatterAt([]), 'SCATTER', 3)).toBeNull();
  });

  it('si los dos scatters llegan tarde, la anticipacion es del ultimo rodillo', () => {
    expect(anticipationReel(scatterAt([2, 3]), 'SCATTER', 3)).toBe(4);
  });

  it('no anticipa si ya no quedan rodillos por parar', () => {
    expect(anticipationReel(scatterAt([3, 4]), 'SCATTER', 3)).toBeNull();
  });
});

describe('las lineas de pago', () => {
  it('hay exactamente 20', () => {
    expect(PAYLINES).toHaveLength(20);
  });

  it('todas recorren los 5 rodillos con filas validas', () => {
    for (const line of PAYLINES) {
      expect(line).toHaveLength(REELS);
      for (const row of line) {
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(ROWS);
      }
    }
  });

  it('no hay dos lineas repetidas', () => {
    const seen = new Set(PAYLINES.map((l) => l.join('')));
    expect(seen.size).toBe(PAYLINES.length);
  });

  it('las tres primeras son las horizontales clasicas', () => {
    expect(PAYLINES[0]).toEqual([1, 1, 1, 1, 1]);
    expect(PAYLINES[1]).toEqual([0, 0, 0, 0, 0]);
    expect(PAYLINES[2]).toEqual([2, 2, 2, 2, 2]);
  });

  it('cada casilla del tablero esta cubierta por alguna linea', () => {
    const covered = new Set<string>();
    PAYLINES.forEach((line) => line.forEach((row, reel) => covered.add(`${reel}:${row}`)));
    expect(covered.size).toBe(REELS * ROWS);
  });
});
