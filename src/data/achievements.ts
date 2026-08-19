import type { Locale } from '@/i18n';
import type { LifetimeStats, TableId } from '@/state/playerStore';
import type { SpinResult } from '@/engine/types';
import type { WinTier } from '@/engine/config';

/**
 * ---------------------------------------------------------------------------
 *  LOS LOGROS
 * ---------------------------------------------------------------------------
 *  Los textos van aqui en los dos idiomas en vez de en i18n: son contenido, no
 *  interfaz, y tenerlos junto a su condicion hace que anadir un logro sea tocar
 *  un solo sitio.
 *
 *  Cada logro es una funcion `check` pura sobre las estadisticas y el evento que
 *  acaba de ocurrir. Nada de estado escondido.
 * ---------------------------------------------------------------------------
 */

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

/** Lo que acaba de pasar en el juego, para poder premiar hazanas puntuales. */
export type ProgressEvent =
  | {
      kind: 'spin';
      bet: number;
      win: number;
      tier: WinTier;
      result: SpinResult;
      free: boolean;
      maxBet: boolean;
    }
  | { kind: 'freeSpinsEnd'; total: number; spins: number; retriggers: number }
  | { kind: 'chestBonus'; prize: number; bet: number }
  | { kind: 'jackpot'; amount: number }
  | { kind: 'refill' }
  | { kind: 'boardRoll'; tile: string; chips: number; lap: number }
  | { kind: 'levelUp'; level: number }
  | { kind: 'table'; table: TableId; wagered: number; won: number; detail?: string };

export interface AchievementContext {
  stats: LifetimeStats;
  level: number;
  credits: number;
  event: ProgressEvent;
}

export interface AchievementDef {
  id: string;
  name: Record<Locale, string>;
  desc: Record<Locale, string>;
  tier: AchievementTier;
  /** Se comprueba despues de cada evento. */
  check: (ctx: AchievementContext) => boolean;
}

