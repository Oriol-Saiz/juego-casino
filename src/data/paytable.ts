import type { Paytable, SymbolId } from '@/engine/types';

/**
 * TABLA DE PAGOS - en "fichas base" por LINEA apostada.
 *
 * Si la apuesta total es 100 creditos repartidos en 20 lineas, la apuesta por
 * linea es 5. Un trio de campanas (18 fichas base) paga 18 x 5 = 90 fichas
 * base, y despues se aplica el factor de calibracion de la maquina para clavar
 * el RTP objetivo. Las fichas base son una unidad interna: lo que importa es la
 * PROPORCION entre unas y otras, porque el factor de calibracion ajusta el
 * total. La pantalla de pagos no ensena estos numeros, ensena los creditos ya
 * calculados para la apuesta elegida, que es lo que se cobra de verdad.
 *
 * El escalonado busca que ganar se note: los trios de simbolos bajos pagan
 * cerca de la apuesta en vez de calderilla, y la cola de premios enormes se ha
 * recortado para repartir ese dinero en premios medianos mucho mas frecuentes.
 */
export const NEON_PAYTABLE: Paytable = {
  CHERRY: { 2: 1, 3: 8, 4: 16, 5: 34 },
  LEMON: { 3: 10, 4: 20, 5: 42 },
  BAR: { 3: 12, 4: 26, 5: 55 },
  HORSESHOE: { 3: 14, 4: 34, 5: 75 },
  BELL: { 3: 18, 4: 45, 5: 115 },
  SEVEN: { 3: 24, 4: 62, 5: 150 },
  DIAMOND: { 3: 38, 4: 95, 5: 230 },
  WILD: { 3: 55, 4: 150, 5: 380 },
};

/**
 * El SCATTER paga sobre la APUESTA TOTAL, no por linea, y paga en cualquier
 * posicion del tablero (no hace falta que esten en una linea).
 */
export const SCATTER_PAYS: Partial<Record<2 | 3 | 4 | 5, number>> = {
  2: 0.5,
  3: 3,
  4: 8,
  5: 40,
};

/** Tabla de la maquina egipcia: mas volatil, premios altos mas gordos. */
export const EGYPT_PAYTABLE: Paytable = {
  BELL: { 2: 2, 3: 10, 4: 20, 5: 42 },
  SEVEN: { 3: 13, 4: 26, 5: 55 },
  DIAMOND: { 3: 16, 4: 34, 5: 75 },
  ANKH: { 3: 20, 4: 46, 5: 110 },
  SCARAB: { 3: 26, 4: 65, 5: 165 },
  EYE: { 3: 34, 4: 90, 5: 230 },
  PHARAOH: { 3: 65, 4: 180, 5: 480 },
  WILD: { 3: 75, 4: 210, 5: 560 },
};

export const EGYPT_SCATTER_PAYS: Partial<Record<2 | 3 | 4 | 5, number>> = {
  2: 0.5,
  3: 3,
  4: 9,
  5: 45,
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
