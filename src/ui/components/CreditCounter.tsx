import { memo, useEffect, useRef, useState } from 'react';
import { easeOutQuint } from '@/ui/effects/easing';
import { useT } from '@/i18n/useT';

/**
 * ---------------------------------------------------------------------------
 *  EL CONTADOR "TICK TICK TICK"
 * ---------------------------------------------------------------------------
 *  Que los creditos suban de golpe es tirar a la basura la mejor parte del
 *  premio. Este contador recorre la distancia con una curva que empieza rapida y
 *  frena al final (easeOutQuint), y avisa por callback en cada salto de digito
 *  para que suene un tick.
 *
 *  Vive en estado LOCAL: se repinta 60 veces por segundo y no debe arrastrar al
 *  resto del arbol de React con el.
 * ---------------------------------------------------------------------------
 */

export interface CreditCounterProps {
  value: number;
  /** Duracion del recuento en ms. 0 = salta directo al valor. */
  duration?: number;
  className?: string;
  /** Se llama en cada salto perceptible del numero: ideal para el sonido. */
  onTick?: (progress: number) => void;
}

export const CreditCounter = memo(function CreditCounter({
  value,
  duration = 700,
  className = '',
  onTick,
}: CreditCounterProps) {
  const t = useT();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const frame = useRef(0);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) return;

    // Bajadas (el cobro de la apuesta) son inmediatas: solo se celebra subir.
    if (to < from || duration <= 0) {
      fromRef.current = to;
      setDisplay(to);
      return;
    }

    const start = performance.now();
    let lastTickAt = 0;
    // Los ticks se espacian menos al principio y mas al final: eso es lo que
    // hace que el oido perciba "aceleracion" aunque el numero vaya frenando.
    const tickCount = Math.min(28, Math.max(6, Math.round((to - from) / 40)));

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = easeOutQuint(p);
      setDisplay(Math.round(from + (to - from) * eased));

      const step = Math.floor(eased * tickCount);
      if (step > lastTickAt) {
        lastTickAt = step;
        tickRef.current?.(p);
      }

      if (p < 1) {
        frame.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
        setDisplay(to);
      }
    };

    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, duration]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>{t.n(display)}</span>
  );
});
