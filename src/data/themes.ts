import type { Locale } from '@/i18n';

/**
 * TEMAS DE COLOR
 *
 * Cada tema reescribe las variables CSS de la raiz, asi que cambia el juego
 * entero (fondos, halos, marcos) sin tocar ni un componente. Se compran con
 * fichas en el salon: el precio esta a la vista y decides tu en que gastarte
 * lo que ganas.
 */

export interface ThemeDef {
  id: string;
  name: Record<Locale, string>;
  /** Fichas que cuesta. 0 = incluido. */
  cost: number;
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
}

export const THEMES: ThemeDef[] = [
  {
    id: 'neon',
    name: { es: 'Neon clasico', en: 'Classic neon' },
    cost: 0,
    primary: '#ff2ea6',
    secondary: '#22e8ff',
    accent: '#ffc73a',
    bg: '#04010a',
  },
  {
    id: 'ice',
    name: { es: 'Hielo', en: 'Ice' },
    cost: 2000,
    primary: '#22e8ff',
    secondary: '#7c8cff',
    accent: '#e8faff',
    bg: '#01060f',
  },
  {
    id: 'sunset',
    name: { es: 'Atardecer', en: 'Sunset' },
    cost: 5000,
    primary: '#ff6b35',
    secondary: '#ff2ea6',
    accent: '#ffd166',
    bg: '#0d0208',
  },
  {
    id: 'toxic',
    name: { es: 'Toxico', en: 'Toxic' },
    cost: 9000,
    primary: '#b6ff3a',
    secondary: '#22e8ff',
    accent: '#f7e733',
    bg: '#040a02',
  },
  {
    id: 'royal',
    name: { es: 'Purpura real', en: 'Royal purple' },
    cost: 15000,
    primary: '#a855f7',
    secondary: '#ff2ea6',
    accent: '#ffc73a',
    bg: '#07020f',
  },
  {
    id: 'gold',
    name: { es: 'Oro macizo', en: 'Solid gold' },
    cost: 25000,
    primary: '#ffc73a',
    secondary: '#ff9f1c',
    accent: '#fff3c4',
    bg: '#0a0702',
  },
  {
    id: 'mono',
    name: { es: 'Blanco y negro', en: 'Black and white' },
    cost: 40000,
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
 * El nivel ya no abre puertas: maquinas, mesas y temas se compran con fichas.
 * Lo que si da subir de nivel son fichas, que es justo lo que hace falta para
 * comprarlas. Se calcula, no se guarda: no puede haber desajustes entre lo que
 * dice la pantalla y lo que recibes.
 */
export interface LevelReward {
  level: number;
  kind: 'credits';
  label: Record<Locale, string>;
}

/** Cada 5 niveles, un empujon de fichas que crece con el nivel. */
export const creditRewardForLevel = (level: number): number => (level % 5 === 0 ? level * 500 : 0);

export function rewardsForLevel(level: number): LevelReward[] {
  const credits = creditRewardForLevel(level);
  if (credits <= 0) return [];
  return [
    {
      level,
      kind: 'credits',
      label: { es: `${credits} fichas`, en: `${credits} chips` },
    },
  ];
}
