import { createStore, useStore } from './store';
import { addDie, addProgress, freshBoard, type BoardState } from '@/engine/board';
import { detectLocale, type Locale } from '@/i18n';
import {
  DEFAULT_BET_INDEX,
  JACKPOT_SEED,
  REFILL_AMOUNT,
  REFILL_COOLDOWN_MS,
  STARTING_CREDITS,
  unlockCost,
  XP_PER_SPIN,
  XP_PER_WIN_RATIO,
  XP_WIN_CAP,
  xpForLevel,
} from '@/engine/config';

/**
 * ---------------------------------------------------------------------------
 *  EL PERFIL DEL JUGADOR
 * ---------------------------------------------------------------------------
 *  Creditos, nivel, logros y estadisticas. Se guarda en localStorage con un
 *  numero de version, para que una partida vieja no rompa el juego cuando el
 *  formato cambie: si la version no cuadra, se empieza de cero en lugar de
 *  petar.
 * ---------------------------------------------------------------------------
 */

const SAVE_KEY = 'neon-fortune-save';
const SAVE_VERSION = 3;

/**
 * Todos los modos que se juegan fuera de los rodillos. El id se usa para tres
 * cosas a la vez: la estadistica, el precio de desbloqueo y el evento de
 * progresion, asi que anadir un modo nuevo es tocar esta lista y poco mas.
 */
export type TableId =
  | 'roulette'
  | 'blackjack'
  | 'russian'
  | 'crash'
  | 'mines'
  | 'duel'
  | 'fever';

export interface LifetimeStats {
  spins: number;
  wagered: number;
  won: number;
  biggestWin: number;
  biggestWinX: number;
  winStreak: number;
  bestWinStreak: number;
  freeSpinRounds: number;
  bonusRounds: number;
  jackpots: number;
  /** Rondas jugadas en cada modo, por id. Un solo sitio para todos. */
  modeRounds: Partial<Record<TableId, number>>;
  /** Dados y llaves de LA RUTA, y vueltas completadas al tablero. */
  boardRolls: number;
  boardLaps: number;
  vaultsOpened: number;
}

export interface SessionStats {
  startedAt: number;
  spins: number;
  wagered: number;
  won: number;
  wins: number;
}

export interface MissionProgress {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface PlayerState {
  version: number;
  locale: Locale;

  credits: number;
  betIndex: number;
  level: number;
  xp: number;

  machine: 'neon' | 'egypt';
  themeId: string;

  turbo: boolean;
  sound: boolean;
  music: boolean;
  seenDisclaimer: boolean;

  jackpot: number;
  lastRefillAt: number;

  /** id del logro -> momento en que se consiguio. */
  achievements: Record<string, number>;
  /** Misiones del dia y la fecha a la que corresponden. */
  missions: MissionProgress[];
  missionsDay: string;
  /**
   * Todo lo comprado con fichas: mesas ('roulette'), maquinas ('egypt') y temas
   * ('theme:gold'). Una sola lista, porque todo se paga igual.
   */
  unlocked: string[];
  /** Codigos secretos ya canjeados, para que los de un solo uso no se repitan. */
  redeemedCodes: string[];
  /** LA RUTA: posicion, dados, llaves y progreso hacia el siguiente dado. */
  board: BoardState;
  /** Boveda diaria: cuando se giro por ultima vez y cuantos dias seguidos. */
  vaultLastAt: number;
  vaultStreak: number;

  stats: LifetimeStats;
  /** No se guarda: la sesion empieza de cero cada vez que abres el juego. */
  session: SessionStats;
}

function freshSession(): SessionStats {
  return { startedAt: Date.now(), spins: 0, wagered: 0, won: 0, wins: 0 };
}

function freshState(): PlayerState {
  return {
    version: SAVE_VERSION,
    locale: detectLocale(),
    credits: STARTING_CREDITS,
    betIndex: DEFAULT_BET_INDEX,
    level: 1,
    xp: 0,
    machine: 'neon',
    themeId: 'neon',
    turbo: false,
    sound: true,
    music: true,
    seenDisclaimer: false,
    jackpot: JACKPOT_SEED,
    lastRefillAt: 0,
    achievements: {},
    missions: [],
    missionsDay: '',
    unlocked: [],
    redeemedCodes: [],
    board: freshBoard(),
    vaultLastAt: 0,
    vaultStreak: 0,
    stats: {
      spins: 0,
      wagered: 0,
      won: 0,
      biggestWin: 0,
      biggestWinX: 0,
      winStreak: 0,
      bestWinStreak: 0,
      freeSpinRounds: 0,
      bonusRounds: 0,
      jackpots: 0,
      modeRounds: {},
      boardRolls: 0,
      boardLaps: 0,
      vaultsOpened: 0,
    },
    session: freshSession(),
  };
}

function load(): PlayerState {
  const base = freshState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<PlayerState>;
    if (saved.version !== SAVE_VERSION) return base;
    return {
      ...base,
      ...saved,
      // Los objetos anidados se fusionan para que anadir un campo nuevo no
      // deje una partida guardada con huecos.
      stats: {
        ...base.stats,
        ...(saved.stats ?? {}),
        modeRounds: { ...base.stats.modeRounds, ...(saved.stats?.modeRounds ?? {}) },
      },
      achievements: saved.achievements ?? {},
      unlocked: saved.unlocked ?? base.unlocked,
      redeemedCodes: saved.redeemedCodes ?? base.redeemedCodes,
      board: { ...base.board, ...(saved.board ?? {}) },
      session: freshSession(),
      version: SAVE_VERSION,
    };
  } catch {
    return base;
  }
}

