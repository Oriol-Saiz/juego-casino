import type { Paytable, SymbolId } from '@/engine/types';

/**
 * TABLA DE PAGOS - en "fichas base" por LINEA apostada.
 *
 * Si la apuesta total es 100 creditos repartidos en 20 lineas, la apuesta por
 * linea es 5. Un trio de campanas (10 fichas base) paga 10 x 5 = 50, y despues
 * se aplica el factor de calibracion de la maquina para clavar el RTP objetivo.
 * Ese factor esta muy cerca de 1, asi que los numeros de esta tabla son
 * practicamente los creditos que se pagan de verdad.
 *
 * El escalonado esta pensado para que la maquina tenga volatilidad media: muchos
 * premios pequenos de cereza y limon que mantienen la sesion viva, y una cola
 * larga de diamantes y wilds donde estan los EPIC WIN.
 */
export const NEON_PAYTABLE: Paytable = {
  CHERRY: { 2: 1, 3: 2, 4: 6, 5: 16 },
  LEMON: { 3: 3, 4: 8, 5: 20 },
  BAR: { 3: 4, 4: 12, 5: 32 },
  HORSESHOE: { 3: 6, 4: 16, 5: 48 },
  BELL: { 3: 10, 4: 28, 5: 80 },
  SEVEN: { 3: 16, 4: 48, 5: 160 },
  DIAMOND: { 3: 32, 4: 96, 5: 400 },
  WILD: { 3: 48, 4: 200, 5: 800 },
};

/**
 * El SCATTER paga sobre la APUESTA TOTAL, no por linea, y paga en cualquier
 * posicion del tablero (no hace falta que esten en una linea).
 */
export const SCATTER_PAYS: Partial<Record<2 | 3 | 4 | 5, number>> = {
  3: 2,
  4: 8,
  5: 40,
};

/** Tabla de la maquina egipcia: mas volatil, premios altos mas gordos. */
export const EGYPT_PAYTABLE: Paytable = {
  BELL: { 3: 3, 4: 8, 5: 20 },
  SEVEN: { 3: 4, 4: 12, 5: 30 },
  DIAMOND: { 3: 6, 4: 18, 5: 50 },
  ANKH: { 3: 10, 4: 28, 5: 80 },
  SCARAB: { 3: 16, 4: 50, 5: 150 },
  EYE: { 3: 28, 4: 90, 5: 300 },
  PHARAOH: { 3: 60, 4: 200, 5: 800 },
  WILD: { 3: 70, 4: 240, 5: 900 },
};

export const EGYPT_SCATTER_PAYS: Partial<Record<2 | 3 | 4 | 5, number>> = {
  3: 2,
  4: 10,
  5: 60,
};

/** Devuelve la tabla de scatter que toca segun la maquina. */
export function scatterPaysFor(machineId: string): Partial<Record<2 | 3 | 4 | 5, number>> {
  return machineId === 'egypt' ? EGYPT_SCATTER_PAYS : SCATTER_PAYS;
}

/** Simbolos que aparecen en cada maquina, en orden de valor. */
export const SYMBOLS_OF_MACHINE: Record<string, SymbolId[]> = {
  neon: ['CHERRY', 'LEMON', 'BAR', 'HORSESHOE', 'BELL', 'SEVEN', 'DIAMOND', 'WILD', 'SCATTER'],
  egypt: ['BELL', 'SEVEN', 'DIAMOND', 'ANKH', 'SCARAB', 'EYE', 'PHARAOH', 'WILD', 'BOOK'],
};
