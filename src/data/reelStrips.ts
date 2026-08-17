import type { SymbolId } from '@/engine/types';

/**
 * TIRAS DE RODILLO
 *
 * Una tragaperras de verdad no elige 15 simbolos al azar: cada rodillo es una
 * tira fisica con una cantidad concreta de cada simbolo, y la maquina elige una
 * posicion de parada. Eso es lo que hace que el rodillo 5 sea mas tacano que el
 * primero, y lo que permite calcular las probabilidades de forma exacta.
 *
 * Aqui se declaran las CANTIDADES por rodillo y `buildStrip` las reparte por la
 * tira evitando que el mismo simbolo caiga pegado a si mismo, para que al girar
 * se vea variado.
 */

export type SymbolCounts = Partial<Record<SymbolId, number>>;

/**
 * Reparte los simbolos a lo largo de la tira. En cada hueco coloca el simbolo al
 * que le queden mas apariciones pendientes, evitando repetir el anterior. Es
 * determinista: la misma entrada produce siempre la misma tira.
 */
export function buildStrip(counts: SymbolCounts): SymbolId[] {
  const remaining = new Map<SymbolId, number>();
  for (const [sym, n] of Object.entries(counts) as [SymbolId, number][]) {
    if (n > 0) remaining.set(sym, n);
  }

  const total = [...remaining.values()].reduce((a, b) => a + b, 0);
  const strip: SymbolId[] = [];
  let previous: SymbolId | null = null;

  for (let i = 0; i < total; i++) {
    let best: SymbolId | null = null;
    let bestCount = -1;

    for (const [sym, n] of remaining) {
      if (sym === previous && remaining.size > 1) continue;
      if (n > bestCount) {
        best = sym;
        bestCount = n;
      }
    }
    // Si el unico simbolo disponible era el anterior, no queda mas remedio.
    if (best === null) {
      best = [...remaining.keys()][0]!;
      bestCount = remaining.get(best)!;
    }

    strip.push(best);
    if (bestCount <= 1) remaining.delete(best);
    else remaining.set(best, bestCount - 1);
    previous = best;
  }

  return strip;
}

/**
 * NEON FORTUNE - maquina principal.
 * Los rodillos de la derecha llevan menos simbolos premium y menos wilds: es lo
 * que crea la sensacion de "casi lo tenia" cuando fallan los ultimos rodillos.
 */
const NEON_COUNTS: SymbolCounts[] = [
  // Rodillo 1
  { CHERRY: 9, LEMON: 8, BAR: 7, HORSESHOE: 6, BELL: 6, SEVEN: 5, DIAMOND: 4, WILD: 1, SCATTER: 2 },
  // Rodillo 2
  { CHERRY: 9, LEMON: 8, BAR: 7, HORSESHOE: 6, BELL: 6, SEVEN: 5, DIAMOND: 3, WILD: 2, SCATTER: 2 },
  // Rodillo 3
  { CHERRY: 9, LEMON: 8, BAR: 8, HORSESHOE: 6, BELL: 6, SEVEN: 5, DIAMOND: 3, WILD: 2, SCATTER: 2 },
  // Rodillo 4
  { CHERRY: 10, LEMON: 9, BAR: 8, HORSESHOE: 7, BELL: 6, SEVEN: 4, DIAMOND: 3, WILD: 1, SCATTER: 2 },
  // Rodillo 5
  { CHERRY: 11, LEMON: 9, BAR: 9, HORSESHOE: 7, BELL: 6, SEVEN: 4, DIAMOND: 2, WILD: 1, SCATTER: 1 },
];

/** Maquina egipcia: tiras mas cortas y mas wilds, mucho mas volatil. */
const EGYPT_COUNTS: SymbolCounts[] = [
  { BELL: 10, SEVEN: 9, DIAMOND: 8, ANKH: 6, SCARAB: 5, EYE: 4, PHARAOH: 3, WILD: 1, BOOK: 2 },
  { BELL: 10, SEVEN: 9, DIAMOND: 8, ANKH: 6, SCARAB: 5, EYE: 4, PHARAOH: 2, WILD: 2, BOOK: 2 },
  { BELL: 10, SEVEN: 9, DIAMOND: 8, ANKH: 6, SCARAB: 5, EYE: 3, PHARAOH: 2, WILD: 2, BOOK: 1 },
  { BELL: 11, SEVEN: 10, DIAMOND: 8, ANKH: 6, SCARAB: 4, EYE: 3, PHARAOH: 2, WILD: 1, BOOK: 2 },
  { BELL: 11, SEVEN: 10, DIAMOND: 9, ANKH: 6, SCARAB: 4, EYE: 3, PHARAOH: 1, WILD: 1, BOOK: 1 },
];

export const NEON_STRIPS: SymbolId[][] = NEON_COUNTS.map(buildStrip);
export const EGYPT_STRIPS: SymbolId[][] = EGYPT_COUNTS.map(buildStrip);

export { NEON_COUNTS, EGYPT_COUNTS };
