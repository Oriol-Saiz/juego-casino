import type { SymbolId } from '@/engine/types';

export type SymbolTier = 'low' | 'mid' | 'high' | 'premium' | 'special';

export interface SymbolDef {
  id: SymbolId;
  tier: SymbolTier;
  /** Color de neon del simbolo: manda en el glow, las particulas y la linea. */
  color: string;
  /** Color secundario para degradados. */
  color2: string;
  /** Clave de traduccion del nombre (i18n). */
  nameKey: string;
}

export const SYMBOLS: Record<SymbolId, SymbolDef> = {
  CHERRY: { id: 'CHERRY', tier: 'low', color: '#ff4d6d', color2: '#ff9db1', nameKey: 'sym.cherry' },
  LEMON: { id: 'LEMON', tier: 'low', color: '#f7e733', color2: '#fff9a8', nameKey: 'sym.lemon' },
  BAR: { id: 'BAR', tier: 'low', color: '#9aa7c7', color2: '#e8eeff', nameKey: 'sym.bar' },
  HORSESHOE: { id: 'HORSESHOE', tier: 'mid', color: '#ff9f1c', color2: '#ffd79a', nameKey: 'sym.horseshoe' },
  BELL: { id: 'BELL', tier: 'mid', color: '#ffc73a', color2: '#fff0bd', nameKey: 'sym.bell' },
  SEVEN: { id: 'SEVEN', tier: 'high', color: '#ff2ea6', color2: '#ff9ddb', nameKey: 'sym.seven' },
  DIAMOND: { id: 'DIAMOND', tier: 'premium', color: '#22e8ff', color2: '#c9f8ff', nameKey: 'sym.diamond' },
  WILD: { id: 'WILD', tier: 'special', color: '#b6ff3a', color2: '#eaffc0', nameKey: 'sym.wild' },
  SCATTER: { id: 'SCATTER', tier: 'special', color: '#a855f7', color2: '#e9d5ff', nameKey: 'sym.scatter' },

  // --- Maquina egipcia (se desbloquea al nivel 10) ---
  ANKH: { id: 'ANKH', tier: 'low', color: '#5eead4', color2: '#ccfbf1', nameKey: 'sym.ankh' },
  SCARAB: { id: 'SCARAB', tier: 'mid', color: '#34d399', color2: '#bbf7d0', nameKey: 'sym.scarab' },
  EYE: { id: 'EYE', tier: 'high', color: '#60a5fa', color2: '#dbeafe', nameKey: 'sym.eye' },
  PHARAOH: { id: 'PHARAOH', tier: 'premium', color: '#fbbf24', color2: '#fef3c7', nameKey: 'sym.pharaoh' },
  BOOK: { id: 'BOOK', tier: 'special', color: '#f472b6', color2: '#fce7f3', nameKey: 'sym.book' },
};

export const isWild = (id: SymbolId): boolean => id === 'WILD';
export const isScatter = (id: SymbolId): boolean => id === 'SCATTER' || id === 'BOOK';

/** Orden en que se listan los simbolos en la pantalla de pagos: de mas a menos valioso. */
export const PAYTABLE_ORDER: SymbolId[] = [
  'WILD',
  'SCATTER',
  'DIAMOND',
  'SEVEN',
  'BELL',
  'HORSESHOE',
  'BAR',
  'LEMON',
  'CHERRY',
];

export const PAYTABLE_ORDER_EGYPT: SymbolId[] = [
  'WILD',
  'BOOK',
  'PHARAOH',
  'EYE',
  'SCARAB',
  'ANKH',
  'DIAMOND',
  'SEVEN',
  'BELL',
];
