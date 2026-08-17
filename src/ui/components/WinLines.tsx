import { memo, useMemo } from 'react';
import type { LineWin } from '@/engine/types';
import { PAYLINES } from '@/engine/paylines';
import { REELS, ROWS } from '@/engine/config';
import { SYMBOLS } from '@/data/symbols';

/**
 * ---------------------------------------------------------------------------
 *  LAS LINEAS GANADORAS
 * ---------------------------------------------------------------------------
 *  El trazo se dibuja con SVG: la linea existe entera desde el principio y se
 *  va destapando con `stroke-dashoffset`. Un elemento por linea, cero JavaScript
 *  por fotograma.
 *
 *  Detalle importante: el SVG usa `preserveAspectRatio="none"` para que las
 *  coordenadas 0..100 encajen con la rejilla de celdas, y eso DEFORMA cualquier
 *  circulo que se dibuje dentro. Por eso los numeros de linea no son SVG: son
 *  divs colocados en porcentajes, que se ven redondos siempre.
 * ---------------------------------------------------------------------------
 */

export interface WinLinesProps {
  wins: LineWin[];
  /** Si se indica, se dibuja solo esa linea (modo repaso una a una). */
  spotlight?: number | null;
  /** Al cambiar, la animacion de trazado se reinicia. */
  cycleKey?: number;
}

/** Centro de una casilla, en porcentaje del tablero. */
const cellCenter = (reel: number, row: number): [number, number] => [
  ((reel + 0.5) / REELS) * 100,
  ((row + 0.5) / ROWS) * 100,
];

export const WinLines = memo(function WinLines({
  wins,
  spotlight = null,
  cycleKey = 0,
}: WinLinesProps) {
  const visible = useMemo(
    () => (spotlight === null ? wins : wins.filter((w) => w.line === spotlight)),
    [wins, spotlight],
  );

  if (visible.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <svg
        className="h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        {visible.map((win) => {
          const line = PAYLINES[win.line]!;
          const points = Array.from({ length: win.count }, (_, reel) =>
            cellCenter(reel, line[reel]!).join(','),
          ).join(' ');
          const color = SYMBOLS[win.symbol]?.color ?? '#ffffff';

          return (
            <g key={`${cycleKey}-${win.line}`}>
              {/* Halo grueso de color por detras */}
              <polyline
                points={points}
                fill="none"
                stroke={color}
                strokeWidth={7}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.4}
                style={{ filter: `drop-shadow(0 0 4px ${color})` }}
                vectorEffect="non-scaling-stroke"
              />
              {/* Nucleo blanco que se dibuja */}
              <polyline
                points={points}
                fill="none"
                stroke="#ffffff"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                style={{
                  strokeDasharray: 200,
                  strokeDashoffset: 200,
                  animation: 'draw-line 0.42s ease-out forwards',
                }}
              />
            </g>
          );
        })}
      </svg>

      {/* Numeros de linea: HTML, para que no los deforme el SVG */}
      {visible.map((win) => {
        const line = PAYLINES[win.line]!;
        const row = line[0]!;
        const color = SYMBOLS[win.symbol]?.color ?? '#ffffff';
        return (
          <span
            key={`badge-${cycleKey}-${win.line}`}
            className="absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-void-900/95 font-mono text-[10px]"
            style={{
              // Pegado al borde izquierdo del tablero, a la altura de su fila.
              left: '3.5%',
              top: `${((row + 0.5) / ROWS) * 100}%`,
              borderColor: color,
              color,
              boxShadow: `0 0 8px ${color}88`,
            }}
          >
            {win.line + 1}
          </span>
        );
      })}
    </div>
  );
});
