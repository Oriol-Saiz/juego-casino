import type { MachineMath, SymbolId } from '@/engine/types';
import { NEON_STRIPS, EGYPT_STRIPS } from './reelStrips';
import { NEON_PAYTABLE, EGYPT_PAYTABLE, SCATTER_PAYS, EGYPT_SCATTER_PAYS } from './paytable';
import { unlockCost } from '@/engine/config';

export interface MachineDef {
  id: 'neon' | 'egypt';
  nameKey: string;
  taglineKey: string;
  /** Fichas que cuesta abrirla. 0 = ya viene abierta. */
  cost: number;
  /** Simbolos en orden de valor descendente para la pantalla de pagos. */
  paytableOrder: SymbolId[];
  scatterPays: Partial<Record<2 | 3 | 4 | 5, number>>;
  /** Colores del marco y del fondo de esta maquina. */
  palette: { primary: string; secondary: string; accent: string; bg: string };
  math: MachineMath;
}

export const MACHINES: Record<MachineDef['id'], MachineDef> = {
  neon: {
    id: 'neon',
    nameKey: 'machine.neon.name',
    taglineKey: 'machine.neon.tagline',
    cost: 0,
    paytableOrder: ['WILD', 'SCATTER', 'DIAMOND', 'SEVEN', 'BELL', 'HORSESHOE', 'BAR', 'LEMON', 'CHERRY'],
    scatterPays: SCATTER_PAYS,
    palette: { primary: '#ff2ea6', secondary: '#22e8ff', accent: '#ffc73a', bg: '#04010a' },
    math: {
      id: 'neon',
      // Medido con `npm run rtp`. Al escalar por RTP_TARGET / este valor, la
      // maquina paga exactamente el RTP anunciado.
      measuredRtp: 1.7828,
      strips: NEON_STRIPS,
      paytable: NEON_PAYTABLE,
      expandingWildChance: 0.55,
      expandingWildChanceFree: 0.4,
      scatterTrigger: 3,
      // Tres BAR en la fila central de los rodillos 1, 3 y 5.
      bonusSymbol: 'BAR',
      stickyWilds: false,
    },
  },

  egypt: {
    id: 'egypt',
    nameKey: 'machine.egypt.name',
    taglineKey: 'machine.egypt.tagline',
    cost: unlockCost('egypt'),
    paytableOrder: ['WILD', 'BOOK', 'PHARAOH', 'EYE', 'SCARAB', 'ANKH', 'DIAMOND', 'SEVEN', 'BELL'],
    scatterPays: EGYPT_SCATTER_PAYS,
    palette: { primary: '#fbbf24', secondary: '#34d399', accent: '#60a5fa', bg: '#0b0703' },
    math: {
      id: 'egypt',
      measuredRtp: 2.3486,
      strips: EGYPT_STRIPS,
      paytable: EGYPT_PAYTABLE,
      expandingWildChance: 0.2,
      // En la maquina egipcia el wild NO se expande en las tiradas gratis: su
      // gracia es quedarse pegado. Mezclar las dos cosas la hacia impagable.
      expandingWildChanceFree: 0,
      scatterTrigger: 3,
      bonusSymbol: 'DIAMOND',
      // Los wilds se quedan pegados durante las tiradas gratis.
      stickyWilds: true,
    },
  },
};

export const MACHINE_LIST: MachineDef[] = [MACHINES.neon, MACHINES.egypt];