export const playerStore = createStore<PlayerState>(
  typeof localStorage === 'undefined' ? freshState() : load(),
);

let saveTimer: number | undefined;

/** Guarda con un pequeno retardo para no escribir en disco en cada tirada. */
function scheduleSave(): void {
  if (typeof localStorage === 'undefined') return;
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const { session: _session, ...persisted } = playerStore.get();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(persisted));
    } catch {
      // Si el almacenamiento esta lleno o bloqueado, el juego sigue jugandose.
    }
  }, 400) as unknown as number;
}

playerStore.subscribe(scheduleSave);

export const usePlayer = (): PlayerState => useStore(playerStore);

// ---------------------------------------------------------------------------
//  Acciones
// ---------------------------------------------------------------------------

export const player = {
  set: playerStore.set,
  get: playerStore.get,

  setLocale(locale: Locale): void {
    playerStore.set({ locale });
  },

  toggle(flag: 'turbo' | 'sound' | 'music'): void {
    playerStore.set((s) => ({ [flag]: !s[flag] }) as Partial<PlayerState>);
  },

  acceptDisclaimer(): void {
    playerStore.set({ seenDisclaimer: true });
  },

  setBetIndex(index: number): void {
    playerStore.set({ betIndex: index });
  },

  setMachine(machine: 'neon' | 'egypt'): void {
    playerStore.set({ machine });
  },

  addCredits(amount: number): void {
    playerStore.set((s) => ({ credits: Math.max(0, s.credits + amount) }));
  },

  /**
   * Cobra la apuesta. Devuelve false si no hay creditos suficientes, para que
   * la maquina no pueda dejar el saldo en negativo.
   */
  chargeBet(bet: number): boolean {
    const s = playerStore.get();
    if (s.credits < bet) return false;
    playerStore.set({ credits: s.credits - bet });
    return true;
  },

  /** Alimenta el jackpot progresivo. No sale de los creditos del jugador. */
  growJackpot(amount: number): void {
    playerStore.set((s) => ({ jackpot: Math.round(s.jackpot + amount) }));
  },

  resetJackpot(): void {
    playerStore.set({ jackpot: JACKPOT_SEED });
  },

  /** Registra una tirada completa: creditos, XP, estadisticas y racha. */
  recordSpin(bet: number, win: number): { leveledUp: number | null } {
    const s = playerStore.get();
    const xpGain = XP_PER_SPIN + Math.min(XP_WIN_CAP, Math.round((win / bet) * XP_PER_WIN_RATIO));

    let level = s.level;
    let xp = s.xp + xpGain;
    let leveledUp: number | null = null;
    while (xp >= xpForLevel(level)) {
      xp -= xpForLevel(level);
      level++;
      leveledUp = level;
    }

    const streak = win > 0 ? s.stats.winStreak + 1 : 0;

    playerStore.set({
      credits: s.credits + win,
      level,
      xp,
      stats: {
        ...s.stats,
        spins: s.stats.spins + 1,
        wagered: s.stats.wagered + bet,
        won: s.stats.won + win,
        biggestWin: Math.max(s.stats.biggestWin, win),
        biggestWinX: Math.max(s.stats.biggestWinX, win / bet),
        winStreak: streak,
        bestWinStreak: Math.max(s.stats.bestWinStreak, streak),
      },
      session: {
        ...s.session,
        spins: s.session.spins + 1,
        wagered: s.session.wagered + bet,
        won: s.session.won + win,
        wins: s.session.wins + (win > 0 ? 1 : 0),
      },
    });

    return { leveledUp };
  },

  /** Premio que no viene de una tirada (bonus de cofres, jackpot, mesas). */
  recordExtraWin(win: number, kind: 'free' | 'bonus' | 'jackpot' | 'plain' = 'plain'): void {
    const s = playerStore.get();
    playerStore.set({
      credits: s.credits + win,
      stats: {
        ...s.stats,
        won: s.stats.won + win,
        biggestWin: Math.max(s.stats.biggestWin, win),
        freeSpinRounds: s.stats.freeSpinRounds + (kind === 'free' ? 1 : 0),
        bonusRounds: s.stats.bonusRounds + (kind === 'bonus' ? 1 : 0),
        jackpots: s.stats.jackpots + (kind === 'jackpot' ? 1 : 0),
      },
      session: { ...s.session, won: s.session.won + win },
    });
  },

  /** Apuesta en una mesa secundaria (ruleta, blackjack, ruleta rusa). */
  recordTableRound(wagered: number, won: number, table: TableId): void {
    const s = playerStore.get();
    playerStore.set({
      stats: {
        ...s.stats,
        wagered: s.stats.wagered + wagered,
        won: s.stats.won + won,
        biggestWin: Math.max(s.stats.biggestWin, won),
        modeRounds: {
          ...s.stats.modeRounds,
          [table]: (s.stats.modeRounds[table] ?? 0) + 1,
        },
      },
      session: {
        ...s.session,
        wagered: s.session.wagered + wagered,
        won: s.session.won + won,
        wins: s.session.wins + (won > 0 ? 1 : 0),
      },
    });
  },

  /** LA RUTA: guarda el tablero tal cual. */
  setBoard(board: BoardState): void {
    playerStore.set({ board });
  },

  /**
   * Suma tiradas hacia el siguiente dado de LA RUTA. Es lo que hace que jugar a
   * cualquier cosa alimente el tablero.
   */
  addBoardProgress(spins: number): void {
    playerStore.set((s) => ({ board: addProgress(s.board, spins) }));
  },

  /** Un dado entero, de golpe (una ronda ganada en cualquier mesa). */
  addBoardDie(amount = 1): void {
    playerStore.set((s) => ({ board: addDie(s.board, amount) }));
  },

  /** Boveda diaria cobrada. */
  claimVault(streak: number): void {
    playerStore.set({ vaultLastAt: Date.now(), vaultStreak: streak });
  },

  unlockAchievement(id: string): boolean {
    const s = playerStore.get();
    if (s.achievements[id]) return false;
    playerStore.set({ achievements: { ...s.achievements, [id]: Date.now() } });
    return true;
  },

  /**
   * Compra un desbloqueo con fichas. Devuelve false si no llega el saldo, para
   * que la interfaz pueda avisar sin dejar el credito en negativo.
   */
  purchase(id: string): boolean {
    const s = playerStore.get();
    if (s.unlocked.includes(id)) return true;
    const cost = unlockCost(id);
    if (s.credits < cost) return false;
    playerStore.set({ credits: s.credits - cost, unlocked: [...s.unlocked, id] });
    return true;
  },

  /** Abre algo sin cobrarlo (codigos secretos, regalos). */
  grantUnlock(id: string): void {
    const s = playerStore.get();
    if (s.unlocked.includes(id)) return;
    playerStore.set({ unlocked: [...s.unlocked, id] });
  },

  markCodeRedeemed(code: string): void {
    const s = playerStore.get();
    if (s.redeemedCodes.includes(code)) return;
    playerStore.set({ redeemedCodes: [...s.redeemedCodes, code] });
  },

  setTheme(themeId: string): void {
    playerStore.set({ themeId });
  },

  setMissions(missions: MissionProgress[], day: string): void {
    playerStore.set({ missions, missionsDay: day });
  },

  updateMissions(missions: MissionProgress[]): void {
    playerStore.set({ missions });
  },

  reset(): void {
    const fresh = freshState();
    playerStore.set({ ...fresh, seenDisclaimer: true, locale: playerStore.get().locale });
  },
};

