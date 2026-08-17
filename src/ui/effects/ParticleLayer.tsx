import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ParticleSystem } from './particles';

/**
 * Capa de particulas: un canvas transparente que cubre a su padre.
 * El componente no guarda estado de React; expone el sistema por ref para que
 * quien quiera pueda emitir monedas o confeti donde le convenga.
 */

export interface ParticleLayerHandle {
  system: ParticleSystem;
  /** Emite en coordenadas relativas (0..1) del propio canvas. */
  burstAt: (
    kind: 'coins' | 'confetti' | 'sparks' | 'stars',
    nx: number,
    ny: number,
    count?: number,
    colors?: string[],
  ) => void;
  coinRain: (count?: number) => void;
  clear: () => void;
}

export const ParticleLayer = forwardRef<ParticleLayerHandle, { className?: string }>(
  function ParticleLayer({ className = '' }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const systemRef = useRef<ParticleSystem>(new ParticleSystem());

    useEffect(() => {
      const canvas = canvasRef.current;
      const system = systemRef.current;
      if (!canvas) return;

      system.attach(canvas);
      system.start();

      const observer = new ResizeObserver(() => system.resize(canvas));
      observer.observe(canvas);

      // Al ocultar la pestana se para el bucle: no tiene sentido animar a ciegas.
      const onVisibility = () => {
        if (document.hidden) system.stop();
        else system.start();
      };
      document.addEventListener('visibilitychange', onVisibility);

      return () => {
        observer.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        system.stop();
      };
    }, []);

    useImperativeHandle(ref, () => {
      const system = systemRef.current;
      return {
        system,
        burstAt(kind, nx, ny, count, colors) {
          const { width, height } = system.size;
          const x = nx * width;
          const y = ny * height;
          if (kind === 'coins') system.emitCoins({ x, y, count, colors });
          else if (kind === 'confetti') system.emitConfetti({ x, y, count, colors });
          else if (kind === 'sparks') system.emitSparks({ x, y, count, colors });
          else system.emitStars({ x, y, count, colors });
        },
        coinRain: (count) => system.coinRain(count),
        clear: () => system.clear(),
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 z-30 h-full w-full ${className}`}
        aria-hidden
      />
    );
  },
);
