import { useCallback, useEffect, useRef } from 'react';
import type { WinTier } from '@/engine/config';

/**
 * SCREEN SHAKE
 *
 * La intensidad escala con el tamano del premio. Se aplica con una animacion CSS
 * y una variable `--shake`, asi que la sacude la corre el compositor del
 * navegador y no cuesta ni un fotograma de JavaScript.
 *
 * Respeta `prefers-reduced-motion`: quien haya pedido menos movimiento en su
 * sistema no recibe ninguna sacudida.
 */

const INTENSITY: Record<WinTier, number> = {
  none: 0,
  small: 0,
  nice: 3,
  big: 7,
  mega: 12,
  epic: 18,
};

export function useScreenShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const timer = useRef<number>(0);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const shake = useCallback((tierOrPx: WinTier | number) => {
    const el = ref.current;
    if (!el || reduced.current) return;

    const px = typeof tierOrPx === 'number' ? tierOrPx : INTENSITY[tierOrPx];
    if (px <= 0) return;

    el.style.setProperty('--shake', `${px}px`);
    el.classList.remove('shaking');
    // Forzar un reflow para que la animacion se pueda relanzar de inmediato.
    void el.offsetWidth;
    el.classList.add('shaking');

    clearTimeout(timer.current);
    timer.current = setTimeout(() => el.classList.remove('shaking'), 460) as unknown as number;
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { ref, shake };
}
