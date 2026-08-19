import { createStore, useStore } from './store';
import { player, playerStore, type MissionProgress } from './playerStore';
import { ACHIEVEMENTS, type AchievementDef, type ProgressEvent } from '@/data/achievements';
import { missionById, missionsForDay, todayKey } from '@/data/missions';
import { creditRewardForLevel } from '@/data/themes';
import { audio } from '@/audio/AudioEngine';
import type { Locale } from '@/i18n';

/**
 * ---------------------------------------------------------------------------
 *  MOTOR DE PROGRESION
 * ---------------------------------------------------------------------------
 *  Un unico sitio por el que pasa TODO lo que ocurre en el juego. Cada evento
 *  (una tirada, un bonus, una mano de blackjack) entra por `recordEvent` y de
 *  ahi salen las misiones actualizadas, los logros desbloqueados y los avisos.
 *
 *  Tenerlo centralizado evita el problema clasico de estos sistemas: que un
 *  logro se compruebe en tres sitios distintos y en uno de ellos se olvide.
 * ---------------------------------------------------------------------------
 */

export type ToastKind = 'achievement' | 'mission' | 'levelUp' | 'unlock';

export interface Toast {
  id: string;
  kind: ToastKind;
  title: string;
  subtitle: string;
  color: string;
}

interface ToastState {
  queue: Toast[];
}

const toastStore = createStore<ToastState>({ queue: [] });

export const useToasts = (): ToastState => useStore(toastStore);

let toastCounter = 0;

export function pushToast(toast: Omit<Toast, 'id'>): void {
  const id = `t${++toastCounter}`;
  toastStore.set((s) => ({ queue: [...s.queue, { ...toast, id }] }));
  // Se retiran solos: la cola nunca crece sin fin aunque nadie los cierre.
  setTimeout(() => dismissToast(id), 4600);
}

export function dismissToast(id: string): void {
  toastStore.set((s) => ({ queue: s.queue.filter((t) => t.id !== id) }));
}

// ---------------------------------------------------------------------------
//  Misiones diarias
// ---------------------------------------------------------------------------

/** Reparte las misiones del dia si no estan puestas o si ya es otro dia. */
export function ensureDailyMissions(now = new Date()): void {
  const state = playerStore.get();
  const day = todayKey(now);
  if (state.missionsDay === day && state.missions.length > 0) return;

  const missions: MissionProgress[] = missionsForDay(day).map((m) => ({
    id: m.id,
    progress: 0,
    claimed: false,
  }));
  player.setMissions(missions, day);
}

/** Cobra la recompensa de una mision terminada. */
export function claimMission(id: string): boolean {
  const state = playerStore.get();
  const entry = state.missions.find((m) => m.id === id);
  const def = missionById(id);
  if (!entry || !def) return false;
  if (entry.claimed || entry.progress < def.target) return false;

  player.addCredits(def.reward);
  player.updateMissions(
    state.missions.map((m) => (m.id === id ? { ...m, claimed: true } : m)),
  );
  audio.trophy();
  pushToast({
    kind: 'mission',
    title: def.name[state.locale],
    subtitle: `+${def.reward}`,
    color: '#22e8ff',
  });
  return true;
}

// ---------------------------------------------------------------------------
//  El punto de entrada de todo
// ---------------------------------------------------------------------------

/**
 * Registra un evento del juego: avanza misiones, comprueba los 25 logros y
 * lanza los avisos correspondientes.
 */
export function recordEvent(event: ProgressEvent): void {
  ensureDailyMissions();
  updateMissions(event);
  feedTheRoute(event);
  checkAchievements(event);
  if (event.kind === 'levelUp') applyLevelRewards(event.level);
}

/**
 * LA RUTA come de todo lo demas. Aqui es donde el tablero deja de ser un modo
 * suelto y se convierte en la capa que hace que cada tirada de cualquier juego
 * cuente para algo mas: una tirada suma progreso, y ganar una ronda en
 * cualquier mesa da un dado entero.
 */
function feedTheRoute(event: ProgressEvent): void {
  switch (event.kind) {
    case 'spin':
      player.addBoardProgress(1);
      break;
    case 'table':
      if (event.won > 0) player.addBoardDie(1);
      break;
    case 'chestBonus':
    case 'jackpot':
      player.addBoardDie(1);
      break;
    case 'freeSpinsEnd':
      player.addBoardDie(2);
      break;
    // 'boardRoll' no da dados a proposito: el tablero no puede alimentarse a si
    // mismo o seria una maquina de movimiento perpetuo.
    default:
      break;
  }
}

function updateMissions(event: ProgressEvent): void {
  const state = playerStore.get();
  if (state.missions.length === 0) return;

  let changed = false;
  const next = state.missions.map((entry) => {
    const def = missionById(entry.id);
    if (!def || entry.claimed) return entry;

    const value = def.currentValue
      ? def.currentValue(state.stats)
      : entry.progress + def.progress(event);

    const capped = Math.min(def.target, Math.max(0, value));
    if (capped === entry.progress) return entry;

    changed = true;
    // Aviso justo al completarla, no al cobrarla.
    if (capped >= def.target && entry.progress < def.target) {
      pushToast({
        kind: 'mission',
        title: def.name[state.locale],
        subtitle: def.desc[state.locale],
        color: '#22e8ff',
      });
      audio.trophy();
    }
    return { ...entry, progress: capped };
  });

  if (changed) player.updateMissions(next);
}

function checkAchievements(event: ProgressEvent): void {
  const state = playerStore.get();
  const context = {
    stats: state.stats,
    level: state.level,
    credits: state.credits,
    event,
  };

  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements[achievement.id]) continue;
    let unlocked = false;
    try {
      unlocked = achievement.check(context);
    } catch {
      // Un logro con una condicion rota no puede tumbar la partida.
      unlocked = false;
    }
    if (!unlocked) continue;

    if (player.unlockAchievement(achievement.id)) {
      audio.trophy();
      pushToast({
        kind: 'achievement',
        title: achievement.name[state.locale],
        subtitle: achievement.desc[state.locale],
        color: '#ffc73a',
      });
    }
  }
}

/** Al subir de nivel: fichas y el aviso. Lo demas se compra en el salon. */
function applyLevelRewards(level: number): void {
  audio.levelUp();

  const credits = creditRewardForLevel(level);
  if (credits > 0) player.addCredits(credits);

  pushToast({
    kind: 'levelUp',
    title: `${level}`,
    subtitle: credits > 0 ? `+${credits}` : '',
    color: '#ff2ea6',
  });
}

// ---------------------------------------------------------------------------
//  Consultas para la interfaz
// ---------------------------------------------------------------------------

export interface MissionView {
  id: string;
  name: string;
  desc: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
  complete: boolean;
}

export function missionViews(
  missions: MissionProgress[],
  locale: Locale,
): MissionView[] {
  return missions.flatMap((entry) => {
    const def = missionById(entry.id);
    if (!def) return [];
    return [
      {
        id: entry.id,
        name: def.name[locale],
        desc: def.desc[locale],
        progress: entry.progress,
        target: def.target,
        reward: def.reward,
        claimed: entry.claimed,
        complete: entry.progress >= def.target,
      },
    ];
  });
}

export interface AchievementView extends AchievementDef {
  unlockedAt: number | null;
}

export function achievementViews(unlocked: Record<string, number>): AchievementView[] {
  return ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: unlocked[a.id] ?? null }));
}
