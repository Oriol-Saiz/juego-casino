import { es, type TranslationKey } from './es';
import { en } from './en';

export type Locale = 'es' | 'en';
export type { TranslationKey };

export const LOCALES: Locale[] = ['es', 'en'];
export const LOCALE_LABELS: Record<Locale, string> = { es: 'ES', en: 'EN' };

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  es: es as unknown as Record<TranslationKey, string>,
  en,
};

export type TVars = Record<string, string | number>;

/**
 * Traduce una clave e interpola variables escritas como {nombre}.
 * Si falta la clave devuelve la propia clave, que en desarrollo se ve enseguida.
 */
export function translate(locale: Locale, key: TranslationKey, vars?: TVars): string {
  const template = dictionaries[locale][key] ?? dictionaries.es[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** Detecta el idioma del navegador la primera vez que se abre el juego. */
export function detectLocale(): Locale {
  if (typeof navigator === 'undefined') return 'es';
  const lang = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return lang === 'en' ? 'en' : 'es';
}

/** Formatea numeros con separador de miles segun el idioma. */
export function formatNumber(locale: Locale, n: number): string {
  return new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-US').format(Math.round(n));
}

/** Formatea creditos con signo, para balances que pueden ser negativos. */
export function formatSigned(locale: Locale, n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '-' : '';
  return `${sign}${formatNumber(locale, Math.abs(n))}`;
}

export function formatPercent(locale: Locale, ratio: number, decimals = 1): string {
  return new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(ratio);
}

/** mm:ss para las cuentas atras. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  // A partir de una hora se ensenan las horas: "1200:01" para una espera de 20
  // horas no lo lee nadie.
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}
