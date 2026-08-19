import type { Locale } from '@/i18n';
import type { ProgressEvent } from './achievements';
import type { LifetimeStats } from '@/state/playerStore';

/**
 * ---------------------------------------------------------------------------
 *  MISIONES DIARIAS
 * ---------------------------------------------------------------------------
 *  Cada dia se sortean 3 misiones del bote. El sorteo NO es aleatorio de verdad:
 *  se calcula a partir de la fecha, asi que si cierras el juego y vuelves te
 *  encuentras las mismas misiones del dia, no unas nuevas. Un juego que te
 *  rerolea las misiones al recargar es un juego que no respeta al jugador.
 * ---------------------------------------------------------------------------
 */

export interface MissionDef {
  id: string;
  name: Record<Locale, string>;
  desc: Record<Locale, string>;
  /** Cuanto hay que acumular. */
  target: number;
  /** Creditos de recompensa. */
  reward: number;
  /** Cuanto suma este evento al progreso. Devuelve 0 si el evento no cuenta. */
  progress: (event: ProgressEvent) => number;
  /**
   * Para misiones que miden un estado y no una suma (por ejemplo una racha):
   * devuelve el valor actual, que puede bajar. Si esta definida, manda sobre
   * `progress`.
   */
  currentValue?: (stats: LifetimeStats) => number;
}

