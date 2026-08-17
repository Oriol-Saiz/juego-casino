import { useMemo } from 'react';
import { usePlayer } from '@/state/playerStore';
import {
  formatNumber,
  formatPercent,
  formatSigned,
  translate,
  type Locale,
  type TranslationKey,
  type TVars,
} from './index';

export interface Translator {
  (key: TranslationKey, vars?: TVars): string;
  locale: Locale;
  n: (value: number) => string;
  signed: (value: number) => string;
  pct: (ratio: number, decimals?: number) => string;
}

/** Hook de traduccion. Cambia solo cuando el jugador cambia de idioma. */
export function useT(): Translator {
  const { locale } = usePlayer();

  return useMemo(() => {
    const t = ((key: TranslationKey, vars?: TVars) => translate(locale, key, vars)) as Translator;
    t.locale = locale;
    t.n = (value: number) => formatNumber(locale, value);
    t.signed = (value: number) => formatSigned(locale, value);
    t.pct = (ratio: number, decimals = 1) => formatPercent(locale, ratio, decimals);
    return t;
  }, [locale]);
}
