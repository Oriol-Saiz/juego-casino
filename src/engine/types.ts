/**
 * Tipos compartidos del motor.
 *
 * Convencion de coordenadas usada en TODO el proyecto:
 *   board[reel][row]  ->  reel 0..4 (izquierda a derecha), row 0..2 (arriba a abajo)
 */

export type SymbolId =
  | 'CHERRY'
  | 'LEMON'
  | 'BAR'
  | 'HORSESHOE'
  | 'BELL'
  | 'SEVEN'
  | 'DIAMOND'
  | 'WILD'
  | 'SCATTER'
  // Simbolos de la maquina egipcia (fase 6)
  | 'ANKH'
  | 'SCARAB'
  | 'EYE'
  | 'PHARAOH'
  | 'BOOK';

/** Tablero visible: 5 columnas de 3 simbolos. */
export type Board = SymbolId[][];

/** Cuanto paga cada simbolo segun cuantos aparezcan seguidos, en fichas por linea apostada. */
export type PayRow = Partial<Record<2 | 3 | 4 | 5, number>>;
export type Paytable = Partial<Record<SymbolId, PayRow>>;

/** Una linea de pago: la fila que toca en cada uno de los 5 rodillos. */
export type Payline = readonly [number, number, number, number, number];

export interface Position {
  reel: number;
  row: number;
}

export interface LineWin {
  /** Indice 0..19 dentro de PAYLINES. */
  line: number;
  symbol: SymbolId;
  /** Cuantos simbolos consecutivos desde el rodillo 1. */
  count: number;
  positions: Position[];
  /** Premio ya escalado por la apuesta y el RTP, en creditos. */
  win: number;
  /** True si algun wild ha sustituido para formar la combinacion. */
  withWild: boolean;
}

export interface ScatterWin {
  count: number;
  positions: Position[];
  win: number;
}

export interface Evaluation {
  lineWins: LineWin[];
  scatter: ScatterWin | null;
  /** Suma de lineas + scatter, antes de multiplicadores de tiradas gratis. */
  total: number;
}

/** Definicion matematica de una maquina: tiras, pagos y reglas especiales. */
/**
 * Un wild pegajoso: se queda clavado en su casilla durante `life` tiradas mas.
 * Sin esta caducidad los wilds se acumularian hasta llenar el tablero y la
 * maquina pagaria infinito (se descubrio midiendo el RTP, no adivinando).
 */
export interface StickyWild {
  reel: number;
  row: number;
  life: number;
}

export interface MachineMath {
  id: string;
  /**
   * RTP que produce esta tabla de pagos SIN escalar, medido con `npm run rtp`.
   * Se usa para calcular el factor que lleva la maquina a RTP_TARGET.
   */
  measuredRtp: number;
  /** Una tira fisica por rodillo. La parada elige una posicion de la tira. */
  strips: SymbolId[][];
  paytable: Paytable;
  /** Probabilidad de que un wild se expanda a todo el rodillo en juego base. */
  expandingWildChance: number;
  /** Probabilidad de expansion durante tiradas gratis. */
  expandingWildChanceFree: number;
  /** Scatters necesarios para activar las tiradas gratis. */
  scatterTrigger: number;
  /** Simbolo que activa el bonus de cofres en la fila central de 1, 3 y 5. */
  bonusSymbol: SymbolId;
  /** Si los wilds se quedan pegados entre tiradas gratis (maquina egipcia). */
  stickyWilds: boolean;
}

export interface SpinOptions {
  /** Apuesta total de la tirada, en creditos. */
  bet: number;
  /** Multiplicador activo (tiradas gratis). 1 en juego base. */
  multiplier?: number;
  /** Si es una tirada gratis (cambia la probabilidad de expansion del wild). */
  free?: boolean;
  /** Wilds heredados de la tirada anterior. */
  sticky?: StickyWild[];
}

export interface SpinResult {
  /** Posicion de parada de cada rodillo dentro de su tira. */
  stops: number[];
  /** Tablero tal y como cae, antes de expandir wilds. */
  board: Board;
  /** Tablero final que se evalua, con los wilds ya expandidos. */
  finalBoard: Board;
  /** Rodillos que se han convertido en wild completo. */
  expandedReels: number[];
  /** Wilds pegajosos que sobreviven a la siguiente tirada. */
  stickyWilds: StickyWild[];
  /** Casillas que ya venian pegadas de la tirada anterior (para pintarlas distinto). */
  inheritedSticky: StickyWild[];
  evaluation: Evaluation;
  /** Premio total ya multiplicado. */
  totalWin: number;
  multiplier: number;
  scatterCount: number;
  triggeredFreeSpins: boolean;
  /** True si esta tirada activa el bonus de seleccion de cofres. */
  triggeredChestBonus: boolean;
  /** Rodillos con anticipacion: 2 scatters ya visibles y este puede completar. */
  anticipationFrom: number | null;
  bet: number;
}