// ---------------------------------------------------------------------------
//  Consultas derivadas
// ---------------------------------------------------------------------------

/** Cuanto falta para la siguiente recarga gratuita, en ms. 0 = ya disponible. */
export function refillWaitMs(state: PlayerState, now = Date.now()): number {
  if (state.lastRefillAt === 0) return 0;
  return Math.max(0, state.lastRefillAt + REFILL_COOLDOWN_MS - now);
}

/**
 * Concede la recarga si toca. Es la red de seguridad del juego: sin creditos y
 * sin recarga no se puede jugar, y eso no puede pasar nunca.
 */
export function claimRefill(): boolean {
  const s = playerStore.get();
  if (refillWaitMs(s) > 0) return false;
  playerStore.set({ credits: s.credits + REFILL_AMOUNT, lastRefillAt: Date.now() });
  return true;
}

export const xpProgress = (state: PlayerState): { current: number; needed: number; ratio: number } => {
  const needed = xpForLevel(state.level);
  return { current: state.xp, needed, ratio: Math.min(1, state.xp / needed) };
};

/**
 * Todo lo que cuesta 0 esta abierto desde el principio; lo demas hay que
 * comprarlo con fichas. El nivel ya no pinta nada aqui.
 */
export function isUnlocked(state: PlayerState, id: string): boolean {
  return unlockCost(id) === 0 || state.unlocked.includes(id);
}

/** Rondas jugadas en un modo concreto. */
export const roundsOf = (state: PlayerState, mode: TableId): number =>
  state.stats.modeRounds[mode] ?? 0;

/** Balance neto de la sesion. Puede ser negativo, y se muestra igual. */
export const sessionNet = (state: PlayerState): number => state.session.won - state.session.wagered;

/** Retorno real de la sesion, o null si todavia no se ha apostado nada. */
export function sessionReturn(state: PlayerState): number | null {
  if (state.session.wagered <= 0) return null;
  return state.session.won / state.session.wagered;
}