const spinEvent = (ctx: AchievementContext) =>
  ctx.event.kind === 'spin' ? ctx.event : null;

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- Primeros pasos ------------------------------------------------------
  {
    id: 'first-spin',
    name: { es: 'Primera palanca', en: 'First pull' },
    desc: { es: 'Gira los rodillos por primera vez', en: 'Spin the reels for the first time' },
    tier: 'bronze',
    check: ({ stats }) => stats.spins >= 1,
  },
  {
    id: 'first-win',
    name: { es: 'Se enciende', en: 'Lights on' },
    desc: { es: 'Consigue tu primer premio', en: 'Land your first win' },
    tier: 'bronze',
    check: ({ stats }) => stats.biggestWin > 0,
  },
  {
    id: 'spins-100',
    name: { es: 'Cien vueltas', en: 'Hundred spins' },
    desc: { es: 'Juega 100 tiradas', en: 'Play 100 spins' },
    tier: 'bronze',
    check: ({ stats }) => stats.spins >= 100,
  },
  {
    id: 'spins-1000',
    name: { es: 'Habitual', en: 'Regular' },
    desc: { es: 'Juega 1.000 tiradas', en: 'Play 1,000 spins' },
    tier: 'silver',
    check: ({ stats }) => stats.spins >= 1000,
  },
  {
    id: 'spins-10000',
    name: { es: 'Parte del mobiliario', en: 'Part of the furniture' },
    desc: { es: 'Juega 10.000 tiradas', en: 'Play 10,000 spins' },
    tier: 'gold',
    check: ({ stats }) => stats.spins >= 10_000,
  },

  // --- Premios -------------------------------------------------------------
  {
    id: 'nice-win',
    name: { es: 'Nice Win', en: 'Nice Win' },
    desc: { es: 'Gana 2 veces tu apuesta', en: 'Win 2x your bet' },
    tier: 'bronze',
    check: ({ stats }) => stats.biggestWinX >= 2,
  },
  {
    id: 'big-win',
    name: { es: 'Big Win', en: 'Big Win' },
    desc: { es: 'Gana 10 veces tu apuesta', en: 'Win 10x your bet' },
    tier: 'silver',
    check: ({ stats }) => stats.biggestWinX >= 10,
  },
  {
    id: 'mega-win',
    name: { es: 'Mega Win', en: 'Mega Win' },
    desc: { es: 'Gana 30 veces tu apuesta', en: 'Win 30x your bet' },
    tier: 'gold',
    check: ({ stats }) => stats.biggestWinX >= 30,
  },
  {
    id: 'epic-win',
    name: { es: 'Epic Win', en: 'Epic Win' },
    desc: { es: 'Gana 75 veces tu apuesta', en: 'Win 75x your bet' },
    tier: 'platinum',
    check: ({ stats }) => stats.biggestWinX >= 75,
  },
  {
    id: 'win-x250',
    name: { es: 'Fuera de escala', en: 'Off the charts' },
    desc: { es: 'Gana 250 veces tu apuesta en una tirada', en: 'Win 250x your bet on one spin' },
    tier: 'platinum',
    check: ({ stats }) => stats.biggestWinX >= 250,
  },

  // --- Rachas --------------------------------------------------------------
  {
    id: 'streak-5',
    name: { es: 'En racha', en: 'On a roll' },
    desc: { es: 'Gana 5 tiradas seguidas', en: 'Win 5 spins in a row' },
    tier: 'bronze',
    check: ({ stats }) => stats.bestWinStreak >= 5,
  },
  {
    id: 'streak-10',
    name: { es: 'Imparable', en: 'Unstoppable' },
    desc: { es: 'Gana 10 tiradas seguidas', en: 'Win 10 spins in a row' },
    tier: 'silver',
    check: ({ stats }) => stats.bestWinStreak >= 10,
  },
  {
    id: 'streak-15',
    name: { es: 'La maquina te quiere', en: 'The machine likes you' },
    desc: { es: 'Gana 15 tiradas seguidas', en: 'Win 15 spins in a row' },
    tier: 'gold',
    check: ({ stats }) => stats.bestWinStreak >= 15,
  },

  // --- Simbolos y mecanicas -----------------------------------------------
  {
    id: 'expanding-wild',
    name: { es: 'Wild expansivo', en: 'Expanding wild' },
    desc: { es: 'Haz que un wild ocupe un rodillo entero', en: 'Make a wild fill a whole reel' },
    tier: 'bronze',
    check: (ctx) => (spinEvent(ctx)?.result.expandedReels.length ?? 0) >= 1,
  },
  {
    id: 'triple-wild-reel',
    name: { es: 'Pared de wilds', en: 'Wall of wilds' },
    desc: { es: 'Tres rodillos expandidos en la misma tirada', en: 'Three expanded reels in one spin' },
    tier: 'gold',
    check: (ctx) => (spinEvent(ctx)?.result.expandedReels.length ?? 0) >= 3,
  },
  {
    id: 'five-of-a-kind',
    name: { es: 'Los cinco', en: 'All five' },
    desc: { es: 'Consigue 5 simbolos iguales en una linea', en: 'Land 5 matching symbols on a line' },
    tier: 'silver',
    check: (ctx) =>
      spinEvent(ctx)?.result.evaluation.lineWins.some((w) => w.count === 5) ?? false,
  },
  {
    id: 'five-diamonds',
    name: { es: 'Cinco diamantes', en: 'Five diamonds' },
    desc: { es: 'Cinco diamantes en una linea de pago', en: 'Five diamonds on a payline' },
    tier: 'gold',
    check: (ctx) =>
      spinEvent(ctx)?.result.evaluation.lineWins.some(
        (w) => w.count === 5 && w.symbol === 'DIAMOND',
      ) ?? false,
  },
  {
    id: 'four-scatters',
    name: { es: 'Lluvia de scatters', en: 'Scatter shower' },
    desc: { es: 'Consigue 4 scatters en una tirada', en: 'Land 4 scatters on one spin' },
    tier: 'gold',
    check: (ctx) => (spinEvent(ctx)?.result.scatterCount ?? 0) >= 4,
  },
  {
    id: 'ten-lines',
    name: { es: 'Tablero encendido', en: 'Board on fire' },
    desc: { es: 'Gana en 10 lineas a la vez', en: 'Win on 10 lines at once' },
    tier: 'silver',
    check: (ctx) => (spinEvent(ctx)?.result.evaluation.lineWins.length ?? 0) >= 10,
  },

  // --- Bonus ---------------------------------------------------------------
  {
    id: 'first-free-spins',
    name: { es: 'Gratis total', en: 'On the house' },
    desc: { es: 'Activa las tiradas gratis', en: 'Trigger the free spins' },
    tier: 'bronze',
    check: ({ stats }) => stats.freeSpinRounds >= 1,
  },
  {
    id: 'free-spins-10',
    name: { es: 'Cliente habitual del bonus', en: 'Bonus regular' },
    desc: { es: 'Completa 10 tandas de tiradas gratis', en: 'Complete 10 free spin rounds' },
    tier: 'gold',
    check: ({ stats }) => stats.freeSpinRounds >= 10,
  },
  {
    id: 'retrigger',
    name: { es: 'Y van mas', en: 'And more' },
    desc: {
      es: 'Consigue tiradas extra dentro de la propia tanda',
      en: 'Win extra spins inside a free spins round',
    },
    tier: 'silver',
    check: ({ event }) => event.kind === 'freeSpinsEnd' && event.retriggers >= 1,
  },
  {
    id: 'first-chest',
    name: { es: 'Abrecofres', en: 'Chest opener' },
    desc: { es: 'Juega el bonus de cofres', en: 'Play the chest bonus' },
    tier: 'bronze',
    check: ({ stats }) => stats.bonusRounds >= 1,
  },
  {
    id: 'jackpot',
    name: { es: 'El gordo', en: 'The big one' },
    desc: { es: 'Gana el jackpot progresivo', en: 'Win the progressive jackpot' },
    tier: 'platinum',
    check: ({ stats }) => stats.jackpots >= 1,
  },

  // --- Mesas y varios ------------------------------------------------------
  {
    id: 'all-tables',
    name: { es: 'Tour completo', en: 'Full tour' },
    desc: {
      es: 'Juega a la tragaperras, la ruleta y el blackjack',
      en: 'Play the slots, the roulette and the blackjack',
    },
    tier: 'silver',
    check: ({ stats }) =>
      stats.spins >= 1 &&
      (stats.modeRounds.roulette ?? 0) >= 1 &&
      (stats.modeRounds.blackjack ?? 0) >= 1,
  },
  {
    id: 'crash-10x',
    name: { es: 'Sangre fria', en: 'Cold blood' },
    desc: {
      es: 'Retirate del cohete por encima de x10',
      en: 'Cash out of the rocket above x10',
    },
    tier: 'gold',
    check: ({ event }) =>
      event.kind === 'table' && event.table === 'crash' && event.won >= event.wagered * 10,
  },
  {
    id: 'mines-clean',
    name: { es: 'Detector humano', en: 'Human detector' },
    desc: {
      es: 'Destapa 10 gemas seguidas sin volar por los aires',
      en: 'Uncover 10 gems in a row without blowing up',
    },
    tier: 'gold',
    check: ({ event }) =>
      event.kind === 'table' && event.table === 'mines' && event.won >= event.wagered * 3,
  },
  {
    id: 'fever-combo',
    name: { es: 'En llamas', en: 'On fire' },
    desc: {
      es: 'Llega al combo maximo en la Fiebre de Neon',
      en: 'Hit the top combo in Neon Fever',
    },
    tier: 'platinum',
    check: ({ event }) =>
      event.kind === 'table' && event.table === 'fever' && event.detail === 'maxCombo',
  },
  {
    id: 'duel-win',
    name: { es: 'Sin piedad', en: 'No mercy' },
    desc: { es: 'Gana un duelo 3-0', en: 'Win a duel 3-0' },
    tier: 'gold',
    check: ({ event }) =>
      event.kind === 'table' && event.table === 'duel' && event.detail === 'sweep',
  },
  {
    id: 'board-lap',
    name: { es: 'Vuelta completa', en: 'Full lap' },
    desc: { es: 'Da una vuelta entera a LA RUTA', en: 'Complete a full lap of THE ROUTE' },
    tier: 'silver',
    check: ({ stats }) => stats.boardLaps >= 1,
  },
  {
    id: 'vault-open',
    name: { es: 'Las cuatro llaves', en: 'All four keys' },
    desc: { es: 'Abre la boveda de LA RUTA', en: 'Open the vault of THE ROUTE' },
    tier: 'platinum',
    check: ({ stats }) => stats.vaultsOpened >= 1,
  },
  {
    id: 'russian-first',
    name: { es: 'Pulso firme', en: 'Steady hand' },
    desc: {
      es: 'Retirate con premio en la ruleta rusa',
      en: 'Cash out with a prize in the russian roulette',
    },
    tier: 'silver',
    check: ({ event }) =>
      event.kind === 'table' && event.table === 'russian' && event.won > 0,
  },
  {
    id: 'russian-empty',
    name: { es: 'Tambor vacio', en: 'Empty cylinder' },
    desc: {
      es: 'Vacia todas las camaras seguras de una ronda',
      en: 'Empty every safe chamber in one round',
    },
    tier: 'gold',
    check: ({ event }) =>
      event.kind === 'table' &&
      event.table === 'russian' &&
      event.won >= event.wagered * 5,
  },
];

/** Comprueba que no haya dos logros con el mismo id (lo verifica un test). */
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);

export const TIER_COLORS: Record<AchievementTier, string> = {
  bronze: '#cd7f32',
  silver: '#c7d2e8',
  gold: '#ffc73a',
  platinum: '#22e8ff',
};
