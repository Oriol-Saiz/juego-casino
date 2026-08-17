import type { Locale } from '@/i18n';

/**
 * TEMAS DE COLOR
 *
 * Cada tema reescribe las variables CSS de la raiz, asi que cambia el juego
 * entero (fondos, halos, marcos) sin tocar ni un componente. Se desbloquean
 * subiendo de nivel: es la recompensa que se ve enseguida.
 */

export interface ThemeDef {
  id: string;
  name: Record<Locale, string>;
  unlockLevel: number;
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
}

export const THEMES: ThemeDef[] = [
  {
    id: 'neon',
    name: { es: 'Neon clasico', en: 'Classic neon' },
    unlockLevel: 1,
    primary: '#ff2ea6',
    secondary: '#22e8ff',
    accent: '#ffc73a',
    bg: '#04010a',
  },
  {
    id: 'ice',
    name: { es: 'Hielo', en: 'Ice' },
    unlockLevel: 2,
    primary: '#22e8ff',
    secondary: '#7c8cff',
    accent: '#e8faff',
    bg: '#01060f',
  },
  {
    id: 'sunset',
    name: { es: 'Atardecer', en: 'Sunset' },
    unlockLevel: 4,
    primary: '#ff6b35',
    secondary: '#ff2ea6',
    accent: '#ffd166',
    bg: '#0d0208',
  },
  {
    id: 'toxic',
    name: { es: 'Toxico', en: 'Toxic' },
    unlockLevel: 6,
    primary: '#b6ff3a',
    secondary: '#22e8ff',
    accent: '#f7e733',
    bg: '#040a02',
  },
  {
    id: 'royal',
    name: { es: 'Purpura real', en: 'Royal purple' },
    unlockLevel: 8,
    primary: '#a855f7',
    secondary: '#ff2ea6',
    accent: '#ffc73a',
    bg: '#07020f',
  },
  {
    id: 'gold',
    name: { es: 'Oro macizo', en: 'Solid gold' },
    unlockLevel: 12,
    primary: '#ffc73a',
    secondary: '#ff9f1c',
    accent: '#fff3c4',
    bg: '#0a0702',
  },
  {
    id: 'mono',
    name: { es: 'Blanco y negro', en: 'Black and white' },
    unlockLevel: 15,
    primary: '#e9ecff',
    secondary: '#9aa7c7',
    accent: '#ffffff',
    bg: '#050507',
  },
];

export const themeById = (id: string): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0]!;

/** Aplica el tema a las variables CSS de la raiz. */
export function applyTheme(theme: ThemeDef): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--hue-primary', theme.primary);
  root.style.setProperty('--hue-secondary', theme.secondary);
  root.style.setProperty('--hue-accent', theme.accent);
  root.style.setProperty('--bg-deep', theme.bg);
}

/**
 * RECOMPENSAS POR NIVEL
 *
 * Se calculan, no se guardan: el nivel manda y no puede haber desajustes entre
 * lo que dice la pantalla y lo que tienes desbloqueado.
 */
export interface LevelReward {
  level: number;
  kind: 'theme' | 'machine' | 'table' | 'credits';
  label: Record<Locale, string>;
}

export function rewardsForLevel(level: number): LevelReward[] {
  const rewards: LevelReward[] = [];

  for (const theme of THEMES) {
    if (theme.unlockLevel === level) {
      rewards.push({ level, kind: 'theme', label: theme.name });
    }
  }
  if (level === 3) {
    rewards.push({
      level,
      kind: 'table',
      label: { es: 'Ruleta europea', en: 'European roulette' },
    });
  }
  if (level === 5) {
    rewards.push({ level, kind: 'table', label: { es: 'Blackjack', en: 'Blackjack' } });
  }
  if (level === 10) {
    rewards.push({
      level,
      kind: 'machine',
      label: { es: 'Maquina TUMBA DORADA', en: 'GOLDEN TOMB machine' },
    });
  }
  // Cada 5 niveles, un empujon de creditos.
  if (level % 5 === 0) {
    rewards.push({
      level,
      kind: 'credits',
      label: { es: `${level * 500} creditos`, en: `${level * 500} credits` },
    });
  }

  return rewards;
}

export const creditRewardForLevel = (level: number): number => (level % 5 === 0 ? level * 500 : 0);