export const MISSION_POOL: MissionDef[] = [
  {
    id: 'spin-50',
    name: { es: 'Calentando', en: 'Warming up' },
    desc: { es: 'Juega 50 tiradas', en: 'Play 50 spins' },
    target: 50,
    reward: 1500,
    progress: (e) => (e.kind === 'spin' && !e.free ? 1 : 0),
  },
  {
    id: 'win-10',
    name: { es: 'Diez aciertos', en: 'Ten hits' },
    desc: { es: 'Consigue 10 tiradas premiadas', en: 'Land 10 winning spins' },
    target: 10,
    reward: 1200,
    progress: (e) => (e.kind === 'spin' && e.win > 0 ? 1 : 0),
  },
  {
    id: 'streak-5',
    name: { es: 'Cinco seguidas', en: 'Five in a row' },
    desc: { es: 'Gana 5 veces seguidas', en: 'Win 5 times in a row' },
    target: 5,
    reward: 2500,
    // No es una suma: es la racha actual, y si se rompe vuelve a bajar. Se lee
    // de las estadisticas en vez de acumularse.
    currentValue: (stats) => stats.winStreak,
    progress: () => 0,
  },
  {
    id: 'expanding-wild-3',
    name: { es: 'Tres wilds expansivos', en: 'Three expanding wilds' },
    desc: {
      es: 'Consigue un wild expansivo 3 veces',
      en: 'Get an expanding wild 3 times',
    },
    target: 3,
    reward: 2000,
    progress: (e) => (e.kind === 'spin' && e.result.expandedReels.length > 0 ? 1 : 0),
  },
  {
    id: 'free-spins-1',
    name: { es: 'Al bonus', en: 'To the bonus' },
    desc: { es: 'Completa una tanda de tiradas gratis', en: 'Complete a free spins round' },
    target: 1,
    reward: 3000,
    progress: (e) => (e.kind === 'freeSpinsEnd' ? 1 : 0),
  },
  {
    id: 'chest-bonus-1',
    name: { es: 'Cofre abierto', en: 'Chest opened' },
    desc: { es: 'Juega el bonus de cofres', en: 'Play the chest bonus' },
    target: 1,
    reward: 2500,
    progress: (e) => (e.kind === 'chestBonus' ? 1 : 0),
  },
  {
    id: 'big-win-1',
    name: { es: 'Un Big Win', en: 'One Big Win' },
    desc: { es: 'Gana 10 veces la apuesta en una tirada', en: 'Win 10x your bet on one spin' },
    target: 1,
    reward: 2500,
    progress: (e) =>
      e.kind === 'spin' && (e.tier === 'big' || e.tier === 'mega' || e.tier === 'epic') ? 1 : 0,
  },
  {
    id: 'max-bet-10',
    name: { es: 'A lo grande', en: 'Going big' },
    desc: { es: 'Juega 10 tiradas a la apuesta maxima', en: 'Play 10 spins at max bet' },
    target: 10,
    reward: 2200,
    progress: (e) => (e.kind === 'spin' && e.maxBet ? 1 : 0),
  },
  {
    id: 'win-5000',
    name: { es: 'Cinco mil', en: 'Five thousand' },
    desc: { es: 'Gana 5.000 creditos en total', en: 'Win 5,000 credits in total' },
    target: 5000,
    reward: 2000,
    progress: (e) => (e.kind === 'spin' ? e.win : e.kind === 'chestBonus' ? e.prize : 0),
  },
  {
    id: 'roulette-5',
    name: { es: 'Vuelta a la ruleta', en: 'Round the wheel' },
    desc: { es: 'Juega 5 giros de ruleta', en: 'Play 5 roulette spins' },
    target: 5,
    reward: 1800,
    progress: (e) => (e.kind === 'table' && e.table === 'roulette' ? 1 : 0),
  },
  {
    id: 'blackjack-5',
    name: { es: 'Cinco manos', en: 'Five hands' },
    desc: { es: 'Juega 5 manos de blackjack', en: 'Play 5 blackjack hands' },
    target: 5,
    reward: 1800,
    progress: (e) => (e.kind === 'table' && e.table === 'blackjack' ? 1 : 0),
  },
  {
    id: 'russian-3',
    name: { es: 'Pulso de acero', en: 'Nerves of steel' },
    desc: {
      es: 'Retirate con premio 3 veces en la ruleta rusa',
      en: 'Walk away with a prize 3 times in the russian roulette',
    },
    target: 3,
    reward: 2200,
    progress: (e) => (e.kind === 'table' && e.table === 'russian' && e.won > 0 ? 1 : 0),
  },
  {
    id: 'crash-3',
    name: { es: 'Tres despegues', en: 'Three launches' },
    desc: {
      es: 'Retirate del cohete con premio 3 veces',
      en: 'Cash out of the rocket with a prize 3 times',
    },
    target: 3,
    reward: 2000,
    progress: (e) => (e.kind === 'table' && e.table === 'crash' && e.won > 0 ? 1 : 0),
  },
  {
    id: 'mines-3',
    name: { es: 'Pisando fino', en: 'Light footed' },
    desc: {
      es: 'Retirate de las minas con premio 3 veces',
      en: 'Walk away from the mines with a prize 3 times',
    },
    target: 3,
    reward: 2000,
    progress: (e) => (e.kind === 'table' && e.table === 'mines' && e.won > 0 ? 1 : 0),
  },
  {
    id: 'board-6',
    name: { es: 'Seis casillas', en: 'Six tiles' },
    desc: { es: 'Tira el dado 6 veces en LA RUTA', en: 'Roll the die 6 times on THE ROUTE' },
    target: 6,
    reward: 1800,
    progress: (e) => (e.kind === 'boardRoll' ? 1 : 0),
  },
  {
    id: 'scatter-3',
    name: { es: 'Cazador de scatters', en: 'Scatter hunter' },
    desc: { es: 'Consigue 2 scatters o mas 5 veces', en: 'Land 2 or more scatters 5 times' },
    target: 5,
    reward: 1600,
    progress: (e) => (e.kind === 'spin' && e.result.scatterCount >= 2 ? 1 : 0),
  },
];

export const MISSIONS_PER_DAY = 3;

/** La fecha de hoy como clave, para saber cuando toca rotar. */
export const todayKey = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Milisegundos que quedan hasta la medianoche local. */
export function msUntilTomorrow(now = new Date()): number {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return tomorrow.getTime() - now.getTime();
}

/** Hash estable de una cadena: mismo dia, mismo numero, en cualquier navegador. */
function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Elige las 3 misiones del dia a partir de la fecha. Es determinista: recargar
 * la pagina no cambia las misiones, y dos dias seguidos no repiten la seleccion.
 */
export function missionsForDay(dayKey: string, pool: MissionDef[] = MISSION_POOL): MissionDef[] {
  const seed = hashString(dayKey);
  const available = [...pool];
  const picked: MissionDef[] = [];

  for (let i = 0; i < MISSIONS_PER_DAY && available.length > 0; i++) {
    // Se mezcla la semilla con el indice para que los tres no salgan pegados.
    const index = (seed + i * 7919 + i * i * 104729) % available.length;
    picked.push(available[index]!);
    available.splice(index, 1);
  }

  return picked;
}

export const missionById = (id: string): MissionDef | undefined =>
  MISSION_POOL.find((m) => m.id === id);
