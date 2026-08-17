import { memo, useMemo } from 'react';

/**
 * FONDO DE MARQUESINA
 *
 * Las bombillas que rodean la pantalla parpadean con desfases distintos, como
 * los rotulos de Las Vegas. Cada bombilla lleva su propio retardo calculado una
 * sola vez: son elementos estaticos con animacion CSS, asi que giran en la GPU y
 * no cuestan nada de JavaScript.
 */

export interface MarqueeProps {
  /** Bombillas por lado horizontal. */
  count?: number;
  /** Velocidad del parpadeo en segundos. */
  speed?: number;
  colors?: [string, string];
}

export const Marquee = memo(function Marquee({
  count = 22,
  speed = 1.4,
  colors = ['#ff2ea6', '#22e8ff'],
}: MarqueeProps) {
  const bulbs = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        i,
        delay: (i % 4) * (speed / 4),
        color: colors[i % 2]!,
      })),
    [count, speed, colors],
  );

  const row = (position: 'top' | 'bottom') => (
    <div
      className={`pointer-events-none absolute left-0 right-0 flex justify-between px-3 ${
        position === 'top' ? 'top-1' : 'bottom-1'
      }`}
    >
      {bulbs.map((b) => (
        <span
          key={`${position}-${b.i}`}
          className="h-1.5 w-1.5 rounded-full animate-marquee-blink"
          style={{
            background: b.color,
            boxShadow: `0 0 6px ${b.color}, 0 0 12px ${b.color}`,
            animationDelay: `${b.delay + (position === 'bottom' ? speed / 8 : 0)}s`,
            animationDuration: `${speed}s`,
          }}
        />
      ))}
    </div>
  );

  return (
    <>
      {row('top')}
      {row('bottom')}
    </>
  );
});

/**
 * FONDO ANIMADO DE LA SALA
 *
 * Tres capas: un degradado radial de neon que late, unos haces de luz girando
 * muy despacio, y una rejilla en perspectiva que da la sensacion de suelo.
 */
export const CasinoBackdrop = memo(function CasinoBackdrop({
  primary = '#ff2ea6',
  secondary = '#22e8ff',
}: {
  primary?: string;
  secondary?: string;
}) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void-900">
      {/* Halos de color que respiran */}
      <div
        className="absolute -left-1/4 top-[-20%] h-[70vh] w-[70vw] rounded-full opacity-25 blur-3xl animate-pulse-glow"
        style={{ background: `radial-gradient(circle, ${primary}, transparent 65%)` }}
      />
      <div
        className="absolute -right-1/4 bottom-[-25%] h-[75vh] w-[75vw] rounded-full opacity-20 blur-3xl animate-pulse-glow"
        style={{
          background: `radial-gradient(circle, ${secondary}, transparent 65%)`,
          animationDelay: '0.8s',
        }}
      />

      {/* Haces de luz de discoteca */}
      <div
        className="absolute left-1/2 top-1/2 h-[200vh] w-[200vw] -translate-x-1/2 -translate-y-1/2 opacity-[0.07] animate-spin-slow"
        style={{
          background: `conic-gradient(from 0deg, transparent 0deg, ${primary} 12deg, transparent 26deg, transparent 90deg, ${secondary} 102deg, transparent 118deg, transparent 180deg, ${primary} 192deg, transparent 208deg, transparent 270deg, ${secondary} 282deg, transparent 298deg)`,
        }}
      />

      {/* Suelo en perspectiva */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[38vh] opacity-20"
        style={{
          backgroundImage: `linear-gradient(${secondary}44 1px, transparent 1px), linear-gradient(90deg, ${secondary}33 1px, transparent 1px)`,
          backgroundSize: '80px 40px',
          transform: 'perspective(320px) rotateX(62deg)',
          transformOrigin: 'bottom',
          maskImage: 'linear-gradient(to top, #000 10%, transparent 85%)',
          WebkitMaskImage: 'linear-gradient(to top, #000 10%, transparent 85%)',
        }}
      />

      {/* Grano sutil para que el negro no se vea plano */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
});
